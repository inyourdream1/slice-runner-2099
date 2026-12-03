import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSS_IDS } from './championship';
import {
  BOOST_RING_VARIANTS,
  BOSS_SOUND_PROFILES,
  getBossSoundProfile,
  JUMP_VARIANTS,
  LANE_SWITCH_VARIANTS,
  MUSIC_BAR_PATTERNS,
  NEAR_MISS_VARIANTS,
  pickAntiRepeatIndex,
} from './soundVariations';

test('pickAntiRepeatIndex never selects the same sound variant twice in a row', () => {
  let prev = -1;
  for (let i = 0; i < 40; i++) {
    const next = pickAntiRepeatIndex(LANE_SWITCH_VARIANTS.length, prev, () => (i * 0.37) % 1);
    assert.ok(next >= 0 && next < LANE_SWITCH_VARIANTS.length);
    assert.notEqual(next, prev);
    prev = next;
  }
});

test('sound variation families stay cohesive around their signature pitch range', () => {
  for (const v of JUMP_VARIANTS) {
    assert.ok(v.startFreq >= 210 && v.startFreq <= 285);
    assert.ok(v.endFreq >= 700 && v.endFreq <= 860);
  }
  for (const v of NEAR_MISS_VARIANTS) {
    assert.ok(v.peakFreq > v.startFreq && v.endFreq < v.startFreq);
  }
  for (const chord of BOOST_RING_VARIANTS) {
    assert.equal(chord.length, 3);
    assert.ok(chord[0] < chord[1] && chord[1] < chord[2]);
  }
});

test('4-bar synthwave music progression provides distinct bars while preserving 16-step groove', () => {
  assert.equal(MUSIC_BAR_PATTERNS.length, 4);
  for (const bar of MUSIC_BAR_PATTERNS) {
    assert.equal(bar.bass.length, 16);
    assert.equal(bar.arp.length, 16);
  }
  assert.notDeepEqual(MUSIC_BAR_PATTERNS[0].arp, MUSIC_BAR_PATTERNS[1].arp);
  assert.notDeepEqual(MUSIC_BAR_PATTERNS[0].bass, MUSIC_BAR_PATTERNS[3].bass);
});

test('each Championship Cup boss has a distinct procedural sound profile', () => {
  const telegraphMods = new Set<number>();
  const attackNoises = new Set<number>();
  const humBases = new Set<number>();
  const cupFans = new Set<string>();

  for (const bossId of BOSS_IDS) {
    const p = getBossSoundProfile(bossId);
    assert.equal(p, BOSS_SOUND_PROFILES[bossId]);
    assert.ok(p.intro.chord.length >= 3);
    assert.ok(p.telegraph.shimmerFreqs.length >= 2);
    assert.ok(p.attack.secondaryFreqs.length >= 3);
    assert.ok(p.stagger.rewardChord.length >= 3);
    assert.ok(p.cupWin.notes.length >= 6);
    telegraphMods.add(p.telegraph.modRateHz);
    attackNoises.add(p.attack.noiseCenterFreq);
    humBases.add(p.proximityHum.baseFreq);
    cupFans.add(p.cupWin.notes.join(','));
  }

  assert.equal(telegraphMods.size, 3);
  assert.equal(attackNoises.size, 3);
  assert.equal(humBases.size, 3);
  assert.equal(cupFans.size, 3);
  // Cryo-Reaper sweeps downward into sub-zero chill while Volt-Viper & Apex-Shogun sweep upward
  assert.ok(BOSS_SOUND_PROFILES.cryo_reaper.telegraph.endFreq < BOSS_SOUND_PROFILES.cryo_reaper.telegraph.startFreq);
  assert.ok(BOSS_SOUND_PROFILES.volt_viper.telegraph.endFreq > BOSS_SOUND_PROFILES.volt_viper.telegraph.startFreq);
  assert.ok(BOSS_SOUND_PROFILES.apex_shogun.intro.subImpact);
  assert.ok(BOSS_SOUND_PROFILES.apex_shogun.stagger.lowClangFreq);
});
