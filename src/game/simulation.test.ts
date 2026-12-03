import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSessionDifficulty,
  createInitialState,
  emptyInput,
  hasRailClearanceConflict,
  spawnWave,
  startNewRun,
  stepSimulation,
} from './simulation';
import {
  ELEVATED_RAIL_Y,
  LANE_X,
  MAX_HEAT,
  MAX_MULTIPLIER,
  OUTER_RAIL_Y,
  RAIL_CLEARANCE_BUFFER,
} from './constants';
import { generateProceduralRivalProfile } from './rivalCourier';

test('player survives the opening 2.5 seconds without input and accumulates distance', () => {
  const state = createInitialState(1337, 0);
  startNewRun(state, 1337);

  for (let i = 0; i < 150; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }

  assert.equal(state.phase, 'playing');
  assert.equal(state.pendingGameOverReason, null);
  assert.ok(state.distance > 70, `Expected distance > 70, got ${state.distance}`);
  assert.ok(state.heat < MAX_HEAT && state.heat > 50, `Expected heat cooling smoothly, got ${state.heat}`);
});

test('lane switching, jump buffering, and fast-fall/duck work cleanly', () => {
  const state = createInitialState(42, 0);
  startNewRun(state, 42);
  state.obstacles = [];

  // Switch left to lane -1
  const left = emptyInput();
  left.leftPressed = true;
  stepSimulation(state, left, 1 / 60);
  assert.equal(state.player.lane, -1);

  // Jump and rise to midair peak
  const jump = emptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  stepSimulation(state, jump, 1 / 60);
  assert.equal(state.player.isGrounded, false);
  assert.ok(state.player.vy > 10);

  for (let i = 0; i < 10; i++) {
    const hold = emptyInput();
    hold.jumpHeld = true;
    stepSimulation(state, hold, 1 / 60);
  }
  assert.ok(state.player.y > 1.2);

  // Fast-fall midair
  const down = emptyInput();
  down.downPressed = true;
  stepSimulation(state, down, 1 / 60);
  assert.ok(state.player.vy < -15);

  // Land on ground
  for (let i = 0; i < 40; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.player.isGrounded, true);
  assert.equal(state.player.y, 0);

  // Duck on ground
  const duck = emptyInput();
  duck.downPressed = true;
  duck.downHeld = true;
  stepSimulation(state, duck, 1 / 60);
  assert.equal(state.player.isDucking, true);
});

test('jumping onto elevated and outer neon rails snaps vespa to grind and increments earnings', () => {
  const state = createInitialState(77, 0);
  startNewRun(state, 77);
  state.obstacles = [];
  state.rings = [];
  state.rails = [
    {
      id: 901,
      lane: 0,
      x: LANE_X[0],
      y: ELEVATED_RAIL_Y,
      zStart: 4,
      zEnd: -40,
      isOuter: false,
      colorIndex: 0,
    },
  ];

  // Jump straight up to arc onto elevated rail
  const jump = emptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  stepSimulation(state, jump, 1 / 60);

  let grindStarted = false;
  const startEarnings = state.earnings;
  for (let i = 0; i < 55; i++) {
    const held = emptyInput();
    held.jumpHeld = true;
    stepSimulation(state, held, 1 / 60);
    if (state.player.isGrinding) {
      grindStarted = true;
      break;
    }
  }
  assert.equal(grindStarted, true);
  assert.equal(state.player.y, ELEVATED_RAIL_Y);

  // Grind for a few frames and verify bonus earnings accrue
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.ok(state.earnings > startEarnings + 1.5);

  // Verify outer rail snap when jumping from lane -1 and pressing left
  startNewRun(state, 77);
  state.obstacles = [];
  state.player.lane = -1;
  state.player.x = LANE_X[-1];
  const j2 = emptyInput();
  j2.jumpPressed = true;
  j2.jumpHeld = true;
  stepSimulation(state, j2, 1 / 60);
  stepSimulation(state, emptyInput(), 1 / 60);
  const toOuter = emptyInput();
  toOuter.leftPressed = true;
  stepSimulation(state, toOuter, 1 / 60);
  assert.equal(state.player.lane, -2);
  for (let i = 0; i < 40; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.player.isGrinding) break;
  }
  assert.equal(state.player.isGrinding, true);
  assert.equal(state.player.y, OUTER_RAIL_Y);
});

test('thermal boost ring restores +25 heat, triggers speed boost, and increments multiplier up to 8x', () => {
  const state = createInitialState(55, 0);
  startNewRun(state, 55);
  state.obstacles = [];
  state.heat = 50;
  state.rings = [
    {
      id: 500,
      lane: 0,
      x: LANE_X[0],
      y: 1.4,
      z: -0.5,
      radius: 1.55,
      collected: false,
    },
  ];

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rings[0].collected, true);
  assert.ok(state.heat >= 74 && state.heat <= 76);
  assert.ok(state.player.boostTimer > 1.5);
  assert.equal(state.multiplier, 2);

  // Cap multiplier at MAX_MULTIPLIER (8)
  state.multiplier = MAX_MULTIPLIER;
  state.rings = [
    {
      id: 501,
      lane: 0,
      x: LANE_X[0],
      y: 1.4,
      z: -0.5,
      radius: 1.55,
      collected: false,
    },
  ];
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.multiplier, MAX_MULTIPLIER);
});

