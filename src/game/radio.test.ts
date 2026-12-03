import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_IDS } from './championship';
import {
  BOSS_CLIP_POOLS,
  getClipBossId,
  getDuckedMusicGain,
  getVoiceCommsProfile,
  isBossVoiceClip,
  isGameOverVoiceClip,
  isRivalVoiceClip,
  MUSIC_BASE_GAIN,
  pickRivalVoiceClip,
  RADIO_CLIP_IDS,
  RADIO_CLIP_PATHS,
  RADIO_COOLDOWN_SECONDS,
  RadioVoiceScheduler,
  RIVAL_LOSE_CLIPS,
  RIVAL_TAUNT_CLIPS,
  RIVAL_VOICE_CAPTIONS,
  RIVAL_WIN_CLIPS,
  SAME_CLIP_COOLDOWN_SECONDS,
} from './radio';

test('all 34 radio wav clips (8 HQ + 8 rival + 18 boss) map cleanly to ./audio/ and exist as valid WAVs', () => {
  assert.equal(RADIO_CLIP_IDS.length, 34);
  assert.equal(RADIO_CLIP_PATHS.start, './audio/start.wav');
  assert.equal(RADIO_CLIP_PATHS.boost, './audio/boost.wav');
  assert.equal(RADIO_CLIP_PATHS.grind, './audio/grind.wav');
  assert.equal(RADIO_CLIP_PATHS.close_call, './audio/close_call.wav');
  assert.equal(RADIO_CLIP_PATHS.low_heat, './audio/low_heat.wav');
  assert.equal(RADIO_CLIP_PATHS.crash, './audio/crash.wav');
  assert.equal(RADIO_CLIP_PATHS.cold_pizza, './audio/cold_pizza.wav');
  assert.equal(RADIO_CLIP_PATHS.race_win, './audio/race_win.wav');
  for (const id of [...RIVAL_TAUNT_CLIPS, ...RIVAL_WIN_CLIPS, ...RIVAL_LOSE_CLIPS]) {
    assert.equal(RADIO_CLIP_PATHS[id], `./audio/${id}.wav`);
    assert.equal(isRivalVoiceClip(id), true);
    assert.equal(isBossVoiceClip(id), false);
    assert.equal(getClipBossId(id), null);
    assert.ok(RIVAL_VOICE_CAPTIONS[id], `Expected caption for ${id}`);
  }
  for (const bossId of BOSS_IDS) {
    const pools = BOSS_CLIP_POOLS[bossId];
    for (const id of [...pools.taunt, ...pools.win, ...pools.lose]) {
      assert.equal(RADIO_CLIP_PATHS[id], `./audio/${id}.wav`);
      assert.equal(isRivalVoiceClip(id), true);
      assert.equal(isBossVoiceClip(id), true);
      assert.equal(getClipBossId(id), bossId);
      assert.ok(RIVAL_VOICE_CAPTIONS[id], `Expected caption for ${id}`);
    }
  }
  for (const id of RADIO_CLIP_IDS) {
    const diskPath = path.resolve('public', RADIO_CLIP_PATHS[id].replace(/^\.\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `Missing audio file ${diskPath}`);
    const header = fs.readFileSync(diskPath).subarray(0, 4).toString('ascii');
    assert.equal(header, 'RIFF', `Invalid WAV header for ${diskPath}`);
  }
  assert.equal(isRivalVoiceClip('race_win'), false);
});

test('pickRivalVoiceClip randomizes across rival and per-boss pools without repeating the previous clip', () => {
  for (const prev of RIVAL_TAUNT_CLIPS) {
    for (const r of [0, 0.49, 0.99]) {
      const picked = pickRivalVoiceClip('taunt', prev, () => r);
      assert.ok(RIVAL_TAUNT_CLIPS.includes(picked));
      assert.notEqual(picked, prev);
    }
  }
  for (const prev of RIVAL_WIN_CLIPS) {
    const picked = pickRivalVoiceClip('win', prev, () => 0.5);
    assert.ok(RIVAL_WIN_CLIPS.includes(picked));
    assert.notEqual(picked, prev);
  }
  for (const prev of RIVAL_LOSE_CLIPS) {
    const picked = pickRivalVoiceClip('lose', prev, () => 0.25);
    assert.ok(RIVAL_LOSE_CLIPS.includes(picked));
    assert.notEqual(picked, prev);
  }
  for (const bossId of BOSS_IDS) {
    const pools = BOSS_CLIP_POOLS[bossId];
    for (const category of ['taunt', 'win', 'lose'] as const) {
      for (const prev of pools[category]) {
        const picked = pickRivalVoiceClip(category, prev, () => 0.4, bossId);
        assert.ok(pools[category].includes(picked));
        assert.notEqual(picked, prev);
      }
    }
  }
});

test('each boss has a distinct voice comms hardware profile from HQ and rival courier', () => {
  const hq = getVoiceCommsProfile('start');
  const rival = getVoiceCommsProfile('rival_taunt_1');
  const volt = getVoiceCommsProfile('boss_volt_taunt_1');
  const cryo = getVoiceCommsProfile('boss_cryo_taunt_1');
  const shogun = getVoiceCommsProfile('boss_shogun_taunt_1');

  assert.equal(hq.speaker, 'hq');
  assert.equal(rival.speaker, 'rival');
  assert.equal(volt.speaker, 'volt_viper');
  assert.equal(cryo.speaker, 'cryo_reaper');
  assert.equal(shogun.speaker, 'apex_shogun');

  const carrierFreqs = new Set([
    hq.carrierFreq,
    rival.carrierFreq,
    volt.carrierFreq,
    cryo.carrierFreq,
    shogun.carrierFreq,
  ]);
  assert.equal(carrierFreqs.size, 5, 'Expected distinct carrier frequencies per speaker');

  const openBeeps = new Set([
    hq.openBeepNotes.join(','),
    rival.openBeepNotes.join(','),
    volt.openBeepNotes.join(','),
    cryo.openBeepNotes.join(','),
    shogun.openBeepNotes.join(','),
  ]);
  assert.equal(openBeeps.size, 5, 'Expected distinct walkie roger-beeps per speaker');
});

test('radio voice scheduler enforces 2.5s cooldown and prevents overlap for normal clips and rival/boss taunts', () => {
  const sched = new RadioVoiceScheduler();

  assert.equal(sched.canPlay('start', 10.0, false), true);
  sched.markPlayed(10.0, 'start');

  // Blocked while active or inside 2.5s cooldown
  assert.equal(sched.canPlay('boost', 10.8, true), false);
  assert.equal(sched.canPlay('rival_taunt_1', 11.2, false), false);
  assert.equal(sched.canPlay('boss_volt_taunt_1', 11.2, false), false);
  assert.equal(sched.canPlay('boost', 12.4, false), false);

  // Allowed once >= 2.5s elapsed and no active voice playing
  assert.equal(sched.canPlay('boss_volt_taunt_1', 10.0 + RADIO_COOLDOWN_SECONDS, false), true);
  assert.equal(sched.canPlay('grind', 10.0 + RADIO_COOLDOWN_SECONDS + 0.5, true), false);
});

test('same voice clip cannot repeat spam back-to-back within SAME_CLIP_COOLDOWN_SECONDS', () => {
  const sched = new RadioVoiceScheduler();
  assert.equal(sched.canPlay('boost', 20.0, false), true);
  sched.markPlayed(20.0, 'boost');

  // Even after 2.5s global cooldown, repeating 'boost' is suppressed until 10s passes
  assert.equal(sched.canPlay('boost', 24.0, false), false);
  // Different clip is still allowed after 2.5s
  assert.equal(sched.canPlay('grind', 24.0, false), true);
  // Same clip allowed again once SAME_CLIP_COOLDOWN_SECONDS has elapsed
  assert.equal(sched.canPlay('boost', 20.0 + SAME_CLIP_COOLDOWN_SECONDS, false), true);
});

test('end-of-run, rival, and boss outcome voice clips always bypass cooldown and active playback', () => {
  const sched = new RadioVoiceScheduler();
  sched.markPlayed(25.0, 'boost');

  assert.equal(isGameOverVoiceClip('crash'), true);
  assert.equal(isGameOverVoiceClip('cold_pizza'), true);
  assert.equal(isGameOverVoiceClip('race_win'), true);
  assert.equal(isGameOverVoiceClip('rival_win_1'), true);
  assert.equal(isGameOverVoiceClip('rival_lose_2'), true);
  assert.equal(isGameOverVoiceClip('boss_volt_win_1'), true);
  assert.equal(isGameOverVoiceClip('boss_cryo_lose_1'), true);
  assert.equal(isGameOverVoiceClip('boss_shogun_win_2'), true);
  assert.equal(isGameOverVoiceClip('boss_shogun_lose_2'), true);
  assert.equal(isGameOverVoiceClip('rival_taunt_1'), false);
  assert.equal(isGameOverVoiceClip('boss_cryo_taunt_1'), false);
  assert.equal(isGameOverVoiceClip('low_heat'), false);

  // Even 0.1s after another clip while still playing, priority voice clips must play
  assert.equal(sched.canPlay('crash', 25.1, true), true);
  assert.equal(sched.canPlay('cold_pizza', 25.1, true), true);
  assert.equal(sched.canPlay('race_win', 25.1, true), true);
  assert.equal(sched.canPlay('rival_win_2', 25.1, true), true);
  assert.equal(sched.canPlay('boss_cryo_lose_1', 25.1, true), true);
  assert.equal(sched.canPlay('boss_shogun_win_1', 25.1, true), true);
});

test('background music smoothly ducks by ~40% during active radio voice playback', () => {
  const normal = getDuckedMusicGain(false);
  const ducked = getDuckedMusicGain(true);
  assert.equal(normal, MUSIC_BASE_GAIN);
  assert.ok(Math.abs(ducked / normal - 0.6) < 0.001, `Expected 40% reduction (0.6x), got ${ducked / normal}`);
});
