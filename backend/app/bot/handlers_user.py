"""User handlers of the VeloGarage Hub: `/start`, `/help`, `/gear`, community, support.

`/start` (with an optional ``<payload>`` recorded as the rider's ``ref_source``)
and `/help` upsert the rider, write the funnel event and answer with the hub
keyboard; `/gear` (alias `/gears`) logs `open_app_gears` and sends the GearLab
launch card. A ``?start=frame`` deep link still opens the frame-photo composer, so
the mini app's «Прислать фото рамы» button keeps working.

Community and support are inline cards: the press is acknowledged first (the
30-second spinner), the click is logged, then a clean card is sent. Support
offers Telegram Stars (``XTR``) invoices through the native ``sendInvoice``
message, so the donor pays without leaving Telegram.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import config, keyboards, launcher, texts
from app.bot.feedback import answer_callback, send_feedback_prompt
from app.bot.parsing import (
    FRAME_COMMAND_PAYLOADS,
    as_mapping,
    parse_command,
    read_chat_id,
    read_chat_type,
    read_int,
    read_sender,
    read_text,
)
from app.bot.repository import log_bot_event, upsert_bot_user
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call
from app.modules.payments.services.stars import MAX_STARS_AMOUNT, MIN_STARS_AMOUNT

#: `/gear` / `/gears` open the GearLab launch card instead of the hub.
GEAR_COMMANDS = frozenset({"gear", "gears"})
#: Commands the hub owns; `/size`, `/tire`, `/feedback` stay in `feedback.py`.
HUB_COMMANDS = frozenset({"start", "help"}) | GEAR_COMMANDS

EVENT_BOT_START = "bot_start"
EVENT_OPEN_GEARS = "open_app_gears"
EVENT_CLICK_COMMUNITY = "click_community_group"
EVENT_CLICK_SUPPORT = "click_support"
EVENT_CLICK_DONATE = "click_support_stars"


async def route_user_command(
    message: Mapping[str, Any],
    db: AsyncSession,
    call_api: TelegramApiCaller,
    bot_name: str = config.DEFAULT_BOT_NAME,
) -> str | None:
    """Handle `/start`, `/help`, `/gear`; `None` when another handler owns it."""
    command = parse_command(read_text(message))
    if command is None or command[0] not in HUB_COMMANDS:
        return None
    return await handle_user_command(message, command, db, call_api, bot_name)


async def handle_user_command(
    message: Mapping[str, Any],
    command: tuple[str, str],
    db: AsyncSession,
    call_api: TelegramApiCaller,
    bot_name: str = config.DEFAULT_BOT_NAME,
) -> str:
    """Upsert the rider, log the start, then send the hub (or the deep link)."""
    chat_id = read_chat_id(message)
    sender = read_sender(message)
    sender_id = read_int(sender.get("id")) if sender is not None else None
    user_id = sender_id if sender_id is not None else chat_id
    if chat_id is None or user_id is None:
        return "ignored"

    name, payload = command
    ref_source = payload if payload != "" else None
    await upsert_bot_user(
        db,
        user_id,
        _sender_text(sender, "username"),
        _sender_text(sender, "first_name"),
        ref_source=ref_source,
        bot_name=bot_name,
    )
    # Both commands are hub entries; `/help` keeps a marker in `meta_json`.
    is_gear = name in GEAR_COMMANDS
    meta = None if name == "start" else {"command": name}
    await log_bot_event(
        db,
        user_id,
        EVENT_OPEN_GEARS if is_gear else EVENT_BOT_START,
        ref_source=ref_source,
        meta=meta,
        bot_name=bot_name,
    )
    await db.commit()

    if is_gear:
        return await _send_gear_card(message, chat_id, call_api)
    if name == "start" and payload in FRAME_COMMAND_PAYLOADS:
        # `?start=frame` from the mini app: straight to the photo composer.
        return await send_feedback_prompt(call_api, chat_id)

    text = texts.HUB_WELCOME if name == "start" else texts.HUB_HELP
    sent = await send_card(
        call_api, chat_id, text, keyboards.build_hub_keyboard(read_chat_type(message))
    )
    return f"hub_{name}" if sent else f"hub_{name}_failed"


async def _send_gear_card(
    message: Mapping[str, Any], chat_id: int, call_api: TelegramApiCaller
) -> str:
    """Single-tile GearLab launch card (`/gear` and its `/gears` alias)."""
    sent = await send_card(
        call_api,
        chat_id,
        texts.GEAR_CARD,
        launcher.build_launcher_keyboard(
            texts.BUTTON_OPEN_GEAR, config.gearlab_app_url(), read_chat_type(message)
        ),
    )
    return "gear" if sent else "gear_failed"


async def handle_hub_callback(
    callback: Mapping[str, Any],
    db: AsyncSession,
    call_api: TelegramApiCaller,
    bot_name: str = config.DEFAULT_BOT_NAME,
) -> str | None:
    """Serve ``hub:*`` presses; `None` when feedback / moderation owns the press."""
    data = callback.get("data")
    if not isinstance(data, str) or not data.startswith(keyboards.HUB_CALLBACK_PREFIX):
        return None
    # Answer first: an unanswered press keeps its spinner for 30 seconds.
    await answer_callback(call_api, _callback_id(callback))

    sender = as_mapping(callback.get("from"))
    user_id = read_int(sender.get("id")) if sender is not None else None
    message = as_mapping(callback.get("message"))
    chat_id = read_chat_id(message) if message is not None else None

    if data == keyboards.COMMUNITY_CALLBACK:
        await _log(db, user_id, EVENT_CLICK_COMMUNITY, bot_name=bot_name)
        return await _send_community(chat_id, call_api)
    if data == keyboards.SUPPORT_CALLBACK:
        await _log(db, user_id, EVENT_CLICK_SUPPORT, bot_name=bot_name)
        return await _send_support(chat_id, call_api)

    amount = keyboards.parse_donation(data)
    if amount is None:
        return "hub_callback_ignored"
    await _log(
        db, user_id, EVENT_CLICK_DONATE, meta={"stars": amount}, bot_name=bot_name
    )
    return await _send_invoice(chat_id, amount, call_api)


async def send_card(
    call_api: TelegramApiCaller,
    chat_id: int,
    text: str,
    reply_markup: Mapping[str, Any],
) -> bool:
    """`sendMessage` with an inline keyboard (hub / community / support cards)."""
    return await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": chat_id, "text": text, "reply_markup": dict(reply_markup)},
    )


def _sender_text(sender: Mapping[str, Any] | None, key: str) -> str | None:
    """String field of the `from` object (`username` / `first_name`)."""
    value = sender.get(key) if sender is not None else None
    return value if isinstance(value, str) else None


def _callback_id(callback: Mapping[str, Any]) -> str:
    """Callback id for `answerCallbackQuery` (empty when Telegram omitted it)."""
    value = callback.get("id")
    return value if isinstance(value, str) else ""


async def _log(
    db: AsyncSession,
    user_id: int | None,
    event_name: str,
    meta: Mapping[str, Any] | None = None,
    bot_name: str = config.DEFAULT_BOT_NAME,
) -> None:
    """One click event in its own short transaction."""
    await log_bot_event(db, user_id, event_name, meta=meta, bot_name=bot_name)
    await db.commit()


async def _send_community(chat_id: int | None, call_api: TelegramApiCaller) -> str:
    """Clean feedback card with the community chat link."""
    if chat_id is None:
        return "hub_community_no_chat"
    sent = await send_card(
        call_api, chat_id, texts.HUB_COMMUNITY_CARD, keyboards.build_community_keyboard()
    )
    return "hub_community" if sent else "hub_community_failed"


async def _send_support(chat_id: int | None, call_api: TelegramApiCaller) -> str:
    """Project info plus the Telegram Stars preset options."""
    if chat_id is None:
        return "hub_support_no_chat"
    sent = await send_card(
        call_api, chat_id, texts.HUB_SUPPORT_CARD, keyboards.build_support_keyboard()
    )
    return "hub_support" if sent else "hub_support_failed"


async def _send_invoice(
    chat_id: int | None, amount: int, call_api: TelegramApiCaller
) -> str:
    """Native Stars (`XTR`) invoice message; no card acquirer is involved."""
    if chat_id is None:
        return "hub_donate_no_chat"
    if not MIN_STARS_AMOUNT <= amount <= MAX_STARS_AMOUNT:
        return "hub_donate_invalid"
    sent = await safe_telegram_call(
        call_api,
        "sendInvoice",
        {
            "chat_id": chat_id,
            "title": texts.HUB_SUPPORT_INVOICE_TITLE,
            "description": texts.HUB_SUPPORT_INVOICE_DESCRIPTION,
            "payload": f"hub_donate_{amount}",
            "currency": "XTR",
            "prices": [{"label": "Донат", "amount": amount}],
            "provider_token": "",
        },
    )
    if sent:
        return "hub_donate"
    await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": chat_id, "text": texts.HUB_SUPPORT_INVOICE_FAILED},
    )
    return "hub_donate_failed"
