"""`POST /api/v1/telegram/webhook` — the bot's single Telegram update sink.

Register it once with

    https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=<host>/api/v1/telegram/webhook

`pre_checkout_query` must be answered within 10 seconds, so it is confirmed
before anything else is inspected. Every update is acknowledged with a 2xx,
otherwise Telegram keeps retrying it.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.bot.feedback import handle_message
from app.bot.parsing import as_mapping, read_chat_id, read_message
from app.bot.payments import handle_successful_payment
from app.bot.telegram_api import (
    TelegramApiCaller,
    call_telegram_api,
    safe_telegram_call,
)
from app.core.config import settings

router = APIRouter(prefix="/api/v1/telegram", tags=["telegram"])


@router.post("/webhook", summary="Telegram Bot API update sink")
async def telegram_webhook(request: Request) -> JSONResponse:
    """Handle one Telegram `Update` and always answer `{"ok": true}`."""
    try:
        update: Any = await request.json()
    except ValueError:
        update = None

    handled = await dispatch_update(update, call_telegram_api)
    return JSONResponse({"ok": True, "handled": handled})


async def dispatch_update(update: Any, call_api: TelegramApiCaller) -> str:
    """Route one update: checkout confirmation, payment, then the feedback flow."""
    payload = as_mapping(update)
    if payload is None:
        return "ignored"

    query = as_mapping(payload.get("pre_checkout_query"))
    query_id = query.get("id") if query is not None else None
    if isinstance(query_id, str) and query_id != "":
        # Stars payments only go through when the checkout query is confirmed.
        confirmed = await safe_telegram_call(
            call_api,
            "answerPreCheckoutQuery",
            {"pre_checkout_query_id": query_id, "ok": True},
        )
        return "pre_checkout_query" if confirmed else "pre_checkout_failed"

    message = read_message(payload)
    if message is None:
        return "ignored"

    admin_chat_id = settings.ADMIN_CHAT_ID
    if as_mapping(message.get("successful_payment")) is not None:
        return await handle_successful_payment(message, admin_chat_id, call_api)

    chat_id = read_chat_id(message)
    if chat_id is None:
        return "ignored"
    if admin_chat_id > 0:
        sender = as_mapping(message.get("from"))
        sender_id = sender.get("id") if sender is not None else None
        if sender_id == admin_chat_id:
            # The author's own messages are never echoed back to the admin chat.
            return "ignored"
    return await handle_message(message, admin_chat_id, chat_id, call_api)
