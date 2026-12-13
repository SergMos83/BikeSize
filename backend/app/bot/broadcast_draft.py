"""Broadcast FSM, in-memory draft store and message building.

Split out of ``broadcast_worker`` (which stays the delivery half) so both files
stay well under the 250-LOC cap. The bot is webhook-based, so the FSM is a small
in-memory store keyed by the admin's Telegram id; the state names are real
aiogram ``StatesGroup`` states.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse

from aiogram.fsm.state import State, StatesGroup

MAX_TEXT_LENGTH = 4096
MAX_CAPTION_LENGTH = 1024
MAX_BUTTON_TEXT = 64
#: Replies that mean "no inline URL button".
SKIP_WORDS = frozenset({"skip", "пропустить", "-"})


class BroadcastStates(StatesGroup):
    """aiogram FSM states of the broadcast draft flow."""

    waiting_content = State()
    waiting_button = State()
    confirm = State()


@dataclass
class BroadcastDraft:
    """What will be delivered: text, or a photo with a caption, plus a button."""

    text: str | None = None
    photo_file_id: str | None = None
    button_text: str | None = None
    button_url: str | None = None

    def reply_markup(self) -> dict[str, Any] | None:
        """Inline keyboard of the optional URL button (`None` when skipped)."""
        if self.button_text and self.button_url:
            return {
                "inline_keyboard": [
                    [{"text": self.button_text, "url": self.button_url}]
                ]
            }
        return None


@dataclass
class BroadcastSession:
    """One admin's draft plus the current FSM state."""

    state: str
    draft: BroadcastDraft = field(default_factory=BroadcastDraft)


_sessions: dict[int, BroadcastSession] = {}


def current_session(user_id: int) -> BroadcastSession | None:
    """The active FSM session of `user_id`, if any."""
    return _sessions.get(user_id)


def current_state(user_id: int) -> str | None:
    """Current aiogram state string (`"BroadcastStates:confirm"`, …)."""
    session = _sessions.get(user_id)
    return session.state if session is not None else None


def start_broadcast(user_id: int) -> BroadcastSession:
    """Open a fresh draft and wait for the content message."""
    session = BroadcastSession(state=BroadcastStates.waiting_content.state)
    _sessions[user_id] = session
    return session


def clear_broadcast(user_id: int) -> bool:
    """Forget the draft; `False` when there was nothing to clear."""
    return _sessions.pop(user_id, None) is not None


def reset_broadcasts_for_tests() -> None:
    """Drop every in-memory draft (test isolation)."""
    _sessions.clear()


def is_skip_reply(raw: str) -> bool:
    """`True` for «Skip» / «Пропустить» / «-»."""
    return raw.strip().lower() in SKIP_WORDS


def split_button_line(raw: str) -> tuple[str, str] | None:
    """`(label, https-url)` from ``Текст | https://...``, `None` when invalid."""
    label, separator, url = raw.rpartition("|")
    label, url = label.strip(), url.strip()
    parsed = urlparse(url)
    if not separator or not label or len(label) > MAX_BUTTON_TEXT:
        return None
    if parsed.scheme != "https" or not parsed.netloc:
        return None
    return label, url


def build_message(
    chat_id: int, draft: BroadcastDraft
) -> tuple[str, dict[str, Any]]:
    """Bot API method + payload for the draft (photo caption or plain text)."""
    markup = draft.reply_markup()
    if draft.photo_file_id:
        method = "sendPhoto"
        payload: dict[str, Any] = {
            "chat_id": chat_id,
            "photo": draft.photo_file_id,
            "caption": draft.text or "",
        }
    else:
        method = "sendMessage"
        payload = {"chat_id": chat_id, "text": draft.text or ""}
    if markup is not None:
        payload["reply_markup"] = markup
    return method, payload
