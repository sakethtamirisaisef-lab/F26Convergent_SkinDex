"""Engine, sessions, and ORM models (portable: Postgres in prod, SQLite for quick local runs/tests)."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Iterator

from sqlalchemy import (JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text,
                        UniqueConstraint, Uuid, create_engine, event)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

from .config import settings

JSONType = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def make_engine(url: str):
    if url.startswith("sqlite"):
        eng = create_engine(url, connect_args={"check_same_thread": False})

        @event.listens_for(eng, "connect")
        def _fk(conn, _):
            conn.execute("PRAGMA foreign_keys=ON")
        return eng
    # prepare_threshold=None keeps psycopg compatible with Supabase's transaction pooler (port 6543)
    return create_engine(url, pool_pre_ping=True, pool_size=5, max_overflow=5,
                         connect_args={"prepare_threshold": None})


engine = make_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class Base(DeclarativeBase):
    pass


class Profile(Base):
    """App-side profile for a Supabase Auth user. id == auth.users.id (the JWT 'sub')."""
    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    email: Mapped[str | None] = mapped_column(String(320))
    display_name: Mapped[str] = mapped_column(String(80), default="")
    training_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Preferences(Base):
    __tablename__ = "preferences"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True)
    goals: Mapped[list] = mapped_column(JSONType, default=list)
    ingredients: Mapped[list] = mapped_column(JSONType, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    brand: Mapped[str] = mapped_column(String(80))
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(40), index=True)
    short_name: Mapped[str] = mapped_column(String(60))
    size: Mapped[str] = mapped_column(String(60), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str] = mapped_column(String(500), default="")
    key_ingredients: Mapped[list] = mapped_column(JSONType, default=list)
    goals: Mapped[list] = mapped_column(JSONType, default=list)
    featured: Mapped[bool] = mapped_column(Boolean, default=True)
    shelf: Mapped[int] = mapped_column(Integer, default=0)


class CabinetItem(Base):
    __tablename__ = "cabinet_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    product: Mapped[Product] = relationship(lazy="joined")


class EntryProduct(Base):
    __tablename__ = "entry_products"

    entry_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("entries.id", ondelete="CASCADE"), primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)


class Entry(Base):
    """One skin check-in."""
    __tablename__ = "entries"
    __table_args__ = (Index("ix_entries_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    photo_key: Mapped[str] = mapped_column(String(200))
    feel: Mapped[str] = mapped_column(String(20))
    note: Mapped[str] = mapped_column(Text, default="")
    local_date: Mapped[str] = mapped_column(String(10))           # YYYY-MM-DD in the user's timezone
    quality: Mapped[dict] = mapped_column(JSONType, default=dict)  # brightness, sharpness, warnings
    training_eligible: Mapped[bool] = mapped_column(Boolean, default=False)  # consent at time of capture
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    products: Mapped[list[Product]] = relationship(secondary="entry_products", lazy="selectin")
    analysis: Mapped["Analysis | None"] = relationship(back_populates="entry", uselist=False,
                                                       cascade="all, delete-orphan", lazy="selectin")


class Analysis(Base):
    """Output of the skin model for one entry."""
    __tablename__ = "analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    entry_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("entries.id", ondelete="CASCADE"), unique=True)
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | done | failed | skipped
    model_version: Mapped[str] = mapped_column(String(60), default="")
    scores: Mapped[dict] = mapped_column(JSONType, default=dict)       # label id -> probability
    findings: Mapped[list] = mapped_column(JSONType, default=list)     # top labels shown to the patient
    flagged: Mapped[bool] = mapped_column(Boolean, default=False)      # suggest a dermatologist look
    error: Mapped[str] = mapped_column(Text, default="")
    latency_ms: Mapped[float | None] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    entry: Mapped[Entry] = relationship(back_populates="analysis")
