"""`successful_payment` handling: thank the donor and ping the author."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from app.bot import texts
from app.bot.feedback import send_text
from app.bot.parsing import as_mapping, describe_sender, read_chat_id, read_int, read_sender
from app.bot.telegram_api import TelegramApiCaller


async def handle_successful_payment(
    message: Mapping[str, Any], admin_chat_id: int, call_api: TelegramApiCaller
) -> str:
    """Send a warm thank-you to the donor and a Stars receipt to the author."""
    payment = as_mapping(message.get("successful_payment"))
    if payment is None:
        return "ignored"

    amount = read_int(payment.get("total_amount")) or 0
    sender = read_sender(message)
    chat_id = read_chat_id(message)

    if chat_id is not None:
        await send_text(call_api, chat_id, texts.DONATION_THANKS.format(amount=amount))

    sender_id = read_int(sender.get("id")) if sender is not None else None
    if admin_chat_id > 0 and sender_id != admin_chat_id:
        await send_text(
            call_api,
            admin_chat_id,
            texts.ADMIN_PAYMENT_HEADER.format(
                amount=amount, sender=describe_sender(sender)
            ),
        )

    return "payment"
