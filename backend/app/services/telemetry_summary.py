"""Canonical funnel whitelist plus windowed aggregation + Telegram formatting.

`GET /api/v1/events/summary` and the admin-only `/stats` bot command both render
this module's output, so the two surfaces can never drift apart. Nothing here
touches personal data: only the anonymous `telemetry_events` counters.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal, get_args

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.telemetry import TelemetryEvent

#: Strict funnel whitelist — anything else is rejected with HTTP 422.
EventName = Literal[
    "app_open",
    "calculate_size",
    "compare_frames",
    "slot_click",
    "pro_mode_opened",
    "share_copied",
    "donate_clicked",
]

#: Every whitelisted name, so each window keeps a stable shape (zeros included).
FUNNEL_EVENT_NAMES: tuple[str, ...] = get_args(EventName)

#: `event_name` -> emoji + Russian label used by the `/stats` message.
EVENT_LABELS: dict[str, str] = {
    "app_open": "👋 Открытия",
    "calculate_size": "📐 Расчёт размера",
    "compare_frames": "⚖️ Сравнение рам",
    "pro_mode_opened": "⚙️ Pro-режим",
    "slot_click": "💸 Клик по офферу",
    "share_copied": "🔗 Копирование итога",
    "donate_clicked": "⭐ Донат",
}


def utc_now() -> datetime:
    """Timezone-aware UTC now (matches the model default)."""
    return datetime.now(timezone.utc)


async def _counts(db: AsyncSession, since: datetime | None) -> dict[str, int]:
    """Event counts grouped by name, every whitelisted name present."""
    stmt = select(TelemetryEvent.event_name, func.count(TelemetryEvent.id)).group_by(
        TelemetryEvent.event_name
    )
    if since is not None:
        stmt = stmt.where(TelemetryEvent.created_at >= since)
    totals = {name: 0 for name in FUNNEL_EVENT_NAMES}
    for name, count in (await db.execute(stmt)).all():
        if name in totals:
            totals[name] = int(count)
    return totals


async def build_telemetry_summary(db: AsyncSession) -> dict[str, dict[str, int]]:
    """`{last_24h, last_7d, all_time}` counters for every funnel event."""
    now = utc_now()
    return {
        "last_24h": await _counts(db, now - timedelta(hours=24)),
        "last_7d": await _counts(db, now - timedelta(days=7)),
        "all_time": await _counts(db, None),
    }


def conversion_percent(numerator: int, denominator: int) -> float:
    """`calculate_size / app_open` share in %, `0.0` when nothing opened."""
    if denominator <= 0:
        return 0.0
    return round(numerator / denominator * 100, 1)


def _format_percent(value: float) -> str:
    """`41.7%` / `50%` / `0%` — no trailing zero decimals."""
    text = f"{value:.1f}".removesuffix(".0")
    return f"{text}%"


def format_stats_message(summary: dict[str, dict[str, int]]) -> str:
    """Crisp Russian report: 24ч / 7д / всё время plus funnel conversion."""
    windows = [summary.get(key, {}) for key in ("last_24h", "last_7d", "all_time")]
    lines = ["📊 Воронка «Велогараж»", "", "Счётчики: 24ч · 7д · всё время", ""]
    for name in FUNNEL_EVENT_NAMES:
        counts = [window.get(name, 0) for window in windows]
        lines.append(f"{EVENT_LABELS[name]}: {counts[0]} · {counts[1]} · {counts[2]}")
    conversions = [
        _format_percent(conversion_percent(window.get("calculate_size", 0), window.get("app_open", 0)))
        for window in windows
    ]
    lines.append("")
    lines.append("🎯 Конверсия в расчёт: " + " · ".join(conversions))
    lines.append("(расчёт размера / открытия приложения)")
    return "\n".join(lines)
