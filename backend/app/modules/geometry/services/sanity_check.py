"""Geometric lie detector: bounds, proportion, angle and size-monotonicity checks."""

from __future__ import annotations

import re
from typing import TypedDict

SIZE_ORDER = ("XXXS", "XXS", "XS", "S", "M", "M/L", "L", "XL", "XXL")
# Manufacturer catalogues mix the short and the long letter notation ("SM", "MD",
# "LG"), so both spellings must land on the same ladder rung.
SIZE_ALIASES = {
    "3XS": "XXXS",
    "XXXS": "XXXS",
    # Canyon's smallest frame; without it the label sorts after ``2XL``.
    "2XS": "XXS",
    "XXS": "XXS",
    "XS": "XS",
    "XSHORT": "XS",
    "S": "S",
    "SM": "S",
    "SMALL": "S",
    "SHORT": "S",
    "M": "M",
    "MD": "M",
    "MED": "M",
    "MEDIUM": "M",
    "REG": "M",
    "MID": "M",
    "ML": "M/L",
    "M/L": "M/L",
    "L": "L",
    "LG": "L",
    "LARGE": "L",
    "LONG": "L",
    "XL": "XL",
    "XLONG": "XL",
    # Stinger prints the biggest frame as ``2XL``; keep it on the same rung.
    "2XL": "XXL",
    "XXL": "XXL",
}
SIZE_TOKEN_RE = re.compile(
    r"^(?:" + "|".join(sorted(SIZE_ALIASES, key=len, reverse=True)) + r")\b"
)
WHEEL_PREFIX_RE = re.compile(r"^(\d+(?:\.\d+)?)\s+(.*)$")
# Catalogue labels also put the wheel size in brackets: ``MD (27.5")``, ``S (29)``.
WHEEL_SUFFIX_RE = re.compile(r"^(.*?)\s*\((\d+(?:\.\d+)?)\s*\"?\)$")
# Published tables round to whole millimetres and some brands repeat (or even
# shave a few millimetres off) a value across two neighbouring sizes — Giant's
# 2022 ToughRoad SLR is 8 mm shorter in L than in M — so a small backwards drift
# is not a lie. Real inversions (an 11+ mm shorter size) still fail.
MONOTONIC_TOLERANCE_MM = 10
STACK_BOUNDS, REACH_BOUNDS, ETT_BOUNDS = (430, 750), (310, 560), (460, 715)
# 60° allows downhill / freeride head angles (Giant Glory Advanced: 61.6°),
# 81° the steep seat tubes of modern trail / enduro bikes (Merida One-Forty: 80°).
STA_BOUNDS, HTA_BOUNDS = (68.0, 81.0), (60.0, 76.0)
STACK_REACH_RATIO = 0.95
# Per-discipline windows that replace the defaults for the listed fields.
# ``city`` = urban / hybrid frames: taller front end (stack ≥ 480), flatter
# head tube (66–75°), steeper seat tube (68–77°) and a short cockpit (ETT ≤ 715).
DISCIPLINE_BOUNDS: dict[str, dict[str, tuple[float, float]]] = {
    # Downhill frames run slack head tubes (Specialized Demo 11: 62.5°).
    "mtb": {"hta_deg": (61.5, 76.0)},
    "city": {
        "stack_mm": (480, STACK_BOUNDS[1]),
        "ett_mm": (ETT_BOUNDS[0], 715),
        "hta_deg": (66.0, 75.0),
        # Cruiser frames (Specialized Roll 2026) sit at 67°.
        "sta_deg": (67.0, 77.0),
    },
}
# Schema v2.0 contour fields: validated only when the brand published a value,
# so a legacy 16-field row (all ``None``) still passes the gate untouched.
CONTOUR_BOUNDS: dict[str, tuple[float, float]] = {
    "seat_tube_mm": (300, 850),  # integrated seatmast (ISP) frames reach ~800 mm
    "head_tube_mm": (70, 260),
    "chainstay_mm": (380, 520),
    "bb_drop_mm": (20, 95),
    "fork_rake_mm": (30, 70),
    "front_center_mm": (500, 900),
    "trail_mm": (40, 150),
}


class _FrameRequired(TypedDict):
    """Fields every submitted frame must carry."""

    brand: str
    model: str
    discipline: str
    size_label: str
    stack_mm: int
    reach_mm: int
    ett_mm: int


class FrameValidationItem(_FrameRequired, total=False):
    """Frame record accepted by :func:`validate_geometry_sanity` (angles optional)."""

    sta_deg: float | None
    hta_deg: float | None
    seat_tube_mm: float | None
    head_tube_mm: float | None
    chainstay_mm: float | None
    bb_drop_mm: float | None
    fork_rake_mm: float | None
    front_center_mm: float | None
    trail_mm: float | None


def _label(frame: dict) -> str:
    """Human-readable frame identifier used inside error messages."""
    brand, model, size = (frame.get(k) or "?" for k in ("brand", "model", "size_label"))
    return f"{brand} {model} [{size}]"


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _size_rank(size_label: str) -> tuple[int, float]:
    """Sort key: letter sizes follow the ladder, numeric labels sort by prefix."""
    label = size_label.strip().upper().replace('"', "").strip()
    canonical = SIZE_ALIASES.get(label, label)
    if canonical in SIZE_ORDER:
        return (0, float(SIZE_ORDER.index(canonical)))
    token = SIZE_TOKEN_RE.match(label)
    if token:
        alias = SIZE_ALIASES[token.group()]
        return (0, float(SIZE_ORDER.index(alias)))
    match = re.match(r"\d+(?:\.\d+)?", label)
    return (1, float(match.group())) if match else (2, 0.0)


