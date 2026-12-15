"""Low-level SQLite + Telegram HTTP primitives for ``tg_backup``."""

from __future__ import annotations

import os
import sqlite3
from contextlib import closing
from pathlib import Path

import httpx

TELEGRAM_API_BASE = "https://api.telegram.org"
TELEGRAM_FILE_BASE = f"{TELEGRAM_API_BASE}/file"
BACKUP_TIMEOUT_SECONDS = 60.0
SQLITE_PREFIXES = ("sqlite+aiosqlite:///", "sqlite:///")
HUB_DATA_TABLES = ("bot_users", "bot_events")


def sqlite_file_from_url(url: str) -> Path | None:
    """Local SQLite file path of ``DATABASE_URL``, ``None`` for other DSNs."""
    for prefix in SQLITE_PREFIXES:
        if url.startswith(prefix):
            return Path(url[len(prefix):]).expanduser()
    return None


def make_client() -> httpx.AsyncClient:
    """HTTP client factory (monkeypatched by the tests)."""
    return httpx.AsyncClient(timeout=BACKUP_TIMEOUT_SECONDS)


async def api_post(token: str, method: str, payload: dict) -> object:
    """POST a JSON Bot API method and return its ``result`` field."""
    async with make_client() as client:
        response = await client.post(
            f"{TELEGRAM_API_BASE}/bot{token}/{method}", json=payload
        )
    data = response.json()
    if not isinstance(data, dict) or data.get("ok") is not True:
        raise RuntimeError(f"Telegram {method} answered with an error")
    return data.get("result")


async def download_file(token: str, file_path: str, dest: Path) -> None:
    """Download a Bot API file into ``dest``."""
    async with make_client() as client:
        response = await client.get(f"{TELEGRAM_FILE_BASE}/bot{token}/{file_path}")
    response.raise_for_status()
    dest.write_bytes(response.content)


def snapshot_sqlite(source: Path, dest: Path) -> None:
    """Consistent snapshot of a live (possibly WAL) SQLite database."""
    with closing(sqlite3.connect(source)) as src, closing(
        sqlite3.connect(dest)
    ) as dst:
        src.backup(dst)


def has_hub_data(path: Path) -> bool:
    """`True` when the DB already holds any ``bot_users`` / ``bot_events`` row."""
    if not path.exists():
        return False
    try:
        with closing(sqlite3.connect(path)) as conn:
            for table in HUB_DATA_TABLES:
                exists = conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
                    (table,),
                ).fetchone()
                if exists and conn.execute(
                    f"SELECT 1 FROM {table} LIMIT 1"
                ).fetchone():
                    return True
    except sqlite3.Error:
        return False
    return False


def replace_database(source: Path, dest: Path) -> None:
    """Atomically replace the local DB and drop stale WAL sidecar files."""
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = Path(f"{dest}{suffix}")
        if sidecar.exists():
            sidecar.unlink()
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp_target = dest.with_suffix(dest.suffix + ".restore")
    temp_target.write_bytes(source.read_bytes())
    os.replace(temp_target, dest)
