"""`admin:*` / `bcast:*` callback routes for the `/admin` dashboard.

Split out of `handlers_admin` to keep both modules well under the 250-LOC cap.
Every press goes through the shared `AdminFilter`; statistics render
`repository.get_admin_stats`, the preview card shows the exact active audience,
and `🚀 Запустить` starts the throttled background sender.
"""

from __future__ import annotations

import copy
from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import broadcast_worker as broadcast
from app.bot import keyboards, texts
from app.bot.admin_stats_text import format_admin_stats
from app.bot.feedback import answer_callback
from app.bot.handlers_admin import admin_filter, apply_button, send_admin_card
from app.bot.parsing import as_mapping, read_chat_id, read_int
from app.bot.repository import get_admin_stats
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call


async def handle_admin_callback(
    callback: Mapping[str, object], db: AsyncSession, call_api: TelegramApiCaller
) -> str | None:
    """Serve `admin:*` / `bcast:*` presses; `None` when another handler owns it."""
    data = callback.get("data")
    if not isinstance(data, str):
        return None
    if not (
        data.startswith(keyboards.ADMIN_PREFIX)
        or data.startswith(keyboards.BROADCAST_PREFIX)
    ):
        return None
    sender = as_mapping(callback.get("from"))
    user_id = read_int(sender.get("id")) if sender is not None else None
    message = as_mapping(callback.get("message"))
    chat_id = read_chat_id(message) if message is not None else None
    callback_id = callback.get("id")
    callback_key = callback_id if isinstance(callback_id, str) else ""

    if not admin_filter(user_id):
        if callback_key:
            await safe_telegram_call(
                call_api,
                "answerCallbackQuery",
                {"callback_query_id": callback_key, "text": texts.ADMIN_ACCESS_DENIED},
            )
        return "admin_forbidden"
    await answer_callback(call_api, callback_key)

    if data == keyboards.ADMIN_STATS_CALLBACK:
        return await _send_stats(chat_id, db, call_api)
    if data == keyboards.ADMIN_BROADCAST_CALLBACK:
        return await _start_draft(user_id, chat_id, call_api)
    if data == keyboards.BROADCAST_SKIP_CALLBACK:
        return await apply_button(
            user_id, chat_id, texts.BROADCAST_SKIP, db, call_api
        )
    if data == keyboards.BROADCAST_TEST_CALLBACK:
        return await _test_send(user_id, chat_id, call_api)
    if data == keyboards.BROADCAST_START_CALLBACK:
        return await _launch(user_id, chat_id, db, call_api)
    if data == keyboards.BROADCAST_CANCEL_CALLBACK:
        return await _cancel(user_id, chat_id, call_api)
    return "admin_callback_ignored"


async def _send_stats(
    chat_id: int | None, db: AsyncSession, call_api: TelegramApiCaller
) -> str:
    """Render `get_admin_stats` into the admin chat."""
    if chat_id is None:
        return "ignored"
    stats = await get_admin_stats(db)
    sent = await send_admin_card(call_api, chat_id, format_admin_stats(stats))
    return "admin_stats" if sent else "admin_stats_failed"


async def _start_draft(
    user_id: int, chat_id: int | None, call_api: TelegramApiCaller
) -> str:
    """Open a fresh broadcast draft and ask for the content."""
    if chat_id is None:
        return "ignored"
    broadcast.start_broadcast(user_id)
    sent = await send_admin_card(call_api, chat_id, texts.BROADCAST_ASK_CONTENT)
    return "broadcast_content_prompt" if sent else "broadcast_prompt_failed"


async def _test_send(
    user_id: int, chat_id: int | None, call_api: TelegramApiCaller
) -> str:
    """Send the draft to the admin only (`🧪 Тест себе`)."""
    session = broadcast.current_session(user_id)
    if session is None or chat_id is None:
        if chat_id is not None:
            await send_admin_card(call_api, chat_id, texts.BROADCAST_NO_DRAFT)
        return "broadcast_missing"
    method, payload = broadcast.build_message(chat_id, session.draft)
    sent = await safe_telegram_call(call_api, method, payload)
    return "broadcast_test" if sent else "broadcast_test_failed"


async def _launch(
    user_id: int, chat_id: int | None, db: AsyncSession, call_api: TelegramApiCaller
) -> str:
    """Snapshot the active audience and start the detached sender."""
    session = broadcast.current_session(user_id)
    if session is None or chat_id is None:
        if chat_id is not None:
            await send_admin_card(call_api, chat_id, texts.BROADCAST_NO_DRAFT)
        return "broadcast_missing"
    recipients = await broadcast.active_recipients(db)
    if not recipients:
        await send_admin_card(call_api, chat_id, texts.BROADCAST_EMPTY)
        return "broadcast_empty"
    draft = copy.deepcopy(session.draft)
    broadcast.clear_broadcast(user_id)
    broadcast.schedule_broadcast(recipients, draft, chat_id, call_api)
    await send_admin_card(
        call_api, chat_id, texts.BROADCAST_STARTED.format(count=len(recipients))
    )
    return "broadcast_started"


async def _cancel(
    user_id: int, chat_id: int | None, call_api: TelegramApiCaller
) -> str:
    """Drop the draft (`❌ Отмена`)."""
    cleared = broadcast.clear_broadcast(user_id)
    if chat_id is not None:
        await send_admin_card(call_api, chat_id, texts.BROADCAST_CANCELLED)
    return "broadcast_cancelled" if cleared else "broadcast_missing"
