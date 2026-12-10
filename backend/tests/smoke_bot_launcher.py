"""Dependency-free smoke test for the bot WebApp launcher tiles.

Run from the repo root:
    backend\\.venv\\Scripts\\python.exe backend\\tests\\smoke_bot_launcher.py

Covers the acceptance criteria (pytest is not installed in the venv):
1. `/start` sends the «Велогараж» welcome with three stacked tiles: size
   (`web_app`), tire pressure (`web_app`) and the `feedback_prompt` callback.
2. `/size` and `/tire` answer with a single-tile launch card of their own.
3. `/feedback`, `/start frame` and the `feedback_prompt` callback ask for a frame
   photo, answering `answerCallbackQuery` first.
4. Photos / image documents / plain text are still forwarded to `ADMIN_CHAT_ID`.
5. Only private chats get `web_app`; groups get a plain `url` button, and a
   non-HTTPS URL in `.env` falls back to the built-in default.
6. The author (`ADMIN_CHAT_ID`) may run `/start`, `/size`, `/tire`, `/feedback`
   and `/help` to test the tiles, while his plain text / photos stay ignored so
   forwarded reports never loop back.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from moderation_helpers import BACKEND_ROOT, FakeApi  # noqa: E402

sys.path.insert(0, str(BACKEND_ROOT))

from app.bot import launcher, texts  # noqa: E402
from app.bot.feedback import handle_feedback_callback, handle_message  # noqa: E402
from app.core.config import settings  # noqa: E402

ADMIN_ID = 424242
USER_CHAT_ID = 1000
SIZE_URL = "https://bikesize.example.app/"
TIRE_URL = "https://tires.example.app/"


def use_test_urls() -> None:
    """Deterministic mini app URLs / admin id instead of whatever `.env` holds."""
    settings.BIKESIZE_WEBAPP_URL = SIZE_URL
    settings.TIRE_WEBAPP_URL = TIRE_URL
    settings.ADMIN_CHAT_ID = ADMIN_ID


def message(
    text: str = "",
    *,
    chat_id: int = USER_CHAT_ID,
    chat_type: str = "private",
    **extra: Any,
) -> dict[str, Any]:
    """A Telegram `message` object as the webhook would deliver it."""
    payload: dict[str, Any] = {
        "message_id": 11,
        "chat": {"id": chat_id, "type": chat_type},
        "from": {"id": chat_id, "first_name": "Rider", "username": "rider"},
        "text": text,
    }
    payload.update(extra)
    return payload


def callback_update(data: str, *, chat_id: int = USER_CHAT_ID) -> dict[str, Any]:
    """A `callback_query` update for an inline button press."""
    return {
        "id": "cb-1",
        "from": {"id": chat_id, "first_name": "Rider"},
        "message": message(chat_id=chat_id),
        "data": data,
    }


async def test_start_sends_three_tiles() -> None:
    """Criterion 1: welcome + three tiles in the requested order."""
    api = FakeApi()
    outcome = await handle_message(message("/start"), ADMIN_ID, USER_CHAT_ID, api)
    assert outcome == "start", outcome
    sent = api.payloads("sendMessage")
    assert len(sent) == 1, sent
    assert sent[0]["text"] == texts.START_WELCOME
    rows = sent[0]["reply_markup"]["inline_keyboard"]
    assert len(rows) == 3, rows
    assert rows[0][0] == {"text": texts.BUTTON_START_SIZE, "web_app": {"url": SIZE_URL}}
    assert rows[1][0] == {"text": texts.BUTTON_START_TIRE, "web_app": {"url": TIRE_URL}}
    assert rows[2][0] == {
        "text": texts.BUTTON_START_FEEDBACK,
        "callback_data": "feedback_prompt",
    }


async def test_size_and_tire_launch_cards() -> None:
    """Criterion 2: `/size` and `/tire` each open their own mini app."""
    api = FakeApi()
    assert await handle_message(message("/size"), ADMIN_ID, USER_CHAT_ID, api) == "size"
    assert await handle_message(message("/tire"), ADMIN_ID, USER_CHAT_ID, api) == "tire"
    size_card, tire_card = api.payloads("sendMessage")
    assert size_card["text"] == texts.SIZE_CARD
    assert size_card["reply_markup"]["inline_keyboard"] == [
        [{"text": texts.BUTTON_OPEN_SIZE, "web_app": {"url": SIZE_URL}}]
    ]
    assert tire_card["text"] == texts.TIRE_CARD
    assert tire_card["reply_markup"]["inline_keyboard"] == [
        [{"text": texts.BUTTON_OPEN_TIRE, "web_app": {"url": TIRE_URL}}]
    ]


async def test_feedback_commands_ask_for_a_photo() -> None:
    """Criterion 3: `/feedback` and the `?start=frame` deep link open the composer."""
    for command in ("/feedback", "/start frame", "/start@BikeSizeBot geometry"):
        api = FakeApi()
        outcome = await handle_message(message(command), ADMIN_ID, USER_CHAT_ID, api)
        assert outcome == "feedback_prompt", (command, outcome)
        prompt = api.payloads("sendMessage")[-1]
        assert prompt["text"] == texts.FEEDBACK_PROMPT
        assert prompt["reply_markup"]["force_reply"] is True
        assert (
            prompt["reply_markup"]["input_field_placeholder"]
            == texts.FEEDBACK_PROMPT_PLACEHOLDER
        )


async def test_feedback_callback_answers_then_prompts() -> None:
    """Criterion 3 (inline tile): the press is acknowledged, then the prompt follows."""
    api = FakeApi()
    outcome = await handle_feedback_callback(callback_update("feedback_prompt"), api)
    assert outcome == "feedback_prompt", outcome
    assert api.payloads("answerCallbackQuery") == [{"callback_query_id": "cb-1"}]
    prompt = api.payloads("sendMessage")[-1]
    assert prompt["text"] == texts.FEEDBACK_PROMPT
    assert prompt["reply_markup"]["force_reply"] is True


async def test_foreign_callback_is_only_acknowledged() -> None:
    """Someone else's button is answered (no spinner) but sends nothing."""
    api = FakeApi()
    outcome = await handle_feedback_callback(callback_update("other_button"), api)
    assert outcome == "callback_ignored", outcome
    assert len(api.payloads("answerCallbackQuery")) == 1
    assert api.payloads("sendMessage") == []


