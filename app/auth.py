"""Verifies Supabase Auth access tokens and maps them to a Profile.

The app signs users in with supabase-js; every API call sends
`Authorization: Bearer <access_token>`. We verify it locally:
  * asymmetric keys (ES256/RS256, the Supabase default for new projects) via the project's JWKS
  * the legacy shared secret (HS256) only if SUPABASE_JWT_SECRET is set
Algorithms are pinned per branch; the token header never chooses the key type on its own.
"""
from __future__ import annotations

import uuid
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import Profile, get_db

ASYMMETRIC = ["ES256", "RS256"]


def _unauthorized(msg: str = "Sign in to continue") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, msg, headers={"WWW-Authenticate": "Bearer"})


@lru_cache(maxsize=1)
def jwks_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{settings.supabase_url}/auth/v1/.well-known/jwks.json",
                           cache_keys=True, lifespan=600, timeout=5)


def decode_token(token: str) -> dict:
    try:
        alg = jwt.get_unverified_header(token).get("alg")
    except jwt.PyJWTError:
        raise _unauthorized("Invalid token")
    issuer = f"{settings.supabase_url}/auth/v1" if settings.supabase_url else None
    opts = {"require": ["exp", "sub"]}
    try:
        if alg in ASYMMETRIC:
            if not settings.supabase_url:
                raise _unauthorized("Server isn't configured for this token type")
            key = jwks_client().get_signing_key_from_jwt(token).key
            return jwt.decode(token, key, algorithms=ASYMMETRIC, audience=settings.jwt_audience,
                              issuer=issuer, options=opts)
        if alg == "HS256" and settings.supabase_jwt_secret:
            return jwt.decode(token, settings.supabase_jwt_secret, algorithms=["HS256"],
                              audience=settings.jwt_audience, issuer=issuer, options=opts)
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Session expired. Sign in again.")
    except (jwt.PyJWTError, jwt.PyJWKClientError):
        raise _unauthorized("Invalid token")
    raise _unauthorized("Invalid token")


# Declaring the scheme also adds the "Authorize" button to /docs.
bearer = HTTPBearer(auto_error=False, description="Supabase access token")


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer),
                 db: Session = Depends(get_db)) -> Profile:
    if creds is None or creds.scheme.lower() != "bearer" or not creds.credentials:
        raise _unauthorized()
    claims = decode_token(creds.credentials)
    if claims.get("role") != "authenticated":
        raise _unauthorized("Sign in to continue")
    try:
        uid = uuid.UUID(claims["sub"])
    except (ValueError, TypeError):
        raise _unauthorized("Invalid token")

    profile = db.get(Profile, uid)
    if profile is None:  # first request from this user: create their profile
        meta = claims.get("user_metadata") or {}
        profile = Profile(id=uid, email=claims.get("email"),
                          display_name=str(meta.get("display_name") or meta.get("name") or "")[:80])
        db.add(profile)
        try:
            db.commit()
        except IntegrityError:  # two first requests raced; use the one that won
            db.rollback()
            profile = db.get(Profile, uid)
    elif claims.get("email") and profile.email != claims["email"]:
        profile.email = claims["email"]
        db.commit()
    return profile


def admin_user(user: Profile = Depends(current_user)) -> Profile:
    if str(user.id) not in settings.admin_user_ids:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admins only")
    return user
