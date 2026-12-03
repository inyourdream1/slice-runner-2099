import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOSS_CRYO_CHILL_DURATION,
  BOSS_TELEGRAPH_DURATION,
  CHAMPIONSHIP_STAGES,
  getBossStageConfig,
  getDefaultSelectedBoss,
  getNextBossStage,
  isBossStageUnlocked,
} from './championship';
import * as THREE from 'three';
import {
  applyBikeSkinToVespa,
  createHoverVespa,
} from './models';
import {
  BIKE_SKINS,
  createDefaultProgressionProfile,
  getSkinById,
  purchaseOrEquipSkin,
  sanitizeProgressionProfile,
  settleRunProgression,
} from './progression';
import { createInitialState, SimInput, startNewRun, stepSimulation } from './simulation';
import type { ProceduralTextureSet } from './textures';

const EMPTY_INPUT: SimInput = {
  leftPressed: false,
  rightPressed: false,
  jumpPressed: false,
  jumpHeld: false,
  downPressed: false,
  downHeld: false,
};

const ZERO_METRICS = {
  coinsCollected: 0,
  ringsCollected: 0,
  nearMisses: 0,
  grindDistance: 0,
  distance: 0,
  hotStreakTime: 0,
};

test('Championship Cup stage unlock progression & default selection', () => {
  assert.equal(CHAMPIONSHIP_STAGES.length, 3);
  assert.equal(isBossStageUnlocked('volt_viper', []), true);
  assert.equal(isBossStageUnlocked('cryo_reaper', []), false);
  assert.equal(isBossStageUnlocked('apex_shogun', []), false);
  assert.equal(getDefaultSelectedBoss([]), 'volt_viper');

  assert.equal(isBossStageUnlocked('cryo_reaper', ['volt_viper']), true);
  assert.equal(isBossStageUnlocked('apex_shogun', ['volt_viper']), false);
  assert.equal(getDefaultSelectedBoss(['volt_viper']), 'cryo_reaper');

  assert.equal(isBossStageUnlocked('apex_shogun', ['volt_viper', 'cryo_reaper']), true);
  assert.equal(getDefaultSelectedBoss(['volt_viper', 'cryo_reaper']), 'apex_shogun');
  assert.equal(
    getDefaultSelectedBoss(['volt_viper', 'cryo_reaper', 'apex_shogun']),
    'apex_shogun',
  );

  assert.equal(getNextBossStage('volt_viper')?.id, 'cryo_reaper');
  assert.equal(getNextBossStage('cryo_reaper')?.id, 'apex_shogun');
  assert.equal(getNextBossStage('apex_shogun'), null);
});

