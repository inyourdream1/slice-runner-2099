import { HIGH_SCORE_STORAGE_KEY } from './constants';
import type { RaceTierId } from './rivalCourier';
import {
  BossId,
  BossSkinId,
  getBossStageConfig,
  isValidBossId,
} from './championship';

export type SkinId =
  | 'crimson'
  | 'volt_cyan'
  | 'solar_gold'
  | 'shadow_ronin'
  | 'acid_mint'
  | BossSkinId;
export type PerkId =
  | 'thermal_insulation'
  | 'afterburner_core'
  | 'powerup_capacitor'
  | 'tip_surge';

export type MissionKind =
  | 'coins_collected'
  | 'rings_collected'
  | 'near_misses'
  | 'grind_distance'
  | 'single_run_distance'
  | 'hot_streak_seconds'
  | 'districts_crossed'
  | 'rivals_overtaken'
  | 'turbo_pads_hit';

export interface BikeSkinDefinition {
  id: SkinId;
  name: string;
  tagline: string;
  cost: number;
  chassisHex: number;
  trimHex: number;
  helmetHex: number;
  scarfHex: number;
  glowHex: number;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchGlow: string;
  bossUnlock?: {
    bossId: BossId;
    stageNumber: 1 | 2 | 3;
    bossCallsign: string;
  };
}

export interface PerkDefinition {
  id: PerkId;
  name: string;
  description: string;
  costs: readonly [number, number, number];
  tierLabels: readonly [string, string, string];
}

export interface PerkModifiers {
  heatDrainMultiplier: number;
  boostDurationBonus: number;
  powerUpDurationMultiplier: number;
  tipPayoutMultiplier: number;
}

export type PerkLevels = Record<PerkId, number>;

export interface ActiveMission {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  progress: number;
  reward: number;
  tier: number;
  isSingleRun: boolean;
}

export interface RunMissionMetrics {
  coinsCollected: number;
  ringsCollected: number;
  nearMisses: number;
  grindDistance: number;
  distance: number;
  hotStreakTime: number;
  districtsCrossed?: number;
  rivalsOvertaken?: number;
  turboPadsHit?: number;
}

export interface CompletedMissionSummary {
  id: string;
  title: string;
  reward: number;
}

export interface CupWinSettlement {
  bossId: BossId;
  stageNumber: 1 | 2 | 3;
  bossCallsign: string;
  trophyName: string;
  finishTime: number;
  isNewBestTime: boolean;
  newlyDefeated: boolean;
  unlockedSkinId: BossSkinId | null;
}

export interface RunSettlement {
  runEarnings: number;
  missionBonus: number;
  totalAdded: number;
  completedMissions: CompletedMissionSummary[];
  newTipBank: number;
  cupWin?: CupWinSettlement;
}

export interface ProgressionProfile {
  version: 1;
  tipBank: number;
  highScore: number;
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  perkLevels: PerkLevels;
  missions: ActiveMission[];
  missionCounter: number;
  bestRaceTimes?: Partial<Record<RaceTierId, number>>;
  raceWins?: number;
  cupDefeatedBosses?: BossId[];
  cupBestTimes?: Partial<Record<BossId, number>>;
}

export const PROGRESSION_STORAGE_KEY = 'slice_runner_2099_progression_v1';

