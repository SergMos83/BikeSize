"""pytest suite for automatic SQLite backup & restore through Telegram.

Covers restoring the pinned ``.db`` document when the local DB has no hub data
and snapshot upload + pin via ``sendDocument`` / ``pinChatMessage``. Telegram
HTTP traffic is intercepted with ``httpx.MockTransport`` (no network).
"""

from __future__ import annotations

import asyncio
import json
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.db import tg_backup, tg_backup_io  # noqa: E402
from app.db.tg_backup_io import has_hub_data  # noqa: E402

TOKEN = "123:TEST"
CHANNEL = "-1001234567890"
FILE_PATH = "backups/velogarage-backup.db"


def _seed_db(path: Path, rider_id: int = 7) -> None:
    """Create a SQLite file with a ``bot_users`` row so it counts as hub data."""
    conn = sqlite3.connect(path)
    try:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS bot_users (user_id INTEGER PRIMARY KEY)"
        )
        conn.execute("DELETE FROM bot_users")
        conn.execute("INSERT INTO bot_users (user_id) VALUES (?)", (rider_id,))
        conn.commit()
    finally:
        conn.close()


def _install(monkeypatch: pytest.MonkeyPatch, handler) -> None:
    """Route both backup modules through a MockTransport client."""
    def factory() -> httpx.AsyncClient:
        return httpx.AsyncClient(transport=httpx.MockTransport(handler))

    monkeypatch.setattr(tg_backup, "make_client", factory)
    monkeypatch.setattr(tg_backup_io, "make_client", factory)


def test_restore_from_pinned_document(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Pinned document is downloaded and replaces an empty local SQLite file."""
    backup_db = tmp_path / "remote.db"
    _seed_db(backup_db, rider_id=42)
    backup_bytes = backup_db.read_bytes()
    target = tmp_path / "local.db"
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if request.url.path.endswith("/getChat"):
            return httpx.Response(200, json={
                "ok": True,
                "result": {"pinned_message": {"document": {"file_id": "FILE1"}}},
            })
        if request.url.path.endswith("/getFile"):
            body = json.loads(request.content)
            assert body["file_id"] == "FILE1"
            return httpx.Response(200, json={"ok": True, "result": {"file_path": FILE_PATH}})
        if request.url.path.endswith(f"/file/bot{TOKEN}/{FILE_PATH}"):
            return httpx.Response(200, content=backup_bytes)
        raise AssertionError(f"unexpected request {request.url}")

    _install(monkeypatch, handler)
    restored = asyncio.run(tg_backup.restore_db_from_telegram(
        token=TOKEN, channel_id=CHANNEL, db_path=target,
    ))
    assert restored is True
    assert has_hub_data(target) is True
    assert any(path.endswith("/getChat") for path in calls)

    # Second boot with hub data already present never calls Telegram again.
    calls.clear()
    again = asyncio.run(tg_backup.restore_db_from_telegram(
        token=TOKEN, channel_id=CHANNEL, db_path=target,
    ))
    assert again is False
    assert calls == []


def test_push_snapshot_upload_and_pin(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Local DB is snapshotted, uploaded with caption and pinned."""
    source = tmp_path / "source.db"
    _seed_db(source, rider_id=99)
    sent: dict[str, object] = {}
    pinned: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/sendDocument"):
            assert request.headers["content-type"].startswith("multipart/form-data")
            sent["body"] = request.content
            return httpx.Response(200, json={"ok": True, "result": {"message_id": 123}})
        if request.url.path.endswith("/pinChatMessage"):
            pinned.update(json.loads(request.content))
            return httpx.Response(200, json={"ok": True, "result": True})
        raise AssertionError(f"unexpected request {request.url}")

    _install(monkeypatch, handler)
    now = datetime(2026, 12, 15, 10, 30, tzinfo=timezone.utc)
    pushed = asyncio.run(tg_backup.push_db_backup(
        token=TOKEN, channel_id=CHANNEL, db_path=source, now=now,
    ))
    assert pushed is True
    assert b"#backup 2026-12-15 10:30 UTC" in sent["body"]  # type: ignore[operator]
    assert b"velogarage-backup.db" in sent["body"]  # type: ignore[operator]
    assert pinned == {
        "chat_id": CHANNEL,
        "message_id": 123,
        "disable_notification": True,
    }


def test_disabled_without_channel(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Empty channel / token silently disables backup and restore."""
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no HTTP call expected when disabled")

    _install(monkeypatch, handler)
    monkeypatch.setattr(tg_backup, "backup_channel_id", lambda: "")
    target = tmp_path / "local.db"
    assert asyncio.run(tg_backup.restore_db_from_telegram(
        token=TOKEN, db_path=target,
    )) is False
    assert asyncio.run(tg_backup.push_db_backup(
        token=TOKEN, db_path=target,
    )) is False
