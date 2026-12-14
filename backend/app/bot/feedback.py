"""`/start`, `/size`, `/tire`, `/feedback`, `/help`, frame photos and free-form messages.

Every command answers with an inline WebApp launcher tile (`web_app` buttons,
see `app.bot.launcher`), while any photo / image document / plain text keeps
being forwarded to the author. The author himself may only run the launcher /
help commands (`ADMIN_LAUNCHER_COMMANDS`); his other messages are dropped so a
forwarded report never loops back into the admin chat.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from app.bot import launcher, texts
from app.bot.parsing import (
    FRAME_COMMAND_PAYLOADS,
    as_mapping,
    describe_sender,
    has_image_attachment,
    parse_command,
    read_chat_id,
    read_chat_type,
    read_int,
    read_sender,
    read_text,
)
from app.bot.telegram_api import TelegramApiCaller, safe_telegram_call

START_COMMAND = "start"
SIZE_COMMAND = "size"
TIRE_COMMAND = "tire"
GEAR_COMMAND = "gear"
GEARS_COMMAND = "gears"
FEEDBACK_COMMAND = "feedback"
HELP_COMMAND = "help"

#: Launcher / help commands the bot owner may run in `ADMIN_CHAT_ID` to test the
#: tiles. Everything else the author sends is dropped, so `copyMessage` reports
#: forwarded to him never bounce back and forth.
ADMIN_LAUNCHER_COMMANDS = frozenset(
    {
        START_COMMAND,
        SIZE_COMMAND,
        TIRE_COMMAND,
        GEAR_COMMAND,
        GEARS_COMMAND,
        FEEDBACK_COMMAND,
        HELP_COMMAND,
    }
)


def is_admin_launcher_command(command: tuple[str, str]) -> bool:
    """`True` for a launcher / help command the author is allowed to run himself."""
    return command[0] in ADMIN_LAUNCHER_COMMANDS


async def handle_message(
    message: Mapping[str, Any], admin_chat_id: int, chat_id: int, call_api: TelegramApiCaller
) -> str:
    """Route one user message; returns a short outcome for the webhook answer."""
    sender = read_sender(message)

    command = parse_command(read_text(message))
    if command is not None:
        return await handle_command(command, message, chat_id, call_api)

    if not has_image_attachment(message) and read_text(message).strip() == "":
        # Stickers, voice notes and payment service messages are not feedback.
        return "ignored"

    if admin_chat_id <= 0:
        # Nobody is listening: say so instead of pretending the report went out.
        await send_text(call_api, chat_id, texts.DELIVERY_UNAVAILABLE)
        return "delivery_unavailable"

    if await forward_to_author(message, admin_chat_id, chat_id, sender, call_api):
        await send_text(call_api, chat_id, texts.FRAME_RECEIVED)
        return "forwarded"

    await send_text(call_api, chat_id, texts.DELIVERY_UNAVAILABLE)
    return "forward_failed"


async def handle_command(
    command: tuple[str, str],
    message: Mapping[str, Any],
    chat_id: int,
    call_api: TelegramApiCaller,
) -> str:
    """`/start`, `/size`, `/tire`, `/feedback` and the `/start <payload>` deep links."""
    name, payload = command
    chat_type = read_chat_type(message)

    if name == START_COMMAND:
        if payload in FRAME_COMMAND_PAYLOADS:
            # `?start=frame` from the mini app skips the tiles, straight to feedback.
            return await send_feedback_prompt(call_api, chat_id)
        if payload != "":
            return "ignored"
        await send_card(
            call_api,
            chat_id,
            texts.START_WELCOME,
            launcher.build_start_keyboard(chat_type),
        )
        return "start"

    if name == SIZE_COMMAND:
        await send_card(
            call_api,
            chat_id,
            texts.SIZE_CARD,
            launcher.build_launcher_keyboard(
                texts.BUTTON_OPEN_SIZE, launcher.bikesize_web_app_url(), chat_type
            ),
        )
        return "size"

    if name == TIRE_COMMAND:
        await send_card(
            call_api,
            chat_id,
            texts.TIRE_CARD,
            launcher.build_launcher_keyboard(
                texts.BUTTON_OPEN_TIRE, launcher.tire_web_app_url(), chat_type
            ),
        )
        return "tire"

    if name == FEEDBACK_COMMAND:
        return await send_feedback_prompt(call_api, chat_id)

    if name == HELP_COMMAND:
        await send_card(
            call_api, chat_id, texts.HELP_CARD, launcher.build_start_keyboard(chat_type)
        )
        return "help"

    return "ignored"


async def handle_feedback_callback(
    callback: Mapping[str, Any], call_api: TelegramApiCaller
) -> str:
    """The «📸 Прислать фото рамы / Идея» tile: acknowledge, then ask for the report."""
    callback_id = callback.get("id")
    callback_key = callback_id if isinstance(callback_id, str) else ""
    # Answer first: the pressed button keeps its loading spinner for 30 s otherwise.
    await answer_callback(call_api, callback_key)

    message = as_mapping(callback.get("message"))
    chat_id = read_chat_id(message) if message is not None else None
    if callback.get("data") != launcher.FEEDBACK_CALLBACK_DATA or chat_id is None:
        return "callback_ignored"
    return await send_feedback_prompt(call_api, chat_id)


async def send_feedback_prompt(call_api: TelegramApiCaller, chat_id: int) -> str:
    """Ask for the photo / message with the native reply composer."""
    sent = await safe_telegram_call(
        call_api,
        "sendMessage",
        {
            "chat_id": chat_id,
            "text": texts.FEEDBACK_PROMPT,
            "reply_markup": {
                "force_reply": True,
                "selective": True,
                "input_field_placeholder": texts.FEEDBACK_PROMPT_PLACEHOLDER,
            },
        },
    )
    return "feedback_prompt" if sent else "feedback_failed"


async def answer_callback(call_api: TelegramApiCaller, callback_id: str) -> bool:
    """Stop the button spinner; an empty `callback_id` means nothing to answer."""
    if callback_id == "":
        return False
    return await safe_telegram_call(
        call_api, "answerCallbackQuery", {"callback_query_id": callback_id}
    )


async def forward_to_author(
    message: Mapping[str, Any],
    admin_chat_id: int,
    chat_id: int,
    sender: Mapping[str, Any] | None,
    call_api: TelegramApiCaller,
) -> bool:
    """Send the author a `[user]` header, then copy the message itself.

    `copyMessage` keeps text, caption and photo quality and, unlike a forward,
    keeps the rider's report readable next to the header.
    """
    message_id = read_int(message.get("message_id"))
    if message_id is None:
        return False

    header_sent = await safe_telegram_call(
        call_api,
        "sendMessage",
        {
            "chat_id": admin_chat_id,
            "text": texts.ADMIN_MESSAGE_HEADER.format(sender=describe_sender(sender)),
        },
    )
    copied = await safe_telegram_call(
        call_api,
        "copyMessage",
        {
            "chat_id": admin_chat_id,
            "from_chat_id": chat_id,
            "message_id": message_id,
        },
    )
    return header_sent and copied


async def send_text(call_api: TelegramApiCaller, chat_id: int, text: str) -> bool:
    """`sendMessage` shortcut shared by the feedback and payment handlers."""
    return await safe_telegram_call(
        call_api, "sendMessage", {"chat_id": chat_id, "text": text}
    )


async def send_card(
    call_api: TelegramApiCaller,
    chat_id: int,
    text: str,
    reply_markup: Mapping[str, Any],
) -> bool:
    """`sendMessage` with an inline keyboard (the WebApp launcher tiles)."""
    return await safe_telegram_call(
        call_api,
        "sendMessage",
        {"chat_id": chat_id, "text": text, "reply_markup": dict(reply_markup)},
    )

