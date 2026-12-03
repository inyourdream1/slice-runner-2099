// Pure radio dispatch voice scheduler & constants for SLICE RUNNER 2099
// Zero runtime API calls or speechSynthesis — uses local pre-generated public/audio/*.wav files.

import type { BossId } from './championship';

export type RadioClipId =
  | 'start'
  | 'boost'
  | 'grind'
  | 'close_call'
  | 'low_heat'
  | 'crash'
  | 'cold_pizza'
  | 'race_win'
  | 'rival_taunt_1'
  | 'rival_taunt_2'
  | 'rival_taunt_3'
  | 'rival_win_1'
  | 'rival_win_2'
  | 'rival_win_3'
  | 'rival_lose_1'
  | 'rival_lose_2'
  | 'boss_volt_taunt_1'
  | 'boss_volt_taunt_2'
  | 'boss_volt_win_1'
  | 'boss_volt_win_2'
  | 'boss_volt_lose_1'
  | 'boss_volt_lose_2'
  | 'boss_cryo_taunt_1'
  | 'boss_cryo_taunt_2'
  | 'boss_cryo_win_1'
  | 'boss_cryo_win_2'
  | 'boss_cryo_lose_1'
  | 'boss_cryo_lose_2'
  | 'boss_shogun_taunt_1'
  | 'boss_shogun_taunt_2'
  | 'boss_shogun_win_1'
  | 'boss_shogun_win_2'
  | 'boss_shogun_lose_1'
  | 'boss_shogun_lose_2';

export type RivalVoiceCategory = 'taunt' | 'win' | 'lose';
export type VoiceSpeakerId = 'hq' | 'rival' | BossId;

export interface VoiceCommsProfile {
  speaker: VoiceSpeakerId;
  playbackRate: number;
  bandpassFreq: number;
  bandpassQ: number;
  presenceFreq: number;
  carrierFreq: number;
  openBeepNotes: readonly [number, number];
  closeBeepNotes: readonly [number, number];
}

export const RIVAL_TAUNT_CLIPS: readonly RadioClipId[] = [
  'rival_taunt_1',
  'rival_taunt_2',
  'rival_taunt_3',
] as const;

export const RIVAL_WIN_CLIPS: readonly RadioClipId[] = [
  'rival_win_1',
  'rival_win_2',
  'rival_win_3',
] as const;

export const RIVAL_LOSE_CLIPS: readonly RadioClipId[] = [
  'rival_lose_1',
  'rival_lose_2',
] as const;

export const RIVAL_CLIP_POOLS: Readonly<Record<RivalVoiceCategory, readonly RadioClipId[]>> = {
  taunt: RIVAL_TAUNT_CLIPS,
  win: RIVAL_WIN_CLIPS,
  lose: RIVAL_LOSE_CLIPS,
};

export const BOSS_CLIP_POOLS: Readonly<
  Record<BossId, Readonly<Record<RivalVoiceCategory, readonly RadioClipId[]>>>
> = {
  volt_viper: {
    taunt: ['boss_volt_taunt_1', 'boss_volt_taunt_2'],
    win: ['boss_volt_win_1', 'boss_volt_win_2'],
    lose: ['boss_volt_lose_1', 'boss_volt_lose_2'],
  },
  cryo_reaper: {
    taunt: ['boss_cryo_taunt_1', 'boss_cryo_taunt_2'],
    win: ['boss_cryo_win_1', 'boss_cryo_win_2'],
    lose: ['boss_cryo_lose_1', 'boss_cryo_lose_2'],
  },
  apex_shogun: {
    taunt: ['boss_shogun_taunt_1', 'boss_shogun_taunt_2'],
    win: ['boss_shogun_win_1', 'boss_shogun_win_2'],
    lose: ['boss_shogun_lose_1', 'boss_shogun_lose_2'],
  },
};

