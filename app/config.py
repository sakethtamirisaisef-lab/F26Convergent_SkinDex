"""Settings, read once from environment variables (and an optional .env file)."""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    env = ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_dotenv()


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def _list(name: str) -> list[str]:
    return [x.strip() for x in _env(name).split(",") if x.strip()]


def _db_url(raw: str) -> str:
    # Supabase/Render hand out postgres:// or postgresql:// URLs; SQLAlchemy needs the driver named.
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://"):]
    if raw.startswith("postgresql://"):
        raw = "postgresql+psycopg://" + raw[len("postgresql://"):]
    return raw


@dataclass
class Settings:
    env: str = field(default_factory=lambda: _env("SKINDEX_ENV", "development"))
    database_url: str = field(default_factory=lambda: _db_url(
        _env("DATABASE_URL") or f"sqlite:///{ROOT / 'local.db'}"))

    # Supabase
    supabase_url: str = field(default_factory=lambda: _env("SUPABASE_URL").rstrip("/"))
    supabase_secret_key: str = field(default_factory=lambda: _env("SUPABASE_SECRET_KEY"))
    supabase_jwt_secret: str = field(default_factory=lambda: _env("SUPABASE_JWT_SECRET"))  # legacy HS256 only
    jwt_audience: str = field(default_factory=lambda: _env("SUPABASE_JWT_AUDIENCE", "authenticated"))

    # Photo storage: "supabase" in production, "local" for development
    storage_backend: str = field(default_factory=lambda: _env("STORAGE_BACKEND"))
    storage_bucket: str = field(default_factory=lambda: _env("STORAGE_BUCKET", "checkin-photos"))
    local_storage_dir: Path = field(default_factory=lambda: Path(_env("LOCAL_STORAGE_DIR", str(ROOT / "local_uploads"))))
    public_base_url: str = field(default_factory=lambda: _env("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/"))
    url_signing_secret: str = field(default_factory=lambda: _env("URL_SIGNING_SECRET") or secrets.token_hex(32))
    signed_url_ttl: int = field(default_factory=lambda: int(_env("SIGNED_URL_TTL", "3600")))

    # ML model: a folder holding model.onnx + model.json (see README)
    model_dir: str = field(default_factory=lambda: _env("MODEL_DIR"))

    # optional AI narrative for day-to-day comparisons (Claude). Leave blank to use the built-in summary.
    anthropic_api_key: str = field(default_factory=lambda: _env("ANTHROPIC_API_KEY"))
    anthropic_model: str = field(default_factory=lambda: _env("ANTHROPIC_MODEL", "claude-sonnet-5-5"))
    # fills the community map with clearly-labelled demo members (never enabled in production)
    demo_community: bool = field(default_factory=lambda: _env("DEMO_COMMUNITY", "true").lower() in {"1", "true", "yes"})

    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS"))
    admin_user_ids: list[str] = field(default_factory=lambda: _list("ADMIN_USER_IDS"))

    max_upload_mb: int = field(default_factory=lambda: int(_env("MAX_UPLOAD_MB", "12")))
    photo_max_side: int = 1080
    leaf_every: int = 5

    def __post_init__(self) -> None:
        if not self.storage_backend:
            self.storage_backend = "supabase" if (self.supabase_url and self.supabase_secret_key) else "local"
        if self.env == "production":
            missing = [n for n, v in [("DATABASE_URL", "postgresql" in self.database_url),
                                      ("SUPABASE_URL", self.supabase_url),
                                      ("SUPABASE_SECRET_KEY", self.supabase_secret_key)] if not v]
            if missing:
                raise RuntimeError(f"Missing production settings: {', '.join(missing)}")
            if self.storage_backend != "supabase":
                raise RuntimeError("Production must store photos in Supabase Storage (STORAGE_BACKEND=supabase)")

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


settings = Settings()