export const BIKE_SKINS: readonly BikeSkinDefinition[] = [
  {
    id: 'crimson',
    name: 'Neo-Crimson',
    tagline: 'Factory cyber-crimson clearcoat & electric cyan repulsors',
    cost: 0,
    chassisHex: 0xd92344,
    trimHex: 0xe6ddd0,
    helmetHex: 0xdbe5f8,
    scarfHex: 0xe61e6e,
    glowHex: 0x00e5ff,
    swatchPrimary: '#d92344',
    swatchSecondary: '#e6ddd0',
    swatchGlow: '#00e5ff',
  },
  {
    id: 'volt_cyan',
    name: 'Volt Cyan',
    tagline: 'Cobalt-cyan metallic shell with frost-white thruster trails',
    cost: 80,
    chassisHex: 0x00a8e8,
    trimHex: 0x161a2c,
    helmetHex: 0xbef8ff,
    scarfHex: 0x00e5ff,
    glowHex: 0x38bdf8,
    swatchPrimary: '#00a8e8',
    swatchSecondary: '#161a2c',
    swatchGlow: '#38bdf8',
  },
  {
    id: 'solar_gold',
    name: 'Solar Gold',
    tagline: 'Liquid-amber clearcoat tuned for high-visibility express runs',
    cost: 160,
    chassisHex: 0xf59e0b,
    trimHex: 0x1e162a,
    helmetHex: 0xfef08a,
    scarfHex: 0xff5500,
    glowHex: 0xffae00,
    swatchPrimary: '#f59e0b',
    swatchSecondary: '#1e162a',
    swatchGlow: '#ffae00',
  },
  {
    id: 'shadow_ronin',
    name: 'Shadow Ronin',
    tagline: 'Stealth obsidian lacquer with hot magenta night-grid piping',
    cost: 240,
    chassisHex: 0x191d32,
    trimHex: 0xff2a85,
    helmetHex: 0x141726,
    scarfHex: 0xff1f78,
    glowHex: 0xff2a85,
    swatchPrimary: '#191d32',
    swatchSecondary: '#ff2a85',
    swatchGlow: '#ff2a85',
  },
  {
    id: 'acid_mint',
    name: 'Acid Mint',
    tagline: 'Hyper-emerald racing finish with emerald-plasma underglow',
    cost: 320,
    chassisHex: 0x10b981,
    trimHex: 0xe2fbf3,
    helmetHex: 0x6ee7b7,
    scarfHex: 0x00f5a0,
    glowHex: 0x2effd8,
    swatchPrimary: '#10b981',
    swatchSecondary: '#e2fbf3',
    swatchGlow: '#2effd8',
  },
  {
    id: 'viper_volt',
    name: 'Viper Volt',
    tagline: 'Stage 1 Boss Trophy armor with electric lime halo crown & arc trim',
    cost: 0,
    chassisHex: 0x223b10,
    trimHex: 0xa3e635,
    helmetHex: 0x365314,
    scarfHex: 0xbef264,
    glowHex: 0xa3e635,
    swatchPrimary: '#223b10',
    swatchSecondary: '#a3e635',
    swatchGlow: '#bef264',
    bossUnlock: {
      bossId: 'volt_viper',
      stageNumber: 1,
      bossCallsign: 'VOLT-VIPER',
    },
  },
  {
    id: 'frost_phantom',
    name: 'Frost Phantom',
    tagline: 'Stage 2 Boss Trophy armor with cryo halo crown & zero-kelvin vents',
    cost: 0,
    chassisHex: 0x113663,
    trimHex: 0x38bdf8,
    helmetHex: 0xe0f2fe,
    scarfHex: 0x7dd3fc,
    glowHex: 0x38bdf8,
    swatchPrimary: '#113663',
    swatchSecondary: '#38bdf8',
    swatchGlow: '#7dd3fc',
    bossUnlock: {
      bossId: 'cryo_reaper',
      stageNumber: 2,
      bossCallsign: 'CRYO-REAPER',
    },
  },
  {
    id: 'shogun_crown',
    name: 'Shogun Crown',
    tagline: 'Grand Final Boss armor with 24K gold halo crown & imperial wings',
    cost: 0,
    chassisHex: 0x451222,
    trimHex: 0xfbbf24,
    helmetHex: 0xfef08a,
    scarfHex: 0xf59e0b,
    glowHex: 0xfde047,
    swatchPrimary: '#451222',
    swatchSecondary: '#fbbf24',
    swatchGlow: '#fde047',
    bossUnlock: {
      bossId: 'apex_shogun',
      stageNumber: 3,
      bossCallsign: 'APEX-SHOGUN',
    },
  },
] as const;

export const PERK_DEFINITIONS: readonly PerkDefinition[] = [
  {
    id: 'thermal_insulation',
    name: 'Thermal Insulation',
    description: 'Slows pizza box heat loss during long stretches between rings.',
    costs: [60, 140, 260],
    tierLabels: ['-8% heat drain', '-16% heat drain', '-24% heat drain'],
  },
  {
    id: 'afterburner_core',
    name: 'Afterburner Core',
    description: 'Extends thermal boost ring overdrive window and sustained speed.',
    costs: [75, 165, 300],
    tierLabels: ['+0.35s boost', '+0.70s boost', '+1.05s boost'],
  },
  {
    id: 'powerup_capacitor',
    name: 'Grid Capacitor',
    description: 'Extends Magnet, Sky Overdrive, and 2X Tips durations.',
    costs: [75, 165, 300],
    tierLabels: ['+15% duration', '+30% duration', '+45% duration'],
  },
  {
    id: 'tip_surge',
    name: 'Tip Surge Tuning',
    description: 'Increases Tip Coin and Boost Ring dollar payouts.',
    costs: [90, 195, 350],
    tierLabels: ['+12% payouts', '+25% payouts', '+40% payouts'],
  },
] as const;

