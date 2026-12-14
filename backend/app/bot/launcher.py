"""Inline WebApp launcher tiles — the bot's doors into both mini apps.

`web_app` buttons are private-chat only, so a group gets the same tile as a
plain `url` button instead of a `sendMessage` Telegram would reject. Only an
absolute `https://` URL may become a tile target: a typo in `.env` falls back to
the hard-coded production URL instead of breaking the keyboard.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any
from urllib.parse import urlparse

from app.bot import texts
from app.bot.parsing import PRIVATE_CHAT_TYPE
from app.core.config import settings

#: `callback_data` of the «📸 Прислать фото рамы / Идея» tile.
FEEDBACK_CALLBACK_DATA = "feedback_prompt"

DEFAULT_BIKESIZE_WEBAPP_URL = "https://bikesizecalc.vercel.app/"
DEFAULT_TIRE_WEBAPP_URL = "https://tire-pressure-calc.vercel.app/"


def resolve_web_app_url(raw: Any, fallback: str) -> str:
    """`raw` when it is an absolute HTTPS URL, `fallback` otherwise."""
    if isinstance(raw, str):
        candidate = raw.strip()
        parsed = urlparse(candidate)
        if parsed.scheme == "https" and parsed.netloc:
            return candidate
    return fallback


def bikesize_web_app_url() -> str:
    """Bike-size mini app URL (`BIKESIZE_WEBAPP_URL` or its default)."""
    return resolve_web_app_url(
        settings.BIKESIZE_WEBAPP_URL, DEFAULT_BIKESIZE_WEBAPP_URL
    )


def tire_web_app_url() -> str:
    """Tire-pressure mini app URL (`TIRE_WEBAPP_URL` or its default)."""
    return resolve_web_app_url(settings.TIRE_WEBAPP_URL, DEFAULT_TIRE_WEBAPP_URL)


def web_app_tile(text: str, url: str, chat_type: str = PRIVATE_CHAT_TYPE) -> dict[str, Any]:
    """One launcher tile: `web_app` in a private chat, a plain link elsewhere."""
    if chat_type == PRIVATE_CHAT_TYPE:
        return {"text": text, "web_app": {"url": url}}
    return {"text": text, "url": url}


def feedback_tile() -> dict[str, Any]:
    """Opens the feedback flow through `callback_data`, no URL involved."""
    return {
        "text": texts.BUTTON_START_FEEDBACK,
        "callback_data": FEEDBACK_CALLBACK_DATA,
    }


def build_start_keyboard(
    chat_type: str = PRIVATE_CHAT_TYPE,
) -> dict[str, Any]:
    """Three stacked tiles: frame size, tire pressure, frame photo / idea."""
    return {
        "inline_keyboard": [
            [web_app_tile(texts.BUTTON_START_SIZE, bikesize_web_app_url(), chat_type)],
            [web_app_tile(texts.BUTTON_START_TIRE, tire_web_app_url(), chat_type)],
            [feedback_tile()],
        ]
    }


def build_launcher_keyboard(
    button_text: str, url: str, chat_type: str = PRIVATE_CHAT_TYPE
) -> dict[str, Any]:
    """Single-tile launch card used by `/size`, `/tire` and `/gear`."""
    return {"inline_keyboard": [[web_app_tile(button_text, url, chat_type)]]}


def chat_type_of(message: Mapping[str, Any]) -> str:
    """Chat type of an update message (`private` when Telegram omits it)."""
    chat = message.get("chat")
    chat_type = chat.get("type") if isinstance(chat, Mapping) else None
    if isinstance(chat_type, str) and chat_type:
        return chat_type
    return PRIVATE_CHAT_TYPE
