import {
  BASE_HEAT_DRAIN_PER_SEC,
  BASE_SPEED,
  BOOST_DURATION,
  BOOST_RING_BASE_TIP,
  BOOST_RING_HEAT_GAIN,
  BOOST_SPEED_BONUS,
  COIN_CHAIN_WINDOW,
  COYOTE_TIME,
  CRASH_DELAY_TO_GAMEOVER,
  CRASH_HITSTOP,
  DESPAWN_Z,
  DISTANCE_DOLLARS_PER_METER,
  DUCK_DURATION,
  ELEVATED_RAIL_Y,
  FAST_FALL_VELOCITY,
  GRAVITY,
  GRIND_DOLLARS_PER_SEC,
  GRIND_MULTIPLIER_INTERVAL,
  GRIND_SPEED_BONUS,
  HEAT_WARNING_THRESHOLD,
  HIGH_SCORE_STORAGE_KEY,
  INITIAL_SAFE_DISTANCE,
  INVULN_DURATION,
  JUMP_BUFFER_TIME,
  JUMP_VELOCITY,
  LANE_WIDTH,
  LANE_X,
  LAUNCH_RAMP_BASE_TIP,
  LAUNCH_RAMP_VELOCITY,
  MAGNET_COIN_RANGE,
  MAGNET_RING_RANGE,
  MAX_BASE_SPEED,
  MAX_HEAT,
  MAX_HEAT_DRAIN_PER_SEC,
  MAX_MULTIPLIER,
  NEAR_MISS_BASE_BONUS,
  NEAR_MISS_PULSE_DURATION,
  NEAR_MISS_TIME_SCALE,
  OUTER_RAIL_Y,
  PLAYER_BASE_HEIGHT,
  PLAYER_DUCK_HEIGHT,
  PLAYER_HALF_LENGTH,
  PLAYER_HALF_WIDTH,
  POWERUP_DOUBLE_TIPS_DURATION,
  POWERUP_MAGNET_DURATION,
  POWERUP_SKY_DURATION,
  RACE_RIVAL_START_LEAD,
  RACE_TARGET_DISTANCE,
  RACE_WIN_BOUNTY_BASE,
  RAIL_CLEARANCE_BUFFER,
  RAIL_EXIT_GRACE_TIME,
  RAIL_HOP_VELOCITY,
  RIVAL_BOUNTY_BASE,
  RIVAL_DUEL_DURATION,
  RIVAL_FIRST_DIST,
  RIVAL_INTERVAL,
  RIVAL_WIN_HEAT_GAIN,
  SKY_OVERDRIVE_SPEED_BONUS,
  SKY_OVERDRIVE_Y,
  SPAWN_Z_START,
  SPEED_RAMP_PER_SECOND,
  TIP_COIN_BASE_VALUE,
  TIP_COIN_RADIUS,
  TITLE_CRUISE_SPEED,
  TURBO_PAD_BASE_TIP,
  TURBO_PAD_BOOST_DURATION,
  TURBO_PAD_HEAT_GAIN,
} from './constants';
import { DistrictId, getDistrictConfigById, getDistrictForDistance } from './districts';
import {
  ActiveMission,
  computePerkModifiers,
  evaluateLiveMissionProgress,
  PerkModifiers,
  RunMissionMetrics,
} from './progression';
import {
  generateProceduralRivalProfile,
  getRaceCircuitConfig,
  getSuggestedOvertakeDirection,
  RaceTierId,
  RIVAL_APPROACH_DURATION,
  RIVAL_DRAFT_SPEED_BONUS,
  RIVAL_EXIT_DURATION,
  RIVAL_OVERTAKE_SURGE_BONUS,
  RIVAL_OVERTAKE_WINDOW,
  RivalAiState,
  RivalArchetype,
} from './rivalCourier';

import {
  BOSS_CRYO_CHILL_DURATION,
  BOSS_CRYO_HEAT_DRAIN_MULT,
  BOSS_STAGGER_BONUS_BASE,
  BOSS_STAGGER_DURATION,
  BOSS_STAGGER_HEAT_GAIN,
  BOSS_TELEGRAPH_DURATION,
  BossAbilityKind,
  BossAbilityState,
  BossId,
  BossSkinId,
  getBossProceduralProfile,
  getBossStageConfig,
} from './championship';
import { getBossStartTauntSpec } from './bossStartTaunt';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameMode = 'endless' | 'race' | 'cup';
export type RaceResult = 'win' | 'loss' | null;
export type FailureReason = 'collision' | 'cold' | 'rival_finished' | null;
export type ObstacleKind =
  | 'hovercar'
  | 'cybervan'
  | 'roadblock'
  | 'overhead_sign'
  | 'rail_blocker'
  | 'sweeper_drone'
  | 'laser_gate_low'
  | 'laser_gate_high';
export type PowerUpKind = 'magnet' | 'sky_overdrive' | 'double_tips' | 'nano_shield';
export type SetPieceKind = 'turbo_pad' | 'launch_ramp';

export interface SimInput {
  leftPressed: boolean;
  rightPressed: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  downPressed: boolean;
  downHeld: boolean;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: -2 | -1 | 0 | 1 | 2;
  x: number;
  z: number; // Center Z
  width: number;
  height: number;
  clearanceBottom: number; // > 0 for overhead signs (duck underneath)
  length: number;
  forwardSpeed: number; // Moves along -Z relative to road (traffic flow)
  colorIndex: number;
  nearMissChecked: boolean;
  baseX?: number;
  patrolAmp?: number;
  patrolFreq?: number;
  patrolPhase?: number;
}

export interface SetPieceEntity {
  id: number;
  kind: SetPieceKind;
  lane: -1 | 0 | 1;
  x: number;
  z: number;
  width: number;
  length: number;
  triggered: boolean;
}

export interface RivalState {
  active: boolean;
  aiState: RivalAiState;
  callsign: string;
  archetype: RivalArchetype;
  profileSeed: number;
  encounterCount: number;
  stateTimer: number;
  overtakeWindowTimer: number;
  draftBoostActive: boolean;
  passDirection: 'LEFT' | 'RIGHT' | 'EITHER';
  lane: -1 | 0 | 1;
  targetLane: -1 | 0 | 1;
  x: number;
  z: number;
  laneSwitchTimer: number;
  hazardCooldown: number;
  timeRemaining: number;
  overtakeProgress: number;
  slipstreamActive: boolean;
  duelsWon: number;
  nextDuelDistance: number;
}

export interface RailEntity {
  id: number;
  lane: -2 | -1 | 0 | 1 | 2;
  x: number;
  y: number;
  zStart: number; // Closer to player (larger Z)
  zEnd: number;   // Farther ahead (smaller Z)
  isOuter: boolean;
  colorIndex: number;
}

export interface RingEntity {
  id: number;
  lane: -2 | -1 | 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  radius: number;
  collected: boolean;
  magnetized?: boolean;
}

export interface TipCoinEntity {
  id: number;
  lane: -2 | -1 | 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetized: boolean;
  isSkyCoin?: boolean;
}