def _size_ladder(size_label: str) -> tuple[str, tuple[int, float]]:
    """Split ``"27.5 M"`` / ``"MD (27.5\")"`` into its wheel group and size rank.

    26" / 27.5" / 29" MTB lines are separate ladders: a ``29 M`` frame is smaller
    than the ``27.5 L`` one, so sizes are only comparable inside a wheel group.
    """
    label = size_label.strip().upper()
    wheel = ""
    match = WHEEL_PREFIX_RE.match(label)
    if match:
        wheel, label = match.group(1), match.group(2)
    match = WHEEL_SUFFIX_RE.match(label)
    if match:
        wheel, label = match.group(2), match.group(1)
    return wheel, _size_rank(label)


def _bounds(
    frame: dict, field_name: str, defaults: tuple[float, float]
) -> tuple[float, float]:
    """Return the discipline-specific window when the field has an override."""
    discipline = str(frame.get("discipline") or "").strip().lower()
    return DISCIPLINE_BOUNDS.get(discipline, {}).get(field_name, defaults)


def _check_bounds(frame: dict, errors: list[str]) -> None:
    """Check 1: absolute sanity windows for stack, reach and ETT."""
    bounds = (("stack_mm", STACK_BOUNDS), ("reach_mm", REACH_BOUNDS), ("ett_mm", ETT_BOUNDS))
    for field_name, defaults in bounds:
        low, high = _bounds(frame, field_name, defaults)
        value = frame.get(field_name)
        if not _is_number(value):
            errors.append(f"{_label(frame)}: missing or invalid {field_name}")
        elif not low <= value <= high:
            errors.append(f"{_label(frame)}: {field_name}={value} outside {low}-{high} mm")


def _check_proportion(frame: dict, errors: list[str]) -> None:
    """Check 2: reject inverted geometries where reach dwarfs stack."""
    stack, reach = frame.get("stack_mm"), frame.get("reach_mm")
    if _is_number(stack) and _is_number(reach) and stack <= reach * STACK_REACH_RATIO:
        errors.append(f"{_label(frame)}: stack {stack} mm too small for reach {reach} mm")


def _check_angles(frame: dict, errors: list[str]) -> None:
    """Check 3: optional seat/head tube angles must stay plausible."""
    for field_name, defaults in (("sta_deg", STA_BOUNDS), ("hta_deg", HTA_BOUNDS)):
        low, high = _bounds(frame, field_name, defaults)
        value = frame.get(field_name)
        if value is None:
            continue
        if not _is_number(value):
            errors.append(f"{_label(frame)}: invalid {field_name}={value!r}")
        elif not low <= value <= high:
            errors.append(f"{_label(frame)}: {field_name}={value} outside {low}-{high} deg")


def _check_contour(frame: dict, errors: list[str]) -> None:
    """Check 4: optional v2.0 contour fields stay inside plausible windows."""
    for field_name, (low, high) in CONTOUR_BOUNDS.items():
        value = frame.get(field_name)
        if value is None:  # legacy 16-field row / brand did not publish it
            continue
        if not _is_number(value):
            errors.append(f"{_label(frame)}: invalid {field_name}={value!r}")
        elif not low <= value <= high:
            errors.append(f"{_label(frame)}: {field_name}={value} outside {low}-{high} mm")


def _check_monotonicity(frames: list[dict], errors: list[str]) -> None:
    """Check 5: stack/reach must not shrink across an ascending size ladder."""
    groups: dict[tuple[str, str, str], list[dict]] = {}
    for frame in frames:
        brand = str(frame.get("brand") or "").strip().lower()
        model = str(frame.get("model") or "").strip().lower()
        wheel = _size_ladder(str(frame.get("size_label") or ""))[0]
        groups.setdefault((brand, model, wheel), []).append(frame)

    for family in groups.values():
        if len(family) < 2:
            continue
        ordered = sorted(
            family, key=lambda f: _size_ladder(str(f.get("size_label") or ""))[1]
        )
        for prev, curr in zip(ordered, ordered[1:]):
            for field_name in ("stack_mm", "reach_mm"):
                prev_value, curr_value = prev.get(field_name), curr.get(field_name)
                if not (_is_number(prev_value) and _is_number(curr_value)):
                    continue
                if curr_value < prev_value - MONOTONIC_TOLERANCE_MM:
                    errors.append(
                        f"{_label(curr)}: {field_name}={curr_value} mm regresses "
                        f"below {_label(prev)} ({prev_value} mm)"
                    )


def validate_geometry_sanity(frames: list[dict]) -> tuple[bool, list[str]]:
    """Run all geometric checks.

    Returns ``(True, [])`` when every frame is plausible, otherwise
    ``(False, errors)`` with human-readable error strings.
    """
    errors: list[str] = []
    for frame in frames:
        _check_bounds(frame, errors)
        _check_proportion(frame, errors)
        _check_angles(frame, errors)
        _check_contour(frame, errors)
    _check_monotonicity(frames, errors)
    return (not errors, errors)
