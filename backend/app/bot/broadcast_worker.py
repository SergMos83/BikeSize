"""Safe broadcast delivery: audience snapshot, throttled per-bot sends, report.

The FSM, in-memory draft store and message builders live in
``app.bot.broadcast_draft`` and are re-exported below, so every existing caller
(and the tests) keeps importing them from ``app.bot.broadcast_worker``.

Two bots share the audience: every recipient is sent with the token of the bot
that last delivered their update (``bot_users.last_bot_name``), falling back to
``tpc``, so Telegram never rejects a chat/bot pair that never talked.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass
from typing import Any

from aiogram.exceptions import (
    TelegramAPIError,
    TelegramBadRequest,
    TelegramForbiddenError,
)
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import config, texts
from app.bot.broadcast_draft import (
    MAX_BUTTON_TEXT,
    MAX_CAPTION_LENGTH,
    MAX_TEXT_LENGTH,
    SKIP_WORDS,
    BroadcastDraft,
    BroadcastSession,
    BroadcastStates,
    build_message,
    clear_broadcast,
    current_session,
    current_state,
    is_skip_reply,
    reset_broadcasts_for_tests,
    split_button_line,
    start_broadcast,
)
from app.bot.models import BotUser
from app.bot.repository import mark_user_blocked
from app.bot.telegram_api import (
    TelegramApiCaller,
    TelegramApiError,
    make_telegram_caller,
    safe_telegram_call,
)

#: ~20 messages/second keeps the Bot API flood control calm.
BROADCAST_DELAY_SECONDS = 0.05

Sleep = Callable[[float], Awaitable[None]]
#: A recipient is a plain id (legacy `tpc`) or `(user_id, bot_name)`.
Recipient = int | tuple[int, str]
CallerFactory = Callable[[str], TelegramApiCaller]


def _active_filter() -> Any:
    """SQL condition of the broadcast audience (`is_blocked == False`)."""
    return BotUser.is_blocked.is_(False)


async def active_user_ids(session: AsyncSession) -> list[int]:
    """Broadcast recipients, oldest id first (stable delivery order)."""
    stmt = select(BotUser.user_id).where(_active_filter()).order_by(BotUser.user_id)
    return [int(value) for value in (await session.scalars(stmt)).all()]


async def active_recipients(session: AsyncSession) -> list[tuple[int, str]]:
    """Active riders paired with the bot that last delivered their update."""
    stmt = (
        select(BotUser.user_id, BotUser.last_bot_name)
        .where(_active_filter())
        .order_by(BotUser.user_id)
    )
    return [
        (int(user_id), config.normalize_bot_name(bot_name))
        for user_id, bot_name in (await session.execute(stmt)).all()
    ]


async def active_user_count(session: AsyncSession) -> int:
    """Exact preview audience size (`is_blocked == False`)."""
    total = await session.scalar(
        select(func.count()).select_from(BotUser).where(_active_filter())
    )
    return int(total or 0)


def _recipient(value: Recipient) -> tuple[int, str]:
    """`(chat_id, bot_name)` from an id or an `(id, bot_name)` pair."""
    if isinstance(value, tuple):
        user_id, bot_name = value
        return int(user_id), config.normalize_bot_name(bot_name)
    return int(value), config.DEFAULT_BOT_NAME


def bot_caller(bot_name: str) -> TelegramApiCaller:
    """`call_api` bound to `bot_name`'s token (falling back to `tpc`)."""
    token = config.bot_token_for(bot_name) or config.bot_token_for(
        config.DEFAULT_BOT_NAME
    )
    return make_telegram_caller(token)


@dataclass(frozen=True)
class BroadcastResult:
    """Delivery counters rendered into the final admin report."""

    delivered: int
    failed: int
    seconds: float


def format_report(result: BroadcastResult) -> str:
    """`Delivered: X | Blocked/Failed: Y | Time: Zs`."""
    return texts.BROADCAST_REPORT.format(
        delivered=result.delivered,
        failed=result.failed,
        seconds=f"{result.seconds:.1f}",
    )



async def deliver_broadcast(
    recipients: Iterable[Recipient],
    draft: BroadcastDraft,
    session: AsyncSession,
    call_api: TelegramApiCaller,
    *,
    call_api_factory: CallerFactory | None = None,
    delay: float = BROADCAST_DELAY_SECONDS,
    sleep: Sleep = asyncio.sleep,
) -> BroadcastResult:
    """Send the draft to every recipient, throttled and tolerating blocked riders.

    A ``Forbidden`` / ``BadRequest`` answer marks the rider as blocked in
    ``bot_users`` (so the next broadcast skips them); every other Bot API error
    is counted as failed without blocking. ``call_api_factory`` returns the
    caller of the recipient's bot; without it the shared ``call_api`` is used.
    """
    started = time.monotonic()
    delivered = failed = 0
    for index, recipient in enumerate(recipients):
        user_id, bot_name = _recipient(recipient)
        if index and delay > 0:
            await sleep(delay)
        method, payload = build_message(user_id, draft)
        try:
            api = call_api if call_api_factory is None else call_api_factory(bot_name)
            await api(method, payload)
            delivered += 1
        except (TelegramForbiddenError, TelegramBadRequest):
            failed += 1
            if await mark_user_blocked(session, user_id):
                await session.commit()
        except (TelegramAPIError, TelegramApiError):
            failed += 1
    return BroadcastResult(
        delivered=delivered,
        failed=failed,
        seconds=round(time.monotonic() - started, 1),
    )


async def run_broadcast_task(
    recipients: Iterable[Recipient],
    draft: BroadcastDraft,
    admin_chat_id: int,
    call_api: TelegramApiCaller,
    *,
    caller_factory: CallerFactory = bot_caller,
) -> BroadcastResult:
    """Detached delivery: own DB session, per-bot tokens, report to the admin."""
    from app.db.session import AsyncSessionLocal

    async with AsyncSessionLocal() as session:
        result = await deliver_broadcast(
            recipients, draft, session, call_api, call_api_factory=caller_factory
        )
    await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": admin_chat_id, "text": format_report(result)},
    )
    return result


def schedule_broadcast(
    recipients: Iterable[Recipient],
    draft: BroadcastDraft,
    admin_chat_id: int,
    call_api: TelegramApiCaller,
) -> asyncio.Task[BroadcastResult]:
    """Start the background sender without blocking the webhook response."""
    return asyncio.create_task(
        run_broadcast_task(list(recipients), draft, admin_chat_id, call_api)
    )