export interface PowerUpEntity {
  id: number;
  kind: PowerUpKind;
  lane: -2 | -1 | 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export type SimEventType =
  | 'lane_switch'
  | 'jump'
  | 'land'
  | 'fast_fall'
  | 'duck'
  | 'rail_start'
  | 'rail_end'
  | 'boost_ring'
  | 'tip_coin'
  | 'powerup_pickup'
  | 'shield_shatter'
  | 'sky_end'
  | 'near_miss'
  | 'heat_low'
  | 'crash'
  | 'cold_fail'
  | 'mission_complete'
  | 'turbo_pad'
  | 'launch_ramp'
  | 'district_enter'
  | 'rival_start'
  | 'rival_overtake_ready'
  | 'rival_win'
  | 'rival_escape'
  | 'rival_slingshot'
  | 'race_lead_change'
  | 'race_checkpoint'
  | 'race_win'
  | 'race_loss'
  | 'boss_intro'
  | 'boss_telegraph'
  | 'boss_attack'
  | 'boss_stagger'
  | 'cup_win'
  | 'dispatch';

export type SimAccent = 'cyan' | 'magenta' | 'amber' | 'red' | 'gold' | 'emerald';

export interface SimEvent {
  type: SimEventType;
  label?: string;
  sublabel?: string;
  channel?: string;
  accent?: SimAccent;
  value?: number;
  powerUpKind?: PowerUpKind;
  districtId?: DistrictId;
  chainStep?: number;
  x?: number;
  y?: number;
  z?: number;
}

export interface PlayerState {
  lane: -2 | -1 | 0 | 1 | 2;
  previousLane: -2 | -1 | 0 | 1 | 2;
  lastLaneSwitchAge: number;
  x: number;
  y: number;
  vy: number;
  isGrounded: boolean;
  isGrinding: boolean;
  activeRailId: number | null;
  grindDuration: number;
  grindMultiAccum: number;
  coyoteTimer: number;
  railExitGraceTimer: number;
  jumpBufferTimer: number;
  duckTimer: number;
  isDucking: boolean;
  boostTimer: number;
  magnetTimer: number;
  skyOverdriveTimer: number;
  skyDescending: boolean;
  doubleTipsTimer: number;
  hasNanoShield: boolean;
  invulnTimer: number;
  coinChainCount: number;
  coinChainTimer: number;
  bankAngle: number;
  pitchAngle: number;
  squashX: number;
  squashY: number;
  hitFlashTimer: number;
}

export interface RaceState {
  tier: RaceTierId;
  tierName: string;
  prizeBase: number;
  targetDistance: number;
  rivalDistance: number;
  rivalSpeed: number;
  rivalBoostTimer: number;
  playerLeading: boolean;
  result: RaceResult;
  finishTime: number;
  leadMeters: number;
  checkpointDistances: [number, number];
  nextCheckpointIndex: number;
  playerCheckpointsWon: number;
  rivalCheckpointsWon: number;
  rivalDraftingPlayer: boolean;
  rivalDraftCharge: number;
  rivalFinalPushActive: boolean;
  rivalRearThreat: boolean;
}

export interface BossBattleState {
  active: boolean;
  bossId: BossId;
  stageNumber: 1 | 2 | 3;
  title: string;
  trophyName: string;
  abilityKind: BossAbilityKind;
  abilityName: string;
  abilityState: BossAbilityState;
  abilityCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphLabel: string;
  activeTimer: number;
  staggerTimer: number;
  thermalChillTimer: number;
  staggersLanded: number;
  abilitiesFired: number;
  phaseAlternateToggle: boolean;
  rewardSkinId: BossSkinId;
}

export interface RunSummary {
  earnings: number;
  distance: number;
  maxMultiplier: number;
  nearMisses: number;
  ringsCollected: number;
  coinsCollected: number;
  rivalsOvertaken?: number;
  districtsCrossed?: number;
  failureReason: FailureReason;
  isNewHighScore: boolean;
  highScore: number;
  gameMode?: GameMode;
  raceTier?: RaceTierId;
  raceTierName?: string;
  raceResult?: RaceResult;
  raceTargetDistance?: number;
  raceFinishTime?: number;
  raceGapMeters?: number;
  racePlayerCheckpointsWon?: number;
  raceRivalCheckpointsWon?: number;
  rivalCallsign?: string;
  rivalArchetypeLabel?: string;
  cupBossId?: BossId;
  cupStageNumber?: 1 | 2 | 3;
  cupBossTitle?: string;
  cupTrophyName?: string;
  cupStaggersLanded?: number;
  cupRewardSkinId?: BossSkinId;
}

export interface SimState {
  phase: GamePhase;
  gameMode: GameMode;
  elapsed: number;
  runTime: number;
  speed: number;
  baseSpeed: number;
  distance: number;
  earnings: number;
  highScore: number;
  heat: number;
  multiplier: number;
  maxMultiplier: number;
  nearMisses: number;
  ringsCollected: number;
  coinsCollected: number;
  grindDistance: number;
  hotStreakTime: number;
  districtsCrossed: number;
  rivalsOvertaken: number;
  turboPadsHit: number;
  districtId: DistrictId;
  districtLoop: number;
  perkModifiers: PerkModifiers;
  activeMissions: ActiveMission[];
  completedMissionIds: string[];
  heatWarned: boolean;
  hitstopTimer: number;
  crashSequenceTimer: number;
  pendingGameOverReason: FailureReason;
  pendingRaceResult: RaceResult;
  nearMissPulseTimer: number;
  nearMissCooldownTimer: number;
  cameraTrauma: number;
  screenFlashType: 'none' | 'boost' | 'nearmiss' | 'crash' | 'powerup' | 'shield';
  screenFlashTimer: number;
  nextEntityId: number;
  nextWaveZ: number;
  waveCount: number;
  ringWaveCooldown: number;
  powerUpWaveCooldown: number;
  setPieceWaveCooldown: number;
  nextPowerUpIndex: number;
  skyTrailNextZ: number;
  skyRingCounter: number;
  rngState: number;
  player: PlayerState;
  rival: RivalState;
  race: RaceState;
  boss: BossBattleState;
  obstacles: ObstacleEntity[];
  setPieces: SetPieceEntity[];
  rails: RailEntity[];
  rings: RingEntity[];
  coins: TipCoinEntity[];
  powerUps: PowerUpEntity[];
  events: SimEvent[];
  lastSummary: RunSummary | null;
}

const _scratchMetrics: RunMissionMetrics = {
  coinsCollected: 0,
  ringsCollected: 0,
  nearMisses: 0,
  grindDistance: 0,
  distance: 0,
  hotStreakTime: 0,
  districtsCrossed: 0,
  rivalsOvertaken: 0,
  turboPadsHit: 0,
};

export function getRunMissionMetrics(
  state: SimState,
  target: RunMissionMetrics = {
    coinsCollected: 0,
    ringsCollected: 0,
    nearMisses: 0,
    grindDistance: 0,
    distance: 0,
    hotStreakTime: 0,
    districtsCrossed: 0,
    rivalsOvertaken: 0,
    turboPadsHit: 0,
  },
): RunMissionMetrics {
  target.coinsCollected = state.coinsCollected;
  target.ringsCollected = state.ringsCollected;
  target.nearMisses = state.nearMisses;
  target.grindDistance = state.grindDistance;
  target.distance = state.distance;
  target.hotStreakTime = state.hotStreakTime;
  target.districtsCrossed = state.districtsCrossed;
  target.rivalsOvertaken = state.rivalsOvertaken;
  target.turboPadsHit = state.turboPadsHit;
  return target;
}

export function getEffectiveMultiplier(state: SimState): number {
  return state.multiplier * (state.player.doubleTipsTimer > 0 ? 2 : 1);
}

export function emptyInput(): SimInput {
  return {
    leftPressed: false,
    rightPressed: false,
    jumpPressed: false,
    jumpHeld: false,
    downPressed: false,
    downHeld: false,
  };
}

// Deterministic Mulberry32 PRNG for reproducible tests & waves
export function nextRandom(state: SimState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(state.rngState ^ (state.rngState >>> 15), 1 | state.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function loadHighScore(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseFloat(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, score.toFixed(2));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialPlayer(): PlayerState {
  return {
    lane: 0,
    previousLane: 0,
    lastLaneSwitchAge: 99,
    x: LANE_X[0],
    y: 0,
    vy: 0,
    isGrounded: true,
    isGrinding: false,
    activeRailId: null,
    grindDuration: 0,
    grindMultiAccum: 0,
    coyoteTimer: COYOTE_TIME,
    railExitGraceTimer: 0,
    jumpBufferTimer: 0,
    duckTimer: 0,
    isDucking: false,
    boostTimer: 0,
    magnetTimer: 0,
    skyOverdriveTimer: 0,
    skyDescending: false,
    doubleTipsTimer: 0,
    hasNanoShield: false,
    invulnTimer: 0,
    coinChainCount: 0,
    coinChainTimer: 0,
    bankAngle: 0,
    pitchAngle: 0,
    squashX: 1,
    squashY: 1,
    hitFlashTimer: 0,
  };
}

function createInitialRival(): RivalState {
  return {
    active: false,
    aiState: 'idle',
    callsign: 'KURO-9',
    archetype: 'sprinter',
    profileSeed: 2099,
    encounterCount: 0,
    stateTimer: 0,
    overtakeWindowTimer: 0,
    draftBoostActive: false,
    passDirection: 'EITHER',
    lane: 0,
    targetLane: 0,
    x: LANE_X[0],
    z: -20,
    laneSwitchTimer: 2.2,
    hazardCooldown: 3.0,
    timeRemaining: 0,
    overtakeProgress: 0,
    slipstreamActive: false,
    duelsWon: 0,
    nextDuelDistance: RIVAL_FIRST_DIST,
  };
}

function createInitialRaceState(tier: RaceTierId = 'street'): RaceState {
  const cfg = getRaceCircuitConfig(tier);
  return {
    tier: cfg.id,
    tierName: cfg.name,
    prizeBase: cfg.prizeBase,
    targetDistance: cfg.distance,
    rivalDistance: RACE_RIVAL_START_LEAD,
    rivalSpeed: BASE_SPEED,
    rivalBoostTimer: 0,
    playerLeading: false,
    result: null,
    finishTime: 0,
    leadMeters: -RACE_RIVAL_START_LEAD,
    checkpointDistances: [Math.round(cfg.distance / 3), Math.round((cfg.distance * 2) / 3)],
    nextCheckpointIndex: 0,
    playerCheckpointsWon: 0,
    rivalCheckpointsWon: 0,
    rivalDraftingPlayer: false,
    rivalDraftCharge: 0,
    rivalFinalPushActive: false,
    rivalRearThreat: false,
  };
}

function createInitialBossState(bossId: BossId = 'volt_viper', active = false): BossBattleState {
  const cfg = getBossStageConfig(bossId);
  return {
    active,
    bossId: cfg.id,
    stageNumber: cfg.stageNumber,
    title: cfg.title,
    trophyName: cfg.trophyName,
    abilityKind: cfg.abilityKind,
    abilityName: cfg.abilityName,
    abilityState: 'idle',
    abilityCooldown: 4.2,
    telegraphTimer: 0,
    telegraphDuration: cfg.telegraphDuration,
    telegraphLabel: cfg.telegraphLabel,
    activeTimer: 0,
    staggerTimer: 0,
    thermalChillTimer: 0,
    staggersLanded: 0,
    abilitiesFired: 0,
    phaseAlternateToggle: false,
    rewardSkinId: cfg.rewardSkinId,
  };
}

export function createInitialState(seed = 2099, initialHighScore = 0): SimState {
  const state: SimState = {
    phase: 'title',
    gameMode: 'endless',
    elapsed: 0,
    runTime: 0,
    speed: TITLE_CRUISE_SPEED,
    baseSpeed: BASE_SPEED,
    distance: 0,
    earnings: 0,
    highScore: initialHighScore,
    heat: MAX_HEAT,
    multiplier: 1,
    maxMultiplier: 1,
    nearMisses: 0,
    ringsCollected: 0,
    coinsCollected: 0,
    grindDistance: 0,
    hotStreakTime: 0,
    districtsCrossed: 0,
    rivalsOvertaken: 0,
    turboPadsHit: 0,
    districtId: 'neon_core',
    districtLoop: 1,
    perkModifiers: computePerkModifiers(),
    activeMissions: [],
    completedMissionIds: [],
    heatWarned: false,
    hitstopTimer: 0,
    crashSequenceTimer: 0,
    pendingGameOverReason: null,
    pendingRaceResult: null,
    nearMissPulseTimer: 0,
    nearMissCooldownTimer: 0,
    cameraTrauma: 0,
    screenFlashType: 'none',
    screenFlashTimer: 0,
    nextEntityId: 1,
    nextWaveZ: -INITIAL_SAFE_DISTANCE,
    waveCount: 0,
    ringWaveCooldown: 3,
    powerUpWaveCooldown: 5,
    setPieceWaveCooldown: 2,
    nextPowerUpIndex: 0,
    skyTrailNextZ: -28,
    skyRingCounter: 0,
    rngState: seed >>> 0,
    player: createInitialPlayer(),
    rival: createInitialRival(),
    race: createInitialRaceState(),
    boss: createInitialBossState('volt_viper', false),
    obstacles: [],
    setPieces: [],
    rails: [],
    rings: [],
    coins: [],
    powerUps: [],
    events: [],
    lastSummary: null,
  };
  seedOpeningTrack(state);
  return state;
}

export function startNewRun(
  state: SimState,
  seed?: number,
  perkModifiers?: PerkModifiers,
  activeMissions?: ActiveMission[],
  gameMode: GameMode = 'endless',
  raceTier: RaceTierId = 'street',
  bossId: BossId = 'volt_viper',
): void {
  if (typeof seed === 'number') {
    state.rngState = seed >>> 0;
  } else {
    state.rngState = ((Date.now() & 0xffffffff) ^ 0x9e3779b9) >>> 0;
  }
  state.phase = 'playing';
  state.gameMode = gameMode;
  state.runTime = 0;
  state.baseSpeed = BASE_SPEED;
  state.speed = BASE_SPEED;
  state.distance = 0;
  state.earnings = 0;
  state.heat = MAX_HEAT;
  state.multiplier = 1;
  state.maxMultiplier = 1;
  state.nearMisses = 0;
  state.ringsCollected = 0;
  state.coinsCollected = 0;
  state.grindDistance = 0;
  state.hotStreakTime = 0;
  state.districtsCrossed = 0;
  state.rivalsOvertaken = 0;
  state.turboPadsHit = 0;
  state.districtId = 'neon_core';
  state.districtLoop = 1;
  state.perkModifiers = perkModifiers ?? computePerkModifiers();
  state.activeMissions = activeMissions ? activeMissions.map((m) => ({ ...m })) : [];
  state.completedMissionIds = [];
  state.heatWarned = false;
  state.hitstopTimer = 0;
  state.crashSequenceTimer = 0;
  state.pendingGameOverReason = null;
  state.pendingRaceResult = null;
  state.nearMissPulseTimer = 0;
  state.nearMissCooldownTimer = 0;
  state.cameraTrauma = 0;
  state.screenFlashType = 'none';
  state.screenFlashTimer = 0;
  state.nextEntityId = 1;
  state.nextWaveZ = -INITIAL_SAFE_DISTANCE;
  state.waveCount = 0;
  state.ringWaveCooldown = 3;
  state.powerUpWaveCooldown = 5;
  state.setPieceWaveCooldown = 2;
  state.nextPowerUpIndex = Math.floor(nextRandom(state) * 4);
  state.skyTrailNextZ = -28;
  state.skyRingCounter = 0;
  state.player = createInitialPlayer();
  state.rival = createInitialRival();
  state.race = createInitialRaceState(raceTier);
  state.boss = createInitialBossState(bossId, gameMode === 'cup');
  state.obstacles = [];
  state.setPieces = [];
  state.rails = [];
  state.rings = [];
  state.coins = [];
  state.powerUps = [];

  if (gameMode === 'cup') {
    const bossCfg = getBossStageConfig(bossId);
    const bossProfile = getBossProceduralProfile(bossId);
    state.race.tier = bossCfg.stageNumber === 3 ? 'apex' : bossCfg.stageNumber === 2 ? 'derby' : 'street';
    state.race.tierName = `STAGE ${bossCfg.stageNumber} · ${bossCfg.trophyName}`;
    state.race.prizeBase = bossCfg.prizeBase;
    state.race.targetDistance = bossCfg.distance;
    state.race.checkpointDistances = [
      Math.round(bossCfg.distance / 3),
      Math.round((bossCfg.distance * 2) / 3),
    ];
    state.rival.active = true;
    state.rival.aiState = 'drafting';
    state.rival.callsign = bossProfile.callsign;
    state.rival.archetype = bossProfile.archetype;
    state.rival.profileSeed = state.rngState;
    state.rival.encounterCount = bossCfg.stageNumber;
    state.rival.lane = 1;
    state.rival.targetLane = 1;
    state.rival.x = LANE_X[1];
    state.rival.z = -RACE_RIVAL_START_LEAD;
    state.rival.laneSwitchTimer = 1.5;
    state.rival.hazardCooldown = 6.5;
    const startTaunt = getBossStartTauntSpec(bossCfg.id);
    state.events = [
      {
        type: 'boss_intro',
        label: `STAGE ${bossCfg.stageNumber}: ${bossCfg.callsign}`,
        sublabel: `${bossCfg.abilityName} · ${bossCfg.distance}M`,
        accent: startTaunt.accent,
      },
      {
        type: 'dispatch',
        channel: startTaunt.channelTag,
        label: startTaunt.tauntLine,
        accent: startTaunt.accent,
      },
    ];
  } else if (gameMode === 'race') {
    const profileSeed = state.rngState;
    const profile = generateProceduralRivalProfile(0, profileSeed);
    state.rival.active = true;
    state.rival.aiState = 'drafting';
    state.rival.callsign = profile.callsign;
    state.rival.archetype = profile.archetype;
    state.rival.profileSeed = profileSeed;
    state.rival.encounterCount = 1;
    state.rival.lane = 1;
    state.rival.targetLane = 1;
    state.rival.x = LANE_X[1];
    state.rival.z = -RACE_RIVAL_START_LEAD;
    state.rival.laneSwitchTimer = 1.6;
    state.rival.hazardCooldown = 5.2;
    state.events = [
      {
        type: 'rival_start',
        label: `${state.race.tierName} · VS ${profile.callsign}`,
        sublabel: `${profile.archetypeLabel} · ${state.race.targetDistance}M`,
        accent: 'magenta',
      },
      {
        type: 'dispatch',
        label: `${state.race.tierName}: OUTRACE ${profile.callsign} (${profile.archetypeLabel}) TO THE ${state.race.targetDistance}M DROP-ZONE!`,
        accent: 'cyan',
      },
    ];
  } else {
    state.events = [
      {
        type: 'dispatch',
        label: 'ORDER #2099: NEO-NAPOLI SUPREME — KEEP IT PIPING HOT!',
        accent: 'cyan',
      },
    ];
  }
  state.lastSummary = null;
  seedOpeningTrack(state);
}

function seedOpeningTrack(state: SimState): void {
  // Clean 4-coin opening line leading straight into the first Boost Ring
  for (let i = 0; i < 4; i++) {
    state.coins.push({
      id: state.nextEntityId++,
      lane: 0,
      x: LANE_X[0],
      y: 1.05,
      z: -28 - i * 4.8,
      collected: false,
      magnetized: false,
    });
  }

  // Inviting opening boost ring in center lane (safe, teaches Boost Rings immediately)
  state.rings.push({
    id: state.nextEntityId++,
    lane: 0,
    x: LANE_X[0],
    y: 1.45,
    z: -56,
    radius: 1.55,
    collected: false,
  });

  // Short opening outer neon guardrail segments, each capped by a crimson rail blocker ahead
  // so players learn immediately that outer rails cannot be camped indefinitely
  state.rails.push({
    id: state.nextEntityId++,
    lane: -2,
    x: LANE_X[-2],
    y: OUTER_RAIL_Y,
    zStart: -45,
    zEnd: -76,
    isOuter: true,
    colorIndex: 0,
  });
  state.obstacles.push(createObstacle(state, 'rail_blocker', -2, -84, 0));

  state.rails.push({
    id: state.nextEntityId++,
    lane: 2,
    x: LANE_X[2],
    y: OUTER_RAIL_Y,
    zStart: -58,
    zEnd: -88,
    isOuter: true,
    colorIndex: 1,
  });
  state.obstacles.push(createObstacle(state, 'rail_blocker', 2, -96, 0));

  // Pre-populate waves out to horizon
  while (state.nextWaveZ > SPAWN_Z_START) {
    spawnWave(state, state.nextWaveZ);
  }
}

const DISPATCH_LINES = [
  'SECTOR 4 SKY-TOWER — EXTRA CHILI OIL, ZERO DELAYS!',
  'ACID RAIN PICKING UP — WATCH THOSE WET LANE LINES!',
  'HOT STREAK! TIP MULTIPLIER CLIMBING FAST!',
  'GRIND THE NEON RAILS FOR EXPRESSWAY BONUS TIPS!',
  'THERMAL BOX LOCKED — FLY THROUGH BOOST RINGS!',
];

export function hasRailClearanceConflict(
  rails: RailEntity[],
  lane: number,
  obsZ: number,
  obsHalfLen: number,
  buffer = RAIL_CLEARANCE_BUFFER,
): boolean {
  const obsMinZ = obsZ - obsHalfLen;
  const obsMaxZ = obsZ + obsHalfLen;
  for (let i = 0; i < rails.length; i++) {
    const rail = rails[i];
    if (rail.isOuter || rail.lane !== lane) continue;
    // Rail spans [zEnd, zStart] (zEnd is farther ahead / more negative; zStart is closer to player)
    const clearMinZ = rail.zEnd - buffer;
    const clearMaxZ = rail.zStart + buffer;
    if (obsMaxZ >= clearMinZ && obsMinZ <= clearMaxZ) {
      return true;
    }
  }
  return false;
}

function hasObstacleRailConflict(
  obstacles: ObstacleEntity[],
  lane: number,
  zStart: number,
  zEnd: number,
  buffer = RAIL_CLEARANCE_BUFFER,
): boolean {
  const clearMinZ = zEnd - buffer;
  const clearMaxZ = zStart + buffer;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.lane !== lane) continue;
    const halfLen = obs.length * 0.5;
    if (obs.z + halfLen >= clearMinZ && obs.z - halfLen <= clearMaxZ) {
      return true;
    }
  }
  return false;
}

export function hasObstaclePointConflict(
  obstacles: ObstacleEntity[],
  lane: number,
  z: number,
  clearanceZ = 4.5,
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.lane !== lane) continue;
    const halfLen = obs.length * 0.5 + clearanceZ;
    if (z >= obs.z - halfLen && z <= obs.z + halfLen) {
      return true;
    }
  }
  return false;
}

function pickNextPowerUpKind(state: SimState): PowerUpKind {
  // Weighted selection so score/utility power-ups are standard while protective ones
  // (Nano-Shield & Sky Overdrive) feel rare and earned instead of constant safety nets.
  const r = nextRandom(state);
  let kind: PowerUpKind;
  if (r < 0.36) {
    kind = 'magnet';
  } else if (r < 0.72) {
    kind = 'double_tips';
  } else if (r < 0.87) {
    kind = 'sky_overdrive';
  } else {
    kind = 'nano_shield';
  }

  // Never spawn a redundant Nano-Shield while the player already has shield or invulnerability
  if (kind === 'nano_shield' && (state.player.hasNanoShield || state.player.invulnTimer > 0)) {
    kind = nextRandom(state) < 0.5 ? 'magnet' : 'double_tips';
  }
  state.nextPowerUpIndex += 1;
  return kind;
}

function spawnSkyOverdriveTrail(state: SimState, fromZ: number, toZ: number): void {
  const skyLanes: Array<-1 | 0 | 1> = [-1, 0, 1];
  let z = fromZ;
  while (z >= toZ) {
    state.skyRingCounter += 1;
    // Playful sweeping skyline ribbon weaving smoothly across the 3 lanes
    const wavePhase = Math.floor(state.skyRingCounter / 4) % 4;
    const laneIdx = wavePhase === 0 ? 1 : wavePhase === 1 ? 2 : wavePhase === 2 ? 1 : 0;
    const lane = skyLanes[laneIdx];

    state.coins.push({
      id: state.nextEntityId++,
      lane,
      x: LANE_X[lane],
      y: SKY_OVERDRIVE_Y + 0.9,
      z,
      collected: false,
      magnetized: false,
      isSkyCoin: true,
    });

    if (state.skyRingCounter % 16 === 0) {
      state.rings.push({
        id: state.nextEntityId++,
        lane,
        x: LANE_X[lane],
        y: SKY_OVERDRIVE_Y + 1.1,
        z: z - 2.1,
        radius: 1.75,
        collected: false,
      });
    }
    z -= 4.4;
  }
  state.skyTrailNextZ = z;
}

