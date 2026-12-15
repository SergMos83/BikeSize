"""Automatic SQLite backup & restore through a private Telegram channel.

Disabled silently when ``BACKUP_CHANNEL_ID`` or ``BOT_TOKEN`` is empty, so local
development and the test suite never touch Telegram. On startup the pinned
``.db`` document is downloaded when the local database has no ``bot_users`` /
``bot_events`` rows yet. A consistent snapshot is uploaded with the sqlite3
backup API and pinned so the next redeploy finds it via ``getChat``.
"""

from __future__ import annotations

import asyncio
import sqlite3
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import httpx

from app.bot.config import backup_channel_id
from app.core.config import settings
from app.db.tg_backup_io import (
    TELEGRAM_API_BASE,
    api_post,
    download_file,
    has_hub_data,
    make_client,
    replace_database,
    snapshot_sqlite,
    sqlite_file_from_url,
)

BACKUP_INTERVAL_SECONDS = 6 * 3600
BACKUP_CAPTION_PREFIX = "#backup"


def bot_token() -> str:
    """Configured primary bot token, empty string when unset."""
    return (getattr(settings, "BOT_TOKEN", "") or "").strip()


async def restore_db_from_telegram(
    *, token: str | None = None, channel_id: str | None = None,
    db_path: Path | None = None,
) -> bool:
    """Restore the pinned channel backup when the local DB has no hub data."""
    token = token or bot_token()
    channel = channel_id if channel_id is not None else backup_channel_id()
    path = db_path or sqlite_file_from_url(settings.DATABASE_URL)
    if not token or not channel or path is None:
        return False
    if await asyncio.to_thread(has_hub_data, path):
        return False
    try:
        chat = await api_post(token, "getChat", {"chat_id": channel})
        pinned = (chat or {}).get("pinned_message") or {}  # type: ignore[union-attr]
        file_id = (pinned.get("document") or {}).get("file_id")
        if not file_id:
            return False
        info = await api_post(token, "getFile", {"file_id": file_id})
        file_path = (info or {}).get("file_path")  # type: ignore[union-attr]
        if not file_path:
            return False
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "restore.db"
            await download_file(token, str(file_path), target)
            if not target.exists() or target.stat().st_size == 0:
                return False
            await asyncio.to_thread(replace_database, target, path)
    except (httpx.HTTPError, RuntimeError, OSError, ValueError):
        return False
    return True


def backup_caption(now: datetime | None = None) -> str:
    """Caption of a backup post: ``#backup YYYY-MM-DD HH:MM UTC``."""
    moment = now or datetime.now(timezone.utc)
    return f"{BACKUP_CAPTION_PREFIX} {moment.strftime('%Y-%m-%d %H:%M UTC')}"


async def push_db_backup(
    *, token: str | None = None, channel_id: str | None = None,
    db_path: Path | None = None, now: datetime | None = None,
) -> bool:
    """Snapshot the SQLite DB, send it to the backup channel and pin it."""
    token = token or bot_token()
    channel = channel_id if channel_id is not None else backup_channel_id()
    path = db_path or sqlite_file_from_url(settings.DATABASE_URL)
    if not token or not channel or path is None or not path.exists():
        return False
    try:
        with tempfile.TemporaryDirectory() as tmp:
            snapshot = Path(tmp) / "velogarage-backup.db"
            await asyncio.to_thread(snapshot_sqlite, path, snapshot)
            async with make_client() as client:
                with snapshot.open("rb") as handle:
                    response = await client.post(
                        f"{TELEGRAM_API_BASE}/bot{token}/sendDocument",
                        data={"chat_id": channel, "caption": backup_caption(now)},
                        files={"document": (
                            snapshot.name, handle, "application/octet-stream"
                        )},
                    )
            data = response.json()
            if not isinstance(data, dict) or data.get("ok") is not True:
                return False
            message_id = (data.get("result") or {}).get("message_id")
            if message_id is None:
                return False
            await api_post(token, "pinChatMessage", {
                "chat_id": channel, "message_id": message_id,
                "disable_notification": True,
            })
    except (httpx.HTTPError, RuntimeError, OSError, sqlite3.Error, ValueError):
        return False
    return True


async def backup_loop(interval_seconds: float = BACKUP_INTERVAL_SECONDS) -> None:
    """Background task: push a backup every ``interval_seconds`` (never raises)."""
    while True:
        await asyncio.sleep(interval_seconds)
        try:
            await push_db_backup()
        except Exception:  # noqa: BLE001 - network errors must never kill the loop
            continue