test('ducking clears overhead sign with near-miss bonus; standing hits it and ends run', () => {
  // Duck under overhead_sign
  const stateDuck = createInitialState(88, 0);
  startNewRun(stateDuck, 88);
  stateDuck.obstacles = [
    {
      id: 700,
      kind: 'overhead_sign',
      lane: 0,
      x: LANE_X[0],
      z: -2.0,
      width: 2.6,
      height: 3.15,
      clearanceBottom: 1.15,
      length: 1.25,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];

  const down = emptyInput();
  down.downPressed = true;
  down.downHeld = true;
  stepSimulation(stateDuck, down, 1 / 60);
  for (let i = 0; i < 15; i++) {
    const holdDown = emptyInput();
    holdDown.downHeld = true;
    stepSimulation(stateDuck, holdDown, 1 / 60);
  }
  assert.equal(stateDuck.pendingGameOverReason, null);
  assert.equal(stateDuck.nearMisses, 1);

  // Standing collision triggers crash -> gameover
  const stateHit = createInitialState(88, 0);
  startNewRun(stateHit, 88);
  stateHit.obstacles = [
    {
      id: 701,
      kind: 'overhead_sign',
      lane: 0,
      x: LANE_X[0],
      z: -0.6,
      width: 2.6,
      height: 3.15,
      clearanceBottom: 1.15,
      length: 1.25,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];
  stepSimulation(stateHit, emptyInput(), 1 / 60);
  assert.equal(stateHit.pendingGameOverReason, 'collision');

  // Advance past hitstop & crash beat
  for (let i = 0; i < 45; i++) {
    stepSimulation(stateHit, emptyInput(), 1 / 60);
  }
  assert.equal(stateHit.phase, 'gameover');
  assert.equal(stateHit.lastSummary?.failureReason, 'collision');
});

test('pizza heat hitting 0 ends the run with cold failure reason', () => {
  const state = createInitialState(99, 0);
  startNewRun(state, 99);
  state.obstacles = [];
  state.rings = [];
  state.heat = 0.05;

  stepSimulation(state, emptyInput(), 0.05);
  assert.equal(state.pendingGameOverReason, 'cold');
  for (let i = 0; i < 35; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.lastSummary?.failureReason, 'cold');
});

test('wave spawner always leaves at least one open lane per wave', () => {
  const state = createInitialState(2099, 0);
  startNewRun(state, 2099);
  state.runTime = 60; // Max difficulty
  for (let w = 0; w < 30; w++) {
    const before = state.obstacles.length;
    spawnWave(state, -150);
    const added = state.obstacles.slice(before).filter((o) => o.lane >= -1 && o.lane <= 1);
    const blockedLanes = new Set(added.map((o) => o.lane));
    assert.ok(blockedLanes.size <= 2, `Wave blocked all 3 highway lanes: ${Array.from(blockedLanes)}`);
  }
});

test('obstacle waves maintain relaxed spacing and restrained highway obstacle density', () => {
  const state = createInitialState(31415, 0);
  startNewRun(state, 31415);
  state.obstacles = [];

  let zCursor = -140;
  let highwayCount = 0;
  let minSpacing = Infinity;

  for (let w = 0; w < 30; w++) {
    const before = state.obstacles.length;
    spawnWave(state, zCursor);
    const spacing = zCursor - state.nextWaveZ;
    minSpacing = Math.min(minSpacing, spacing);
    highwayCount += state.obstacles
      .slice(before)
      .filter((o) => o.lane >= -1 && o.lane <= 1).length;
    zCursor = state.nextWaveZ;
    state.runTime += 1.4;
  }

  const totalSpan = Math.abs(zCursor - -140);
  const per100m = (highwayCount / totalSpan) * 100;
  assert.ok(minSpacing >= 44, `Expected wave spacing >= 44m, got ${minSpacing.toFixed(1)}m`);
  assert.ok(
    per100m <= 2.6,
    `Expected <= 2.6 highway obstacles per 100m, got ${per100m.toFixed(2)}`,
  );
});

test('session pacing starts easy at 0m and ramps up in speed, spacing tightness, and hazard density deeper in a run', () => {
  assert.equal(computeSessionDifficulty(0, 0), 0);
  const midDiff = computeSessionDifficulty(25, 500);
  const lateDiff = computeSessionDifficulty(85, 1200);
  assert.ok(midDiff > 0.25 && midDiff < 0.7, `Expected smooth mid-run difficulty, got ${midDiff}`);
  assert.equal(lateDiff, 1);

  // Measure early waves (0m / 0s)
  const early = createInitialState(5001, 0);
  startNewRun(early, 5001);
  early.obstacles = [];
  let earlyZ = -140;
  let earlyObs = 0;
  let earlySpecial = 0;
  for (let w = 0; w < 12; w++) {
    const before = early.obstacles.length;
    spawnWave(early, earlyZ);
    const added = early.obstacles.slice(before).filter((o) => o.lane >= -1 && o.lane <= 1);
    earlyObs += added.length;
    earlySpecial += added.filter(
      (o) => o.kind === 'sweeper_drone' || o.kind === 'laser_gate_low' || o.kind === 'laser_gate_high',
    ).length;
    earlyZ = early.nextWaveZ;
  }
  const earlySpan = Math.abs(earlyZ - -140);
  const earlyDensity = (earlyObs / earlySpan) * 100;

  // Measure late waves (1200m / 85s)
  const late = createInitialState(5001, 0);
  startNewRun(late, 5001);
  late.obstacles = [];
  late.waveCount = 20;
  late.runTime = 85;
  late.distance = 1200;
  let lateZ = -140;
  let lateObs = 0;
  let lateSpecial = 0;
  for (let w = 0; w < 12; w++) {
    const before = late.obstacles.length;
    spawnWave(late, lateZ);
    const added = late.obstacles.slice(before).filter((o) => o.lane >= -1 && o.lane <= 1);
    lateObs += added.length;
    lateSpecial += added.filter(
      (o) => o.kind === 'sweeper_drone' || o.kind === 'laser_gate_low' || o.kind === 'laser_gate_high',
    ).length;
    lateZ = late.nextWaveZ;
  }
  const lateSpan = Math.abs(lateZ - -140);
  const lateDensity = (lateObs / lateSpan) * 100;

  assert.equal(earlySpecial, 0, 'Opening stretch should keep special drones/laser gates off');
  assert.ok(lateSpecial >= 1, 'Deep run should introduce special hazards');
  assert.ok(earlySpan > lateSpan * 1.25, `Expected early spacing (${earlySpan}m) much wider than late (${lateSpan}m)`);
  assert.ok(lateDensity > earlyDensity * 1.4, `Expected late density (${lateDensity.toFixed(2)}) > 1.4x early (${earlyDensity.toFixed(2)})`);

  // Verify speed escalates as the player rides further in one session
  const speedCheck = createInitialState(5002, 0);
  startNewRun(speedCheck, 5002);
  stepSimulation(speedCheck, emptyInput(), 1 / 60);
  const startBaseSpeed = speedCheck.baseSpeed;
  speedCheck.runTime = 60;
  speedCheck.distance = 1100;
  speedCheck.obstacles = [];
  stepSimulation(speedCheck, emptyInput(), 1 / 60);
  assert.ok(speedCheck.baseSpeed > startBaseSpeed + 18, `Expected baseSpeed to ramp strongly (${startBaseSpeed} -> ${speedCheck.baseSpeed})`);
});

test('ground-level traffic and barriers never collide while grinding an elevated rail', () => {
  const state = createInitialState(101, 0);
  startNewRun(state, 101);
  state.rails = [
    {
      id: 950,
      lane: 0,
      x: LANE_X[0],
      y: ELEVATED_RAIL_Y,
      zStart: 6,
      zEnd: -50,
      isOuter: false,
      colorIndex: 0,
    },
  ];
  state.player.isGrinding = true;
  state.player.isGrounded = false;
  state.player.activeRailId = 950;
  state.player.y = ELEVATED_RAIL_Y;
  state.player.vy = 0;

  // Place tall cybervan, hovercar, and roadblock directly underneath the elevated rail
  state.obstacles = [
    {
      id: 801,
      kind: 'cybervan',
      lane: 0,
      x: LANE_X[0],
      z: -1.5,
      width: 2.05,
      height: 2.35,
      clearanceBottom: 0,
      length: 5.8,
      forwardSpeed: 10,
      colorIndex: 0,
      nearMissChecked: false,
    },
    {
      id: 802,
      kind: 'roadblock',
      lane: 0,
      x: LANE_X[0],
      z: -10,
      width: 2.35,
      height: 1.18,
      clearanceBottom: 0,
      length: 1.15,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];

  for (let i = 0; i < 40; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.pendingGameOverReason, null);
  assert.equal(state.phase, 'playing');
  assert.equal(state.player.isGrinding, true);
});

test('spawn-clearance buffer prevents obstacles from spawning at the start or end of elevated rails', () => {
  const state = createInitialState(31415, 0);
  startNewRun(state, 31415);
  state.obstacles = [];
  state.rails = [];
  state.runTime = 45;

  let zCursor = -140;
  for (let w = 0; w < 50; w++) {
    spawnWave(state, zCursor);
    zCursor = state.nextWaveZ;
  }

  const elevatedRails = state.rails.filter((r) => !r.isOuter);
  assert.ok(elevatedRails.length > 0, 'Expected elevated rails to spawn across 50 waves');

  for (const obs of state.obstacles) {
    const conflict = hasRailClearanceConflict(
      elevatedRails,
      obs.lane,
      obs.z,
      obs.length * 0.5,
      RAIL_CLEARANCE_BUFFER,
    );
    assert.equal(
      conflict,
      false,
      `Obstacle ${obs.kind} at lane ${obs.lane} z=${obs.z} violated rail spawn-clearance buffer`,
    );
  }
});

test('exiting a rail grants 0.3s hover grace before gravity pulls down and allows coyote jump', () => {
  const state = createInitialState(202, 0);
  startNewRun(state, 202);
  state.obstacles = [];
  state.rings = [];
  // Short rail that ends right after frame 1
  state.rails = [
    {
      id: 999,
      lane: 0,
      x: LANE_X[0],
      y: ELEVATED_RAIL_Y,
      zStart: 5,
      zEnd: 0.4,
      isOuter: false,
      colorIndex: 0,
    },
  ];
  state.player.isGrinding = true;
  state.player.isGrounded = false;
  state.player.activeRailId = 999;
  state.player.y = ELEVATED_RAIL_Y;
  state.player.vy = 0;

  // Step past end of rail
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.player.isGrinding, false);
  assert.ok(state.player.railExitGraceTimer >= 0.28, 'Expected ~0.3s rail exit grace timer');
  assert.ok(state.player.coyoteTimer >= 0.28, 'Expected ~0.3s coyote timer after rail exit');

  // Advance 0.22s (~13 frames): gravity should NOT pull player down into ground obstacles during grace
  for (let i = 0; i < 13; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.ok(
    state.player.y >= ELEVATED_RAIL_Y - 0.05,
    `Expected player to hold rail height during 0.3s grace, got y=${state.player.y}`,
  );
  assert.ok(state.player.coyoteTimer > 0, 'Expected coyote jump still available at 0.22s');

  // Press jump inside the 0.3s coyote window -> should successfully mid-air jump!
  const jump = emptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  stepSimulation(state, jump, 1 / 60);
  assert.ok(state.player.vy > 10, `Expected coyote jump impulse, got vy=${state.player.vy}`);
});

test('tip coins award $1.00 x effective multiplier and increment rising chime chainStep', () => {
  const state = createInitialState(501, 0);
  startNewRun(state, 501);
  state.obstacles = [];
  state.rings = [];
  state.powerUps = [];
  state.multiplier = 3;
  state.coins = [
    { id: 1, lane: 0, x: LANE_X[0], y: 1.0, z: -0.4, collected: false, magnetized: false },
    { id: 2, lane: 0, x: LANE_X[0], y: 1.0, z: -4.2, collected: false, magnetized: false },
  ];

  const startEarnings = state.earnings;
  stepSimulation(state, emptyInput(), 1 / 60);
  const firstEv = state.events.find((e) => e.type === 'tip_coin');
  assert.ok(firstEv, 'Expected first tip_coin event');
  assert.equal(firstEv.chainStep, 1);
  assert.equal(firstEv.value, 3.0);

  let secondStep = 0;
  for (let i = 0; i < 10; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    const ev = state.events.find((e) => e.type === 'tip_coin');
    if (ev) {
      secondStep = ev.chainStep ?? 0;
      break;
    }
  }
  assert.equal(secondStep, 2, 'Expected consecutive coin chainStep to rise to 2');
  assert.equal(state.coinsCollected, 2);
  assert.ok(state.earnings >= startEarnings + 6.0);
});

test('tip magnet lasts 8s, pulls nearby coins into vespa, and curves boost rings toward player', () => {
  const state = createInitialState(502, 0);
  startNewRun(state, 502);
  state.obstacles = [];
  state.coins = [
    { id: 10, lane: 1, x: LANE_X[1], y: 1.1, z: -8.0, collected: false, magnetized: false },
  ];
  state.rings = [
    { id: 11, lane: -1, x: LANE_X[-1], y: 1.5, z: -12.0, radius: 1.55, collected: false },
  ];
  state.powerUps = [
    { id: 12, kind: 'magnet', lane: 0, x: LANE_X[0], y: 1.1, z: -0.4, collected: false },
  ];

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.ok(state.player.magnetTimer > 7.9 && state.player.magnetTimer <= 8.0);

  const initialRingX = state.rings[0].x;
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.coinsCollected, 1, 'Expected Tip Magnet to pull side-lane coin to vespa');
  assert.ok(
    Math.abs(state.rings[0].x) < Math.abs(initialRingX),
    'Expected Tip Magnet to gently curve nearby boost ring toward player',
  );
});

test('sky overdrive flies above traffic, freezes heat decay, spawns bonus trail, and grants 1.5s descent grace', () => {
  const state = createInitialState(503, 0);
  startNewRun(state, 503);
  state.obstacles = [];
  state.coins = [];
  state.rings = [];
  state.heat = 60;
  state.powerUps = [
    { id: 20, kind: 'sky_overdrive', lane: 0, x: LANE_X[0], y: 1.1, z: -0.4, collected: false },
  ];

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.ok(state.player.skyOverdriveTimer > 5.9 && state.player.skyOverdriveTimer <= 6.0);
  assert.ok(state.coins.length >= 6, 'Expected bonus skyline Tip Coins to spawn');

  for (let i = 0; i < 60; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.ok(state.player.y > 6.5, `Expected skyline flight altitude, got y=${state.player.y}`);
  assert.ok(state.heat >= 60, `Expected Pizza Heat decay frozen during Sky Overdrive, got ${state.heat}`);

  // Run out remaining timer and verify 1.5s crash invulnerability triggers on descent
  state.player.skyOverdriveTimer = 0.01;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.player.skyOverdriveTimer, 0);
  assert.equal(state.player.skyDescending, true);
  assert.ok(state.player.invulnTimer >= 1.45, `Expected 1.5s invuln on descent, got ${state.player.invulnTimer}`);
});

test('2X tip multiplier lasts 10s and doubles active coin & tip earnings', () => {
  const state = createInitialState(504, 0);
  startNewRun(state, 504);
  state.obstacles = [];
  state.rings = [];
  state.multiplier = 4;
  state.powerUps = [
    { id: 30, kind: 'double_tips', lane: 0, x: LANE_X[0], y: 1.1, z: -0.4, collected: false },
  ];
  state.coins = [
    { id: 31, lane: 0, x: LANE_X[0], y: 1.1, z: -0.5, collected: false, magnetized: false },
  ];

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.ok(state.player.doubleTipsTimer > 9.9 && state.player.doubleTipsTimer <= 10.0);

  // Next coin collected while 2X is active awards $1.00 * (4 * 2) = $8.00
  state.coins = [
    { id: 32, lane: 0, x: LANE_X[0], y: 1.1, z: -0.4, collected: false, magnetized: false },
  ];
  stepSimulation(state, emptyInput(), 1 / 60);
  const coinEv = state.events.find((e) => e.type === 'tip_coin');
  assert.equal(coinEv?.value, 8.0);
});

test('nano-shield absorbs 1 crash, shatters obstacle, and grants 1.5s grace invulnerability', () => {
  const state = createInitialState(505, 0);
  startNewRun(state, 505);
  state.player.hasNanoShield = true;
  state.obstacles = [
    {
      id: 40,
      kind: 'cybervan',
      lane: 0,
      x: LANE_X[0],
      z: -0.5,
      width: 2.05,
      height: 2.35,
      clearanceBottom: 0,
      length: 5.8,
      forwardSpeed: 10,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.pendingGameOverReason, null, 'Nano-Shield should prevent Game Over');
  assert.equal(state.player.hasNanoShield, false, 'Nano-Shield should be consumed on impact');
  assert.ok(state.player.invulnTimer >= 1.45, 'Expected 1.5s crash invulnerability after shield shatter');
  assert.equal(state.obstacles.length, 0, 'Shattered obstacle should be removed');
  assert.ok(
    state.events.some((e) => e.type === 'shield_shatter' && e.label === 'SHIELD SAVED!'),
    'Expected SHIELD SAVED! event',
  );
});

test('low heat (<25%) emits heat_low once per dip and resets after recovering above 25%', () => {
  const state = createInitialState(506, 0);
  startNewRun(state, 506);
  state.obstacles = [];
  state.rings = [];
  state.heat = 25.05;

  let lowHeatTriggers = 0;
  for (let i = 0; i < 30; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.events.some((e) => e.type === 'heat_low')) {
      lowHeatTriggers += 1;
    }
  }
  assert.equal(lowHeatTriggers, 1, 'Expected heat_low to trigger exactly once per dip below 25%');

  // Collect a Boost Ring to recover >= 25%, then dip below 25% again
  state.rings = [
    { id: 90, lane: 0, x: LANE_X[0], y: 1.4, z: -0.4, radius: 1.55, collected: false },
  ];
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.heatWarned, false, 'Expected heatWarned to reset when heat >= 25%');

  state.heat = 25.02;
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.events.some((e) => e.type === 'heat_low')) {
      lowHeatTriggers += 1;
    }
  }
  assert.equal(lowHeatTriggers, 2, 'Expected heat_low to fire again on a second dip below 25%');
});

