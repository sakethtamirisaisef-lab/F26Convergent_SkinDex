"""Skin log: check-ins with photos, model analysis, and progress."""
from __future__ import annotations

import base64
import logging
import re
import uuid
from datetime import date, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from ..auth import current_user
from ..config import settings
from ..db import Analysis, Entry, Product, Profile, get_db
from ..imaging import BadImage, process
from ..ml.analyzer import get_analyzer
from ..ml.compare import compare as compare_entries
from ..ml.pipeline import run_analysis
from ..schemas import FEELS, AnalysisOut, EntryOut, EntryPage, EntryPatch, ProductOut, Progress
from ..storage import StorageError, get_storage

router = APIRouter(prefix="/v1", tags=["skin log"])
log = logging.getLogger("skindex")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


# ---------- helpers ----------
def _clean_date(v: str | None) -> str:
    if v and _DATE.match(v):
        try:
            return date.fromisoformat(v).isoformat()
        except ValueError:
            pass
    return date.today().isoformat()


def _products(db: Session, ids: list[int]) -> list[Product]:
    if not ids:
        return []
    found = db.query(Product).filter(Product.id.in_(set(ids))).all()
    if len(found) != len(set(ids)):
        raise HTTPException(422, "One of those products doesn't exist.")
    return found


def _ids(raw: str) -> list[int]:
    try:
        return [int(x) for x in raw.split(",") if x.strip()]
    except ValueError:
        raise HTTPException(422, "product_ids must be comma-separated numbers")


def _out(entries: list[Entry]) -> list[EntryOut]:
    try:
        urls = get_storage().signed_urls([e.photo_key for e in entries])
    except StorageError:
        log.exception("signing photo URLs failed")
        urls = {}
    return [EntryOut(
        id=e.id, photo_url=urls.get(e.photo_key), feel=e.feel, note=e.note, local_date=e.local_date,
        created_at=e.created_at, quality_warnings=(e.quality or {}).get("warnings", []),
        products=[ProductOut.model_validate(p) for p in e.products],
        analysis=AnalysisOut.model_validate(e.analysis) if e.analysis else None,
    ) for e in entries]


def _owned(db: Session, user: Profile, entry_id: uuid.UUID) -> Entry:
    e = db.get(Entry, entry_id)
    if e is None or e.user_id != user.id:  # same answer either way, so ids can't be probed
        raise HTTPException(404, "Check-in not found")
    return e


def _encode_cursor(e: Entry) -> str:
    return base64.urlsafe_b64encode(f"{e.created_at.isoformat()}|{e.id}".encode()).decode()


def _decode_cursor(c: str) -> tuple[datetime, uuid.UUID]:
    try:
        ts, _, eid = base64.urlsafe_b64decode(c.encode()).decode().partition("|")
        return datetime.fromisoformat(ts), uuid.UUID(eid)
    except Exception:
        raise HTTPException(422, "Bad cursor")


