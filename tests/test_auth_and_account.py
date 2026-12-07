import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from app import auth as auth_mod
from app.config import settings
from tests.conftest import auth, photo, token


def test_requires_token(client):
    assert client.get("/v1/me").status_code == 401
    assert client.get("/v1/me", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_rejects_bad_tokens(client, user):
    assert client.get("/v1/me", headers=auth(user, secret="wrong")).status_code == 401
    r = client.get("/v1/me", headers=auth(user, exp_in=-10))
    assert r.status_code == 401 and "expired" in r.json()["detail"]
    assert client.get("/v1/me", headers=auth(user, role="anon")).status_code == 401
    # "none" algorithm must never be accepted
    forged = jwt.encode({"sub": str(user), "role": "authenticated", "aud": "authenticated",
                         "exp": int(time.time()) + 60}, None, algorithm="none")
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_profile_created_on_first_call(client, user):
    r = client.get("/v1/me", headers=auth(user, email="a@b.co", user_metadata={"display_name": "Ana"}))
    assert r.status_code == 200
    body = r.json()
    assert body["id"] == str(user) and body["display_name"] == "Ana" and body["training_consent"] is False


def test_asymmetric_jwks_tokens(client, monkeypatch, user):
    key = ec.generate_private_key(ec.SECP256R1())
    monkeypatch.setattr(settings, "supabase_url", "https://proj.supabase.co")

    class FakeJWKS:
        def get_signing_key_from_jwt(self, _):
            return type("K", (), {"key": key.public_key()})()

    monkeypatch.setattr(auth_mod, "jwks_client", lambda: FakeJWKS())
    now = int(time.time())
    good = jwt.encode({"sub": str(user), "role": "authenticated", "aud": "authenticated", "exp": now + 60,
                       "iss": "https://proj.supabase.co/auth/v1"}, key, algorithm="ES256")
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {good}"}).status_code == 200
    wrong_iss = jwt.encode({"sub": str(user), "role": "authenticated", "aud": "authenticated", "exp": now + 60,
                            "iss": "https://evil.example/auth/v1"}, key, algorithm="ES256")
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {wrong_iss}"}).status_code == 401


def test_consent_and_withdrawal(client, user):
    h = auth(user)
    r = client.patch("/v1/me", json={"training_consent": True, "display_name": "Sam"}, headers=h)
    assert r.json()["training_consent"] is True and r.json()["consent_updated_at"]
    client.post("/v1/entries", files={"photo": ("p.jpg", photo(), "image/jpeg")}, headers=h)
    admin = auth(uuid.UUID("00000000-0000-0000-0000-00000000a0a0"))
    assert len(client.get("/v1/admin/training-export", headers=admin).json()) == 1
    client.patch("/v1/me", json={"training_consent": False}, headers=h)
    assert client.get("/v1/admin/training-export", headers=admin).json() == []


def test_delete_account_removes_everything(client, user):
    h = auth(user)
    e = client.post("/v1/entries", files={"photo": ("p.jpg", photo(), "image/jpeg")}, headers=h).json()
    url = e["photo_url"].replace("http://testserver", "")
    assert client.get(url).status_code == 200
    assert client.delete("/v1/me", headers=h).status_code == 204
    assert client.get(url).status_code == 404  # file gone
    # signing in again starts a fresh, empty profile
    assert client.get("/v1/entries", headers=h).json()["items"] == []


def test_dev_login(client):
    r = client.post("/v1/dev/login", json={"email": "Dev@Example.com", "name": "Dev"})
    assert r.status_code == 200
    tok = r.json()["access_token"]
    me = client.get("/v1/me", headers={"Authorization": f"Bearer {tok}"}).json()
    assert me["email"] == "dev@example.com" and me["display_name"] == "Dev"
    again = client.post("/v1/dev/login", json={"email": "dev@example.com"}).json()["access_token"]
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {again}"}).json()["id"] == me["id"]
