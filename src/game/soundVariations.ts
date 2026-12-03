// Pure, deterministic/anti-repeat procedural sound & music variation tables
// Keeps the exact SLICE RUNNER 2099 cyberpunk synthwave + repulsor timbre while eliminating repetition.

export function pickAntiRepeatIndex(
  count: number,
  lastIdx: number,
  rng: () => number = Math.random,
): number {
  if (count <= 1) return 0;
  if (lastIdx < 0 || lastIdx >= count) {
    return Math.floor(rng() * count) % count;
  }
  const offset = 1 + (Math.floor(rng() * (count - 1)) % (count - 1));
  return (lastIdx + offset) % count;
}

export interface LaneSwitchVariant {
  startFreq: number;
  endFreq: number;
  noiseStartFreq: number;
  noiseEndFreq: number;
  oscType: OscillatorType;
}

export const LANE_SWITCH_VARIANTS: readonly LaneSwitchVariant[] = [
  { startFreq: 380, endFreq: 175, noiseStartFreq: 2200, noiseEndFreq: 900, oscType: 'sine' },
  { startFreq: 405, endFreq: 192, noiseStartFreq: 2420, noiseEndFreq: 980, oscType: 'sine' },
  { startFreq: 358, endFreq: 162, noiseStartFreq: 1980, noiseEndFreq: 840, oscType: 'triangle' },
  { startFreq: 392, endFreq: 184, noiseStartFreq: 2300, noiseEndFreq: 940, oscType: 'triangle' },
];

export interface JumpVariant {
  startFreq: number;
  endFreq: number;
  puffStart: number;
  puffEnd: number;
}

export const JUMP_VARIANTS: readonly JumpVariant[] = [
  { startFreq: 240, endFreq: 760, puffStart: 1100, puffEnd: 3400 },
  { startFreq: 256, endFreq: 805, puffStart: 1220, puffEnd: 3650 },
  { startFreq: 228, endFreq: 725, puffStart: 1020, puffEnd: 3150 },
  { startFreq: 268, endFreq: 825, puffStart: 1280, puffEnd: 3750 },
];

export interface LandVariant {
  startFreq: number;
  endFreq: number;
  cushionFreq: number;
}

export const LAND_VARIANTS: readonly LandVariant[] = [
  { startFreq: 140, endFreq: 44, cushionFreq: 480 },
  { startFreq: 152, endFreq: 48, cushionFreq: 540 },
  { startFreq: 130, endFreq: 40, cushionFreq: 430 },
];

export interface DuckVariant {
  startFreq: number;
  endFreq: number;
  airFreq: number;
}

export const DUCK_VARIANTS: readonly DuckVariant[] = [
  { startFreq: 480, endFreq: 115, airFreq: 1650 },
  { startFreq: 515, endFreq: 124, airFreq: 1820 },
  { startFreq: 445, endFreq: 106, airFreq: 1500 },
];

export interface RailStartVariant {
  freqs: readonly [number, number];
  sparkFreq: number;
}

export const RAIL_START_VARIANTS: readonly RailStartVariant[] = [
  { freqs: [659.25, 987.77], sparkFreq: 2800 },
  { freqs: [587.33, 880.0], sparkFreq: 2550 },
  { freqs: [739.99, 1108.73], sparkFreq: 3100 },
];

export const BOOST_RING_VARIANTS: readonly (readonly [number, number, number])[] = [
  [523.25, 783.99, 1046.5],
  [587.33, 880.0, 1174.66],
  [523.25, 659.25, 1046.5],
  [659.25, 987.77, 1318.51],
];

export interface NearMissVariant {
  startFreq: number;
  peakFreq: number;
  endFreq: number;
  dingFreq: number;
}

export const NEAR_MISS_VARIANTS: readonly NearMissVariant[] = [
  { startFreq: 920, peakFreq: 1560, endFreq: 580, dingFreq: 1760 },
  { startFreq: 980, peakFreq: 1680, endFreq: 620, dingFreq: 1975.53 },
  { startFreq: 860, peakFreq: 1460, endFreq: 540, dingFreq: 1567.98 },
  { startFreq: 950, peakFreq: 1620, endFreq: 600, dingFreq: 2093.0 },
];

export const TURBO_PAD_VARIANTS: readonly (readonly [number, number, number])[] = [
  [523.25, 783.99, 1174.66],
  [587.33, 880.0, 1318.51],
  [659.25, 987.77, 1479.98],
];

export interface LaunchRampVariant {
  startFreq: number;
  endFreq: number;
}

export const LAUNCH_RAMP_VARIANTS: readonly LaunchRampVariant[] = [
  { startFreq: 220, endFreq: 1046.5 },
  { startFreq: 238, endFreq: 1108.73 },
  { startFreq: 206, endFreq: 987.77 },
];