export const VOICE_COMMS_PROFILES: Readonly<Record<VoiceSpeakerId, VoiceCommsProfile>> = {
  hq: {
    speaker: 'hq',
    playbackRate: 1.08,
    bandpassFreq: 1400,
    bandpassQ: 1.25,
    presenceFreq: 2150,
    carrierFreq: 1850,
    openBeepNotes: [1174.66, 1760.0],
    closeBeepNotes: [1318.51, 880.0],
  },
  rival: {
    speaker: 'rival',
    playbackRate: 1.04,
    bandpassFreq: 1480,
    bandpassQ: 1.35,
    presenceFreq: 2250,
    carrierFreq: 1950,
    openBeepNotes: [1046.5, 1479.98],
    closeBeepNotes: [1174.66, 783.99],
  },
  volt_viper: {
    speaker: 'volt_viper',
    playbackRate: 1.03,
    bandpassFreq: 1780,
    bandpassQ: 1.05,
    presenceFreq: 2650,
    carrierFreq: 2450,
    openBeepNotes: [1567.98, 2349.32],
    closeBeepNotes: [1975.53, 1318.51],
  },
  cryo_reaper: {
    speaker: 'cryo_reaper',
    playbackRate: 0.99,
    bandpassFreq: 1520,
    bandpassQ: 1.1,
    presenceFreq: 2900,
    carrierFreq: 2750,
    openBeepNotes: [1760.0, 1174.66],
    closeBeepNotes: [1318.51, 783.99],
  },
  apex_shogun: {
    speaker: 'apex_shogun',
    playbackRate: 0.97,
    bandpassFreq: 1180,
    bandpassQ: 0.95,
    presenceFreq: 1850,
    carrierFreq: 1320,
    openBeepNotes: [587.33, 880.0],
    closeBeepNotes: [659.25, 440.0],
  },
};

export const RADIO_CLIP_IDS: readonly RadioClipId[] = [
  'start',
  'boost',
  'grind',
  'close_call',
  'low_heat',
  'crash',
  'cold_pizza',
  'race_win',
  'rival_taunt_1',
  'rival_taunt_2',
  'rival_taunt_3',
  'rival_win_1',
  'rival_win_2',
  'rival_win_3',
  'rival_lose_1',
  'rival_lose_2',
  'boss_volt_taunt_1',
  'boss_volt_taunt_2',
  'boss_volt_win_1',
  'boss_volt_win_2',
  'boss_volt_lose_1',
  'boss_volt_lose_2',
  'boss_cryo_taunt_1',
  'boss_cryo_taunt_2',
  'boss_cryo_win_1',
  'boss_cryo_win_2',
  'boss_cryo_lose_1',
  'boss_cryo_lose_2',
  'boss_shogun_taunt_1',
  'boss_shogun_taunt_2',
  'boss_shogun_win_1',
  'boss_shogun_win_2',
  'boss_shogun_lose_1',
  'boss_shogun_lose_2',
] as const;

export const RADIO_CLIP_PATHS: Readonly<Record<RadioClipId, string>> = {
  start: './audio/start.wav',
  boost: './audio/boost.wav',
  grind: './audio/grind.wav',
  close_call: './audio/close_call.wav',
  low_heat: './audio/low_heat.wav',
  crash: './audio/crash.wav',
  cold_pizza: './audio/cold_pizza.wav',
  race_win: './audio/race_win.wav',
  rival_taunt_1: './audio/rival_taunt_1.wav',
  rival_taunt_2: './audio/rival_taunt_2.wav',
  rival_taunt_3: './audio/rival_taunt_3.wav',
  rival_win_1: './audio/rival_win_1.wav',
  rival_win_2: './audio/rival_win_2.wav',
  rival_win_3: './audio/rival_win_3.wav',
  rival_lose_1: './audio/rival_lose_1.wav',
  rival_lose_2: './audio/rival_lose_2.wav',
  boss_volt_taunt_1: './audio/boss_volt_taunt_1.wav',
  boss_volt_taunt_2: './audio/boss_volt_taunt_2.wav',
  boss_volt_win_1: './audio/boss_volt_win_1.wav',
  boss_volt_win_2: './audio/boss_volt_win_2.wav',
  boss_volt_lose_1: './audio/boss_volt_lose_1.wav',
  boss_volt_lose_2: './audio/boss_volt_lose_2.wav',
  boss_cryo_taunt_1: './audio/boss_cryo_taunt_1.wav',
  boss_cryo_taunt_2: './audio/boss_cryo_taunt_2.wav',
  boss_cryo_win_1: './audio/boss_cryo_win_1.wav',
  boss_cryo_win_2: './audio/boss_cryo_win_2.wav',
  boss_cryo_lose_1: './audio/boss_cryo_lose_1.wav',
  boss_cryo_lose_2: './audio/boss_cryo_lose_2.wav',
  boss_shogun_taunt_1: './audio/boss_shogun_taunt_1.wav',
  boss_shogun_taunt_2: './audio/boss_shogun_taunt_2.wav',
  boss_shogun_win_1: './audio/boss_shogun_win_1.wav',
  boss_shogun_win_2: './audio/boss_shogun_win_2.wav',
  boss_shogun_lose_1: './audio/boss_shogun_lose_1.wav',
  boss_shogun_lose_2: './audio/boss_shogun_lose_2.wav',
};

