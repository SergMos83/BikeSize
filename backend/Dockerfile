# syntax=docker/dockerfile:1
# =============================================================================
# BikeSize FastAPI backend — production image (Render / any Docker host).
# Build from the backend folder:  docker build -t bikesize-backend .
# Run:  docker run -p 8000:8000 -e PORT=8000 -e BOT_TOKEN=... bikesize-backend
# =============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONPATH=/app \
    PORT=8000

WORKDIR /app

# Dependencies first: this layer is cached until requirements.txt changes.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Application code: API package, bootstrap / tooling scripts and the JSON dumps
# seeded into SQLite on every fresh container.
COPY app/ ./app/
COPY scripts/ ./scripts/
COPY seeds/ ./seeds/

# SQLite location. On Render attach a persistent disk mounted at /data and the
# catalog + analytics logs survive redeploys; without a disk the entrypoint
# recreates and reseeds an ephemeral /data/velogarage.db on every boot.
# Override DATABASE_URL to point at PostgreSQL (asyncpg is already installed).
RUN mkdir -p /data
ENV DATABASE_URL=sqlite+aiosqlite:////data/velogarage.db

# The image runs as root on purpose: a Render persistent disk is mounted
# root-owned, so a non-root USER would be unable to create /data/velogarage.db.
# Switch to `USER 1000` only if you also chown the mounted folder.

EXPOSE 8000

# Liveness probe without extra packages (the slim image has no curl/wget).
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
    CMD python -c "import os, urllib.request; port = os.getenv('PORT', '8000'); urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=4).read()" || exit 1

# The entrypoint creates missing tables, reseeds the 1647 frames idempotently and
# then execs uvicorn on 0.0.0.0:$PORT (defaults to 8000).
CMD ["python", "scripts/entrypoint.py"]
