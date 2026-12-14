"""Small in-process rate limiter for prediction requests."""

from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass


@dataclass
class RateLimitBucket:
    window_started_at: float
    requests: int


class InMemoryRateLimiter:
    def __init__(self, limit: int, window_seconds: float) -> None:
        if limit <= 0:
            raise ValueError("rate limit must be positive")
        if window_seconds <= 0:
            raise ValueError("rate limit window must be positive")
        self.limit = limit
        self.window_seconds = window_seconds
        self._buckets: dict[str, RateLimitBucket] = {}
        self._lock = threading.Lock()
        self._last_pruned_at = time.monotonic()

    def allow(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            if now - self._last_pruned_at >= self.window_seconds:
                expired_keys = [
                    key
                    for key, bucket in self._buckets.items()
                    if now - bucket.window_started_at >= self.window_seconds
                ]
                for key in expired_keys:
                    del self._buckets[key]
                self._last_pruned_at = now

            bucket = self._buckets.get(key)
            if bucket is None or now - bucket.window_started_at >= self.window_seconds:
                self._buckets[key] = RateLimitBucket(now, 1)
                return True, 0

            if bucket.requests >= self.limit:
                retry_after = max(
                    1,
                    math.ceil(
                        self.window_seconds
                        - (now - bucket.window_started_at)
                    ),
                )
                return False, retry_after

            bucket.requests += 1
            return True, 0
