"""Inline keyboards of the VeloGarage Hub — four doors, two callback cards.

`web_app` tiles are private-chat only, so groups get the same mini app link as a
plain `url` button (see ``app.bot.launcher.web_app_tile``). The community and
support rows use compact ``hub:*`` callback data, which works in every chat.
"""

from __future__ import annotations

from typing import Any

from app.bot import config, launcher, texts
from app.bot.parsing import PRIVATE_CHAT_TYPE

#: Every callback this module owns starts with this prefix.
HUB_CALLBACK_PREFIX = "hub:"
COMMUNITY_CALLBACK = "hub:community"
SUPPORT_CALLBACK = "hub:support"
DONATION_PREFIX = "hub:donate:"
#: Telegram Stars preset tiers (mirrors the mini app's donation card).
DONATION_AMOUNTS: tuple[int, ...] = (25, 50, 150)


def _callback_tile(text: str, data: str) -> dict[str, Any]:
    """One inline button that answers through `callback_query`."""
    return {"text": text, "callback_data": data}


def build_hub_keyboard(chat_type: str = PRIVATE_CHAT_TYPE) -> dict[str, Any]:
    """The `/start` hub: mini apps (pressure, size, GearLab), chat, support."""
    rows: list[list[dict[str, Any]]] = [
        [
            launcher.web_app_tile(
                texts.HUB_BUTTON_PRESSURE, config.pressure_app_url(), chat_type
            )
        ],
        [
            launcher.web_app_tile(
                texts.HUB_BUTTON_BIKESIZE, config.bikesize_app_url(), chat_type
            )
        ],
    ]
    gearlab_url = config.gearlab_app_url()
    if gearlab_url:
        rows.append(
            [launcher.web_app_tile(texts.HUB_BUTTON_GEARLAB, gearlab_url, chat_type)]
        )
    rows.append([_callback_tile(texts.HUB_BUTTON_COMMUNITY, COMMUNITY_CALLBACK)])
    rows.append([_callback_tile(texts.HUB_BUTTON_SUPPORT, SUPPORT_CALLBACK)])
    return {"inline_keyboard": rows}


def build_community_keyboard() -> dict[str, Any]:
    """Single URL button that opens the community chat (`COMMUNITY_URL`)."""
    return {
        "inline_keyboard": [
            [{"text": texts.HUB_COMMUNITY_BUTTON, "url": config.community_url()}]
        ]
    }


def build_support_keyboard() -> dict[str, Any]:
    """Telegram Stars `XTR` preset options (25 / 50 / 150)."""
    return {
        "inline_keyboard": [
            [
                _callback_tile(
                    texts.HUB_SUPPORT_BUTTON.format(amount=amount),
                    f"{DONATION_PREFIX}{amount}",
                )
                for amount in DONATION_AMOUNTS
            ]
        ]
    }


def parse_donation(data: Any) -> int | None:
    """Stars amount of a ``hub:donate:<amount>`` press, `None` for anything else."""
    if not isinstance(data, str) or not data.startswith(DONATION_PREFIX):
        return None
    try:
        amount = int(data[len(DONATION_PREFIX):])
    except ValueError:
        return None
    return amount if amount > 0 else None


# --- `/admin` dashboard + broadcast controls ---
ADMIN_PREFIX = "admin:"
BROADCAST_PREFIX = "bcast:"
ADMIN_STATS_CALLBACK = "admin:stats"
ADMIN_BROADCAST_CALLBACK = "admin:broadcast"
BROADCAST_TEST_CALLBACK = "bcast:test"
BROADCAST_START_CALLBACK = "bcast:start"
BROADCAST_CANCEL_CALLBACK = "bcast:cancel"
BROADCAST_SKIP_CALLBACK = "bcast:skip"


def build_admin_menu_keyboard() -> dict[str, Any]:
    """`/admin` menu: statistics and broadcast, one row each."""
    return {
        "inline_keyboard": [
            [_callback_tile(texts.ADMIN_BUTTON_STATS, ADMIN_STATS_CALLBACK)],
            [_callback_tile(texts.ADMIN_BUTTON_BROADCAST, ADMIN_BROADCAST_CALLBACK)],
        ]
    }


def build_broadcast_controls_keyboard() -> dict[str, Any]:
    """Preview controls: test to self, launch, cancel."""
    return {
        "inline_keyboard": [
            [_callback_tile(texts.BROADCAST_TEST, BROADCAST_TEST_CALLBACK)],
            [_callback_tile(texts.BROADCAST_START, BROADCAST_START_CALLBACK)],
            [_callback_tile(texts.BROADCAST_CANCEL, BROADCAST_CANCEL_CALLBACK)],
        ]
    }


def build_broadcast_skip_keyboard() -> dict[str, Any]:
    """Single «Пропустить» button for the optional inline URL button."""
    return {
        "inline_keyboard": [
            [_callback_tile(texts.BROADCAST_SKIP, BROADCAST_SKIP_CALLBACK)]
        ]
    }