interface MissionTemplate {
  kind: MissionKind;
  isSingleRun: boolean;
  baseTarget: number;
  targetStep: number;
  baseReward: number;
  rewardStep: number;
  formatTitle: (target: number) => string;
}

const MISSION_TEMPLATES: readonly MissionTemplate[] = [
  {
    kind: 'coins_collected',
    isSingleRun: false,
    baseTarget: 18,
    targetStep: 12,
    baseReward: 40,
    rewardStep: 20,
    formatTitle: (t) => `Collect ${t} Tip Coins`,
  },
  {
    kind: 'rings_collected',
    isSingleRun: false,
    baseTarget: 4,
    targetStep: 3,
    baseReward: 45,
    rewardStep: 22,
    formatTitle: (t) => `Clear ${t} Boost Rings`,
  },
  {
    kind: 'grind_distance',
    isSingleRun: false,
    baseTarget: 80,
    targetStep: 60,
    baseReward: 50,
    rewardStep: 25,
    formatTitle: (t) => `Grind ${t}m on Neon Rails`,
  },
  {
    kind: 'near_misses',
    isSingleRun: false,
    baseTarget: 4,
    targetStep: 3,
    baseReward: 55,
    rewardStep: 25,
    formatTitle: (t) => `Pull Off ${t} Close Calls`,
  },
  {
    kind: 'single_run_distance',
    isSingleRun: true,
    baseTarget: 650,
    targetStep: 350,
    baseReward: 60,
    rewardStep: 30,
    formatTitle: (t) => `Ride ${t}m in One Shift`,
  },
  {
    kind: 'hot_streak_seconds',
    isSingleRun: true,
    baseTarget: 15,
    targetStep: 8,
    baseReward: 50,
    rewardStep: 25,
    formatTitle: (t) => `Hold 60%+ Heat for ${t}s`,
  },
  {
    kind: 'districts_crossed',
    isSingleRun: false,
    baseTarget: 2,
    targetStep: 1,
    baseReward: 55,
    rewardStep: 25,
    formatTitle: (t) => `Cross ${t} City Districts`,
  },
  {
    kind: 'rivals_overtaken',
    isSingleRun: false,
    baseTarget: 1,
    targetStep: 1,
    baseReward: 70,
    rewardStep: 35,
    formatTitle: (t) => `Beat Rival Kuro-9 ${t} Time${t > 1 ? 's' : ''}`,
  },
  {
    kind: 'turbo_pads_hit',
    isSingleRun: false,
    baseTarget: 4,
    targetStep: 3,
    baseReward: 45,
    rewardStep: 20,
    formatTitle: (t) => `Hit ${t} Turbo Pads`,
  },
];

export function getSkinById(id: SkinId): BikeSkinDefinition {
  return BIKE_SKINS.find((s) => s.id === id) ?? BIKE_SKINS[0];
}

export function createDefaultPerkLevels(): PerkLevels {
  return {
    thermal_insulation: 0,
    afterburner_core: 0,
    powerup_capacitor: 0,
    tip_surge: 0,
  };
}

export function computePerkModifiers(levels?: Partial<PerkLevels>): PerkModifiers {
  const thermal = Math.max(0, Math.min(3, levels?.thermal_insulation ?? 0));
  const afterburner = Math.max(0, Math.min(3, levels?.afterburner_core ?? 0));
  const capacitor = Math.max(0, Math.min(3, levels?.powerup_capacitor ?? 0));
  const tipSurge = Math.max(0, Math.min(3, levels?.tip_surge ?? 0));

  const heatDrainTable = [1, 0.92, 0.84, 0.76];
  const boostBonusTable = [0, 0.35, 0.7, 1.05];
  const capacitorTable = [1, 1.15, 1.3, 1.45];
  const tipSurgeTable = [1, 1.12, 1.25, 1.4];

  return {
    heatDrainMultiplier: heatDrainTable[thermal],
    boostDurationBonus: boostBonusTable[afterburner],
    powerUpDurationMultiplier: capacitorTable[capacitor],
    tipPayoutMultiplier: tipSurgeTable[tipSurge],
  };
}

