import test from 'node:test';
import assert from 'node:assert/strict';
import { examples, prepareScene, validate } from '../scene.js';
import { toEngineScene } from '../src/engineBridge.js';
import { createSimulation, experiments } from '../../physics-engine/engine.js';
import { readFileSync } from 'node:fs';

test('every dropdown experiment runs in the engine', () => {
  assert.equal(Object.keys(examples).length, 11);
  for (const spec of experiments) {
    const scene = toEngineScene({ experiment: spec.id, parameters: examples[spec.id] });
    assert.ok(createSimulation(scene).duration >= 0, spec.id);
  }
});
test('partial Gemini values keep editable defaults', () => {
  const { scene, origins } = prepareScene({ experiment:'projectile', parameters:{ initial_speed_mps:18, angle_deg:null } });
  assert.equal(scene.parameters.initial_speed_mps,18);
  assert.equal(scene.parameters.angle_deg,45);
  assert.equal(origins.initial_speed_mps,'Read from sketch');
  assert.equal(origins.angle_deg,undefined);
});
test('old projectile JSON remains loadable', () => {
  const { scene } = prepareScene({ experiment:'projectile', parameters:{initialVelocity:20,angle:45,initialHeight:0,gravity:9.81} });
  assert.equal(scene.parameters.initial_speed_mps,20);
  assert.equal(scene.parameters.angle_deg,45);
});
test('unsupported model is rejected', () => {
  assert.throws(() => prepareScene({experiment:'lever',parameters:{}}),/11 available/);
  assert.throws(() => validate({experiment:'lever',parameters:{}}));
});

test('every backend sample runs unchanged in the engine', () => {
  for (const spec of experiments) {
    const path = new URL(`../../backend/samples/${spec.id}.json`, import.meta.url);
    const sample = JSON.parse(readFileSync(path, 'utf8'));
    assert.ok(createSimulation(sample).duration >= 0, spec.id);
  }
});
