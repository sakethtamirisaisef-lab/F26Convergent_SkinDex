"""Private photo storage. Supabase Storage in production; a local folder for development.

Photos are never public. Clients get short-lived signed URLs.
"""
from __future__ import annotations

import hashlib
import hmac
import time
from functools import lru_cache
from pathlib import Path
from typing import Protocol
from urllib.parse import quote

import httpx

from .config import settings


class Storage(Protocol):
    def put(self, key: str, data: bytes, content_type: str) -> None: ...
    def get(self, key: str) -> bytes: ...
    def signed_urls(self, keys: list[str]) -> dict[str, str]: ...
    def delete(self, keys: list[str]) -> None: ...


class StorageError(RuntimeError):
    pass


class SupabaseStorage:
    def __init__(self, url: str, key: str, bucket: str, ttl: int, client: httpx.Client | None = None):
        self.base = f"{url}/storage/v1"
        self.bucket, self.ttl = bucket, ttl
        # New secret keys (sb_secret_...) are not JWTs and must go on `apikey` only.
        # Legacy service_role keys are JWTs and also go on Authorization.
        headers = {"apikey": key}
        if not key.startswith("sb_"):
            headers["Authorization"] = f"Bearer {key}"
        self.http = client or httpx.Client(timeout=20)
        self.http.headers.update(headers)

    def _check(self, r: httpx.Response, what: str) -> httpx.Response:
        if r.status_code >= 300:
            raise StorageError(f"Storage {what} failed ({r.status_code}): {r.text[:200]}")
        return r

    def put(self, key: str, data: bytes, content_type: str) -> None:
        r = self.http.post(f"{self.base}/object/{self.bucket}/{quote(key)}", content=data,
                           headers={"Content-Type": content_type, "x-upsert": "false",
                                    "Cache-Control": "private, max-age=3600"})
        self._check(r, "upload")

    def get(self, key: str) -> bytes:
        r = self.http.get(f"{self.base}/object/authenticated/{self.bucket}/{quote(key)}")
        return self._check(r, "download").content

    def signed_urls(self, keys: list[str]) -> dict[str, str]:
        if not keys:
            return {}
        r = self._check(self.http.post(f"{self.base}/object/sign/{self.bucket}",
                                       json={"expiresIn": self.ttl, "paths": keys}), "sign")
        out = {}
        for item in r.json():
            url = item.get("signedURL") or item.get("signedUrl")
            if url and not item.get("error"):
                out[item["path"]] = url if url.startswith("http") else f"{self.base}{url}"
        return out

    def delete(self, keys: list[str]) -> None:
        if keys:
            self._check(self.http.request("DELETE", f"{self.base}/object/{self.bucket}",
                                          json={"prefixes": keys}), "delete")


class LocalStorage:
    """Development only: files on disk, served by /v1/files with HMAC-signed, expiring URLs."""

    def __init__(self, root: Path, base_url: str, secret: str, ttl: int):
        self.root, self.base_url, self.secret, self.ttl = root, base_url, secret.encode(), ttl
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        p = (self.root / key).resolve()
        if not str(p).startswith(str(self.root.resolve())):
            raise StorageError("bad key")
        return p

    def sign(self, key: str, exp: int) -> str:
        return hmac.new(self.secret, f"{key}:{exp}".encode(), hashlib.sha256).hexdigest()

    def verify(self, key: str, exp: int, sig: str) -> bool:
        return exp >= time.time() and hmac.compare_digest(self.sign(key, exp), sig)

    def put(self, key: str, data: bytes, content_type: str) -> None:
        p = self._path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)

    def get(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def path(self, key: str) -> Path:
        return self._path(key)

    def signed_urls(self, keys: list[str]) -> dict[str, str]:
        exp = int(time.time()) + self.ttl
        return {k: f"{self.base_url}/v1/files/{quote(k)}?exp={exp}&sig={self.sign(k, exp)}" for k in keys}

    def delete(self, keys: list[str]) -> None:
        for k in keys:
            self._path(k).unlink(missing_ok=True)


@lru_cache(maxsize=1)
def get_storage() -> Storage:
    if settings.storage_backend == "supabase":
        return SupabaseStorage(settings.supabase_url, settings.supabase_secret_key,
                               settings.storage_bucket, settings.signed_url_ttl)
    return LocalStorage(settings.local_storage_dir, settings.public_base_url,
                        settings.url_signing_secret, settings.signed_url_ttl)
