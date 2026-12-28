"""Scene schema shared with the 11-model physics engine."""
from __future__ import annotations
import json
from pathlib import Path
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field

CONTRACT_PATH = Path(__file__).resolve().parents[2] / "physics-engine" / "contracts" / "experiments.json"
CONTRACTS = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
SUPPORTED_EXPERIMENTS: tuple[str, ...] = tuple(item["id"] for item in CONTRACTS)
ExperimentType = Literal[
    "pulley", "projectile", "free_fall", "inclined_plane", "pendulum", "spring_mass",
    "collision", "circular_motion", "waves", "refraction", "dc_circuit",
]
GeminiExperimentType = Literal[
    "pulley", "projectile", "free_fall", "inclined_plane", "pendulum", "spring_mass",
    "collision", "circular_motion", "waves", "refraction", "dc_circuit", "unsupported",
]

class Position(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x_m: float | None = None
    y_m: float | None = None


class SceneObject(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    type: str = Field(..., min_length=1, max_length=64)
    label: str | None = Field(default=None, max_length=120)
    position: Position | None = None
    properties: dict[str, Any] = Field(default_factory=dict)


class SceneConnection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=64)
    type: str = Field(..., min_length=1, max_length=64)
    from_id: str = Field(..., min_length=1, max_length=64)
    to_id: str = Field(..., min_length=1, max_length=64)
    label: str | None = Field(default=None, max_length=120)


class SceneSchema(BaseModel):
    """Matches the team's frontend/physics-engine contract: {experiment, parameters} + metadata."""

    model_config = ConfigDict(extra="forbid")

    experiment: ExperimentType
    parameters: dict[str, float | None]
    schema_version: Literal["1.0"] = "1.0"
    objects: list[SceneObject] = Field(default_factory=list)
    connections: list[SceneConnection] = Field(default_factory=list)
    uncertainties: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    source_notes: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Flat schema sent to Gemini structured output mode.
# Keeps nesting shallow and avoids unsupported JSON Schema keywords.
# ---------------------------------------------------------------------------


class ObservedParameter(BaseModel):
    name: str = Field(
        description=(
            "Parameter name visible in the diagram, using the team's camelCase names when possible "
            "(e.g. initialVelocity, angle, initialHeight, gravity, mass, mass1, mass2, "
            "initial_speed_mps, angle_deg, height, mass1, mass2, gravity, travel, "
            "friction, length, spring_constant, displacement, amplitude1, frequency, "
            "wavelength, n1, n2, voltage, resistance1, resistance2, parallel)."
        )
    )
    value: float | None = Field(
        default=None,
        description="Numeric value read directly from the diagram, or null if unreadable.",
    )
    unit: str | None = Field(
        default=None,
        description="Unit string exactly as written in the diagram (e.g. 'm/s', 'km/h', 'deg', 'rad', 'cm', 'g', 'kg', 'N', 'N/m', 'rad/s').",
    )
    raw_text: str | None = Field(
        default=None,
        description="Exact label or text read from the drawing.",
    )
    confidence: Literal["high", "medium", "low"] = "medium"


class GeminiObjectItem(BaseModel):
    id: str
    type: str
    label: str | None = None
    x_m: float | None = None
    y_m: float | None = None


class GeminiConnectionItem(BaseModel):
    id: str
    type: str
    from_id: str
    to_id: str
    label: str | None = None


class GeminiExtractionResponse(BaseModel):
    """Structured output returned directly by Gemini (never trusted without validation)."""

    experiment: GeminiExperimentType
    supported: bool = Field(
        description="False if the drawing is not one of the 11 supported physics experiments."
    )
    unsupported_reason: str | None = Field(
        default=None,
        description="If supported is false, brief explanation of what the drawing appears to be.",
    )
    observed_parameters: list[ObservedParameter] = Field(default_factory=list)
    objects: list[GeminiObjectItem] = Field(default_factory=list)
    connections: list[GeminiConnectionItem] = Field(default_factory=list)
    uncertainties: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    source_notes: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Per-experiment canonical camelCase parameter specs (SI units internally)
# Format: experiment -> param_name -> (min_value, max_value, default_value_or_None)
# ---------------------------------------------------------------------------

# Range and safe-default policy. Unreadable measured values remain null for student review.
PARAMETER_SPECS: dict[str, dict[str, tuple[float, float, float | None]]] = {
    item["id"]: {
        key: (float(field["min"]), float(field["max"]), 9.81 if key == "gravity" else None)
        for key, field in item["parameters"].items()
    }
    for item in CONTRACTS
}
PARAM_UNIT_FAMILY: dict[str, str] = {
    "initial_speed_mps": "speed", "speed": "speed", "velocity1": "speed", "velocity2": "speed",
    "angle_deg": "angle", "phase_deg": "angle", "mass": "mass", "mass1": "mass", "mass2": "mass",
    "height": "length", "length": "length", "travel": "length", "gap": "length",
    "radius": "length", "displacement": "length", "amplitude1": "length", "amplitude2": "length",
    "wavelength": "length", "spring_constant": "spring_constant",
    "frequency": "frequency", "voltage": "voltage", "resistance1": "resistance", "resistance2": "resistance",
}
DEFAULT_OBJECTS: dict[str, list[dict[str, Any]]] = {
    "pulley": [{"id":"pulley_1","type":"pulley","label":"pulley"},{"id":"mass_1","type":"mass","label":"mass 1"},{"id":"mass_2","type":"mass","label":"mass 2"}],
    "projectile": [{"id":"projectile_1","type":"projectile","label":"projectile"}],
    "free_fall": [{"id":"body_1","type":"body","label":"falling body"}],
    "inclined_plane": [{"id":"ramp_1","type":"ramp","label":"inclined plane"},{"id":"block_1","type":"block","label":"block"}],
    "pendulum": [{"id":"pivot_1","type":"pivot","label":"pivot"},{"id":"bob_1","type":"bob","label":"bob"}],
    "spring_mass": [{"id":"anchor_1","type":"anchor","label":"anchor"},{"id":"mass_1","type":"mass","label":"spring mass"}],
    "collision": [{"id":"body_1","type":"body","label":"body 1"},{"id":"body_2","type":"body","label":"body 2"}],
    "circular_motion": [{"id":"center_1","type":"center","label":"center"},{"id":"mass_1","type":"mass","label":"orbiting mass"}],
    "waves": [{"id":"wave_1","type":"wave","label":"wave 1"},{"id":"wave_2","type":"wave","label":"wave 2"}],
    "refraction": [{"id":"surface_1","type":"interface","label":"boundary"},{"id":"ray_1","type":"ray","label":"incident ray"}],
    "dc_circuit": [{"id":"source_1","type":"battery","label":"source"},{"id":"resistor_1","type":"resistor","label":"resistor 1"},{"id":"resistor_2","type":"resistor","label":"resistor 2"}],
}
