export const LANE_WIDTH = 3.2;
export const LANE_X: Record<number, number> = {
  [-2]: -5.25, // Left outer neon guardrail
  [-1]: -3.2,  // Left traffic lane
  [0]: 0,      // Center traffic lane
  [1]: 3.2,    // Right traffic lane
  [2]: 5.25,   // Right outer neon guardrail
};

export const ROAD_WIDTH = 11.4;
export const ROAD_SEGMENT_LENGTH = 28;
export const ROAD_SEGMENT_COUNT = 11;

export const OUTER_RAIL_Y = 1.05;
export const ELEVATED_RAIL_Y = 2.55;
export const RAIL_EXIT_GRACE_TIME = 0.3;
export const RAIL_CLEARANCE_BUFFER = 24;

// Player physics
export const GRAVITY = 38.0;
export const JUMP_VELOCITY = 15.1;
export const RAIL_HOP_VELOCITY = 11.4;
export const FAST_FALL_VELOCITY = -25.0;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.13;
export const DUCK_DURATION = 0.58;
export const PLAYER_BASE_HEIGHT = 1.72;
export const PLAYER_DUCK_HEIGHT = 0.82;
export const PLAYER_HALF_WIDTH = 0.52;
export const PLAYER_HALF_LENGTH = 0.95;

// Speed & Boost
export const TITLE_CRUISE_SPEED = 28.0;
export const BASE_SPEED = 30.0;
export const MAX_BASE_SPEED = 66.0;
export const SPEED_RAMP_PER_SECOND = 0.44;
export const BOOST_SPEED_BONUS = 20.0;
export const BOOST_DURATION = 1.85;
export const GRIND_SPEED_BONUS = 6.0;

// Pizza Heat & Economy
export const MAX_HEAT = 100;
export const BASE_HEAT_DRAIN_PER_SEC = 3.6;
export const MAX_HEAT_DRAIN_PER_SEC = 5.8;
export const HEAT_WARNING_THRESHOLD = 25;
export const BOOST_RING_HEAT_GAIN = 25;
export const BOOST_RING_BASE_TIP = 5.0;
export const MAX_MULTIPLIER = 8;
export const NEAR_MISS_BASE_BONUS = 2.5;
export const GRIND_DOLLARS_PER_SEC = 4.5;
export const DISTANCE_DOLLARS_PER_METER = 0.04;
export const GRIND_MULTIPLIER_INTERVAL = 2.2;

// Tip Coins & Power-Ups
export const TIP_COIN_BASE_VALUE = 1.0;
export const TIP_COIN_RADIUS = 0.52;
export const COIN_CHAIN_WINDOW = 1.1;
export const POWERUP_MAGNET_DURATION = 8.0;
export const POWERUP_SKY_DURATION = 6.0;
export const POWERUP_DOUBLE_TIPS_DURATION = 10.0;
export const SKY_OVERDRIVE_Y = 7.4;
export const SKY_OVERDRIVE_SPEED_BONUS = 24.0;
export const INVULN_DURATION = 1.5;
export const MAGNET_COIN_RANGE = 22.0;
export const MAGNET_RING_RANGE = 24.0;

// Spawning distances (player sits at z = 0, entities approach from -Z toward +Z)
export const SPAWN_Z_START = -175;
export const DESPAWN_Z = 22;
export const INITIAL_SAFE_DISTANCE = 136; // Ensures player survives first ~3s without input even with opening boost ring

// Hitstop & Juice
export const CRASH_HITSTOP = 0.065;
export const CRASH_DELAY_TO_GAMEOVER = 0.48;
export const NEAR_MISS_PULSE_DURATION = 0.13;
export const NEAR_MISS_TIME_SCALE = 0.65;

// Districts, Set-Pieces & Rival Chase
export const DISTRICT_LENGTH_METERS = 450;
export const TURBO_PAD_BOOST_DURATION = 1.35;
export const TURBO_PAD_HEAT_GAIN = 12;
export const TURBO_PAD_BASE_TIP = 4.0;
export const LAUNCH_RAMP_VELOCITY = 18.7; // JUMP_VELOCITY * 1.24
export const LAUNCH_RAMP_BASE_TIP = 3.0;
export const RIVAL_FIRST_DIST = 380;
export const RIVAL_INTERVAL = 420;
export const RIVAL_DUEL_DURATION = 14.0;
export const RIVAL_BOUNTY_BASE = 40.0;
export const RIVAL_WIN_HEAT_GAIN = 30;

// Courier Race Mode (First to Deliver Wins)
export const RACE_TARGET_DISTANCE = 1500;
export const RACE_WIN_BOUNTY_BASE = 95.0;
export const RACE_RIVAL_START_LEAD = 8.0;

export const HIGH_SCORE_STORAGE_KEY = 'slice_runner_2099_high_score_v1';
