"""Rendering of `get_admin_stats` for the `/admin` dashboard (Telegram HTML-free)."""

from __future__ import annotations

from typing import Any

#: Hub event -> emoji + Russian label of the dashboard row.
EVENT_LABELS: dict[str, str] = {
    "bot_start": "🚀 Старт бота",
    "open_app_bikesize": "📐 Открыли подбор",
    "open_app_pressure": "🎈 Открыли давление",
    "open_app_gears": "⚙️ Открыли передачи",
    "click_community_group": "💬 Чат",
    "donation_success": "⭐ Донаты",
}


def _ref_sources(stats: dict[str, Any]) -> list[str]:
    """Top channels as `• campaign: 12` rows (`• —` when nobody is attributed)."""
    items = stats.get("ref_sources") or []
    if not items:
        return ["• —"]
    return [f"• {item['source']}: {item['users']}" for item in items]


def _bot_line(label: str, values: dict[str, Any]) -> str:
    """`label: tpc 3 · bikeapp 1` — a compact per-bot dashboard row."""
    pairs = " · ".join(f"{name} {values.get(name, 0)}" for name in values)
    return f"{label}: {pairs}"


def format_admin_stats(stats: dict[str, Any]) -> str:
    """Crisp Russian dashboard: audience, bots, channels, 7 d / 30 d funnel."""
    users = stats.get("users", {})
    events = stats.get("events", {})
    mini_app = stats.get("mini_app", {})
    bots = stats.get("bots", {})
    lines = [
        "📊 Велогараж — статистика",
        "",
        f"👥 Всего пользователей: {users.get('total', 0)}",
        "🟢 Активные: "
        f"24ч {users.get('active_24h', 0)} · "
        f"7д {users.get('active_7d', 0)} · "
        f"30д {users.get('active_30d', 0)}",
        f"⛔ Заблокировали бота: {users.get('blocked', 0)}",
        "",
        "🤖 По ботам:",
        _bot_line("👥 Пользователи", bots.get("users", {})),
        _bot_line("📅 События 7д", bots.get("last_7d", {})),
        _bot_line("📅 События 30д", bots.get("last_30d", {})),
        "",
        "🔗 Источники (топ-5):",
        *_ref_sources(stats),
        "",
        "📈 События: 7д · 30д",
    ]
    for name, label in EVENT_LABELS.items():
        week = events.get("last_7d", {}).get(name, 0)
        month = events.get("last_30d", {}).get(name, 0)
        lines.append(f"{label}: {week} · {month}")
    lines.append("")
    lines.append(
        "📱 Мини-приложение: "
        f"{mini_app.get('last_7d', 0)} · {mini_app.get('last_30d', 0)}"
    )
    return "\n".join(lines)
