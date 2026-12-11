"""In-memory, per-client rate limiter for the funnel telemetry endpoint.

The key is the transport peer address only; it lives in a plain dict for at most
one window and is **never** written to SQLite or to the logs (152-FZ).
"""

from __future__ import annotations

import time
from collections import deque
from typing import Optional

from fastapi import Request

#: 30 events per client per 60 s window.
RATE_LIMIT_EVENTS = 30
RATE_LIMIT_WINDOW_S = 60.0
#: Hard cap on tracked clients so a spoofed-address flood cannot grow the map.
MAX_TRACKED_CLIENTS = 2048

_buckets: dict[str, deque[float]] = {}


def reset_rate_limiter() -> None:
    """Drop every in-memory bucket (used by the test suite)."""
    _buckets.clear()


def _prune_buckets(now: float) -> None:
    """Forget clients whose last event is older than the window."""
    stale = [
        key
        for key, hits in _buckets.items()
        if not hits or now - hits[-1] > RATE_LIMIT_WINDOW_S
    ]
    for key in stale:
        _buckets.pop(key, None)


def allow_event(client_key: str, now: Optional[float] = None) -> bool:
    """`True` while the client stays under the limit; `False` ⇒ HTTP 429."""
    stamp = time.monotonic() if now is None else now
    if len(_buckets) > MAX_TRACKED_CLIENTS:
        _prune_buckets(stamp)
    hits = _buckets.setdefault(client_key, deque())
    while hits and stamp - hits[0] > RATE_LIMIT_WINDOW_S:
        hits.popleft()
    if len(hits) >= RATE_LIMIT_EVENTS:
        return False
    hits.append(stamp)
    return True


def client_key(request: Request) -> str:
    """Rate-limit key: the transport peer address, held in memory only."""
    client = request.client
    return client.host if client is not None and client.host else "unknown"
