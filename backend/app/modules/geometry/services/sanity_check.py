"""Geometric lie detector: bounds, proportion, angle and size-monotonicity checks."""

from __future__ import annotations

import re
from typing import TypedDict

SIZE_ORDER = ("XXXS", "XXS", "XS", "S", "M", "M/L", "L", "XL", "XXL")
MONOTONIC_TOLERANCE_MM = 3
STACK_BOUNDS, REACH_BOUNDS, ETT_BOUNDS = (430, 750), (310, 560), (460, 720)
STA_BOUNDS, HTA_BOUNDS = (68.0, 79.0), (62.0, 76.0)
STACK_REACH_RATIO = 0.95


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


def _label(frame: dict) -> str:
    """Human-readable frame identifier used inside error messages."""
    brand, model, size = (frame.get(k) or "?" for k in ("brand", "model", "size_label"))
    return f"{brand} {model} [{size}]"


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _size_rank(size_label: str) -> tuple[int, float]:
    """Sort key: letter sizes follow the ladder, numeric labels sort by prefix."""
    label = size_label.strip().upper()
    if label in SIZE_ORDER:
        return (0, float(SIZE_ORDER.index(label)))
    match = re.match(r"\d+(?:\.\d+)?", label)
    return (1, float(match.group())) if match else (2, 0.0)


def _check_bounds(frame: dict, errors: list[str]) -> None:
    """Check 1: absolute sanity windows for stack, reach and ETT."""
    bounds = (("stack_mm", STACK_BOUNDS), ("reach_mm", REACH_BOUNDS), ("ett_mm", ETT_BOUNDS))
    for field_name, (low, high) in bounds:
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
    for field_name, (low, high) in (("sta_deg", STA_BOUNDS), ("hta_deg", HTA_BOUNDS)):
        value = frame.get(field_name)
        if value is None:
            continue
        if not _is_number(value):
            errors.append(f"{_label(frame)}: invalid {field_name}={value!r}")
        elif not low <= value <= high:
            errors.append(f"{_label(frame)}: {field_name}={value} outside {low}-{high} deg")


def _check_monotonicity(frames: list[dict], errors: list[str]) -> None:
    """Check 4: stack/reach must not shrink across an ascending size ladder."""
    groups: dict[tuple[str, str], list[dict]] = {}
    for frame in frames:
        brand = str(frame.get("brand") or "").strip().lower()
        model = str(frame.get("model") or "").strip().lower()
        groups.setdefault((brand, model), []).append(frame)

    for family in groups.values():
        if len(family) < 2:
            continue
        ordered = sorted(family, key=lambda f: _size_rank(str(f.get("size_label"))))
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
    _check_monotonicity(frames, errors)
    return (not errors, errors)
