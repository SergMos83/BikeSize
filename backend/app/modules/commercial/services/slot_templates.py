"""Pure template helpers: defaults, placeholder validation, URL-safe rendering.

``url_template`` supports ``{brand}``, ``{model}``, ``{size}``, ``{query}`` and
``{erid}``. ``{query}`` is the pre-encoded ``brand model size`` string, so a
Cyrillic query lands in the redirect URL exactly once (never double-encoded).
"""

from __future__ import annotations

from string import Formatter
from typing import Optional
from urllib.parse import quote_plus

from app.core.config import settings

ALLOWED_PLACEHOLDERS = frozenset({"brand", "model", "size", "query", "erid"})
SAFE_URL_SCHEMES = ("http://", "https://")
ERID_MARKER = "erid:"

DEFAULT_BUTTON_TEMPLATES: dict[str, str] = {
    "b2b_pitch": "Место для вашего веломагазина →",
    "cpa": "Найти {brand} {model} ({size}) в продаже",
    "sponsor": "Официальный партнёр проекта →",
}


def default_button_template(mode: str) -> str:
    """Button copy for `mode`, falling back to the B2B pitch wording."""
    return DEFAULT_BUTTON_TEMPLATES.get(mode, DEFAULT_BUTTON_TEMPLATES["b2b_pitch"])


def default_url_template(mode: str) -> str:
    """Server-side target URL for `mode` (empty for an unknown mode)."""
    bot_username = settings.BOT_USERNAME or "BikeSizeBot"
    templates = {
        "b2b_pitch": f"https://t.me/{bot_username}?start=b2b",
        "cpa": "https://www.google.com/search?q={query}",
        "sponsor": "https://example.com/?utm_source=bikesize&erid={erid}",
    }
    return templates.get(mode, "")


def template_fields(template: str) -> set[str]:
    """Placeholder names used by `template`; ``ValueError`` when it is malformed."""
    return {name for _, name, _, _ in Formatter().parse(template) if name}


def validate_template(template: str, *, label: str = "template") -> None:
    """Reject unknown placeholders and malformed braces before saving a template."""
    unknown = template_fields(template) - ALLOWED_PLACEHOLDERS
    if unknown:
        raise ValueError(f"{label} uses unsupported placeholders: {sorted(unknown)}")


def validate_url_template(template: str) -> None:
    """URL templates must be absolute HTTP(S): blocks ``javascript:`` payloads."""
    validate_template(template, label="url_template")
    if not template.strip().startswith(SAFE_URL_SCHEMES):
        raise ValueError("url_template must start with http:// or https://")


def extract_erid(erid_label: Optional[str]) -> str:
    """The bare erid token from a label such as ``Реклама. ООО ..., erid: 2Vfn``."""
    label = (erid_label or "").strip()
    if not label:
        return ""
    token = label.split(ERID_MARKER, 1)[-1] if ERID_MARKER in label else label
    return token.strip(" .,;")


def _clean(value: Optional[str]) -> str:
    return (value or "").strip()


def slot_query(brand: Optional[str], model: Optional[str], size: Optional[str]) -> str:
    """`Формат 2222 54` — the search phrase exposed as ``{query}``."""
    return " ".join(part for part in (_clean(brand), _clean(model), _clean(size)) if part)


def button_placeholders(
    *,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    erid_label: Optional[str] = None,
) -> dict[str, str]:
    """Human-readable values for the button text template."""
    return {
        "brand": _clean(brand),
        "model": _clean(model),
        "size": _clean(size),
        "query": slot_query(brand, model, size),
        "erid": extract_erid(erid_label),
    }


def url_placeholders(
    *,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    erid_label: Optional[str] = None,
) -> dict[str, str]:
    """Quote-plus encoded values for the redirect URL template."""
    return {
        key: quote_plus(value)
        for key, value in button_placeholders(
            brand=brand, model=model, size=size, erid_label=erid_label
        ).items()
    }


def render_button_text(
    template: str,
    *,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    erid_label: Optional[str] = None,
) -> str:
    """Fill the button template; an unusable template renders as an empty string."""
    try:
        rendered = template.format_map(
            button_placeholders(brand=brand, model=model, size=size, erid_label=erid_label)
        )
    except (KeyError, IndexError, ValueError):
        return ""
    return rendered.strip()


def render_target_url(
    template: str,
    *,
    brand: Optional[str] = None,
    model: Optional[str] = None,
    size: Optional[str] = None,
    erid_label: Optional[str] = None,
) -> Optional[str]:
    """Build the redirect target from a stored template, never from raw input.

    Returns ``None`` when the template is invalid or resolves to a non-HTTP
    scheme, which is what keeps ``/api/v1/go`` free of open redirects.
    """
    if not template.strip():
        return None
    try:
        validate_template(template, label="url_template")
        url = template.format_map(
            url_placeholders(brand=brand, model=model, size=size, erid_label=erid_label)
        )
    except (KeyError, IndexError, ValueError):
        return None
    url = url.strip()
    return url if url.startswith(SAFE_URL_SCHEMES) else None
