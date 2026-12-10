"""Dependency-free smoke test for T22: SQLite WAL + configurable commercial slot.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_commercial_slot.py

Covers the acceptance criteria (pytest is not installed in the venv):
1. Every connection runs ``journal_mode=WAL`` / ``synchronous=NORMAL`` /
   ``busy_timeout=5000``.
2. The config row is auto-seeded from ``.env`` defaults exactly once.
3. Cyrillic ``{query}`` params are quote-plus encoded once and open redirects
   (``javascript:``, raw ``url`` params) are impossible.
4. Changing ``mode`` / ``erid_label`` shows up in ``GET /api/v1/config/...``
   immediately.
5. ``POST /analytics/slot-click`` and ``GET /api/v1/go`` write
   ``commercial_click_logs`` rows; a disabled slot redirects nowhere.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from urllib.parse import quote_plus

sys.path.insert(0, str(Path(__file__).resolve().parent))

from commercial_helpers import (  # noqa: E402
    ADMIN_HEADERS,
    B2B_BUTTON,
    B2B_URL,
    CPA_BUTTON,
    CPA_URL,
    CYRILLIC_QUERY,
    ERID_LABEL,
    ERID_TOKEN,
    click_count,
    client,
    dispose,
    latest_click,
    reset_schema,
)

from sqlalchemy import func, select  # noqa: E402

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.modules.commercial.models import CommercialSlotConfig  # noqa: E402
from app.modules.commercial.schemas import CommercialSlotUpdate  # noqa: E402
from app.modules.commercial.services.slot_store import (  # noqa: E402
    apply_slot_update,
    ensure_slot_config,
    track_slot_click,
)
from app.modules.commercial.services.slot_templates import (  # noqa: E402
    render_button_text,
    render_target_url,
    validate_url_template,
)


def test_cyrillic_encoding_and_guards() -> None:
    """Criterion 3: `{query}` is encoded once; unsafe templates resolve to None."""
    url = render_target_url(CPA_URL, brand="Формат", model="2222", size="54")
    assert url == f"https://www.google.com/search?q={CYRILLIC_QUERY}", url
    assert "%D0%A4" in url and "Формат" not in url
    assert "%25" not in url, "query was double-encoded"

    erid_url = render_target_url(
        "https://shop.example/?erid={erid}&q={brand}",
        brand="Формат",
        erid_label=ERID_LABEL,
    )
    assert erid_url == f"https://shop.example/?erid={ERID_TOKEN}&q={quote_plus('Формат')}"

    button = render_button_text(CPA_BUTTON, brand="Формат", model="2222", size="54")
    assert button == "Найти Формат 2222 (54) в продаже", button

    assert render_target_url("javascript:alert(1)") is None
    assert render_target_url("https://shop.example/?q={unknown}") is None
    for bad in ("javascript:alert(1)", "ftp://example.com", "https://x/?q={price}"):
        try:
            validate_url_template(bad)
        except ValueError:
            continue
        raise AssertionError(f"template {bad!r} must be rejected")


async def test_wal_and_busy_timeout() -> None:
    """Criterion 1: WAL journal, NORMAL sync and a 5 s busy timeout per connection."""
    async with engine.connect() as conn:
        journal = (await conn.exec_driver_sql("PRAGMA journal_mode")).scalar()
        busy = (await conn.exec_driver_sql("PRAGMA busy_timeout")).scalar()
        sync = (await conn.exec_driver_sql("PRAGMA synchronous")).scalar()
    assert journal == "wal", journal
    assert busy == 5000, busy
    assert sync == 1, sync  # NORMAL


async def test_seed_from_env_defaults() -> None:
    """Criterion 2: one seeded row from `.env` defaults, idempotent on restart."""
    async with AsyncSessionLocal() as db:
        config = await ensure_slot_config(db)
        assert config.id == 1, config.id
        assert config.mode == "b2b_pitch", config.mode
        assert config.is_active is True
        assert config.button_text_template == B2B_BUTTON, config.button_text_template
        assert config.url_template == B2B_URL, config.url_template
        assert config.erid_label is None
        await ensure_slot_config(db)
        assert await db.scalar(select(func.count(CommercialSlotConfig.id))) == 1


async def test_api_reflects_config_changes() -> None:
    """Criterion 4: mode/erid updates are served by the very next GET."""
    async with client() as http:
        initial = await http.get("/api/v1/config/commercial-slot")
        assert initial.status_code == 200, initial.text
        assert initial.json()["mode"] == "b2b_pitch"

        switched = await http.put(
            "/api/v1/config/commercial-slot",
            json={"mode": "cpa", "erid_label": ERID_LABEL},
            headers=ADMIN_HEADERS,
        )
        assert switched.status_code == 200, switched.text
        body = switched.json()
        assert body["mode"] == "cpa", body
        assert body["button_text_template"] == CPA_BUTTON, body
        assert body["url_template"] == CPA_URL, body
        assert body["erid_label"] == ERID_LABEL, body

        refreshed = await http.get("/api/v1/config/commercial-slot")
        assert refreshed.json()["mode"] == "cpa"
        assert refreshed.json()["erid_label"] == ERID_LABEL

        bad = await http.put(
            "/api/v1/config/commercial-slot",
            json={"url_template": "javascript:alert(1)"},
            headers=ADMIN_HEADERS,
        )
        assert bad.status_code == 422, bad.text
        unchanged = await http.get("/api/v1/config/commercial-slot")
        assert unchanged.json()["url_template"] == CPA_URL


async def test_slot_click_endpoint_logs() -> None:
    """Criterion 5a: the raw click endpoint appends a CTR row."""
    payload = {
        "mode": "cpa",
        "brand": "Формат",
        "model": "2222",
        "size": "54",
        "discipline": "road",
    }
    async with client() as http:
        response = await http.post("/api/v1/analytics/slot-click", json=payload)
    assert response.status_code == 200, response.text
    assert response.json() == {"ok": True}
    row = await latest_click()
    assert row is not None, "click was not logged"
    assert (row.mode, row.brand, row.model, row.size, row.discipline) == (
        "cpa",
        "Формат",
        "2222",
        "54",
        "road",
    )


async def test_go_redirect_tracks_click() -> None:
    """Criterion 5b: /go renders the stored template, logs the click and 302s."""
    before = await click_count()
    params = {
        "brand": "Формат",
        "model": "2222",
        "size": "54",
        "discipline": "road",
        "url": "https://evil.example/phish",  # ignored by design
    }
    async with client() as http:
        response = await http.get("/api/v1/go", params=params)
    assert response.status_code == 302, response.text
    expected = f"https://www.google.com/search?q={CYRILLIC_QUERY}"
    assert response.headers["location"] == expected
    assert await click_count() == before + 1
    row = await latest_click()
    assert row is not None and row.mode == "cpa" and row.discipline == "road"
    assert row.brand == "Формат" and row.size == "54"


async def test_disabled_slot_blocks_redirect() -> None:
    """A switched-off slot redirects nowhere and logs nothing."""
    async with AsyncSessionLocal() as db:
        await apply_slot_update(db, CommercialSlotUpdate(is_active=False))
        before = await click_count()
        assert await track_slot_click(db, brand="Формат") is None
    async with client() as http:
        response = await http.get("/api/v1/go", params={"brand": "Формат"})
        assert response.status_code == 503, response.text
        config = await http.get("/api/v1/config/commercial-slot")
        assert config.json()["is_active"] is False
    assert await click_count() == before
    async with AsyncSessionLocal() as db:
        await apply_slot_update(db, CommercialSlotUpdate(is_active=True))


async def main() -> None:
    await reset_schema()
    test_cyrillic_encoding_and_guards()
    print("PASS test_cyrillic_encoding_and_guards")
    for test in (
        test_wal_and_busy_timeout,
        test_seed_from_env_defaults,
        test_api_reflects_config_changes,
        test_slot_click_endpoint_logs,
        test_go_redirect_tracks_click,
        test_disabled_slot_blocks_redirect,
    ):
        await test()
        print(f"PASS {test.__name__}")
    await dispose()
    print("ALL T22 SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
