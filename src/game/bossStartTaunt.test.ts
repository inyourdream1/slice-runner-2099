import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BOSS_START_TAUNT_LIST,
  BOSS_START_TAUNTS,
  formatBossTauntQuote,
  getBossStartTauntSpec,
} from './bossStartTaunt';
import { BOSS_IDS } from './championship';
import {
  BOSS_CLIP_POOLS,
  getVoiceCommsProfile,
  RADIO_CLIP_PATHS,
  RIVAL_VOICE_CAPTIONS,
} from './radio';
import { createInitialState, startNewRun } from './simulation';

test('all 3 Championship Cup bosses map to real spoken WAV taunt clips, unique channels, and matching captions', () => {
  assert.equal(BOSS_START_TAUNT_LIST.length, 3);
  const clipIds = new Set<string>();
  const channels = new Set<string>();
  const accents = new Set<string>();
  const carriers = new Set<number>();

  for (const bossId of BOSS_IDS) {
    const spec = getBossStartTauntSpec(bossId);
    assert.deepEqual(spec, BOSS_START_TAUNTS[bossId]);
    assert.equal(spec.bossId, bossId);
    assert.ok(BOSS_CLIP_POOLS[bossId].taunt.includes(spec.clipId));

    // Verify every spoken taunt clip in the boss pool exists on disk as a valid RIFF WAV
    for (const clipId of BOSS_CLIP_POOLS[bossId].taunt) {
      const diskPath = path.resolve('public', RADIO_CLIP_PATHS[clipId].replace(/^\.\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing spoken taunt WAV ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
      assert.ok(buf.byteLength > 50_000, `Spoken taunt WAV too small: ${diskPath}`);

      const customSpec = getBossStartTauntSpec(bossId, clipId);
      assert.equal(customSpec.clipId, clipId);
      assert.equal(customSpec.tauntLine, formatBossTauntQuote(clipId));
      assert.ok(
        (RIVAL_VOICE_CAPTIONS[clipId] ?? '').includes(customSpec.tauntLine),
        `Caption mismatch for ${clipId}`,
      );
    }

    const comms = getVoiceCommsProfile(spec.clipId);
    clipIds.add(spec.clipId);
    channels.add(spec.channelTag);
    accents.add(spec.accent);
    carriers.add(comms.carrierFreq);
  }

  assert.equal(clipIds.size, 3);
  assert.equal(channels.size, 3);
  assert.equal(accents.size, 3);
  assert.equal(carriers.size, 3);
});

test('starting each Cup stage emits boss_intro and that boss unique hijacked comms taunt dispatch', () => {
  for (const bossId of BOSS_IDS) {
    const state = createInitialState(0);
    startNewRun(state, 9001, undefined, undefined, 'cup', 'street', bossId);
    const expected = getBossStartTauntSpec(bossId);

    const introEv = state.events.find((e) => e.type === 'boss_intro');
    const dispatchEv = state.events.find((e) => e.type === 'dispatch');
    assert.ok(introEv, `Expected boss_intro event for ${bossId}`);
    assert.ok(dispatchEv, `Expected dispatch event for ${bossId}`);
    assert.equal(dispatchEv.channel, expected.channelTag);
    assert.equal(dispatchEv.label, expected.tauntLine);
    assert.equal(dispatchEv.accent, expected.accent);
  }

  // Non-Cup race mode stays on standard HQ dispatch without hijacking a boss channel
  const raceState = createInitialState(0);
  startNewRun(raceState, 9001, undefined, undefined, 'race', 'street');
  const raceDispatch = raceState.events.find((e) => e.type === 'dispatch');
  assert.ok(raceDispatch);
  assert.equal(raceDispatch.channel, undefined);
});
