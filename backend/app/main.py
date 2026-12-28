"""InkAlive Interpretation Backend API (Part 2)."""

from __future__ import annotations

import itertools
import json
import logging
import time
from typing import Any

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .cache import InterpretationCache, build_cache_key
from .config import get_settings
from .errors import (
    AppError,
    ERROR_INVALID_IMAGE,
    ERROR_SERVER_ERROR,
    ERROR_UNSUPPORTED_EXPERIMENT,
    error_response,
)
from .gemini_service import interpret_diagram_with_gemini
from .image_utils import validate_and_prepare_image
from .normalizer import normalize_scene
from .samples import list_sample_experiments, load_sample_scene
from .schemas import SUPPORTED_EXPERIMENTS, SceneSchema

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s | %(message)s",
)
logger = logging.getLogger("inkalive.api")

settings = get_settings()
cache = InterpretationCache(
    ttl_seconds=settings.cache_ttl_seconds,
    max_items=settings.cache_max_items,
)
_request_counter = itertools.count(1)

app = FastAPI(
    title="InkAlive Interpretation API",
    version="1.0.0",
    description="Interprets hand-drawn physics diagrams into validated SI scene JSON using Gemini.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return error_response(exc.code, exc.message, exc.status_code)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    logger.exception("Unhandled server exception")
    return error_response(
        ERROR_SERVER_ERROR,
        "Something went wrong on the server. Please try again or use a sample sketch.",
        status_code=500,
    )


def _parse_experiment_hint(raw_hint: str | None) -> str:
    hint = (raw_hint or "auto").strip().lower()
    if hint in ("", "auto"):
        return "auto"
    if hint not in SUPPORTED_EXPERIMENTS:
        raise AppError(
            ERROR_UNSUPPORTED_EXPERIMENT,
            f"Unsupported experiment hint '{raw_hint}'. Allowed values: auto, {', '.join(SUPPORTED_EXPERIMENTS)}.",
            status_code=400,
        )
    return hint


def _parse_known_values(raw_known: str | None) -> dict[str, Any]:
    if not raw_known or not raw_known.strip():
        return {}
    try:
        parsed = json.loads(raw_known)
    except json.JSONDecodeError as exc:
        raise AppError(
            ERROR_INVALID_IMAGE,
            "known_values must be a valid JSON object string.",
            status_code=400,
        ) from exc
    if not isinstance(parsed, dict):
        raise AppError(
            ERROR_INVALID_IMAGE,
            "known_values must be a JSON object mapping parameter names to values.",
            status_code=400,
        )
    return parsed


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": settings.service_name,
    }


@app.get("/api/experiments")
def experiments() -> dict[str, list[str]]:
    return {
        "experiments": list(SUPPORTED_EXPERIMENTS),
    }


@app.get("/api/samples")
def list_samples() -> dict[str, list[str]]:
    return {
        "samples": list_sample_experiments(),
    }


@app.get("/api/samples/{experiment}")
def get_sample(experiment: str) -> Any:
    exp = experiment.strip().lower()
    if exp not in SUPPORTED_EXPERIMENTS:
        raise AppError(
            ERROR_UNSUPPORTED_EXPERIMENT,
            f"No sample scene found for '{experiment}'. Allowed: {', '.join(SUPPORTED_EXPERIMENTS)}.",
            status_code=404,
        )
    sample = load_sample_scene(exp)
    if sample is None:
        raise AppError(
            ERROR_SERVER_ERROR,
            "Sample scene file is missing on the server.",
            status_code=500,
        )
    return sample


@app.post("/api/interpret", response_model=SceneSchema)
async def interpret(
    image: UploadFile = File(...),
    experiment_hint: str = Form("auto"),
    known_values: str = Form(""),
) -> SceneSchema:
    req_id = next(_request_counter)
    start = time.perf_counter()
    status_code = 200
    cache_status = "miss"
    resolved_experiment = "unknown"

    try:
        hint = _parse_experiment_hint(experiment_hint)
        known_dict = _parse_known_values(known_values)

        raw_bytes = await image.read()
        processed = validate_and_prepare_image(
            raw_bytes=raw_bytes,
            declared_content_type=image.content_type,
            max_bytes=settings.max_image_bytes,
            max_dimension=settings.max_image_dimension,
            jpeg_quality=settings.jpeg_quality,
        )

        # Key cache by original bytes + normalized hint + canonical known_values.
        cache_key = build_cache_key(raw_bytes, hint, known_dict)
        cached = cache.get(cache_key)
        if cached is not None:
            cache_status = "hit"
            resolved_experiment = str(cached.get("experiment", "unknown"))
            return SceneSchema.model_validate(cached)

        extraction = interpret_diagram_with_gemini(
            image=processed,
            experiment_hint=hint,
            known_values=known_dict,
            settings=settings,
        )

        # Choose final experiment: validated model result, or fall back to user hint.
        resolved_experiment = (
            extraction.experiment
            if extraction.experiment in SUPPORTED_EXPERIMENTS
            else hint
        )
        if resolved_experiment not in SUPPORTED_EXPERIMENTS:
            raise AppError(
                ERROR_UNSUPPORTED_EXPERIMENT,
                f"Could not map the diagram to a supported experiment ({', '.join(SUPPORTED_EXPERIMENTS)}).",
                status_code=422,
            )

        if hint != "auto" and extraction.experiment in SUPPORTED_EXPERIMENTS and extraction.experiment != hint:
            extraction.warnings.append(
                f"Model detected '{extraction.experiment}' which differs from hint '{hint}'; using '{extraction.experiment}'."
            )

        scene = normalize_scene(
            experiment=resolved_experiment,
            extraction=extraction,
            known_values=known_dict,
        )

        if processed.resized:
            scene.source_notes.append(
                f"Uploaded image was resized/compressed to {processed.width}x{processed.height} before interpretation."
            )

        cache.set(cache_key, scene.model_dump())
        return scene

    except AppError as exc:
        status_code = exc.status_code
        raise
    except Exception:
        status_code = 500
        raise
    finally:
        latency_ms = (time.perf_counter() - start) * 1000.0
        # Log only safe metadata: never log API keys, raw images, or base64 payloads.
        logger.info(
            "req=%d endpoint=/api/interpret status=%d cache=%s experiment=%s latency_ms=%.1f",
            req_id,
            status_code,
            cache_status,
            resolved_experiment,
            latency_ms,
        )
