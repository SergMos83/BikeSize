"""`/admin` dashboard + broadcast FSM routes, guarded by `AdminFilter`.

Every entry point checks `AdminFilter` (`ADMIN_IDS`, with the legacy single admin
as fallback) before touching the database or the Bot API. Statistics render
`repository.get_admin_stats`; the broadcast flow walks the aiogram FSM defined in
`app.bot.broadcast_worker` and launches a detached, throttled sender.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import config, keyboards, texts
from app.bot import broadcast_worker as broadcast
from app.bot.parsing import (
    as_mapping,
    parse_command,
    read_chat_id,
    read_int,
    read_sender,
    read_text,
)
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call
from app.db.tg_backup import push_db_backup

ADMIN_COMMAND = "admin"
BACKUP_COMMAND = "backup"


class AdminFilter:
    """`message.from_user.id in ADMIN_IDS` guard shared by every admin route."""

    def __init__(self, ids_provider: Any = config.admin_ids) -> None:
        self._ids_provider = ids_provider

    def ids(self) -> tuple[int, ...]:
        """Current allow-list (read per call, so tests / env changes apply)."""
        return tuple(self._ids_provider())

    def __call__(self, user_id: int | None) -> bool:
        return user_id is not None and user_id in self.ids()


admin_filter = AdminFilter()


def _admin_user_id(message: Mapping[str, Any]) -> int | None:
    """Telegram id of the message author."""
    sender = read_sender(message)
    return read_int(sender.get("id")) if sender is not None else None


def _photo_file_id(message: Mapping[str, Any]) -> str | None:
    """Largest photo file id of a photo message, `None` for plain text."""
    photos = message.get("photo")
    if not isinstance(photos, list) or not photos:
        return None
    largest = as_mapping(photos[-1])
    file_id = largest.get("file_id") if largest is not None else None
    return file_id if isinstance(file_id, str) and file_id else None


async def _send(
    call_api: TelegramApiCaller,
    chat_id: int,
    text: str,
    reply_markup: Mapping[str, Any] | None = None,
) -> bool:
    """`sendMessage` with an optional inline keyboard."""
    payload: dict[str, Any] = {"chat_id": chat_id, "text": text}
    if reply_markup is not None:
        payload["reply_markup"] = dict(reply_markup)
    return await safe_telegram_call(call_api, "sendMessage", payload)


async def handle_admin_message(
    message: Mapping[str, Any], db: AsyncSession, call_api: TelegramApiCaller
) -> str | None:
    """Serve `/admin` and the broadcast FSM input; `None` for anything else."""
    command = parse_command(read_text(message))
    if command is not None:
        if command[0] == ADMIN_COMMAND:
            return await handle_admin_command(message, call_api)
        if command[0] == BACKUP_COMMAND:
            return await handle_backup_command(message, call_api)
        return None

    user_id = _admin_user_id(message)
    if not admin_filter(user_id):
        return None
    state = broadcast.current_state(user_id)
    if state == broadcast.BroadcastStates.waiting_content.state:
        return await _receive_content(message, user_id, call_api)
    if state == broadcast.BroadcastStates.waiting_button.state:
        return await _apply_button(user_id, read_chat_id(message), read_text(message), db, call_api)
    return None


async def handle_admin_command(
    message: Mapping[str, Any], call_api: TelegramApiCaller
) -> str:
    """`/admin` вЂ” the inline menu, or a silent denial for everybody else."""
    if not admin_filter(_admin_user_id(message)):
        return "admin_forbidden"
    chat_id = read_chat_id(message)
    if chat_id is None:
        return "ignored"
    sent = await _send(
        call_api, chat_id, texts.ADMIN_MENU_TEXT, keyboards.build_admin_menu_keyboard()
    )
    return "admin_menu" if sent else "admin_menu_failed"


async def handle_backup_command(
    message: Mapping[str, Any], call_api: TelegramApiCaller
) -> str:
    """`/backup` — trigger an immediate SQLite backup to the private channel."""
    if not admin_filter(_admin_user_id(message)):
        return "admin_forbidden"
    chat_id = read_chat_id(message)
    if chat_id is None:
        return "ignored"
    if not config.backups_enabled():
        await _send(call_api, chat_id, texts.ADMIN_BACKUP_DISABLED)
        return "backup_disabled"
    ok = await push_db_backup()
    await _send(
        call_api, chat_id, texts.ADMIN_BACKUP_SENT if ok else texts.ADMIN_BACKUP_FAILED
    )
    return "admin_backup" if ok else "admin_backup_failed"


async def _receive_content(
    message: Mapping[str, Any], user_id: int, call_api: TelegramApiCaller
) -> str:
    """Store the draft content and ask for the optional inline button."""
    session = broadcast.current_session(user_id)
    chat_id = read_chat_id(message)
    if session is None or chat_id is None:
        return "broadcast_missing"
    photo_file_id = _photo_file_id(message)
    text = read_text(message).strip()
    if not text and photo_file_id is None:
        await _send(call_api, chat_id, texts.BROADCAST_CONTENT_MISSING)
        return "broadcast_content_missing"
    limit = broadcast.MAX_CAPTION_LENGTH if photo_file_id else broadcast.MAX_TEXT_LENGTH
    session.draft.text = text[:limit] or None
    session.draft.photo_file_id = photo_file_id
    session.state = broadcast.BroadcastStates.waiting_button.state
    await _send(
        call_api,
        chat_id,
        texts.BROADCAST_ASK_BUTTON,
        keyboards.build_broadcast_skip_keyboard(),
    )
    return "broadcast_button_prompt"


async def _apply_button(
    user_id: int,
    chat_id: int | None,
    raw: str,
    db: AsyncSession,
    call_api: TelegramApiCaller,
) -> str:
    """Parse `РўРµРєСЃС‚ | https://...` / В«РџСЂРѕРїСѓСЃС‚РёС‚СЊВ» and show the exact preview."""
    session = broadcast.current_session(user_id)
    if session is None:
        if chat_id is not None:
            await _send(call_api, chat_id, texts.BROADCAST_NO_DRAFT)
        return "broadcast_missing"
    if broadcast.is_skip_reply(raw):
        session.draft.button_text = None
        session.draft.button_url = None
    else:
        parsed = broadcast.split_button_line(raw)
        if parsed is None:
            if chat_id is not None:
                await _send(call_api, chat_id, texts.BROADCAST_BUTTON_INVALID)
            return "broadcast_button_invalid"
        session.draft.button_text, session.draft.button_url = parsed
    session.state = broadcast.BroadcastStates.confirm.state
    await _send_preview(chat_id, session.draft, db, call_api)
    return "broadcast_preview"


async def _send_preview(
    chat_id: int | None,
    draft: broadcast.BroadcastDraft,
    db: AsyncSession,
    call_api: TelegramApiCaller,
) -> None:
    """The rendered draft plus the target-count control card."""
    if chat_id is None:
        return
    method, payload = broadcast.build_message(chat_id, draft)
    await safe_telegram_call(call_api, method, payload)
    count = await broadcast.active_user_count(db)
    await _send(
        call_api,
        chat_id,
        texts.BROADCAST_PREVIEW_HEADER.format(count=count),
        keyboards.build_broadcast_controls_keyboard(),
    )


#: Public wrappers used by `handlers_admin_actions` (broadcast callbacks).
apply_button = _apply_button
send_admin_card = _send