test('Boss Trophy skins cannot be bought with cash and auto-unlock on boss victory', () => {
  const base = createDefaultProgressionProfile();
  const wealthy = { ...base, tipBank: 9999 };

  // All 3 exclusive boss skins exist with bossUnlock metadata
  const bossSkins = BIKE_SKINS.filter((s) => s.bossUnlock);
  assert.equal(bossSkins.length, 3);

  // Attempting to purchase locked boss skins with cash is rejected
  for (const skin of bossSkins) {
    const attempt = purchaseOrEquipSkin(wealthy, skin.id);
    assert.equal(attempt.purchased, false);
    assert.equal(attempt.equipped, false);
    assert.equal(attempt.profile.unlockedSkins.includes(skin.id), false);
    assert.equal(attempt.profile.tipBank, 9999);
  }

  // Defeating VOLT-VIPER via settleRunProgression unlocks viper_volt & records trophy + best time
  const settled1 = settleRunProgression(wealthy, 240, ZERO_METRICS, undefined, {
    bossId: 'volt_viper',
    finishTime: 34.56,
  });
  assert.ok(settled1.settlement.cupWin);
  assert.equal(settled1.settlement.cupWin.bossId, 'volt_viper');
  assert.equal(settled1.settlement.cupWin.newlyDefeated, true);
  assert.equal(settled1.settlement.cupWin.isNewBestTime, true);
  assert.equal(settled1.settlement.cupWin.unlockedSkinId, 'viper_volt');
  assert.equal(settled1.nextProfile.cupDefeatedBosses?.includes('volt_viper'), true);
  assert.equal(settled1.nextProfile.unlockedSkins.includes('viper_volt'), true);
  assert.equal(settled1.nextProfile.equippedSkin, 'viper_volt');
  assert.equal(settled1.nextProfile.cupBestTimes?.volt_viper, 34.56);

  // Player can swap back to Crimson, and replaying Stage 1 does NOT overwrite their chosen skin
  const swappedBack = purchaseOrEquipSkin(settled1.nextProfile, 'crimson');
  assert.equal(swappedBack.equipped, true);
  assert.equal(swappedBack.profile.equippedSkin, 'crimson');

  const replayWin = settleRunProgression(swappedBack.profile, 220, ZERO_METRICS, undefined, {
    bossId: 'volt_viper',
    finishTime: 33.1,
  });
  assert.equal(replayWin.settlement.cupWin?.unlockedSkinId, null);
  assert.equal(replayWin.nextProfile.equippedSkin, 'crimson');

  // Re-equipping viper_volt from Garage costs $0
  const bankBeforeEquip = replayWin.nextProfile.tipBank;
  const equipped = purchaseOrEquipSkin(replayWin.nextProfile, 'viper_volt');
  assert.equal(equipped.purchased, false);
  assert.equal(equipped.equipped, true);
  assert.equal(equipped.profile.equippedSkin, 'viper_volt');
  assert.equal(equipped.profile.tipBank, bankBeforeEquip);

  // Legacy profile migration preserves equipped boss skin when cupDefeatedBosses backfills unlockedSkins
  const migrated = sanitizeProgressionProfile({
    version: 1,
    tipBank: 120,
    highScore: 300,
    unlockedSkins: ['crimson'],
    equippedSkin: 'viper_volt',
    cupDefeatedBosses: ['volt_viper', 'cryo_reaper'],
    cupBestTimes: { volt_viper: 32.1 },
  });
  assert.deepEqual(migrated.cupDefeatedBosses, ['volt_viper', 'cryo_reaper']);
  assert.equal(migrated.unlockedSkins.includes('viper_volt'), true);
  assert.equal(migrated.unlockedSkins.includes('frost_phantom'), true);
  assert.equal(migrated.unlockedSkins.includes('shogun_crown'), false);
  assert.equal(migrated.equippedSkin, 'viper_volt');
  assert.equal(migrated.cupBestTimes?.volt_viper, 32.1);
});

test('applyBikeSkinToVespa toggles Boss Trophy armor/crown and updates trim & rider glow materials', () => {
  const stubTextures = {
    contactShadow: new THREE.Texture(),
    cyanUnderglow: new THREE.Texture(),
  } as unknown as ProceduralTextureSet;
  const rig = createHoverVespa(stubTextures);

  assert.equal(rig.bossTrophyGroup.visible, false);

  applyBikeSkinToVespa(rig, 'viper_volt');
  assert.equal(rig.bossTrophyGroup.visible, true);
  assert.equal(rig.chassisTrimMat.color.getHex(), getSkinById('viper_volt').trimHex);
  assert.equal(rig.riderPrimaryGlowMat.color.getHex(), getSkinById('viper_volt').trimHex);
  assert.equal(rig.riderSecondaryGlowMat.color.getHex(), getSkinById('viper_volt').glowHex);

  applyBikeSkinToVespa(rig, 'shogun_crown');
  assert.equal(rig.bossTrophyGroup.visible, true);
  assert.equal(rig.chassisPaintMat.color.getHex(), getSkinById('shogun_crown').chassisHex);
  assert.equal(rig.helmetMat.color.getHex(), getSkinById('shogun_crown').helmetHex);

  applyBikeSkinToVespa(rig, 'volt_cyan');
  assert.equal(rig.bossTrophyGroup.visible, false);
  assert.equal(rig.chassisPaintMat.color.getHex(), getSkinById('volt_cyan').chassisHex);

  applyBikeSkinToVespa(rig, 'crimson');
  assert.equal(rig.bossTrophyGroup.visible, false);
  assert.equal(rig.riderPrimaryGlowMat.color.getHex(), 0xff3b8d);
  assert.equal(rig.riderSecondaryGlowMat.color.getHex(), 0x3bf7ff);
});