async def test_photo_and_text_reach_the_author() -> None:
    """Criterion 4: forwarding to `ADMIN_CHAT_ID` is untouched."""
    api = FakeApi()
    photo = message(photo=[{"file_id": "f1"}])
    image_doc = message(document={"mime_type": "image/png", "file_id": "f2"})
    outcomes = [
        await handle_message(payload, ADMIN_ID, USER_CHAT_ID, api)
        for payload in (photo, image_doc, message("Хочу раму 54"))
    ]
    assert outcomes == ["forwarded"] * 3, outcomes
    assert len(api.payloads("copyMessage")) == 3
    headers = api.payloads("sendMessage")
    assert all(header["chat_id"] == ADMIN_ID for header in headers[::2])
    assert any(texts.FRAME_RECEIVED in header["text"] for header in headers)


async def test_group_chat_gets_plain_links() -> None:
    """Criterion 5: `web_app` is private-chat only, so a group gets a `url` tile."""
    api = FakeApi()
    await handle_message(
        message("/start", chat_id=-555, chat_type="supergroup"), ADMIN_ID, -555, api
    )
    rows = api.payloads("sendMessage")[0]["reply_markup"]["inline_keyboard"]
    assert rows[0][0] == {"text": texts.BUTTON_START_SIZE, "url": SIZE_URL}
    assert rows[1][0] == {"text": texts.BUTTON_START_TIRE, "url": TIRE_URL}
    assert rows[2][0]["callback_data"] == "feedback_prompt"


async def test_unsafe_url_falls_back() -> None:
    """Criterion 5 (config): a non-HTTPS `.env` value never reaches Telegram."""
    settings.BIKESIZE_WEBAPP_URL = "javascript:alert(1)"
    settings.TIRE_WEBAPP_URL = "http://insecure.example.app/"
    api = FakeApi()
    await handle_message(message("/size"), ADMIN_ID, USER_CHAT_ID, api)
    await handle_message(message("/tire"), ADMIN_ID, USER_CHAT_ID, api)
    size_card, tire_card = api.payloads("sendMessage")
    urls = [
        card["reply_markup"]["inline_keyboard"][0][0]["web_app"]["url"]
        for card in (size_card, tire_card)
    ]
    assert urls == [launcher.DEFAULT_BIKESIZE_WEBAPP_URL, launcher.DEFAULT_TIRE_WEBAPP_URL]