test('outer left and right rails spawn rail_blocker hazards that crash campers without hitting highway lanes', () => {
  const state = createInitialState(707, 0);
  startNewRun(state, 707);

  // Verify wave spawner places rail_blocker hazards on BOTH left (-2) and right (+2) outer rails
  let zCursor = -140;
  for (let w = 0; w < 12; w++) {
    spawnWave(state, zCursor);
    zCursor = state.nextWaveZ;
  }
  const leftBlockers = state.obstacles.filter((o) => o.kind === 'rail_blocker' && o.lane === -2);
  const rightBlockers = state.obstacles.filter((o) => o.kind === 'rail_blocker' && o.lane === 2);
  assert.ok(leftBlockers.length >= 4, `Expected left outer rail blockers, got ${leftBlockers.length}`);
  assert.ok(rightBlockers.length >= 4, `Expected right outer rail blockers, got ${rightBlockers.length}`);

  // Camping on left outer rail (-2) hits rail_blocker and triggers collision crash
  const campState = createInitialState(708, 0);
  startNewRun(campState, 708);
  campState.player.lane = -2;
  campState.player.x = LANE_X[-2];
  campState.player.y = OUTER_RAIL_Y;
  campState.player.isGrinding = true;
  campState.player.isGrounded = false;
  campState.player.activeRailId = -1;
  campState.obstacles = [
    {
      id: 9001,
      kind: 'rail_blocker',
      lane: -2,
      x: LANE_X[-2],
      z: -0.5,
      width: 1.45,
      height: OUTER_RAIL_Y + 2.45,
      clearanceBottom: OUTER_RAIL_Y - 0.3,
      length: 1.8,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];
  stepSimulation(campState, emptyInput(), 1 / 60);
  assert.equal(campState.pendingGameOverReason, 'collision', 'Expected rail_blocker to crash outer-rail camper');

  // Driving safely in adjacent highway lane (-1) must NOT collide with left rail_blocker (-2)
  const highwayState = createInitialState(709, 0);
  startNewRun(highwayState, 709);
  highwayState.player.lane = -1;
  highwayState.player.x = LANE_X[-1];
  highwayState.obstacles = [
    {
      id: 9002,
      kind: 'rail_blocker',
      lane: -2,
      x: LANE_X[-2],
      z: -0.5,
      width: 1.45,
      height: OUTER_RAIL_Y + 2.45,
      clearanceBottom: OUTER_RAIL_Y - 0.3,
      length: 1.8,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];
  stepSimulation(highwayState, emptyInput(), 1 / 60);
  assert.equal(highwayState.pendingGameOverReason, null, 'Highway lane -1 must stay clear of outer rail blocker');
});

test('riding outer rails does not farm free close-call bonuses from adjacent highway traffic', () => {
  const state = createInitialState(710, 0);
  startNewRun(state, 710);
  state.player.lane = -2;
  state.player.x = LANE_X[-2];
  state.player.y = OUTER_RAIL_Y;
  state.player.isGrinding = true;
  state.player.isGrounded = false;
  state.player.activeRailId = -1;
  state.obstacles = [
    {
      id: 9010,
      kind: 'hovercar',
      lane: -1,
      x: LANE_X[-1],
      z: -0.2,
      width: 1.85,
      height: 1.25,
      clearanceBottom: 0,
      length: 4.1,
      forwardSpeed: 10,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];

  for (let i = 0; i < 20; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.nearMisses, 0, 'Outer rail riders should not farm free close-call bonuses');
});

test('power-ups and tip coins spawn at a rarer balanced cadence without constant shield stacking', () => {
  const state = createInitialState(711, 0);
  startNewRun(state, 711);
  // No free opening power-up right at start
  assert.equal(state.powerUps.length, 0, 'Expected no free opening power-up in seedOpeningTrack');

  state.obstacles = [];
  state.coins = [];
  state.powerUps = [];
  let totalPowerUps = 0;
  let zCursor = -140;
  for (let w = 0; w < 30; w++) {
    state.powerUps = []; // Simulate previous power-up passing/being picked up
    spawnWave(state, zCursor);
    totalPowerUps += state.powerUps.length;
    zCursor = state.nextWaveZ;
  }
  assert.ok(
    totalPowerUps >= 2 && totalPowerUps <= 6,
    `Expected rare power-ups (2-6 across 30 waves), got ${totalPowerUps}`,
  );
  assert.ok(
    state.coins.length <= 70,
    `Expected balanced Tip Coin density (<= 70 across 30 waves), got ${state.coins.length}`,
  );
});

test('cruising beside adjacent traffic never spams close-call, while last-second dodge triggers once with cooldown', () => {
  // 1. Passive cruising straight in lane 0 next to cars in lanes -1 and +1 must yield 0 close calls
  const cruise = createInitialState(810, 0);
  startNewRun(cruise, 810);
  cruise.obstacles = [
    {
      id: 9501,
      kind: 'hovercar',
      lane: -1,
      x: LANE_X[-1],
      z: -3.5,
      width: 1.85,
      height: 1.25,
      clearanceBottom: 0,
      length: 4.1,
      forwardSpeed: 10,
      colorIndex: 0,
      nearMissChecked: false,
    },
    {
      id: 9502,
      kind: 'hovercar',
      lane: 1,
      x: LANE_X[1],
      z: -4.0,
      width: 1.85,
      height: 1.25,
      clearanceBottom: 0,
      length: 4.1,
      forwardSpeed: 10,
      colorIndex: 1,
      nearMissChecked: false,
    },
  ];

  for (let i = 0; i < 25; i++) {
    stepSimulation(cruise, emptyInput(), 1 / 60);
  }
  assert.equal(cruise.nearMisses, 0, 'Cruising in an empty lane beside traffic must not spam CLOSE CALL');

  // 2. Last-second swerve out of lane 0 into lane 1 right before two stacked cars triggers exactly 1 close call
  const dodge = createInitialState(811, 0);
  startNewRun(dodge, 811);
  dodge.obstacles = [
    {
      id: 9503,
      kind: 'hovercar',
      lane: 0,
      x: LANE_X[0],
      z: -6.5,
      width: 1.85,
      height: 1.25,
      clearanceBottom: 0,
      length: 4.1,
      forwardSpeed: 10,
      colorIndex: 0,
      nearMissChecked: false,
    },
    {
      id: 9504,
      kind: 'roadblock',
      lane: 0,
      x: LANE_X[0],
      z: -11.0,
      width: 2.3,
      height: 1.1,
      clearanceBottom: 0,
      length: 1.15,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];

  const swerveRight = emptyInput();
  swerveRight.rightPressed = true;
  stepSimulation(dodge, swerveRight, 1 / 60);

  for (let i = 0; i < 30; i++) {
    stepSimulation(dodge, emptyInput(), 1 / 60);
  }
  assert.equal(dodge.pendingGameOverReason, null, 'Player should cleanly survive the last-second dodge');
  assert.equal(
    dodge.nearMisses,
    1,
    'Genuine last-second lane dodge should award 1 close call and suppress immediate repeats via cooldown',
  );
});

test('boost rings spawn at a balanced non-spammy cadence and never trigger from an adjacent lane', () => {
  // 1. Spawn cadence across 30 waves should be 5–9 rings (never 2 in the same wave)
  const state = createInitialState(820, 0);
  startNewRun(state, 820);
  state.obstacles = [];
  state.rings = [];
  state.coins = [];
  state.powerUps = [];

  let zCursor = -140;
  for (let w = 0; w < 30; w++) {
    const before = state.rings.length;
    spawnWave(state, zCursor);
    const added = state.rings.length - before;
    assert.ok(added <= 1, `Never spawn more than 1 Boost Ring per wave (got ${added})`);
    zCursor = state.nextWaveZ;
  }
  assert.ok(
    state.rings.length >= 5 && state.rings.length <= 9,
    `Expected balanced Boost Ring cadence (5-9 across 30 waves), got ${state.rings.length}`,
  );

  // 2. Ring in adjacent lane (+1) must not trigger while cruising in center lane (0)
  const hitCheck = createInitialState(821, 0);
  startNewRun(hitCheck, 821);
  hitCheck.obstacles = [];
  hitCheck.rings = [
    {
      id: 9601,
      lane: 1,
      x: LANE_X[1],
      y: 1.45,
      z: -1.0,
      radius: 1.55,
      collected: false,
    },
  ];
  for (let i = 0; i < 12; i++) {
    stepSimulation(hitCheck, emptyInput(), 1 / 60);
  }
  assert.equal(hitCheck.ringsCollected, 0, 'Adjacent-lane boost ring should not trigger boost');
});

test('crossing 450m and 900m transitions city districts and emits district_enter events', () => {
  const state = createInitialState(900, 0);
  startNewRun(state, 900);
  state.obstacles = [];
  state.rings = [];
  assert.equal(state.districtId, 'neon_core');

  // Step across 450m threshold
  state.distance = 449.5;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.districtId, 'dockyard');
  assert.equal(state.districtsCrossed, 1);
  assert.ok(
    state.events.some((e) => e.type === 'district_enter' && e.districtId === 'dockyard'),
    'Expected district_enter event for dockyard',
  );

  // Step across 900m threshold
  state.distance = 899.5;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.districtId, 'skyway_spire');
  assert.equal(state.districtsCrossed, 2);
});

test('turbo_pad and launch_ramp trigger speed/heat boost, vertical launch, and tip payouts', () => {
  const state = createInitialState(901, 0);
  startNewRun(state, 901);
  state.obstacles = [];
  state.rings = [];
  state.heat = 60;
  state.setPieces = [
    {
      id: 7001,
      kind: 'turbo_pad',
      lane: 0,
      x: LANE_X[0],
      z: -0.5,
      width: 2.2,
      length: 4.8,
      triggered: false,
    },
  ];
  const beforeEarn = state.earnings;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.turboPadsHit, 1);
  assert.ok(state.player.boostTimer >= 1.2);
  assert.ok(state.heat >= 71);
  assert.ok(state.earnings > beforeEarn + 3.5);
  assert.ok(state.events.some((e) => e.type === 'turbo_pad'));

  // Launch ramp vaults vespa skyward
  state.setPieces = [
    {
      id: 7002,
      kind: 'launch_ramp',
      lane: 0,
      x: LANE_X[0],
      z: -0.4,
      width: 2.2,
      length: 4.4,
      triggered: false,
    },
  ];
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.player.isGrounded, false);
  assert.ok(state.player.vy > 17, `Expected ramp launch vy > 17, got ${state.player.vy}`);
  assert.ok(state.events.some((e) => e.type === 'launch_ramp'));
});

