"""Geometric gate for every ``seeds/*.json`` dump (no database required).

Usage (from ``backend/``)::

    .venv/Scripts/python.exe scripts/sanity_check.py
    .venv/Scripts/python.exe scripts/sanity_check.py specialized.json canyon.json

Every file is parsed with the same rules the bootstrap loader uses (rows without
a published stack / reach / ETT are dropped and counted), split into
``(brand, model, model_year)`` families and validated with
``validate_geometry_sanity``. Exit code 1 means at least one imported row would
be rejected by the import pipeline, i.e. ``scripts/entrypoint.py --strict``
would fail the deployment.
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.modules.geometry.services.sanity_check import (  # noqa: E402
    validate_geometry_sanity,
)
from scripts.load_seeds import (  # noqa: E402
    group_by_family,
    parse_seed_file,
    resolve_seed_paths,
)


def check_file(path: Path) -> tuple[int, int, list[str]]:
    """Validate every family of one seed file; return (frames, skipped, errors)."""
    items, unmeasurable = parse_seed_file(path)
    families = group_by_family(items)
    errors: list[str] = []
    for family in families:
        payload = [item.model_dump(mode="json") for item in family]
        is_valid, family_errors = validate_geometry_sanity(payload)
        if not is_valid:
            errors.extend(family_errors)
    status = "OK" if not errors else f"{len(errors)} ERROR(S)"
    print(
        f"[{path.name}] {len(items)} frames / {len(families)} families / "
        f"{unmeasurable} skipped / {status}"
    )
    for error in errors:
        print(f"  - {error}")
    return len(items), unmeasurable, errors


def main(argv: list[str]) -> int:
    """Run the gate over all requested seed files."""
    paths = resolve_seed_paths(argv)
    if not paths:
        print("No seed files found")
        return 1

    frames = skipped = 0
    failed_files = 0
    for path in paths:
        if not path.exists():
            print(f"[{path.name}] missing seed file: {path}")
            failed_files += 1
            continue
        try:
            count, unmeasurable, errors = check_file(path)
        except (ValueError, OSError) as error:  # JSON + pydantic payload errors
            print(f"[{path.name}] invalid payload: {error}")
            failed_files += 1
            continue
        frames += count
        skipped += unmeasurable
        failed_files += 1 if errors else 0

    print(
        f"[seeds] {len(paths)} file(s) / {frames} frames / {skipped} skipped / "
        f"{failed_files} file(s) with errors"
    )
    return 0 if not failed_files else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
