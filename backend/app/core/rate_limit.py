"""
GitDecode — In-Memory Sliding-Window Rate Limiter
=================================================
Lightweight, thread-safe, bounded-memory sliding-window rate limiter for
sensitive endpoints (admin login, feedback, provider checks, analytics beacons).

For multi-instance deployments, back this interface with Redis/Upstash while
keeping the exact same call sites.
"""

from __future__ import annotations

import threading
import time
from collections import deque

from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window rate limiter with bounded key capacity."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._max_keys = max_keys
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = {}

    def _prune(self, now: float, window_seconds: int) -> None:
        cutoff = now - window_seconds
        stale_keys: list[str] = []
        for k, dq in self._buckets.items():
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if not dq:
                stale_keys.append(k)
        for k in stale_keys:
            self._buckets.pop(k, None)

        # Hard cap on memory: evict oldest-seen keys if still over capacity
        if len(self._buckets) > self._max_keys:
            excess = len(self._buckets) - self._max_keys
            for k in list(self._buckets.keys())[:excess]:
                self._buckets.pop(k, None)

    def allow(self, key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        """Return ``(allowed, retry_after_seconds)`` for ``key``."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            dq = self._buckets.get(key)
            if dq is None:
                if len(self._buckets) >= self._max_keys:
                    self._prune(now, window_seconds)
                dq = deque()
                self._buckets[key] = dq
            else:
                while dq and dq[0] <= cutoff:
                    dq.popleft()

            if len(dq) >= max_requests:
                retry_after = max(1, int(dq[0] + window_seconds - now) + 1)
                return False, retry_after

            dq.append(now)
            return True, 0


rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request, trust_forwarded: bool = False) -> str:
    """Extract client IP safely.

    Only trusts ``X-Forwarded-For`` when ``trust_forwarded=True`` (i.e. behind
    a reverse proxy that strips/overwrites client-supplied forwarding headers).
    """
    if trust_forwarded:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            candidate = forwarded.split(",")[0].strip()
            if candidate and len(candidate) <= 64:
                return candidate
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(
    request: Request,
    scope: str,
    max_requests: int,
    window_seconds: int,
    subject: str | None = None,
    trust_forwarded: bool = False,
) -> None:
    """Raise HTTP 429 if the caller exceeds the sliding window quota."""
    identifier = subject or get_client_ip(request, trust_forwarded=trust_forwarded)
    key = f"{scope}:{identifier}"
    allowed, retry_after = rate_limiter.allow(key, max_requests, window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )
