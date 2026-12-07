"""Test setup. Runs on SQLite by default; set TEST_DATABASE_URL to run the same suite on Postgres."""
import io
import os
import tempfile
import time
import uuid
from pathlib import Path

_tmp = Path(tempfile.mkdtemp())
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", f"sqlite:///{_tmp}/test.db")
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_SECRET_KEY"] = ""
os.environ["SUPABASE_JWT_SECRET"] = "test-secret"
os.environ["STORAGE_BACKEND"] = "local"
os.environ["LOCAL_STORAGE_DIR"] = str(_tmp / "uploads")
os.environ["PUBLIC_BASE_URL"] = "http://testserver"
os.environ["MODEL_DIR"] = ""
os.environ["ADMIN_USER_IDS"] = "00000000-0000-0000-0000-00000000a0a0"

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.ml.analyzer import set_analyzer  # noqa: E402
from app.seed import seed  # noqa: E402

ADMIN_ID = uuid.UUID("00000000-0000-0000-0000-00000000a0a0")


def token(uid=None, email="sam@example.com", role="authenticated", exp_in=3600, secret="test-secret", **extra):
    now = int(time.time())
    claims = {"sub": str(uid or uuid.uuid4()), "email": email, "role": role, "aud": "authenticated",
              "iat": now, "exp": now + exp_in, **extra}
    return jwt.encode(claims, secret, algorithm="HS256")


def auth(uid=None, **kw):
    return {"Authorization": f"Bearer {token(uid, **kw)}"}


def photo(color=(190, 140, 120), size=(1600, 1200), exif_gps=False) -> bytes:
    img = Image.new("RGB", size, color)
    for x in range(0, size[0], 40):  # some edges so it isn't flagged blurry
        for y in range(size[1]):
            img.putpixel((x, y), (60, 40, 40))
    buf = io.BytesIO()
    if exif_gps:
        ex = Image.Exif()
        ex[0x010F] = "PhoneMaker"
        img.save(buf, "JPEG", exif=ex)
    else:
        img.save(buf, "JPEG")
    return buf.getvalue()


@pytest.fixture(scope="session", autouse=True)
def _schema():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean():
    with engine.begin() as c:
        for t in reversed(Base.metadata.sorted_tables):
            c.execute(t.delete())
    with SessionLocal() as db:
        seed(db)
    set_analyzer(None)
    yield
    set_analyzer(None)


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def user():
    return uuid.uuid4()