/**
 * Smooth 0..1 session difficulty curve driven by both elapsed ride time and
 * distance covered so runs begin relaxed and steadily escalate the further you ride.
 */
export function computeSessionDifficulty(runTime: number, distance: number): number {
  const timeNorm = Math.max(0, runTime) / 85;
  const distNorm = Math.max(0, distance) / 1150;
  return Math.min(1, timeNorm * 0.45 + distNorm * 0.55);
}

export function spawnWave(state: SimState, zAnchor: number): void {
  const difficulty = computeSessionDifficulty(state.runTime, state.distance);
  state.waveCount += 1;

  // Wide, forgiving spacing at the start that tightens smoothly as you push further
  const spacing = 64 - difficulty * 22 + nextRandom(state) * (14 - difficulty * 4);
  state.nextWaveZ = zAnchor - spacing;

  const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
  // Pick at least one guaranteed safe lane (always keep center clear on wave 1 for fair opening)
  const safeLaneIdx = state.waveCount === 1 ? 1 : Math.floor(nextRandom(state) * 3);
  const safeLane = lanes[safeLaneIdx];

  // Start with single simple obstacles & generous breathers; ramp two-lane hazards later
  const breatherChance = 0.28 - difficulty * 0.20;
  const twoObstacleChance = 0.05 + difficulty * 0.43;
  let obstacleCount = 1;
  if (state.waveCount > 4) {
    const countRoll = nextRandom(state);
    if (countRoll < breatherChance) {
      obstacleCount = 0;
    } else if (countRoll < breatherChance + twoObstacleChance) {
      obstacleCount = 2;
    } else {
      obstacleCount = 1;
    }
  }

  const candidateLanes = lanes.filter((l) => l !== safeLane);
  if (nextRandom(state) < 0.5) {
    candidateLanes.reverse();
  }

  const spawnedObstacles: ObstacleEntity[] = [];

  const districtCfg = getDistrictConfigById(state.districtId);
  const specialScale = difficulty <= 0.1 ? 0 : Math.min(1, (difficulty - 0.1) / 0.45);

  for (let i = 0; i < obstacleCount; i++) {
    const lane = candidateLanes[i];
    const roll = nextRandom(state);
    let kind: ObstacleKind;
    if (state.waveCount <= 3 || difficulty < 0.12) {
      kind = roll < 0.62 ? 'hovercar' : 'roadblock';
    } else {
      const droneThresh = districtCfg.spawns.droneWeight * specialScale;
      const laserThresh = droneThresh + districtCfg.spawns.laserGateWeight * specialScale;
      if (roll < droneThresh) {
        kind = 'sweeper_drone';
      } else if (roll < laserThresh) {
        kind = nextRandom(state) < 0.5 ? 'laser_gate_low' : 'laser_gate_high';
      } else {
        const sub = (roll - laserThresh) / Math.max(0.01, 1 - laserThresh);
        if (sub < 0.36) kind = 'hovercar';
        else if (sub < 0.64) kind = 'cybervan';
        else if (sub < 0.84) kind = 'roadblock';
        else kind = 'overhead_sign';
      }
    }

    const zJitter = (nextRandom(state) - 0.5) * 6;
    const obsZ = zAnchor + zJitter;
    const obs = createObstacle(state, kind, lane, obsZ, difficulty);
    // Respect spawn-clearance buffer around any existing elevated rail's start/span/end
    if (!hasRailClearanceConflict(state.rails, lane, obs.z, obs.length * 0.5)) {
      state.obstacles.push(obs);
      spawnedObstacles.push(obs);
    }
  }

  let waveRail: RailEntity | null = null;
  let coinsSpawnedThisWave = false;

  // Spawn an elevated floating neon sign-rail every ~2–3 waves (only in a lane clear of obstacles at start/end!)
  const railRoll = nextRandom(state);
  if (railRoll < 0.36) {
    const railLen = 24 + nextRandom(state) * 12;
    const zStart = zAnchor + 4;
    const zEnd = zStart - railLen;

    // Prefer safeLane first, then any lane free of obstacles within the rail clearance buffer
    const preferredOrder: Array<-1 | 0 | 1> = [
      safeLane,
      ...lanes.filter((l) => l !== safeLane),
    ];
    const clearLane = preferredOrder.find(
      (lane) =>
        !hasObstacleRailConflict(state.obstacles, lane, zStart, zEnd) &&
        !hasRailClearanceConflict(state.rails, lane, (zStart + zEnd) * 0.5, railLen * 0.5, 10),
    );

    if (clearLane !== undefined) {
      waveRail = {
        id: state.nextEntityId++,
        lane: clearLane,
        x: LANE_X[clearLane],
        y: ELEVATED_RAIL_Y,
        zStart,
        zEnd,
        isOuter: false,
        colorIndex: state.waveCount % 2,
      };
      state.rails.push(waveRail);

      // Modest reward of 4 Tip Coins on ~35% of elevated rails
      if (nextRandom(state) < 0.35) {
        const railCoins = 4;
        for (let c = 0; c < railCoins; c++) {
          const frac = 0.16 + (c / (railCoins - 1)) * 0.68;
          state.coins.push({
            id: state.nextEntityId++,
            lane: clearLane,
            x: LANE_X[clearLane],
            y: ELEVATED_RAIL_Y + 1.05,
            z: zStart - railLen * frac,
            collected: false,
            magnetized: false,
          });
        }
        coinsSpawnedThisWave = true;
      }
    }
  } else if (railRoll < 0.56) {
    // Spawn a short outer neon guardrail burst segment on left or right
    const outerLane: -2 | 2 = nextRandom(state) < 0.5 ? -2 : 2;
    const railLen = 22 + nextRandom(state) * 10;
    const zStart = zAnchor + 4;
    const zEnd = zStart - railLen;
    waveRail = {
      id: state.nextEntityId++,
      lane: outerLane,
      x: LANE_X[outerLane],
      y: OUTER_RAIL_Y,
      zStart,
      zEnd,
      isOuter: true,
      colorIndex: outerLane < 0 ? 0 : 1,
    };
    state.rails.push(waveRail);

    // Cap the end of every outer grind burst with a crimson rail blocker so players must hop off!
    state.obstacles.push(createObstacle(state, 'rail_blocker', outerLane, zEnd - 5.5, difficulty));

    // Also guard the opposite outer rail so players cannot chill there either
    const otherOuter: -2 | 2 = outerLane === -2 ? 2 : -2;
    const otherZ = zAnchor - 6 - nextRandom(state) * 10;
    if (!hasObstaclePointConflict(state.obstacles, otherOuter, otherZ, 12)) {
      state.obstacles.push(createObstacle(state, 'rail_blocker', otherOuter, otherZ, difficulty));
    }

    if (nextRandom(state) < 0.32) {
      const railCoins = 4;
      for (let c = 0; c < railCoins; c++) {
        const frac = 0.14 + (c / (railCoins - 1)) * 0.66;
        state.coins.push({
          id: state.nextEntityId++,
          lane: outerLane,
          x: LANE_X[outerLane],
          y: OUTER_RAIL_Y + 1.05,
          z: zStart - railLen * frac,
          collected: false,
          magnetized: false,
        });
      }
      coinsSpawnedThisWave = true;
    }
  }

  // Always patrol BOTH left (-2) and right (+2) outer guardrails with high-voltage rail blockers
  // so players can never camp on either outer rail without dodging back onto the highway!
  const outerLanes: Array<-2 | 2> = [-2, 2];
  for (let oi = 0; oi < outerLanes.length; oi++) {
    const outerLane = outerLanes[oi];
    // Skip if this wave just placed an active burst rail on this side (already capped at its zEnd)
    if (waveRail && waveRail.isOuter && waveRail.lane === outerLane) continue;

    // Alternate guaranteed coverage per side while ramping extra dual-side blockers with difficulty
    const guaranteeSide = (state.waveCount + oi) % 2 === 0;
    if (guaranteeSide || nextRandom(state) < 0.16 + difficulty * 0.52) {
      const blockerZ = zAnchor - 4 - nextRandom(state) * (spacing * 0.45);
      if (!hasObstaclePointConflict(state.obstacles, outerLane, blockerZ, 13)) {
        state.obstacles.push(createObstacle(state, 'rail_blocker', outerLane, blockerZ, difficulty));
      }
    }
  }

  // Spawn at most ONE modest Tip Coin formation on ~34% of waves so coins feel earned, not cluttered
  if (!coinsSpawnedThisWave && nextRandom(state) < 0.34) {
    const jumpableObs = spawnedObstacles.find((o) => o.kind === 'roadblock' || o.kind === 'hovercar');
    if (jumpableObs && nextRandom(state) < 0.55) {
      // Parabolic jump arc of 4 Tip Coins arching over the barrier/car
      const arcOffsets = [-6.6, -2.2, 2.2, 6.6];
      const arcHeights = [1.45, 2.75, 2.75, 1.45];
      for (let c = 0; c < arcOffsets.length; c++) {
        state.coins.push({
          id: state.nextEntityId++,
          lane: jumpableObs.lane,
          x: LANE_X[jumpableObs.lane],
          y: arcHeights[c],
          z: jumpableObs.z + arcOffsets[c],
          collected: false,
          magnetized: false,
        });
      }
    } else {
      // Clean line of 4 Tip Coins down the guaranteed safe highway lane
      const coinLineStartZ = zAnchor + 6;
      for (let c = 0; c < 4; c++) {
        const cz = coinLineStartZ - c * 4.6;
        if (!hasObstaclePointConflict(state.obstacles, safeLane, cz, 2.6)) {
          state.coins.push({
            id: state.nextEntityId++,
            lane: safeLane,
            x: LANE_X[safeLane],
            y: 1.05,
            z: cz,
            collected: false,
            magnetized: false,
          });
        }
      }
    }
  }

  // Rarer, high-impact Spawnable Power-Ups (every 7–11 waves, NEVER overlapping obstacles,
  // and never stacking while Sky Overdrive is active or another uncollected Power-Up is ahead)
  if (state.player.skyOverdriveTimer <= 0 && state.powerUps.length === 0) {
    state.powerUpWaveCooldown -= 1;
    if (state.powerUpWaveCooldown <= 0) {
      const kind = pickNextPowerUpKind(state);
      let placed = false;

      // 35% chance to perch the power-up on top of an elevated highway rail (not outer rails)
      if (waveRail && !waveRail.isOuter && nextRandom(state) < 0.35) {
        const midRailZ = (waveRail.zStart + waveRail.zEnd) * 0.5;
        state.powerUps.push({
          id: state.nextEntityId++,
          kind,
          lane: waveRail.lane,
          x: waveRail.x,
          y: waveRail.y + 1.35,
          z: midRailZ,
          collected: false,
        });
        placed = true;
      }

      // Otherwise place in a verified clear highway lane with strict obstacle clearance buffer
      if (!placed) {
        const tryZOffsets = [zAnchor - spacing * 0.35, zAnchor + 2, zAnchor - spacing * 0.6];
        const tryLanes: Array<-1 | 0 | 1> = [safeLane, ...lanes.filter((l) => l !== safeLane)];
        outer: for (let li = 0; li < tryLanes.length; li++) {
          const lane = tryLanes[li];
          for (let zi = 0; zi < tryZOffsets.length; zi++) {
            const pz = tryZOffsets[zi];
            if (!hasObstaclePointConflict(state.obstacles, lane, pz, 5.5)) {
              state.powerUps.push({
                id: state.nextEntityId++,
                kind,
                lane,
                x: LANE_X[lane],
                y: 1.35,
                z: pz,
                collected: false,
              });
              placed = true;
              break outer;
            }
          }
        }
      }

      if (placed) {
        state.powerUpWaveCooldown = 7 + Math.floor(nextRandom(state) * 5); // Every 7–11 waves
      }
    }
  }

  // Balanced, non-spammy Thermal Boost Ring cadence: at most 1 ring every 4–5 waves
  // (with an earlier safety-net window when Pizza Heat dips below 35% so runs stay fair)
  state.ringWaveCooldown -= 1;
  const needsUrgentHeat = state.heat < 35 && state.ringWaveCooldown <= 1;
  if (state.ringWaveCooldown <= 0 || needsUrgentHeat) {
    let ringPlaced = false;
    // 32% chance to perch the Boost Ring above an elevated highway rail for skilled rail transfers
    if (waveRail && !waveRail.isOuter && nextRandom(state) < 0.32) {
      state.rings.push({
        id: state.nextEntityId++,
        lane: waveRail.lane,
        x: waveRail.x,
        y: waveRail.y + 1.5,
        z: waveRail.zStart - (waveRail.zStart - waveRail.zEnd) * 0.72,
        radius: 1.55,
        collected: false,
      });
      ringPlaced = true;
    }

    if (!ringPlaced) {
      const ringZ = zAnchor - spacing * 0.45;
      if (!hasObstaclePointConflict(state.obstacles, safeLane, ringZ, 3.5)) {
        state.rings.push({
          id: state.nextEntityId++,
          lane: safeLane,
          x: LANE_X[safeLane],
          y: 1.45,
          z: ringZ,
          radius: 1.55,
          collected: false,
        });
        ringPlaced = true;
      }
    }

    if (ringPlaced) {
      state.ringWaveCooldown = 3 + Math.floor(nextRandom(state) * 2); // Every 3–4 wider waves (~3.5–4.5s)
    }
  }

  // Interactive highway set-pieces (Turbo Overclock Pads & Neon Launch Ramps) weighted by active district
  if (state.waveCount >= 2 && state.player.skyOverdriveTimer <= 0) {
    state.setPieceWaveCooldown -= 1;
    if (state.setPieceWaveCooldown <= 0) {
      const rampRoll = nextRandom(state);
      const wantsRamp =
        waveRail && !waveRail.isOuter
          ? rampRoll < Math.max(0.45, districtCfg.spawns.launchRampChance)
          : rampRoll < districtCfg.spawns.launchRampChance;
      const wantsPad = !wantsRamp && nextRandom(state) < districtCfg.spawns.turboPadChance * 1.4;

      if (wantsRamp) {
        const targetLane =
          waveRail && !waveRail.isOuter ? (waveRail.lane as -1 | 0 | 1) : safeLane;
        const rampZ =
          waveRail && !waveRail.isOuter
            ? waveRail.zStart + 9.5
            : zAnchor - spacing * 0.15;
        if (!hasObstaclePointConflict(state.obstacles, targetLane, rampZ, 5.0)) {
          state.setPieces.push({
            id: state.nextEntityId++,
            kind: 'launch_ramp',
            lane: targetLane,
            x: LANE_X[targetLane],
            z: rampZ,
            width: 2.2,
            length: 4.4,
            triggered: false,
          });
          state.setPieceWaveCooldown = 2 + Math.floor(nextRandom(state) * 2);
        }
      } else if (wantsPad) {
        const padZ = zAnchor - spacing * 0.28;
        if (!hasObstaclePointConflict(state.obstacles, safeLane, padZ, 5.2)) {
          state.setPieces.push({
            id: state.nextEntityId++,
            kind: 'turbo_pad',
            lane: safeLane,
            x: LANE_X[safeLane],
            z: padZ,
            width: 2.2,
            length: 4.8,
            triggered: false,
          });
          state.setPieceWaveCooldown = 2 + Math.floor(nextRandom(state) * 2);
        }
      }
    }
  }
}