export const RIVAL_VOICE_CAPTIONS: Readonly<Partial<Record<RadioClipId, string>>> = {
  rival_taunt_1: '"YOU CAN\'T BEAT ME, ROOKIE! EAT MY NEON DUST!"',
  rival_taunt_2: '"TOO SLOW! THAT PIE\'S GONNA FREEZE BEFORE YOU CATCH ME!"',
  rival_taunt_3: '"OUTTA MY LANE! YOU CAN\'T TOUCH MY SPEED!"',
  rival_win_1: '"HAH! TOLD YOU YOU COULDN\'T BEAT ME! BETTER LUCK NEXT SHIFT!"',
  rival_win_2: '"FIRST TO THE DROP! EASY MONEY, ROOKIE!"',
  rival_win_3: '"MY TIP, MY TURF! YOU NEVER STOOD A CHANCE!"',
  rival_lose_1: '"NO WAY! YOU ACTUALLY BEAT ME?!"',
  rival_lose_2: '"TCH, LUCKY BOOST! NEXT SECTOR IS MINE!"',
  boss_volt_taunt_1: '[VOLT-VIPER] "YOU CAN\'T BEAT ME, ROOKIE! EAT MY NEON DUST!"',
  boss_volt_taunt_2: '[VOLT-VIPER] "OUTTA MY LANE! YOU CAN\'T TOUCH MY SPEED!"',
  boss_volt_win_1: '[VOLT-VIPER] "FIRST TO THE DROP! EASY MONEY, ROOKIE!"',
  boss_volt_win_2: '[VOLT-VIPER] "HAH! TOLD YOU YOU COULDN\'T BEAT ME!"',
  boss_volt_lose_1: '[VOLT-VIPER] "NO WAY! YOU ACTUALLY BEAT ME?!"',
  boss_volt_lose_2: '[VOLT-VIPER] "TCH, LUCKY BOOST! NEXT SECTOR IS MINE!"',
  boss_cryo_taunt_1: '[CRYO-REAPER] "TOO SLOW! THAT PIE\'S GONNA FREEZE BEFORE YOU CATCH ME!"',
  boss_cryo_taunt_2: '[CRYO-REAPER] "OUTTA MY LANE! YOU CAN\'T TOUCH MY SPEED!"',
  boss_cryo_win_1: '[CRYO-REAPER] "TOLD YOU YOU COULDN\'T BEAT ME! BETTER LUCK NEXT SHIFT!"',
  boss_cryo_win_2: '[CRYO-REAPER] "MY TIP, MY TURF! YOU NEVER STOOD A CHANCE!"',
  boss_cryo_lose_1: '[CRYO-REAPER] "NO WAY! YOU ACTUALLY BEAT ME?!"',
  boss_cryo_lose_2: '[CRYO-REAPER] "TCH, LUCKY BOOST! NEXT SECTOR IS MINE!"',
  boss_shogun_taunt_1: '[APEX-SHOGUN] "OUTTA MY LANE! YOU CAN\'T TOUCH MY SPEED!"',
  boss_shogun_taunt_2: '[APEX-SHOGUN] "YOU CAN\'T BEAT ME, ROOKIE! EAT MY NEON DUST!"',
  boss_shogun_win_1: '[APEX-SHOGUN] "MY TIP, MY TURF! YOU NEVER STOOD A CHANCE!"',
  boss_shogun_win_2: '[APEX-SHOGUN] "FIRST TO THE DROP! EASY MONEY, ROOKIE!"',
  boss_shogun_lose_1: '[APEX-SHOGUN] "TCH, LUCKY BOOST! NEXT SECTOR IS MINE!"',
  boss_shogun_lose_2: '[APEX-SHOGUN] "NO WAY! YOU ACTUALLY BEAT ME?!"',
};

