import {
  LANE_X,
  MAX_HEAT,
  MAX_MULTIPLIER,
  HEAT_WARNING_THRESHOLD,
  RIVAL_BOUNTY_BASE,
  RIVAL_DUEL_DURATION,
  RIVAL_INTERVAL,
  RIVAL_WIN_HEAT_GAIN,
} from './constants';

export type RivalAiState =
  | 'idle'
  | 'approaching'
  | 'drafting'
  | 'overtake_ready'
  | 'overtaken'
  | 'escaped';

export type RivalFinVariant = 'twin_delta' | 'dorsal_blade' | 'split_canard';
export type RivalArchetype = 'sprinter' | 'saboteur' | 'hunter';
export type RaceTierId = 'street' | 'derby' | 'apex';

export interface RaceCircuitConfig {
  id: RaceTierId;
  name: string;
  shortLabel: string;
  distance: number;
  prizeBase: number;
  rivalPaceFactor: number;
  surgeBonus: number;
  checkpointBonus: number;
  description: string;
}

export const RACE_CIRCUITS: readonly RaceCircuitConfig[] = [
  {
    id: 'street',
    name: 'STREET HEAT',
    shortLabel: '1500M STREET',
    distance: 1500,
    prizeBase: 95,
    rivalPaceFactor: 1.01,
    surgeBonus: 3.5,
    checkpointBonus: 18,
    description: '2 DISTRICTS · FAST EXPRESS SPRINT',
  },
  {
    id: 'derby',
    name: 'CROSS-CITY DERBY',
    shortLabel: '2400M DERBY',
    distance: 2400,
    prizeBase: 185,
    rivalPaceFactor: 1.03,
    surgeBonus: 4.8,
    checkpointBonus: 28,
    description: 'ALL 3 DISTRICTS · PRO RIVAL TACTICS',
  },
  {
    id: 'apex',
    name: 'APEX NIGHT GP',
    shortLabel: '3500M APEX',
    distance: 3500,
    prizeBase: 320,
    rivalPaceFactor: 1.05,
    surgeBonus: 6.0,
    checkpointBonus: 42,
    description: 'FULL CITY LOOP · ACE RIVAL MARATHON',
  },
] as const;

export function getRaceCircuitConfig(tier: RaceTierId): RaceCircuitConfig {
  return RACE_CIRCUITS.find((c) => c.id === tier) ?? RACE_CIRCUITS[0];
}

export interface ProceduralRivalProfile {
  callsign: string;
  archetype: RivalArchetype;
  archetypeLabel: string;
  hullHex: number;
  trimHex: number;
  flameHex: number;
  slipstreamHex: number;
  accentCss: string;
  finVariant: RivalFinVariant;
  exhaustCount: 2 | 3;
  weaveIntervalScale: number;
}

const RIVAL_CALLSIGNS = [
  'KURO-9',
  'VEX-04',
  'NYX-7',
  'SOL-12',
  'RAZE-3',
  'KESTREL-8',
] as const;

const RIVAL_ARCHETYPES: ReadonlyArray<{ id: RivalArchetype; label: string }> = [
  { id: 'sprinter', label: 'TURBO SPRINTER' },
  { id: 'saboteur', label: 'TRAP SABOTEUR' },
  { id: 'hunter', label: 'SLIPSTREAM SHARK' },
];

const RIVAL_PALETTES: ReadonlyArray<{
  hullHex: number;
  trimHex: number;
  flameHex: number;
  slipstreamHex: number;
  accentCss: string;
}> = [
  {
    hullHex: 0x18102b,
    trimHex: 0xd946ef,
    flameHex: 0xe879f9,
    slipstreamHex: 0xd946ef,
    accentCss: '#e879f9',
  },
  {
    hullHex: 0x0c1e2e,
    trimHex: 0x00f5ff,
    flameHex: 0x38f8ff,
    slipstreamHex: 0x00e5ff,
    accentCss: '#38f8ff',
  },
  {
    hullHex: 0x2a1414,
    trimHex: 0xff6a00,
    flameHex: 0xffae00,
    slipstreamHex: 0xff7b00,
    accentCss: '#ff9d2e',
  },
  {
    hullHex: 0x14241a,
    trimHex: 0x34f5c5,
    flameHex: 0x6bffd8,
    slipstreamHex: 0x10b981,
    accentCss: '#34f5c5',
  },
  {
    hullHex: 0x261022,
    trimHex: 0xff2a6d,
    flameHex: 0xff5e94,
    slipstreamHex: 0xff2a85,
    accentCss: '#ff4f97',
  },
];

const FIN_VARIANTS: readonly RivalFinVariant[] = ['twin_delta', 'dorsal_blade', 'split_canard'];

export const RIVAL_DRAFT_SPEED_BONUS = 11.5;
export const RIVAL_OVERTAKE_SURGE_BONUS = 16.0;
export const RIVAL_APPROACH_DURATION = 1.15;
export const RIVAL_OVERTAKE_WINDOW = 4.5;
export const RIVAL_EXIT_DURATION = 1.05;

export function generateProceduralRivalProfile(
  encounterIndex: number,
  seed: number,
): ProceduralRivalProfile {
  const safeIdx = Math.max(0, Math.floor(encounterIndex));
  const baseOffset = Math.abs(Math.floor(seed) >>> 0);
  const callsign = RIVAL_CALLSIGNS[(safeIdx + baseOffset) % RIVAL_CALLSIGNS.length];
  const arch = RIVAL_ARCHETYPES[(safeIdx + (baseOffset >>> 2)) % RIVAL_ARCHETYPES.length];
  const palette = RIVAL_PALETTES[(safeIdx + baseOffset) % RIVAL_PALETTES.length];
  const finVariant = FIN_VARIANTS[(safeIdx + (baseOffset >> 1)) % FIN_VARIANTS.length];
  const exhaustCount: 2 | 3 = (safeIdx + baseOffset) % 2 === 0 ? 2 : 3;
  const weaveIntervalScale = 0.88 + (((safeIdx + baseOffset) % 5) * 0.06);

  return {
    callsign,
    archetype: arch.id,
    archetypeLabel: arch.label,
    hullHex: palette.hullHex,
    trimHex: palette.trimHex,
    flameHex: palette.flameHex,
    slipstreamHex: palette.slipstreamHex,
    accentCss: palette.accentCss,
    finVariant,
    exhaustCount,
    weaveIntervalScale,
  };
}

export function getSuggestedOvertakeDirection(
  rivalLane: -1 | 0 | 1,
): 'LEFT' | 'RIGHT' | 'EITHER' {
  if (rivalLane === -1) return 'RIGHT';
  if (rivalLane === 1) return 'LEFT';
  return 'EITHER';
}

export {
  LANE_X,
  MAX_HEAT,
  MAX_MULTIPLIER,
  HEAT_WARNING_THRESHOLD,
  RIVAL_BOUNTY_BASE,
  RIVAL_DUEL_DURATION,
  RIVAL_INTERVAL,
  RIVAL_WIN_HEAT_GAIN,
};