test('Stage 1 VOLT-VIPER emits boss_intro, telegraphs 1.2s, and leaves >= 1 open lane on Arc-Wave Barrier', () => {
  const state = createInitialState(0);
  startNewRun(state, 4242, undefined, undefined, 'cup', 'street', 'volt_viper');

  assert.equal(state.gameMode, 'cup');
  assert.equal(state.boss.active, true);
  assert.equal(state.boss.bossId, 'volt_viper');
  assert.equal(state.race.targetDistance, getBossStageConfig('volt_viper').distance);
  assert.equal(state.events.some((e) => e.type === 'boss_intro'), true);

  // Advance past launch grace to trigger telegraph & ability discharge without colliding
  state.runTime = 3.0;
  state.boss.abilityCooldown = 0.2;
  state.obstacles = [];
  let sawTelegraph = false;
  let sawAttack = false;
  let spawnedWaveZ: number | null = null;

  for (let i = 0; i < 60; i++) {
    state.player.invulnTimer = 2;
    state.heat = 100;
    stepSimulation(state, EMPTY_INPUT, 0.05);
    if (state.events.some((e) => e.type === 'boss_telegraph')) {
      sawTelegraph = true;
      assert.equal(state.boss.abilityState, 'telegraphing');
      assert.ok(state.boss.telegraphTimer > BOSS_TELEGRAPH_DURATION - 0.12);
    }
    if (state.events.some((e) => e.type === 'boss_attack')) {
      sawAttack = true;
      const arcGates = state.obstacles.filter((o) => o.kind === 'laser_gate_low');
      assert.ok(arcGates.length >= 1 && arcGates.length <= 2, 'Arc-Wave spawns 1-2 gates');
      // Group by Z to ensure at least 1 of the 3 lanes (-1, 0, 1) is always open
      spawnedWaveZ = arcGates[arcGates.length - 1].z;
      const sameWaveLanes = new Set(
        arcGates.filter((g) => Math.abs(g.z - spawnedWaveZ!) < 2).map((g) => g.lane),
      );
      assert.ok(sameWaveLanes.size <= 2, 'At least one highway lane must remain open');
      break;
    }
  }

  assert.equal(sawTelegraph, true, 'Expected boss_telegraph event');
  assert.equal(sawAttack, true, 'Expected boss_attack event');
});

test('Stage 2 CRYO-REAPER deploys sweeper_drone + Cryo Chill wave that increases unboosted heat drain', () => {
  const state = createInitialState(0);
  startNewRun(state, 5150, undefined, undefined, 'cup', 'street', 'cryo_reaper');

  assert.equal(state.boss.bossId, 'cryo_reaper');
  assert.equal(state.boss.abilityKind, 'cryo_barrage');

  state.runTime = 3.0;
  state.boss.abilityCooldown = 0.1;
  state.obstacles = [];
  let fired = false;

  for (let i = 0; i < 60; i++) {
    state.player.invulnTimer = 2;
    stepSimulation(state, EMPTY_INPUT, 0.05);
    if (state.events.some((e) => e.type === 'boss_attack')) {
      fired = true;
      break;
    }
  }

  assert.equal(fired, true, 'Cryo-Reaper should fire Cryo-Drone Barrage');
  assert.ok(
    state.boss.thermalChillTimer > BOSS_CRYO_CHILL_DURATION - 0.2,
    'Cryo Chill timer should be active',
  );
  assert.equal(
    state.obstacles.some((o) => o.kind === 'sweeper_drone'),
    true,
    'Cryo-Drone Barrage should deploy a patrolling sweeper_drone',
  );

  // Measure heat drain during Cryo Chill vs normal
  state.heat = 90;
  state.player.boostTimer = 0;
  state.player.skyOverdriveTimer = 0;
  state.rival.draftBoostActive = false;
  state.obstacles = [];
  stepSimulation(state, EMPTY_INPUT, 0.1);
  const chilledLoss = 90 - state.heat;

  state.boss.thermalChillTimer = 0;
  state.heat = 90;
  stepSimulation(state, EMPTY_INPUT, 0.1);
  const normalLoss = 90 - state.heat;

  assert.ok(
    chilledLoss > normalLoss * 1.25,
    `Expected Cryo Chill heat loss (${chilledLoss}) to exceed normal (${normalLoss})`,
  );
});