test('sweeper_drone patrols laterally and dual laser gates require jump (low) or duck (high)', () => {
  // 1. Sweeper drone oscillates laterally along X
  const droneState = createInitialState(902, 0);
  startNewRun(droneState, 902);
  droneState.obstacles = [
    {
      id: 8001,
      kind: 'sweeper_drone',
      lane: 0,
      x: LANE_X[0],
      z: -40,
      width: 1.55,
      height: 1.22,
      clearanceBottom: 0.22,
      length: 1.45,
      forwardSpeed: 4,
      colorIndex: 0,
      nearMissChecked: false,
      baseX: LANE_X[0],
      patrolAmp: 1.65,
      patrolFreq: 2.0,
      patrolPhase: 0,
    },
  ];
  stepSimulation(droneState, emptyInput(), 0.05);
  const xAfter1 = droneState.obstacles[0].x;
  for (let i = 0; i < 10; i++) stepSimulation(droneState, emptyInput(), 0.05);
  assert.notEqual(droneState.obstacles[0].x, xAfter1, 'Expected sweeper_drone to patrol laterally');

  // 2. Jumping clears laser_gate_low cleanly
  const lowGateState = createInitialState(903, 0);
  startNewRun(lowGateState, 903);
  lowGateState.obstacles = [
    {
      id: 8002,
      kind: 'laser_gate_low',
      lane: 0,
      x: LANE_X[0],
      z: -5.5,
      width: 2.55,
      height: 1.08,
      clearanceBottom: 0,
      length: 0.9,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];
  const jump = emptyInput();
  jump.jumpPressed = true;
  jump.jumpHeld = true;
  stepSimulation(lowGateState, jump, 1 / 60);
  for (let i = 0; i < 20; i++) {
    const hold = emptyInput();
    hold.jumpHeld = true;
    stepSimulation(lowGateState, hold, 1 / 60);
  }
  assert.equal(lowGateState.pendingGameOverReason, null, 'Jumping should clear laser_gate_low');

  // 3. Ducking clears laser_gate_high cleanly with near-miss
  const highGateState = createInitialState(904, 0);
  startNewRun(highGateState, 904);
  highGateState.obstacles = [
    {
      id: 8003,
      kind: 'laser_gate_high',
      lane: 0,
      x: LANE_X[0],
      z: -2.2,
      width: 2.6,
      height: 3.15,
      clearanceBottom: 1.15,
      length: 1.0,
      forwardSpeed: 0,
      colorIndex: 0,
      nearMissChecked: false,
    },
  ];
  const duck = emptyInput();
  duck.downPressed = true;
  duck.downHeld = true;
  stepSimulation(highGateState, duck, 1 / 60);
  for (let i = 0; i < 15; i++) {
    const hold = emptyInput();
    hold.downHeld = true;
    stepSimulation(highGateState, hold, 1 / 60);
  }
  assert.equal(highGateState.pendingGameOverReason, null, 'Ducking should clear laser_gate_high');
  assert.equal(highGateState.nearMisses, 1, 'Expected ducking under laser_gate_high to count as near-miss');
});

test('rival courier AI state machine spawns procedurally, grants draft speed boost, and requires high-stakes overtake maneuver', () => {
  const state = createInitialState(905, 0);
  startNewRun(state, 905);
  state.obstacles = [];
  state.rings = [];
  state.distance = 379.5;

  // 1. Triggers idle -> approaching -> drafting
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rival.active, true);
  assert.equal(state.rival.aiState, 'approaching');
  assert.ok(state.events.some((e) => e.type === 'rival_start'));

  for (let i = 0; i < 80; i++) {
    state.obstacles = [];
    stepSimulation(state, emptyInput(), 1 / 60);
    if ((state.rival.aiState as string) === 'drafting') break;
  }
  assert.equal(state.rival.aiState, 'drafting', 'Expected rival to transition from approaching to drafting');

  // 2. Drafting in slipstream grants real speed boost and fills overtake progress
  const speedBeforeDraft = state.speed;
  for (let i = 0; i < 35; i++) {
    state.obstacles = [];
    state.player.x = state.rival.x;
    state.player.lane = state.rival.lane;
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.rival.slipstreamActive, true);
  assert.equal(state.rival.draftBoostActive, true);
  assert.ok(
    state.speed > speedBeforeDraft + 4,
    `Expected drafting to grant a noticeable speed boost (${speedBeforeDraft.toFixed(1)} -> ${state.speed.toFixed(1)})`,
  );
  assert.ok(state.rival.overtakeProgress > 10);

  // 3. Filling draft to 100% transitions to overtake_ready (requires swerve maneuver, not auto-win)
  state.rival.overtakeProgress = 85;
  state.heat = 50;
  state.rings = [
    { id: 9901, lane: state.player.lane, x: state.player.x, y: 1.4, z: -0.4, radius: 1.55, collected: false },
  ];
  const earnBeforeOvertake = state.earnings;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rival.aiState, 'overtake_ready');
  assert.equal(state.rivalsOvertaken, 0, 'Overtake maneuver must be executed before winning bounty');
  assert.ok(state.events.some((e) => e.type === 'rival_overtake_ready'));

  // 4. Swerving into adjacent lane and surging past rival completes overtake -> overtaken -> idle
  const passLane = (state.rival.lane === 0 ? 1 : 0) as -1 | 0 | 1;
  state.player.lane = passLane;
  state.player.x = LANE_X[passLane];
  for (let i = 0; i < 130; i++) {
    state.obstacles = [];
    state.player.lane = passLane;
    state.player.x = LANE_X[passLane];
    stepSimulation(state, emptyInput(), 1 / 60);
    if ((state.rival.aiState as string) === 'overtaken') break;
  }
  assert.equal(state.rival.aiState, 'overtaken');
  assert.equal(state.rivalsOvertaken, 1);
  assert.ok(state.earnings > earnBeforeOvertake + 40, 'Expected rival bounty payout after overtake');
  assert.ok(state.events.some((e) => e.type === 'rival_win'));

  // Finish overtaken exit animation back to idle
  for (let i = 0; i < 75; i++) {
    state.obstacles = [];
    stepSimulation(state, emptyInput(), 1 / 60);
    if (!state.rival.active) break;
  }
  assert.equal(state.rival.active, false);
  assert.equal(state.rival.aiState, 'idle');

  // 5. High-stakes rear-end check: refusing to swerve during overtake_ready clips rival
  const crashState = createInitialState(906, 0);
  startNewRun(crashState, 906);
  crashState.obstacles = [];
  crashState.distance = 385;
  stepSimulation(crashState, emptyInput(), 1 / 60);
  crashState.rival.aiState = 'overtake_ready';
  crashState.rival.overtakeWindowTimer = 3.0;
  crashState.rival.lane = 0;
  crashState.rival.targetLane = 0;
  crashState.rival.x = LANE_X[0];
  crashState.rival.z = -0.8;
  crashState.player.lane = 0;
  crashState.player.x = LANE_X[0];
  stepSimulation(crashState, emptyInput(), 1 / 60);
  assert.equal(crashState.pendingGameOverReason, 'collision', 'Expected staying in rival lane during pass to crash');

  // 6. Timeout escape transitions cleanly through escaped -> idle without crashing player
  state.rival.nextDuelDistance = state.distance - 1;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rival.active, true);
  state.rival.aiState = 'drafting';
  state.rival.timeRemaining = 0.005;
  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rival.aiState, 'escaped');
  assert.equal(state.pendingGameOverReason, null);
  assert.ok(state.events.some((e) => e.type === 'rival_escape'));
  for (let i = 0; i < 75; i++) {
    state.obstacles = [];
    stepSimulation(state, emptyInput(), 1 / 60);
    if (!state.rival.active) break;
  }
  assert.equal(state.rival.active, false);
  assert.equal(state.rival.aiState, 'idle');
});

