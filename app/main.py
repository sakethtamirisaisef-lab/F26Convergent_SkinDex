"""Skindex API.

Local:  uvicorn app.main:app --reload     docs at http://localhost:8000/docs
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import inspect, text

from .config import settings
from .db import Base, SessionLocal, engine
from .ml.analyzer import get_analyzer
from .routers import admin, catalog, community, dev, entries, me
from .seed import seed
from .storage import LocalStorage, get_storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("skindex")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.database_url.startswith("sqlite"):
        Base.metadata.create_all(engine)  # quick local runs; Postgres uses Alembic migrations
    if inspect(engine).has_table("products"):
        with SessionLocal() as db:
            seed(db)  # upsert, so catalog edits in seed.py go live on the next deploy
    try:
        a = get_analyzer()
        log.info("skin model: %s", a.version if a else "not configured (analyses will be 'skipped')")
    except Exception:
        log.exception("skin model failed to load; analyses will fail until MODEL_DIR is fixed")
    yield


app = FastAPI(title="Skindex API", version="2.0.0", lifespan=lifespan)

_origins = settings.cors_origins or (["http://localhost:8081", "http://127.0.0.1:8081"]
                                     if settings.env != "production" else [])
if _origins:  # native apps don't need CORS; Expo web / a dashboard do
    app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_credentials=False,
                       allow_methods=["*"], allow_headers=["Authorization", "Content-Type"])


@app.middleware("http")
async def headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith("/v1/") and not request.url.path.startswith("/v1/files/"):
        resp.headers.setdefault("Cache-Control", "no-store")
    return resp


@app.exception_handler(ValueError)
async def value_error(_: Request, exc: ValueError):
    return JSONResponse({"detail": str(exc)}, status_code=422)


@app.get("/v1/health", tags=["meta"])
def health():
    db_ok = True
    try:
        with engine.connect() as c:
            c.execute(text("select 1"))
    except Exception:
        db_ok = False
    a = None
    try:
        a = get_analyzer()
    except Exception:
        pass
    body = {"ok": db_ok, "database": db_ok, "storage": settings.storage_backend,
            "model": a.version if a else None}
    return JSONResponse(body, status_code=200 if db_ok else 503)


@app.get("/v1/files/{key:path}", include_in_schema=False)
def local_file(key: str, exp: int, sig: str):
    """Serves photos in local development only. Production photos come from Supabase signed URLs."""
    s = get_storage()
    if not isinstance(s, LocalStorage) or not s.verify(key, exp, sig):
        raise HTTPException(404)
    p = s.path(key)
    if not p.exists():
        raise HTTPException(404)
    return FileResponse(p, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


app.include_router(me.router)
app.include_router(catalog.router)
app.include_router(entries.router)
app.include_router(admin.router)
app.include_router(community.router)
if settings.env != "production" and settings.supabase_jwt_secret:
    app.include_router(dev.router)
