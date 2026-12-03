import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIKE_SKINS,
  computePerkModifiers,
  createDefaultProgressionProfile,
  evaluateLiveMissionProgress,
  purchaseOrEquipSkin,
  purchasePerkUpgrade,
  sanitizeProgressionProfile,
  settleRunProgression,
} from './progression';

test('default progression profile initializes 3 distinct active missions and Neo-Crimson skin', () => {
  const profile = createDefaultProgressionProfile(125.5);
  assert.equal(profile.equippedSkin, 'crimson');
  assert.deepEqual(profile.unlockedSkins, ['crimson']);
  assert.equal(profile.highScore, 125.5);
  assert.equal(profile.missions.length, 3);
  const kinds = new Set(profile.missions.map((m) => m.kind));
  assert.equal(kinds.size, 3);
});

test('purchasing and equipping bike skins deducts tips once and rejects insufficient funds', () => {
  let profile = { ...createDefaultProgressionProfile(), tipBank: 100 };
  const targetSkin = BIKE_SKINS.find((s) => s.id === 'volt_cyan')!;

  const res = purchaseOrEquipSkin(profile, 'volt_cyan');
  assert.equal(res.purchased, true);
  assert.equal(res.equipped, true);
  assert.equal(res.profile.tipBank, 100 - targetSkin.cost);
  assert.equal(res.profile.equippedSkin, 'volt_cyan');

  // Re-equipping original skin costs $0
  const back = purchaseOrEquipSkin(res.profile, 'crimson');
  assert.equal(back.purchased, false);
  assert.equal(back.equipped, true);
  assert.equal(back.profile.tipBank, 100 - targetSkin.cost);

  // Insufficient balance rejects expensive skin
  const failed = purchaseOrEquipSkin(back.profile, 'acid_mint');
  assert.equal(failed.purchased, false);
  assert.equal(failed.equipped, false);
  assert.equal(failed.profile.equippedSkin, 'crimson');
});

test('purchasing perk upgrades advances tiers up to max 3 and computes simulation modifiers', () => {
  let profile = { ...createDefaultProgressionProfile(), tipBank: 1000 };

  for (let i = 0; i < 3; i++) {
    const res = purchasePerkUpgrade(profile, 'thermal_insulation');
    assert.equal(res.upgraded, true);
    profile = res.profile;
  }
  assert.equal(profile.perkLevels.thermal_insulation, 3);

  // Tier 4 does not exist
  const maxed = purchasePerkUpgrade(profile, 'thermal_insulation');
  assert.equal(maxed.upgraded, false);

  const mods = computePerkModifiers(profile.perkLevels);
  assert.equal(mods.heatDrainMultiplier, 0.76);
  assert.equal(mods.boostDurationBonus, 0);
});

test('settling a run banks earnings, pays completed missions, and rotates to non-duplicate contracts', () => {
  const profile = createDefaultProgressionProfile();
  const res = settleRunProgression(profile, 84.5, {
    coinsCollected: 20, // completes first default contract (18)
    ringsCollected: 2,  // partial progress on second contract (4)
    nearMisses: 1,
    grindDistance: 95,  // completes third default contract (80)
    distance: 420,
    hotStreakTime: 10,
  });

  assert.equal(res.settlement.completedMissions.length, 2);
  assert.equal(res.settlement.missionBonus, 40 + 50);
  assert.equal(res.settlement.runEarnings, 84.5);
  assert.equal(res.settlement.newTipBank, 84.5 + 90);
  assert.equal(res.nextProfile.highScore, 84.5);

  // Incomplete mission kept accumulated progress; completed ones replaced with unique kinds
  assert.equal(res.nextProfile.missions.length, 3);
  assert.equal(res.nextProfile.missions[1].progress, 2);
  const kinds = new Set(res.nextProfile.missions.map((m) => m.kind));
  assert.equal(kinds.size, 3);
});