test('procedural rival generator produces distinct rival bike profiles across encounters', () => {
  const first = generateProceduralRivalProfile(0, 2099);
  const second = generateProceduralRivalProfile(1, 2099);
  const third = generateProceduralRivalProfile(2, 2099);

  assert.notEqual(first.callsign, second.callsign);
  assert.notEqual(first.finVariant, second.finVariant);
  assert.notEqual(second.trimHex, third.trimHex);
  assert.ok(first.exhaustCount === 2 || first.exhaustCount === 3);
});

test('courier race mode spawns rival ahead, grants slipstream draft boost, and awards 1st place on crossing 1500m first', () => {
  const state = createInitialState(1001, 0);
  startNewRun(state, 1001, undefined, undefined, 'race');

  assert.equal(state.gameMode, 'race');
  assert.equal(state.race.tier, 'street');
  assert.equal(state.rival.active, true);
  assert.equal(state.rival.z, -8);
  assert.equal(state.race.rivalDistance, 8);
  assert.equal(state.race.targetDistance, 1500);
  assert.deepEqual(state.race.checkpointDistances, [500, 1000]);
  assert.ok(state.events.some((e) => e.type === 'rival_start'));

  // Align behind rival to verify drafting speed boost in race mode
  state.obstacles = [];
  state.rings = [];
  const baseRunSpeed = state.speed;
  for (let i = 0; i < 30; i++) {
    state.obstacles = [];
    state.player.x = state.rival.x;
    state.player.lane = state.rival.lane;
    stepSimulation(state, emptyInput(), 1 / 60);
  }
  assert.equal(state.rival.draftBoostActive, true);
  assert.ok(
    state.speed > baseRunSpeed + 4,
    `Expected race slipstream draft boost (${baseRunSpeed.toFixed(1)} -> ${state.speed.toFixed(1)})`,
  );

  // Advance player past 1500m ahead of rival -> should win race with Street Heat bounty ($95+)
  state.distance = 1499.8;
  state.race.rivalDistance = 1445;
  state.heat = 90;
  const earningsBeforeWin = state.earnings;
  stepSimulation(state, emptyInput(), 1 / 60);

  assert.equal(state.race.result, 'win');
  assert.ok(state.events.some((e) => e.type === 'race_win'));
  assert.ok(
    state.events.some((e) => e.type === 'dispatch' && e.label?.includes('FIRST PLACE')),
    'Expected CH-09 victory radio dispatch callout on race win',
  );
  assert.ok(
    state.earnings >= earningsBeforeWin + 95,
    `Expected >= $95 Street Heat victory bounty, got +${(state.earnings - earningsBeforeWin).toFixed(2)}`,
  );

  // Finish short celebration delay into gameover summary
  for (let i = 0; i < 60; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.phase === 'gameover') break;
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.lastSummary?.gameMode, 'race');
  assert.equal(state.lastSummary?.raceTier, 'street');
  assert.equal(state.lastSummary?.raceResult, 'win');
  assert.equal(state.lastSummary?.failureReason, null);
});

