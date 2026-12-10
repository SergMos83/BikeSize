"""Defensive readers for the parts of a Telegram `Update` the bot reacts to."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Optional

#: `/start <payload>` deep links that open the frame-photo / feedback flow.
FRAME_COMMAND_PAYLOADS = frozenset({"feedback", "frame", "geometry"})

IMAGE_DOCUMENT_MIME_PREFIX = "image/"

#: `web_app` inline buttons are allowed in private chats only.
PRIVATE_CHAT_TYPE = "private"


def as_mapping(value: Any) -> Optional[Mapping[str, Any]]:
    """`value` as a mapping, or `None` when it is not a JSON object."""
    return value if isinstance(value, Mapping) else None


def read_int(value: Any) -> Optional[int]:
    """Integer id from an update field (`bool` is never an id)."""
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    return value


def read_message(update: Any) -> Optional[Mapping[str, Any]]:
    """The `message` of an update; edited messages and channel posts are skipped."""
    payload = as_mapping(update)
    if payload is None:
        return None
    return as_mapping(payload.get("message"))


def read_chat_id(message: Mapping[str, Any]) -> Optional[int]:
    """Chat to answer to."""
    chat = as_mapping(message.get("chat"))
    return read_int(chat.get("id")) if chat is not None else None


def read_sender(message: Mapping[str, Any]) -> Optional[Mapping[str, Any]]:
    """Author of the message."""
    return as_mapping(message.get("from"))


def read_chat_type(message: Mapping[str, Any]) -> str:
    """`private`, `group`, … — decides whether a `web_app` tile is allowed."""
    chat = as_mapping(message.get("chat"))
    chat_type = chat.get("type") if chat is not None else None
    if isinstance(chat_type, str) and chat_type:
        return chat_type
    return PRIVATE_CHAT_TYPE


def read_text(message: Mapping[str, Any]) -> str:
    """Message text, or the caption of a photo / document message."""
    text = message.get("text")
    if isinstance(text, str):
        return text
    caption = message.get("caption")
    return caption if isinstance(caption, str) else ""


def parse_command(text: str) -> Optional[tuple[str, str]]:
    """`(name, payload)` for `/name@Bot payload`, `None` for a plain message."""
    if not text.startswith("/"):
        return None
    head, _, tail = text.partition(" ")
    name = head[1:].split("@", 1)[0].strip().lower()
    if name == "":
        return None
    return name, tail.strip().lower()


def has_image_attachment(message: Mapping[str, Any]) -> bool:
    """A photo, or a document sent as a picture (a phone screenshot, a PDF scan)."""
    if message.get("photo") is not None:
        return True
    document = as_mapping(message.get("document"))
    if document is None:
        return False
    mime_type = document.get("mime_type")
    return isinstance(mime_type, str) and mime_type.startswith(IMAGE_DOCUMENT_MIME_PREFIX)


def describe_sender(sender: Optional[Mapping[str, Any]]) -> str:
    """`Сергей М (@sergm, id 42)` — the header line of an admin notification."""
    if sender is None:
        return "неизвестный пользователь"
    first_name = sender.get("first_name")
    last_name = sender.get("last_name")
    parts = [part for part in (first_name, last_name) if isinstance(part, str) and part]
    full_name = " ".join(parts) or "без имени"
    username = sender.get("username")
    handle = f"@{username}" if isinstance(username, str) and username else "без username"
    sender_id = read_int(sender.get("id"))
    return f"{full_name} ({handle}, id {sender_id if sender_id is not None else '?'})"
