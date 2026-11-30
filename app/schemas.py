"""Request/response models and the app's fixed vocabularies."""
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

GOALS = [
    "Clearer Skin", "Hydrate Skin", "Minimize Wrinkles", "Reduce Redness", "Reduce Breakouts",
    "Soothe Sensitive Skin", "Smooth Skin Texture", "Even Out Skin Tone", "Maintain Healthy Skin",
    "Reduce Flakiness", "Prevent Acne", "Improve Skin Firmness",
]
INGREDIENTS = [
    "Hyaluronic Acid", "Niacinamide", "Vitamin C", "Retinol", "Salicylic Acid", "Glycolic Acid",
    "Aloe Vera", "Sulfur", "Lactic Acid", "Zinc Oxide", "Peptides", "Ceramides",
]
FEELS = ["Comfortable", "Dry", "Oily", "Sensitive"]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- me ----------
class MeOut(ORM):
    id: uuid.UUID
    email: str | None
    display_name: str
    training_consent: bool
    consent_updated_at: datetime | None
    created_at: datetime
    has_preferences: bool = False


class MePatch(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)
    training_consent: bool | None = None


# ---------- quiz ----------
class QuizOptions(BaseModel):
    goals: list[str]
    ingredients: list[str]
    feels: list[str]


class PreferencesIn(BaseModel):
    goals: list[str] = []
    ingredients: list[str] = []

    @field_validator("goals")
    @classmethod
    def _g(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if x not in GOALS]
        if bad:
            raise ValueError(f"Unknown goals: {', '.join(bad)}")
        return list(dict.fromkeys(v))

    @field_validator("ingredients")
    @classmethod
    def _i(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if x not in INGREDIENTS]
        if bad:
            raise ValueError(f"Unknown ingredients: {', '.join(bad)}")
        return list(dict.fromkeys(v))


class PreferencesOut(PreferencesIn):
    updated_at: datetime | None = None


# ---------- products ----------
class ProductOut(ORM):
    id: int
    slug: str
    brand: str
    name: str
    category: str
    short_name: str
    size: str
    description: str
    image_url: str
    key_ingredients: list[str]
    goals: list[str]
    featured: bool
    shelf: int


class RecommendedProduct(ProductOut):
    score: int
    reasons: list[str]


class CabinetAdd(BaseModel):
    product_id: int


# ---------- entries ----------
class Finding(BaseModel):
    id: str
    name: str
    score: float


class AnalysisOut(ORM):
    status: str
    model_version: str
    findings: list[Finding]
    flagged: bool
    completed_at: datetime | None


class EntryOut(BaseModel):
    id: uuid.UUID
    photo_url: str | None
    feel: str
    note: str
    local_date: str
    created_at: datetime
    quality_warnings: list[str]
    products: list[ProductOut]
    analysis: AnalysisOut | None


class EntryPage(BaseModel):
    items: list[EntryOut]
    next_cursor: str | None


class EntryPatch(BaseModel):
    feel: str | None = None
    note: str | None = Field(default=None, max_length=2000)
    product_ids: list[int] | None = None

    @field_validator("feel")
    @classmethod
    def _feel(cls, v: str | None) -> str | None:
        if v is not None and v not in FEELS:
            raise ValueError(f"feel must be one of {FEELS}")
        return v


class Progress(BaseModel):
    total_checkins: int
    leaves: int
    checkins_this_leaf: int
    leaf_every: int
    current_streak_days: int
    longest_streak_days: int
    checked_in_today: bool