test('courier race mode ends in rival_finished loss when rival reaches drop-zone first', () => {
  const state = createInitialState(1002, 0);
  startNewRun(state, 1002, undefined, undefined, 'race');
  state.obstacles = [];
  state.rings = [];
  state.distance = 1420;
  state.race.rivalDistance = 1499.8;
  state.heat = 90;

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.race.result, 'loss');
  assert.ok(state.events.some((e) => e.type === 'race_loss'));
  assert.ok(
    state.events.some((e) => e.type === 'dispatch' && e.label?.includes("COULDN'T BEAT ME")),
    'Expected rival comms taunt dispatch on race loss',
  );

  for (let i = 0; i < 60; i++) {
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.phase === 'gameover') break;
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.lastSummary?.gameMode, 'race');
  assert.equal(state.lastSummary?.raceResult, 'loss');
  assert.equal(state.lastSummary?.failureReason, 'rival_finished');
});

test('courier race supports 3 circuit tiers (1500m, 2400m, 3500m) with scaled bounties', () => {
  const derbyState = createInitialState(1003, 0);
  startNewRun(derbyState, 1003, undefined, undefined, 'race', 'derby');
  assert.equal(derbyState.race.tier, 'derby');
  assert.equal(derbyState.race.targetDistance, 2400);
  assert.equal(derbyState.race.prizeBase, 185);
  assert.deepEqual(derbyState.race.checkpointDistances, [800, 1600]);

  derbyState.obstacles = [];
  derbyState.distance = 2399.8;
  derbyState.race.rivalDistance = 2340;
  const derbyBefore = derbyState.earnings;
  stepSimulation(derbyState, emptyInput(), 1 / 60);
  assert.equal(derbyState.race.result, 'win');
  assert.ok(derbyState.earnings >= derbyBefore + 185);

  const apexState = createInitialState(1004, 0);
  startNewRun(apexState, 1004, undefined, undefined, 'race', 'apex');
  assert.equal(apexState.race.tier, 'apex');
  assert.equal(apexState.race.targetDistance, 3500);
  assert.equal(apexState.race.prizeBase, 320);

  apexState.obstacles = [];
  apexState.distance = 3499.8;
  apexState.race.rivalDistance = 3410;
  const apexBefore = apexState.earnings;
  stepSimulation(apexState, emptyInput(), 1 / 60);
  assert.equal(apexState.race.result, 'win');
  assert.ok(apexState.earnings >= apexBefore + 320);
});