export function createMissionForCounter(
  counter: number,
  excludeKinds: ReadonlySet<MissionKind> = new Set(),
): ActiveMission {
  let offset = 0;
  let template = MISSION_TEMPLATES[counter % MISSION_TEMPLATES.length];
  while (excludeKinds.has(template.kind) && offset < MISSION_TEMPLATES.length) {
    offset += 1;
    template = MISSION_TEMPLATES[(counter + offset) % MISSION_TEMPLATES.length];
  }
  const tier = Math.min(5, 1 + Math.floor(counter / MISSION_TEMPLATES.length));
  const target = template.baseTarget + (tier - 1) * template.targetStep;
  const reward = template.baseReward + (tier - 1) * template.rewardStep;
  return {
    id: `m_${counter}_${template.kind}`,
    kind: template.kind,
    title: template.formatTitle(target),
    target,
    progress: 0,
    reward,
    tier,
    isSingleRun: template.isSingleRun,
  };
}

function buildInitialMissions(): ActiveMission[] {
  const list: ActiveMission[] = [];
  const used = new Set<MissionKind>();
  for (let i = 0; i < 3; i++) {
    const m = createMissionForCounter(i, used);
    used.add(m.kind);
    list.push(m);
  }
  return list;
}

export function createDefaultProgressionProfile(legacyHighScore = 0): ProgressionProfile {
  return {
    version: 1,
    tipBank: 0,
    highScore: Math.max(0, Math.round(legacyHighScore * 100) / 100),
    unlockedSkins: ['crimson'],
    equippedSkin: 'crimson',
    perkLevels: createDefaultPerkLevels(),
    missions: buildInitialMissions(),
    missionCounter: 3,
    bestRaceTimes: {},
    raceWins: 0,
    cupDefeatedBosses: [],
    cupBestTimes: {},
  };
}

function isValidSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && BIKE_SKINS.some((s) => s.id === value);
}

function isValidMissionKind(value: unknown): value is MissionKind {
  return typeof value === 'string' && MISSION_TEMPLATES.some((t) => t.kind === value);
}