test('Boss Stagger interrupts telegraphing, slows boss, restores heat, and awards bonus', () => {
  const state = createInitialState(0);
  startNewRun(state, 7777, undefined, undefined, 'cup', 'street', 'volt_viper');

  // Place player just behind boss while boss is telegraphing and player is boosted
  state.distance = 300;
  state.race.rivalDistance = 300.3;
  state.race.leadMeters = -0.3;
  state.boss.abilityState = 'telegraphing';
  state.boss.telegraphTimer = 0.8;
  state.boss.thermalChillTimer = 3.0;
  state.player.boostTimer = 1.5;
  state.player.invulnTimer = 2.0;
  state.heat = 60;
  state.obstacles = [];

  const earningsBefore = state.earnings;
  let staggered = false;
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, EMPTY_INPUT, 0.05);
    if (state.events.some((e) => e.type === 'boss_stagger')) {
      staggered = true;
      break;
    }
  }

  assert.equal(staggered, true, 'Boost-passing a boss should trigger boss_stagger');
  assert.equal(state.boss.abilityState, 'staggered');
  assert.equal(state.boss.staggersLanded, 1);
  assert.equal(state.boss.thermalChillTimer, 0, 'Stagger should clear Cryo Chill');
  assert.ok(state.heat > 75, 'Stagger should restore pizza heat');
  assert.ok(state.earnings > earningsBefore + 20, 'Stagger should award cash bonus');
});

test('Stage 3 APEX-SHOGUN speed fairness: never outruns Sky Overdrive or Boost Ring and resolves cup_win', () => {
  const state = createInitialState(0);
  startNewRun(state, 9999, undefined, undefined, 'cup', 'street', 'apex_shogun');

  // Verify Sky Overdrive guarantees player strictly faster than Stage 3 Boss
  state.distance = 600;
  state.race.rivalDistance = 605;
  state.player.skyOverdriveTimer = 3.0;
  state.player.invulnTimer = 5.0;
  state.obstacles = [];
  for (let i = 0; i < 10; i++) {
    stepSimulation(state, EMPTY_INPUT, 0.05);
  }
  assert.ok(
    state.speed > state.race.rivalSpeed + 4,
    `Sky Overdrive speed (${state.speed}) must clearly beat APEX-SHOGUN (${state.race.rivalSpeed})`,
  );

  // Verify Boost Ring overdrive also beats Stage 3 Boss
  state.player.skyOverdriveTimer = 0;
  state.player.boostTimer = 2.0;
  for (let i = 0; i < 10; i++) {
    stepSimulation(state, EMPTY_INPUT, 0.05);
  }
  assert.ok(
    state.speed > state.race.rivalSpeed + 2,
    `Boost speed (${state.speed}) must clearly beat APEX-SHOGUN (${state.race.rivalSpeed})`,
  );

  // Verify Stage 3 Overclock Split-Phase spawns EMP gates leaving >= 1 open lane
  state.runTime = 3.0;
  state.boss.abilityState = 'idle';
  state.boss.abilityCooldown = 0.05;
  state.obstacles = [];
  let firedShogun = false;
  for (let i = 0; i < 50; i++) {
    state.player.invulnTimer = 2.0;
    state.heat = 100;
    stepSimulation(state, EMPTY_INPUT, 0.05);
    if (state.events.some((e) => e.type === 'boss_attack')) {
      firedShogun = true;
      const empGates = state.obstacles.filter(
        (o) => o.kind === 'laser_gate_low' || o.kind === 'laser_gate_high',
      );
      assert.ok(empGates.length >= 1 && empGates.length <= 2, 'Overclock Split spawns 1-2 EMP gates');
      break;
    }
  }
  assert.equal(firedShogun, true, 'APEX-SHOGUN should discharge Overclock Split-Phase');

  // Verify crossing the finish line first emits cup_win and populates cup summary
  state.distance = state.race.targetDistance - 2;
  state.race.rivalDistance = state.race.targetDistance - 45;
  state.player.invulnTimer = 2.0;
  state.obstacles = [];
  stepSimulation(state, EMPTY_INPUT, 0.1);
  assert.equal(state.events.some((e) => e.type === 'cup_win'), true);
  assert.equal(state.race.result, 'win');
  for (let i = 0; i < 20 && state.phase === 'playing'; i++) {
    stepSimulation(state, EMPTY_INPUT, 0.1);
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.lastSummary?.cupBossId, 'apex_shogun');
  assert.equal(state.lastSummary?.cupTrophyName, 'GOLD CHAMPIONSHIP');
  assert.equal(state.lastSummary?.cupRewardSkinId, 'shogun_crown');
});