# ---------- routes ----------
@router.get("/entries", response_model=EntryPage)
def list_entries(limit: int = Query(20, ge=1, le=100), cursor: str | None = None,
                 user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    """Newest first. Pass `next_cursor` back as `cursor` for the next page."""
    q = db.query(Entry).filter(Entry.user_id == user.id)
    if cursor:
        ts, eid = _decode_cursor(cursor)
        if settings.database_url.startswith("sqlite"):
            ts = ts.replace(tzinfo=None)
        q = q.filter(or_(Entry.created_at < ts, and_(Entry.created_at == ts, Entry.id < eid)))
    rows = q.order_by(Entry.created_at.desc(), Entry.id.desc()).limit(limit + 1).all()
    more = len(rows) > limit
    rows = rows[:limit]
    return EntryPage(items=_out(rows), next_cursor=_encode_cursor(rows[-1]) if more else None)


@router.post("/entries", response_model=EntryOut, status_code=201)
def create_entry(
    background: BackgroundTasks,
    photo: UploadFile = File(...),
    feel: str = Form("Comfortable"),
    note: str = Form("", max_length=2000),
    local_date: str | None = Form(None, description="YYYY-MM-DD in the user's timezone"),
    product_ids: str = Form("", description="Comma-separated product ids used today"),
    user: Profile = Depends(current_user),
    db: Session = Depends(get_db),
):
    if feel not in FEELS:
        raise HTTPException(422, f"feel must be one of {FEELS}")
    products = _products(db, _ids(product_ids))
    limit = settings.max_upload_mb * 1024 * 1024
    raw = photo.file.read(limit + 1)
    if len(raw) > limit:
        raise HTTPException(413, f"Photos can be up to {settings.max_upload_mb} MB.")
    try:
        img = process(raw, settings.photo_max_side)
    except BadImage as exc:
        raise HTTPException(422, str(exc))

    entry_id = uuid.uuid4()
    key = f"{user.id}/{entry_id}.jpg"
    try:
        get_storage().put(key, img.jpeg, "image/jpeg")
    except StorageError:
        log.exception("photo upload failed")
        raise HTTPException(502, "Couldn't save your photo right now. Try again in a moment.")

    analyzer = get_analyzer()
    entry = Entry(id=entry_id, user_id=user.id, photo_key=key, feel=feel, note=note.strip(),
                  local_date=_clean_date(local_date), quality=img.quality,
                  training_eligible=user.training_consent, products=products,
                  analysis=Analysis(status="pending" if analyzer else "skipped"))
    db.add(entry)
    try:
        db.commit()
    except Exception:
        db.rollback()
        get_storage().delete([key])
        raise
    if analyzer:
        background.add_task(run_analysis, entry_id, img.image)
    return _out([entry])[0]


@router.get("/entries/{entry_id}/compare/{other_id}")
def compare(entry_id: uuid.UUID, other_id: uuid.UUID, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    """What changed between two of your check-ins, with realistic expectations for new products."""
    a, b = _owned(db, user, entry_id), _owned(db, user, other_id)
    if a.id == b.id:
        raise HTTPException(422, "Pick a different day to compare with.")
    return compare_entries(a, b)


@router.get("/entries/{entry_id}", response_model=EntryOut)
def get_entry(entry_id: uuid.UUID, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    """Poll this after creating a check-in until `analysis.status` is no longer `pending`."""
    return _out([_owned(db, user, entry_id)])[0]


@router.patch("/entries/{entry_id}", response_model=EntryOut)
def update_entry(entry_id: uuid.UUID, body: EntryPatch, user: Profile = Depends(current_user),
                 db: Session = Depends(get_db)):
    e = _owned(db, user, entry_id)
    if body.feel is not None:
        e.feel = body.feel
    if body.note is not None:
        e.note = body.note.strip()
    if body.product_ids is not None:
        e.products = _products(db, body.product_ids)
    db.commit()
    db.refresh(e)
    return _out([e])[0]


@router.delete("/entries/{entry_id}", status_code=204)
def delete_entry(entry_id: uuid.UUID, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    e = _owned(db, user, entry_id)
    try:
        get_storage().delete([e.photo_key])
    except StorageError:
        log.exception("photo delete failed")
        raise HTTPException(502, "Couldn't delete the photo right now. Try again.")
    db.delete(e)
    db.commit()


@router.get("/progress", response_model=Progress)
def progress(today: str | None = Query(None, description="YYYY-MM-DD in the user's timezone"),
             user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    total = db.query(Entry).filter(Entry.user_id == user.id).count()
    days = {date.fromisoformat(d) for (d,) in
            db.query(Entry.local_date).filter(Entry.user_id == user.id).distinct()}
    t = date.fromisoformat(_clean_date(today))
    longest = run = 0
    prev = None
    for d in sorted(days):
        run = run + 1 if prev and d - prev == timedelta(days=1) else 1
        longest, prev = max(longest, run), d
    cur, current = (t if t in days else t - timedelta(days=1)), 0
    while cur in days:
        current, cur = current + 1, cur - timedelta(days=1)
    return Progress(total_checkins=total, leaves=total // settings.leaf_every,
                    checkins_this_leaf=total % settings.leaf_every, leaf_every=settings.leaf_every,
                    current_streak_days=current, longest_streak_days=longest, checked_in_today=t in days)
