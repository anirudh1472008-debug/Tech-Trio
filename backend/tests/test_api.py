"""Offline smoke tests for the InkAlive interpretation backend (no API key needed)."""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.cache import build_cache_key
from app.main import app, cache
from app.normalizer import normalize_scene
from app.schemas import GeminiExtractionResponse, ObservedParameter, SUPPORTED_EXPERIMENTS

client = TestClient(app)


def _make_png_bytes(size: tuple[int, int] = (200, 150)) -> bytes:
    img = Image.new("RGB", size, color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"ok": True, "service": "inkalive-api"}


def test_experiments() -> None:
    res = client.get("/api/experiments")
    assert res.status_code == 200
    assert res.json() == {"experiments": list(SUPPORTED_EXPERIMENTS)}
    assert len(SUPPORTED_EXPERIMENTS) == 11


def test_all_sample_scenes_valid() -> None:
    res = client.get("/api/samples")
    assert res.status_code == 200
    samples = res.json()["samples"]
    assert set(samples) == set(SUPPORTED_EXPERIMENTS)

    for exp in SUPPORTED_EXPERIMENTS:
        s_res = client.get(f"/api/samples/{exp}")
        assert s_res.status_code == 200
        data = s_res.json()
        assert data["experiment"] == exp
        assert isinstance(data["parameters"], dict)


def test_invalid_image_error_shape() -> None:
    res = client.post(
        "/api/interpret",
        files={"image": ("bad.png", b"not-an-image", "image/png")},
    )
    assert res.status_code == 400
    body = res.json()
    assert body["ok"] is False
    assert body["error"]["code"] == "INVALID_IMAGE"
    assert "message" in body["error"]


def test_unsupported_experiment_hint() -> None:
    png = _make_png_bytes()
    res = client.post(
        "/api/interpret",
        files={"image": ("sketch.png", png, "image/png")},
        data={"experiment_hint": "thermodynamics"},
    )
    assert res.status_code == 400
    body = res.json()
    assert body["ok"] is False
    assert body["error"]["code"] == "UNSUPPORTED_EXPERIMENT"


def test_invalid_known_values_json() -> None:
    png = _make_png_bytes()
    res = client.post(
        "/api/interpret",
        files={"image": ("sketch.png", png, "image/png")},
        data={"known_values": "{bad json"},
    )
    assert res.status_code == 400
    body = res.json()
    assert body["ok"] is False
    assert body["error"]["code"] == "INVALID_IMAGE"


def test_normalizer_converts_units_and_prefers_user_values() -> None:
    extraction = GeminiExtractionResponse(
        experiment="spring_mass",
        supported=True,
        observed_parameters=[
            ObservedParameter(name="m", value=500, unit="g", confidence="high"),
            ObservedParameter(name="k", value=1.0, unit="N/cm", confidence="medium"),
            ObservedParameter(name="x0", value=20, unit="cm", confidence="low"),
        ],
    )
    scene = normalize_scene(
        experiment="spring_mass",
        extraction=extraction,
        known_values={"mass": 2},
    )
    assert scene.experiment == "spring_mass"
    assert scene.parameters["mass"] == 2.0  # User value overrides observed 0.5 kg
    assert scene.parameters["spring_constant"] == 100.0  # 1.0 N/cm -> 100 N/m
    assert scene.parameters["displacement"] == 0.2  # 20 cm -> 0.2 m
    assert any("supplied by the user" in n for n in scene.source_notes)
    assert any("low confidence" in u for u in scene.uncertainties)


def test_normalizer_waves_and_refraction_values() -> None:
    waves = normalize_scene(
        experiment="waves",
        extraction=GeminiExtractionResponse(
            experiment="waves", supported=True,
            observed_parameters=[ObservedParameter(name="frequency", value=1, unit="Hz", confidence="high")],
        ),
        known_values={},
    )
    assert waves.parameters["frequency"] == 1.0
    assert waves.parameters["amplitude1"] is None
    optics = normalize_scene(
        experiment="refraction",
        extraction=GeminiExtractionResponse(
            experiment="refraction", supported=True,
            observed_parameters=[ObservedParameter(name="incident_angle", value=0.5, unit="rad", confidence="high")],
        ),
        known_values={},
    )
    assert round(optics.parameters["angle_deg"], 2) == 28.65


def test_cache_key_determinism() -> None:
    img = _make_png_bytes()
    k1 = build_cache_key(img, "auto", {"a": 1, "b": 2})
    k2 = build_cache_key(img, "AUTO", {"b": 2, "a": 1})
    k3 = build_cache_key(img, "projectile", {"a": 1, "b": 2})
    assert k1 == k2
    assert k1 != k3


def test_interpret_endpoint_with_mocked_gemini_and_cache() -> None:
    cache.clear()
    png = _make_png_bytes()
    mock_extraction = GeminiExtractionResponse(
        experiment="projectile",
        supported=True,
        observed_parameters=[
            ObservedParameter(name="angle", value=45, unit="deg", confidence="high"),
        ],
    )

    with patch("app.main.interpret_diagram_with_gemini", return_value=mock_extraction) as mock_fn:
        res1 = client.post(
            "/api/interpret",
            files={"image": ("proj.png", png, "image/png")},
            data={
                "experiment_hint": "projectile",
                "known_values": json.dumps({"initial_speed_mps": 20}),
            },
        )
        res2 = client.post(
            "/api/interpret",
            files={"image": ("proj.png", png, "image/png")},
            data={
                "experiment_hint": "projectile",
                "known_values": json.dumps({"initial_speed_mps": 20}),
            },
        )

    assert res1.status_code == 200
    assert res2.status_code == 200
    assert mock_fn.call_count == 1  # Second identical request served from cache!
    body = res1.json()
    assert body["experiment"] == "projectile"
    assert body["parameters"] == {
        "initial_speed_mps": 20.0,
        "angle_deg": 45.0,
        "height": None,
        "gravity": 9.81,
    }
