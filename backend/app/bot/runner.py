"""VeloGarage Hub entry surface: startup bootstrap plus the user-update router.

The request half stays the webhook FastAPI router (``app.bot.webhook``); it
delegates `/start` / `/help` and every ``hub:*`` press here, so this module is
the single place that wires the hub into the application:

* ``start_bot_hub()`` — called from the FastAPI lifespan (and safe after
  ``init_db()`` / ``scripts.entrypoint --bootstrap-only``) to create or heal the
  ``bot_users`` / ``bot_events`` tables and to register
  ``{base_url}/webhook/{bot_name}`` for every configured bot (skipped cleanly
  when neither ``WEBHOOK_BASE_URL`` nor ``RENDER_EXTERNAL_URL`` is set);
* ``route_user_command`` / ``handle_hub_callback`` — re-exported user handlers;
* ``handle_admin_message`` / ``handle_admin_callback`` — the ``/admin``
  dashboard and the broadcast FSM (re-exported from ``handlers_admin``).
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncEngine

from app.bot.handlers_admin import handle_admin_message
from app.bot.handlers_admin_actions import handle_admin_callback
from app.bot.handlers_user import handle_hub_callback, route_user_command
from app.bot.models import ensure_bot_tables
from app.bot.webhook_registry import register_webhooks

__all__ = [
    "handle_admin_callback",
    "handle_admin_message",
    "handle_hub_callback",
    "register_webhooks",
    "route_user_command",
    "start_bot_hub",
]


async def start_bot_hub(
    engine: AsyncEngine | None = None, *, register: bool = True
) -> list[str]:
    """Create / heal the hub tables on startup (idempotent, SQLite-only ALTERs).

    With ``register`` the public webhook of every configured bot is installed via
    ``setWebhook``; a missing base URL or a network error never raises.
    """
    if engine is None:
        from app.db.session import engine as default_engine

        engine = default_engine
    added = await ensure_bot_tables(engine)
    if register:
        await register_webhooks()
    return added
