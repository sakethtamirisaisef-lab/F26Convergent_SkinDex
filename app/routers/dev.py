"""Development-only sign-in, so the app can be tried locally before Supabase is set up.

Only mounted when SKINDEX_ENV is not "production" AND SUPABASE_JWT_SECRET is set.
It mints the same kind of token Supabase would, signed with that local secret.
"""
import time
import uuid

import jwt
from fastapi import APIRouter
from pydantic import BaseModel, Field

from ..config import settings

router = APIRouter(prefix="/v1/dev", tags=["development only"])


class DevLogin(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    name: str = Field(default="", max_length=80)


@router.post("/login")
def dev_login(body: DevLogin):
    email = body.email.strip().lower()
    uid = uuid.uuid5(uuid.NAMESPACE_URL, f"skindex-dev:{email}")  # same email -> same user
    now = int(time.time())
    claims = {"sub": str(uid), "email": email, "role": "authenticated", "aud": settings.jwt_audience,
              "iat": now, "exp": now + 3600 * 24 * 7,
              "user_metadata": {"display_name": body.name.strip() or email.split("@")[0]}}
    if settings.supabase_url:
        claims["iss"] = f"{settings.supabase_url}/auth/v1"
    return {"access_token": jwt.encode(claims, settings.supabase_jwt_secret, algorithm="HS256"),
            "token_type": "bearer", "expires_in": 3600 * 24 * 7}
