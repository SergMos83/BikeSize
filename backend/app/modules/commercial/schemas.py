"""Pydantic v2 DTOs for the commercial slot API."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class CommercialMode(str, Enum):
    """Supported commercial slot modes."""

    CPA = "cpa"
    B2B_PITCH = "b2b_pitch"
    SPONSOR = "sponsor"


class CommercialSlotDTO(BaseModel):
    """Active slot configuration consumed by the mini app."""

    model_config = ConfigDict(from_attributes=True)

    is_active: bool
    mode: CommercialMode
    button_text_template: str
    url_template: str
    erid_label: Optional[str] = None
    updated_at: Optional[datetime] = None


class CommercialSlotUpdate(BaseModel):
    """Admin partial update; omitted fields keep their stored value."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    is_active: Optional[bool] = None
    mode: Optional[CommercialMode] = None
    button_text_template: Optional[str] = Field(default=None, max_length=256)
    url_template: Optional[str] = Field(default=None, max_length=512)
    erid_label: Optional[str] = Field(default=None, max_length=256)


class SlotClickRequest(BaseModel):
    """Click payload posted by the mini app (bike context is optional)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    mode: Optional[str] = Field(default=None, max_length=16)
    brand: Optional[str] = Field(default=None, max_length=64)
    model: Optional[str] = Field(default=None, max_length=128)
    size: Optional[str] = Field(default=None, max_length=16)
    discipline: Optional[str] = Field(default=None, max_length=16)


class SlotClickResponse(BaseModel):
    """Acknowledgement for a logged click."""

    ok: bool = True
