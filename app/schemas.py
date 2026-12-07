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
SKIN_TYPES = ["Normal", "Oily", "Dry", "Sensitive"]
CONCERNS = ["Acne", "Dryness", "Redness", "Excess oil", "Dark spots", "Uneven texture"]
SENSITIVITY = ["Not sensitive", "Very sensitive", "Somewhat", "Not sure"]
MAIN_GOALS = ["Clearer skin", "Even skin tone", "More hydration", "Healthier skin"]

# onboarding answers -> the goal tags products are labelled with (drives recommendations)
CONCERN_GOALS = {
    "Acne": ["Reduce Breakouts", "Prevent Acne", "Clearer Skin"],
    "Dryness": ["Hydrate Skin", "Reduce Flakiness"],
    "Redness": ["Reduce Redness", "Soothe Sensitive Skin"],
    "Excess oil": ["Clearer Skin", "Prevent Acne"],
    "Dark spots": ["Even Out Skin Tone"],
    "Uneven texture": ["Smooth Skin Texture"],
}
MAIN_GOAL_GOALS = {
    "Clearer skin": ["Clearer Skin"],
    "Even skin tone": ["Even Out Skin Tone"],
    "More hydration": ["Hydrate Skin"],
    "Healthier skin": ["Maintain Healthy Skin"],
}
SKIN_TYPE_GOALS = {"Dry": ["Hydrate Skin"], "Oily": ["Clearer Skin"], "Sensitive": ["Soothe Sensitive Skin"]}
SENSITIVITY_GOALS = {"Very sensitive": ["Soothe Sensitive Skin"], "Somewhat": ["Soothe Sensitive Skin"]}


class QuizOptions(BaseModel):
    goals: list[str]
    ingredients: list[str]
    feels: list[str]
    skin_types: list[str] = SKIN_TYPES
    concerns: list[str] = CONCERNS
    sensitivity: list[str] = SENSITIVITY
    main_goals: list[str] = MAIN_GOALS


class PreferencesIn(BaseModel):
    goals: list[str] = []
    ingredients: list[str] = []
    skin_type: str | None = None
    concerns: list[str] = []
    sensitivity: str | None = None
    main_goal: str | None = None

    @field_validator("skin_type")
    @classmethod
    def _st(cls, v):
        if v is not None and v not in SKIN_TYPES:
            raise ValueError(f"Unknown skin type: {v}")
        return v

    @field_validator("concerns")
    @classmethod
    def _c(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if x not in CONCERNS]
        if bad:
            raise ValueError(f"Unknown concerns: {', '.join(bad)}")
        return list(dict.fromkeys(v))

    @field_validator("sensitivity")
    @classmethod
    def _se(cls, v):
        if v is not None and v not in SENSITIVITY:
            raise ValueError(f"Unknown sensitivity: {v}")
        return v

    @field_validator("main_goal")
    @classmethod
    def _mg(cls, v):
        if v is not None and v not in MAIN_GOALS:
            raise ValueError(f"Unknown goal: {v}")
        return v

    def derived_goals(self) -> list[str]:
        """Explicit goals plus the goal tags implied by the onboarding answers."""
        out = list(self.goals)
        out += MAIN_GOAL_GOALS.get(self.main_goal or "", [])
        for c in self.concerns:
            out += CONCERN_GOALS[c]
        out += SKIN_TYPE_GOALS.get(self.skin_type or "", [])
        out += SENSITIVITY_GOALS.get(self.sensitivity or "", [])
        return list(dict.fromkeys(out))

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
