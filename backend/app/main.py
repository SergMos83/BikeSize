"""FastAPI entrypoint for the BikeSize backend (Stage 1 MVP)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.bot.webhook import router as telegram_router
from app.db.session import AsyncSessionLocal, init_db
from app.modules.geometry.db.seed import seed_initial_frames
from app.modules.geometry.router import router as geometry_router
from app.modules.payments.router import router as payments_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Create tables and seed the frame catalog before serving traffic."""
    await init_db()
    async with AsyncSessionLocal() as db:
        await seed_initial_frames(db)
    yield


app = FastAPI(title="BikeSize API", version="0.1.0", lifespan=lifespan)

# MVP: the Telegram Mini App and local Vite dev server hit the API from any origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(geometry_router)
app.include_router(payments_router)
app.include_router(telegram_router)


@app.get("/health", tags=["system"], summary="Liveness probe")
async def health() -> dict[str, str]:
    """Return a static OK payload for container / uptime checks."""
    return {"status": "ok"}