export function sanitizeProgressionProfile(raw: unknown, legacyHighScore = 0): ProgressionProfile {
  const fallback = createDefaultProgressionProfile(legacyHighScore);
  if (!raw || typeof raw !== 'object') return fallback;

  const rec = raw as Record<string, unknown>;
  const tipBank =
    typeof rec.tipBank === 'number' && Number.isFinite(rec.tipBank) && rec.tipBank >= 0
      ? Math.round(rec.tipBank * 100) / 100
      : 0;
  const parsedHigh =
    typeof rec.highScore === 'number' && Number.isFinite(rec.highScore) && rec.highScore >= 0
      ? Math.round(rec.highScore * 100) / 100
      : 0;
  const highScore = Math.max(parsedHigh, fallback.highScore);

  const unlockedSet = new Set<SkinId>(['crimson']);
  if (Array.isArray(rec.unlockedSkins)) {
    for (const item of rec.unlockedSkins) {
      if (isValidSkinId(item)) unlockedSet.add(item);
    }
  }

  const cupDefeatedSet = new Set<BossId>();
  if (Array.isArray(rec.cupDefeatedBosses)) {
    for (const item of rec.cupDefeatedBosses) {
      if (isValidBossId(item)) {
        cupDefeatedSet.add(item);
        unlockedSet.add(getBossStageConfig(item).rewardSkinId);
      }
    }
  }
  const cupDefeatedBosses = Array.from(cupDefeatedSet);

  const unlockedSkins = Array.from(unlockedSet);
  const equippedSkin =
    isValidSkinId(rec.equippedSkin) && unlockedSet.has(rec.equippedSkin)
      ? rec.equippedSkin
      : 'crimson';

  const rawPerks = (rec.perkLevels && typeof rec.perkLevels === 'object'
    ? rec.perkLevels
    : {}) as Record<string, unknown>;
  const clampTier = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(3, Math.floor(v))) : 0;
  const perkLevels: PerkLevels = {
    thermal_insulation: clampTier(rawPerks.thermal_insulation),
    afterburner_core: clampTier(rawPerks.afterburner_core),
    powerup_capacitor: clampTier(rawPerks.powerup_capacitor),
    tip_surge: clampTier(rawPerks.tip_surge),
  };

  let missionCounter =
    Array.isArray(rec.missions) &&
    typeof rec.missionCounter === 'number' &&
    Number.isFinite(rec.missionCounter) &&
    rec.missionCounter >= 0
      ? Math.floor(rec.missionCounter)
      : 0;

  const missions: ActiveMission[] = [];
  const usedKinds = new Set<MissionKind>();
  if (Array.isArray(rec.missions)) {
    for (const m of rec.missions) {
      if (!m || typeof m !== 'object') continue;
      const item = m as Record<string, unknown>;
      if (!isValidMissionKind(item.kind) || usedKinds.has(item.kind)) continue;
      const target =
        typeof item.target === 'number' && Number.isFinite(item.target) && item.target > 0
          ? Math.round(item.target)
          : 10;
      const progress =
        typeof item.progress === 'number' && Number.isFinite(item.progress) && item.progress >= 0
          ? Math.min(target, item.progress)
          : 0;
      const reward =
        typeof item.reward === 'number' && Number.isFinite(item.reward) && item.reward > 0
          ? Math.round(item.reward)
          : 40;
      const tier =
        typeof item.tier === 'number' && Number.isFinite(item.tier) && item.tier >= 1
          ? Math.floor(item.tier)
          : 1;
      const template = MISSION_TEMPLATES.find((t) => t.kind === item.kind)!;
      usedKinds.add(item.kind);
      missions.push({
        id: typeof item.id === 'string' && item.id ? item.id : `m_${missionCounter++}_${item.kind}`,
        kind: item.kind,
        title: typeof item.title === 'string' && item.title ? item.title : template.formatTitle(target),
        target,
        progress,
        reward,
        tier,
        isSingleRun: template.isSingleRun,
      });
      if (missions.length >= 3) break;
    }
  }
  while (missions.length < 3) {
    const next = createMissionForCounter(missionCounter++, usedKinds);
    usedKinds.add(next.kind);
    missions.push(next);
  }

  const bestRaceTimes: Partial<Record<RaceTierId, number>> = {};
  if (rec.bestRaceTimes && typeof rec.bestRaceTimes === 'object') {
    const rawTimes = rec.bestRaceTimes as Record<string, unknown>;
    (['street', 'derby', 'apex'] as const).forEach((tierKey) => {
      const val = rawTimes[tierKey];
      if (typeof val === 'number' && Number.isFinite(val) && val > 1 && val < 9999) {
        bestRaceTimes[tierKey] = Math.round(val * 100) / 100;
      }
    });
  }
  const raceWins =
    typeof rec.raceWins === 'number' && Number.isFinite(rec.raceWins) && rec.raceWins >= 0
      ? Math.floor(rec.raceWins)
      : 0;

  const cupBestTimes: Partial<Record<BossId, number>> = {};
  if (rec.cupBestTimes && typeof rec.cupBestTimes === 'object') {
    const rawCupTimes = rec.cupBestTimes as Record<string, unknown>;
    (['volt_viper', 'cryo_reaper', 'apex_shogun'] as const).forEach((bossKey) => {
      const val = rawCupTimes[bossKey];
      if (typeof val === 'number' && Number.isFinite(val) && val > 1 && val < 9999) {
        cupBestTimes[bossKey] = Math.round(val * 100) / 100;
      }
    });
  }

  return {
    version: 1,
    tipBank,
    highScore,
    unlockedSkins,
    equippedSkin,
    perkLevels,
    missions,
    missionCounter,
    bestRaceTimes,
    raceWins,
    cupDefeatedBosses,
    cupBestTimes,
  };
}

export function loadProgressionProfile(): ProgressionProfile {
  let legacyHigh = 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const legacyRaw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
      const parsedLegacy = legacyRaw ? Number.parseFloat(legacyRaw) : 0;
      if (Number.isFinite(parsedLegacy) && parsedLegacy > 0) {
        legacyHigh = parsedLegacy;
      }
      const raw = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
      if (raw) {
        return sanitizeProgressionProfile(JSON.parse(raw), legacyHigh);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return createDefaultProgressionProfile(legacyHigh);
}

export function saveProgressionProfile(profile: ProgressionProfile): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(profile));
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, profile.highScore.toFixed(2));
  } catch {
    // Ignore storage quota errors
  }
}

