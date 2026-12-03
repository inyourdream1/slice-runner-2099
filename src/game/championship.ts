import type { ProceduralRivalProfile, RivalArchetype, RivalFinVariant } from './rivalCourier';

export type BossId = 'volt_viper' | 'cryo_reaper' | 'apex_shogun';
export type BossAbilityKind = 'arc_wave' | 'cryo_barrage' | 'overclock_split';
export type BossAbilityState = 'idle' | 'telegraphing' | 'active' | 'staggered';
export type BossSkinId = 'viper_volt' | 'frost_phantom' | 'shogun_crown';

export interface BossStageConfig {
  id: BossId;
  stageNumber: 1 | 2 | 3;
  callsign: string;
  title: string;
  trophyName: string;
  districtTag: string;
  distance: number;
  prizeBase: number;
  checkpointBonus: number;
  rivalPaceFactor: number;
  surgeBonus: number;
  abilityKind: BossAbilityKind;
  abilityName: string;
  telegraphLabel: string;
  abilityCooldownMin: number;
  abilityCooldownMax: number;
  telegraphDuration: number;
  rewardSkinId: BossSkinId;
  accentCss: string;
  swatchPrimary: string;
  swatchAccent: string;
  hullHex: number;
  trimHex: number;
  flameHex: number;
  slipstreamHex: number;
  auraHex: number;
  finVariant: RivalFinVariant;
  exhaustCount: 2 | 3;
  archetype: RivalArchetype;
  archetypeLabel: string;
  introDispatch: string;
  defeatDispatch: string;
}

export const BOSS_TELEGRAPH_DURATION = 1.2;
export const BOSS_STAGGER_DURATION = 2.6;
export const BOSS_STAGGER_HEAT_GAIN = 22;
export const BOSS_STAGGER_BONUS_BASE = 25;
export const BOSS_CRYO_CHILL_DURATION = 4.0;
export const BOSS_CRYO_HEAT_DRAIN_MULT = 1.38;

export const CHAMPIONSHIP_STAGES: BossStageConfig[] = [
  {
    id: 'volt_viper',
    stageNumber: 1,
    callsign: 'VOLT-VIPER',
    title: 'ARC INTERCEPTOR',
    trophyName: 'BRONZE CUP',
    districtTag: 'NEON CORE',
    distance: 1800,
    prizeBase: 180,
    checkpointBonus: 32,
    rivalPaceFactor: 0.99,
    surgeBonus: 5.0,
    abilityKind: 'arc_wave',
    abilityName: 'ARC-WAVE BARRIER',
    telegraphLabel: 'ARC-WAVE BARRIER',
    abilityCooldownMin: 5.8,
    abilityCooldownMax: 7.4,
    telegraphDuration: BOSS_TELEGRAPH_DURATION,
    rewardSkinId: 'viper_volt',
    accentCss: '#a3e635',
    swatchPrimary: '#1a2e05',
    swatchAccent: '#a3e635',
    hullHex: 0x16240c,
    trimHex: 0xa3e635,
    flameHex: 0xd9f99d,
    slipstreamHex: 0x84cc16,
    auraHex: 0xbef264,
    finVariant: 'twin_delta',
    exhaustCount: 2,
    archetype: 'sprinter',
    archetypeLabel: 'STAGE 1 BOSS',
    introDispatch: 'CHAMPIONSHIP STAGE 1: VOLT-VIPER LOCKED ON — JUMP OR DODGE ARC-WAVE GATES!',
    defeatDispatch: 'BRONZE CUP CLAIMED! VOLT-VIPER DEFEATED — VIPER VOLT SKIN UNLOCKED!',
  },
  {
    id: 'cryo_reaper',
    stageNumber: 2,
    callsign: 'CRYO-REAPER',
    title: 'ZERO-KELVIN HUNTER',
    trophyName: 'SILVER CUP',
    districtTag: 'DOCKYARD FREIGHT',
    distance: 2400,
    prizeBase: 300,
    checkpointBonus: 48,
    rivalPaceFactor: 1.005,
    surgeBonus: 5.8,
    abilityKind: 'cryo_barrage',
    abilityName: 'CRYO-DRONE BARRAGE',
    telegraphLabel: 'CRYO-DRONE + CHILL WAVE',
    abilityCooldownMin: 5.4,
    abilityCooldownMax: 7.0,
    telegraphDuration: BOSS_TELEGRAPH_DURATION,
    rewardSkinId: 'frost_phantom',
    accentCss: '#38bdf8',
    swatchPrimary: '#0c2340',
    swatchAccent: '#38bdf8',
    hullHex: 0x0c1f3a,
    trimHex: 0x38bdf8,
    flameHex: 0xbae6fd,
    slipstreamHex: 0x0ea5e9,
    auraHex: 0x7dd3fc,
    finVariant: 'split_canard',
    exhaustCount: 3,
    archetype: 'hunter',
    archetypeLabel: 'STAGE 2 BOSS',
    introDispatch: 'CHAMPIONSHIP STAGE 2: CRYO-REAPER DEPLOYED — BOOST THROUGH HIS CRYO CHILL!',
    defeatDispatch: 'SILVER CUP CLAIMED! CRYO-REAPER SHATTERED — FROST PHANTOM SKIN UNLOCKED!',
  },
  {
    id: 'apex_shogun',
    stageNumber: 3,
    callsign: 'APEX-SHOGUN',
    title: 'SKYWAY GRAND CHAMPION',
    trophyName: 'GOLD CHAMPIONSHIP',
    districtTag: 'SKYWAY GRAND FINAL',
    distance: 3200,
    prizeBase: 550,
    checkpointBonus: 72,
    rivalPaceFactor: 1.018,
    surgeBonus: 6.4,
    abilityKind: 'overclock_split',
    abilityName: 'OVERCLOCK SPLIT-PHASE',
    telegraphLabel: 'EMP GATE + PHASE SURGE',
    abilityCooldownMin: 5.0,
    abilityCooldownMax: 6.6,
    telegraphDuration: BOSS_TELEGRAPH_DURATION,
    rewardSkinId: 'shogun_crown',
    accentCss: '#fbbf24',
    swatchPrimary: '#2d1208',
    swatchAccent: '#fbbf24',
    hullHex: 0x260c14,
    trimHex: 0xfbbf24,
    flameHex: 0xfef08a,
    slipstreamHex: 0xf59e0b,
    auraHex: 0xfde047,
    finVariant: 'dorsal_blade',
    exhaustCount: 3,
    archetype: 'saboteur',
    archetypeLabel: 'FINAL BOSS',
    introDispatch: 'GRAND FINAL: APEX-SHOGUN ON THE GRID — DRAFT HIS GOLDEN WAKE & STAGGER HIM!',
    defeatDispatch: 'NEW SKYWAY CHAMPION! APEX-SHOGUN DETHRONED — SHOGUN CROWN SKIN UNLOCKED!',
  },
];

