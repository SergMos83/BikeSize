"""Telegram Stars (XTR) invoice creation via `createInvoiceLink`."""

from __future__ import annotations

from typing import Optional

from app.bot.telegram_api import TelegramApiError, call_telegram_api

MIN_STARS_AMOUNT = 1
MAX_STARS_AMOUNT = 2500
DEFAULT_STARS_AMOUNT = 50
#: `payload` of an invoice is capped by the Bot API at 128 bytes.
PAYLOAD_MAX_LENGTH = 128

INVOICE_TITLE = "Поддержка проекта Велогараж"
INVOICE_DESCRIPTION = "Развитие калькулятора геометрии и добавление новых рам"
DEFAULT_PAYLOAD = "donate_stars"


async def create_stars_invoice(amount: int, custom_payload: Optional[str] = None) -> str:
    """Create a Stars invoice link and return the URL for `WebApp.openInvoice`.

    Stars invoices use `currency: "XTR"` with an empty `provider_token`:
    Telegram itself is the payment provider, so no card acquirer is involved.
    `prices[0].amount` is the number of Stars, not a fiat minor unit.
    """
    result = await call_telegram_api(
        "createInvoiceLink",
        {
            "title": INVOICE_TITLE,
            "description": INVOICE_DESCRIPTION,
            "payload": custom_payload or DEFAULT_PAYLOAD,
            "currency": "XTR",
            "provider_token": "",
            "prices": [{"label": "Донат", "amount": amount}],
        },
    )
    if not isinstance(result, str) or result == "":
        raise TelegramApiError("createInvoiceLink returned no invoice link")
    return result