export function getMissionRunValue(kind: MissionKind, metrics: RunMissionMetrics): number {
  switch (kind) {
    case 'coins_collected':
      return metrics.coinsCollected;
    case 'rings_collected':
      return metrics.ringsCollected;
    case 'near_misses':
      return metrics.nearMisses;
    case 'grind_distance':
      return metrics.grindDistance;
    case 'single_run_distance':
      return metrics.distance;
    case 'hot_streak_seconds':
      return metrics.hotStreakTime;
    case 'districts_crossed':
      return metrics.districtsCrossed ?? 0;
    case 'rivals_overtaken':
      return metrics.rivalsOvertaken ?? 0;
    case 'turbo_pads_hit':
      return metrics.turboPadsHit ?? 0;
  }
}

export function evaluateLiveMissionProgress(
  mission: ActiveMission,
  metrics: RunMissionMetrics,
): number {
  const runVal = getMissionRunValue(mission.kind, metrics);
  if (mission.isSingleRun) {
    return Math.min(mission.target, Math.floor(runVal));
  }
  return Math.min(mission.target, Math.floor(mission.progress + runVal));
}

export function purchaseOrEquipSkin(
  profile: ProgressionProfile,
  skinId: SkinId,
): { profile: ProgressionProfile; purchased: boolean; equipped: boolean } {
  const skin = getSkinById(skinId);
  if (profile.unlockedSkins.includes(skinId)) {
    const next: ProgressionProfile = { ...profile, equippedSkin: skinId };
    return { profile: next, purchased: false, equipped: true };
  }
  // Championship Boss Skins cannot be bought with cash; they unlock upon defeating their boss
  if (skin.bossUnlock) {
    return { profile, purchased: false, equipped: false };
  }
  if (profile.tipBank < skin.cost) {
    return { profile, purchased: false, equipped: false };
  }
  const next: ProgressionProfile = {
    ...profile,
    tipBank: Math.round((profile.tipBank - skin.cost) * 100) / 100,
    unlockedSkins: [...profile.unlockedSkins, skinId],
    equippedSkin: skinId,
  };
  return { profile: next, purchased: true, equipped: true };
}

export function purchasePerkUpgrade(
  profile: ProgressionProfile,
  perkId: PerkId,
): { profile: ProgressionProfile; upgraded: boolean } {
  const def = PERK_DEFINITIONS.find((p) => p.id === perkId);
  if (!def) return { profile, upgraded: false };
  const currentTier = profile.perkLevels[perkId] ?? 0;
  if (currentTier >= 3) return { profile, upgraded: false };
  const cost = def.costs[currentTier];
  if (profile.tipBank < cost) return { profile, upgraded: false };

  const next: ProgressionProfile = {
    ...profile,
    tipBank: Math.round((profile.tipBank - cost) * 100) / 100,
    perkLevels: {
      ...profile.perkLevels,
      [perkId]: currentTier + 1,
    },
  };
  return { profile: next, upgraded: true };
}