function createObstacle(
  state: SimState,
  kind: ObstacleKind,
  lane: -2 | -1 | 0 | 1 | 2,
  z: number,
  difficulty: number,
): ObstacleEntity {
  const colorIndex = Math.floor(nextRandom(state) * 4);
  if (kind === 'rail_blocker') {
    // High-voltage crimson laser gate clamped directly onto left (-2) or right (+2) outer grind rail.
    // Width 1.45 cleanly covers outer rail without touching adjacent highway lanes (-1 / +1).
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 1.45,
      height: OUTER_RAIL_Y + 2.45,
      clearanceBottom: OUTER_RAIL_Y - 0.3,
      length: 1.8,
      forwardSpeed: 0,
      colorIndex,
      nearMissChecked: false,
    };
  }
  if (kind === 'hovercar') {
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 1.85,
      height: 1.25,
      clearanceBottom: 0,
      length: 4.1,
      forwardSpeed: 10 + difficulty * 6,
      colorIndex,
      nearMissChecked: false,
    };
  }
  if (kind === 'cybervan') {
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 2.05,
      height: 2.35,
      clearanceBottom: 0,
      length: 5.8,
      forwardSpeed: 8 + difficulty * 5,
      colorIndex,
      nearMissChecked: false,
    };
  }
  if (kind === 'roadblock') {
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 2.35,
      height: 1.18,
      clearanceBottom: 0,
      length: 1.15,
      forwardSpeed: 0,
      colorIndex,
      nearMissChecked: false,
    };
  }
  if (kind === 'sweeper_drone') {
    const baseX = LANE_X[lane];
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: baseX,
      z,
      width: 1.55,
      height: 1.22,
      clearanceBottom: 0.22,
      length: 1.45,
      forwardSpeed: 4 + difficulty * 3,
      colorIndex,
      nearMissChecked: false,
      baseX,
      patrolAmp: 1.65,
      patrolFreq: 1.55 + difficulty * 0.65,
      patrolPhase: nextRandom(state) * Math.PI * 2,
    };
  }
  if (kind === 'laser_gate_low') {
    // Low horizontal plasma laser barrier: jump cleanly over (height 1.08) or switch lanes
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 2.55,
      height: 1.08,
      clearanceBottom: 0,
      length: 0.9,
      forwardSpeed: 0,
      colorIndex,
      nearMissChecked: false,
    };
  }
  if (kind === 'laser_gate_high') {
    // High twin-pylon plasma laser bar: duck underneath (clearanceBottom 1.15 > PLAYER_DUCK_HEIGHT 0.82)
    return {
      id: state.nextEntityId++,
      kind,
      lane,
      x: LANE_X[lane],
      z,
      width: 2.6,
      height: 3.15,
      clearanceBottom: 1.15,
      length: 1.0,
      forwardSpeed: 0,
      colorIndex,
      nearMissChecked: false,
    };
  }
  // overhead_sign: player must duck (PLAYER_DUCK_HEIGHT = 0.82 < clearanceBottom = 1.15) or dodge lane
  return {
    id: state.nextEntityId++,
    kind: 'overhead_sign',
    lane,
    x: LANE_X[lane],
    z,
    width: 2.6,
    height: 3.15,
    clearanceBottom: 1.15,
    length: 1.25,
    forwardSpeed: 0,
    colorIndex,
    nearMissChecked: false,
  };
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function triggerGameOver(state: SimState, reason: FailureReason): void {
  state.phase = 'gameover';
  const isRaceLike = state.gameMode === 'race' || state.gameMode === 'cup';
  if (isRaceLike && state.race.result === null) {
    state.race.result = 'loss';
    state.race.finishTime = state.runTime;
  }
  const finalEarnings = Math.round(state.earnings * 100) / 100;
  const isNewHighScore = finalEarnings > state.highScore;
  if (isNewHighScore) {
    state.highScore = finalEarnings;
  }
  const raceProfile =
    state.gameMode === 'cup'
      ? getBossProceduralProfile(state.boss.bossId)
      : state.gameMode === 'race'
        ? generateProceduralRivalProfile(0, state.rival.profileSeed)
        : null;
  state.lastSummary = {
    earnings: finalEarnings,
    distance: Math.round(state.distance),
    maxMultiplier: state.maxMultiplier,
    nearMisses: state.nearMisses,
    ringsCollected: state.ringsCollected,
    coinsCollected: state.coinsCollected,
    rivalsOvertaken: state.rivalsOvertaken,
    districtsCrossed: state.districtsCrossed,
    failureReason: reason,
    isNewHighScore,
    highScore: state.highScore,
    gameMode: state.gameMode,
    raceTier: state.race.tier,
    raceTierName: state.race.tierName,
    raceResult: state.race.result,
    raceTargetDistance: state.race.targetDistance,
    raceFinishTime: state.race.finishTime,
    raceGapMeters: Math.round(state.race.leadMeters),
    racePlayerCheckpointsWon: state.race.playerCheckpointsWon,
    raceRivalCheckpointsWon: state.race.rivalCheckpointsWon,
    rivalCallsign: state.rival.callsign,
    rivalArchetypeLabel: raceProfile?.archetypeLabel,
    cupBossId: state.gameMode === 'cup' ? state.boss.bossId : undefined,
    cupStageNumber: state.gameMode === 'cup' ? state.boss.stageNumber : undefined,
    cupBossTitle: state.gameMode === 'cup' ? state.boss.title : undefined,
    cupTrophyName: state.gameMode === 'cup' ? state.boss.trophyName : undefined,
    cupStaggersLanded: state.gameMode === 'cup' ? state.boss.staggersLanded : undefined,
    cupRewardSkinId: state.gameMode === 'cup' ? state.boss.rewardSkinId : undefined,
  };
}

