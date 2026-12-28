"""Unit conversion, parameter normalization, merging, and contract-driven validation."""

from __future__ import annotations

import math
from typing import Any

from .schemas import (
    CONTRACTS,
    DEFAULT_OBJECTS,
    PARAM_UNIT_FAMILY,
    PARAMETER_SPECS,
    GeminiExtractionResponse,
    Position,
    SceneConnection,
    SceneObject,
    SceneSchema,
)

# Index contract metadata for exact human-readable titles, labels, and units.
_CONTRACT_BY_ID: dict[str, dict[str, Any]] = {item["id"]: item for item in CONTRACTS}

# Maps lowercase/snake_case/camelCase/symbol aliases to the canonical physics-engine names.
PARAM_ALIASES: dict[str, dict[str, str]] = {
    "pulley": {
        "mass1": "mass1", "mass_1": "mass1", "m1": "mass1", "left_mass": "mass1",
        "mass2": "mass2", "mass_2": "mass2", "m2": "mass2", "right_mass": "mass2",
        "gravity": "gravity", "g": "gravity", "gravity_mps2": "gravity",
        "travel": "travel", "available_travel": "travel", "distance": "travel", "height": "travel",
    },
    "projectile": {
        "initial_speed_mps": "initial_speed_mps", "initialspeed": "initial_speed_mps",
        "initialvelocity": "initial_speed_mps", "initial_velocity": "initial_speed_mps",
        "speed": "initial_speed_mps", "velocity": "initial_speed_mps", "v0": "initial_speed_mps", "u": "initial_speed_mps",
        "angle_deg": "angle_deg", "angle": "angle_deg", "launch_angle": "angle_deg", "theta": "angle_deg",
        "height": "height", "initialheight": "height", "initial_height": "height", "launch_height": "height", "h0": "height", "y0": "height",
        "gravity": "gravity", "g": "gravity", "gravity_mps2": "gravity",
    },
    "free_fall": {
        "height": "height", "drop_height": "height", "initialheight": "height", "h": "height", "h0": "height",
        "initial_speed_mps": "initial_speed_mps", "initialvelocity": "initial_speed_mps",
        "initial_velocity": "initial_speed_mps", "speed": "initial_speed_mps", "v0": "initial_speed_mps", "u": "initial_speed_mps",
        "gravity": "gravity", "g": "gravity", "gravity_mps2": "gravity",
    },
    "inclined_plane": {
        "mass": "mass", "m": "mass", "mass_kg": "mass",
        "angle_deg": "angle_deg", "angle": "angle_deg", "slope_angle": "angle_deg", "incline_angle": "angle_deg", "theta": "angle_deg",
        "friction": "friction", "frictioncoefficient": "friction", "friction_coefficient": "friction",
        "mu": "friction", "mu_k": "friction", "mu_s": "friction",
        "length": "length", "ramp_length": "length", "plane_length": "length", "l": "length",
        "gravity": "gravity", "g": "gravity", "gravity_mps2": "gravity",
    },
    "pendulum": {
        "length": "length", "string_length": "length", "l": "length",
        "angle_deg": "angle_deg", "initialangle": "angle_deg", "initial_angle": "angle_deg",
        "angle": "angle_deg", "theta": "angle_deg", "theta0": "angle_deg",
        "mass": "mass", "m": "mass", "mass_kg": "mass",
        "gravity": "gravity", "g": "gravity", "gravity_mps2": "gravity",
    },
    "spring_mass": {
        "mass": "mass", "m": "mass", "mass_kg": "mass",
        "spring_constant": "spring_constant", "springconstant": "spring_constant",
        "stiffness": "spring_constant", "k": "spring_constant",
        "displacement": "displacement", "initial_displacement": "displacement",
        "extension": "displacement", "compression": "displacement", "x0": "displacement", "x": "displacement",
    },
    "collision": {
        "mass1": "mass1", "mass_1": "mass1", "m1": "mass1",
        "mass2": "mass2", "mass_2": "mass2", "m2": "mass2",
        "velocity1": "velocity1", "velocity_1": "velocity1", "v1": "velocity1", "u1": "velocity1",
        "velocity2": "velocity2", "velocity_2": "velocity2", "v2": "velocity2", "u2": "velocity2",
        "restitution": "restitution", "e": "restitution", "coefficient_of_restitution": "restitution",
        "gap": "gap", "initial_gap": "gap", "distance": "gap", "d": "gap",
    },
    "circular_motion": {
        "radius": "radius", "r": "radius", "radius_m": "radius",
        "speed": "speed", "velocity": "speed", "v": "speed", "tangential_speed": "speed",
        "mass": "mass", "m": "mass", "mass_kg": "mass",
    },
    "waves": {
        "amplitude1": "amplitude1", "amplitude_1": "amplitude1", "a1": "amplitude1",
        "amplitude2": "amplitude2", "amplitude_2": "amplitude2", "a2": "amplitude2",
        "frequency": "frequency", "f": "frequency", "freq": "frequency",
        "wavelength": "wavelength", "lambda": "wavelength",
        "phase_deg": "phase_deg", "phase": "phase_deg", "phase_difference": "phase_deg", "phi": "phase_deg",
    },
    "refraction": {
        "n1": "n1", "incident_index": "n1", "refractive_index_1": "n1",
        "n2": "n2", "transmitted_index": "n2", "refractive_index_2": "n2",
        "angle_deg": "angle_deg", "angle": "angle_deg", "incident_angle": "angle_deg", "theta1": "angle_deg", "theta": "angle_deg",
    },
    "dc_circuit": {
        "voltage": "voltage", "v": "voltage", "emf": "voltage", "supply_voltage": "voltage",
        "resistance1": "resistance1", "resistance_1": "resistance1", "r1": "resistance1",
        "resistance2": "resistance2", "resistance_2": "resistance2", "r2": "resistance2",
        "parallel": "parallel", "is_parallel": "parallel",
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
            return deg, f"Converted {value} {unit} to {deg:.3g}°."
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
    elif family == "frequency":
        if u in ("khz",):
            return value * 1000.0, f"Converted {value} {unit} to {value * 1000.0:.3g} Hz."
    elif family == "resistance":
        if u in ("kohm", "kω", "kiloohm"):
            return value * 1000.0, f"Converted {value} {unit} to {value * 1000.0:.3g} Ω."
    elif family == "voltage":
        if u in ("mv", "millivolt"):
            return value / 1000.0, f"Converted {value} {unit} to {value / 1000.0:.3g} V."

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


def _range_warning(experiment: str, canonical: str, value: float, min_v: float, max_v: float) -> str:
    contract = _CONTRACT_BY_ID.get(experiment, {})
    title = contract.get("title", experiment)
    field = contract.get("parameters", {}).get(canonical, {})
    label = field.get("label", canonical)
    unit = field.get("unit", "")
    unit_suffix = f" {unit}" if unit else ""
    return (
        f"{title}: {label} ({value:.3g}{unit_suffix}) is out of range "
        f"(allowed: {min_v:g} to {max_v:g}{unit_suffix})."
    )


def normalize_scene(
    experiment: str,
    extraction: GeminiExtractionResponse,
    known_values: dict[str, Any],
) -> SceneSchema:
    """Normalize units, apply user known_values, validate contract bounds, and build SceneSchema."""
    specs = PARAMETER_SPECS[experiment]
    aliases = PARAM_ALIASES.get(experiment, {})

    parameters: dict[str, float | None] = {name: None for name in specs}
    uncertainties: list[str] = list(extraction.uncertainties)
    warnings: list[str] = list(extraction.warnings)
    source_notes: list[str] = list(extraction.source_notes)

    # 1. Apply values observed from the image by Gemini.
    for obs in extraction.observed_parameters:
        canonical = aliases.get(_clean_key(obs.name)) or (
            obs.name if obs.name in specs else None
        )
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
            msg = _range_warning(experiment, canonical, converted, min_v, max_v)
            warnings.append(msg)
            uncertainties.append(f"Please enter a value between {min_v:g} and {max_v:g} for {canonical}.")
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
        canonical = aliases.get(_clean_key(raw_key)) or (
            raw_key if raw_key in specs else None
        )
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
            warnings.append(_range_warning(experiment, canonical, num_val, min_v, max_v))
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
        objects = [SceneObject(**obj) for obj in DEFAULT_OBJECTS.get(experiment, [])]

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
