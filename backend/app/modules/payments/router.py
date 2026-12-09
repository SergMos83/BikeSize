"""REST endpoints of the payments module."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.bot.telegram_api import TelegramApiError
from app.core.config import settings
from app.modules.payments.schemas import CreateInvoiceRequest, CreateInvoiceResponse
from app.modules.payments.services.stars import create_stars_invoice

router = APIRouter(prefix="/api/v1/payments", tags=["payments"])


@router.post(
    "/create-invoice",
    response_model=CreateInvoiceResponse,
    summary="Create a Telegram Stars donation invoice link",
)
async def create_invoice(req: CreateInvoiceRequest) -> CreateInvoiceResponse:
    """Create a Stars invoice link for the donation flow."""
    if not settings.BOT_TOKEN.strip():
        raise HTTPException(status_code=503, detail="BOT_TOKEN is not configured")
    try:
        invoice_link = await create_stars_invoice(req.amount, req.payload)
    except TelegramApiError as exc:
        # The message never contains the bot token, so it is safe to forward.
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return CreateInvoiceResponse(invoice_link=invoice_link)
