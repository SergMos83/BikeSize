"""VeloGarage Hub configuration: admin ids, bot tokens and hub destinations.

Values arrive through environment variables read by ``app.core.config.settings``
(the project's single pydantic-settings source, including ``backend/.env``).
Only an absolute ``https://`` URL may become a ``web_app`` tile or a chat link:
a typo falls back to the hard-coded production default instead of breaking the
keyboard, exactly like ``app.bot.launcher`` does for the legacy tiles.

Two bots may run on the same webhook backend: ``tpc`` (``BOT_TOKEN``) and
``bikeapp`` (``NEW_BOT_TOKEN`` / its ``BIKEAPP_BOT_TOKEN`` alias). Only bots
with a non-empty token are configured; the legacy single-bot setup still works.
"""

from __future__ import annotations

import os
from urllib.parse import urlparse

from app.core.config import settings

DEFAULT_BIKESIZE_APP_URL = "https://bikesizecalc.vercel.app/"
DEFAULT_PRESSURE_APP_URL = "https://tire-pressure-calc.vercel.app/"
DEFAULT_GEARLAB_APP_URL = "https://gearlab-lime.vercel.app/"
DEFAULT_COMMUNITY_URL = "https://t.me"

#: Bot that owns the legacy `/webhook` route and every pre-multibot row.
DEFAULT_BOT_NAME = "tpc"
#: Second bot of the shared backend.
SECONDARY_BOT_NAME = "bikeapp"
BOT_NAMES = (DEFAULT_BOT_NAME, SECONDARY_BOT_NAME)
BOT_NAME_LIMIT = 32


def _clean_token(raw: str | None) -> str:
    """Trimmed token, empty string for a missing / blank value."""
    return (raw or "").strip()


def normalize_bot_name(value: str | None) -> str:
    """Safe bot slug for the DB columns (`tpc` when the value is unusable)."""
    slug = "".join(
        char if char.isalnum() or char in "_-" else "_"
        for char in (value or "").strip().lower()
    ).strip("_")
    return (slug or DEFAULT_BOT_NAME)[:BOT_NAME_LIMIT]


def get_configured_bots() -> dict[str, str]:
    """`bot_name -> token` for every bot with a non-empty token."""
    bots: dict[str, str] = {}
    tpc = _clean_token(getattr(settings, "BOT_TOKEN", ""))
    if tpc:
        bots[DEFAULT_BOT_NAME] = tpc
    bikeapp = _clean_token(getattr(settings, "NEW_BOT_TOKEN", "")) or _clean_token(
        getattr(settings, "BIKEAPP_BOT_TOKEN", "")
    )
    if bikeapp:
        bots[SECONDARY_BOT_NAME] = bikeapp
    return bots


def bot_token_for(bot_name: str | None) -> str:
    """Token of `bot_name`, empty string when that bot is not configured."""
    return get_configured_bots().get(normalize_bot_name(bot_name), "")


def resolve_bot(bot_name: str | None) -> tuple[str, str]:
    """`(bot_name, token)` of a webhook path; `("", "")` for an unknown bot.

    The legacy unnamed route resolves to ``tpc`` even when its token is empty,
    so a locally running backend still answers (handlers tolerate Bot API errors).
    """
    name = normalize_bot_name(bot_name) if (bot_name or "").strip() else DEFAULT_BOT_NAME
    token = bot_token_for(name)
    if token:
        return name, token
    if name == DEFAULT_BOT_NAME:
        return DEFAULT_BOT_NAME, _clean_token(getattr(settings, "BOT_TOKEN", ""))
    return "", ""


def webhook_base_url() -> str:
    """Public base URL for `setWebhook` (`WEBHOOK_BASE_URL` or Render's env)."""
    raw = _clean_token(getattr(settings, "WEBHOOK_BASE_URL", "")) or _clean_token(
        os.getenv("RENDER_EXTERNAL_URL")
    )
    return raw.rstrip("/")


def webhook_url(bot_name: str, base_url: str | None = None) -> str:
    """`{base_url}/webhook/{bot_name}`, empty when no base URL is configured."""
    base = (webhook_base_url() if base_url is None else (base_url or "")).rstrip("/")
    return f"{base}/webhook/{normalize_bot_name(bot_name)}" if base else ""


def backup_channel_id() -> str:
    """Private channel id for SQLite backups (`BACKUP_CHANNEL_ID`), '' if unset."""
    return (getattr(settings, "BACKUP_CHANNEL_ID", "") or "").strip()


def backups_enabled() -> bool:
    """`True` when both a backup channel and `BOT_TOKEN` are configured."""
    return bool(backup_channel_id() and _clean_token(getattr(settings, "BOT_TOKEN", "")))


def parse_admin_ids(raw: str | None) -> tuple[int, ...]:
    """Parse ``ADMIN_IDS`` (``"42, 777"``) into unique positive integers."""
    ids: list[int] = []
    for chunk in (raw or "").split(","):
        try:
            value = int(chunk.strip())
        except ValueError:
            continue
        if value > 0 and value not in ids:
            ids.append(value)
    return tuple(ids)


def admin_ids() -> tuple[int, ...]:
    """The hub admin allow-list; empty ``ADMIN_IDS`` inherits the legacy id."""
    configured = parse_admin_ids(getattr(settings, "ADMIN_IDS", ""))
    if configured:
        return configured
    legacy = (
        settings.ADMIN_TELEGRAM_ID
        if settings.ADMIN_TELEGRAM_ID > 0
        else settings.ADMIN_CHAT_ID
    )
    return (legacy,) if legacy > 0 else ()


def is_admin_id(user_id: int | None) -> bool:
    """`True` when `user_id` is one of the configured hub admins."""
    return user_id is not None and user_id in admin_ids()


def _https_url(raw: str, fallback: str) -> str:
    """`raw` when it is an absolute HTTPS URL, `fallback` otherwise."""
    candidate = (raw or "").strip()
    parsed = urlparse(candidate)
    if parsed.scheme == "https" and parsed.netloc:
        return candidate
    return fallback


def bikesize_app_url() -> str:
    """Frame-size mini app (`BIKESIZE_APP_URL`, legacy `BIKESIZE_WEBAPP_URL`)."""
    legacy = getattr(settings, "BIKESIZE_WEBAPP_URL", "")
    return _https_url(
        settings.BIKESIZE_APP_URL or legacy, DEFAULT_BIKESIZE_APP_URL
    )


def pressure_app_url() -> str:
    """Tire-pressure mini app (`PRESSURE_APP_URL`, legacy `TIRE_WEBAPP_URL`)."""
    legacy = getattr(settings, "TIRE_WEBAPP_URL", "")
    return _https_url(settings.PRESSURE_APP_URL or legacy, DEFAULT_PRESSURE_APP_URL)


def gearlab_app_url() -> str:
    """GearLab gear-calculator mini app (`GEARLAB_APP_URL` or its default)."""
    return _https_url(settings.GEARLAB_APP_URL, DEFAULT_GEARLAB_APP_URL)


def community_url() -> str:
    """Community chat link of the «Чат и фидбек (Велогараж)» tile."""
    return _https_url(settings.COMMUNITY_URL, DEFAULT_COMMUNITY_URL)