test('race rival collects boost rings & turbo pads, drafts behind player for slingshot, and resolves sector checkpoints', () => {
  const state = createInitialState(1005, 0);
  startNewRun(state, 1005, undefined, undefined, 'race', 'derby');
  state.obstacles = [];
  state.setPieces = [];
  state.rings = [
    {
      id: 9101,
      lane: state.rival.lane,
      x: state.rival.x,
      y: 1.3,
      z: state.rival.z - 0.5,
      radius: 1.55,
      collected: false,
    },
  ];
  state.race.rivalBoostTimer = 0;

  stepSimulation(state, emptyInput(), 1 / 60);
  assert.equal(state.rings[0].collected, true, 'Expected rival to collect Boost Ring in its lane');
  assert.ok(state.race.rivalBoostTimer >= 1.5, 'Expected rival boost timer after ring pickup');

  // Mutual slipstream: player leads closely in same lane -> rival charges wake and triggers slingshot
  state.obstacles = [];
  state.rings = [];
  state.distance = 450;
  state.race.rivalDistance = 442;
  state.rival.z = state.distance - state.race.rivalDistance;
  state.player.lane = 0;
  state.player.x = LANE_X[0];
  state.rival.lane = 0;
  state.rival.targetLane = 0;
  state.rival.x = LANE_X[0];
  state.rival.laneSwitchTimer = 10;
  state.race.rivalDraftCharge = 92;

  let slingshotFired = false;
  for (let i = 0; i < 30; i++) {
    state.obstacles = [];
    state.player.lane = 0;
    state.player.x = LANE_X[0];
    stepSimulation(state, emptyInput(), 1 / 60);
    if (state.events.some((e) => e.type === 'rival_slingshot')) {
      slingshotFired = true;
      break;
    }
  }
  assert.ok(slingshotFired, 'Expected rival drafting behind player to trigger rival_slingshot');

  // Sector 1 Checkpoint (800m on Derby): crossing ahead awards bonus, heat, and boost
  state.obstacles = [];
  state.distance = 799.8;
  state.race.rivalDistance = 760;
  state.race.nextCheckpointIndex = 0;
  state.heat = 50;
  const earnBeforeCp = state.earnings;
  stepSimulation(state, emptyInput(), 1 / 60);

  assert.equal(state.race.playerCheckpointsWon, 1);
  assert.equal(state.race.nextCheckpointIndex, 1);
  assert.ok(state.events.some((e) => e.type === 'race_checkpoint'));
  assert.ok(state.earnings > earnBeforeCp + 25, 'Expected Derby checkpoint cash bonus');
  assert.ok(state.heat >= 64, 'Expected +15% heat gain at checkpoint');
});

