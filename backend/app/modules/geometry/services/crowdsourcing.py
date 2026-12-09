"""Crowdsourcing pipeline: reputation gate, multimodal LLM parse, quarantine."""

from __future__ import annotations

import base64
import json
from datetime import datetime
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.modules.geometry.models import FrameGeometry, UserReputation
from app.modules.geometry.services.sanity_check import validate_geometry_sanity

LLM_BASE_URL_DEFAULT = "https://openrouter.ai/api/v1"
LLM_MODEL_DEFAULT = "google/gemini-2.0-flash-001"
LLM_TIMEOUT_SECONDS = 90.0

_FRAME_FIELDS = (
    "brand", "model", "discipline", "size_label", "stack_mm", "reach_mm",
    "ett_mm", "claimed_min_height_cm", "claimed_max_height_cm", "sta_deg",
    "hta_deg",
)
_INTEGER_FIELDS = ("stack_mm", "reach_mm", "ett_mm", "claimed_min_height_cm",
                   "claimed_max_height_cm")
_FLOAT_FIELDS = ("sta_deg", "hta_deg")
_TEXT_DEFAULTS = {"brand": "Unknown", "model": "Unknown",
                  "discipline": "road", "size_label": "M"}
_EXTRACTION_PROMPT = (
    "Parse the attached bicycle geometry chart screenshot. Answer with STRICT JSON "
    'only: {"frames": [{"brand": str, "model": str, "discipline": "road"|"gravel"'
    '|"mtb", "size_label": str, "stack_mm": int, "reach_mm": int, "ett_mm": int, '
    '"claimed_min_height_cm": int|null, "claimed_max_height_cm": int|null, '
    '"sta_deg": float|null, "hta_deg": float|null}]}. Numbers are millimetres or '
    "degrees; never invent values, use null when a column is absent, and return "
    '{"frames": []} when no geometry table is visible.'
)


def _as_text(value: Any, default: str) -> str:
    """Coerce an LLM value into a non-empty trimmed string."""
    text = "" if value is None else str(value).strip()
    return text or default


def _as_number(value: Any, integer: bool) -> Any:
    """Coerce an LLM value numerically (``None`` when it is not numeric)."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return int(round(number)) if integer else number


def _normalize_items(raw_items: Any) -> list[dict]:
    """Validate/normalize raw LLM rows into sanity-check ready frame dicts."""
    if not isinstance(raw_items, list):
        return []
    items: list[dict] = []
    for raw in raw_items:
        if not isinstance(raw, dict):
            continue
        item = {key: _as_text(raw.get(key), default)
                for key, default in _TEXT_DEFAULTS.items()}
        item["discipline"] = item["discipline"].lower()
        for key in _INTEGER_FIELDS:
            item[key] = _as_number(raw.get(key), True)
        for key in _FLOAT_FIELDS:
            item[key] = _as_number(raw.get(key), False)
        items.append(item)
    return items


def _strip_code_fences(text: str) -> str:
    """Remove optional ```json ... ``` wrappers around the model answer."""
    if "```" not in text:
        return text.strip()
    block = text.split("```")[1]
    if block.lstrip().lower().startswith("json"):
        block = block.lstrip()[4:]
    return block.strip()


def _parse_llm_content(content: Any) -> list[dict]:
    """Decode the assistant message body into normalized frame dicts."""
    if not isinstance(content, str) or not content.strip():
        return []
    try:
        payload = json.loads(_strip_code_fences(content))
    except ValueError:
        return []
    if isinstance(payload, dict):
        payload = payload.get("frames") or payload.get("items") or []
    return _normalize_items(payload)


def _build_request(image_bytes: bytes, mime_type: str) -> dict:
    """Compose the OpenAI-compatible vision chat-completion payload."""
    encoded = base64.b64encode(image_bytes).decode("ascii")
    data_url = f"data:{mime_type or 'image/jpeg'};base64,{encoded}"
    content = [
        {"type": "text", "text": _EXTRACTION_PROMPT},
        {"type": "image_url", "image_url": {"url": data_url}},
    ]
    return {
        "model": getattr(settings, "LLM_MODEL", "") or LLM_MODEL_DEFAULT,
        "temperature": 0.0,
        "messages": [{"role": "user", "content": content}],
    }


async def _extract_frames(image_bytes: bytes, mime_type: str) -> list[dict]:
    """Call the multimodal LLM and return normalized frame dicts."""
    if not settings.LLM_API_KEY:
        raise RuntimeError("LLM_API_KEY is not configured")
    base_url = getattr(settings, "LLM_BASE_URL", "") or LLM_BASE_URL_DEFAULT
    headers = {"Authorization": f"Bearer {settings.LLM_API_KEY}"}
    payload = _build_request(image_bytes, mime_type)
    async with httpx.AsyncClient(timeout=LLM_TIMEOUT_SECONDS) as client:
        response = await client.post(
            f"{base_url.rstrip('/')}/chat/completions", headers=headers, json=payload
        )
        response.raise_for_status()
        data = response.json()
    choices = data.get("choices") or []
    message = (choices[0].get("message") or {}) if choices else {}
    return _parse_llm_content(message.get("content"))


async def _get_or_create_reputation(db: AsyncSession,
                                    telegram_id: int) -> UserReputation:
    """Fetch the author's reputation row, creating a ``standard`` one if absent."""
    reputation = await db.get(UserReputation, telegram_id)
    if reputation is None:
        reputation = UserReputation(telegram_id=telegram_id,
                                    trust_level="standard",
                                    updated_at=datetime.utcnow())
        db.add(reputation)
        await db.flush()
    return reputation


def _frame_dict(frame: FrameGeometry) -> dict:
    """Serializable representation of a persisted frame size."""
    payload = {key: getattr(frame, key) for key in _FRAME_FIELDS}
    payload.update(id=frame.id, moderation_status=frame.moderation_status,
                   author_telegram_id=frame.author_telegram_id)
    return payload


async def process_geometry_screenshot(db: AsyncSession, image_bytes: bytes,
                                      mime_type: str, telegram_id: int) -> dict:
    """Parse a screenshot, validate it and quarantine the extracted frames.

    Raises ``PermissionError`` for banned users, ``RuntimeError`` when the LLM
    credentials are missing and ``ValueError`` when nothing was extracted.
    """
    reputation = await _get_or_create_reputation(db, telegram_id)
    if reputation.trust_level == "banned":
        raise PermissionError("User is banned from submitting geometries")

    items = await _extract_frames(image_bytes, mime_type)
    if not items:
        raise ValueError("No geometry frames detected in the screenshot")

    is_valid, errors = validate_geometry_sanity(items)
    if not is_valid:
        reputation.rejected_count += 1
        reputation.updated_at = datetime.utcnow()
        await db.commit()
        return {"status": "auto_rejected", "errors": errors, "frames": []}

    trusted = reputation.trust_level == "trusted"
    status = "approved" if trusted else "pending"
    frames = [FrameGeometry(**item, moderation_status=status,
                            author_telegram_id=telegram_id) for item in items]
    db.add_all(frames)
    await db.commit()
    for frame in frames:
        await db.refresh(frame)
    return {"status": "trusted_approved" if trusted else "quarantined",
            "frames": [_frame_dict(frame) for frame in frames]}

