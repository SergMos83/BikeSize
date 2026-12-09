"""Telegram WebApp ``initData`` verification (official HMAC-SHA256 scheme)."""

from __future__ import annotations

import hashlib
import hmac
import json
from typing import Optional
from urllib.parse import parse_qsl

#: Telegram ID returned for the local-dev bypass (``init_data`` = "dev" or "").
DEV_TELEGRAM_ID = 999999
_DEV_PAYLOADS = ("dev", "")


def _secret_key(bot_token: str) -> bytes:
    """Derive the WebApp secret key: ``HMAC_SHA256("WebAppData", bot_token)``."""
    return hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()


def _parse_init_data(init_data: str) -> tuple[Optional[dict[str, str]], str]:
    """Split ``initData`` into a field dict (``hash`` removed) plus the hash value."""
    try:
        pairs = parse_qsl(init_data, keep_blank_values=True, strict_parsing=True)
    except ValueError:
        return None, ""
    fields = dict(pairs)
    return fields, fields.pop("hash", "")


def _extract_telegram_id(fields: dict[str, str]) -> Optional[int]:
    """Read ``telegram_id`` from the JSON encoded ``user`` field."""
    try:
        user = json.loads(fields.get("user") or "")
    except ValueError:
        return None
    telegram_id = user.get("id") if isinstance(user, dict) else None
    if isinstance(telegram_id, bool) or not isinstance(telegram_id, int):
        return None
    return telegram_id


def verify_telegram_init_data(init_data: str, bot_token: str) -> Optional[int]:
    """Validate Telegram WebApp ``initData`` and return the author's Telegram ID.

    Returns ``None`` when the signature is missing/invalid or ``user.id``
    cannot be parsed. Without a configured ``bot_token`` (local dev) the
    payloads ``"dev"`` and ``""`` are accepted and resolve to
    ``DEV_TELEGRAM_ID``.
    """
    if not bot_token:
        return DEV_TELEGRAM_ID if init_data in _DEV_PAYLOADS else None

    fields, received_hash = _parse_init_data(init_data)
    if fields is None or not received_hash:
        return None

    expected_hash = hmac.new(
        _secret_key(bot_token),
        "\n".join(f"{key}={fields[key]}" for key in sorted(fields)).encode(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected_hash, received_hash):
        return None
    return _extract_telegram_id(fields)
