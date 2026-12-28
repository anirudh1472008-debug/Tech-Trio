import { experiments, defaultScene, normalizeScene } from '../physics-engine/engine.js';

export const examples = Object.fromEntries(experiments.map(spec => [spec.id, defaultScene(spec.id).parameters]));
export const labels = Object.fromEntries(experiments.map(spec => [spec.id, spec.title]));
export const fieldLabels = Object.fromEntries(
  experiments.map(spec => [
    spec.id,
    Object.fromEntries(Object.entries(spec.parameters).map(([key, field]) => [key, [field.label, field.unit]]))
  ])
);
export const fieldSpecs = Object.fromEntries(
  experiments.map(spec => [spec.id, spec.parameters])
);

export function validate(scene) {
  const result = normalizeScene(scene);
  return { schema_version: '1.0', experiment: result.experiment, parameters: result.parameters };
}

export function prepareScene(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Provide a scene object.');
  let { experiment, parameters = {} } = raw;
  const supplied = { ...parameters };
  const rangeWarnings = [];

  if (experiment === 'spring') experiment = 'spring_mass';

  if (experiment === 'projectile' && ('initialVelocity' in supplied || 'initialHeight' in supplied)) {
    if ('initialVelocity' in supplied) { supplied.initial_speed_mps = supplied.initialVelocity; delete supplied.initialVelocity; }
    if ('angle' in supplied) { supplied.angle_deg = supplied.angle; delete supplied.angle; }
    if ('initialHeight' in supplied) { supplied.height = supplied.initialHeight; delete supplied.initialHeight; }
  }
  if (experiment === 'free_fall' && ('initialVelocity' in supplied || 'mass' in supplied)) {
    if ('initialVelocity' in supplied) { supplied.initial_speed_mps = supplied.initialVelocity; delete supplied.initialVelocity; }
    delete supplied.mass;
  }
  if (experiment === 'inclined_plane' && ('frictionCoefficient' in supplied || 'initialVelocity' in supplied)) {
    if (supplied.initialVelocity != null && supplied.initialVelocity !== 0) {
      rangeWarnings.push(`Inclined plane: initialVelocity = ${supplied.initialVelocity} m/s is not supported (this model starts from rest). Using 0 m/s.`);
    }
    if ('angle' in supplied) { supplied.angle_deg = supplied.angle; delete supplied.angle; }
    if ('frictionCoefficient' in supplied) { supplied.friction = supplied.frictionCoefficient; delete supplied.frictionCoefficient; }
    delete supplied.initialVelocity;
  }
  if (experiment === 'pendulum' && ('initialAngle' in supplied || 'damping' in supplied)) {
    if (supplied.damping != null && supplied.damping !== 0) {
      rangeWarnings.push(`Simple pendulum: damping = ${supplied.damping} is not supported by this model. Using 0.`);
    }
    if ('initialAngle' in supplied) { supplied.angle_deg = supplied.initialAngle; delete supplied.initialAngle; }
    delete supplied.damping;
  }
  if (experiment === 'spring_mass' && ('springConstant' in supplied || 'damping' in supplied || 'initialVelocity' in supplied)) {
    if (supplied.damping != null && supplied.damping !== 0) {
      rangeWarnings.push(`Spring–mass oscillator: damping = ${supplied.damping} is not supported by this model. Using 0.`);
    }
    if (supplied.initialVelocity != null && supplied.initialVelocity !== 0) {
      rangeWarnings.push(`Spring–mass oscillator: initialVelocity = ${supplied.initialVelocity} m/s is not supported (starts from rest). Using 0 m/s.`);
    }
    if ('springConstant' in supplied) { supplied.spring_constant = supplied.springConstant; delete supplied.springConstant; }
    delete supplied.initialVelocity;
    delete supplied.damping;
  }
  if (experiment === 'circular_motion' && 'angularVelocity' in supplied) {
    const r = Number(supplied.radius);
    const w = Number(supplied.angularVelocity);
    if (Number.isFinite(r) && Number.isFinite(w)) {
      supplied.speed = Number((r * w).toFixed(4));
    }
    delete supplied.angularVelocity;
  }

  const defaults = examples[experiment];
  const specs = fieldSpecs[experiment];
  if (!defaults || !specs) {
    throw new Error(`Experiment "${experiment}" is not supported by the simulator yet. Choose one of the 11 available experiments.`);
  }

  const origins = {};
  const merged = { ...defaults };

  for (const [key, value] of Object.entries(supplied)) {
    if (!(key in defaults)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const spec = specs[key];
    const unitSuffix = spec?.unit ? ` ${spec.unit}` : '';
    if (spec && (value < spec.min || value > spec.max)) {
      const clamped = Math.min(spec.max, Math.max(spec.min, value));
      merged[key] = clamped;
      origins[key] = `Clamped to ${clamped}${unitSuffix} (sketch had ${value}${unitSuffix})`;
      rangeWarnings.push(
        `${labels[experiment]}: ${spec.label} (${value}${unitSuffix}) is out of range (allowed: ${spec.min} to ${spec.max}${unitSuffix}). Adjusted to ${clamped}${unitSuffix} so you can review it.`
      );
    } else {
      merged[key] = value;
      origins[key] = 'Read from sketch';
    }
  }

  return {
    scene: validate({ experiment, parameters: merged }),
    origins,
    warnings: rangeWarnings
  };
}
