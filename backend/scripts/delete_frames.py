"""Delete catalog rows by brand (optionally narrowed by model / discipline / year).

Usage (from ``backend/``)::

    # preview only — nothing is deleted
    .venv\\Scripts\\python.exe scripts\\delete_frames.py --brand Tsunami --discipline mtb --dry-run
    # delete every Tsunami row recorded in the wrong discipline
    .venv\\Scripts\\python.exe scripts\\delete_frames.py --brand Tsunami --discipline mtb
    # delete the whole brand
    .venv\\Scripts\\python.exe scripts\\delete_frames.py --brand Tsunami

The script is idempotent: a second run finds nothing and reports ``deleted: 0``.
It targets ``settings.DATABASE_URL``, so on a Render host it removes the row from
the persistent disk DB as well (run it from the service shell).
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import delete, select  # noqa: E402

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402


def build_filters(arguments: argparse.Namespace):
    """SQLAlchemy conditions for the requested brand / model / discipline / year."""
    conditions = [FrameGeometry.brand == arguments.brand]
    if arguments.model:
        conditions.append(FrameGeometry.model == arguments.model)
    if arguments.discipline:
        conditions.append(FrameGeometry.discipline == arguments.discipline)
    if arguments.model_year is not None:
        conditions.append(FrameGeometry.model_year == arguments.model_year)
    return conditions


def describe(row: FrameGeometry) -> str:
    """One readable line per matched row."""
    year = f" ({row.model_year})" if row.model_year else ""
    return (
        f"{row.brand} {row.model}{year} [{row.size_label}] {row.discipline} "
        f"{row.stack_mm}/{row.reach_mm} mm, id={row.id}"
    )


async def delete_frames(arguments: argparse.Namespace) -> int:
    """Print the matched rows, then delete them unless ``--dry-run`` is set."""
    conditions = build_filters(arguments)
    async with AsyncSessionLocal() as db:
        rows = (await db.scalars(select(FrameGeometry).where(*conditions))).all()
        if not rows:
            print("no matching frames: nothing to delete")
            return 0

        for row in rows:
            print(f"  {describe(row)}")
        if arguments.dry_run:
            print(f"dry run: {len(rows)} frame(s) would be deleted")
            return 0

        await db.execute(delete(FrameGeometry).where(*conditions))
        await db.commit()
    print(f"deleted: {len(rows)}")
    return len(rows)


def main(argv: list[str] | None = None) -> int:
    """Parse the CLI arguments and run the deletion on the configured database."""
    parser = argparse.ArgumentParser(description="Delete frame catalog rows")
    parser.add_argument("--brand", required=True, help="exact brand name")
    parser.add_argument("--model", default=None, help="exact model name (optional)")
    parser.add_argument(
        "--discipline",
        default=None,
        choices=("road", "gravel", "mtb", "city"),
        help="only delete rows of this discipline (optional)",
    )
    parser.add_argument(
        "--model-year", type=int, default=None, help="only delete this model year"
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="list the matching rows and exit"
    )
    arguments = parser.parse_args(argv)

    asyncio.run(delete_frames(arguments))
    asyncio.run(engine.dispose())
    return 0


if __name__ == "__main__":
    sys.exit(main())
