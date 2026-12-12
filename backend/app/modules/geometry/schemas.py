"""Pydantic v2 DTOs for the geometry module (Stage 1 MVP)."""

from __future__ import annotations

from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class DisciplineEnum(str, Enum):
    """Supported bike disciplines."""

    ROAD = "road"
    GRAVEL = "gravel"
    MTB = "mtb"
    CITY = "city"


class DreamCardRequest(BaseModel):
    """Payload required to render a shareable Dream Bike card."""

    model_config = ConfigDict(str_strip_whitespace=True)

    discipline: DisciplineEnum
    height_cm: int = Field(..., ge=130, le=230)
    # ge=0 keeps the "unknown inseam" checkbox (sent as 0) valid instead of a 422.
    inseam_cm: float = Field(..., ge=0, le=120)
    recommended_size: str = Field(..., max_length=24)
    target_stack_mm: int = Field(..., ge=300, le=900)
    target_reach_mm: int = Field(..., ge=200, le=700)
    saddle_height_mm: int = Field(..., ge=50, le=1200)
    popular_bike_name: Optional[str] = Field(
        default=None,
        max_length=64,
        description="Popular bike label override; falls back to the discipline mock.",
    )


class FrameBenchmarkDTO(BaseModel):
    """Static frame benchmark used by the Stage 1 card generator."""

    brand: str = Field(..., max_length=64)
    model: str = Field(..., max_length=128)
    size_label: str = Field(..., max_length=16)
    stack_mm: int = Field(..., ge=400, le=800)
    reach_mm: int = Field(..., ge=300, le=600)
    price_tier: str = Field(..., max_length=16)


class MatchRequest(BaseModel):
    """Rider metrics plus target frame geometry sent to the matching engine."""

    discipline: DisciplineEnum
    height_cm: int = Field(..., ge=130, le=230)
    inseam_cm: float = Field(..., ge=0, le=120)
    target_stack_mm: int = Field(..., ge=400, le=800)
    target_reach_mm: int = Field(..., ge=300, le=600)
    # Easter egg / test profiles (extreme proportions): stored with `is_anomaly`
    # so B2B demand analytics can filter them out.
    is_anomaly: bool = False


class MatchedBikeDTO(BaseModel):
    """One candidate frame size scored against the rider targets."""

    id: str
    brand: str
    model: str
    size_label: str
    stack_mm: int
    reach_mm: int
    ett_mm: int
    stack_diff_mm: int
    reach_diff_mm: int
    fit_score: int
    badges: list[str]


class MatchResponse(BaseModel):
    """Ranked matches plus the closest Dream Bike benchmark."""

    matches: list[MatchedBikeDTO]
    dream_bike: Optional[FrameBenchmarkDTO] = None


class FrameCatalogItemDTO(BaseModel):
    """One approved frame size listed in the Frame Directory & Comparison tab."""

    id: str
    brand: str
    model: str
    discipline: DisciplineEnum
    size_label: str
    stack_mm: int
    reach_mm: int
    ett_mm: int
    claimed_min_height_cm: Optional[int] = None
    claimed_max_height_cm: Optional[int] = None
    sta_deg: Optional[float] = None
    hta_deg: Optional[float] = None
    standover_mm: Optional[int] = None
    wheelbase_mm: Optional[int] = None
    # Schema v2.0 contour fields: optional, so 16-field rows serialize with null.
    seat_tube_mm: Optional[int] = None
    head_tube_mm: Optional[int] = None
    chainstay_mm: Optional[int] = None
    bb_drop_mm: Optional[float] = None
    fork_rake_mm: Optional[float] = None
    front_center_mm: Optional[float] = None
    trail_mm: Optional[float] = None
    is_current_market: bool = True
    model_year: Optional[int] = None


class FrameImportItem(BaseModel):
    """One frame size supplied by the admin JSON bulk-import payload."""

    brand: str = Field(..., max_length=64)
    model: str = Field(..., max_length=128)
    discipline: DisciplineEnum
    size_label: str = Field(..., max_length=16)
    stack_mm: int = Field(..., ge=300, le=900)
    reach_mm: int = Field(..., ge=200, le=700)
    ett_mm: int = Field(..., ge=300, le=900)
    claimed_min_height_cm: Optional[int] = None
    claimed_max_height_cm: Optional[int] = None
    sta_deg: Optional[float] = None
    hta_deg: Optional[float] = None
    standover_mm: Optional[int] = None
    wheelbase_mm: Optional[int] = None
    # Schema v2.0 contour fields (all optional: legacy payloads omit them).
    seat_tube_mm: Optional[int] = None
    head_tube_mm: Optional[int] = None
    chainstay_mm: Optional[int] = None
    bb_drop_mm: Optional[float] = None
    fork_rake_mm: Optional[float] = None
    front_center_mm: Optional[float] = None
    trail_mm: Optional[float] = None
    is_dream_benchmark: bool = False
    is_current_market: bool = True
    model_year: Optional[int] = Field(default=None, ge=1990, le=2030)


class JsonImportRequest(BaseModel):
    """Bulk import body: the list of frame sizes to insert."""

    frames: list[FrameImportItem]


class JsonImportResponse(BaseModel):
    """Import outcome counters plus human-readable sanity-check errors."""

    inserted: int
    skipped_duplicates: int
    errors: list[str]
