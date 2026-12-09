"""Pydantic v2 DTOs of the payments module."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.modules.payments.services.stars import (
    DEFAULT_STARS_AMOUNT,
    MAX_STARS_AMOUNT,
    MIN_STARS_AMOUNT,
    PAYLOAD_MAX_LENGTH,
)


class CreateInvoiceRequest(BaseModel):
    """Body of `POST /api/v1/payments/create-invoice`."""

    model_config = ConfigDict(str_strip_whitespace=True)

    amount: int = Field(
        default=DEFAULT_STARS_AMOUNT,
        ge=MIN_STARS_AMOUNT,
        le=MAX_STARS_AMOUNT,
        description="Donation size in Telegram Stars.",
    )
    payload: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=PAYLOAD_MAX_LENGTH,
        description="`invoice_payload` echoed back in `successful_payment`.",
    )


class CreateInvoiceResponse(BaseModel):
    """Invoice link the mini app opens with `Telegram.WebApp.openInvoice`."""

    model_config = ConfigDict(populate_by_name=True)

    invoice_link: str = Field(..., alias="invoiceLink")
