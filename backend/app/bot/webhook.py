"""`POST /api/v1/telegram/webhook` — the bot's single Telegram update sink.

Register it once with

    https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=<host>/api/v1/telegram/webhook

`pre_checkout_query` must be answered within 10 seconds, so it is confirmed
before anything else is inspected. Every update is acknowledged with a 2xx,
otherwise Telegram keeps retrying it.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import config, texts
from app.bot.feedback import (
    handle_feedback_callback,
    handle_message,
    is_admin_launcher_command,
)
from app.bot.moderation import (
    IGNORED_OUTCOME as MODERATION_IGNORED,
    handle_callback_query,
    send_pending_report,
)
from app.bot.parsing import (
    as_mapping,
    parse_command,
    read_chat_id,
    read_message,
    read_text,
)
from app.bot.payments import handle_successful_payment
from app.bot.runner import (
    handle_admin_callback,
    handle_admin_message,
    handle_hub_callback,
    route_user_command,
)
from app.bot.stats import STATS_COMMAND, handle_stats_command
from app.bot.telegram_api import (
    TelegramApiCaller,
    make_telegram_caller,
    safe_telegram_call,
)
from app.core.config import settings
from app.db.session import get_db

router = APIRouter(prefix="/api/v1/telegram", tags=["telegram"])
#: Public `/webhook/...` aliases — the exact URLs `setWebhook` registers.
public_router = APIRouter(tags=["telegram"])


async def handle_update_request(
    request: Request, db: AsyncSession, bot_name: str, bot_token: str
) -> JSONResponse:
    """Parse one update, bind that bot's token and always answer 2xx."""
    try:
        update: Any = await request.json()
    except ValueError:
        update = None
    call_api = make_telegram_caller(bot_token)
    handled = await dispatch_update(update, call_api, db, bot_name=bot_name)
    return JSONResponse({"ok": True, "bot": bot_name, "handled": handled})


async def _dispatch_named(
    bot_name: str, request: Request, db: AsyncSession
) -> JSONResponse:
    """Resolve the bot of a dynamic path; an unknown bot gets a clean `404`."""
    resolved_name, bot_token = config.resolve_bot(bot_name)
    if not resolved_name:
        return JSONResponse(
            {"ok": False, "error": "unknown_bot", "bot": bot_name}, status_code=404
        )
    return await handle_update_request(request, db, resolved_name, bot_token)


@router.post("/webhook", summary="Telegram Bot API update sink")
async def telegram_webhook(
    request: Request, db: AsyncSession = Depends(get_db)
) -> JSONResponse:
    """Legacy single-bot sink: always the `tpc` bot (zero-downtime upgrade)."""
    bot_name, bot_token = config.resolve_bot(config.DEFAULT_BOT_NAME)
    return await handle_update_request(request, db, bot_name, bot_token)


@router.post("/webhook/{bot_name}", summary="Telegram Bot API multi-bot update sink")
async def telegram_webhook_named(
    bot_name: str, request: Request, db: AsyncSession = Depends(get_db)
) -> JSONResponse:
    """`/api/v1/telegram/webhook/{bot_name}` (prefixed alias of the public path)."""
    return await _dispatch_named(bot_name, request, db)


@public_router.post("/webhook", summary="Telegram Bot API update sink")
async def public_webhook(
    request: Request, db: AsyncSession = Depends(get_db)
) -> JSONResponse:
    """Legacy public `/webhook` sink: always the `tpc` bot."""
    bot_name, bot_token = config.resolve_bot(config.DEFAULT_BOT_NAME)
    return await handle_update_request(request, db, bot_name, bot_token)


@public_router.post(
    "/webhook/{bot_name}", summary="Telegram Bot API multi-bot update sink"
)
async def public_webhook_named(
    bot_name: str, request: Request, db: AsyncSession = Depends(get_db)
) -> JSONResponse:
    """`/webhook/{bot_name}` — the URL registered on startup for each bot."""
    return await _dispatch_named(bot_name, request, db)


async def dispatch_update(
    update: Any,
    call_api: TelegramApiCaller,
    db: AsyncSession,
    bot_name: str = config.DEFAULT_BOT_NAME,
) -> str:
    """Route one update: moderation buttons, checkout, payment, feedback."""
    payload = as_mapping(update)
    if payload is None:
        return "ignored"

    callback = as_mapping(payload.get("callback_query"))
    if callback is not None:
        # Admin pre-moderation: «Одобрить в актуальные» / «Одобрить в архив».
        outcome = await handle_callback_query(
            callback, settings.ADMIN_CHAT_ID, call_api, db
        )
        if outcome != MODERATION_IGNORED:
            return outcome
        # `/admin` dashboard + broadcast controls (`admin:*`, `bcast:*`).
        admin_outcome = await handle_admin_callback(callback, db, call_api)
        if admin_outcome is not None:
            return admin_outcome
        # VeloGarage Hub: `hub:community`, `hub:support`, `hub:donate:<N>`.
        hub_outcome = await handle_hub_callback(callback, db, call_api, bot_name)
        if hub_outcome is not None:
            return hub_outcome
        # Not a hub button: the «📸 Прислать фото рамы / Идея» tile.
        return await handle_feedback_callback(callback, call_api)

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
        return await handle_successful_payment(
            message, admin_chat_id, call_api, db, bot_name=bot_name
        )

    chat_id = read_chat_id(message)
    if chat_id is None:
        return "ignored"
    command = parse_command(read_text(message))
    if command is not None and command[0] == STATS_COMMAND:
        # Admin-only funnel report; every other sender is silently ignored.
        return await handle_stats_command(
            message, settings.ADMIN_TELEGRAM_ID, call_api, db
        )
    # `/admin` menu plus the broadcast FSM input (guarded by `AdminFilter`).
    admin_outcome = await handle_admin_message(message, db, call_api)
    if admin_outcome is not None:
        return admin_outcome
    if admin_chat_id > 0:
        sender = as_mapping(message.get("from"))
        sender_id = sender.get("id") if sender is not None else None
        if sender_id == admin_chat_id:
            if command is not None and command[0] == texts.COMMAND_PENDING:
                # `/pending` lists quarantined frames with both approval buttons.
                return await send_pending_report(admin_chat_id, call_api, db)
            if command is None or not is_admin_launcher_command(command):
                # The author's own messages are never echoed back to the admin chat.
                return "ignored"
            # Launcher / help commands fall through so the owner can test the tiles.
    # `/start`, `/help` (hub) and `/gear` (GearLab) go through `route_user_command`
    # with rider attribution; `/size`, `/tire`, `/feedback` stay in `feedback.py`.
    hub_outcome = await route_user_command(message, db, call_api, bot_name)
    if hub_outcome is not None:
        return hub_outcome
    return await handle_message(message, admin_chat_id, chat_id, call_api)