export const BOSS_IDS: BossId[] = CHAMPIONSHIP_STAGES.map((stage) => stage.id);

export function isValidBossId(value: string | null | undefined): value is BossId {
  return value === 'volt_viper' || value === 'cryo_reaper' || value === 'apex_shogun';
}

export function getBossStageConfig(bossId: BossId): BossStageConfig {
  return CHAMPIONSHIP_STAGES.find((stage) => stage.id === bossId) ?? CHAMPIONSHIP_STAGES[0];
}

export function getNextBossStage(bossId: BossId): BossStageConfig | null {
  const idx = CHAMPIONSHIP_STAGES.findIndex((stage) => stage.id === bossId);
  if (idx < 0 || idx + 1 >= CHAMPIONSHIP_STAGES.length) return null;
  return CHAMPIONSHIP_STAGES[idx + 1];
}

export function isBossStageUnlocked(bossId: BossId, defeatedBosses: BossId[]): boolean {
  if (bossId === 'volt_viper') return true;
  if (bossId === 'cryo_reaper') return defeatedBosses.includes('volt_viper');
  if (bossId === 'apex_shogun') return defeatedBosses.includes('cryo_reaper');
  return false;
}

export function getDefaultSelectedBoss(defeatedBosses: BossId[]): BossId {
  if (!defeatedBosses.includes('volt_viper')) return 'volt_viper';
  if (!defeatedBosses.includes('cryo_reaper')) return 'cryo_reaper';
  return 'apex_shogun';
}

export function getBossProceduralProfile(bossId: BossId): ProceduralRivalProfile {
  const cfg = getBossStageConfig(bossId);
  return {
    callsign: cfg.callsign,
    archetype: cfg.archetype,
    archetypeLabel: cfg.archetypeLabel,
    hullHex: cfg.hullHex,
    trimHex: cfg.trimHex,
    flameHex: cfg.flameHex,
    slipstreamHex: cfg.slipstreamHex,
    accentCss: cfg.accentCss,
    finVariant: cfg.finVariant,
    exhaustCount: cfg.exhaustCount,
    weaveIntervalScale: cfg.stageNumber === 3 ? 0.88 : cfg.stageNumber === 2 ? 0.94 : 1.0,
  };
}
