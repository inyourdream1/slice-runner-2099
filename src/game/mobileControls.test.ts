import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginSwipeGesture,
  classifySwipeGesture,
  computeResponsiveCameraParams,
  computeTitleCameraParams,
  createSwipeGestureState,
  endSwipeGesture,
  evaluateSwipeMove,
  isCompactLandscapeViewport,
  shouldShowTouchControls,
  swipeDirectionToAction,
} from './mobileControls';

test('classifySwipeGesture ignores jitter below threshold and classifies cardinal swipes cleanly', () => {
  assert.equal(classifySwipeGesture(10, -12, 24), null);
  assert.equal(classifySwipeGesture(-32, 8, 24), 'left');
  assert.equal(classifySwipeGesture(45, -10, 24), 'right');
  assert.equal(classifySwipeGesture(5, -36, 24), 'up');
  assert.equal(classifySwipeGesture(-6, 34, 24), 'down');

  assert.equal(swipeDirectionToAction('left'), 'left');
  assert.equal(swipeDirectionToAction('right'), 'right');
  assert.equal(swipeDirectionToAction('up'), 'jump');
  assert.equal(swipeDirectionToAction('down'), 'duck');
});

test('continuous horizontal swipe across multiple touchmove frames only triggers 1 lane move', () => {
  const gesture = createSwipeGestureState();
  assert.equal(beginSwipeGesture(gesture, 1, 220, 420), true);

  // Jitter below 24px does not fire
  assert.equal(evaluateSwipeMove(gesture, 205, 418, 24), null);

  // Crossing 24px fires exactly one 'left' action
  assert.equal(evaluateSwipeMove(gesture, 190, 416, 24), 'left');

  // Continuing to drag 60px, 110px, 160px on the same touch must NOT fire a 2nd lane move
  assert.equal(evaluateSwipeMove(gesture, 150, 412, 24), null);
  assert.equal(evaluateSwipeMove(gesture, 100, 408, 24), null);
  assert.equal(evaluateSwipeMove(gesture, 50, 360, 24), null);
  assert.equal(gesture.duckHeld, false);

  // Lifting the finger and starting a fresh swipe allows the next single lane move
  assert.equal(endSwipeGesture(gesture, 1), true);
  assert.equal(beginSwipeGesture(gesture, 2, 120, 420), true);
  assert.equal(evaluateSwipeMove(gesture, 155, 422, 24), 'right');
  assert.equal(evaluateSwipeMove(gesture, 230, 424, 24), null);
});

test('downward swipe locks single duck trigger while preserving duckHeld until touch end', () => {
  const gesture = createSwipeGestureState();
  beginSwipeGesture(gesture, 7, 180, 300);

  assert.equal(evaluateSwipeMove(gesture, 182, 336, 24), 'duck');
  assert.equal(gesture.duckHeld, true);
  assert.equal(evaluateSwipeMove(gesture, 184, 410, 24), null);
  assert.equal(gesture.duckHeld, true);

  endSwipeGesture(gesture, 7);
  assert.equal(gesture.duckHeld, false);
});

test('computeResponsiveCameraParams preserves exact desktop baseline and widens portrait phones', () => {
  const desktop = computeResponsiveCameraParams(1440 / 900, 64);
  assert.equal(desktop.fov, 64);
  assert.equal(desktop.camZOffset, 0);
  assert.equal(desktop.camYOffset, 0);

  const portrait = computeResponsiveCameraParams(390 / 844, 64);
  assert.ok(portrait.fov > 78 && portrait.fov <= 88, `expected widened portrait FOV, got ${portrait.fov}`);
  assert.ok(portrait.camZOffset >= 2.5, `expected camera pullback on portrait, got ${portrait.camZOffset}`);
  assert.ok(portrait.camYOffset > 0.7, `expected slight camera lift on portrait, got ${portrait.camYOffset}`);

  // Even during boost (baseFov 82), portrait FOV stays clamped safely <= 88
  const portraitBoost = computeResponsiveCameraParams(390 / 844, 82);
  assert.ok(portraitBoost.fov <= 88);
});

test('computeTitleCameraParams keeps portrait Hover-Vespa centered and further back than desktop', () => {
  const desktop = computeTitleCameraParams(1440 / 900, 0, 0);
  const portrait = computeTitleCameraParams(390 / 844, 0, 0);
  assert.equal(desktop.fov, 62);
  assert.ok(portrait.fov > desktop.fov);
  assert.ok(portrait.camZ > desktop.camZ + 1.5);
  assert.ok(portrait.camX < desktop.camX);
});

test('shouldShowTouchControls enables controls on portrait/landscape phones and touch tablets, hides on desktop', () => {
  assert.equal(shouldShowTouchControls(390, 844, false, 0), true);
  assert.equal(shouldShowTouchControls(844, 390, false, 0), true);
  assert.equal(shouldShowTouchControls(1024, 768, true, 5), true);
  assert.equal(shouldShowTouchControls(1440, 900, false, 0), false);

  assert.equal(isCompactLandscapeViewport(844, 390), true);
  assert.equal(isCompactLandscapeViewport(390, 844), false);
  assert.equal(isCompactLandscapeViewport(1440, 900), false);
});
