"""Gemini API integration for interpreting hand-drawn physics diagrams."""

from __future__ import annotations

import json
import logging
import time
from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from .config import Settings
from .errors import (
    AppError,
    ERROR_MODEL_BAD_RESPONSE,
    ERROR_MODEL_RATE_LIMIT,
    ERROR_MODEL_TIMEOUT,
    ERROR_SERVER_ERROR,
    ERROR_UNSUPPORTED_EXPERIMENT,
)
from .image_utils import ProcessedImage
from .schemas import GeminiExtractionResponse, SUPPORTED_EXPERIMENTS

logger = logging.getLogger("inkalive.gemini")

SYSTEM_INSTRUCTION = """You are an expert physics diagram interpreter for InkAlive.
Your ONLY job is to read a student's hand-drawn physics sketch and output structured JSON matching the provided schema.

Strict rules:
1. Identify ONLY these 12 supported experiments:
   - projectile (initialVelocity, angle, initialHeight, gravity)
   - pulley (mass1, mass2, gravity)
   - inclined_plane (mass, angle, frictionCoefficient, initialVelocity, gravity)
   - spring (mass, springConstant, displacement, initialVelocity, damping)
   - pendulum (mass, length, initialAngle, gravity, damping)
   - collision (mass1, mass2, velocity1, velocity2, restitution)
   - free_fall (height, mass, initialVelocity, gravity)
   - circular_motion (mass, radius, angularVelocity)
   - horizontal_motion (mass, appliedForce, frictionCoefficient, initialVelocity, gravity)
   - lever (effortForce, effortArm, loadForce, loadArm)
   - connected_blocks (mass1, mass2, appliedForce, frictionCoefficient, gravity)
   - pulley_incline (inclinedMass, hangingMass, angle, frictionCoefficient, gravity)
   If the image is something else (e.g. a circuit, optics, thermodynamics, blank page, photo of a person, unreadable scribble), set supported=false, experiment="unsupported", and explain briefly in unsupported_reason.
2. Extract visible labels, symbols, and numeric values with their exact units as written on the diagram (e.g. "m/s", "km/h", "deg", "rad", "cm", "m", "g", "kg", "N", "N/m", "rad/s", "rpm").
3. Do NOT guess or invent precise numbers that are not clearly written. Leave value=null and add a clear note in uncertainties instead.
4. Separate what is visibly observed in the image from defaults and user-provided values. Note observations in source_notes.
5. Do NOT calculate trajectories, accelerations, forces, energies, velocities after collision, or final answers.
6. Do NOT claim a diagram is physically valid when a connection, surface, or setup is unclear; flag it in warnings or uncertainties.
7. Output valid JSON matching the schema and nothing else.
"""


def _build_user_prompt(experiment_hint: str, known_values: dict[str, Any]) -> str:
    supported_list = ", ".join(SUPPORTED_EXPERIMENTS)
    parts = [
        "Interpret this physics diagram into the schema.",
        f"Allowed experiments: {supported_list}.",
    ]
    if experiment_hint and experiment_hint != "auto":
        parts.append(
            f"User experiment hint: '{experiment_hint}'. Use this hint unless the drawing clearly contradicts it."
        )
    else:
        parts.append("Experiment hint: auto-detect from the drawing.")

    if known_values:
        parts.append(
            f"User-supplied known values (do NOT confuse these with labels written on the image): {json.dumps(known_values)}"
        )

    parts.append(
        "Return only observed values from the drawing in observed_parameters, list unclear items in uncertainties, and never solve the physics problem."
    )
    return "\n".join(parts)


