"""Shared scene schema (v1.0) and Gemini structured extraction schemas."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


SUPPORTED_EXPERIMENTS: tuple[str, ...] = (
    "projectile",
    "pulley",
    "inclined_plane",
    "spring",
    "pendulum",
    "collision",
    "free_fall",
    "circular_motion",
    "horizontal_motion",
    "lever",
    "connected_blocks",
    "pulley_incline",
)

ExperimentType = Literal[
    "projectile",
    "pulley",
    "inclined_plane",
    "spring",
    "pendulum",
    "collision",
    "free_fall",
    "circular_motion",
    "horizontal_motion",
    "lever",
    "connected_blocks",
    "pulley_incline",
]

GeminiExperimentType = Literal[
    "projectile",
    "pulley",
    "inclined_plane",
    "spring",
    "pendulum",
    "collision",
    "free_fall",
    "circular_motion",
    "horizontal_motion",
    "lever",
    "connected_blocks",
    "pulley_incline",
    "unsupported",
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
            "frictionCoefficient, springConstant, displacement, damping, length, initialAngle, "
            "velocity1, velocity2, restitution, height, radius, angularVelocity, appliedForce, "
            "effortForce, effortArm, loadForce, loadArm, inclinedMass, hangingMass)."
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
        description="False if the drawing is not one of the 12 supported physics experiments."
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

PARAMETER_SPECS: dict[str, dict[str, tuple[float, float, float | None]]] = {
    "projectile": {
        "initialVelocity": (0.0, 500.0, None),
        "angle": (-90.0, 90.0, None),
        "initialHeight": (0.0, 1000.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
    "pulley": {
        "mass1": (0.01, 10000.0, None),
        "mass2": (0.01, 10000.0, None),
        "gravity": (0.1, 100.0, 9.81),
    },
    "inclined_plane": {
        "mass": (0.01, 10000.0, None),
        "angle": (0.0, 89.9, None),
        "frictionCoefficient": (0.0, 2.0, 0.0),
        "initialVelocity": (-200.0, 200.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
    "spring": {
        "mass": (0.01, 10000.0, None),
        "springConstant": (0.1, 100000.0, None),
        "displacement": (-100.0, 100.0, None),
        "initialVelocity": (-200.0, 200.0, 0.0),
        "damping": (0.0, 1000.0, 0.0),
    },
    "pendulum": {
        "mass": (0.01, 1000.0, 1.0),
        "length": (0.05, 100.0, None),
        "initialAngle": (-175.0, 175.0, None),
        "gravity": (0.1, 100.0, 9.81),
        "damping": (0.0, 100.0, 0.0),
    },
    "collision": {
        "mass1": (0.01, 10000.0, None),
        "mass2": (0.01, 10000.0, None),
        "velocity1": (-500.0, 500.0, None),
        "velocity2": (-500.0, 500.0, None),
        "restitution": (0.0, 1.0, 1.0),
    },
    "free_fall": {
        "height": (0.0, 10000.0, None),
        "mass": (0.01, 10000.0, 1.0),
        "initialVelocity": (-500.0, 500.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
    "circular_motion": {
        "mass": (0.01, 10000.0, None),
        "radius": (0.01, 1000.0, None),
        "angularVelocity": (-1000.0, 1000.0, None),
    },
    "horizontal_motion": {
        "mass": (0.01, 10000.0, None),
        "appliedForce": (-100000.0, 100000.0, None),
        "frictionCoefficient": (0.0, 2.0, 0.0),
        "initialVelocity": (-500.0, 500.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
    "lever": {
        "effortForce": (0.0, 100000.0, None),
        "effortArm": (0.01, 100.0, None),
        "loadForce": (0.0, 100000.0, None),
        "loadArm": (0.01, 100.0, None),
    },
    "connected_blocks": {
        "mass1": (0.01, 10000.0, None),
        "mass2": (0.01, 10000.0, None),
        "appliedForce": (-100000.0, 100000.0, None),
        "frictionCoefficient": (0.0, 2.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
    "pulley_incline": {
        "inclinedMass": (0.01, 10000.0, None),
        "hangingMass": (0.01, 10000.0, None),
        "angle": (0.0, 89.9, None),
        "frictionCoefficient": (0.0, 2.0, 0.0),
        "gravity": (0.1, 100.0, 9.81),
    },
}

# Maps each canonical camelCase parameter name to its SI unit family for automatic conversion.
PARAM_UNIT_FAMILY: dict[str, str] = {
    "initialVelocity": "speed",
    "velocity1": "speed",
    "velocity2": "speed",
    "angle": "angle",
    "initialAngle": "angle",
    "initialHeight": "length",
    "displacement": "length",
    "length": "length",
    "height": "length",
    "radius": "length",
    "effortArm": "length",
    "loadArm": "length",
    "mass": "mass",
    "mass1": "mass",
    "mass2": "mass",
    "inclinedMass": "mass",
    "hangingMass": "mass",
    "springConstant": "spring_constant",
    "appliedForce": "force",
    "effortForce": "force",
    "loadForce": "force",
    "angularVelocity": "angular_velocity",
    "gravity": "accel",
}

DEFAULT_OBJECTS: dict[str, list[dict[str, Any]]] = {
    "projectile": [
        {"id": "projectile_1", "type": "projectile", "label": "ball", "position": {"x_m": 0.0, "y_m": 0.0}}
    ],
    "pulley": [
        {"id": "pulley_1", "type": "pulley", "label": "pulley", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "mass_1", "type": "block", "label": "mass 1", "position": None},
        {"id": "mass_2", "type": "block", "label": "mass 2", "position": None},
    ],
    "inclined_plane": [
        {"id": "ramp_1", "type": "inclined_plane", "label": "ramp", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "block_1", "type": "block", "label": "block", "position": None},
    ],
    "spring": [
        {"id": "anchor_1", "type": "anchor", "label": "wall", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "mass_1", "type": "block", "label": "mass", "position": None},
    ],
    "pendulum": [
        {"id": "pivot_1", "type": "pivot", "label": "pivot", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "bob_1", "type": "bob", "label": "bob", "position": None},
    ],
    "collision": [
        {"id": "body_1", "type": "body", "label": "object 1", "position": None},
        {"id": "body_2", "type": "body", "label": "object 2", "position": None},
    ],
    "free_fall": [
        {"id": "object_1", "type": "body", "label": "falling object", "position": None}
    ],
    "circular_motion": [
        {"id": "center_1", "type": "pivot", "label": "center", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "mass_1", "type": "body", "label": "revolving mass", "position": None},
    ],
    "horizontal_motion": [
        {"id": "surface_1", "type": "surface", "label": "ground", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "block_1", "type": "block", "label": "block", "position": None},
    ],
    "lever": [
        {"id": "fulcrum_1", "type": "fulcrum", "label": "fulcrum", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "beam_1", "type": "beam", "label": "lever arm", "position": None},
    ],
    "connected_blocks": [
        {"id": "block_1", "type": "block", "label": "block 1", "position": None},
        {"id": "block_2", "type": "block", "label": "block 2", "position": None},
    ],
    "pulley_incline": [
        {"id": "ramp_1", "type": "inclined_plane", "label": "ramp", "position": {"x_m": 0.0, "y_m": 0.0}},
        {"id": "pulley_1", "type": "pulley", "label": "pulley", "position": None},
        {"id": "block_1", "type": "block", "label": "inclined mass", "position": None},
        {"id": "block_2", "type": "block", "label": "hanging mass", "position": None},
    ],
}
