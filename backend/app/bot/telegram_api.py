"""Minimal Telegram Bot API transport shared by the payment and feedback flows.

Bot API failures are raised as the aiogram exception family
(``TelegramForbiddenError`` / ``TelegramBadRequest``) so the broadcast worker can
tell "the rider blocked the bot" apart from a transient error, while the rest of
the handlers keep using the boolean ``safe_telegram_call`` view.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Mapping
from typing import Any

import httpx
from aiogram.exceptions import TelegramAPIError, TelegramBadRequest, TelegramForbiddenError

from app.core.config import settings

TELEGRAM_API_BASE = "https://api.telegram.org"
TELEGRAM_TIMEOUT_SECONDS = 10.0
TELEGRAM_FORBIDDEN_CODE = 403
TELEGRAM_BAD_REQUEST_CODE = 400

#: `call_api(method, payload)` returns the Bot API `result` or raises.
TelegramApiCaller = Callable[[str, Mapping[str, Any]], Awaitable[Any]]


class TelegramApiError(RuntimeError):
    """Bot API is unreachable, answered with a non-JSON body or `ok: false`."""


def _api_error(method: str, error_code: Any, description: str) -> Exception:
    """Map a Bot API `error_code` to the exception the callers already know."""
    if error_code == TELEGRAM_FORBIDDEN_CODE:
        return TelegramForbiddenError(method, description)  # type: ignore[arg-type]
    if error_code == TELEGRAM_BAD_REQUEST_CODE:
        return TelegramBadRequest(method, description)  # type: ignore[arg-type]
    return TelegramApiError(description)


async def call_telegram_api(
    method: str, payload: Mapping[str, Any], *, token: str | None = None
) -> Any:
    """Call a Bot API method and return its `result` field.

    The token comes from ``token`` (per-webhook bot) or `BOT_TOKEN` and is
    embedded into `/bot<token>/<method>`; it never reaches the logs or a
    client-facing error message.
    """
    resolved = (token if token is not None else settings.BOT_TOKEN).strip()
    if not resolved:
        raise TelegramApiError("no bot token is configured")
    url = f"{TELEGRAM_API_BASE}/bot{resolved}/{method}"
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
        error_code = data.get("error_code") if isinstance(data, dict) else None
        description = data.get("description") if isinstance(data, dict) else None
        raise _api_error(
            method, error_code, str(description or "Bot API answered with an error")
        )
    return data.get("result")


def make_telegram_caller(token: str | None = None) -> TelegramApiCaller:
    """Bind a bot token to a `call_api` coroutine (one caller per webhook bot)."""

    async def _call(method: str, payload: Mapping[str, Any]) -> Any:
        return await call_telegram_api(method, payload, token=token)

    return _call


async def safe_telegram_call(
    call_api: TelegramApiCaller, method: str, payload: Mapping[str, Any]
) -> bool:
    """Boolean view of `call_api`: `True` only when Telegram accepted the call."""
    try:
        await call_api(method, payload)
    except (TelegramApiError, TelegramAPIError):
        return False
    return True

