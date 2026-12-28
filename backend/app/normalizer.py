"""Unit conversion, parameter normalization, merging, and schema validation."""

from __future__ import annotations

import math
from typing import Any

from .schemas import (
    DEFAULT_OBJECTS,
    PARAM_UNIT_FAMILY,
    PARAMETER_SPECS,
    GeminiExtractionResponse,
    Position,
    SceneConnection,
    SceneObject,
    SceneSchema,
)

# Maps lowercase/snake_case/symbol aliases to the team's exact camelCase parameter names.
PARAM_ALIASES: dict[str, dict[str, str]] = {
    "projectile": {
        "initialvelocity": "initialVelocity",
        "initial_velocity": "initialVelocity",
        "initial_speed": "initialVelocity",
        "initial_speed_mps": "initialVelocity",
        "speed": "initialVelocity",
        "velocity": "initialVelocity",
        "v0": "initialVelocity",
        "v": "initialVelocity",
        "u": "initialVelocity",
        "angle": "angle",
        "angle_deg": "angle",
        "launch_angle": "angle",
        "theta": "angle",
        "initialheight": "initialHeight",
        "initial_height": "initialHeight",
        "launch_height": "initialHeight",
        "launch_height_m": "initialHeight",
        "height": "initialHeight",
        "h0": "initialHeight",
        "y0": "initialHeight",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "pulley": {
        "mass1": "mass1",
        "mass_1": "mass1",
        "mass_1_kg": "mass1",
        "m1": "mass1",
        "mass2": "mass2",
        "mass_2": "mass2",
        "mass_2_kg": "mass2",
        "m2": "mass2",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "inclined_plane": {
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "angle": "angle",
        "angle_deg": "angle",
        "incline_angle": "angle",
        "slope_angle": "angle",
        "theta": "angle",
        "frictioncoefficient": "frictionCoefficient",
        "friction_coefficient": "frictionCoefficient",
        "coefficient_of_friction": "frictionCoefficient",
        "friction": "frictionCoefficient",
        "mu": "frictionCoefficient",
        "mu_k": "frictionCoefficient",
        "mu_s": "frictionCoefficient",
        "initialvelocity": "initialVelocity",
        "initial_velocity": "initialVelocity",
        "initial_speed": "initialVelocity",
        "initial_speed_mps": "initialVelocity",
        "v0": "initialVelocity",
        "u": "initialVelocity",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "spring": {
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "springconstant": "springConstant",
        "spring_constant": "springConstant",
        "spring_constant_npm": "springConstant",
        "stiffness": "springConstant",
        "k": "springConstant",
        "displacement": "displacement",
        "initial_displacement": "displacement",
        "initial_displacement_m": "displacement",
        "extension": "displacement",
        "compression": "displacement",
        "x0": "displacement",
        "x": "displacement",
        "initialvelocity": "initialVelocity",
        "initial_velocity": "initialVelocity",
        "v0": "initialVelocity",
        "u": "initialVelocity",
        "damping": "damping",
        "damping_coefficient": "damping",
        "c": "damping",
        "b": "damping",
    },
    "pendulum": {
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "length": "length",
        "length_m": "length",
        "string_length": "length",
        "l": "length",
        "initialangle": "initialAngle",
        "initial_angle": "initialAngle",
        "initial_angle_deg": "initialAngle",
        "angle": "initialAngle",
        "theta": "initialAngle",
        "theta0": "initialAngle",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
        "damping": "damping",
        "damping_coefficient": "damping",
    },
    "collision": {
        "mass1": "mass1",
        "mass_1": "mass1",
        "mass_1_kg": "mass1",
        "m1": "mass1",
        "mass2": "mass2",
        "mass_2": "mass2",
        "mass_2_kg": "mass2",
        "m2": "mass2",
        "velocity1": "velocity1",
        "velocity_1": "velocity1",
        "initial_velocity_1": "velocity1",
        "initial_velocity_1_mps": "velocity1",
        "v1": "velocity1",
        "u1": "velocity1",
        "velocity2": "velocity2",
        "velocity_2": "velocity2",
        "initial_velocity_2": "velocity2",
        "initial_velocity_2_mps": "velocity2",
        "v2": "velocity2",
        "u2": "velocity2",
        "restitution": "restitution",
        "coefficient_of_restitution": "restitution",
        "e": "restitution",
    },
    "free_fall": {
        "height": "height",
        "height_m": "height",
        "initial_height": "height",
        "h": "height",
        "h0": "height",
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "initialvelocity": "initialVelocity",
        "initial_velocity": "initialVelocity",
        "v0": "initialVelocity",
        "u": "initialVelocity",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "circular_motion": {
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "radius": "radius",
        "radius_m": "radius",
        "r": "radius",
        "angularvelocity": "angularVelocity",
        "angular_velocity": "angularVelocity",
        "omega": "angularVelocity",
        "w": "angularVelocity",
    },
    "horizontal_motion": {
        "mass": "mass",
        "mass_kg": "mass",
        "m": "mass",
        "appliedforce": "appliedForce",
        "applied_force": "appliedForce",
        "force": "appliedForce",
        "f": "appliedForce",
        "frictioncoefficient": "frictionCoefficient",
        "friction_coefficient": "frictionCoefficient",
        "friction": "frictionCoefficient",
        "mu": "frictionCoefficient",
        "mu_k": "frictionCoefficient",
        "initialvelocity": "initialVelocity",
        "initial_velocity": "initialVelocity",
        "v0": "initialVelocity",
        "u": "initialVelocity",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "lever": {
        "effortforce": "effortForce",
        "effort_force": "effortForce",
        "f_effort": "effortForce",
        "effort": "effortForce",
        "effortarm": "effortArm",
        "effort_arm": "effortArm",
        "d_effort": "effortArm",
        "loadforce": "loadForce",
        "load_force": "loadForce",
        "f_load": "loadForce",
        "load": "loadForce",
        "loadarm": "loadArm",
        "load_arm": "loadArm",
        "d_load": "loadArm",
    },
    "connected_blocks": {
        "mass1": "mass1",
        "mass_1": "mass1",
        "m1": "mass1",
        "mass2": "mass2",
        "mass_2": "mass2",
        "m2": "mass2",
        "appliedforce": "appliedForce",
        "applied_force": "appliedForce",
        "force": "appliedForce",
        "f": "appliedForce",
        "frictioncoefficient": "frictionCoefficient",
        "friction_coefficient": "frictionCoefficient",
        "friction": "frictionCoefficient",
        "mu": "frictionCoefficient",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
    "pulley_incline": {
        "inclinedmass": "inclinedMass",
        "inclined_mass": "inclinedMass",
        "mass_incline": "inclinedMass",
        "mass1": "inclinedMass",
        "m1": "inclinedMass",
        "hangingmass": "hangingMass",
        "hanging_mass": "hangingMass",
        "mass_hanging": "hangingMass",
        "mass2": "hangingMass",
        "m2": "hangingMass",
        "angle": "angle",
        "angle_deg": "angle",
        "incline_angle": "angle",
        "theta": "angle",
        "frictioncoefficient": "frictionCoefficient",
        "friction_coefficient": "frictionCoefficient",
        "friction": "frictionCoefficient",
        "mu": "frictionCoefficient",
        "gravity": "gravity",
        "gravity_mps2": "gravity",
        "g": "gravity",
    },
}


def _clean_key(key: str) -> str:
    return key.strip().lower().replace(" ", "_").replace("-", "_")


def _convert_unit(canonical_name: str, value: float, unit: str | None) -> tuple[float, str | None]:
    """Convert common student-sketch units into SI units expected by the physics engine."""
    if not unit:
        return value, None
    u = unit.strip().lower().replace(" ", "")
    family = PARAM_UNIT_FAMILY.get(canonical_name)

    if family == "speed":
        if u in ("m/s", "ms-1", "ms^-1", "mps"):
            return value, None
        if u in ("km/h", "kmph", "kph", "kmh-1"):
            return value / 3.6, f"Converted {value} {unit} to {value / 3.6:.3g} m/s."
        if u in ("cm/s", "cms-1"):
            return value / 100.0, f"Converted {value} {unit} to {value / 100.0:.3g} m/s."
        if u in ("mph", "mi/h"):
            return value * 0.44704, f"Converted {value} {unit} to {value * 0.44704:.3g} m/s."

    elif family == "angle":
        if u in ("deg", "degree", "degrees", "°"):
            return value, None
        if u in ("rad", "radian", "radians"):
            deg = math.degrees(value)
            return deg, f"Converted {value} {unit} to {deg:.3g} deg."

    elif family == "mass":
        if u in ("kg", "kilogram", "kilograms"):
            return value, None
        if u in ("g", "gram", "grams", "gm"):
            return value / 1000.0, f"Converted {value} {unit} to {value / 1000.0:.3g} kg."
        if u in ("lb", "lbs", "pound", "pounds"):
            return value * 0.45359237, f"Converted {value} {unit} to {value * 0.45359237:.3g} kg."

    elif family == "length":
        if u in ("m", "meter", "meters", "metre", "metres"):
            return value, None
        if u in ("cm", "centimeter", "centimeters", "centimetre", "centimetres"):
            return value / 100.0, f"Converted {value} {unit} to {value / 100.0:.3g} m."
        if u in ("mm", "millimeter", "millimeters"):
            return value / 1000.0, f"Converted {value} {unit} to {value / 1000.0:.3g} m."
        if u in ("ft", "foot", "feet"):
            return value * 0.3048, f"Converted {value} {unit} to {value * 0.3048:.3g} m."

    elif family == "spring_constant":
        if u in ("n/m", "nm-1", "n/meter"):
            return value, None
        if u in ("n/cm", "ncm-1"):
            return value * 100.0, f"Converted {value} {unit} to {value * 100.0:.3g} N/m."
        if u in ("kn/m", "knm-1"):
            return value * 1000.0, f"Converted {value} {unit} to {value * 1000.0:.3g} N/m."

    elif family == "force":
        if u in ("n", "newton", "newtons"):
            return value, None
        if u in ("kn", "kilonewton", "kilonewtons"):
            return value * 1000.0, f"Converted {value} {unit} to {value * 1000.0:.3g} N."

    elif family == "angular_velocity":
        if u in ("rad/s", "rads-1", "rad/sec"):
            return value, None
        if u in ("rpm", "rev/min"):
            rad_s = value * (2.0 * math.pi / 60.0)
            return rad_s, f"Converted {value} {unit} to {rad_s:.3g} rad/s."
        if u in ("deg/s", "degree/s", "degrees/s"):
            rad_s = math.radians(value)
            return rad_s, f"Converted {value} {unit} to {rad_s:.3g} rad/s."

    return value, None


def _round_clean(value: float | None) -> float | None:
    if value is None or math.isnan(value) or math.isinf(value):
        return None
    return round(value, 4)


def _dedupe(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        text = item.strip()
        if text and text not in seen:
            seen.add(text)
            out.append(text)
    return out


def normalize_scene(
    experiment: str,
    extraction: GeminiExtractionResponse,
    known_values: dict[str, Any],
) -> SceneSchema:
    """Normalize units, apply user known_values, validate bounds, and build SceneSchema."""
    specs = PARAMETER_SPECS[experiment]
    aliases = PARAM_ALIASES[experiment]

    parameters: dict[str, float | None] = {name: None for name in specs}
    uncertainties: list[str] = list(extraction.uncertainties)
    warnings: list[str] = list(extraction.warnings)
    source_notes: list[str] = list(extraction.source_notes)

    # 1. Apply values observed from the image by Gemini.
    for obs in extraction.observed_parameters:
        canonical = aliases.get(_clean_key(obs.name))
        if canonical is None or canonical not in specs:
            continue

        min_v, max_v, _ = specs[canonical]
        if obs.value is None:
            uncertainties.append(
                f"Could not clearly read {canonical}"
                + (f" ({obs.raw_text})." if obs.raw_text else ".")
            )
            continue

        if not math.isfinite(obs.value):
            uncertainties.append(f"Non-finite value ignored for {canonical}.")
            continue

        converted, conv_note = _convert_unit(canonical, float(obs.value), obs.unit)
        if conv_note:
            source_notes.append(conv_note)

        if converted < min_v or converted > max_v:
            warnings.append(
                f"Observed value {converted:.3g} for {canonical} is outside allowed range "
                f"[{min_v}, {max_v}] and was left unset."
            )
            uncertainties.append(f"{canonical} needs user confirmation.")
            continue

        parameters[canonical] = _round_clean(converted)
        note_detail = f" (confidence: {obs.confidence})" if obs.confidence != "high" else ""
        source_notes.append(f"{canonical} was read from the image{note_detail}.")
        if obs.confidence == "low":
            uncertainties.append(
                f"{canonical} ({parameters[canonical]}) was read with low confidence; please verify."
            )

    # 2. Apply user-supplied known_values (always take precedence over model guesses).
    for raw_key, raw_val in known_values.items():
        canonical = aliases.get(_clean_key(raw_key))
        if canonical is None or canonical not in specs:
            warnings.append(f"Ignored unrecognized known value '{raw_key}'.")
            continue

        min_v, max_v, _ = specs[canonical]
        try:
            num_val = float(raw_val)
        except (TypeError, ValueError):
            warnings.append(f"Ignored non-numeric known value for '{raw_key}'.")
            continue

        if not math.isfinite(num_val):
            warnings.append(f"Ignored invalid numeric known value for '{raw_key}'.")
            continue

        if num_val < min_v or num_val > max_v:
            warnings.append(
                f"User value {num_val} for {canonical} is outside allowed range [{min_v}, {max_v}] and was ignored."
            )
            continue

        parameters[canonical] = _round_clean(num_val)
        source_notes.append(f"{canonical} was supplied by the user.")

    # 3. Fill safe physical defaults ONLY where defined; never invent missing measurements.
    for param_name, (_, _, default_val) in specs.items():
        if parameters[param_name] is None:
            if default_val is not None:
                parameters[param_name] = default_val
                source_notes.append(f"{param_name} defaulted to {default_val}.")
            else:
                uncertainties.append(
                    f"{param_name} was not readable from the diagram and should be entered by the user."
                )

    # 4. Build validated objects and connections.
    objects: list[SceneObject] = []
    for item in extraction.objects:
        pos = None
        if item.x_m is not None or item.y_m is not None:
            pos = Position(x_m=_round_clean(item.x_m), y_m=_round_clean(item.y_m))
        objects.append(
            SceneObject(
                id=item.id[:64] or f"obj_{len(objects) + 1}",
                type=item.type[:64] or "object",
                label=item.label[:120] if item.label else None,
                position=pos,
            )
        )

    if not objects:
        objects = [SceneObject(**obj) for obj in DEFAULT_OBJECTS[experiment]]

    valid_ids = {obj.id for obj in objects}
    connections: list[SceneConnection] = []
    for conn in extraction.connections:
        if conn.from_id in valid_ids and conn.to_id in valid_ids:
            connections.append(
                SceneConnection(
                    id=conn.id[:64] or f"conn_{len(connections) + 1}",
                    type=conn.type[:64] or "link",
                    from_id=conn.from_id,
                    to_id=conn.to_id,
                    label=conn.label[:120] if conn.label else None,
                )
            )

    return SceneSchema(
        experiment=experiment,  # type: ignore[arg-type]
        parameters=parameters,
        schema_version="1.0",
        objects=objects,
        connections=connections,
        uncertainties=_dedupe(uncertainties),
        warnings=_dedupe(warnings),
        source_notes=_dedupe(source_notes),
    )
