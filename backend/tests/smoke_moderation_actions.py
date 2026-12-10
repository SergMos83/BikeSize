"""Dependency-free smoke test for T20: admin pre-moderation approval actions.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_moderation_actions.py

Covers the acceptance criteria (pytest is not installed in the venv):
1. A pending frame exposes two distinct buttons: current market and archive.
2. «Одобрить в актуальные» stores ``moderation_status='approved'`` +
   ``is_current_market=True``.
3. «Одобрить в архив» stores ``moderation_status='approved'`` +
   ``is_current_market=False``.
4. Only ``ADMIN_CHAT_ID`` may press the buttons; callback data round-trips.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from moderation_helpers import (  # noqa: E402
    ADMIN_ID,
    BACKEND_ROOT,
    CALLBACK_DATA_LIMIT,
    FakeApi,
    callback_update,
    dispose,
    pending_frame,
    reset_schema,
    use_test_database,
)

sys.path.insert(0, str(BACKEND_ROOT))
use_test_database()

from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.bot import texts  # noqa: E402
from app.bot.moderation import (  # noqa: E402
    ACTION_ARCHIVE,
    ACTION_CURRENT,
    apply_decision,
    build_decision_keyboard,
    describe_frame,
    handle_callback_query,
    list_pending_frames,
    parse_callback_data,
    send_pending_report,
)
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402


async def _add_pending(db: AsyncSession, **overrides) -> FrameGeometry:
    """Insert one quarantined frame and return it refreshed."""
    frame = FrameGeometry(**pending_frame(**overrides))
    db.add(frame)
    await db.commit()
    await db.refresh(frame)
    return frame


def test_keyboard_offers_both_destinations() -> None:
    """Criterion 1: two distinct buttons, callback data fits Telegram's limit."""
    buttons = build_decision_keyboard("frame-1")["inline_keyboard"][0]
    assert [b["text"] for b in buttons] == [
        texts.BUTTON_APPROVE_CURRENT,
        texts.BUTTON_APPROVE_ARCHIVE,
    ]
    assert parse_callback_data(buttons[0]["callback_data"]) == (ACTION_CURRENT, "frame-1")
    assert parse_callback_data(buttons[1]["callback_data"]) == (ACTION_ARCHIVE, "frame-1")
    for button in buttons:
        assert len(button["callback_data"]) <= CALLBACK_DATA_LIMIT


def test_parser_rejects_foreign_payloads() -> None:
    """Only `mod:<action>:<id>` is ours; everything else falls through."""
    for bad in (
        None,
        42,
        "",
        "mod",
        "mod:current",
        "mod:delete:frame-1",
        "approve:current:frame-1",
    ):
        assert parse_callback_data(bad) is None, bad


def test_describe_frame_shows_year() -> None:
    """The admin digest repeats the model year when the frame has one."""
    dated = FrameGeometry(**pending_frame(model_year=2016))
    assert "T20 Pending (2016)" in describe_frame(dated)
    assert "T20 Pending •" in describe_frame(FrameGeometry(**pending_frame()))


async def test_approval_destinations() -> None:
    """Criteria 2-3: both destinations approve the frame, market flag differs."""
    async with AsyncSessionLocal() as db:
        current = await _add_pending(db, model="CurrentRoute")
        archived = await _add_pending(db, model="ArchiveRoute", model_year=2012)

        assert await apply_decision(db, current.id, is_current_market=True) is not None
        assert await apply_decision(db, archived.id, is_current_market=False) is not None
        assert await apply_decision(db, "missing-frame", is_current_market=True) is None

        stored_current = await db.get(FrameGeometry, current.id)
        stored_archive = await db.get(FrameGeometry, archived.id)
        assert stored_current is not None and stored_archive is not None
        assert stored_current.moderation_status == "approved"
        assert stored_current.is_current_market is True
        assert stored_archive.moderation_status == "approved"
        assert stored_archive.is_current_market is False


async def test_callback_routes_to_archive() -> None:
    """Pressing «Одобрить в архив» approves the frame as secondary market."""
    api = FakeApi()
    async with AsyncSessionLocal() as db:
        frame = await _add_pending(db, model="CallbackArchive")

        handled = await handle_callback_query(
            callback_update(frame.id, ACTION_ARCHIVE), ADMIN_ID, api, db
        )
        assert handled == "moderation_archive", handled
        answer = api.payloads("answerCallbackQuery")[-1]
        assert answer["callback_query_id"] == "cb-1"
        assert texts.APPROVED_ARCHIVE in answer["text"]
        assert api.payloads("editMessageReplyMarkup")[0]["message_id"] == 55
        assert len(api.payloads("sendMessage")) == 1

        stored = await db.get(FrameGeometry, frame.id)
        assert stored is not None
        assert stored.moderation_status == "approved"
        assert stored.is_current_market is False


async def test_callback_rejects_non_admin() -> None:
    """Criterion 4: a stranger's press changes nothing."""
    api = FakeApi()
    async with AsyncSessionLocal() as db:
        frame = await _add_pending(db, model="Guarded")

        handled = await handle_callback_query(
            callback_update(frame.id, ACTION_CURRENT, sender_id=999, chat_id=999),
            ADMIN_ID,
            api,
            db,
        )
        assert handled == "moderation_forbidden", handled
        assert texts.ADMIN_ONLY in api.payloads("answerCallbackQuery")[-1]["text"]
        stored = await db.get(FrameGeometry, frame.id)
        assert stored is not None
        assert stored.moderation_status == "pending"
        assert stored.is_current_market is True


async def test_pending_report_sends_keyboard_per_frame() -> None:
    """`/pending` lists every quarantined frame with both approval buttons."""
    api = FakeApi()
    async with AsyncSessionLocal() as db:
        await _add_pending(db, model="DigestA")
        await _add_pending(db, model="DigestB", model_year=2019)
        pending = await list_pending_frames(db)
        assert len(pending) >= 2, len(pending)

        handled = await send_pending_report(ADMIN_ID, api, db)
        assert handled == "moderation_pending", handled
        messages = api.payloads("sendMessage")
        assert len(messages) == len(pending) + 1
        assert texts.PENDING_HEADER.format(count=len(pending)) in messages[0]["text"]
        with_buttons = [m for m in messages if "reply_markup" in m]
        assert len(with_buttons) == len(pending)
        assert all(len(m["reply_markup"]["inline_keyboard"][0]) == 2 for m in with_buttons)


async def main() -> None:
    await reset_schema()
    for test in (
        test_keyboard_offers_both_destinations,
        test_parser_rejects_foreign_payloads,
        test_describe_frame_shows_year,
    ):
        test()
        print(f"PASS {test.__name__}")
    for test in (
        test_approval_destinations,
        test_callback_routes_to_archive,
        test_callback_rejects_non_admin,
        test_pending_report_sends_keyboard_per_frame,
    ):
        await test()
        print(f"PASS {test.__name__}")
    await dispose()
    print("ALL T20 SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
