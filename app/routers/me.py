import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from ..auth import current_user
from ..config import settings
from ..db import Entry, Preferences, Profile, get_db, utcnow
from ..schemas import MeOut, MePatch
from ..storage import StorageError, get_storage

router = APIRouter(prefix="/v1/me", tags=["account"])
log = logging.getLogger("skindex")


def me_out(db: Session, user: Profile) -> MeOut:
    out = MeOut.model_validate(user)
    out.has_preferences = db.get(Preferences, user.id) is not None
    return out


@router.get("", response_model=MeOut)
def get_me(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    return me_out(db, user)


@router.patch("", response_model=MeOut)
def update_me(body: MePatch, user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    if body.display_name is not None:
        user.display_name = body.display_name.strip()
    if body.training_consent is not None and body.training_consent != user.training_consent:
        user.training_consent = body.training_consent
        user.consent_updated_at = utcnow()
        if not body.training_consent:
            # withdrawing consent removes past photos from future training exports too
            db.query(Entry).filter(Entry.user_id == user.id).update({Entry.training_eligible: False})
    db.commit()
    return me_out(db, user)


@router.delete("", status_code=204)
def delete_me(user: Profile = Depends(current_user), db: Session = Depends(get_db)):
    """Delete every photo, check-in and profile row, then the Supabase Auth login itself."""
    keys = [k for (k,) in db.query(Entry.photo_key).filter(Entry.user_id == user.id)]
    try:
        for i in range(0, len(keys), 500):
            get_storage().delete(keys[i:i + 500])
    except StorageError:
        log.exception("photo deletion failed for %s", user.id)
        raise HTTPException(502, "Couldn't delete your photos right now. Nothing was removed; try again.")
    uid = user.id
    db.delete(user)
    db.commit()
    if settings.supabase_url and settings.supabase_secret_key:
        headers = {"apikey": settings.supabase_secret_key}
        if not settings.supabase_secret_key.startswith("sb_"):
            headers["Authorization"] = f"Bearer {settings.supabase_secret_key}"
        try:
            r = httpx.delete(f"{settings.supabase_url}/auth/v1/admin/users/{uid}", headers=headers, timeout=10)
            if r.status_code >= 300 and r.status_code != 404:
                log.error("auth user delete failed for %s: %s %s", uid, r.status_code, r.text[:200])
        except httpx.HTTPError:
            log.exception("auth user delete failed for %s", uid)
    return Response(status_code=204)