def _classify_provider_error(exc: Exception) -> AppError:
    """Map provider/SDK exceptions to clean public error codes without leaking internals."""
    msg = str(exc).lower()
    code_attr = getattr(exc, "code", None) or getattr(exc, "status_code", None)

    if code_attr == 429 or "429" in msg or "rate limit" in msg or "quota" in msg or "resource_exhausted" in msg:
        return AppError(
            ERROR_MODEL_RATE_LIMIT,
            "Interpretation is temporarily unavailable. Try a sample sketch or retry shortly.",
            status_code=429,
        )

    if isinstance(exc, TimeoutError) or "timeout" in msg or "timed out" in msg or "deadline" in msg:
        return AppError(
            ERROR_MODEL_TIMEOUT,
            "Interpretation took too long and timed out. Please try again or use a sample sketch.",
            status_code=504,
        )

    if code_attr in (401, 403) or "api key" in msg or "permission_denied" in msg or "unauthenticated" in msg:
        return AppError(
            ERROR_SERVER_ERROR,
            "Server interpretation credentials are not configured properly. Try a sample sketch while this is checked.",
            status_code=503,
        )

    return AppError(
        ERROR_MODEL_BAD_RESPONSE,
        "The model could not interpret this sketch reliably. Try a clearer image or a sample sketch.",
        status_code=502,
    )


def _is_retryable(app_err: AppError) -> bool:
    """Only retry bounded transient timeouts; never hammer 429 rate limits."""
    return app_err.code == ERROR_MODEL_TIMEOUT


def interpret_diagram_with_gemini(
    image: ProcessedImage,
    experiment_hint: str,
    known_values: dict[str, Any],
    settings: Settings,
) -> GeminiExtractionResponse:
    """Make one bounded Gemini call with structured JSON output and validate with Pydantic."""
    if not settings.has_valid_api_key:
        raise AppError(
            ERROR_SERVER_ERROR,
            "GEMINI_API_KEY is not configured on the server. Add it to backend/.env or use a sample sketch.",
            status_code=503,
        )

    timeout_ms = int(settings.gemini_timeout_seconds * 1000)
    client = genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )

    user_prompt = _build_user_prompt(experiment_hint, known_values)
    contents = [
        types.Part.from_bytes(
            data=image.bytes_data,
            mime_type=image.mime_type,
        ),
        user_prompt,
    ]

    # Note: Do NOT pass deprecated temperature/top_p/top_k on Gemini 3.5+ models.
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        response_mime_type="application/json",
        response_schema=GeminiExtractionResponse,
    )

    last_error: AppError | None = None
    attempts = 1 + settings.gemini_max_retries

    for attempt in range(1, attempts + 1):
        try:
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=contents,
                config=config,
            )
            raw_text = (getattr(response, "text", None) or "").strip()
            if not raw_text:
                raise AppError(
                    ERROR_MODEL_BAD_RESPONSE,
                    "The model returned an empty interpretation. Please try a clearer image or a sample sketch.",
                    status_code=502,
                )

            try:
                parsed = GeminiExtractionResponse.model_validate_json(raw_text)
            except ValidationError:
                cleaned = raw_text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
                parsed = GeminiExtractionResponse.model_validate_json(cleaned)

            if not parsed.supported or parsed.experiment == "unsupported":
                reason = parsed.unsupported_reason or (
                    f"Only these diagrams are currently supported: {', '.join(SUPPORTED_EXPERIMENTS)}."
                )
                raise AppError(
                    ERROR_UNSUPPORTED_EXPERIMENT,
                    f"This diagram is outside the supported experiments. {reason}",
                    status_code=422,
                )

            return parsed

        except AppError as app_err:
            last_error = app_err
            if attempt < attempts and _is_retryable(app_err):
                logger.warning("Retrying Gemini call (attempt %d/%d) after %s", attempt + 1, attempts, app_err.code)
                time.sleep(0.5)
                continue
            raise

        except (genai_errors.APIError, TimeoutError, OSError) as exc:
            app_err = _classify_provider_error(exc)
            last_error = app_err
            logger.warning("Gemini API error mapped to %s (attempt %d/%d)", app_err.code, attempt, attempts)
            if attempt < attempts and _is_retryable(app_err):
                time.sleep(0.5)
                continue
            raise app_err from exc

        except (ValidationError, ValueError, json.JSONDecodeError) as exc:
            logger.warning("Gemini output failed schema validation (attempt %d/%d)", attempt, attempts)
            raise AppError(
                ERROR_MODEL_BAD_RESPONSE,
                "The model output did not match the required scene schema. Try again or use a sample sketch.",
                status_code=502,
            ) from exc

    raise last_error or AppError(
        ERROR_SERVER_ERROR,
        "Unexpected error during interpretation.",
        status_code=500,
    )