async def test_admin_runs_launcher_and_help_commands() -> None:
    """Criterion 6: the author may test every tile from `ADMIN_CHAT_ID`."""
    from app.bot.webhook import dispatch_update

    expected = (
        ("/start", "start"),
        ("/size", "size"),
        ("/tire", "tire"),
        ("/feedback", "feedback_prompt"),
        ("/help", "help"),
    )
    for command, outcome_name in expected:
        api = FakeApi()
        outcome = await dispatch_update(
            {"message": message(command, chat_id=ADMIN_ID)},
            api,
            None,  # type: ignore[arg-type]
        )
        assert outcome == outcome_name, (command, outcome)
        assert len(api.payloads("sendMessage")) == 1, (command, api.calls)

    api = FakeApi()
    await dispatch_update(
        {"message": message("/start", chat_id=ADMIN_ID)}, api, None  # type: ignore[arg-type]
    )
    card = api.payloads("sendMessage")[0]
    assert card["text"] == texts.START_WELCOME
    rows = card["reply_markup"]["inline_keyboard"]
    assert rows[0][0] == {"text": texts.BUTTON_START_SIZE, "web_app": {"url": SIZE_URL}}
    assert rows[1][0] == {"text": texts.BUTTON_START_TIRE, "web_app": {"url": TIRE_URL}}


async def test_help_card_lists_the_commands() -> None:
    """`/help` answers with the command list plus the same three launcher tiles."""
    api = FakeApi()
    assert await handle_message(message("/help"), ADMIN_ID, USER_CHAT_ID, api) == "help"
    card = api.payloads("sendMessage")[0]
    assert card["text"] == texts.HELP_CARD
    assert len(card["reply_markup"]["inline_keyboard"]) == 3


async def test_admin_plain_messages_are_still_ignored() -> None:
    """Criterion 6 (loop guard): the author's reports are never copied back to him."""
    from app.bot.webhook import dispatch_update

    api = FakeApi()
    payloads = (
        message("переслал сам себе", chat_id=ADMIN_ID),
        message(photo=[{"file_id": "f1"}], chat_id=ADMIN_ID),
        message("/start unknown", chat_id=ADMIN_ID),
        message("/pending", chat_id=USER_CHAT_ID),
    )
    for payload in payloads:
        outcome = await dispatch_update(
            {"message": payload}, api, None  # type: ignore[arg-type]
        )
        assert outcome == "ignored", (payload, outcome)
    assert api.calls == [], api.calls


async def test_unknown_command_is_ignored() -> None:
    """`/pending` and an unknown `/start` payload stay silent for a regular user."""
    api = FakeApi()
    for command in ("/pending", "/start unknown"):
        assert await handle_message(message(command), ADMIN_ID, USER_CHAT_ID, api) == (
            "ignored"
        )
    assert api.calls == []


async def test_webhook_routes_feedback_tile() -> None:
    """The webhook falls through from moderation to the feedback launcher tile."""
    from app.bot.webhook import dispatch_update

    api = FakeApi()
    # Moderation answers `moderation_ignored` before touching the session.
    outcome = await dispatch_update(
        {"callback_query": callback_update("feedback_prompt")}, api, None  # type: ignore[arg-type]
    )
    assert outcome == "feedback_prompt", outcome
    assert len(api.payloads("answerCallbackQuery")) == 1
    assert api.payloads("sendMessage")[-1]["text"] == texts.FEEDBACK_PROMPT


async def main() -> None:
    tests = (
        test_start_sends_three_tiles,
        test_size_and_tire_launch_cards,
        test_feedback_commands_ask_for_a_photo,
        test_feedback_callback_answers_then_prompts,
        test_foreign_callback_is_only_acknowledged,
        test_photo_and_text_reach_the_author,
        test_group_chat_gets_plain_links,
        test_unsafe_url_falls_back,
        test_admin_runs_launcher_and_help_commands,
        test_help_card_lists_the_commands,
        test_admin_plain_messages_are_still_ignored,
        test_unknown_command_is_ignored,
        test_webhook_routes_feedback_tile,
    )
    for test in tests:
        use_test_urls()
        await test()
        print(f"PASS {test.__name__}")
    use_test_urls()
    print("ALL BOT LAUNCHER SMOKE CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
