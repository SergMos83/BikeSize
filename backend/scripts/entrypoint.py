"""Container entrypoint: idempotent DB bootstrap, then uvicorn.

Usage (inside the image, ``/app`` as working directory)::

    python scripts/entrypoint.py               # bootstrap + serve
    python scripts/entrypoint.py --bootstrap-only --strict   # CI / smoke run

Startup sequence (safe to repeat on every container start / restart):

1. ``init_db()`` — ``Base.metadata.create_all`` adds missing tables only, it
   never drops anything, so analytics logs, clicks and user rows survive on a
   mounted persistent disk.
2. ``seed_initial_frames`` — the built-in frames (``INITIAL_FRAMES``) are inserted
   only when the catalog table is still empty.
3. ``scripts.load_seeds.main([])`` — every ``seeds/*.json`` catalog dump is
   imported through the standard pipeline (sanity gate + ``brand/model/size/
   year`` dedupe) and synced with its file (renamed ``size_label`` rows from an
   older release are pruned), so a re-run on a populated DB imports nothing.
   Built-ins + dumps = exactly ``EXPECTED_CATALOG_SIZE`` (1774) approved frames.
4. ``ensure_slot_config`` — the single commercial slot row is seeded from env.
5. ``uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`` (exec, so the
   container forwards SIGTERM to uvicorn).
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import func, select  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal, engine, init_db  # noqa: E402
from app.db.tg_backup import restore_db_from_telegram  # noqa: E402
from app.modules.commercial.services.slot_store import ensure_slot_config  # noqa: E402
from app.modules.geometry.db.seed import seed_initial_frames  # noqa: E402
from app.modules.geometry.models import FrameGeometry  # noqa: E402
from scripts.load_seeds import main as load_seed_files  # noqa: E402

SQLITE_PREFIXES = ("sqlite+aiosqlite:///", "sqlite:///")
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = "8000"
# Approved catalog rows after a fresh bootstrap: 17 built-in frames plus every
# row of every ``seeds/*.json`` v2.0 dump (1757 rows: Aspect 140, Bianchi 122,
# Cannondale 165, Canyon 24, Corratec 81, Format 35, GT 24, Giant 232, Hagen 79,
# Intense 76, Jamis 120, Merida 135, Norco 16, Outleap 82, SHULZ 61,
# Specialized 94 (97 rows minus the 3 Demo 11 frames without a published Reach),
# Stinger 40, TRU 9, Tsunami 4, Twitter 95, Welt 123). ``--strict`` fails the
# container start when the seeded catalog is smaller than this, i.e. a seed file
# was lost or rejected by the geometric sanity gate.
EXPECTED_CATALOG_SIZE = 1774


def sqlite_file_path(database_url: str) -> Path | None:
    """Return the SQLite file of ``database_url``, or ``None`` for other DSNs."""
    for prefix in SQLITE_PREFIXES:
        if database_url.startswith(prefix):
            return Path(database_url[len(prefix):]).expanduser()
    return None


def ensure_database_directory() -> Path | None:
    """Create the folder that holds the SQLite file (Render disk at ``/data``)."""
    path = sqlite_file_path(settings.DATABASE_URL)
    if path is None:
        return None
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


async def count_frames() -> int:
    """Total number of catalog rows currently stored (every moderation status)."""
    async with AsyncSessionLocal() as db:
        total = await db.scalar(select(func.count(FrameGeometry.id)))
    return int(total or 0)


def expected_catalog_size() -> int:
    """Approved catalog size every fresh bootstrap must reach (see the constant)."""
    return EXPECTED_CATALOG_SIZE


async def bootstrap(strict: bool = False) -> int:
    """Create the schema, seed the catalog and return an exit code."""
    db_path = ensure_database_directory()
    location = f" (file: {db_path.resolve()})" if db_path else ""
    print(f"[bootstrap] database: {settings.DATABASE_URL}{location}", flush=True)

    if await restore_db_from_telegram():
        print("[bootstrap] restored database from Telegram backup", flush=True)
    await init_db()
    async with AsyncSessionLocal() as db:
        builtin_rows = await seed_initial_frames(db)
        await ensure_slot_config(db)
    print(f"[bootstrap] built-in frames inserted: {builtin_rows}", flush=True)

    seeds_exit_code = await load_seed_files([])
    total = await count_frames()
    await engine.dispose()

    expected = expected_catalog_size()
    print(f"[bootstrap] catalog: {total} frames in DB, {expected} expected", flush=True)

    healthy = seeds_exit_code == 0 and total >= expected
    if not healthy:
        print(
            "[bootstrap] WARNING: the seeded catalog is incomplete — inspect the "
            "seed loader output above",
            flush=True,
        )
    return 0 if healthy or not strict else 1


def launch_server(port: str) -> None:
    """Replace this process with uvicorn so container signals reach the server."""
    args = ["app.main:app", "--host", DEFAULT_HOST, "--port", port]
    try:
        os.execvp("uvicorn", ["uvicorn", *args])
    except OSError:
        os.execv(sys.executable, [sys.executable, "-m", "uvicorn", *args])


def main(argv: list[str] | None = None) -> int:
    """Bootstrap the database and hand the process over to uvicorn."""
    parser = argparse.ArgumentParser(description="BikeSize backend entrypoint")
    parser.add_argument(
        "--bootstrap-only",
        action="store_true",
        help="seed the database and exit without starting uvicorn",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="exit with code 1 when a seed file fails or the catalog is incomplete",
    )
    arguments = parser.parse_args(argv)

    exit_code = asyncio.run(bootstrap(strict=arguments.strict))
    if exit_code != 0 or arguments.bootstrap_only:
        return exit_code

    port = os.getenv("PORT", DEFAULT_PORT).strip() or DEFAULT_PORT
    print(f"[entrypoint] starting uvicorn on {DEFAULT_HOST}:{port}", flush=True)
    launch_server(port)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
