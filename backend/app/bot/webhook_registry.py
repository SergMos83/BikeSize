"""Startup `setWebhook` registration for every configured bot.

The public HTTPS base URL comes from ``WEBHOOK_BASE_URL`` or Render's built-in
``RENDER_EXTERNAL_URL``. Without either (local dev) registration is skipped: the
legacy ``/webhook`` route keeps working and Telegram is never contacted. A failed
``setWebhook`` (network hiccup, bad token) is recorded as ``""`` and never raises,
so bot registration can never crash the FastAPI lifespan.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping

from app.bot import config
from app.bot.telegram_api import TelegramApiCaller, make_telegram_caller

#: `caller_factory(token)` returns a Bot API caller bound to that token.
CallerFactory = Callable[[str], TelegramApiCaller]


async def register_webhooks(
    *,
    base_url: str | None = None,
    bots: Mapping[str, str] | None = None,
    caller_factory: CallerFactory = make_telegram_caller,
) -> dict[str, str]:
    """Call `setWebhook` for every configured bot; `bot_name -> url` ("" on error).

    Skips Telegram entirely when no base URL is configured (local development).
    """
    base = (config.webhook_base_url() if base_url is None else base_url or "").rstrip("/")
    configured = dict(config.get_configured_bots() if bots is None else bots)
    if not base:
        return {}
    registered: dict[str, str] = {}
    for bot_name, token in configured.items():
        url = f"{base}/webhook/{config.normalize_bot_name(bot_name)}"
        try:
            await caller_factory(token)("setWebhook", {"url": url})
            registered[bot_name] = url
        except Exception:  # noqa: BLE001 - a network hiccup must not kill startup
            registered[bot_name] = ""
    return registered
