import { DISTRICT_LENGTH_METERS } from './constants';

export type DistrictId = 'neon_core' | 'dockyard' | 'skyway_spire';

export interface DistrictPalette {
  fogHex: number;
  fogDensity: number;
  haloOuterHex: number;
  haloInnerHex: number;
  rimLightHex: number;
  leftRailHex: number;
  rightRailHex: number;
  accentCss: string;
}

export interface DistrictSpawnWeights {
  droneWeight: number;
  laserGateWeight: number;
  turboPadChance: number;
  launchRampChance: number;
  speedBonus: number;
}

export interface DistrictConfig {
  id: DistrictId;
  name: string;
  tag: string;
  dispatchLine: string;
  accent: 'cyan' | 'amber' | 'magenta';
  palette: DistrictPalette;
  spawns: DistrictSpawnWeights;
}

export interface DistrictSnapshot {
  id: DistrictId;
  index: number;
  loop: number;
  config: DistrictConfig;
  progressInDistrict: number;
}

export const DISTRICTS: readonly DistrictConfig[] = [
  {
    id: 'neon_core',
    name: 'NEON CORE',
    tag: 'SECTOR 01 · DOWNTOWN GRID',
    dispatchLine: 'ENTERING NEON CORE — EXPRESSWAY FLOW STEADY, WATCH CROSS-DRONES!',
    accent: 'cyan',
    palette: {
      fogHex: 0x09071a,
      fogDensity: 0.0088,
      haloOuterHex: 0xff2a85,
      haloInnerHex: 0xff8c00,
      rimLightHex: 0x00e5ff,
      leftRailHex: 0x00e5ff,
      rightRailHex: 0xff1f78,
      accentCss: '#38f8ff',
    },
    spawns: {
      droneWeight: 0.14,
      laserGateWeight: 0.14,
      turboPadChance: 0.24,
      launchRampChance: 0.22,
      speedBonus: 0,
    },
  },
  {
    id: 'dockyard',
    name: 'INDUSTRIAL DOCKYARD',
    tag: 'SECTOR 02 · CARGO SMOGWAY',
    dispatchLine: 'DOCKYARD SECTOR — HEAVY FREIGHT & SWEEPER DRONES AHEAD, USE RAMPS!',
    accent: 'amber',
    palette: {
      fogHex: 0x130e18,
      fogDensity: 0.0094,
      haloOuterHex: 0xff7b00,
      haloInnerHex: 0x00f5a0,
      rimLightHex: 0xffaa00,
      leftRailHex: 0x00f5a0,
      rightRailHex: 0xff7b00,
      accentCss: '#ffb300',
    },
    spawns: {
      droneWeight: 0.25,
      laserGateWeight: 0.16,
      turboPadChance: 0.2,
      launchRampChance: 0.34,
      speedBonus: 2.5,
    },
  },
  {
    id: 'skyway_spire',
    name: 'SKYWAY SPIRE',
    tag: 'SECTOR 03 · HYPER-APEX',
    dispatchLine: 'SKYWAY SPIRE REACHED — LASER GATES & OVERCLOCK PADS AT FULL VOLTAGE!',
    accent: 'magenta',
    palette: {
      fogHex: 0x18071f,
      fogDensity: 0.0084,
      haloOuterHex: 0xff1f78,
      haloInnerHex: 0xffd000,
      rimLightHex: 0xff3b9a,
      leftRailHex: 0xffd000,
      rightRailHex: 0xc026d3,
      accentCss: '#ff4294',
    },
    spawns: {
      droneWeight: 0.18,
      laserGateWeight: 0.28,
      turboPadChance: 0.35,
      launchRampChance: 0.25,
      speedBonus: 4.5,
    },
  },
] as const;

export function getDistrictConfigById(id: DistrictId): DistrictConfig {
  return DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0];
}

export function getDistrictForDistance(distanceMeters: number): DistrictSnapshot {
  const safeDist = Math.max(0, Number.isFinite(distanceMeters) ? distanceMeters : 0);
  const totalZonesCrossed = Math.floor(safeDist / DISTRICT_LENGTH_METERS);
  const index = totalZonesCrossed % DISTRICTS.length;
  const loop = 1 + Math.floor(totalZonesCrossed / DISTRICTS.length);
  const config = DISTRICTS[index];
  const progressInDistrict = (safeDist % DISTRICT_LENGTH_METERS) / DISTRICT_LENGTH_METERS;
  return {
    id: config.id,
    index,
    loop,
    config,
    progressInDistrict,
  };
}