export function stepSimulation(state: SimState, input: SimInput, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.events.length = 0;

  if (state.phase === 'paused' || state.phase === 'gameover') {
    return;
  }

  state.elapsed += dt;

  // Title screen ambient cruise
  if (state.phase === 'title') {
    state.speed = TITLE_CRUISE_SPEED;
    state.distance += state.speed * dt;
    const p = state.player;
    p.x = damp(p.x, Math.sin(state.elapsed * 0.55) * 1.4, 3.0, dt);
    p.y = 0;
    p.bankAngle = -Math.cos(state.elapsed * 0.55) * 0.14;
    p.pitchAngle = 0;
    p.squashX = 1;
    p.squashY = 1;
    // Scroll decorative rings, coins, power-ups & rails gently on title screen
    const dz = state.speed * dt;
    for (let i = state.rings.length - 1; i >= 0; i--) {
      state.rings[i].z += dz;
      if (state.rings[i].z > DESPAWN_Z) state.rings.splice(i, 1);
    }
    for (let i = state.coins.length - 1; i >= 0; i--) {
      state.coins[i].z += dz;
      if (state.coins[i].z > DESPAWN_Z) state.coins.splice(i, 1);
    }
    for (let i = state.powerUps.length - 1; i >= 0; i--) {
      state.powerUps[i].z += dz;
      if (state.powerUps[i].z > DESPAWN_Z) state.powerUps.splice(i, 1);
    }
    for (let i = state.rails.length - 1; i >= 0; i--) {
      state.rails[i].zStart += dz;
      state.rails[i].zEnd += dz;
      if (state.rails[i].zEnd > DESPAWN_Z) state.rails.splice(i, 1);
    }
    state.nextWaveZ += dz;
    while (state.nextWaveZ > SPAWN_Z_START) {
      // Spawn sparse scenic rings & coins on title
      const zAnchor = state.nextWaveZ;
      state.nextWaveZ -= 42;
      const lane = ([-1, 0, 1] as const)[Math.floor(nextRandom(state) * 3)];
      state.rings.push({
        id: state.nextEntityId++,
        lane,
        x: LANE_X[lane],
        y: 1.5,
        z: zAnchor,
        radius: 1.55,
        collected: false,
      });
      for (let c = 0; c < 4; c++) {
        state.coins.push({
          id: state.nextEntityId++,
          lane,
          x: LANE_X[lane],
          y: 1.05,
          z: zAnchor + 14 - c * 4.2,
          collected: false,
          magnetized: false,
        });
      }
    }
    return;
  }

  // Real-time decay for visual juice timers (runs even during hitstop)
  if (state.cameraTrauma > 0) {
    state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 2.1);
  }
  if (state.screenFlashTimer > 0) {
    state.screenFlashTimer = Math.max(0, state.screenFlashTimer - dt);
    if (state.screenFlashTimer <= 0) state.screenFlashType = 'none';
  }
  if (state.player.hitFlashTimer > 0) {
    state.player.hitFlashTimer = Math.max(0, state.player.hitFlashTimer - dt);
  }

  // Handle post-crash or post-race-finish beat before showing Result / Game Over modal
  if (state.pendingGameOverReason !== null || state.pendingRaceResult !== null) {
    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
      return;
    }
    state.crashSequenceTimer -= dt;
    state.speed = Math.max(0, state.speed - (state.pendingRaceResult === 'win' ? 26 : 65) * dt);
    if (state.pendingGameOverReason !== null) {
      state.player.bankAngle = damp(state.player.bankAngle, 0.55, 6, dt);
    }
    if (state.crashSequenceTimer <= 0) {
      const reason =
        state.pendingGameOverReason ??
        (state.pendingRaceResult === 'loss' ? 'rival_finished' : null);
      state.pendingGameOverReason = null;
      state.pendingRaceResult = null;
      triggerGameOver(state, reason);
    }
    return;
  }

  // Sim hitstop freeze
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  // Slow-mo micro-pulse on near-misses
  let timeScale = 1.0;
  if (state.nearMissPulseTimer > 0) {
    state.nearMissPulseTimer = Math.max(0, state.nearMissPulseTimer - dt);
    timeScale = NEAR_MISS_TIME_SCALE;
  }

  const simDt = dt * timeScale;
  state.runTime += simDt;
  if (state.nearMissCooldownTimer > 0) {
    state.nearMissCooldownTimer = Math.max(0, state.nearMissCooldownTimer - simDt);
  }

  const p = state.player;
  p.lastLaneSwitchAge = Math.min(99, p.lastLaneSwitchAge + simDt);

  // 1. Power-Up Timers, Speed Progression & Boost
  if (p.magnetTimer > 0) {
    p.magnetTimer = Math.max(0, p.magnetTimer - simDt);
  }
  if (p.doubleTipsTimer > 0) {
    p.doubleTipsTimer = Math.max(0, p.doubleTipsTimer - simDt);
  }
  if (p.invulnTimer > 0) {
    p.invulnTimer = Math.max(0, p.invulnTimer - simDt);
  }
  if (p.coinChainTimer > 0) {
    p.coinChainTimer = Math.max(0, p.coinChainTimer - simDt);
    if (p.coinChainTimer <= 0) {
      p.coinChainCount = 0;
    }
  }
  if (p.skyOverdriveTimer > 0) {
    p.skyOverdriveTimer = Math.max(0, p.skyOverdriveTimer - simDt);
    if (p.skyOverdriveTimer <= 0) {
      // Smoothly descend back to highway with 1.5 seconds of crash invulnerability
      p.skyDescending = true;
      p.invulnTimer = Math.max(p.invulnTimer, INVULN_DURATION);
      p.vy = -4.2;
      state.events.push({ type: 'sky_end' });
    }
  }

  const inSkyOverdrive = p.skyOverdriveTimer > 0;

  const districtCfg = getDistrictConfigById(state.districtId);
  const speedTimeRamp = state.runTime * SPEED_RAMP_PER_SECOND * 0.72;
  const speedDistRamp = Math.min(12.0, (state.distance / 1000) * 6.5);
  const loopBonus = Math.min(6.0, (state.districtLoop - 1) * 2.5);
  state.baseSpeed = Math.min(
    MAX_BASE_SPEED + loopBonus,
    BASE_SPEED + speedTimeRamp + speedDistRamp + districtCfg.spawns.speedBonus + loopBonus,
  );
  if (p.boostTimer > 0) {
    p.boostTimer = Math.max(0, p.boostTimer - simDt);
  }
  const boostBonus = p.boostTimer > 0 ? BOOST_SPEED_BONUS * Math.min(1, p.boostTimer * 2.5) : 0;
  const skyBonus = inSkyOverdrive ? SKY_OVERDRIVE_SPEED_BONUS : 0;
  const grindBonus = p.isGrinding ? GRIND_SPEED_BONUS : 0;
  const slipstreamBonus =
    state.rival.active && state.rival.aiState === 'drafting' && state.rival.slipstreamActive
      ? RIVAL_DRAFT_SPEED_BONUS
      : 0;
  const overtakeSurgeBonus =
    state.rival.active && state.rival.aiState === 'overtake_ready' ? RIVAL_OVERTAKE_SURGE_BONUS : 0;
  const targetSpeed =
    state.baseSpeed +
    Math.max(boostBonus, skyBonus, overtakeSurgeBonus) +
    grindBonus +
    slipstreamBonus;
  state.speed = damp(state.speed, targetSpeed, 7.5, simDt);

  // 2. Lane Switching & Outer Rail Entry/Exit
  const prevLane = p.lane;
  if (input.leftPressed) {
    if (p.lane > -1) {
      p.lane = (p.lane - 1) as PlayerState['lane'];
    } else if (!inSkyOverdrive && !p.skyDescending && p.lane === -1 && (!p.isGrounded || p.y > 0.25)) {
      // Jump onto left outer neon guardrail!
      p.lane = -2;
    }
  }
  if (input.rightPressed) {
    if (p.lane < 1) {
      p.lane = (p.lane + 1) as PlayerState['lane'];
    } else if (!inSkyOverdrive && !p.skyDescending && p.lane === 1 && (!p.isGrounded || p.y > 0.25)) {
      // Jump onto right outer neon guardrail!
      p.lane = 2;
    }
  }

  if (p.lane !== prevLane) {
    p.previousLane = prevLane;
    p.lastLaneSwitchAge = 0;
    state.events.push({ type: 'lane_switch' });
    // If leaving a grind rail laterally, detach cleanly with 0.3s rail-exit grace & coyote time
    if (p.isGrinding) {
      p.isGrinding = false;
      p.activeRailId = null;
      p.vy = Math.max(p.vy, 2.2);
      p.coyoteTimer = RAIL_EXIT_GRACE_TIME;
      p.railExitGraceTimer = RAIL_EXIT_GRACE_TIME;
      state.events.push({ type: 'rail_end' });
    }
  }

  const targetX = LANE_X[p.lane];
  const prevX = p.x;
  p.x = damp(p.x, targetX, 16.5, simDt);
  const lateralVel = simDt > 0 ? (p.x - prevX) / simDt : 0;

  // 3. Jump buffering, Coyote time, Variable Jump Cut & Fast-fall / Duck (disabled during skyline flight)
  if (!inSkyOverdrive) {
    if (input.jumpPressed) {
      p.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - simDt);
    }

    if (p.isGrounded) {
      p.coyoteTimer = COYOTE_TIME;
    } else if (p.isGrinding) {
      p.coyoteTimer = RAIL_EXIT_GRACE_TIME;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - simDt);
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      const wasGrinding = p.isGrinding;
      const wasOuter = p.lane === -2 || p.lane === 2;
      p.isGrounded = false;
      p.isGrinding = false;
      p.activeRailId = null;
      p.isDucking = false;
      p.duckTimer = 0;
      p.coyoteTimer = 0;
      p.railExitGraceTimer = 0;
      p.jumpBufferTimer = 0;
      p.vy = wasGrinding ? RAIL_HOP_VELOCITY : JUMP_VELOCITY;
      p.squashX = 0.84;
      p.squashY = 1.2;
      if (wasOuter) {
        p.lane = p.lane < 0 ? -1 : 1;
      }
      state.events.push({ type: 'jump' });
      if (wasGrinding) {
        state.events.push({ type: 'rail_end' });
      }
    }

    // Variable jump height cut when jump key released early while ascending
    if (!input.jumpHeld && p.vy > 5.5 && !p.isGrinding && p.railExitGraceTimer <= 0) {
      p.vy *= Math.pow(0.45, simDt * 14);
    }

    // Fast-fall (in air) OR Duck/Tuck (on ground)
    if (input.downPressed) {
      if (!p.isGrounded && !p.isGrinding) {
        p.railExitGraceTimer = 0;
        p.skyDescending = false;
        p.vy = Math.min(p.vy, FAST_FALL_VELOCITY);
        p.squashX = 0.88;
        p.squashY = 1.15;
        state.events.push({ type: 'fast_fall' });
      } else if (p.isGrounded) {
        p.isDucking = true;
        p.duckTimer = DUCK_DURATION;
        p.squashX = 1.22;
        p.squashY = 0.72;
        state.events.push({ type: 'duck' });
      } else if (p.isGrinding) {
        p.isGrinding = false;
        p.activeRailId = null;
        p.railExitGraceTimer = 0;
        if (p.lane === -2) p.lane = -1;
        if (p.lane === 2) p.lane = 1;
        p.vy = FAST_FALL_VELOCITY * 0.75;
        state.events.push({ type: 'rail_end' });
        state.events.push({ type: 'fast_fall' });
      }
    }

    if (p.isDucking) {
      if (!input.downHeld) {
        p.duckTimer -= simDt;
      } else {
        p.duckTimer = Math.max(p.duckTimer - simDt * 0.45, 0.08);
      }
      if (p.duckTimer <= 0) {
        p.isDucking = false;
        p.duckTimer = 0;
      }
    }
  } else {
    p.jumpBufferTimer = 0;
    p.isDucking = false;
    p.duckTimer = 0;
  }

  // 4. Vertical motion: Sky Overdrive climb/flight, smooth descent, or highway gravity/rail snap
  const prevY = p.y;
  if (inSkyOverdrive) {
    p.isGrounded = false;
    p.isGrinding = false;
    p.activeRailId = null;
    p.y = damp(p.y, SKY_OVERDRIVE_Y, 8.5, simDt);
    p.vy = 0;
  } else if (p.skyDescending) {
    // Smooth controlled hover descent back to highway
    p.vy = damp(p.vy, -9.8, 5.2, simDt);
    p.y += p.vy * simDt;
  } else if (!p.isGrinding) {
    if (p.railExitGraceTimer > 0) {
      p.railExitGraceTimer = Math.max(0, p.railExitGraceTimer - simDt);
      p.vy = damp(p.vy, 0, 12, simDt);
      p.y += p.vy * simDt;
    } else {
      p.vy -= GRAVITY * simDt;
      p.y += p.vy * simDt;
    }
  }

  // 5. Advance world entities toward +Z
  const dz = state.speed * simDt;
  const effMult = getEffectiveMultiplier(state);
  state.distance += dz;
  state.earnings += dz * DISTANCE_DOLLARS_PER_METER * effMult;
  state.maxMultiplier = Math.max(state.maxMultiplier, effMult);

  // Check dynamic city district boundary crossings
  const nextDistrict = getDistrictForDistance(state.distance);
  if (nextDistrict.id !== state.districtId || nextDistrict.loop !== state.districtLoop) {
    state.districtId = nextDistrict.id;
    state.districtLoop = nextDistrict.loop;
    state.districtsCrossed += 1;
    state.events.push({
      type: 'district_enter',
      label: nextDistrict.config.name,
      sublabel:
        nextDistrict.loop > 1
          ? `LOOP ${nextDistrict.loop} · ${nextDistrict.config.tag}`
          : nextDistrict.config.tag,
      accent: nextDistrict.config.accent,
      districtId: nextDistrict.id,
    });
    state.events.push({
      type: 'dispatch',
      label: nextDistrict.config.dispatchLine,
      accent: nextDistrict.config.accent,
    });
  }

  // Continuously spawn dense bonus Tip Coin & Boost Ring skyline trails during Sky Overdrive
  if (inSkyOverdrive) {
    state.skyTrailNextZ += dz;
    if (p.skyOverdriveTimer > 0.55 && state.skyTrailNextZ > SPAWN_Z_START) {
      spawnSkyOverdriveTrail(state, state.skyTrailNextZ, SPAWN_Z_START);
    }
  }

  // 5b. Move & check Interactive Set-Pieces (Turbo Overclock Pads & Neon Launch Ramps)
  for (let i = state.setPieces.length - 1; i >= 0; i--) {
    const sp = state.setPieces[i];
    sp.z += dz;
    if (sp.z > DESPAWN_Z) {
      state.setPieces.splice(i, 1);
      continue;
    }

    if (
      !sp.triggered &&
      !inSkyOverdrive &&
      !p.skyDescending &&
      Math.abs(sp.z) <= sp.length * 0.52 &&
      Math.abs(p.x - sp.x) <= sp.width * 0.56
    ) {
      if (sp.kind === 'turbo_pad' && p.y <= 0.65) {
        sp.triggered = true;
        state.turboPadsHit += 1;
        p.boostTimer = Math.max(
          p.boostTimer,
          TURBO_PAD_BOOST_DURATION + state.perkModifiers.boostDurationBonus,
        );
        state.heat = Math.min(MAX_HEAT, state.heat + TURBO_PAD_HEAT_GAIN);
        state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
        const padBonus =
          TURBO_PAD_BASE_TIP * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
        state.earnings += padBonus;
        state.screenFlashType = 'boost';
        state.screenFlashTimer = 0.28;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.16);
        if (state.rival.active && state.rival.aiState === 'drafting') {
          state.rival.overtakeProgress = Math.min(100, state.rival.overtakeProgress + 20);
        }
        state.events.push({
          type: 'turbo_pad',
          label: 'TURBO PAD!',
          sublabel: `+${TURBO_PAD_HEAT_GAIN}% HEAT · +$${padBonus.toFixed(2)}`,
          accent: 'cyan',
          value: padBonus,
          x: sp.x,
          y: 0.25,
          z: sp.z,
        });
      } else if (sp.kind === 'launch_ramp' && p.y <= 0.85 && !p.isGrinding) {
        sp.triggered = true;
        p.isGrounded = false;
        p.isDucking = false;
        p.duckTimer = 0;
        p.coyoteTimer = 0;
        p.railExitGraceTimer = 0;
        p.y = Math.max(p.y, 0.12);
        p.vy = Math.max(p.vy, LAUNCH_RAMP_VELOCITY);
        p.squashX = 0.82;
        p.squashY = 1.24;
        const rampBonus =
          LAUNCH_RAMP_BASE_TIP * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
        state.earnings += rampBonus;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.14);
        state.events.push({
          type: 'launch_ramp',
          label: 'AIR LAUNCH!',
          sublabel: `+$${rampBonus.toFixed(2)} AIR BONUS`,
          accent: 'amber',
          value: rampBonus,
          x: sp.x,
          y: 0.65,
          z: sp.z,
        });
      }
    }
  }

  // Move rails & check rail grinding
  let stillOnActiveRail = false;
  for (let i = state.rails.length - 1; i >= 0; i--) {
    const rail = state.rails[i];
    rail.zStart += dz;
    rail.zEnd += dz;

    if (rail.zEnd > DESPAWN_Z) {
      state.rails.splice(i, 1);
      continue;
    }

    if (inSkyOverdrive || p.skyDescending) continue;

    const inZ = rail.zStart >= -0.8 && rail.zEnd <= 0.8;
    const sameTrack = Math.abs(p.x - rail.x) < 1.15;

    if (p.isGrinding && p.activeRailId === rail.id) {
      if (inZ && sameTrack) {
        stillOnActiveRail = true;
        p.y = rail.y;
        p.vy = 0;
      }
    } else if (!p.isGrinding && inZ && sameTrack) {
      const descendingOnto = prevY >= rail.y - 0.35 && p.y <= rail.y + 0.38 && p.vy <= 3.5;
      const outerSnap = rail.isOuter && p.lane === rail.lane && p.y <= rail.y + 0.9 && p.y >= 0.1;
      if (descendingOnto || outerSnap) {
        p.isGrinding = true;
        p.isGrounded = false;
        p.isDucking = false;
        p.activeRailId = rail.id;
        p.y = rail.y;
        p.vy = 0;
        p.squashX = 1.18;
        p.squashY = 0.82;
        stillOnActiveRail = true;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.14);
        state.events.push({
          type: 'rail_start',
          label: 'RAIL GRIND!',
          accent: 'cyan',
        });
      }
    }
  }

  // Allow grinding continuous outer edge guardrails when jumped onto outer lane
  if (!inSkyOverdrive && !p.skyDescending && !stillOnActiveRail && (p.lane === -2 || p.lane === 2)) {
    if (p.y <= OUTER_RAIL_Y + 0.35 && p.vy <= 3.0) {
      if (!p.isGrinding) {
        p.isGrinding = true;
        p.isGrounded = false;
        p.activeRailId = -1;
        p.squashX = 1.16;
        p.squashY = 0.84;
        state.events.push({
          type: 'rail_start',
          label: 'RAIL GRIND!',
          accent: 'cyan',
        });
      }
      stillOnActiveRail = true;
      p.y = OUTER_RAIL_Y;
      p.vy = 0;
    }
  }

  if (p.isGrinding && !stillOnActiveRail) {
    p.isGrinding = false;
    p.activeRailId = null;
    p.vy = 1.8;
    p.coyoteTimer = RAIL_EXIT_GRACE_TIME;
    p.railExitGraceTimer = RAIL_EXIT_GRACE_TIME;
    state.events.push({ type: 'rail_end' });
  }

  if (p.isGrinding) {
    p.grindDuration += simDt;
    p.grindMultiAccum += simDt;
    state.grindDistance += dz;
    state.earnings += GRIND_DOLLARS_PER_SEC * getEffectiveMultiplier(state) * simDt;
    if (p.grindMultiAccum >= GRIND_MULTIPLIER_INTERVAL) {
      p.grindMultiAccum -= GRIND_MULTIPLIER_INTERVAL;
      if (state.multiplier < MAX_MULTIPLIER) {
        state.multiplier += 1;
        state.maxMultiplier = Math.max(state.maxMultiplier, getEffectiveMultiplier(state));
        state.events.push({
          type: 'dispatch',
          label: `GRIND COMBO! TIP MULTIPLIER ${getEffectiveMultiplier(state)}X`,
          accent: 'cyan',
        });
      }
    }
  } else {
    p.grindDuration = 0;
    p.grindMultiAccum = 0;
  }

  // Ground landing check
  if (!inSkyOverdrive && !p.isGrinding && p.y <= 0) {
    if (!p.isGrounded && p.vy < -4.5) {
      const impactWeight = Math.min(1, Math.abs(p.vy) / 24);
      p.squashX = 1 + 0.24 * impactWeight;
      p.squashY = 1 - 0.24 * impactWeight;
      state.events.push({ type: 'land', value: impactWeight });
    }
    p.y = 0;
    p.vy = 0;
    p.isGrounded = true;
    p.skyDescending = false;
    if (p.lane === -2) p.lane = -1;
    if (p.lane === 2) p.lane = 1;
  }

  // Vespa procedural visual tilt & squash damping
  const targetBank =
    Math.max(-0.48, Math.min(0.48, -lateralVel * 0.032)) +
    (p.isGrinding ? (p.lane < 0 ? -0.18 : p.lane > 0 ? 0.18 : 0.1) : 0);
  p.bankAngle = damp(p.bankAngle, targetBank, 14, simDt);

  const targetPitch = inSkyOverdrive
    ? p.y < SKY_OVERDRIVE_Y - 0.8
      ? 0.28
      : -0.12
    : p.skyDescending
      ? -0.2
      : !p.isGrounded && !p.isGrinding
        ? Math.max(-0.28, Math.min(0.32, p.vy * 0.024))
        : p.boostTimer > 0
          ? -0.14
          : p.isDucking
            ? -0.16
            : 0;
  p.pitchAngle = damp(p.pitchAngle, targetPitch, 12, simDt);
  p.squashX = damp(p.squashX, 1, 14, simDt);
  p.squashY = damp(p.squashY, 1, 14, simDt);

  // 6. Move Collectible Tip Coins (with Tip Magnet attraction) & Check Pickups
  const playerHeight = p.isDucking ? PLAYER_DUCK_HEIGHT : PLAYER_BASE_HEIGHT;
  const playerCenterY = p.y + playerHeight * 0.5;
  const magnetActive = p.magnetTimer > 0;

  for (let i = state.coins.length - 1; i >= 0; i--) {
    const coin = state.coins[i];
    coin.z += dz;

    if (coin.z > DESPAWN_Z || coin.collected) {
      state.coins.splice(i, 1);
      continue;
    }

    if (magnetActive && coin.z >= -MAGNET_COIN_RANGE && coin.z <= 3.5) {
      coin.magnetized = true;
      const pullRate = 11.5;
      coin.x = damp(coin.x, p.x, pullRate, simDt);
      coin.y = damp(coin.y, playerCenterY, pullRate, simDt);
      coin.z = damp(coin.z, 0, 8.5, simDt);
    } else {
      coin.magnetized = false;
    }

    if (Math.abs(coin.z) < 1.65) {
      const dx = p.x - coin.x;
      const dy = playerCenterY - coin.y;
      const pickupRad = TIP_COIN_RADIUS + (coin.magnetized ? 0.95 : 0.65);
      if (dx * dx + dy * dy <= pickupRad * pickupRad) {
        coin.collected = true;
        state.coinsCollected += 1;
        p.coinChainCount = p.coinChainTimer > 0 ? Math.min(12, p.coinChainCount + 1) : 1;
        p.coinChainTimer = COIN_CHAIN_WINDOW;
        const coinValue =
          TIP_COIN_BASE_VALUE * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
        state.earnings += coinValue;
        state.events.push({
          type: 'tip_coin',
          value: coinValue,
          chainStep: p.coinChainCount,
          x: coin.x,
          y: coin.y,
          z: coin.z,
        });
        state.coins.splice(i, 1);
      }
    }
  }

  // 7. Move 4 Spawnable Power-Ups & Check Pickups
  const powerUpScale = state.perkModifiers.powerUpDurationMultiplier;
  for (let i = state.powerUps.length - 1; i >= 0; i--) {
    const pu = state.powerUps[i];
    pu.z += dz;

    if (pu.z > DESPAWN_Z || pu.collected) {
      state.powerUps.splice(i, 1);
      continue;
    }

    if (Math.abs(pu.z) < 2.1) {
      const dx = p.x - pu.x;
      const dy = playerCenterY - pu.y;
      if (dx * dx + dy * dy <= 1.65 * 1.65) {
        pu.collected = true;
        state.screenFlashType = 'powerup';
        state.screenFlashTimer = 0.38;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.22);

        if (pu.kind === 'magnet') {
          const dur = Math.round(POWERUP_MAGNET_DURATION * powerUpScale * 10) / 10;
          p.magnetTimer = dur;
          state.events.push({
            type: 'powerup_pickup',
            powerUpKind: 'magnet',
            label: 'TIP MAGNET!',
            sublabel: `AUTO-PULLING COINS & RINGS · ${dur}S`,
            accent: 'cyan',
            x: pu.x,
            y: pu.y,
            z: pu.z,
          });
        } else if (pu.kind === 'sky_overdrive') {
          p.skyOverdriveTimer = POWERUP_SKY_DURATION * powerUpScale;
          p.skyDescending = false;
          p.isGrinding = false;
          p.activeRailId = null;
          p.isDucking = false;
          if (p.lane === -2) p.lane = -1;
          if (p.lane === 2) p.lane = 1;
          // Pre-seed a dense skyline trail of bonus Tip Coins & Boost Rings immediately ahead!
          state.skyRingCounter = 0;
          spawnSkyOverdriveTrail(state, -24, SPAWN_Z_START);
          state.events.push({
            type: 'powerup_pickup',
            powerUpKind: 'sky_overdrive',
            label: 'SKY OVERDRIVE!',
            sublabel: 'SKYLINE FLIGHT · HEAT LOCKED',
            accent: 'magenta',
            x: pu.x,
            y: pu.y,
            z: pu.z,
          });
        } else if (pu.kind === 'double_tips') {
          const dur = Math.round(POWERUP_DOUBLE_TIPS_DURATION * powerUpScale * 10) / 10;
          p.doubleTipsTimer = dur;
          state.maxMultiplier = Math.max(state.maxMultiplier, getEffectiveMultiplier(state));
          state.events.push({
            type: 'powerup_pickup',
            powerUpKind: 'double_tips',
            label: '2X TIPS!',
            sublabel: `${getEffectiveMultiplier(state)}X ACTIVE MULTIPLIER · ${dur}S`,
            accent: 'gold',
            x: pu.x,
            y: pu.y,
            z: pu.z,
          });
        } else {
          p.hasNanoShield = true;
          state.events.push({
            type: 'powerup_pickup',
            powerUpKind: 'nano_shield',
            label: 'NANO-SHIELD!',
            sublabel: 'CRASH PROTECTION ONLINE',
            accent: 'emerald',
            x: pu.x,
            y: pu.y,
            z: pu.z,
          });
        }

        state.powerUps.splice(i, 1);
      }
    }
  }

  // 8. Move Thermal Boost Rings (slightly curved toward vespa when Tip Magnet is active) & Check Pickups
  for (let i = state.rings.length - 1; i >= 0; i--) {
    const ring = state.rings[i];
    ring.z += dz;
    if (ring.z > DESPAWN_Z) {
      state.rings.splice(i, 1);
      continue;
    }

    // Tip Magnet gently curves nearby Thermal Boost Rings toward the vespa
    if (
      !ring.collected &&
      magnetActive &&
      ring.z >= -MAGNET_RING_RANGE &&
      ring.z <= 2.0 &&
      Math.abs(ring.y - playerCenterY) < 4.5
    ) {
      ring.magnetized = true;
      ring.x = damp(ring.x, p.x, 2.35, simDt);
      ring.y = damp(ring.y, playerCenterY, 1.85, simDt);
    } else {
      ring.magnetized = false;
    }

    if (!ring.collected && Math.abs(ring.z) < 1.65) {
      const dx = p.x - ring.x;
      const dy = playerCenterY - ring.y;
      const pickupR = ring.radius + 0.15;
      if (Math.abs(dx) <= 1.55 && dx * dx + dy * dy <= pickupR * pickupR) {
        ring.collected = true;
        state.ringsCollected += 1;
        state.heat = Math.min(MAX_HEAT, state.heat + BOOST_RING_HEAT_GAIN);
        state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
        p.boostTimer = BOOST_DURATION + state.perkModifiers.boostDurationBonus;
        state.multiplier = Math.min(MAX_MULTIPLIER, state.multiplier + 1);
        const currentEffMult = getEffectiveMultiplier(state);
        state.maxMultiplier = Math.max(state.maxMultiplier, currentEffMult);
        const bonus = BOOST_RING_BASE_TIP * currentEffMult * state.perkModifiers.tipPayoutMultiplier;
        state.earnings += bonus;
        state.screenFlashType = 'boost';
        state.screenFlashTimer = 0.35;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.2);

        if (state.rival.active && state.rival.aiState === 'drafting') {
          state.rival.overtakeProgress = Math.min(100, state.rival.overtakeProgress + 24);
        }
        state.events.push({
          type: 'boost_ring',
          label: 'PIZZA HOT!',
          sublabel: `+25% HEAT · ${currentEffMult}X TIP`,
          accent: 'amber',
          value: bonus,
        });
        if (state.ringsCollected % 3 === 1) {
          const line = DISPATCH_LINES[(state.ringsCollected + state.waveCount) % DISPATCH_LINES.length];
          state.events.push({
            type: 'dispatch',
            label: line,
            accent: 'amber',
          });
        }
      }
    }
  }

  // 9. Move Obstacles, Check Collisions (with Nano-Shield & Invulnerability), & Near-Misses
  const pMinX = p.x - PLAYER_HALF_WIDTH;
  const pMaxX = p.x + PLAYER_HALF_WIDTH;
  const pMinY = p.y + 0.08;
  const pMaxY = p.y + playerHeight;
  const pMinZ = -PLAYER_HALF_LENGTH;
  const pMaxZ = PLAYER_HALF_LENGTH;

  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const obs = state.obstacles[i];
    const relSpeed = Math.max(8, state.speed - obs.forwardSpeed);
    obs.z += relSpeed * simDt;

    if (
      obs.kind === 'sweeper_drone' &&
      obs.baseX !== undefined &&
      obs.patrolAmp !== undefined &&
      obs.patrolFreq !== undefined &&
      obs.patrolPhase !== undefined
    ) {
      const nextX = obs.baseX + Math.sin(state.elapsed * obs.patrolFreq + obs.patrolPhase) * obs.patrolAmp;
      obs.x = Math.max(-3.65, Math.min(3.65, nextX));
    }

    if (obs.z > DESPAWN_Z) {
      state.obstacles.splice(i, 1);
      continue;
    }

    const oMinX = obs.x - obs.width * 0.46;
    const oMaxX = obs.x + obs.width * 0.46;
    const oMinY = obs.clearanceBottom;
    const oMaxY = obs.height;
    const oMinZ = obs.z - obs.length * 0.48;
    const oMaxZ = obs.z + obs.length * 0.48;

    const overlapX = pMaxX > oMinX && pMinX < oMaxX;
    // Ground-level traffic/barriers (clearanceBottom === 0) must never collide while player is elevated on a rail,
    // EXCEPT rail_blocker hazards which are clamped directly onto the outer left/right grind rails!
    const isRailBlocker = obs.kind === 'rail_blocker';
    const isGroundHazard = (obs.clearanceBottom === 0 || obs.kind === 'sweeper_drone') && !isRailBlocker;
    const elevatedOnRail = p.isGrinding && p.y >= OUTER_RAIL_Y - 0.05;
    const overlapY =
      !isRailBlocker && elevatedOnRail && (isGroundHazard || p.y >= ELEVATED_RAIL_Y - 0.1)
        ? false
        : pMaxY > oMinY && pMinY < oMaxY;
    const overlapZ = pMaxZ > oMinZ && pMinZ < oMaxZ;

    if (overlapX && overlapY && overlapZ) {
      // Sky Overdrive or active 1.5s grace invulnerability safely ignores crashes
      if (inSkyOverdrive || p.invulnTimer > 0) {
        continue;
      }

      // Nano-Shield absorbs 1 crash, shatters obstacle with sparks, screen shake & 1.5s invulnerability!
      if (p.hasNanoShield) {
        p.hasNanoShield = false;
        p.invulnTimer = INVULN_DURATION;
        state.hitstopTimer = 0.045;
        state.cameraTrauma = 0.85;
        state.screenFlashType = 'shield';
        state.screenFlashTimer = 0.42;
        p.hitFlashTimer = 0.18;
        state.events.push({
          type: 'shield_shatter',
          label: 'SHIELD SAVED!',
          sublabel: 'OBSTACLE SHATTERED · 1.5S GRACE',
          accent: 'emerald',
          x: obs.x,
          y: Math.max(0.9, obs.height * 0.5),
          z: obs.z,
        });
        state.obstacles.splice(i, 1);
        continue;
      }

      // Head-on crash!
      state.hitstopTimer = CRASH_HITSTOP;
      state.crashSequenceTimer = CRASH_DELAY_TO_GAMEOVER;
      state.pendingGameOverReason = 'collision';
      state.cameraTrauma = 1.0;
      state.screenFlashType = 'crash';
      state.screenFlashTimer = 0.45;
      p.hitFlashTimer = 0.25;
      state.events.push({
        type: 'crash',
        label: 'IMPACT! DELIVERY WRECKED',
        accent: 'red',
      });
      return;
    }

    // Near-miss detection right as obstacle passes behind player
    // Only reward genuine split-second dodges (swerving out of this obstacle's lane within 0.28s,
    // ducking under an overhead sign, or tightly vaulting over a ground obstacle) with a 1.8s cooldown
    if (!inSkyOverdrive && !obs.nearMissChecked && oMinZ > pMaxZ * 0.3) {
      obs.nearMissChecked = true;
      if (state.nearMissCooldownTimer <= 0) {
        const onHighwayLane = p.lane >= -1 && p.lane <= 1;
        const latDist = Math.abs(p.x - obs.x);
        const lateralClose =
          onHighwayLane &&
          !p.isGrinding &&
          !isRailBlocker &&
          p.lastLaneSwitchAge <= 0.42 &&
          obs.lane === p.previousLane &&
          latDist > obs.width * 0.42 &&
          latDist < LANE_WIDTH + 0.35 &&
          p.y < obs.height + 0.45;
        const duckedUnder =
          (obs.kind === 'overhead_sign' || obs.kind === 'laser_gate_high') &&
          overlapX &&
          p.isDucking &&
          pMaxY <= obs.clearanceBottom + 0.05;
        const vaultedOver =
          !isRailBlocker &&
          !p.isGrinding &&
          overlapX &&
          pMinY >= obs.height - 0.1 &&
          pMinY < obs.height + 1.05;

        if (lateralClose || duckedUnder || vaultedOver) {
          state.nearMisses += 1;
          state.nearMissCooldownTimer = 1.8;
          if (state.rival.active && state.rival.aiState === 'drafting') {
            state.rival.overtakeProgress = Math.min(100, state.rival.overtakeProgress + 16);
          }
          const bonus = NEAR_MISS_BASE_BONUS * getEffectiveMultiplier(state);
          state.earnings += bonus;
          state.nearMissPulseTimer = NEAR_MISS_PULSE_DURATION;
          state.screenFlashType = 'nearmiss';
          state.screenFlashTimer = 0.3;
          state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.26);
          state.events.push({
            type: 'near_miss',
            label: duckedUnder ? 'SLICK DUCK!' : vaultedOver ? 'CLEAN VAULT!' : 'CLOSE CALL!',
            sublabel: `+$${bonus.toFixed(2)}`,
            accent: 'magenta',
            value: bonus,
          });
        }
      }
    }
  }

  // 9b. Courier Race Mode, Championship Cup Boss Battle, OR Endless Rival Courier AI State Machine
  const rival = state.rival;
  if (state.gameMode === 'race' || state.gameMode === 'cup') {
    const isCup = state.gameMode === 'cup';
    const race = state.race;
    const boss = state.boss;
    const bossCfg = isCup ? getBossStageConfig(boss.bossId) : null;
    const circuit = getRaceCircuitConfig(race.tier);
    const paceFactor = bossCfg ? bossCfg.rivalPaceFactor : circuit.rivalPaceFactor;
    const surgeBonus = bossCfg ? bossCfg.surgeBonus : circuit.surgeBonus;
    const checkpointBonus = bossCfg ? bossCfg.checkpointBonus : circuit.checkpointBonus;
    const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
    const prevLeadMeters = race.leadMeters;
    const gap = state.distance - race.rivalDistance;

    // 0. Championship Boss Ability State Machine (1.2s Telegraph -> Fair Signature Attack -> Cooldown)
    if (isCup && boss.active) {
      if (boss.thermalChillTimer > 0) {
        // Active boost, slipstream draft, or Sky Overdrive clears cryo chill rapidly
        const chillDecay =
          p.boostTimer > 0 || inSkyOverdrive || rival.draftBoostActive ? simDt * 3.0 : simDt;
        boss.thermalChillTimer = Math.max(0, boss.thermalChillTimer - chillDecay);
      }

      if (boss.abilityState === 'staggered') {
        boss.staggerTimer = Math.max(0, boss.staggerTimer - simDt);
        if (boss.staggerTimer <= 0) {
          boss.abilityState = 'idle';
          boss.abilityCooldown = bossCfg ? bossCfg.abilityCooldownMin : 5.5;
        }
      } else if (boss.abilityState === 'active') {
        boss.activeTimer = Math.max(0, boss.activeTimer - simDt);
        if (boss.activeTimer <= 0) {
          boss.abilityState = 'idle';
        }
      } else if (boss.abilityState === 'telegraphing') {
        boss.telegraphTimer = Math.max(0, boss.telegraphTimer - simDt);
        if (boss.telegraphTimer <= 0 && race.result === null && bossCfg) {
          boss.abilitiesFired += 1;
          boss.abilityCooldown =
            bossCfg.abilityCooldownMin +
            nextRandom(state) * (bossCfg.abilityCooldownMax - bossCfg.abilityCooldownMin);
          const spawnZ = Math.min(-42, Math.max(-72, rival.z - 12));

          if (boss.abilityKind === 'arc_wave') {
            // Stage 1 VOLT-VIPER: Dual-lane low Arc-Wave Barrier (always leaves >= 1 completely open lane!)
            const openLaneIdx = Math.floor(nextRandom(state) * lanes.length);
            const openLane = lanes[openLaneIdx];
            const blockedLanes = lanes.filter((l) => l !== openLane);
            for (const bLane of blockedLanes) {
              if (
                !hasObstaclePointConflict(state.obstacles, bLane, spawnZ, 10) &&
                !hasRailClearanceConflict(state.rails, bLane, spawnZ, 1.0)
              ) {
                state.obstacles.push(createObstacle(state, 'laser_gate_low', bLane, spawnZ, 0.55));
              }
            }
            boss.abilityState = 'active';
            boss.activeTimer = 0.85;
            state.events.push({
              type: 'boss_attack',
              label: 'ARC-WAVE DEPLOYED!',
              sublabel: 'JUMP OR TAKE THE OPEN LANE',
              accent: 'emerald',
              x: rival.x,
              y: 0.9,
              z: rival.z,
            });
          } else if (boss.abilityKind === 'cryo_barrage') {
            // Stage 2 CRYO-REAPER: Sweeper Cryo-Drone + Thermal Chill Wave (counter with boost/draft)
            const candidateLanes = lanes.filter(
              (l) =>
                !hasObstaclePointConflict(state.obstacles, l, spawnZ, 12) &&
                !hasRailClearanceConflict(state.rails, l, spawnZ, 1.2),
            );
            const droneLane =
              candidateLanes.length > 0
                ? candidateLanes[Math.floor(nextRandom(state) * candidateLanes.length)]
                : 0;
            state.obstacles.push(createObstacle(state, 'sweeper_drone', droneLane, spawnZ, 0.65));
            boss.thermalChillTimer = BOSS_CRYO_CHILL_DURATION;
            boss.abilityState = 'active';
            boss.activeTimer = 1.2;
            state.events.push({
              type: 'boss_attack',
              label: 'CRYO CHILL WAVE!',
              sublabel: 'DODGE DRONE · BOOST TO CLEAR CHILL',
              accent: 'cyan',
              x: rival.x,
              y: 0.9,
              z: rival.z,
            });
          } else {
            // Stage 3 APEX-SHOGUN: Alternates Dual-Lane EMP Gate (leaving >= 1 open lane) & Overclock Phase Surge
            boss.phaseAlternateToggle = !boss.phaseAlternateToggle;
            if (boss.phaseAlternateToggle) {
              const openLane = lanes[Math.floor(nextRandom(state) * lanes.length)];
              const gateLanes = lanes.filter((l) => l !== openLane);
              gateLanes.forEach((gLane, idx) => {
                if (
                  !hasObstaclePointConflict(state.obstacles, gLane, spawnZ, 10) &&
                  !hasRailClearanceConflict(state.rails, gLane, spawnZ, 1.0)
                ) {
                  const gateKind: ObstacleKind = idx === 0 ? 'laser_gate_low' : 'laser_gate_high';
                  state.obstacles.push(createObstacle(state, gateKind, gLane, spawnZ, 0.72));
                }
              });
              boss.abilityState = 'active';
              boss.activeTimer = 0.95;
              state.events.push({
                type: 'boss_attack',
                label: 'SHOGUN EMP GATE!',
                sublabel: 'TAKE OPEN LANE · JUMP LOW / DUCK HIGH',
                accent: 'gold',
                x: rival.x,
                y: 0.9,
                z: rival.z,
              });
            } else {
              race.rivalBoostTimer = Math.max(race.rivalBoostTimer, 1.35);
              boss.abilityState = 'active';
              boss.activeTimer = 2.6;
              state.events.push({
                type: 'boss_attack',
                label: 'OVERCLOCK PHASE SURGE!',
                sublabel: 'DRAFT HIS GOLDEN WAKE TO STAGGER',
                accent: 'gold',
                x: rival.x,
                y: 0.9,
                z: rival.z,
              });
            }
          }
        }
      } else if (
        boss.abilityState === 'idle' &&
        race.result === null &&
        bossCfg &&
        state.runTime >= 2.8 &&
        state.distance < race.targetDistance - 150
      ) {
        boss.abilityCooldown -= simDt;
        if (boss.abilityCooldown <= 0 && Math.abs(gap) < 52) {
          boss.abilityState = 'telegraphing';
          boss.telegraphDuration = bossCfg.telegraphDuration || BOSS_TELEGRAPH_DURATION;
          boss.telegraphTimer = boss.telegraphDuration;
          boss.telegraphLabel = bossCfg.telegraphLabel;
          state.events.push({
            type: 'boss_telegraph',
            label: `INCOMING: ${bossCfg.telegraphLabel}`,
            sublabel: 'BOOST-PASS BOSS TO STAGGER!',
            accent: bossCfg.stageNumber === 3 ? 'gold' : bossCfg.stageNumber === 2 ? 'cyan' : 'emerald',
          });
        }
      }
    }

    // 1. Track-aware rival racing AI: avoid obstacles, hunt rings/turbo pads, & execute archetype tactics
    rival.laneSwitchTimer -= simDt;
    const dangerAhead = hasObstaclePointConflict(state.obstacles, rival.targetLane, rival.z - 6, 12);
    if (rival.laneSwitchTimer <= 0 || dangerAhead) {
      const safeCandidates = lanes.filter(
        (l) => !hasObstaclePointConflict(state.obstacles, l, rival.z - 6, 13),
      );
      const pool = safeCandidates.length > 0 ? safeCandidates : lanes;
      let chosenLane: -1 | 0 | 1 | null = null;

      // Priority A: Hunt an uncollected Boost Ring or Turbo Pad ahead in a safe lane
      if (rival.archetype !== 'saboteur' || nextRandom(state) < 0.65) {
        let bestTargetZ = -999;
        for (let i = 0; i < state.setPieces.length; i++) {
          const sp = state.setPieces[i];
          if (
            !sp.triggered &&
            sp.kind === 'turbo_pad' &&
            sp.z < rival.z - 2 &&
            sp.z > rival.z - 34 &&
            pool.includes(sp.lane) &&
            sp.z > bestTargetZ
          ) {
            bestTargetZ = sp.z;
            chosenLane = sp.lane;
          }
        }
        for (let i = 0; i < state.rings.length; i++) {
          const ring = state.rings[i];
          if (
            !ring.collected &&
            ring.lane >= -1 &&
            ring.lane <= 1 &&
            ring.z < rival.z - 2 &&
            ring.z > rival.z - 32 &&
            pool.includes(ring.lane as -1 | 0 | 1) &&
            ring.z > bestTargetZ
          ) {
            bestTargetZ = ring.z;
            chosenLane = ring.lane as -1 | 0 | 1;
          }
        }
      }

      // Priority B: Hunter tries to draft behind player when trailing; Saboteur blocks player's lane when ahead
      if (chosenLane === null && rival.archetype === 'hunter' && gap > 2 && gap < 25) {
        const pLane = Math.max(-1, Math.min(1, p.lane)) as -1 | 0 | 1;
        if (pool.includes(pLane)) {
          chosenLane = pLane;
        }
      } else if (chosenLane === null && rival.archetype === 'saboteur' && gap < -2 && gap > -18) {
        const pLane = Math.max(-1, Math.min(1, p.lane)) as -1 | 0 | 1;
        if (pool.includes(pLane) && nextRandom(state) < 0.72) {
          chosenLane = pLane;
        }
      }

      if (chosenLane === null) {
        const nonCurrent = pool.filter((l) => l !== rival.targetLane);
        const pickPool = dangerAhead && nonCurrent.length > 0 ? nonCurrent : pool;
        chosenLane = pickPool[Math.floor(nextRandom(state) * pickPool.length)];
      }

      rival.targetLane = chosenLane;
      rival.laneSwitchTimer =
        (rival.archetype === 'hunter' ? 0.95 : 1.2) + nextRandom(state) * 0.85;
    }

    rival.x = damp(rival.x, LANE_X[rival.targetLane], 7.4, simDt);
    rival.lane = (rival.x < -1.6 ? -1 : rival.x > 1.6 ? 1 : 0) as -1 | 0 | 1;

    // 2. Rival collects Boost Rings & Turbo Pads it crosses in its lane!
    for (let i = 0; i < state.rings.length; i++) {
      const ring = state.rings[i];
      if (!ring.collected && ring.lane === rival.lane && Math.abs(rival.z - ring.z) < 2.1) {
        ring.collected = true;
        race.rivalBoostTimer = Math.max(race.rivalBoostTimer, 1.75);
      }
    }
    for (let i = 0; i < state.setPieces.length; i++) {
      const sp = state.setPieces[i];
      if (
        !sp.triggered &&
        sp.kind === 'turbo_pad' &&
        sp.lane === rival.lane &&
        Math.abs(rival.z - sp.z) < 2.3
      ) {
        sp.triggered = true;
        race.rivalBoostTimer = Math.max(race.rivalBoostTimer, 1.6);
      }
    }

    // 3. Standard Race Saboteur roadblock drops (Championship bosses use telegraphed signature abilities instead)
    const canDropHazard =
      !isCup &&
      (rival.archetype === 'saboteur' ||
        (race.tier !== 'street' && race.rivalDistance > race.targetDistance * 0.55));
    if (canDropHazard && gap < -3 && gap > -28 && !inSkyOverdrive) {
      rival.hazardCooldown -= simDt;
      if (rival.hazardCooldown <= 0) {
        rival.hazardCooldown = rival.archetype === 'saboteur' ? 4.4 + nextRandom(state) * 1.8 : 6.2 + nextRandom(state) * 2.2;
        const dropZ = rival.z - 1.8;
        if (
          !hasObstaclePointConflict(state.obstacles, rival.lane, dropZ, 12) &&
          !hasRailClearanceConflict(state.rails, rival.lane, dropZ, 1.0)
        ) {
          const hasOtherClear = lanes.some(
            (l) => l !== rival.lane && !hasObstaclePointConflict(state.obstacles, l, dropZ, 9),
          );
          if (hasOtherClear) {
            state.obstacles.push(createObstacle(state, 'roadblock', rival.lane, dropZ, 0.55));
          }
        }
      }
    }

    // 4. Mutual Slipstream: when player leads closely, rival drafts player's wake & slingshots past!
    const rivalInPlayerWake =
      !inSkyOverdrive &&
      !(isCup && boss.abilityState === 'staggered') &&
      gap > 1.8 &&
      gap <= 22.0 &&
      Math.abs(rival.x - p.x) < 1.38;
    race.rivalDraftingPlayer = rivalInPlayerWake;
    if (rivalInPlayerWake) {
      const chargeRate = rival.archetype === 'hunter' ? 54 : 38;
      race.rivalDraftCharge = Math.min(100, race.rivalDraftCharge + chargeRate * simDt);
      if (race.rivalDraftCharge >= 100 && race.result === null) {
        race.rivalDraftCharge = 0;
        race.rivalBoostTimer = Math.max(race.rivalBoostTimer, 1.95);
        // Swerve to an adjacent clear lane for a clean slingshot pass
        const passOptions = lanes.filter(
          (l) => l !== rival.lane && !hasObstaclePointConflict(state.obstacles, l, rival.z - 6, 12),
        );
        if (passOptions.length > 0) {
          rival.targetLane = passOptions[0];
          rival.laneSwitchTimer = 1.2;
        }
        state.events.push({
          type: 'rival_slingshot',
          label: `${rival.callsign} SLINGSHOTS!`,
          sublabel: 'RIVAL DRAFTED YOUR WAKE',
          accent: 'magenta',
        });
      }
    } else {
      race.rivalDraftCharge = Math.max(0, race.rivalDraftCharge - 26 * simDt);
    }

    // 5. Competitive, fair race pace + periodic surges + Final-Stretch Overclock (final 25%)
    const surgeInterval = rival.archetype === 'sprinter' ? 7.5 : 9.5;
    if (race.rivalBoostTimer > 0) {
      race.rivalBoostTimer = Math.max(0, race.rivalBoostTimer - simDt);
    } else if (
      !(isCup && boss.abilityState === 'staggered') &&
      state.runTime > 4.0 &&
      Math.floor(state.runTime / surgeInterval) > Math.floor((state.runTime - simDt) / surgeInterval)
    ) {
      race.rivalBoostTimer = 0.95;
    }

    race.rivalFinalPushActive =
      race.rivalDistance >= race.targetDistance * 0.75 || state.distance >= race.targetDistance * 0.75;
    const archPaceBonus = rival.archetype === 'sprinter' ? 0.012 : 0;
    const finalPushBonus = race.rivalFinalPushActive ? 1.8 : 0;
    const staggerPenalty = isCup && boss.abilityState === 'staggered' ? -9.5 : 0;
    // Fair elastic pacing: never give the rival/boss a free boost when already ahead, and never rubber-band
    // against Sky Overdrive so earned power-ups and boost rings decisively pull away.
    const catchupBonus =
      gap > 0
        ? inSkyOverdrive
          ? 0
          : Math.min(5.5, Math.max(0, (gap - 12) * 0.14))
        : -Math.min(6.0, Math.max(0, (-gap - 24) * 0.25));
    const surge = race.rivalBoostTimer > 0 ? surgeBonus : 0;
    const rawRivalSpeed =
      state.baseSpeed * (paceFactor + archPaceBonus) +
      catchupBonus +
      surge +
      finalPushBonus +
      staggerPenalty;
    // Hard cap ensures player Boost Rings (+20), Turbo Pads (+20), and Sky Overdrive (+24) always beat rival/boss speed
    const maxRivalSpeed = state.baseSpeed + (race.rivalBoostTimer > 0 ? 12.5 : 8.0);
    const targetRivalSpeed = Math.max(24, Math.min(maxRivalSpeed, rawRivalSpeed));
    race.rivalSpeed = damp(race.rivalSpeed, targetRivalSpeed, 4.8, simDt);
    race.rivalDistance += race.rivalSpeed * simDt;

    rival.z = state.distance - race.rivalDistance;
    race.leadMeters = state.distance - race.rivalDistance;
    race.rivalRearThreat =
      race.leadMeters > 1.0 && race.leadMeters <= 20.0 && race.rivalSpeed >= state.speed - 2.0;

    // 6. Player Drafting behind rival gives Slipstream Speed Boost!
    // During Apex-Shogun's Overclock Phase Surge, his golden wake stretches to 28m for rewarding slingshot counters.
    const slipstreamRange =
      isCup && boss.abilityKind === 'overclock_split' && boss.abilityState === 'active'
        ? -28.0
        : -24.0;
    const wasDrafting = rival.draftBoostActive;
    rival.slipstreamActive =
      !inSkyOverdrive &&
      !p.isGrinding &&
      p.lane >= -1 &&
      p.lane <= 1 &&
      rival.z >= slipstreamRange &&
      rival.z <= -1.8 &&
      Math.abs(p.x - rival.x) < 1.44;
    rival.draftBoostActive = rival.slipstreamActive;
    rival.overtakeProgress = Math.max(
      0,
      Math.min(100, (state.distance / race.targetDistance) * 100),
    );

    // 6b. Boss Stagger Counter-Play: passing a Championship Boss while boosted or slingshotting staggers them!
    if (
      isCup &&
      boss.active &&
      race.result === null &&
      boss.abilityState !== 'staggered' &&
      prevLeadMeters <= 0.5 &&
      race.leadMeters > 0.5 &&
      (p.boostTimer > 0 || inSkyOverdrive || wasDrafting)
    ) {
      boss.abilityState = 'staggered';
      boss.staggerTimer = BOSS_STAGGER_DURATION;
      boss.telegraphTimer = 0;
      boss.activeTimer = 0;
      boss.thermalChillTimer = 0;
      boss.staggersLanded += 1;
      race.rivalBoostTimer = 0;
      race.rivalSpeed = Math.max(24, race.rivalSpeed - 11.0);
      state.heat = Math.min(MAX_HEAT, state.heat + BOSS_STAGGER_HEAT_GAIN);
      state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
      const staggerBonus =
        BOSS_STAGGER_BONUS_BASE * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
      state.earnings += staggerBonus;
      state.screenFlashType = 'powerup';
      state.screenFlashTimer = 0.36;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.34);
      state.events.push({
        type: 'boss_stagger',
        label: `BOSS STAGGERED!`,
        sublabel: `+$${staggerBonus.toFixed(2)} · +${BOSS_STAGGER_HEAT_GAIN}% HEAT`,
        accent: 'gold',
        value: staggerBonus,
        x: rival.x,
        y: 1.0,
        z: rival.z,
      });
    }

    // Side-by-side contact nudge (racing pass protection instead of instant-death)
    if (
      !inSkyOverdrive &&
      !p.isGrinding &&
      Math.abs(rival.z) < 1.85 &&
      Math.abs(p.x - rival.x) < 1.0
    ) {
      const pushDir = p.x <= rival.x ? -1 : 1;
      p.x = Math.max(-3.6, Math.min(3.6, p.x + pushDir * 3.8 * simDt));
    }

    // 7. Mid-Race Sector Checkpoint Sprints (at 33% and 66% distance)
    if (race.nextCheckpointIndex < race.checkpointDistances.length && race.result === null) {
      const cpIdx = race.nextCheckpointIndex;
      const cpDist = race.checkpointDistances[cpIdx];
      const playerHit = state.distance >= cpDist;
      const rivalHit = race.rivalDistance >= cpDist;
      if (playerHit || rivalHit) {
        race.nextCheckpointIndex += 1;
        if (playerHit && (!rivalHit || state.distance >= race.rivalDistance)) {
          race.playerCheckpointsWon += 1;
          const cpBonus =
            checkpointBonus * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
          state.earnings += cpBonus;
          state.heat = Math.min(MAX_HEAT, state.heat + 15);
          state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
          p.boostTimer = Math.max(p.boostTimer, 0.85);
          state.screenFlashType = 'boost';
          state.screenFlashTimer = 0.25;
          state.events.push({
            type: 'race_checkpoint',
            label: `SECTOR ${cpIdx + 1} WON!`,
            sublabel: `+$${cpBonus.toFixed(2)} · +15% HEAT`,
            accent: 'gold',
            value: cpBonus,
          });
        } else {
          race.rivalCheckpointsWon += 1;
          race.rivalBoostTimer = Math.max(race.rivalBoostTimer, 1.45);
          state.events.push({
            type: 'race_checkpoint',
            label: `${rival.callsign} TOOK SECTOR ${cpIdx + 1}`,
            sublabel: 'RIVAL HIT CHECKPOINT BOOST!',
            accent: 'magenta',
          });
        }
      }
    }

    // 8. Lead-change callouts after opening 25m
    if (state.distance > 25 && race.result === null) {
      if (!race.playerLeading && race.leadMeters > 1.5) {
        race.playerLeading = true;
        state.events.push({
          type: 'race_lead_change',
          label: '1ST PLACE!',
          sublabel: isCup ? `HOLD THE LEAD OVER ${rival.callsign}` : 'HOLD THE LEAD TO THE DROP-ZONE',
          accent: 'emerald',
        });
      } else if (race.playerLeading && race.leadMeters < -1.5) {
        race.playerLeading = false;
        state.events.push({
          type: 'race_lead_change',
          label: `${rival.callsign} TOOK 1ST!`,
          sublabel: 'DRAFT THEIR SLIPSTREAM TO PASS',
          accent: 'magenta',
        });
      }
    }

    // 9. Finish line resolution: first courier to deliver at targetDistance wins!
    if (state.distance >= race.targetDistance && race.result === null) {
      race.result = 'win';
      race.finishTime = state.runTime;
      state.rivalsOvertaken += 1;
      rival.duelsWon += 1;
      rival.aiState = 'overtaken';
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
      if (isCup) {
        boss.abilityState = 'idle';
        boss.telegraphTimer = 0;
        boss.thermalChillTimer = 0;
      }
      state.heat = Math.min(MAX_HEAT, state.heat + RIVAL_WIN_HEAT_GAIN);
      state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
      const bounty =
        race.prizeBase * getEffectiveMultiplier(state) * state.perkModifiers.tipPayoutMultiplier;
      state.earnings += bounty;
      state.screenFlashType = 'powerup';
      state.screenFlashTimer = 0.55;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.38);
      state.pendingRaceResult = 'win';
      state.crashSequenceTimer = 0.72;
      if (isCup && bossCfg) {
        state.events.push({
          type: 'cup_win',
          label: `${bossCfg.trophyName} CLAIMED!`,
          sublabel: `+$${bounty.toFixed(2)} PRIZE · DEFEATED ${bossCfg.callsign}`,
          accent: 'gold',
          value: bounty,
        });
        state.events.push({
          type: 'dispatch',
          label: bossCfg.defeatDispatch,
          accent: 'gold',
        });
      } else {
        state.events.push({
          type: 'race_win',
          label: 'FIRST TO DELIVER!',
          sublabel: `+$${bounty.toFixed(2)} PRIZE · BEAT ${rival.callsign}`,
          accent: 'emerald',
          value: bounty,
        });
        state.events.push({
          type: 'dispatch',
          label: 'DELIVERY CONFIRMED! FIRST PLACE FINISH, COURIER!',
          accent: 'emerald',
        });
      }
    } else if (race.rivalDistance >= race.targetDistance && race.result === null) {
      race.result = 'loss';
      race.finishTime = state.runTime;
      rival.aiState = 'escaped';
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
      if (isCup) {
        boss.abilityState = 'idle';
        boss.telegraphTimer = 0;
      }
      state.screenFlashType = 'crash';
      state.screenFlashTimer = 0.45;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
      state.pendingRaceResult = 'loss';
      state.crashSequenceTimer = 0.65;
      state.events.push({
        type: 'race_loss',
        label: `${rival.callsign} DELIVERED FIRST!`,
        sublabel: isCup ? `STAGE ${boss.stageNumber} FAILED — REMATCH` : '2ND PLACE — TRY AGAIN',
        accent: 'red',
      });
      state.events.push({
        type: 'dispatch',
        label: `${rival.callsign}: "TOLD YOU YOU COULDN'T BEAT ME! EASY MONEY!"`,
        accent: 'red',
      });
    }
  } else if (
    rival.aiState === 'idle' &&
    !rival.active &&
    state.distance >= rival.nextDuelDistance &&
    !inSkyOverdrive &&
    !p.skyDescending
  ) {
    rival.encounterCount += 1;
    const profileSeed = state.rngState;
    const profile = generateProceduralRivalProfile(rival.encounterCount - 1, profileSeed);
    rival.active = true;
    rival.aiState = 'approaching';
    rival.callsign = profile.callsign;
    rival.archetype = profile.archetype;
    rival.profileSeed = profileSeed;
    rival.stateTimer = RIVAL_APPROACH_DURATION;
    rival.overtakeWindowTimer = 0;
    rival.lane = 0;
    rival.targetLane = (p.lane === 0 ? 1 : 0) as -1 | 0 | 1;
    rival.x = LANE_X[rival.lane];
    rival.z = -52;
    rival.laneSwitchTimer = 2.0 * profile.weaveIntervalScale;
    rival.hazardCooldown = 3.2;
    rival.timeRemaining = RIVAL_DUEL_DURATION;
    rival.overtakeProgress = 0;
    rival.slipstreamActive = false;
    rival.draftBoostActive = false;
    rival.passDirection = getSuggestedOvertakeDirection(rival.lane);
    state.events.push({
      type: 'rival_start',
      label: `RIVAL INBOUND: ${rival.callsign}`,
      sublabel: 'DRAFT SLIPSTREAM FOR BOOST, THEN OVERTAKE',
      accent: 'magenta',
    });
    state.events.push({
      type: 'dispatch',
      label: `${rival.callsign} SPOTTED AHEAD! DRAFT THEIR SLIPSTREAM FOR SPEED, THEN SWERVE TO OVERTAKE!`,
      accent: 'magenta',
    });
  } else if (rival.aiState === 'approaching') {
    rival.stateTimer = Math.max(0, rival.stateTimer - simDt);
    rival.x = damp(rival.x, LANE_X[rival.targetLane], 6.0, simDt);
    rival.lane = (rival.x < -1.6 ? -1 : rival.x > 1.6 ? 1 : 0) as -1 | 0 | 1;
    rival.z = damp(rival.z, -18.5, 5.2, simDt);
    rival.passDirection = getSuggestedOvertakeDirection(rival.lane);
    if (rival.stateTimer <= 0 || rival.z >= -20.5) {
      rival.aiState = 'drafting';
    }
  } else if (rival.aiState === 'drafting') {
    rival.timeRemaining = Math.max(0, rival.timeRemaining - simDt);
    rival.laneSwitchTimer -= simDt;
    if (rival.laneSwitchTimer <= 0) {
      const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
      const safeCandidates = lanes.filter(
        (l) =>
          l !== rival.targetLane &&
          !hasObstaclePointConflict(state.obstacles, l, rival.z - 8, 12),
      );
      const candidates =
        safeCandidates.length > 0 ? safeCandidates : lanes.filter((l) => l !== rival.targetLane);
      rival.targetLane = candidates[Math.floor(nextRandom(state) * candidates.length)];
      rival.laneSwitchTimer = 1.8 + nextRandom(state) * 1.1;
    }

    rival.x = damp(rival.x, LANE_X[rival.targetLane], 6.5, simDt);
    rival.lane = (rival.x < -1.6 ? -1 : rival.x > 1.6 ? 1 : 0) as -1 | 0 | 1;
    const targetRivalZ = -18.0 + (rival.overtakeProgress / 100) * 5.8;
    rival.z = damp(rival.z, targetRivalZ, 4.5, simDt);

    // Rival occasionally drops a single fair roadblock behind in his lane if an adjacent escape lane is clear
    rival.hazardCooldown -= simDt;
    if (rival.hazardCooldown <= 0 && !inSkyOverdrive) {
      rival.hazardCooldown = 5.0 + nextRandom(state) * 2.0;
      const dropZ = rival.z - 2.0;
      if (
        !hasObstaclePointConflict(state.obstacles, rival.lane, dropZ, 12) &&
        !hasRailClearanceConflict(state.rails, rival.lane, dropZ, 1.0)
      ) {
        const lanes: Array<-1 | 0 | 1> = [-1, 0, 1];
        const hasOtherClear = lanes.some(
          (l) => l !== rival.lane && !hasObstaclePointConflict(state.obstacles, l, dropZ, 9),
        );
        if (hasOtherClear) {
          state.obstacles.push(createObstacle(state, 'roadblock', rival.lane, dropZ, 0.5));
        }
      }
    }

    // Slipstream draft check -> grants speed boost & charges overtake meter
    rival.slipstreamActive =
      !inSkyOverdrive &&
      !p.isGrinding &&
      p.lane >= -1 &&
      p.lane <= 1 &&
      Math.abs(p.x - rival.x) < 1.38;
    rival.draftBoostActive = rival.slipstreamActive;

    if (rival.slipstreamActive) {
      rival.overtakeProgress = Math.min(100, rival.overtakeProgress + 22.0 * simDt);
    }

    if (rival.overtakeProgress >= 100) {
      rival.aiState = 'overtake_ready';
      rival.overtakeWindowTimer = RIVAL_OVERTAKE_WINDOW;
      rival.timeRemaining = RIVAL_OVERTAKE_WINDOW;
      rival.targetLane = rival.lane;
      rival.passDirection = getSuggestedOvertakeDirection(rival.lane);
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
      p.boostTimer = Math.max(p.boostTimer, 1.35);
      state.screenFlashType = 'boost';
      state.screenFlashTimer = 0.25;
      state.events.push({
        type: 'rival_overtake_ready',
        label: 'DRAFT MAX · OVERTAKE!',
        sublabel:
          rival.passDirection === 'EITHER'
            ? 'SWERVE LEFT OR RIGHT TO PASS'
            : `SWERVE ${rival.passDirection} TO PASS`,
        accent: 'amber',
      });
    } else if (rival.timeRemaining <= 0) {
      rival.aiState = 'escaped';
      rival.stateTimer = RIVAL_EXIT_DURATION;
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
      rival.nextDuelDistance = state.distance + RIVAL_INTERVAL;
      state.events.push({
        type: 'rival_escape',
        label: `${rival.callsign} ESCAPED`,
        sublabel: 'RIVAL BURNED OUT AHEAD',
        accent: 'amber',
      });
      state.events.push({
        type: 'dispatch',
        label: `${rival.callsign}: "TOO SLOW, ROOKIE! THIS EXPRESSWAY IS MINE!"`,
        accent: 'magenta',
      });
    }
  } else if (rival.aiState === 'overtake_ready') {
    rival.overtakeWindowTimer = Math.max(0, rival.overtakeWindowTimer - simDt);
    rival.timeRemaining = rival.overtakeWindowTimer;
    rival.slipstreamActive = false;
    rival.draftBoostActive = false;
    // Lock rival in lane during the overtake pass so the maneuver is fair and readable
    rival.x = damp(rival.x, LANE_X[rival.lane], 10, simDt);
    rival.passDirection = getSuggestedOvertakeDirection(rival.lane);
    rival.z = Math.min(3.5, rival.z + 13.5 * simDt);

    const isAdjacentOrClear = Math.abs(p.x - rival.x) >= 1.55 || inSkyOverdrive || p.isGrinding;
    if (rival.z >= 1.0 && isAdjacentOrClear) {
      // High-stakes overtake maneuver succeeded!
      rival.aiState = 'overtaken';
      rival.stateTimer = RIVAL_EXIT_DURATION;
      rival.duelsWon += 1;
      state.rivalsOvertaken += 1;
      rival.nextDuelDistance = state.distance + RIVAL_INTERVAL;
      state.heat = Math.min(MAX_HEAT, state.heat + RIVAL_WIN_HEAT_GAIN);
      state.heatWarned = state.heat < HEAT_WARNING_THRESHOLD;
      state.multiplier = Math.min(MAX_MULTIPLIER, state.multiplier + 1);
      const eff = getEffectiveMultiplier(state);
      state.maxMultiplier = Math.max(state.maxMultiplier, eff);
      const bounty = RIVAL_BOUNTY_BASE * eff * state.perkModifiers.tipPayoutMultiplier;
      state.earnings += bounty;
      p.boostTimer = Math.max(p.boostTimer, 1.45);
      state.screenFlashType = 'powerup';
      state.screenFlashTimer = 0.42;
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.3);
      state.events.push({
        type: 'rival_win',
        label: `OVERTAKEN ${rival.callsign}!`,
        sublabel: `+$${bounty.toFixed(2)} BOUNTY · +30% HEAT`,
        accent: 'magenta',
        value: bounty,
        x: rival.x,
        y: 1.0,
        z: rival.z,
      });
    } else if (
      !inSkyOverdrive &&
      !p.isGrinding &&
      Math.abs(p.x - rival.x) < 1.25 &&
      rival.z >= -1.85 &&
      rival.z <= 1.15
    ) {
      // High-stakes rear-end hazard if player fails to swerve out of rival's lane!
      if (p.invulnTimer > 0) {
        rival.z = -5.5;
      } else if (p.hasNanoShield) {
        p.hasNanoShield = false;
        p.invulnTimer = INVULN_DURATION;
        p.hitFlashTimer = 0.28;
        rival.z = -6.5;
        state.screenFlashType = 'shield';
        state.screenFlashTimer = 0.4;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.45);
        state.events.push({
          type: 'shield_shatter',
          label: 'SHIELD SAVED! SWERVE!',
          sublabel: 'CHANGE LANE TO PASS RIVAL',
          accent: 'emerald',
          x: p.x,
          y: p.y + 1.0,
          z: -0.5,
        });
      } else {
        p.hitFlashTimer = 0.3;
        state.hitstopTimer = CRASH_HITSTOP;
        state.crashSequenceTimer = CRASH_DELAY_TO_GAMEOVER;
        state.pendingGameOverReason = 'collision';
        state.cameraTrauma = 1.0;
        state.screenFlashType = 'crash';
        state.screenFlashTimer = 0.45;
        rival.aiState = 'escaped';
        rival.stateTimer = RIVAL_EXIT_DURATION;
        rival.nextDuelDistance = state.distance + RIVAL_INTERVAL;
        state.events.push({
          type: 'crash',
          label: `CLIPPED ${rival.callsign}!`,
        });
      }
    } else if (rival.overtakeWindowTimer <= 0) {
      rival.aiState = 'escaped';
      rival.stateTimer = RIVAL_EXIT_DURATION;
      rival.nextDuelDistance = state.distance + RIVAL_INTERVAL;
      state.events.push({
        type: 'rival_escape',
        label: `${rival.callsign} ESCAPED`,
        sublabel: 'OVERTAKE WINDOW MISSED',
        accent: 'amber',
      });
      state.events.push({
        type: 'dispatch',
        label: `${rival.callsign}: "MY TIP, MY TURF! BETTER LUCK NEXT SHIFT!"`,
        accent: 'magenta',
      });
    }
  } else if (rival.aiState === 'overtaken') {
    rival.stateTimer = Math.max(0, rival.stateTimer - simDt);
    rival.z += 16.5 * simDt;
    if (rival.stateTimer <= 0) {
      rival.active = false;
      rival.aiState = 'idle';
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
    }
  } else if (rival.aiState === 'escaped') {
    rival.stateTimer = Math.max(0, rival.stateTimer - simDt);
    rival.z -= 78.0 * simDt;
    if (rival.stateTimer <= 0) {
      rival.active = false;
      rival.aiState = 'idle';
      rival.slipstreamActive = false;
      rival.draftBoostActive = false;
    }
  }

  // 10. Spawn upcoming waves
  state.nextWaveZ += dz;
  while (state.nextWaveZ > SPAWN_Z_START) {
    spawnWave(state, state.nextWaveZ);
  }

  // 11. Pizza Heat Cooling (FROZEN during Sky Overdrive; Cryo-Reaper chill wave amplifies cooling unless boosted/drafting!)
  if (p.skyOverdriveTimer <= 0) {
    const speedRatio = Math.min(1, (state.baseSpeed - BASE_SPEED) / (MAX_BASE_SPEED - BASE_SPEED));
    const cryoChillActive =
      state.gameMode === 'cup' &&
      state.boss.thermalChillTimer > 0 &&
      p.boostTimer <= 0 &&
      !state.rival.draftBoostActive;
    const cryoMult = cryoChillActive ? BOSS_CRYO_HEAT_DRAIN_MULT : 1.0;
    const heatDrain =
      (BASE_HEAT_DRAIN_PER_SEC + speedRatio * (MAX_HEAT_DRAIN_PER_SEC - BASE_HEAT_DRAIN_PER_SEC)) *
      state.perkModifiers.heatDrainMultiplier *
      cryoMult;
    state.heat = Math.max(0, state.heat - heatDrain * simDt);
  }

  if (state.heat >= 60) {
    state.hotStreakTime += simDt;
  }

  // Evaluate live Delivery Mission completions mid-run
  if (state.activeMissions.length > 0) {
    const metrics = getRunMissionMetrics(state, _scratchMetrics);
    for (let i = 0; i < state.activeMissions.length; i++) {
      const m = state.activeMissions[i];
      if (state.completedMissionIds.includes(m.id)) continue;
      if (evaluateLiveMissionProgress(m, metrics) >= m.target) {
        state.completedMissionIds.push(m.id);
        state.events.push({
          type: 'mission_complete',
          label: 'CONTRACT COMPLETE!',
          sublabel: `${m.title} · +$${m.reward}`,
          accent: 'gold',
          value: m.reward,
        });
      }
    }
  }

  if (state.heat < HEAT_WARNING_THRESHOLD && !state.heatWarned && state.heat > 0) {
    state.heatWarned = true;
    state.events.push({
      type: 'heat_low',
      label: 'PIZZA COOLING!',
      sublabel: 'HIT A BOOST RING',
      accent: 'red',
    });
    state.events.push({
      type: 'dispatch',
      label: 'WARNING: THERMAL BOX BELOW 25% — HIT A BOOST RING!',
      accent: 'red',
    });
  }

  if (state.heat <= 0) {
    state.heat = 0;
    state.hitstopTimer = 0.04;
    state.crashSequenceTimer = 0.35;
    state.pendingGameOverReason = 'cold';
    state.screenFlashType = 'crash';
    state.screenFlashTimer = 0.4;
    state.events.push({
      type: 'cold_fail',
      label: 'PIZZA COLD! ORDER CANCELLED',
      accent: 'red',
    });
  }
}
