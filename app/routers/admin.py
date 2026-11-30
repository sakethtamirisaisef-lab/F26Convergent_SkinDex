"""Internal tools. Admins are listed by Supabase user id in ADMIN_USER_IDS."""
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..auth import admin_user
from ..db import Entry, Profile, get_db
from ..storage import get_storage

router = APIRouter(prefix="/v1/admin", tags=["admin"])


@router.get("/training-export")
def training_export(since: datetime | None = None, limit: int = Query(500, ge=1, le=5000),
                    _: Profile = Depends(admin_user), db: Session = Depends(get_db)):
    """Consented check-in photos as Label Studio tasks, for dermatologists to label.

    No names, emails or user ids are included; links expire (SIGNED_URL_TTL). Import the JSON
    into a Label Studio project, or point a Label Studio import script at this endpoint.
    """
    q = db.query(Entry).filter(Entry.training_eligible.is_(True))
    if since:
        q = q.filter(Entry.created_at >= since)
    rows = q.order_by(Entry.created_at).limit(limit).all()
    urls = get_storage().signed_urls([e.photo_key for e in rows])
    return [{"data": {"image": urls[e.photo_key]},
             "meta": {"entry_id": str(e.id), "captured": e.local_date,
                      "model_version": e.analysis.model_version if e.analysis else "",
                      "model_findings": [f["id"] for f in (e.analysis.findings if e.analysis else [])]}}
            for e in rows if e.photo_key in urls]
