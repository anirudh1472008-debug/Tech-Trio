import { experiments, defaultScene, normalizeScene } from '../physics-engine/engine.js';

export const examples = Object.fromEntries(experiments.map(spec => [spec.id, defaultScene(spec.id).parameters]));
export const labels = Object.fromEntries(experiments.map(spec => [spec.id, spec.title]));
export const fieldLabels = Object.fromEntries(experiments.map(spec => [spec.id, Object.fromEntries(Object.entries(spec.parameters).map(([key, field]) => [key, [field.label, field.unit]]))]));

export function validate(scene) {
  const result = normalizeScene(scene);
  return { schema_version: '1.0', experiment: result.experiment, parameters: result.parameters };
}

export function prepareScene(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Provide a scene object.');
  let { experiment, parameters = {} } = raw;
  const supplied = { ...parameters };
  if (experiment === 'spring') experiment = 'spring_mass';
  if (experiment === 'projectile' && 'initialVelocity' in supplied) {
    supplied.initial_speed_mps = supplied.initialVelocity; delete supplied.initialVelocity;
    supplied.angle_deg = supplied.angle; delete supplied.angle;
    supplied.height = supplied.initialHeight; delete supplied.initialHeight;
  }
  if (experiment === 'free_fall' && 'initialVelocity' in supplied) {
    supplied.initial_speed_mps = supplied.initialVelocity; delete supplied.initialVelocity; delete supplied.mass;
  }
  if (experiment === 'inclined_plane' && 'frictionCoefficient' in supplied) {
    if (supplied.initialVelocity !== 0) throw new Error('This inclined plane model starts from rest.');
    supplied.angle_deg = supplied.angle; supplied.friction = supplied.frictionCoefficient;
    delete supplied.angle; delete supplied.frictionCoefficient; delete supplied.initialVelocity;
  }
  if (experiment === 'pendulum' && 'initialAngle' in supplied) {
    if (supplied.damping !== 0) throw new Error('This pendulum model does not include damping.');
    supplied.angle_deg = supplied.initialAngle; delete supplied.initialAngle; delete supplied.damping;
  }
  if (experiment === 'spring_mass' && 'springConstant' in supplied) {
    if (supplied.damping !== 0 || supplied.initialVelocity !== 0) throw new Error('This spring model starts from rest and has no damping.');
    supplied.spring_constant = supplied.springConstant;
    delete supplied.springConstant; delete supplied.initialVelocity; delete supplied.damping;
  }
  if (experiment === 'circular_motion' && 'angularVelocity' in supplied) {
    supplied.speed = supplied.radius * supplied.angularVelocity; delete supplied.angularVelocity;
  }
  const defaults = examples[experiment];
  if (!defaults) throw new Error('Choose one of the 11 available experiments.');
  const origins = {};
  const merged = { ...defaults };
  for (const [key, value] of Object.entries(supplied)) {
    if (!(key in defaults)) throw new Error(`Unsupported parameter: ${key}`);
    if (typeof value === 'number' && Number.isFinite(value)) {
      merged[key] = value;
      origins[key] = 'Read from sketch';
    }
  }
  return { scene: validate({ experiment, parameters: merged }), origins };
}