export const DISTRICT_SHIFT_VARIANTS: readonly (readonly [number, number, number])[] = [
  [392.0, 587.33, 783.99],
  [349.23, 523.25, 698.46],
  [440.0, 659.25, 880.0],
];

export const RIVAL_START_VARIANTS: readonly (readonly [number, number, number, number])[] = [
  [660, 880, 660, 988],
  [587.33, 783.99, 587.33, 880],
  [698.46, 932.33, 698.46, 1046.5],
];

export const RIVAL_WIN_VARIANTS: readonly (readonly number[])[] = [
  [523.25, 659.25, 783.99, 1046.5, 1318.5],
  [587.33, 739.99, 880.0, 1174.66, 1479.98],
];

// 4-bar evolving D-minor / F-minor cyberpunk synthwave progression (64 steps total)
export interface MusicBarPattern {
  bass: readonly number[];
  arp: readonly number[];
  chordA: readonly [number, number, number];
  chordB: readonly [number, number, number];
  fillStep15: boolean;
}

export const MUSIC_BAR_PATTERNS: readonly MusicBarPattern[] = [
  {
    bass: [38, 38, 50, 38, 38, 38, 48, 45, 34, 34, 46, 34, 36, 36, 48, 43],
    arp: [62, 65, 69, 74, 69, 65, 62, 69, 58, 62, 65, 70, 60, 64, 67, 72],
    chordA: [50, 53, 57],
    chordB: [46, 50, 53],
    fillStep15: false,
  },
  {
    bass: [38, 38, 50, 38, 38, 50, 48, 45, 34, 34, 46, 34, 36, 36, 48, 48],
    arp: [62, 69, 74, 69, 65, 69, 74, 77, 58, 65, 70, 65, 60, 67, 72, 76],
    chordA: [50, 53, 57],
    chordB: [48, 52, 55],
    fillStep15: false,
  },
  {
    bass: [38, 38, 50, 38, 41, 41, 53, 41, 34, 34, 46, 34, 36, 48, 36, 43],
    arp: [62, 65, 69, 72, 69, 65, 62, 69, 58, 62, 65, 69, 60, 64, 67, 74],
    chordA: [50, 53, 57],
    chordB: [46, 50, 53],
    fillStep15: false,
  },
  {
    bass: [38, 38, 50, 38, 43, 43, 55, 43, 34, 34, 46, 34, 33, 33, 45, 48],
    arp: [62, 65, 69, 74, 67, 70, 74, 79, 58, 62, 65, 70, 64, 69, 72, 76],
    chordA: [43, 46, 50],
    chordB: [45, 48, 52],
    fillStep15: true,
  },
];

import type { BossId } from './championship';

export interface BossSoundProfile {
  bossId: BossId;
  intro: {
    chord: readonly number[];
    oscType: OscillatorType;
    sweepToRatio: number;
    accentChimeFreqs: readonly number[];
    subImpact?: { startFreq: number; endFreq: number };
  };
  telegraph: {
    startFreq: number;
    endFreq: number;
    oscType: OscillatorType;
    filterStart: number;
    filterEnd: number;
    modRateHz: number;
    modDepthHz: number;
    shimmerFreqs: readonly number[];
  };
  attack: {
    startFreq: number;
    endFreq: number;
    oscType: OscillatorType;
    secondaryFreqs: readonly number[];
    secondaryType: OscillatorType;
    noiseCenterFreq: number;
    noiseQ: number;
    subThump?: { startFreq: number; endFreq: number };
  };
  stagger: {
    shardFreqs: readonly number[];
    shardType: OscillatorType;
    rewardChord: readonly number[];
    noiseFreq: number;
    lowClangFreq?: number;
  };
  surge: {
    notes: readonly number[];
    oscType: OscillatorType;
  };
  bossWin: {
    notes: readonly number[];
    oscType: OscillatorType;
  };
  cupWin: {
    notes: readonly number[];
    oscType: OscillatorType;
  };
  proximityHum: {
    baseFreq: number;
    overtoneRatio: number;
    filterFreq: number;
    oscType: OscillatorType;
  };
}