export function settleRunProgression(
  profile: ProgressionProfile,
  runEarnings: number,
  metrics: RunMissionMetrics,
  raceWinResult?: { tier: RaceTierId; finishTime: number },
  cupWinResult?: { bossId: BossId; finishTime: number },
): { nextProfile: ProgressionProfile; settlement: RunSettlement } {
  const cleanEarnings = Math.max(0, Math.round(runEarnings * 100) / 100);
  const completedMissions: CompletedMissionSummary[] = [];
  let missionBonus = 0;
  let counter = profile.missionCounter;

  const updatedMissions: ActiveMission[] = [];
  const activeKinds = new Set<MissionKind>();

  // First pass: evaluate completion & keep incomplete missions
  const completedIndices = new Set<number>();
  for (let i = 0; i < profile.missions.length; i++) {
    const m = profile.missions[i];
    const runVal = getMissionRunValue(m.kind, metrics);
    const nextProgress = m.isSingleRun ? runVal : m.progress + runVal;
    if (nextProgress >= m.target) {
      completedIndices.add(i);
      missionBonus += m.reward;
      completedMissions.push({ id: m.id, title: m.title, reward: m.reward });
    } else {
      activeKinds.add(m.kind);
    }
  }

  // Second pass: preserve slot order, replacing completed contracts with fresh non-duplicate kinds
  for (let i = 0; i < profile.missions.length; i++) {
    const m = profile.missions[i];
    if (completedIndices.has(i)) {
      const replacement = createMissionForCounter(counter++, activeKinds);
      activeKinds.add(replacement.kind);
      updatedMissions.push(replacement);
    } else if (m.isSingleRun) {
      updatedMissions.push({ ...m, progress: 0 });
    } else {
      const nextProgress = Math.min(m.target, Math.floor(m.progress + getMissionRunValue(m.kind, metrics)));
      updatedMissions.push({ ...m, progress: nextProgress });
    }
  }

  const totalAdded = Math.round((cleanEarnings + missionBonus) * 100) / 100;
  const newTipBank = Math.round((profile.tipBank + totalAdded) * 100) / 100;
  const highScore = Math.max(profile.highScore, cleanEarnings);

  const nextBestRaceTimes: Partial<Record<RaceTierId, number>> = {
    ...(profile.bestRaceTimes ?? {}),
  };
  let nextRaceWins = profile.raceWins ?? 0;
  if (raceWinResult && Number.isFinite(raceWinResult.finishTime) && raceWinResult.finishTime > 0) {
    nextRaceWins += 1;
    const rounded = Math.round(raceWinResult.finishTime * 100) / 100;
    const prevBest = nextBestRaceTimes[raceWinResult.tier];
    if (prevBest === undefined || rounded < prevBest) {
      nextBestRaceTimes[raceWinResult.tier] = rounded;
    }
  }

  const nextCupDefeated = [...(profile.cupDefeatedBosses ?? [])];
  const nextCupBestTimes: Partial<Record<BossId, number>> = {
    ...(profile.cupBestTimes ?? {}),
  };
  const nextUnlockedSkins = [...profile.unlockedSkins];
  let nextEquippedSkin: SkinId = profile.equippedSkin;
  let cupWin: CupWinSettlement | undefined;

  if (cupWinResult && Number.isFinite(cupWinResult.finishTime) && cupWinResult.finishTime > 0) {
    const stageCfg = getBossStageConfig(cupWinResult.bossId);
    const rounded = Math.round(cupWinResult.finishTime * 100) / 100;
    const prevBest = nextCupBestTimes[cupWinResult.bossId];
    const isNewBestTime = prevBest === undefined || rounded < prevBest;
    if (isNewBestTime) {
      nextCupBestTimes[cupWinResult.bossId] = rounded;
    }
    const newlyDefeated = !nextCupDefeated.includes(cupWinResult.bossId);
    if (newlyDefeated) {
      nextCupDefeated.push(cupWinResult.bossId);
    }
    let unlockedSkinId: BossSkinId | null = null;
    if (!nextUnlockedSkins.includes(stageCfg.rewardSkinId)) {
      nextUnlockedSkins.push(stageCfg.rewardSkinId);
      unlockedSkinId = stageCfg.rewardSkinId;
      // Auto-equip newly won Boss Trophy skin so it showcases immediately on the bike
      nextEquippedSkin = stageCfg.rewardSkinId;
    }
    nextRaceWins += 1;
    cupWin = {
      bossId: cupWinResult.bossId,
      stageNumber: stageCfg.stageNumber,
      bossCallsign: stageCfg.callsign,
      trophyName: stageCfg.trophyName,
      finishTime: rounded,
      isNewBestTime,
      newlyDefeated,
      unlockedSkinId,
    };
  }

  return {
    nextProfile: {
      ...profile,
      tipBank: newTipBank,
      highScore,
      unlockedSkins: nextUnlockedSkins,
      equippedSkin: nextEquippedSkin,
      missions: updatedMissions,
      missionCounter: counter,
      bestRaceTimes: nextBestRaceTimes,
      raceWins: nextRaceWins,
      cupDefeatedBosses: nextCupDefeated,
      cupBestTimes: nextCupBestTimes,
    },
    settlement: {
      runEarnings: cleanEarnings,
      missionBonus,
      totalAdded,
      completedMissions,
      newTipBank,
      cupWin,
    },
  };
}
