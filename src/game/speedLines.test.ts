import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSpeedLinesIntensity,
  createSpeedLinesOverlay,
  SPEED_LINES_MAX_KMH,
  SPEED_LINES_THRESHOLD_KMH,
} from './speedLines';

test('speed-lines intensity stays 0 at or below 150 km/h and outside active gameplay', () => {
  assert.equal(SPEED_LINES_THRESHOLD_KMH, 150);
  assert.equal(computeSpeedLinesIntensity(0, 'playing'), 0);
  assert.equal(computeSpeedLinesIntensity(130, 'playing'), 0);
  assert.equal(computeSpeedLinesIntensity(150, 'playing'), 0);
  assert.equal(computeSpeedLinesIntensity(220, 'title'), 0);
  assert.equal(computeSpeedLinesIntensity(220, 'gameover'), 0);
});

test('speed-lines intensity ramps smoothly beyond 150 km/h and saturates at max speed', () => {
  const low = computeSpeedLinesIntensity(160, 'playing');
  const mid = computeSpeedLinesIntensity(200, 'playing');
  const high = computeSpeedLinesIntensity(240, 'playing');
  const max = computeSpeedLinesIntensity(SPEED_LINES_MAX_KMH, 'playing');
  const over = computeSpeedLinesIntensity(320, 'playing');

  assert.ok(low > 0.05 && low < 0.3, `Expected gentle intensity at 160 km/h, got ${low}`);
  assert.ok(mid > low && mid < high, `Expected monotonic rise: ${low} < ${mid} < ${high}`);
  assert.ok(high > 0.75 && high < 1.0, `Expected strong intensity at 240 km/h, got ${high}`);
  assert.equal(max, 1);
  assert.equal(over, 1);
});

test('speed-lines overlay toggles visibility, updates uniforms, and respects aspect changes', () => {
  const overlay = createSpeedLinesOverlay(16 / 9);
  assert.equal(overlay.mesh.visible, false);
  assert.equal(overlay.material.uniforms.uAspect.value, 16 / 9);

  overlay.update(1.5, 0.002, 0.5);
  assert.equal(overlay.mesh.visible, false);
  assert.equal(overlay.material.uniforms.uTime.value, 0);

  overlay.update(3.25, 0.72, 0.85);
  assert.equal(overlay.mesh.visible, true);
  assert.equal(overlay.material.uniforms.uTime.value, 3.25);
  assert.equal(overlay.material.uniforms.uIntensity.value, 0.72);
  assert.equal(overlay.material.uniforms.uBoostMix.value, 0.85);

  overlay.setAspect(4 / 3);
  assert.equal(overlay.material.uniforms.uAspect.value, 4 / 3);
  overlay.dispose();
});
