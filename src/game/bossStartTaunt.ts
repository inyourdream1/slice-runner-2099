// Cup Boss race-start rival taunt metadata & caption helpers.
// Pairs each boss's signature synthesized hijack intro sting with their real spoken .wav taunt clips
// in public/audio/ so race starts deliver clear spoken trash talk instead of synthetic gibberish.

import type { BossId } from './championship';
import { BOSS_CLIP_POOLS, RIVAL_VOICE_CAPTIONS, RadioClipId } from './radio';

export interface BossStartTauntSpec {
  bossId: BossId;
  stageNumber: 1 | 2 | 3;
  clipId: RadioClipId;
  callsign: string;
  channelTag: string;
  tauntLine: string;
  accent: 'emerald' | 'cyan' | 'gold';
}

interface BossCommsIdentity {
  bossId: BossId;
  stageNumber: 1 | 2 | 3;
  callsign: string;
  channelTag: string;
  accent: 'emerald' | 'cyan' | 'gold';
}

const BOSS_COMMS_IDENTITIES: Readonly<Record<BossId, BossCommsIdentity>> = {
  volt_viper: {
    bossId: 'volt_viper',
    stageNumber: 1,
    callsign: 'VOLT-VIPER',
    channelTag: 'HIJACKED COMMS · VOLT-VIPER',
    accent: 'emerald',
  },
  cryo_reaper: {
    bossId: 'cryo_reaper',
    stageNumber: 2,
    callsign: 'CRYO-REAPER',
    channelTag: 'FROST BAND · CRYO-REAPER',
    accent: 'cyan',
  },
  apex_shogun: {
    bossId: 'apex_shogun',
    stageNumber: 3,
    callsign: 'APEX-SHOGUN',
    channelTag: 'IMPERIAL FREQ · APEX-SHOGUN',
    accent: 'gold',
  },
};

/**
 * Strips the leading "[CALLSIGN] " bracket prefix from RIVAL_VOICE_CAPTIONS when displayed inside
 * the dedicated boss comms channel strip (which already renders the boss callsign header).
 */
export function formatBossTauntQuote(clipId: RadioClipId): string {
  const raw = RIVAL_VOICE_CAPTIONS[clipId] ?? '"YOU CAN\'T BEAT ME, ROOKIE!"';
  return raw.replace(/^\[[^\]]+\]\s*/, '');
}

export function getBossStartTauntSpec(
  bossId: BossId,
  clipId?: RadioClipId,
): BossStartTauntSpec {
  const identity = BOSS_COMMS_IDENTITIES[bossId] ?? BOSS_COMMS_IDENTITIES.volt_viper;
  const pool = BOSS_CLIP_POOLS[identity.bossId].taunt;
  const resolvedClipId = clipId && pool.includes(clipId) ? clipId : pool[0];
  return {
    bossId: identity.bossId,
    stageNumber: identity.stageNumber,
    clipId: resolvedClipId,
    callsign: identity.callsign,
    channelTag: identity.channelTag,
    tauntLine: formatBossTauntQuote(resolvedClipId),
    accent: identity.accent,
  };
}

export const BOSS_START_TAUNTS: Readonly<Record<BossId, BossStartTauntSpec>> = {
  volt_viper: getBossStartTauntSpec('volt_viper', BOSS_CLIP_POOLS.volt_viper.taunt[0]),
  cryo_reaper: getBossStartTauntSpec('cryo_reaper', BOSS_CLIP_POOLS.cryo_reaper.taunt[0]),
  apex_shogun: getBossStartTauntSpec('apex_shogun', BOSS_CLIP_POOLS.apex_shogun.taunt[0]),
};

export const BOSS_START_TAUNT_LIST: readonly BossStartTauntSpec[] = [
  BOSS_START_TAUNTS.volt_viper,
  BOSS_START_TAUNTS.cryo_reaper,
  BOSS_START_TAUNTS.apex_shogun,
];
