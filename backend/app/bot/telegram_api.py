"""Minimal Telegram Bot API transport shared by the payment and feedback flows."""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Mapping
from typing import Any

import httpx

from app.core.config import settings

TELEGRAM_API_BASE = "https://api.telegram.org"
TELEGRAM_TIMEOUT_SECONDS = 10.0

#: `call_api(method, payload)` returns the Bot API `result` or raises `TelegramApiError`.
TelegramApiCaller = Callable[[str, Mapping[str, Any]], Awaitable[Any]]


class TelegramApiError(RuntimeError):
    """Bot API is unreachable, answered with a non-JSON body or `ok: false`."""


async def call_telegram_api(method: str, payload: Mapping[str, Any]) -> Any:
    """Call a Bot API method and return its `result` field.

    The token comes from `BOT_TOKEN` and is embedded into `/bot<token>/<method>`;
    it never reaches the logs or a client-facing error message.
    """
    token = settings.BOT_TOKEN.strip()
    if not token:
        raise TelegramApiError("BOT_TOKEN is not configured")
    url = f"{TELEGRAM_API_BASE}/bot{token}/{method}"
    try:
        async with httpx.AsyncClient(timeout=TELEGRAM_TIMEOUT_SECONDS) as client:
            response = await client.post(url, json=dict(payload))
    except httpx.HTTPError as exc:
        raise TelegramApiError(f"Bot API is unreachable: {exc}") from exc
    try:
        data: Any = response.json()
    except ValueError as exc:
        raise TelegramApiError("Bot API answered with a non-JSON body") from exc
    if not isinstance(data, dict) or data.get("ok") is not True:
        description = data.get("description") if isinstance(data, dict) else None
        raise TelegramApiError(str(description or "Bot API answered with an error"))
    return data.get("result")


async def safe_telegram_call(
    call_api: TelegramApiCaller, method: str, payload: Mapping[str, Any]
) -> bool:
    """Boolean view of `call_api`: `True` only when Telegram accepted the call."""
    try:
        await call_api(method, payload)
    except TelegramApiError:
        return False
    return True