export const RADIO_COOLDOWN_SECONDS = 2.5;
export const SAME_CLIP_COOLDOWN_SECONDS = 10.0;
export const MUSIC_BASE_GAIN = 0.42;
export const MUSIC_DUCK_FACTOR = 0.6; // ~40% music volume reduction while voice clip plays

export function getClipBossId(id: RadioClipId): BossId | null {
  if (id.startsWith('boss_volt_')) return 'volt_viper';
  if (id.startsWith('boss_cryo_')) return 'cryo_reaper';
  if (id.startsWith('boss_shogun_')) return 'apex_shogun';
  return null;
}

export function isBossVoiceClip(id: RadioClipId): boolean {
  return id.startsWith('boss_');
}

export function isRivalVoiceClip(id: RadioClipId): boolean {
  return id.startsWith('rival_') || id.startsWith('boss_');
}

export function getVoiceCommsProfile(id: RadioClipId): VoiceCommsProfile {
  const bossId = getClipBossId(id);
  if (bossId) return VOICE_COMMS_PROFILES[bossId];
  if (id.startsWith('rival_')) return VOICE_COMMS_PROFILES.rival;
  return VOICE_COMMS_PROFILES.hq;
}

export function isGameOverVoiceClip(id: RadioClipId): boolean {
  return (
    id === 'crash' ||
    id === 'cold_pizza' ||
    id === 'race_win' ||
    ((id.startsWith('rival_') || id.startsWith('boss_')) &&
      (id.includes('_win_') || id.includes('_lose_')))
  );
}

export function pickRivalVoiceClip(
  category: RivalVoiceCategory,
  lastClip: RadioClipId | null,
  rng: () => number = Math.random,
  bossId?: BossId | null,
): RadioClipId {
  const pool = bossId ? BOSS_CLIP_POOLS[bossId][category] : RIVAL_CLIP_POOLS[category];
  if (pool.length <= 1) {
    return pool[0];
  }
  const candidates = lastClip ? pool.filter((clip) => clip !== lastClip) : pool;
  const activePool = candidates.length > 0 ? candidates : pool;
  const index = Math.min(activePool.length - 1, Math.floor(Math.max(0, rng()) * activePool.length));
  return activePool[index];
}

export function getDuckedMusicGain(isVoicePlaying: boolean): number {
  return isVoicePlaying ? MUSIC_BASE_GAIN * MUSIC_DUCK_FACTOR : MUSIC_BASE_GAIN;
}

/**
 * Enforces the 2.5-second non-overlapping cooldown between voice clips AND a 10-second
 * per-clip repeat cooldown so the same callout (e.g. boost) never spams back-to-back,
 * while always allowing end-of-run and rival/boss resolution clips to interrupt and play.
 */
export class RadioVoiceScheduler {
  private lastPlayTimeSec = -Infinity;
  private lastPlayByClip = new Map<RadioClipId, number>();

  public canPlay(id: RadioClipId, nowSec: number, isVoiceCurrentlyPlaying: boolean): boolean {
    if (isGameOverVoiceClip(id)) {
      return true;
    }
    if (isVoiceCurrentlyPlaying) {
      return false;
    }
    if (nowSec - this.lastPlayTimeSec < RADIO_COOLDOWN_SECONDS) {
      return false;
    }
    const lastSame = this.lastPlayByClip.get(id);
    if (lastSame !== undefined && nowSec - lastSame < SAME_CLIP_COOLDOWN_SECONDS) {
      return false;
    }
    return true;
  }

  public markPlayed(nowSec: number, id?: RadioClipId): void {
    this.lastPlayTimeSec = nowSec;
    if (id) {
      this.lastPlayByClip.set(id, nowSec);
    }
  }

  public reset(): void {
    this.lastPlayTimeSec = -Infinity;
    this.lastPlayByClip.clear();
  }
}