test('evaluateLiveMissionProgress handles cumulative vs single-run missions and sanitizes corrupt data', () => {
  const sanitized = sanitizeProgressionProfile({ tipBank: -50, equippedSkin: 'invalid' }, 42);
  assert.equal(sanitized.tipBank, 0);
  assert.equal(sanitized.equippedSkin, 'crimson');
  assert.equal(sanitized.highScore, 42);

  const cumulative = {
    ...sanitized.missions[0],
    kind: 'coins_collected' as const,
    progress: 10,
    target: 18,
    isSingleRun: false,
  };
  assert.equal(
    evaluateLiveMissionProgress(cumulative, {
      coinsCollected: 5,
      ringsCollected: 0,
      nearMisses: 0,
      grindDistance: 0,
      distance: 0,
      hotStreakTime: 0,
    }),
    15,
  );

  const singleRun = {
    ...sanitized.missions[1],
    kind: 'single_run_distance' as const,
    progress: 0,
    target: 650,
    isSingleRun: true,
  };
  assert.equal(
    evaluateLiveMissionProgress(singleRun, {
      coinsCollected: 0,
      ringsCollected: 0,
      nearMisses: 0,
      grindDistance: 0,
      distance: 412.8,
      hotStreakTime: 0,
    }),
    412,
  );
});

test('new district, rival, and turbo pad contracts evaluate and settle properly', () => {
  let profile = createDefaultProgressionProfile();
  profile = {
    ...profile,
    missions: [
      {
        id: 'm_dist',
        kind: 'districts_crossed',
        title: 'Cross 2 City Districts',
        target: 2,
        progress: 0,
        reward: 55,
        tier: 1,
        isSingleRun: false,
      },
      {
        id: 'm_rival',
        kind: 'rivals_overtaken',
        title: 'Beat Rival Kuro-9 1 Time',
        target: 1,
        progress: 0,
        reward: 70,
        tier: 1,
        isSingleRun: false,
      },
      {
        id: 'm_pad',
        kind: 'turbo_pads_hit',
        title: 'Hit 4 Turbo Pads',
        target: 4,
        progress: 1,
        reward: 45,
        tier: 1,
        isSingleRun: false,
      },
    ],
  };

  const metrics = {
    coinsCollected: 0,
    ringsCollected: 0,
    nearMisses: 0,
    grindDistance: 0,
    distance: 950,
    hotStreakTime: 0,
    districtsCrossed: 2,
    rivalsOvertaken: 1,
    turboPadsHit: 2,
  };

  assert.equal(evaluateLiveMissionProgress(profile.missions[0], metrics), 2);
  assert.equal(evaluateLiveMissionProgress(profile.missions[1], metrics), 1);
  assert.equal(evaluateLiveMissionProgress(profile.missions[2], metrics), 3);

  const settled = settleRunProgression(profile, 120, metrics);
  assert.equal(settled.settlement.completedMissions.length, 2);
  assert.equal(settled.settlement.missionBonus, 55 + 70);
  assert.equal(settled.nextProfile.missions[2].progress, 3);
});

test('settleRunProgression records fastest race finish times per tier and sanitizes corrupt times', () => {
  const profile = createDefaultProgressionProfile();
  const win1 = settleRunProgression(
    profile,
    180,
    {
      coinsCollected: 5,
      ringsCollected: 1,
      nearMisses: 1,
      grindDistance: 0,
      distance: 1500,
      hotStreakTime: 10,
    },
    { tier: 'street', finishTime: 44.62 },
  );

  assert.equal(win1.nextProfile.raceWins, 1);
  assert.equal(win1.nextProfile.bestRaceTimes?.street, 44.62);

  // Slower time does not overwrite faster best time
  const win2 = settleRunProgression(
    win1.nextProfile,
    160,
    {
      coinsCollected: 3,
      ringsCollected: 1,
      nearMisses: 0,
      grindDistance: 0,
      distance: 1500,
      hotStreakTime: 8,
    },
    { tier: 'street', finishTime: 48.9 },
  );
  assert.equal(win2.nextProfile.raceWins, 2);
  assert.equal(win2.nextProfile.bestRaceTimes?.street, 44.62);

  // Faster time updates record; other tiers track independently
  const win3 = settleRunProgression(
    win2.nextProfile,
    310,
    {
      coinsCollected: 8,
      ringsCollected: 2,
      nearMisses: 2,
      grindDistance: 0,
      distance: 2400,
      hotStreakTime: 15,
    },
    { tier: 'derby', finishTime: 62.14 },
  );
  assert.equal(win3.nextProfile.bestRaceTimes?.derby, 62.14);

  const sanitized = sanitizeProgressionProfile({
    bestRaceTimes: { street: 41.5, derby: -10, invalid: 12 },
    raceWins: 4,
  });
  assert.equal(sanitized.bestRaceTimes?.street, 41.5);
  assert.equal(sanitized.bestRaceTimes?.derby, undefined);
  assert.equal(sanitized.raceWins, 4);
});

