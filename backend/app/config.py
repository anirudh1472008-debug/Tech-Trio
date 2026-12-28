"""Server-side configuration loaded from environment variables / .env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
SAMPLES_DIR = BACKEND_DIR / "samples"

# Load backend/.env if present without overriding already-set process env vars.
load_dotenv(BACKEND_DIR / ".env", override=False)


def _parse_origins(raw: str) -> list[str]:
    items = [o.strip() for o in raw.split(",") if o.strip()]
    return items or ["*"]


@dataclass(frozen=True)
class Settings:
    service_name: str = "inkalive-api"
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    max_image_mb: int = int(os.getenv("MAX_IMAGE_MB", "8"))
    max_image_dimension: int = int(os.getenv("MAX_IMAGE_DIMENSION", "1536"))
    jpeg_quality: int = int(os.getenv("JPEG_QUALITY", "85"))
    gemini_timeout_seconds: float = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))
    gemini_max_retries: int = max(0, min(2, int(os.getenv("GEMINI_MAX_RETRIES", "1"))))
    cache_ttl_seconds: int = int(os.getenv("CACHE_TTL_SECONDS", "1800"))
    cache_max_items: int = int(os.getenv("CACHE_MAX_ITEMS", "100"))
    cors_origins: list[str] = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.cors_origins is None:
            object.__setattr__(
                self,
                "cors_origins",
                _parse_origins(os.getenv("CORS_ORIGINS", "*")),
            )

    @property
    def max_image_bytes(self) -> int:
        return self.max_image_mb * 1024 * 1024

    @property
    def has_valid_api_key(self) -> bool:
        key = self.gemini_api_key
        if not key:
            return False
        placeholders = {"your_gemini_api_key_here", "PASTE_YOUR_KEY_HERE"}
        return key not in placeholders


def get_settings() -> Settings:
    return Settings()
