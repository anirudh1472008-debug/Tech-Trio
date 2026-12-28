"""Thread-safe in-memory TTL/LRU cache keyed by image hash + hint + known values."""

from __future__ import annotations

import hashlib
import json
import threading
import time
from collections import OrderedDict
from typing import Any


def build_cache_key(
    image_bytes: bytes,
    experiment_hint: str,
    known_values: dict[str, Any],
) -> str:
    """Create a deterministic SHA-256 cache key without storing raw image bytes."""
    image_hash = hashlib.sha256(image_bytes).hexdigest()
    canonical_known = json.dumps(known_values, sort_keys=True, separators=(",", ":"))
    payload = f"{image_hash}|{experiment_hint.strip().lower()}|{canonical_known}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


class InterpretationCache:
    """Small bounded TTL cache to avoid redundant Gemini API calls during demos."""

    def __init__(self, ttl_seconds: int = 1800, max_items: int = 100) -> None:
        self._ttl_seconds = max(0, ttl_seconds)
        self._max_items = max(1, max_items)
        self._lock = threading.Lock()
        self._store: OrderedDict[str, tuple[float, dict[str, Any]]] = OrderedDict()

    def get(self, key: str) -> dict[str, Any] | None:
        if self._ttl_seconds == 0:
            return None
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return json.loads(json.dumps(value))

    def set(self, key: str, value: dict[str, Any]) -> None:
        if self._ttl_seconds == 0:
            return
        expires_at = time.monotonic() + self._ttl_seconds
        snapshot = json.loads(json.dumps(value))
        with self._lock:
            self._store[key] = (expires_at, snapshot)
            self._store.move_to_end(key)
            while len(self._store) > self._max_items:
                self._store.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def __len__(self) -> int:
        with self._lock:
            return len(self._store)