export const BOSS_SOUND_PROFILES: Readonly<Record<BossId, BossSoundProfile>> = {
  volt_viper: {
    bossId: 'volt_viper',
    intro: {
      chord: [220.0, 329.63, 440.0, 659.25],
      oscType: 'sawtooth',
      sweepToRatio: 1.06,
      accentChimeFreqs: [880.0, 1318.51, 1760.0],
    },
    telegraph: {
      startFreq: 310,
      endFreq: 1340,
      oscType: 'sawtooth',
      filterStart: 750,
      filterEnd: 3100,
      modRateHz: 26,
      modDepthHz: 95,
      shimmerFreqs: [1318.51, 1760.0],
    },
    attack: {
      startFreq: 1480,
      endFreq: 130,
      oscType: 'sawtooth',
      secondaryFreqs: [1975.53, 987.77, 1479.98],
      secondaryType: 'square',
      noiseCenterFreq: 3400,
      noiseQ: 2.2,
    },
    stagger: {
      shardFreqs: [987.77, 659.25, 440.0, 293.66],
      shardType: 'sawtooth',
      rewardChord: [659.25, 880.0, 1318.51],
      noiseFreq: 3100,
    },
    surge: {
      notes: [659.25, 987.77, 1318.51, 1760.0],
      oscType: 'sawtooth',
    },
    bossWin: {
      notes: [659.25, 587.33, 440.0, 329.63],
      oscType: 'sawtooth',
    },
    cupWin: {
      notes: [440.0, 554.37, 659.25, 880.0, 1108.73, 1318.51],
      oscType: 'triangle',
    },
    proximityHum: {
      baseFreq: 176,
      overtoneRatio: 2.015,
      filterFreq: 1450,
      oscType: 'sawtooth',
    },
  },
  cryo_reaper: {
    bossId: 'cryo_reaper',
    intro: {
      chord: [98.0, 196.0, 293.66],
      oscType: 'triangle',
      sweepToRatio: 0.94,
      accentChimeFreqs: [1567.98, 2093.0, 2637.02],
    },
    telegraph: {
      startFreq: 760,
      endFreq: 340,
      oscType: 'triangle',
      filterStart: 2400,
      filterEnd: 920,
      modRateHz: 6.5,
      modDepthHz: 24,
      shimmerFreqs: [1567.98, 2349.32, 3135.96],
    },
    attack: {
      startFreq: 2150,
      endFreq: 420,
      oscType: 'sine',
      secondaryFreqs: [2093.0, 2637.02, 3135.96, 1760.0],
      secondaryType: 'sine',
      noiseCenterFreq: 4600,
      noiseQ: 0.9,
      subThump: { startFreq: 165, endFreq: 48 },
    },
    stagger: {
      shardFreqs: [2637.02, 2093.0, 1567.98, 1174.66],
      shardType: 'sine',
      rewardChord: [587.33, 783.99, 1174.66],
      noiseFreq: 4200,
    },
    surge: {
      notes: [1318.51, 987.77, 1567.98],
      oscType: 'sine',
    },
    bossWin: {
      notes: [783.99, 698.46, 523.25, 349.23],
      oscType: 'sine',
    },
    cupWin: {
      notes: [392.0, 587.33, 783.99, 987.77, 1174.66, 1567.98],
      oscType: 'sine',
    },
    proximityHum: {
      baseFreq: 118,
      overtoneRatio: 3.005,
      filterFreq: 2100,
      oscType: 'sine',
    },
  },
  apex_shogun: {
    bossId: 'apex_shogun',
    intro: {
      chord: [110.0, 164.81, 220.0, 329.63],
      oscType: 'sawtooth',
      sweepToRatio: 0.96,
      accentChimeFreqs: [440.0, 659.25, 880.0],
      subImpact: { startFreq: 135, endFreq: 42 },
    },
    telegraph: {
      startFreq: 146.83,
      endFreq: 440.0,
      oscType: 'sawtooth',
      filterStart: 420,
      filterEnd: 1650,
      modRateHz: 11,
      modDepthHz: 18,
      shimmerFreqs: [587.33, 880.0],
    },
    attack: {
      startFreq: 960,
      endFreq: 95,
      oscType: 'square',
      secondaryFreqs: [440.0, 622.25, 880.0],
      secondaryType: 'sawtooth',
      noiseCenterFreq: 1650,
      noiseQ: 1.5,
      subThump: { startFreq: 145, endFreq: 38 },
    },
    stagger: {
      shardFreqs: [466.16, 311.13, 220.0],
      shardType: 'triangle',
      rewardChord: [587.33, 880.0, 1174.66],
      noiseFreq: 1450,
      lowClangFreq: 196.0,
    },
    surge: {
      notes: [293.66, 440.0, 587.33, 880.0],
      oscType: 'sawtooth',
    },
    bossWin: {
      notes: [440.0, 392.0, 293.66, 196.0],
      oscType: 'sawtooth',
    },
    cupWin: {
      notes: [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66, 1479.98],
      oscType: 'triangle',
    },
    proximityHum: {
      baseFreq: 74,
      overtoneRatio: 1.5,
      filterFreq: 680,
      oscType: 'triangle',
    },
  },
};

export function getBossSoundProfile(bossId: BossId = 'volt_viper'): BossSoundProfile {
  return BOSS_SOUND_PROFILES[bossId] ?? BOSS_SOUND_PROFILES.volt_viper;
}
