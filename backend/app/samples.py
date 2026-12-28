"""Local sample scene loader for offline fallback and teammate integration."""

from __future__ import annotations

import json
from typing import Any

from .config import SAMPLES_DIR
from .schemas import SUPPORTED_EXPERIMENTS


def list_sample_experiments() -> list[str]:
    available: list[str] = []
    for name in SUPPORTED_EXPERIMENTS:
        if (SAMPLES_DIR / f"{name}.json").is_file():
            available.append(name)
    return available


def load_sample_scene(experiment: str) -> dict[str, Any] | None:
    if experiment not in SUPPORTED_EXPERIMENTS:
        return None
    sample_path = SAMPLES_DIR / f"{experiment}.json"
    if not sample_path.is_file():
        return None
    return json.loads(sample_path.read_text(encoding="utf-8"))
