"""Admin pre-moderation: two inline approval destinations for pending frames.

Transport stays the lightweight Bot API layer used by the rest of ``app.bot``:
this module builds the ``inline_keyboard`` for a pending frame, parses
``mod:<action>:<frame_id>`` callback data and applies the decision to
``FrameGeometry`` (``moderation_status='approved'`` plus the market flag).
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import texts
from app.bot.parsing import as_mapping, read_chat_id, read_int
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call
from app.modules.geometry.models import FrameGeometry

CALLBACK_PREFIX = "mod"
ACTION_CURRENT = "current"
ACTION_ARCHIVE = "archive"
PENDING_STATUS = "pending"
APPROVED_STATUS = "approved"
MAX_PENDING_PER_MESSAGE = 10

#: Webhook outcome for callback data this module does not own.
IGNORED_OUTCOME = "moderation_ignored"

#: action -> (is_current_market flag, admin confirmation text)
DECISIONS: dict[str, tuple[bool, str]] = {
    ACTION_CURRENT: (True, texts.APPROVED_CURRENT),
    ACTION_ARCHIVE: (False, texts.APPROVED_ARCHIVE),
}


def build_decision_keyboard(frame_id: str) -> dict[str, Any]:
    """Both approval destinations for one pending frame, side by side."""
    return {
        "inline_keyboard": [
            [
                {
                    "text": texts.BUTTON_APPROVE_CURRENT,
                    "callback_data": f"{CALLBACK_PREFIX}:{ACTION_CURRENT}:{frame_id}",
                },
                {
                    "text": texts.BUTTON_APPROVE_ARCHIVE,
                    "callback_data": f"{CALLBACK_PREFIX}:{ACTION_ARCHIVE}:{frame_id}",
                },
            ]
        ]
    }


def parse_callback_data(data: Any) -> tuple[str, str] | None:
    """`(action, frame_id)` for our own callback data, `None` otherwise."""
    if not isinstance(data, str):
        return None
    prefix, _, rest = data.partition(":")
    action, _, frame_id = rest.partition(":")
    if prefix != CALLBACK_PREFIX or action not in DECISIONS or frame_id == "":
        return None
    return action, frame_id


async def apply_decision(
    db: AsyncSession, frame_id: str, *, is_current_market: bool
) -> FrameGeometry | None:
    """Approve the frame and route it to the current or the archive market."""
    frame = await db.get(FrameGeometry, frame_id)
    if frame is None:
        return None
    frame.moderation_status = APPROVED_STATUS
    frame.is_current_market = is_current_market
    await db.commit()
    await db.refresh(frame)
    return frame


def describe_frame(frame: FrameGeometry) -> str:
    """`Merida Big.Nine 500 (2018) • M • mtb` plus the three key metrics."""
    year = f" ({frame.model_year})" if frame.model_year else ""
    return (
        f"{frame.brand} {frame.model}{year} • {frame.size_label} • {frame.discipline}\n"
        f"Stack {frame.stack_mm} / Reach {frame.reach_mm} / ETT {frame.ett_mm}"
    )


async def list_pending_frames(
    db: AsyncSession, limit: int = MAX_PENDING_PER_MESSAGE
) -> list[FrameGeometry]:
    """Oldest quarantined frames first, capped to keep the chat readable."""
    stmt = (
        select(FrameGeometry)
        .where(FrameGeometry.moderation_status == PENDING_STATUS)
        .order_by(FrameGeometry.created_at)
        .limit(limit)
    )
    return list((await db.scalars(stmt)).all())


async def _answer_callback(
    call_api: TelegramApiCaller, callback_id: str, text: str
) -> bool:
    """Acknowledge the press; Telegram retries the update until it is answered."""
    if callback_id == "":
        return False
    return await safe_telegram_call(
        call_api,
        "answerCallbackQuery",
        {"callback_query_id": callback_id, "text": text},
    )


async def handle_callback_query(
    callback: Mapping[str, Any],
    admin_chat_id: int,
    call_api: TelegramApiCaller,
    db: AsyncSession,
) -> str:
    """Answer one inline-button press and apply the chosen market destination."""
    callback_id = callback.get("id")
    callback_key = callback_id if isinstance(callback_id, str) else ""
    message = as_mapping(callback.get("message"))
    chat_id = read_chat_id(message) if message is not None else None
    sender = as_mapping(callback.get("from"))
    sender_id = read_int(sender.get("id")) if sender is not None else None

    parsed = parse_callback_data(callback.get("data"))
    if parsed is None:
        # Not our button: another handler (or nothing) owns this update.
        return IGNORED_OUTCOME

    is_admin = admin_chat_id > 0 and admin_chat_id in (chat_id, sender_id)
    if not is_admin:
        await _answer_callback(call_api, callback_key, texts.ADMIN_ONLY)
        return "moderation_forbidden"

    action, frame_id = parsed
    is_current_market, confirmation = DECISIONS[action]
    frame = await apply_decision(db, frame_id, is_current_market=is_current_market)
    if frame is None:
        await _answer_callback(call_api, callback_key, texts.FRAME_NOT_FOUND)
        return "moderation_missing"

    await _answer_callback(call_api, callback_key, confirmation)
    message_id = read_int(message.get("message_id")) if message is not None else None
    if message_id is not None:
        # Drop the now-stale buttons so the frame cannot be routed twice.
        await safe_telegram_call(
            call_api,
            "editMessageReplyMarkup",
            {
                "chat_id": admin_chat_id,
                "message_id": message_id,
                "reply_markup": {"inline_keyboard": []},
            },
        )
    await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": admin_chat_id, "text": f"{confirmation}\n{describe_frame(frame)}"},
    )
    return f"moderation_{action}"


async def send_pending_report(
    admin_chat_id: int, call_api: TelegramApiCaller, db: AsyncSession
) -> str:
    """`/pending` digest: one message per frame carrying both approval buttons."""
    if admin_chat_id <= 0:
        return "moderation_unavailable"
    frames = await list_pending_frames(db)
    if not frames:
        await safe_telegram_call(
            call_api, "sendMessage", {"chat_id": admin_chat_id, "text": texts.PENDING_EMPTY}
        )
        return "moderation_empty"
    await safe_telegram_call(
        call_api,
        "sendMessage",
        {
            "chat_id": admin_chat_id,
            "text": f"{texts.PENDING_HEADER.format(count=len(frames))}\n{texts.PENDING_HINT}",
        },
    )
    for frame in frames:
        await safe_telegram_call(
            call_api,
            "sendMessage",
            {
                "chat_id": admin_chat_id,
                "text": describe_frame(frame),
                "reply_markup": build_decision_keyboard(frame.id),
            },
        )
    return "moderation_pending"