test('race rival never gets phantom boost when ahead and never outruns player during Sky Overdrive or Boost Ring', () => {
  // 1. Opening stretch: rival ahead by 8m must NOT get a rubber-band speed spike
  const startState = createInitialState(1010, 0);
  startNewRun(startState, 1010, undefined, undefined, 'race', 'street');
  startState.obstacles = [];
  startState.rings = [];
  startState.setPieces = [];
  for (let i = 0; i < 120; i++) {
    startState.obstacles = [];
    startState.rings = [];
    startState.setPieces = [];
    stepSimulation(startState, emptyInput(), 1 / 60);
  }
  assert.ok(
    startState.race.rivalSpeed <= startState.baseSpeed + 2.5,
    `Expected rival cruise speed near baseSpeed (${startState.baseSpeed.toFixed(1)}), got ${startState.race.rivalSpeed.toFixed(1)}`,
  );
  assert.ok(
    startState.race.leadMeters > -15,
    `Expected rival to stay within fair striking range early on, got lead ${startState.race.leadMeters.toFixed(1)}m`,
  );

  // 2. Sky Overdrive on Apex GP against Sprinter in final 25% + active surge: player MUST decisively pull ahead
  const skyState = createInitialState(1011, 0);
  startNewRun(skyState, 1011, undefined, undefined, 'race', 'apex');
  skyState.rival.archetype = 'sprinter';
  skyState.distance = 2700;
  skyState.race.rivalDistance = 2712; // player starts 12m behind
  skyState.race.rivalBoostTimer = 2.0;
  skyState.player.skyOverdriveTimer = 5.0;
  skyState.heat = 100;

  const initialLead = skyState.distance - skyState.race.rivalDistance;
  for (let i = 0; i < 180; i++) {
    skyState.obstacles = [];
    skyState.rings = [];
    skyState.setPieces = [];
    stepSimulation(skyState, emptyInput(), 1 / 60);
  }
  const finalLead = skyState.distance - skyState.race.rivalDistance;
  assert.ok(
    finalLead > initialLead + 25 && finalLead > 15,
    `Expected Sky Overdrive to blast past rival (initial ${initialLead.toFixed(1)}m -> final ${finalLead.toFixed(1)}m)`,
  );
  assert.ok(
    skyState.speed > skyState.race.rivalSpeed + 8,
    `Expected player Sky Overdrive speed (${skyState.speed.toFixed(1)}) >> rival speed (${skyState.race.rivalSpeed.toFixed(1)})`,
  );
});







