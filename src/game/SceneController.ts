import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  LANE_X,
  OUTER_RAIL_Y,
  ROAD_SEGMENT_COUNT,
  ROAD_SEGMENT_LENGTH,
  ROAD_WIDTH,
} from './constants';
import { AudioEngine } from './audio';
import {
  beginSwipeGesture,
  computeResponsiveCameraParams,
  computeTitleCameraParams,
  createSwipeGestureState,
  endSwipeGesture,
  evaluateSwipeMove,
  resetSwipeGestureState,
  TouchAction,
} from './mobileControls';
import {
  computeSpeedLinesIntensity,
  createSpeedLinesOverlay,
  SpeedLinesOverlay,
} from './speedLines';
import {
  applyBikeSkinToVespa,
  applyBossVisualMode,
  applyProceduralRivalProfile,
  createBoostRingModel,
  createCyberVanModel,
  createElevatedRailModel,
  createHoverCarModel,
  createHoverVespa,
  createLaserGateHighModel,
  createLaserGateLowModel,
  createLaunchRampModel,
  createOverheadSignModel,
  createPowerUpModel,
  createRaceCheckpointGateModel,
  createRaceFinishGateModel,
  createRailBlockerModel,
  createRivalInterceptorRig,
  createRoadblockModel,
  createSweeperDroneModel,
  createTurboPadModel,
  getTipCoinSharedParts,
  HoverVespaRig,
  RivalInterceptorRig,
  updateRiderArmIK,
} from './models';
import {
  generateProceduralRivalProfile,
  ProceduralRivalProfile,
  RaceTierId,
  RivalAiState,
} from './rivalCourier';
import {
  BossAbilityState,
  BossId,
  getBossProceduralProfile,
  getBossStageConfig,
  getDefaultSelectedBoss,
} from './championship';
import {
  DistrictId,
  getDistrictConfigById,
} from './districts';
import {
  ActiveMission,
  computePerkModifiers,
  evaluateLiveMissionProgress,
  getSkinById,
  loadProgressionProfile,
  PerkId,
  PerkLevels,
  ProgressionProfile,
  purchaseOrEquipSkin,
  purchasePerkUpgrade,
  RunSettlement,
  saveProgressionProfile,
  settleRunProgression,
  SkinId,
} from './progression';
import {
  createInitialState,
  emptyInput,
  GameMode,
  GamePhase,
  getEffectiveMultiplier,
  getRunMissionMetrics,
  ObstacleKind,
  PowerUpKind,
  RunSummary,
  SetPieceKind,
  SimAccent,
  SimEvent,
  SimInput,
  SimState,
  startNewRun,
  stepSimulation,
} from './simulation';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

export interface HudState {
  phase: GamePhase;
  earnings: number;
  distance: number;
  multiplier: number;
  effectiveMultiplier: number;
  heat: number;
  highScore: number;
  speedKmh: number;
  isGrinding: boolean;
  isBoosted: boolean;
  isMuted: boolean;
  coinsCollected: number;
  magnetRemaining: number;
  skyOverdriveRemaining: number;
  doubleTipsRemaining: number;
  hasNanoShield: boolean;
  invulnRemaining: number;
  screenFlashType: 'none' | 'boost' | 'nearmiss' | 'crash' | 'powerup' | 'shield';
  summary: RunSummary | null;
  tipBank: number;
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  perkLevels: PerkLevels;
  missions: ActiveMission[];
  lastSettlement: RunSettlement | null;
  districtId: DistrictId;
  districtName: string;
  districtAccentCss: string;
  districtLoop: number;
  rivalActive: boolean;
  rivalAiState: RivalAiState;
  rivalCallsign: string;
  rivalProgress: number;
  rivalTimeRemaining: number;
  rivalSlipstream: boolean;
  rivalDraftBoost: boolean;
  rivalPassDirection: 'LEFT' | 'RIGHT' | 'EITHER';
  rivalAccentCss: string;
  rivalsOvertaken: number;
  districtsCrossed: number;
  gameMode: GameMode;
  raceTier: RaceTierId;
  raceTierName: string;
  racePrizeBase: number;
  raceTargetDistance: number;
  raceRivalDistance: number;
  racePlayerLeading: boolean;
  raceLeadMeters: number;
  rivalArchetypeLabel: string;
  raceCheckpointDistances: [number, number];
  racePlayerCheckpointsWon: number;
  raceRivalCheckpointsWon: number;
  raceNextCheckpointDist: number | null;
  raceRivalDraftingPlayer: boolean;
  raceRivalRearThreat: boolean;
  bestRaceTimes: Partial<Record<RaceTierId, number>>;
  raceWins: number;
  cupBossId: BossId;
  cupStageNumber: 1 | 2 | 3;
  cupBossTitle: string;
  cupTrophyName: string;
  cupAbilityName: string;
  cupAbilityState: BossAbilityState;
  cupTelegraphLabel: string;
  cupTelegraphProgress: number;
  cupThermalChill: number;
  cupStaggersLanded: number;
  cupDefeatedBosses: BossId[];
  cupBestTimes: Partial<Record<BossId, number>>;
}

export interface PopupMessage {
  id: number;
  label: string;
  sublabel?: string;
  accent: SimAccent;
}

export interface DispatchMessage {
  id: number;
  text: string;
  channel?: string;
  accent: SimAccent;
}

export interface SceneCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onPopup: (popup: PopupMessage) => void;
  onDispatch: (dispatch: DispatchMessage) => void;
}

// Module-scope scratch math objects (Zero GC inside render loop)
const _mat4 = new THREE.Matrix4();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _hotColorA = new THREE.Color(0xff3b00);
const _hotColorB = new THREE.Color(0xff007f);
const _midColor = new THREE.Color(0xffaa00);
const _coldColor = new THREE.Color(0x38bdf8);
const _tmpColor = new THREE.Color();
const _tmpColor2 = new THREE.Color();
const _districtTargetColor = new THREE.Color();

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'thruster' | 'spark';
}

interface BuildingInstance {
  group: THREE.Group;
  side: -1 | 1;
  z: number;
  depth: number;
}

interface BillboardInstance {
  group: THREE.Group;
  z: number;
  baseY: number;
  phase: number;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private speedLines: SpeedLinesOverlay;
  private speedLinesIntensity = 0;
  private speedLinesBoostMix = 0;
  private speedLinesTime = 0;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private audio: AudioEngine;
  private state: SimState;
  private progression: ProgressionProfile;
  private lastSettlement: RunSettlement | null = null;
  private inputBlocked = false;

  private vespa: HoverVespaRig;
  private rivalRig!: RivalInterceptorRig;
  private raceFinishGate!: THREE.Group;
  private raceCheckpointGate!: THREE.Group;
  private selectedGameMode: GameMode = 'endless';
  private selectedRaceTier: RaceTierId = 'street';
  private selectedBossId: BossId = 'volt_viper';
  private rivalAiState: RivalAiState = 'idle';
  private rivalProfile: ProceduralRivalProfile = generateProceduralRivalProfile(0, 2099);
  private headlightPoint: THREE.PointLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private haloOuterMat!: THREE.MeshBasicMaterial;
  private haloInnerMat!: THREE.MeshBasicMaterial;
  private leftRailMat!: THREE.MeshStandardMaterial;
  private rightRailMat!: THREE.MeshStandardMaterial;

  // Pooled highway & city scenery
  private roadSegments: THREE.Group[] = [];
  private buildings: BuildingInstance[] = [];
  private billboards: BillboardInstance[] = [];

  // Pooled gameplay entities mapped by simulation entity ID
  private activeObstacles = new Map<number, { kind: ObstacleKind; mesh: THREE.Group }>();
  private obstaclePools: Record<ObstacleKind, THREE.Group[]> = {
    hovercar: [],
    cybervan: [],
    roadblock: [],
    overhead_sign: [],
    rail_blocker: [],
    sweeper_drone: [],
    laser_gate_low: [],
    laser_gate_high: [],
  };
  private activeSetPieces = new Map<number, { kind: SetPieceKind; mesh: THREE.Group }>();
  private setPiecePools: Record<SetPieceKind, THREE.Group[]> = {
    turbo_pad: [],
    launch_ramp: [],
  };
  private activeRails = new Map<number, THREE.Group>();
  private railPool: THREE.Group[] = [];
  private activeRings = new Map<number, THREE.Group>();
  private ringPool: THREE.Group[] = [];
  private coinRimMesh!: THREE.InstancedMesh;
  private coinCoreMesh!: THREE.InstancedMesh;
  private coinPrismMesh!: THREE.InstancedMesh;
  private readonly maxCoinInstances = 160;
  private activePowerUps = new Map<number, { kind: PowerUpKind; mesh: THREE.Group }>();
  private powerUpPools: Record<PowerUpKind, THREE.Group[]> = {
    magnet: [],
    sky_overdrive: [],
    double_tips: [],
    nano_shield: [],
  };
  private readonly liveObstacleIds = new Set<number>();
  private readonly liveSetPieceIds = new Set<number>();
  private readonly liveRailIds = new Set<number>();
  private readonly liveRingIds = new Set<number>();
  private readonly livePowerUpIds = new Set<number>();
  private skyWingScale = 0;
  private magnetBeams: THREE.Mesh[] = [];
  private readonly _beamStart = new THREE.Vector3();
  private readonly _beamEnd = new THREE.Vector3();
  private readonly _beamDir = new THREE.Vector3();
  private readonly _beamUp = new THREE.Vector3(0, 1, 0);
  private readonly _coinMat4 = new THREE.Matrix4();
  private readonly _coinPos = new THREE.Vector3();
  private readonly _coinQuat = new THREE.Quaternion();
  private readonly _coinEuler = new THREE.Euler();
  private readonly _coinScale = new THREE.Vector3();

  // Instanced rain & particle pools
  private rainMesh!: THREE.InstancedMesh;
  private rainPositions!: Float32Array;
  private readonly rainCount = 460;

  private thrusterMesh!: THREE.InstancedMesh;
  private thrusterParticleMat!: THREE.MeshBasicMaterial;
  private sparkMesh!: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private thrusterPoolSize = 110;
  private sparkPoolSize = 160;
  private nextThrusterCursor = 0;
  private nextSparkCursor = 0;

  // Camera dynamic chase state
  private camX = 0;
  private camY = 3.9;
  private camZ = 6.8;
  private camFov = 64;
  private camRoll = 0;

  // Input state (edge-triggered + held + multi-touch safe swipe & virtual buttons)
  private keysHeld = new Set<string>();
  private queuedInput: SimInput = emptyInput();
  private readonly swipeGesture = createSwipeGestureState();
  private virtualJumpHeld = false;
  private virtualDownHeld = false;

  // Loop & lifecycle
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private hudSyncTimer = 0;
  private lastPublishedPhase: GamePhase | null = null;
  private popupSeq = 1;
  private dispatchSeq = 1;
  private resizeObserver: ResizeObserver | null = null;

  // Reusable scratch structures (zero per-frame GC allocations)
  private readonly frameInput: SimInput = emptyInput();
  private readonly _reclaimIds: number[] = [];
  private prevThrusterCount = -1;
  private prevSparkCount = -1;
  private rainInitialized = false;

  constructor(
    container: HTMLElement,
    callbacks: SceneCallbacks,
    autostart = false,
    initialGameMode: GameMode = 'endless',
    initialRaceTier: RaceTierId = 'street',
    initialBossId?: BossId,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.selectedGameMode = initialGameMode;
    this.selectedRaceTier = initialRaceTier;
    if (initialBossId) {
      this.selectedBossId = initialBossId;
    }
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, window.innerWidth, 320);
    const height = Math.max(container.clientHeight, window.innerHeight, 240);

    // 1. Modern WebGLRenderer with Software-WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    const maxDpr = width <= 768 ? 1.5 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, FogExp2 & RoomEnvironment reflections
    this.scene = new THREE.Scene();
    const fogColor = new THREE.Color(0x09071a);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(0x09071a, 0.0088);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    // 3. Camera
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.15, 290);
    this.camera.position.set(2.4, 2.2, 4.6);

    // 3b. Ultra-Lightweight Hollow-Frame Speed-Lines Shader Overlay (1 draw call, 0 render targets)
    this.speedLines = createSpeedLinesOverlay(width / height);
    this.scene.add(this.speedLines.mesh);

    // 4. Balanced Cyberpunk Lighting Rig (Warm key + Cool Hemisphere + Vespa Lights)
    const hemi = new THREE.HemisphereLight(0x5264c7, 0x160b29, 1.15);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffb4c8, 1.45);
    this.keyLight.position.set(16, 28, 14);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 512;
      this.keyLight.shadow.mapSize.height = 512;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 75;
      const d = 22;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    // Cool cyan rim light from ahead down the highway
    this.rimLight = new THREE.DirectionalLight(0x00e5ff, 0.95);
    this.rimLight.position.set(-14, 12, -45);
    this.scene.add(this.rimLight);

    // 5. Procedural Textures, Audio (preload local public/audio/*.wav clips), State & Progression
    this.textures = createProceduralTextures(this.renderer);
    this.audio = new AudioEngine();
    this.audio.preloadRadioClips();
    this.progression = loadProgressionProfile();
    if (!initialBossId) {
      this.selectedBossId = getDefaultSelectedBoss(this.progression.cupDefeatedBosses ?? []);
    }
    this.state = createInitialState(2099, this.progression.highScore);

    // 6. Build Hero Hover-Vespa, Rival Rig & Horizon Backdrop
    this.vespa = createHoverVespa(this.textures);
    this.scene.add(this.vespa.root);

    this.rivalRig = createRivalInterceptorRig();
    this.rivalRig.root.visible = false;
    this.scene.add(this.rivalRig.root);

    this.raceFinishGate = createRaceFinishGateModel();
    this.raceFinishGate.visible = false;
    this.scene.add(this.raceFinishGate);

    this.raceCheckpointGate = createRaceCheckpointGateModel();
    this.raceCheckpointGate.visible = false;
    this.scene.add(this.raceCheckpointGate);

    this.headlightPoint = new THREE.PointLight(0x9ff6ff, 3.2, 16, 1.4);
    this.headlightPoint.position.set(0, 1.1, -4.6);
    this.scene.add(this.headlightPoint);

    this.buildHorizonSkyline();
    this.buildRoadPool();
    this.buildCityscapePool();
    this.buildCoinPool();
    this.buildParticlePools();
    this.applyVespaSkin(this.progression.equippedSkin);
    this.buildMagnetBeamPool();
    this.prewarmEntityPools();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (autostart) {
      this.startShift();
    } else {
      this.syncDocumentState();
      this.publishHud(true);
    }

    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private buildCoinPool(): void {
    const parts = getTipCoinSharedParts();
    this.coinRimMesh = new THREE.InstancedMesh(parts.rimGeo, parts.cyanMat, this.maxCoinInstances);
    this.coinCoreMesh = new THREE.InstancedMesh(parts.coreGeo, parts.goldMat, this.maxCoinInstances);
    this.coinPrismMesh = new THREE.InstancedMesh(
      parts.prismGeo,
      parts.cyanMat,
      this.maxCoinInstances,
    );
    this.coinRimMesh.frustumCulled = false;
    this.coinCoreMesh.frustumCulled = false;
    this.coinPrismMesh.frustumCulled = false;
    this.coinRimMesh.count = 0;
    this.coinCoreMesh.count = 0;
    this.coinPrismMesh.count = 0;
    this.scene.add(this.coinRimMesh, this.coinCoreMesh, this.coinPrismMesh);
  }

  private prewarmEntityPools(): void {
    // Pre-compile all obstacle, set-piece, rail, boost ring, and power-up color/geometry variants before gameplay starts
    const obstacleCounts: Record<ObstacleKind, number> = {
      hovercar: 6, // covers all 4 hull/accent color variants + extra active lane density
      cybervan: 4, // covers all 4 hull/accent color variants
      roadblock: 6,
      overhead_sign: 4,
      rail_blocker: 6,
      sweeper_drone: 4,
      laser_gate_low: 4,
      laser_gate_high: 4,
    };
    const kinds: ObstacleKind[] = [
      'hovercar',
      'cybervan',
      'roadblock',
      'overhead_sign',
      'rail_blocker',
      'sweeper_drone',
      'laser_gate_low',
      'laser_gate_high',
    ];
    for (let k = 0; k < kinds.length; k++) {
      const kind = kinds[k];
      const count = obstacleCounts[kind];
      for (let i = 0; i < count; i++) {
        let mesh: THREE.Group;
        if (kind === 'hovercar') mesh = createHoverCarModel(i, this.textures);
        else if (kind === 'cybervan') mesh = createCyberVanModel(i, this.textures);
        else if (kind === 'roadblock') mesh = createRoadblockModel(this.textures);
        else if (kind === 'rail_blocker') mesh = createRailBlockerModel(this.textures);
        else if (kind === 'sweeper_drone') mesh = createSweeperDroneModel();
        else if (kind === 'laser_gate_low') mesh = createLaserGateLowModel();
        else if (kind === 'laser_gate_high') mesh = createLaserGateHighModel();
        else mesh = createOverheadSignModel(this.textures);
        mesh.visible = false;
        this.scene.add(mesh);
        this.obstaclePools[kind].push(mesh);
      }
    }

    const spKinds: SetPieceKind[] = ['turbo_pad', 'launch_ramp'];
    for (let k = 0; k < spKinds.length; k++) {
      const spKind = spKinds[k];
      for (let i = 0; i < 4; i++) {
        const spMesh = spKind === 'turbo_pad' ? createTurboPadModel() : createLaunchRampModel();
        spMesh.visible = false;
        this.scene.add(spMesh);
        this.setPiecePools[spKind].push(spMesh);
      }
    }

    for (let i = 0; i < 4; i++) {
      const rail = createElevatedRailModel(i);
      rail.visible = false;
      this.scene.add(rail);
      this.railPool.push(rail);
    }

    for (let i = 0; i < 5; i++) {
      const ring = createBoostRingModel();
      ring.visible = false;
      this.scene.add(ring);
      this.ringPool.push(ring);
    }

    const puKinds: PowerUpKind[] = ['magnet', 'sky_overdrive', 'double_tips', 'nano_shield'];
    for (let i = 0; i < puKinds.length; i++) {
      for (let j = 0; j < 2; j++) {
        const pu = createPowerUpModel(puKinds[i]);
        pu.visible = false;
        this.scene.add(pu);
        this.powerUpPools[puKinds[i]].push(pu);
      }
    }
  }

  private buildMagnetBeamPool(): void {
    const beamGeo = new THREE.CylinderGeometry(0.032, 0.055, 1.0, 6);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 10; i++) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.visible = false;
      this.scene.add(beam);
      this.magnetBeams.push(beam);
    }
  }

  private buildHorizonSkyline(): void {
    // Distant neon mega-monolith & cyberpunk moon/horizon glow so the highway always leads to a striking landmark
    const horizonGroup = new THREE.Group();
    horizonGroup.position.set(0, 0, -240);

    // Glowing retro synthwave sun/cyber-halo behind distant towers
    this.haloOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff2a85,
      transparent: true,
      opacity: 0.24,
      fog: false,
    });
    const halo = new THREE.Mesh(new THREE.CircleGeometry(42, 32), this.haloOuterMat);
    halo.position.set(0, 34, -18);
    horizonGroup.add(halo);

    this.haloInnerMat = new THREE.MeshBasicMaterial({
      color: 0xff8c00,
      transparent: true,
      opacity: 0.2,
      fog: false,
    });
    const innerHalo = new THREE.Mesh(new THREE.CircleGeometry(24, 32), this.haloInnerMat);
    innerHalo.position.set(0, 32, -16);
    horizonGroup.add(innerHalo);

    // Distant silhouette spire monoliths framing the horizon
    const spireMat = new THREE.MeshBasicMaterial({
      color: 0x0c0922,
      fog: false,
    });
    const spireEdgeMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.45,
      fog: false,
    });
    const spireConfigs = [
      { x: -46, w: 20, h: 95 },
      { x: -24, w: 16, h: 122 },
      { x: 0, w: 22, h: 145 },
      { x: 26, w: 18, h: 118 },
      { x: 50, w: 22, h: 92 },
    ];
    spireConfigs.forEach((cfg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, 10), spireMat);
      m.position.set(cfg.x, cfg.h * 0.5 - 15, -5);
      horizonGroup.add(m);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.6, cfg.h * 0.72, 1), spireEdgeMat);
      beacon.position.set(cfg.x, cfg.h * 0.5 - 8, 0.5);
      horizonGroup.add(beacon);
    });

    this.scene.add(horizonGroup);
  }

  private buildRoadPool(): void {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.roadAlbedo,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.95,
      metalness: 0.24,
      emissive: 0xffffff,
      emissiveMap: this.textures.roadEmissive,
      emissiveIntensity: 1.45,
    });

    const girderMat = new THREE.MeshStandardMaterial({
      color: 0x111526,
      roughness: 0.76,
      metalness: 0.42,
    });

    this.leftRailMat = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.5,
    });

    this.rightRailMat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff1f78,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.5,
    });

    const lampGlowMat = new THREE.MeshBasicMaterial({
      color: 0x9ef8ff,
    });

    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_SEGMENT_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);

    const railBeamGeo = new THREE.BoxGeometry(0.18, 0.14, ROAD_SEGMENT_LENGTH);
    const railBaseGeo = new THREE.BoxGeometry(0.45, 0.72, ROAD_SEGMENT_LENGTH);
    const postGeo = new THREE.BoxGeometry(0.14, 0.42, 0.22);
    const archPoleGeo = new THREE.BoxGeometry(0.28, 8.6, 0.32);
    const archArmGeo = new THREE.BoxGeometry(2.6, 0.2, 0.24);
    const lampGeo = new THREE.BoxGeometry(1.7, 0.09, 0.22);
    const underDeckGeo = new THREE.BoxGeometry(ROAD_WIDTH + 1.2, 1.2, ROAD_SEGMENT_LENGTH);

    for (let i = 0; i < ROAD_SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();

      // Main wet asphalt highway deck
      const deck = new THREE.Mesh(roadGeo, roadMat);
      deck.receiveShadow = !this.isSoftwareGl;
      seg.add(deck);

      // Solid elevated expressway concrete underside
      const under = new THREE.Mesh(underDeckGeo, girderMat);
      under.position.y = -0.62;
      seg.add(under);

      // Left & Right continuous outer neon grind guardrails (at x = ±5.25, y = OUTER_RAIL_Y)
      [-1, 1].forEach((side) => {
        const xWall = side * (ROAD_WIDTH * 0.5 + 0.15);
        const wall = new THREE.Mesh(railBaseGeo, girderMat);
        wall.position.set(xWall, 0.36, 0);
        seg.add(wall);

        const railX = side < 0 ? LANE_X[-2] : LANE_X[2];
        const rail = new THREE.Mesh(railBeamGeo, side < 0 ? this.leftRailMat : this.rightRailMat);
        rail.position.set(railX, OUTER_RAIL_Y, 0);
        seg.add(rail);

        // Support brackets along guardrail
        for (let pz = -10; pz <= 10; pz += 10) {
          const post = new THREE.Mesh(postGeo, girderMat);
          post.position.set(railX + side * 0.16, 0.78, pz);
          seg.add(post);
        }

        // Sleek cyberpunk streetlamp overhang every segment
        const pole = new THREE.Mesh(archPoleGeo, girderMat);
        pole.position.set(side * (ROAD_WIDTH * 0.5 + 0.55), 4.2, 0);
        const arm = new THREE.Mesh(archArmGeo, girderMat);
        arm.position.set(side * (ROAD_WIDTH * 0.5 - 0.55), 8.45, 0);
        const lamp = new THREE.Mesh(lampGeo, lampGlowMat);
        lamp.position.set(side * (ROAD_WIDTH * 0.5 - 0.9), 8.32, 0);
        seg.add(pole, arm, lamp);
      });

      seg.position.z = 24 - i * ROAD_SEGMENT_LENGTH;
      this.scene.add(seg);
      this.roadSegments.push(seg);
    }
  }

  private buildCityscapePool(): void {
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x0d1022,
      roughness: 0.85,
      metalness: 0.25,
    });
    const antennaMat = new THREE.MeshBasicMaterial({ color: 0xff2a85 });
    const trimCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const trimMagentaMat = new THREE.MeshBasicMaterial({ color: 0xff2a85 });

    const facadeMats = this.textures.buildingFacades.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.68,
          roughness: 0.42,
          metalness: 0.55,
        }),
    );

    const totalPairs = 14;
    const zSpan = 285;
    for (let i = 0; i < totalPairs; i++) {
      ([-1, 1] as const).forEach((side) => {
        const group = new THREE.Group();
        const w = 11 + ((i * 7 + (side > 0 ? 3 : 0)) % 9);
        const d = 13 + ((i * 5 + (side > 0 ? 2 : 1)) % 10);
        const h = 34 + ((i * 19 + (side > 0 ? 11 : 4)) % 56);
        const fMat = facadeMats[(i + (side > 0 ? 1 : 0)) % facadeMats.length];

        // Primary brutalist tower shaft
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
        shaft.position.y = h * 0.5 - 24;
        group.add(shaft);

        // Stepped upper tier for authentic cyberpunk megablock silhouette
        const crownW = w * 0.68;
        const crownH = 6 + (i % 4) * 2.5;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, crownH, d * 0.68), roofMat);
        crown.position.y = h - 24 + crownH * 0.5;
        group.add(crown);

        // Glowing neon crown cornice strip
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.35, 0.55, d + 0.35),
          (i + (side > 0 ? 1 : 0)) % 2 === 0 ? trimCyanMat : trimMagentaMat,
        );
        strip.position.y = h - 25.2;
        group.add(strip);

        // Rooftop spire / beacon
        if (i % 2 === 0) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 11, 6), roofMat);
          spire.position.y = h - 24 + crownH + 5.5;
          const tip = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), antennaMat);
          tip.position.y = h - 24 + crownH + 11.2;
          group.add(spire, tip);
        }

        const xDist = ROAD_WIDTH * 0.5 + 7.5 + w * 0.5 + ((i * 3) % 5);
        const zPos = 20 - (i / totalPairs) * zSpan - (side > 0 ? 9 : 0);
        group.position.set(side * xDist, 0, zPos);
        this.scene.add(group);
        this.buildings.push({ group, side, z: zPos, depth: d });
      });
    }

    // Floating Holographic Neon Billboards lining both flanks of the expressway
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x14172b,
      roughness: 0.4,
      metalness: 0.8,
    });
    const totalBillboards = 12;
    for (let i = 0; i < totalBillboards; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const tex = this.textures.billboards[i % this.textures.billboards.length];
      const group = new THREE.Group();

      const bw = 9.2;
      const bh = 4.6;
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(bw, bh),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
        }),
      );
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, bh + 0.4, 0.16), frameMat);
      backFrame.position.z = -0.12;
      group.add(backFrame, panel);

      // Angle inward toward the driver for crisp legibility
      group.rotation.y = side < 0 ? 0.36 : -0.36;
      const baseY = 9.5 + (i % 3) * 3.8;
      const zPos = 10 - i * 24;
      group.position.set(side * (ROAD_WIDTH * 0.5 + 5.8), baseY, zPos);
      this.scene.add(group);
      this.billboards.push({ group, z: zPos, baseY, phase: i * 1.1 });
    }
  }

  private buildParticlePools(): void {
    // 1. Fast Falling Rain Streaks around camera (InstancedMesh)
    const rainGeo = new THREE.BoxGeometry(0.025, 1.35, 0.025);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xa6e8ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.rainPositions[i * 3 + 1] = Math.random() * 20;
      this.rainPositions[i * 3 + 2] = 10 - Math.random() * 68;
    }
    this.scene.add(this.rainMesh);

    // 2. Dual Rear Cyan-Blue Hover-Thruster Streaks (sleek & semi-transparent so scooter stays crisp)
    const thrusterGeo = new THREE.BoxGeometry(0.044, 0.032, 0.72);
    this.thrusterParticleMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.46,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.thrusterMesh = new THREE.InstancedMesh(
      thrusterGeo,
      this.thrusterParticleMat,
      this.thrusterPoolSize,
    );
    this.thrusterMesh.frustumCulled = false;
    this.thrusterMesh.count = 0;
    this.scene.add(this.thrusterMesh);

    // 3. Fiery Orange-Gold Rail Grind Sparks & Impact Bursts
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.42);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffa01a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.sparkPoolSize);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    this.scene.add(this.sparkMesh);

    for (let i = 0; i < this.thrusterPoolSize; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.25,
        size: 1,
        kind: 'thruster',
      });
    }
    for (let i = 0; i < this.sparkPoolSize; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size: 1,
        kind: 'spark',
      });
    }
  }

  private spawnThrusterParticle(x: number, y: number, z: number, boosted: boolean): void {
    const idx = this.nextThrusterCursor;
    this.nextThrusterCursor = (this.nextThrusterCursor + 1) % this.thrusterPoolSize;
    const p = this.particles[idx];
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.04;
    p.y = y + (Math.random() - 0.5) * 0.03;
    p.z = z;
    p.vx = (Math.random() - 0.5) * 0.35;
    p.vy = -0.15 + (Math.random() - 0.5) * 0.25;
    p.vz = 20 + Math.random() * 10 + (boosted ? 12 : 0);
    p.maxLife = boosted ? 0.22 : 0.16;
    p.life = p.maxLife;
    p.size = boosted ? 1.15 : 0.8;
  }

  private spawnSparkBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    spread = 6,
    upBoost = 4.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const idx = this.thrusterPoolSize + this.nextSparkCursor;
      this.nextSparkCursor = (this.nextSparkCursor + 1) % this.sparkPoolSize;
      const p = this.particles[idx];
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.24;
      p.y = y + Math.random() * 0.14;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = 1.5 + Math.random() * upBoost;
      p.vz = 9 + Math.random() * 14;
      p.maxLife = 0.22 + Math.random() * 0.26;
      p.life = p.maxLife;
      p.size = 0.8 + Math.random() * 0.85;
    }
  }

  // ============================================================
  // PUBLIC CONTROLS FOR REACT SHELL
  // ============================================================

  public setGameMode(mode: GameMode): void {
    this.selectedGameMode = mode;
  }

  public setRaceTier(tier: RaceTierId): void {
    this.selectedRaceTier = tier;
  }

  public setBossId(bossId: BossId): void {
    this.selectedBossId = bossId;
  }

  public startShift(mode?: GameMode, tier?: RaceTierId, bossId?: BossId): void {
    if (mode) {
      this.selectedGameMode = mode;
    }
    if (tier) {
      this.selectedRaceTier = tier;
    }
    if (bossId) {
      this.selectedBossId = bossId;
    }
    this.audio.unlock();
    this.audio.resetVoiceCooldown();
    this.clearActiveEntityMeshes();
    this.rivalAiState = 'idle';
    this.rivalRig.root.visible = false;
    this.rivalRig.overtakeBeaconMesh.visible = false;
    applyBossVisualMode(this.rivalRig, false);
    this.raceFinishGate.visible = false;
    this.raceCheckpointGate.visible = false;
    this.lastSettlement = null;
    this.inputBlocked = false;
    this.applyVespaSkin(this.progression.equippedSkin);
    startNewRun(
      this.state,
      undefined,
      computePerkModifiers(this.progression.perkLevels),
      this.progression.missions,
      this.selectedGameMode,
      this.selectedRaceTier,
      this.selectedBossId,
    );
    if (this.state.gameMode === 'cup' && this.state.rival.active) {
      const bossCfg = getBossStageConfig(this.state.boss.bossId);
      this.rivalProfile = getBossProceduralProfile(this.state.boss.bossId);
      applyProceduralRivalProfile(this.rivalRig, this.rivalProfile);
      applyBossVisualMode(this.rivalRig, true, bossCfg.auraHex);
      this.rivalAiState = this.state.rival.aiState;
    } else if (this.state.gameMode === 'race' && this.state.rival.active) {
      this.rivalProfile = generateProceduralRivalProfile(
        Math.max(0, this.state.rival.encounterCount - 1),
        this.state.rival.profileSeed,
      );
      applyProceduralRivalProfile(this.rivalRig, this.rivalProfile);
      applyBossVisualMode(this.rivalRig, false);
      this.rivalAiState = this.state.rival.aiState;
    }
    if (this.state.gameMode !== 'cup') {
      this.audio.playVoice('start');
    }
    this.keysHeld.clear();
    this.queuedInput = emptyInput();
    // Snap chase camera near player smoothly from title orbit
    this.camX = 0;
    this.camY = 3.85;
    this.camZ = 6.7;
    this.camFov = 64;
    this.camRoll = 0;
    this.processSimEvents();
    this.syncDocumentState();
    this.publishHud(true);
  }

  public togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.keysHeld.clear();
      this.queuedInput = emptyInput();
      this.syncDocumentState();
      this.publishHud(true);
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.keysHeld.clear();
      this.queuedInput = emptyInput();
      this.lastTimestamp = performance.now();
      this.syncDocumentState();
      this.publishHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearActiveEntityMeshes();
    this.rivalAiState = 'idle';
    this.rivalRig.root.visible = false;
    this.rivalRig.overtakeBeaconMesh.visible = false;
    this.raceFinishGate.visible = false;
    this.raceCheckpointGate.visible = false;
    this.lastSettlement = null;
    this.state = createInitialState(2099, this.progression.highScore);
    this.applyVespaSkin(this.progression.equippedSkin);
    this.keysHeld.clear();
    this.queuedInput = emptyInput();
    this.syncDocumentState();
    this.publishHud(true);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.getMuted();
    this.audio.setMuted(next);
    this.publishHud(true);
    return next;
  }

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.keysHeld.clear();
      this.queuedInput = emptyInput();
      this.resetTouchState();
    }
  }

  public triggerTouchAction(action: TouchAction): void {
    if (this.inputBlocked || this.state.phase !== 'playing') return;
    this.audio.unlock();
    switch (action) {
      case 'left':
        this.queuedInput.leftPressed = true;
        break;
      case 'right':
        this.queuedInput.rightPressed = true;
        break;
      case 'jump':
        this.queuedInput.jumpPressed = true;
        break;
      case 'duck':
        this.queuedInput.downPressed = true;
        break;
    }
  }

  public setTouchActionHold(action: 'jump' | 'duck', held: boolean): void {
    if (action === 'jump') {
      this.virtualJumpHeld = held && this.state.phase === 'playing' && !this.inputBlocked;
    } else {
      this.virtualDownHeld = held && this.state.phase === 'playing' && !this.inputBlocked;
    }
  }

  private resetTouchState(): void {
    resetSwipeGestureState(this.swipeGesture);
    this.virtualJumpHeld = false;
    this.virtualDownHeld = false;
  }

  private applyVespaSkin(skinId: SkinId): void {
    applyBikeSkinToVespa(this.vespa, skinId);
    if (this.thrusterParticleMat) {
      const glow = skinId === 'crimson' ? 0x0ea5e9 : getSkinById(skinId).glowHex;
      this.thrusterParticleMat.color.setHex(glow);
    }
  }

  public previewSkin(skinId: SkinId): void {
    this.applyVespaSkin(skinId);
  }

  public restoreEquippedSkin(): void {
    this.applyVespaSkin(this.progression.equippedSkin);
  }

  public selectOrBuySkin(skinId: SkinId): boolean {
    const res = purchaseOrEquipSkin(this.progression, skinId);
    if (!res.equipped && !res.purchased) return false;
    this.progression = res.profile;
    saveProgressionProfile(this.progression);
    this.applyVespaSkin(this.progression.equippedSkin);
    this.audio.playPurchase();
    this.publishHud(true);
    return true;
  }

  public upgradePerk(perkId: PerkId): boolean {
    const res = purchasePerkUpgrade(this.progression, perkId);
    if (!res.upgraded) return false;
    this.progression = res.profile;
    saveProgressionProfile(this.progression);
    this.audio.playPurchase();
    this.publishHud(true);
    return true;
  }

  private syncDocumentState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.state.phase;
      document.body.dataset.gameMode = this.state.gameMode;
      const bossTaunt = this.audio.getLastBossStartTaunt();
      if (this.state.gameMode === 'cup' && bossTaunt) {
        document.body.dataset.bossTauntClip = bossTaunt.clipId;
      } else {
        delete document.body.dataset.bossTauntClip;
      }
    }
  }

  private clearQueuedInput(): void {
    this.queuedInput.leftPressed = false;
    this.queuedInput.rightPressed = false;
    this.queuedInput.jumpPressed = false;
    this.queuedInput.jumpHeld = false;
    this.queuedInput.downPressed = false;
    this.queuedInput.downHeld = false;
  }

  private clearActiveEntityMeshes(): void {
    for (const entry of this.activeObstacles.values()) {
      entry.mesh.visible = false;
      this.obstaclePools[entry.kind].push(entry.mesh);
    }
    this.activeObstacles.clear();

    for (const entry of this.activeSetPieces.values()) {
      entry.mesh.visible = false;
      this.setPiecePools[entry.kind].push(entry.mesh);
    }
    this.activeSetPieces.clear();

    if (this.rivalRig) {
      this.rivalRig.root.visible = false;
    }
    if (this.raceFinishGate) {
      this.raceFinishGate.visible = false;
    }
    if (this.raceCheckpointGate) {
      this.raceCheckpointGate.visible = false;
    }

    for (const mesh of this.activeRails.values()) {
      mesh.visible = false;
      this.railPool.push(mesh);
    }
    this.activeRails.clear();

    for (const mesh of this.activeRings.values()) {
      mesh.visible = false;
      this.ringPool.push(mesh);
    }
    this.activeRings.clear();

    this.coinRimMesh.count = 0;
    this.coinCoreMesh.count = 0;
    this.coinPrismMesh.count = 0;

    for (const entry of this.activePowerUps.values()) {
      entry.mesh.visible = false;
      this.powerUpPools[entry.kind].push(entry.mesh);
    }
    this.activePowerUps.clear();

    for (let i = 0; i < this.magnetBeams.length; i++) {
      this.magnetBeams[i].visible = false;
    }

    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    this.thrusterMesh.count = 0;
    this.sparkMesh.count = 0;
    this.prevThrusterCount = 0;
    this.prevSparkCount = 0;
  }

  // ============================================================
  // INPUT & RESIZE HANDLERS
  // ============================================================

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.inputBlocked) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      e.preventDefault();
    }

    const firstPress = !this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (code === 'KeyM' && firstPress) {
      this.toggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && firstPress) {
      if (this.state.phase === 'playing' || this.state.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.state.phase === 'title' && (code === 'Space' || code === 'Enter') && firstPress) {
      this.startShift();
      return;
    }

    if (this.state.phase === 'gameover' && (code === 'Space' || code === 'Enter') && firstPress) {
      this.startShift();
      return;
    }

    if (this.state.phase !== 'playing') return;
    this.audio.unlock();

    if (firstPress) {
      if (code === 'ArrowLeft' || code === 'KeyA') this.queuedInput.leftPressed = true;
      if (code === 'ArrowRight' || code === 'KeyD') this.queuedInput.rightPressed = true;
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        this.queuedInput.jumpPressed = true;
      }
      if (code === 'ArrowDown' || code === 'KeyS') this.queuedInput.downPressed = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.queuedInput = emptyInput();
    this.resetTouchState();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.queuedInput = emptyInput();
      this.resetTouchState();
      if (this.state.phase === 'playing') {
        this.togglePause();
      }
    }
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.inputBlocked || this.state.phase !== 'playing' || e.changedTouches.length === 0) return;
    if (e.cancelable) e.preventDefault();
    this.audio.unlock();
    const touch = e.changedTouches[0];
    beginSwipeGesture(this.swipeGesture, touch.identifier, touch.clientX, touch.clientY);
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (
      this.inputBlocked ||
      this.swipeGesture.activeTouchId === null ||
      this.state.phase !== 'playing'
    ) {
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (this.swipeGesture.consumed) return;

    let touch: Touch | null = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === this.swipeGesture.activeTouchId) {
        touch = e.touches[i];
        break;
      }
    }
    if (!touch) return;

    const action = evaluateSwipeMove(this.swipeGesture, touch.clientX, touch.clientY, 24);
    if (!action) return;

    this.triggerTouchAction(action);
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (this.swipeGesture.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (endSwipeGesture(this.swipeGesture, e.changedTouches[i].identifier)) {
        return;
      }
    }
    if (e.touches.length === 0) {
      resetSwipeGestureState(this.swipeGesture);
    }
  };

  private handleResize = (): void => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const maxDpr = width <= 768 ? 1.5 : 2;
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(pixelRatio);
    this.speedLines.setAspect(width / height);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('touchcancel', this.onTouchEnd, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
  }

  // ============================================================
  // MAIN GAME & RENDER LOOP (GPU rAF / Software WebGL afterDraw)
  // ============================================================

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // Gather unified input snapshot (reusing scratch object to avoid per-frame allocations)
    this.frameInput.leftPressed = this.queuedInput.leftPressed;
    this.frameInput.rightPressed = this.queuedInput.rightPressed;
    this.frameInput.jumpPressed = this.queuedInput.jumpPressed;
    this.frameInput.jumpHeld =
      this.keysHeld.has('ArrowUp') ||
      this.keysHeld.has('KeyW') ||
      this.keysHeld.has('Space') ||
      this.virtualJumpHeld;
    this.frameInput.downPressed = this.queuedInput.downPressed;
    this.frameInput.downHeld =
      this.keysHeld.has('ArrowDown') ||
      this.keysHeld.has('KeyS') ||
      this.swipeGesture.duckHeld ||
      this.virtualDownHeld;
    this.clearQueuedInput();

    const prevPhase = this.state.phase;
    stepSimulation(this.state, this.frameInput, dt);

    if (this.state.phase !== prevPhase) {
      if (this.state.phase === 'gameover') {
        const metrics = getRunMissionMetrics(this.state);
        const raceWinResult =
          this.state.gameMode === 'race' &&
          this.state.race.result === 'win' &&
          this.state.race.finishTime > 0
            ? { tier: this.state.race.tier, finishTime: this.state.race.finishTime }
            : undefined;
        const cupWinResult =
          this.state.gameMode === 'cup' &&
          this.state.race.result === 'win' &&
          this.state.race.finishTime > 0
            ? { bossId: this.state.boss.bossId, finishTime: this.state.race.finishTime }
            : undefined;
        const { nextProfile, settlement } = settleRunProgression(
          this.progression,
          this.state.earnings,
          metrics,
          raceWinResult,
          cupWinResult,
        );
        this.progression = nextProfile;
        this.state.highScore = nextProfile.highScore;
        if (this.state.lastSummary) {
          this.state.lastSummary.highScore = nextProfile.highScore;
        }
        this.lastSettlement = settlement;
        saveProgressionProfile(this.progression);
        this.applyVespaSkin(this.progression.equippedSkin);
      }
      this.syncDocumentState();
      this.publishHud(true);
    }

    this.processSimEvents();

    // Update continuous audio synthesis (synthwave + speed-pitched hover-vespa hum + rail grind + boss aura hum)
    const activeBossId = this.state.gameMode === 'cup' ? this.state.boss.bossId : null;
    const bossPresence =
      activeBossId && this.state.rival.active
        ? {
            bossId: activeBossId,
            proximity: Math.max(0, 1 - Math.abs(this.state.rival.z) / 34),
            staggered: this.state.boss.abilityState === 'staggered',
          }
        : undefined;
    this.audio.updateContinuous(
      this.state.phase,
      this.state.speed,
      this.state.player.isGrinding,
      this.state.player.boostTimer > 0 || this.state.player.skyOverdriveTimer > 0,
      this.state.player.y,
      bossPresence,
    );

    // Visual scene updates
    const visualDt = this.state.phase === 'paused' ? 0 : dt;
    this.updateEnvironment(visualDt);
    this.syncDynamicEntities(visualDt);
    this.updateRivalCourierStateMachine(visualDt);
    this.updateVespaRig(visualDt);
    this.updateParticles(visualDt);
    this.updateCamera(visualDt);

    // Throttled HUD update (~15Hz) so React never reconciles at 60Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.publishHud(false);
    }

    // Update lightweight hollow-frame Speed-Lines overlay from speedKmh (> 150 km/h)
    const speedKmh = this.state.speed * 3.6;
    const targetSpeedIntensity = computeSpeedLinesIntensity(speedKmh, this.state.phase);
    const targetBoostMix =
      this.state.player.boostTimer > 0 ||
      this.state.player.skyOverdriveTimer > 0 ||
      this.state.rival.draftBoostActive ||
      this.state.rival.aiState === 'overtake_ready'
        ? 1
        : 0;
    this.speedLinesIntensity = THREE.MathUtils.damp(
      this.speedLinesIntensity,
      targetSpeedIntensity,
      targetSpeedIntensity > this.speedLinesIntensity ? 8.5 : 5.5,
      dt,
    );
    this.speedLinesBoostMix = THREE.MathUtils.damp(this.speedLinesBoostMix, targetBoostMix, 7.0, dt);
    if (this.state.phase !== 'paused') {
      this.speedLinesTime += dt;
    }
    this.speedLines.update(this.speedLinesTime, this.speedLinesIntensity, this.speedLinesBoostMix);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private processSimEvents(): void {
    const events: SimEvent[] = this.state.events;
    if (events.length === 0) return;

    const p = this.state.player;
    const activeBossId = this.state.gameMode === 'cup' ? this.state.boss.bossId : null;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'lane_switch':
          this.audio.playSfx('lane_switch');
          break;
        case 'jump':
          this.audio.playSfx('jump');
          this.spawnSparkBurst(p.x, p.y + 0.15, 0.3, 8, 4.5, 3.0);
          break;
        case 'land':
          this.audio.playSfx('land');
          this.spawnSparkBurst(p.x, 0.08, 0.1, 10, 6.5, 2.5);
          break;
        case 'fast_fall':
          this.audio.playSfx('fast_fall');
          break;
        case 'duck':
          this.audio.playSfx('duck');
          break;
        case 'rail_start':
          this.audio.playSfx('rail_start');
          this.audio.playVoice('grind');
          this.spawnSparkBurst(p.x, p.y, 0.1, 16, 7.5, 5.5);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'boost_ring':
          this.audio.playSfx('boost_ring');
          this.audio.playVoice('boost');
          this.spawnSparkBurst(p.x, p.y + 1.0, -0.3, 24, 11, 7.5);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'amber',
            });
          }
          break;
        case 'tip_coin':
          this.audio.playCoinPickup(ev.chainStep ?? 1);
          this.spawnSparkBurst(
            ev.x ?? p.x,
            ev.y ?? p.y + 0.9,
            ev.z ?? -0.2,
            5,
            5.5,
            4.2,
          );
          break;
        case 'powerup_pickup':
          if (ev.powerUpKind) {
            this.audio.playPowerUp(ev.powerUpKind);
          }
          this.spawnSparkBurst(
            ev.x ?? p.x,
            ev.y ?? p.y + 1.1,
            ev.z ?? -0.2,
            26,
            12,
            8.5,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'shield_shatter':
          this.audio.playShieldShatter();
          this.spawnSparkBurst(
            ev.x ?? p.x,
            ev.y ?? p.y + 0.9,
            ev.z ?? -0.6,
            42,
            16,
            11.0,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'emerald',
            });
          }
          break;
        case 'near_miss':
          this.audio.playSfx('near_miss');
          this.audio.playVoice('close_call');
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'magenta',
            });
          }
          break;
        case 'heat_low':
          this.audio.playSfx('heat_low');
          this.audio.playVoice('low_heat');
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'red',
            });
          }
          break;
        case 'crash':
          this.audio.playSfx('crash');
          this.audio.playVoice('crash');
          if (this.state.gameMode === 'race' || this.state.gameMode === 'cup' || this.state.rival.active) {
            this.audio.playRivalVoice('win', { queueAfterActive: true, bossId: activeBossId });
          }
          this.spawnSparkBurst(p.x, p.y + 0.8, -0.4, 34, 14, 9.0);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              accent: 'red',
            });
          }
          break;
        case 'cold_fail':
          this.audio.playSfx('cold_fail');
          this.audio.playVoice('cold_pizza');
          if (this.state.gameMode === 'race' || this.state.gameMode === 'cup' || this.state.rival.active) {
            this.audio.playRivalVoice('win', { queueAfterActive: true, bossId: activeBossId });
          }
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              accent: 'red',
            });
          }
          break;
        case 'mission_complete':
          this.audio.playMissionComplete();
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'gold',
            });
          }
          break;
        case 'turbo_pad':
          this.audio.playSetPiece('turbo_pad');
          this.spawnSparkBurst(ev.x ?? p.x, ev.y ?? 0.25, ev.z ?? 0, 18, 10, 6.0);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'launch_ramp':
          this.audio.playSetPiece('launch_ramp');
          this.spawnSparkBurst(ev.x ?? p.x, ev.y ?? 0.65, ev.z ?? 0, 16, 8, 7.5);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'amber',
            });
          }
          break;
        case 'district_enter':
          this.audio.playDistrictShift();
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'rival_start':
          this.audio.playRivalEvent('start');
          if (this.state.gameMode === 'race') {
            this.audio.playRivalVoice('taunt', { queueAfterActive: true });
          } else {
            this.audio.playRivalVoice('taunt');
          }
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'magenta',
            });
          }
          break;
        case 'rival_overtake_ready':
          this.audio.playSetPiece('turbo_pad');
          this.spawnSparkBurst(
            this.state.rival.x,
            0.85,
            this.state.rival.z + 1.0,
            20,
            11,
            7.5,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'amber',
            });
          }
          break;
        case 'rival_win':
          this.audio.playRivalEvent('win');
          this.audio.playRivalVoice('lose');
          this.spawnSparkBurst(ev.x ?? p.x, ev.y ?? 1.0, ev.z ?? -8, 36, 15, 10.0);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'magenta',
            });
          }
          break;
        case 'rival_escape':
          this.audio.playRivalEvent('escape');
          this.audio.playRivalVoice('win');
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'amber',
            });
          }
          break;
        case 'rival_slingshot':
          if (activeBossId) {
            this.audio.playBossEvent('surge', activeBossId);
          } else {
            this.audio.playRivalEvent('start');
          }
          this.audio.playRivalVoice('taunt', { bossId: activeBossId });
          this.spawnSparkBurst(
            this.state.rival.x,
            0.85,
            this.state.rival.z,
            18,
            10,
            6.5,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'red',
            });
          }
          break;
        case 'race_lead_change':
          if (ev.accent === 'emerald') {
            this.audio.playSetPiece('turbo_pad');
          } else {
            if (activeBossId) {
              this.audio.playBossEvent('surge', activeBossId);
            } else {
              this.audio.playRivalEvent('start');
            }
            this.audio.playRivalVoice('taunt', { bossId: activeBossId });
          }
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'race_checkpoint':
          if (ev.accent === 'red' || ev.accent === 'magenta') {
            if (activeBossId) {
              this.audio.playBossEvent('surge', activeBossId);
            } else {
              this.audio.playRivalEvent('escape');
            }
            this.audio.playRivalVoice('taunt', { bossId: activeBossId });
          } else {
            this.audio.playSetPiece('turbo_pad');
            this.spawnSparkBurst(p.x, p.y + 0.85, -1.2, 22, 11, 7.0);
          }
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'amber',
            });
          }
          break;
        case 'race_win':
          this.audio.playRivalEvent('win');
          this.audio.playVoice('race_win');
          this.audio.playRivalVoice('lose', { queueAfterActive: true });
          this.spawnSparkBurst(p.x, p.y + 1.0, -4, 42, 16, 11.0);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'emerald',
            });
          }
          break;
        case 'race_loss':
          if (activeBossId) {
            this.audio.playBossEvent('boss_win', activeBossId);
          } else {
            this.audio.playRivalEvent('escape');
          }
          this.audio.playRivalVoice('win', { bossId: activeBossId });
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'red',
            });
          }
          break;
        case 'boss_intro':
          this.audio.playBossStartTaunt(this.state.boss.bossId);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'gold',
            });
          }
          break;
        case 'boss_telegraph':
          this.audio.playBossEvent('telegraph', this.state.boss.bossId);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'amber',
            });
          }
          break;
        case 'boss_attack':
          this.audio.playBossEvent('attack', this.state.boss.bossId);
          this.spawnSparkBurst(
            ev.x ?? this.state.rival.x,
            ev.y ?? 0.9,
            ev.z ?? this.state.rival.z,
            26,
            12,
            8.0,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
        case 'boss_stagger':
          this.audio.playBossEvent('stagger', this.state.boss.bossId);
          this.audio.playRivalVoice('lose', { bossId: this.state.boss.bossId });
          this.spawnSparkBurst(
            ev.x ?? this.state.rival.x,
            ev.y ?? 1.0,
            ev.z ?? this.state.rival.z,
            40,
            16,
            10.5,
          );
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'gold',
            });
          }
          break;
        case 'cup_win':
          this.audio.playBossEvent('cup_win', this.state.boss.bossId);
          this.audio.playVoice('race_win');
          this.audio.playRivalVoice('lose', {
            queueAfterActive: true,
            bossId: this.state.boss.bossId,
          });
          this.spawnSparkBurst(p.x, p.y + 1.0, -4, 48, 17, 11.5);
          if (ev.label) {
            this.callbacks.onPopup({
              id: this.popupSeq++,
              label: ev.label,
              sublabel: ev.sublabel,
              accent: 'gold',
            });
          }
          break;
        case 'dispatch':
          if (ev.label) {
            const spokenLine =
              this.state.gameMode === 'cup' && ev.channel
                ? (this.audio.getLastBossStartTaunt()?.tauntLine ?? ev.label)
                : ev.label;
            this.callbacks.onDispatch({
              id: this.dispatchSeq++,
              text: spokenLine,
              channel: ev.channel,
              accent: ev.accent ?? 'cyan',
            });
          }
          break;
      }
    }
  }

  private updateEnvironment(dt: number): void {
    if (dt <= 0) return;
    const dz = this.state.speed * dt;
    const totalRoadLen = ROAD_SEGMENT_COUNT * ROAD_SEGMENT_LENGTH;

    // Smooth atmospheric color interpolation across Neon Core -> Dockyard -> Skyway Spire (zero GC)
    const districtPalette = getDistrictConfigById(this.state.districtId).palette;
    const blend = Math.min(1, dt * 1.4);
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      _districtTargetColor.setHex(districtPalette.fogHex);
      fog.color.lerp(_districtTargetColor, blend);
      fog.density += (districtPalette.fogDensity - fog.density) * blend;
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(fog.color);
      }
    }
    _districtTargetColor.setHex(districtPalette.haloOuterHex);
    this.haloOuterMat.color.lerp(_districtTargetColor, blend);
    _districtTargetColor.setHex(districtPalette.haloInnerHex);
    this.haloInnerMat.color.lerp(_districtTargetColor, blend);
    _districtTargetColor.setHex(districtPalette.rimLightHex);
    this.rimLight.color.lerp(_districtTargetColor, blend);
    _districtTargetColor.setHex(districtPalette.leftRailHex);
    this.leftRailMat.color.lerp(_districtTargetColor, blend);
    this.leftRailMat.emissive.lerp(_districtTargetColor, blend);
    _districtTargetColor.setHex(districtPalette.rightRailHex);
    this.rightRailMat.color.lerp(_districtTargetColor, blend);
    this.rightRailMat.emissive.lerp(_districtTargetColor, blend);

    // Recycle wet-asphalt highway segments
    for (let i = 0; i < this.roadSegments.length; i++) {
      const seg = this.roadSegments[i];
      seg.position.z += dz;
      if (seg.position.z > 32) {
        seg.position.z -= totalRoadLen;
      }
    }

    // Recycle brutalist skyscrapers
    const citySpan = 285;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      b.z += dz * 0.92;
      if (b.z > 34) {
        b.z -= citySpan;
      }
      b.group.position.z = b.z;
    }

    // Recycle floating holographic neon billboards with subtle vertical hover
    const bbSpan = 12 * 24;
    for (let i = 0; i < this.billboards.length; i++) {
      const bb = this.billboards[i];
      bb.z += dz * 0.96;
      if (bb.z > 24) {
        bb.z -= bbSpan;
      }
      bb.group.position.z = bb.z;
      bb.group.position.y = bb.baseY + Math.sin(this.state.elapsed * 1.4 + bb.phase) * 0.35;
    }
  }

  private syncDynamicEntities(dt: number): void {
    // 1. Obstacles
    this.liveObstacleIds.clear();
    for (let i = 0; i < this.state.obstacles.length; i++) {
      const obs = this.state.obstacles[i];
      this.liveObstacleIds.add(obs.id);
      let entry = this.activeObstacles.get(obs.id);
      if (!entry) {
        let mesh = this.obstaclePools[obs.kind].pop();
        if (!mesh) {
          if (obs.kind === 'hovercar') mesh = createHoverCarModel(obs.colorIndex, this.textures);
          else if (obs.kind === 'cybervan') mesh = createCyberVanModel(obs.colorIndex, this.textures);
          else if (obs.kind === 'roadblock') mesh = createRoadblockModel(this.textures);
          else if (obs.kind === 'rail_blocker') mesh = createRailBlockerModel(this.textures);
          else if (obs.kind === 'sweeper_drone') mesh = createSweeperDroneModel();
          else if (obs.kind === 'laser_gate_low') mesh = createLaserGateLowModel();
          else if (obs.kind === 'laser_gate_high') mesh = createLaserGateHighModel();
          else mesh = createOverheadSignModel(this.textures);
          this.scene.add(mesh);
        }
        mesh.visible = true;
        entry = { kind: obs.kind, mesh };
        this.activeObstacles.set(obs.id, entry);
      }
      const bob =
        obs.kind === 'hovercar' || obs.kind === 'cybervan'
          ? Math.sin(this.state.elapsed * 5.2 + obs.id) * 0.05
          : obs.kind === 'sweeper_drone'
            ? Math.sin(this.state.elapsed * 7.5 + obs.id) * 0.1
            : 0;
      entry.mesh.position.set(obs.x, bob, obs.z);
      if (
        obs.kind === 'sweeper_drone' &&
        obs.patrolFreq !== undefined &&
        obs.patrolPhase !== undefined
      ) {
        entry.mesh.rotation.z =
          -Math.cos(this.state.elapsed * obs.patrolFreq + obs.patrolPhase) * 0.22;
      } else {
        entry.mesh.rotation.z = 0;
      }
    }
    this._reclaimIds.length = 0;
    for (const [id, entry] of this.activeObstacles) {
      if (!this.liveObstacleIds.has(id)) {
        entry.mesh.visible = false;
        this.obstaclePools[entry.kind].push(entry.mesh);
        this._reclaimIds.push(id);
      }
    }
    for (let i = 0; i < this._reclaimIds.length; i++) {
      this.activeObstacles.delete(this._reclaimIds[i]);
    }

    // 1b. Interactive Set-Pieces (Turbo Overclock Pads & Neon Launch Ramps)
    this.liveSetPieceIds.clear();
    for (let i = 0; i < this.state.setPieces.length; i++) {
      const sp = this.state.setPieces[i];
      this.liveSetPieceIds.add(sp.id);
      let entry = this.activeSetPieces.get(sp.id);
      if (!entry) {
        let mesh = this.setPiecePools[sp.kind].pop();
        if (!mesh) {
          mesh = sp.kind === 'turbo_pad' ? createTurboPadModel() : createLaunchRampModel();
          this.scene.add(mesh);
        }
        mesh.visible = true;
        entry = { kind: sp.kind, mesh };
        this.activeSetPieces.set(sp.id, entry);
      }
      entry.mesh.position.set(sp.x, 0.02, sp.z);
    }
    this._reclaimIds.length = 0;
    for (const [id, entry] of this.activeSetPieces) {
      if (!this.liveSetPieceIds.has(id)) {
        entry.mesh.visible = false;
        this.setPiecePools[entry.kind].push(entry.mesh);
        this._reclaimIds.push(id);
      }
    }
    for (let i = 0; i < this._reclaimIds.length; i++) {
      this.activeSetPieces.delete(this._reclaimIds[i]);
    }

    // 1c. Rival Courier Rig visibility is synchronized by updateRivalCourierStateMachine()

    // 2. Elevated & Highlighted Neon Sign-Rails
    this.liveRailIds.clear();
    for (let i = 0; i < this.state.rails.length; i++) {
      const rail = this.state.rails[i];
      this.liveRailIds.add(rail.id);
      let mesh = this.activeRails.get(rail.id);
      if (!mesh) {
        mesh = this.railPool.pop();
        if (!mesh) {
          mesh = createElevatedRailModel(rail.colorIndex);
          this.scene.add(mesh);
        }
        mesh.visible = true;
        this.activeRails.set(rail.id, mesh);
      }
      const len = Math.max(1, rail.zStart - rail.zEnd);
      const midZ = (rail.zStart + rail.zEnd) * 0.5;
      mesh.position.set(rail.x, rail.y, midZ);
      mesh.scale.set(1, 1, len);
    }
    this._reclaimIds.length = 0;
    for (const [id, mesh] of this.activeRails) {
      if (!this.liveRailIds.has(id)) {
        mesh.visible = false;
        this.railPool.push(mesh);
        this._reclaimIds.push(id);
      }
    }
    for (let i = 0; i < this._reclaimIds.length; i++) {
      this.activeRails.delete(this._reclaimIds[i]);
    }

    // 3. Thermal Boost Rings
    this.liveRingIds.clear();
    for (let i = 0; i < this.state.rings.length; i++) {
      const ring = this.state.rings[i];
      if (ring.collected) continue;
      this.liveRingIds.add(ring.id);
      let mesh = this.activeRings.get(ring.id);
      if (!mesh) {
        mesh = this.ringPool.pop();
        if (!mesh) {
          mesh = createBoostRingModel();
          this.scene.add(mesh);
        }
        mesh.visible = true;
        this.activeRings.set(ring.id, mesh);
      }
      mesh.position.set(
        ring.x,
        ring.y + Math.sin(this.state.elapsed * 3.8 + ring.id) * 0.14,
        ring.z,
      );
      if (dt > 0) {
        mesh.rotation.z += dt * 1.65;
      }
    }
    this._reclaimIds.length = 0;
    for (const [id, mesh] of this.activeRings) {
      if (!this.liveRingIds.has(id)) {
        mesh.visible = false;
        this.ringPool.push(mesh);
        this._reclaimIds.push(id);
      }
    }
    for (let i = 0; i < this._reclaimIds.length; i++) {
      this.activeRings.delete(this._reclaimIds[i]);
    }

    // 4. Collectible Holographic Tip Coins (3 batched InstancedMeshes total regardless of sky coin count!)
    let beamIndex = 0;
    let coinCount = 0;
    const p = this.state.player;
    this._beamStart.set(p.x, p.y + 1.0, -0.35);

    for (let i = 0; i < this.state.coins.length; i++) {
      const coin = this.state.coins[i];
      if (coin.collected) continue;

      const bob = Math.sin(this.state.elapsed * 5.0 + coin.id * 0.7) * 0.12;
      if (coinCount < this.maxCoinInstances) {
        this._coinPos.set(coin.x, coin.y + bob, coin.z);
        this._coinEuler.set(
          0,
          this.state.elapsed * 3.4 + coin.id * 0.5,
          Math.sin(this.state.elapsed * 2.5 + coin.id) * 0.12,
        );
        this._coinQuat.setFromEuler(this._coinEuler);

        this._coinScale.set(1, 1, 1);
        this._coinMat4.compose(this._coinPos, this._coinQuat, this._coinScale);
        this.coinRimMesh.setMatrixAt(coinCount, this._coinMat4);
        this.coinCoreMesh.setMatrixAt(coinCount, this._coinMat4);

        this._coinScale.set(0.8, 1.15, 0.45);
        this._coinMat4.compose(this._coinPos, this._coinQuat, this._coinScale);
        this.coinPrismMesh.setMatrixAt(coinCount, this._coinMat4);
        coinCount++;
      }

      // Render glowing electric-cyan magnetic streak tether toward magnetized Tip Coins
      if (coin.magnetized && beamIndex < this.magnetBeams.length) {
        const beam = this.magnetBeams[beamIndex++];
        this._beamEnd.set(coin.x, coin.y + bob, coin.z);
        this._beamDir.subVectors(this._beamEnd, this._beamStart);
        const len = this._beamDir.length();
        if (len > 0.25) {
          beam.visible = true;
          beam.position.addVectors(this._beamStart, this._beamEnd).multiplyScalar(0.5);
          this._beamDir.divideScalar(len);
          beam.quaternion.setFromUnitVectors(this._beamUp, this._beamDir);
          beam.scale.set(1, len, 1);
        }
      }
    }

    this.coinRimMesh.count = coinCount;
    this.coinCoreMesh.count = coinCount;
    this.coinPrismMesh.count = coinCount;
    if (coinCount > 0) {
      this.coinRimMesh.instanceMatrix.needsUpdate = true;
      this.coinCoreMesh.instanceMatrix.needsUpdate = true;
      this.coinPrismMesh.instanceMatrix.needsUpdate = true;
    }

    // Also draw magnetic streaks to any magnetized Thermal Boost Rings
    for (let i = 0; i < this.state.rings.length && beamIndex < this.magnetBeams.length; i++) {
      const ring = this.state.rings[i];
      if (!ring.collected && ring.magnetized) {
        const beam = this.magnetBeams[beamIndex++];
        this._beamEnd.set(ring.x, ring.y, ring.z);
        this._beamDir.subVectors(this._beamEnd, this._beamStart);
        const len = this._beamDir.length();
        if (len > 0.5) {
          beam.visible = true;
          beam.position.addVectors(this._beamStart, this._beamEnd).multiplyScalar(0.5);
          this._beamDir.divideScalar(len);
          beam.quaternion.setFromUnitVectors(this._beamUp, this._beamDir);
          beam.scale.set(1.4, len, 1.4);
        }
      }
    }
    for (let i = beamIndex; i < this.magnetBeams.length; i++) {
      this.magnetBeams[i].visible = false;
    }

    // 5. Four Floating, Spinning 3D Power-Up Icons
    this.livePowerUpIds.clear();
    for (let i = 0; i < this.state.powerUps.length; i++) {
      const pu = this.state.powerUps[i];
      if (pu.collected) continue;
      this.livePowerUpIds.add(pu.id);
      let entry = this.activePowerUps.get(pu.id);
      if (!entry) {
        let mesh = this.powerUpPools[pu.kind].pop();
        if (!mesh) {
          mesh = createPowerUpModel(pu.kind);
          this.scene.add(mesh);
        }
        mesh.visible = true;
        entry = { kind: pu.kind, mesh };
        this.activePowerUps.set(pu.id, entry);
      }
      const floatBob = Math.sin(this.state.elapsed * 3.8 + pu.id) * 0.22;
      entry.mesh.position.set(pu.x, pu.y + floatBob, pu.z);
      entry.mesh.rotation.y = this.state.elapsed * 2.4 + pu.id;
      const pulse = 1.0 + Math.sin(this.state.elapsed * 5.2 + pu.id) * 0.08;
      entry.mesh.scale.setScalar(pulse);
    }
    this._reclaimIds.length = 0;
    for (const [id, entry] of this.activePowerUps) {
      if (!this.livePowerUpIds.has(id)) {
        entry.mesh.visible = false;
        this.powerUpPools[entry.kind].push(entry.mesh);
        this._reclaimIds.push(id);
      }
    }
    for (let i = 0; i < this._reclaimIds.length; i++) {
      this.activePowerUps.delete(this._reclaimIds[i]);
    }
  }

  /**
   * Explicit Rival Courier AI State Machine in SceneController:
   * - Spawns a procedurally configured rival bike variant per encounter (`approaching`)
   * - Drives slipstream draft boost particles & wake intensity (`drafting`)
   * - Pulses rear pass-alert beacons during the high-stakes overtake window (`overtake_ready`)
   * - Executes clean overtaken drop-back or burnout escape animations (`overtaken` / `escaped`)
   */
  private updateRivalCourierStateMachine(dt: number): void {
    const rival = this.state.rival;
    const nextAiState = rival.aiState;
    const isCup = this.state.gameMode === 'cup';
    const isRaceLike = this.state.gameMode === 'race' || isCup;

    if (isRaceLike && this.state.phase !== 'title') {
      const gateZ = -(this.state.race.targetDistance - this.state.distance);
      const showGate = gateZ >= -210 && gateZ <= 25;
      this.raceFinishGate.visible = showGate;
      if (showGate) {
        this.raceFinishGate.position.set(0, 0, gateZ);
      }

      const cpIdx = this.state.race.nextCheckpointIndex;
      if (cpIdx < this.state.race.checkpointDistances.length) {
        const cpDist = this.state.race.checkpointDistances[cpIdx];
        const cpZ = -(cpDist - this.state.distance);
        const showCp = cpZ >= -210 && cpZ <= 24;
        this.raceCheckpointGate.visible = showCp;
        if (showCp) {
          this.raceCheckpointGate.position.set(0, 0, cpZ);
        }
      } else {
        this.raceCheckpointGate.visible = false;
      }
    } else {
      this.raceFinishGate.visible = false;
      this.raceCheckpointGate.visible = false;
    }

    if (nextAiState !== this.rivalAiState) {
      if (nextAiState === 'approaching' || (isRaceLike && this.rivalAiState === 'idle' && rival.active)) {
        if (isCup) {
          const bossCfg = getBossStageConfig(this.state.boss.bossId);
          this.rivalProfile = getBossProceduralProfile(this.state.boss.bossId);
          applyProceduralRivalProfile(this.rivalRig, this.rivalProfile);
          applyBossVisualMode(this.rivalRig, true, bossCfg.auraHex);
        } else {
          this.rivalProfile = generateProceduralRivalProfile(
            Math.max(0, rival.encounterCount - 1),
            rival.profileSeed,
          );
          applyProceduralRivalProfile(this.rivalRig, this.rivalProfile);
          applyBossVisualMode(this.rivalRig, false);
        }
      } else if (nextAiState === 'overtaken') {
        this.spawnSparkBurst(rival.x, 0.85, rival.z, 24, 12, 8.5);
      }
      this.rivalAiState = nextAiState;
    }

    const visible =
      rival.active &&
      nextAiState !== 'idle' &&
      this.state.phase !== 'title' &&
      (!isRaceLike || (rival.z >= -205 && rival.z <= 16));
    this.rivalRig.root.visible = visible;
    if (!visible) {
      this.rivalRig.overtakeBeaconMesh.visible = false;
      this.rivalRig.bossAuraMesh.visible = false;
      return;
    }

    const rt = this.state.elapsed;
    this.rivalRig.root.position.set(rival.x, 0, rival.z);
    this.rivalRig.bodyGroup.position.y = 0.42 + Math.sin(rt * 7.8) * 0.07;

    const bossState = this.state.boss;
    const isBossStaggered = isCup && bossState.abilityState === 'staggered';

    if (nextAiState === 'overtaken' || isBossStaggered) {
      this.rivalRig.bodyGroup.rotation.z = Math.sin(rt * 26) * (isBossStaggered ? 0.34 : 0.42);
    } else {
      const dxTarget = LANE_X[rival.targetLane] - rival.x;
      this.rivalRig.bodyGroup.rotation.z = THREE.MathUtils.clamp(-dxTarget * 0.14, -0.36, 0.36);
    }

    // Championship Boss halo crown rotation + telegraph/stagger energy aura shell
    if (isCup && this.rivalRig.bossArmorGroup.visible) {
      this.rivalRig.bossCrownMesh.rotation.z = rt * 2.4;
      if (bossState.abilityState === 'telegraphing') {
        const progress =
          bossState.telegraphDuration > 0
            ? 1 - bossState.telegraphTimer / bossState.telegraphDuration
            : 1;
        this.rivalRig.bossAuraMesh.visible = true;
        this.rivalRig.bossAuraMesh.rotation.y = rt * 4.5;
        this.rivalRig.bossAuraMesh.rotation.x = rt * 2.1;
        const pulse = 0.92 + progress * 0.46 + Math.sin(rt * 32) * 0.07;
        this.rivalRig.bossAuraMesh.scale.setScalar(pulse);
        this.rivalRig.bossAuraMat.opacity = 0.25 + progress * 0.55;
      } else if (bossState.abilityState === 'active') {
        this.rivalRig.bossAuraMesh.visible = true;
        this.rivalRig.bossAuraMesh.rotation.y = rt * 6.0;
        this.rivalRig.bossAuraMesh.scale.setScalar(1.26 + Math.sin(rt * 24) * 0.08);
        this.rivalRig.bossAuraMat.opacity = 0.36;
      } else if (isBossStaggered) {
        this.rivalRig.bossAuraMesh.visible = true;
        this.rivalRig.bossAuraMesh.rotation.y = -rt * 8.0;
        this.rivalRig.bossAuraMesh.scale.setScalar(0.84 + Math.sin(rt * 42) * 0.12);
        this.rivalRig.bossAuraMat.opacity = 0.22 + Math.abs(Math.sin(rt * 28)) * 0.28;
        if (dt > 0 && Math.random() < 0.5) {
          this.spawnSparkBurst(rival.x, 0.72, rival.z, 2, 5.5, 4.0);
        }
      } else {
        this.rivalRig.bossAuraMesh.visible = false;
      }
    } else {
      this.rivalRig.bossAuraMesh.visible = false;
    }

    const flameMult =
      nextAiState === 'escaped'
        ? 2.35
        : isBossStaggered
          ? 0.45
          : nextAiState === 'overtake_ready'
            ? 0.72
            : rival.draftBoostActive
              ? 1.55
              : isCup
                ? 1.32
                : 1.05;

    for (let i = 0; i < this.rivalRig.thrusterFlames.length; i++) {
      const flame = this.rivalRig.thrusterFlames[i];
      if (!flame.visible) continue;
      const pulse = 0.9 + Math.sin(rt * 52 + i * 1.9) * 0.25;
      flame.scale.set(1, 1, pulse * flameMult);
    }

    // Slipstream wake ribbon & overtake lock-on beacon per AI state
    if (nextAiState === 'overtake_ready') {
      this.rivalRig.slipstreamMat.opacity = 0.26 + Math.sin(rt * 24) * 0.14;
      this.rivalRig.overtakeBeaconMesh.visible = true;
      this.rivalRig.overtakeBeaconMat.opacity = 0.55 + Math.sin(rt * 26) * 0.35;
      if (dt > 0 && Math.random() < 0.45) {
        this.spawnSparkBurst(rival.x, 0.55, rival.z + 1.1, 1, 3.5, 2.5);
      }
    } else {
      this.rivalRig.overtakeBeaconMesh.visible = false;
      this.rivalRig.slipstreamMat.opacity =
        nextAiState === 'drafting' && rival.draftBoostActive
          ? 0.48 + Math.sin(rt * 18) * 0.09
          : isCup && bossState.abilityKind === 'overclock_split' && bossState.abilityState === 'active'
            ? 0.42 + Math.sin(rt * 20) * 0.1
            : nextAiState === 'approaching'
              ? 0.14
              : nextAiState === 'overtaken' || nextAiState === 'escaped'
                ? 0.08
                : 0.22;
      if (dt > 0 && nextAiState === 'drafting' && rival.draftBoostActive && Math.random() < 0.55) {
        this.spawnSparkBurst(
          this.state.player.x + (Math.random() - 0.5) * 0.9,
          0.35,
          -1.8,
          1,
          3.2,
          2.0,
        );
      }
    }
  }

  private updateVespaRig(dt: number): void {
    const p = this.state.player;
    const t = this.state.elapsed;
    const idleBob = p.isGrounded || this.state.phase === 'title' ? Math.sin(t * 7.2) * 0.065 : 0;

    this.vespa.root.position.set(p.x, p.y, 0);
    this.vespa.bodyGroup.position.y = 0.42 + idleBob;
    this.vespa.bodyGroup.rotation.z = p.bankAngle;
    this.vespa.bodyGroup.rotation.x = p.pitchAngle;
    this.vespa.bodyGroup.scale.set(p.squashX, p.squashY, 1);

    // Articulated rider torso leans naturally into lane-change banks and tucks low on duck/boost
    const effDt = dt || 0.016;
    const targetTorsoPitch = p.isDucking ? -0.82 : p.boostTimer > 0 ? -0.52 : -0.36;
    const targetTorsoRoll = p.bankAngle * 0.38;
    this.vespa.torsoGroup.rotation.x = THREE.MathUtils.damp(
      this.vespa.torsoGroup.rotation.x,
      targetTorsoPitch,
      15,
      effDt,
    );
    this.vespa.torsoGroup.rotation.z = THREE.MathUtils.damp(
      this.vespa.torsoGroup.rotation.z,
      targetTorsoRoll,
      14,
      effDt,
    );
    this.vespa.torsoGroup.rotation.y = THREE.MathUtils.damp(
      this.vespa.torsoGroup.rotation.y,
      p.bankAngle * 0.16,
      12,
      effDt,
    );

    // Rider head counter-pitches to keep gaze down the highway & subtly leans/turns into lane changes
    const targetHeadPitch = -this.vespa.torsoGroup.rotation.x * 0.82;
    const targetHeadYaw = p.bankAngle * 0.42;
    const targetHeadRoll = p.bankAngle * 0.22;
    this.vespa.headGroup.rotation.x = THREE.MathUtils.damp(
      this.vespa.headGroup.rotation.x,
      targetHeadPitch,
      15,
      effDt,
    );
    this.vespa.headGroup.rotation.y = THREE.MathUtils.damp(
      this.vespa.headGroup.rotation.y,
      targetHeadYaw,
      13,
      effDt,
    );
    this.vespa.headGroup.rotation.z = THREE.MathUtils.damp(
      this.vespa.headGroup.rotation.z,
      targetHeadRoll,
      13,
      effDt,
    );

    // Keep rider upper arms, elbows, and forearms locked between moving shoulders & handlebar grips
    updateRiderArmIK(this.vespa);

    // Multi-segment chained trailing scarf rippling dynamically with current speed & lane bank
    const speedFactor = THREE.MathUtils.clamp(this.state.speed / 50, 0.45, 1.8);
    const windFreq = 12 + this.state.speed * 0.24;
    const boostFlutter = p.boostTimer > 0 ? 1.38 : 1.0;
    for (let i = 0; i < this.vespa.scarfSegments.length; i++) {
      const seg = this.vespa.scarfSegments[i];
      const phase = t * windFreq - i * 0.92;
      const amp = (0.09 + i * 0.042) * speedFactor * boostFlutter;
      if (i === 0) {
        // First segment counters torso crouch and lifts gently into slipstream above the thermal pizza box
        seg.rotation.x = -0.18 - this.vespa.torsoGroup.rotation.x + Math.sin(phase * 0.8) * 0.07;
        seg.rotation.y = Math.sin(phase) * amp - p.bankAngle * 0.48;
      } else {
        seg.rotation.x = Math.cos(phase * 0.9) * (0.06 + i * 0.022) * boostFlutter;
        seg.rotation.y = Math.sin(phase) * amp - p.bankAngle * 0.14;
      }
      seg.rotation.z = Math.sin(phase * 1.15) * (0.06 + i * 0.025);
    }

    // Rear dual thruster flame flicker (plus optional 3rd center boss afterburner)
    const boostScale = p.boostTimer > 0 ? 1.85 : 1.0;
    for (let i = 0; i < this.vespa.thrusterCones.length; i++) {
      const flame = this.vespa.thrusterCones[i];
      const pulse = 0.85 + Math.sin(t * 48 + i * 2.1) * 0.22;
      flame.scale.set(1, 1, pulse * boostScale);
    }

    // Rotate dorsal Boss Trophy Halo Crown when a Boss Trophy skin is equipped
    if (this.vespa.bossTrophyGroup.visible) {
      this.vespa.bossCrownMesh.rotation.z = t * 1.45;
    }

    // Contact shadow & hover underglow stay grounded on road (fade with altitude)
    const groundOffset = -p.y;
    const altScale = Math.max(0.35, 1 - p.y * 0.22);
    this.vespa.contactShadow.position.y = groundOffset + 0.025;
    this.vespa.contactShadow.scale.setScalar(altScale);
    this.vespa.underglowMesh.position.y = groundOffset + 0.035;
    this.vespa.underglowMesh.scale.setScalar(altScale * (p.boostTimer > 0 ? 1.35 : 1));

    // Thermal Pizza Box emissive color interpolation: fiery orange-magenta (hot) -> amber -> icy blue (cold)
    const heatNorm = THREE.MathUtils.clamp(this.state.heat / 100, 0, 1);
    if (heatNorm > 0.5) {
      const k = (heatNorm - 0.5) * 2;
      _tmpColor.lerpColors(_midColor, _hotColorA, k);
      _tmpColor2.lerpColors(_midColor, _hotColorB, k);
    } else {
      const k = heatNorm * 2;
      _tmpColor.lerpColors(_coldColor, _midColor, k);
      _tmpColor2.lerpColors(_coldColor, _hotColorA, k * 0.6);
    }
    this.vespa.pizzaBoxMat.emissive.copy(_tmpColor);
    this.vespa.pizzaBoxMat.emissiveIntensity = 0.04 + heatNorm * 0.11;
    this.vespa.pizzaVentMat.color.copy(_tmpColor);
    this.vespa.pizzaVentMat.emissive.copy(_tmpColor2);
    this.vespa.pizzaVentMat.emissiveIntensity = 2.2 + heatNorm * 2.4;
    this.vespa.pizzaLight.color.copy(_tmpColor);
    this.vespa.pizzaLight.intensity = 2.6 + heatNorm * 3.0;

    // Nano-Shield translucent emerald/cyan wireframe bubble + Sky Overdrive plasma wings
    const showShield = p.hasNanoShield;
    this.vespa.nanoShieldBubble.visible = showShield;
    if (showShield) {
      this.vespa.nanoShieldBubble.rotation.y = t * 1.15;
      this.vespa.nanoShieldBubble.rotation.z = Math.sin(t * 2.2) * 0.12;
      const shieldPulse = 1.0 + Math.sin(t * 6.5) * 0.035;
      this.vespa.nanoShieldBubble.scale.setScalar(shieldPulse);
    }

    const inSkyOverdrive = p.skyOverdriveTimer > 0;
    const targetWingScale = inSkyOverdrive
      ? 1.0 + Math.sin(t * 20) * 0.05
      : p.skyDescending
        ? 0.55
        : 0;
    this.skyWingScale = THREE.MathUtils.damp(this.skyWingScale, targetWingScale, 12, effDt);
    const showWings = this.skyWingScale > 0.03;
    this.vespa.skyWingsGroup.visible = showWings;
    if (showWings) {
      this.vespa.skyWingsGroup.scale.set(
        this.skyWingScale,
        this.skyWingScale,
        inSkyOverdrive ? 1.15 : Math.max(0.15, this.skyWingScale * 0.8),
      );
    }

    // Keep Vespa always visible during 1.5s post-overdrive / post-shield crash grace (never strobe
    // bodyGroup.visible which drops/re-adds ~35 shadow meshes 20x/sec); use smooth cyan-emerald rim shimmer
    this.vespa.bodyGroup.visible = true;
    const flash = p.hitFlashTimer > 0;
    const gracePulse = !flash && p.invulnTimer > 0 ? 0.35 + Math.sin(t * 18) * 0.3 : 0;
    for (let i = 0; i < this.vespa.hitFlashMaterials.length; i++) {
      const m = this.vespa.hitFlashMaterials[i];
      if (flash) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.6;
      } else if (gracePulse > 0) {
        m.emissive.setHex(0x2effd8);
        m.emissiveIntensity = gracePulse;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }

    // Move headlight pool light ahead of vespa
    this.headlightPoint.position.set(p.x, p.y + 1.15, -5.2);
  }

  private updateParticles(dt: number): void {
    // 1. Update Rain Streaks around camera (skip recomposing & uploading GPU buffers while paused)
    if (dt > 0 || !this.rainInitialized) {
      const rainSpeedY = 36;
      const rainSpeedZ = this.state.speed * 0.85 + 14;
      _euler.set(0.22, 0, 0.08);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);

      for (let i = 0; i < this.rainCount; i++) {
        const i3 = i * 3;
        if (dt > 0) {
          this.rainPositions[i3] -= 2.2 * dt;
          this.rainPositions[i3 + 1] -= rainSpeedY * dt;
          this.rainPositions[i3 + 2] += rainSpeedZ * dt;

          if (this.rainPositions[i3 + 1] < 0 || this.rainPositions[i3 + 2] > 14) {
            this.rainPositions[i3] = this.state.player.x + (Math.random() - 0.5) * 34;
            this.rainPositions[i3 + 1] = 14 + Math.random() * 9;
            this.rainPositions[i3 + 2] = 6 - Math.random() * 68;
          }
        }
        _vec3.set(this.rainPositions[i3], this.rainPositions[i3 + 1], this.rainPositions[i3 + 2]);
        _mat4.compose(_vec3, _quat, _scale);
        this.rainMesh.setMatrixAt(i, _mat4);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
      this.rainInitialized = true;
    }

    // Skip thruster/spark integration & GPU uploads while paused once initialized
    if (dt <= 0 && this.prevThrusterCount >= 0 && this.prevSparkCount >= 0) {
      return;
    }

    // 2. Spawn sleek rear cyan-blue thruster streaks cleanly behind exhaust nozzles + rail-grind sparks
    if (dt > 0) {
      const p = this.state.player;
      const boosted = p.boostTimer > 0;
      const exhaustY = p.y + 0.64;
      const exhaustZ = 1.44;
      this.spawnThrusterParticle(p.x - 0.21, exhaustY, exhaustZ, boosted);
      this.spawnThrusterParticle(p.x + 0.21, exhaustY, exhaustZ, boosted);

      if (p.isGrinding && this.state.phase === 'playing') {
        this.spawnSparkBurst(p.x, p.y + 0.08, 0.25, 4, 8.0, 5.2);
      }
    }

    // 3. Compact active thruster & spark pools into 0..activeCount-1 so inactive slots never draw or upload
    _quat.identity();
    let thrusterCount = 0;
    for (let i = 0; i < this.thrusterPoolSize; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      if (dt > 0) {
        pt.life -= dt;
        if (pt.life <= 0) {
          pt.active = false;
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
      }
      const ratio = Math.max(0.01, pt.life / pt.maxLife);
      _vec3.set(pt.x, pt.y, pt.z);
      _scale.set(
        pt.size * ratio * 0.9,
        pt.size * ratio * 0.85,
        pt.size * (0.45 + ratio * 1.15),
      );
      _mat4.compose(_vec3, _quat, _scale);
      this.thrusterMesh.setMatrixAt(thrusterCount++, _mat4);
    }
    this.thrusterMesh.count = thrusterCount;
    if (thrusterCount > 0 || this.prevThrusterCount !== 0) {
      this.thrusterMesh.instanceMatrix.needsUpdate = true;
    }
    this.prevThrusterCount = thrusterCount;

    let sparkCount = 0;
    const totalParticles = this.particles.length;
    for (let i = this.thrusterPoolSize; i < totalParticles; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      if (dt > 0) {
        pt.life -= dt;
        if (pt.life <= 0) {
          pt.active = false;
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.vy -= 22 * dt;
        if (pt.y < 0.04) {
          pt.y = 0.04;
          pt.vy *= -0.4;
        }
      }
      const ratio = Math.max(0.01, pt.life / pt.maxLife);
      _vec3.set(pt.x, pt.y, pt.z);
      _scale.set(pt.size * ratio, pt.size * ratio, pt.size * (0.6 + ratio * 0.8));
      _mat4.compose(_vec3, _quat, _scale);
      this.sparkMesh.setMatrixAt(sparkCount++, _mat4);
    }
    this.sparkMesh.count = sparkCount;
    if (sparkCount > 0 || this.prevSparkCount !== 0) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
    }
    this.prevSparkCount = sparkCount;
  }

  private updateCamera(dt: number): void {
    const p = this.state.player;
    const t = this.state.elapsed;
    const aspect = this.camera.aspect || 1.6;

    if (this.state.phase === 'title') {
      // Heroic cinematic cruising angle placing the hover-vespa cleanly in the lower third
      // on both widescreen desktops and narrow portrait phones
      const titleCam = computeTitleCameraParams(aspect, t, p.x);
      this.camera.position.set(titleCam.camX, titleCam.camY, titleCam.camZ);
      this.camera.lookAt(titleCam.lookX, titleCam.lookY, titleCam.lookZ);
      if (Math.abs(this.camera.fov - titleCam.fov) > 0.1) {
        this.camera.fov = titleCam.fov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const effDt = dt || 0.016;
    const inSkyOverdrive = p.skyOverdriveTimer > 0;
    const baseFov = inSkyOverdrive ? 82 : p.boostTimer > 0 ? 79 : p.isGrinding ? 70 : 64;
    const responsiveCam = computeResponsiveCameraParams(aspect, baseFov);

    const targetX = p.x * (aspect < 1 ? 0.85 : 0.78);
    const targetY =
      (inSkyOverdrive
        ? p.y + 3.25
        : 3.55 + p.y * 0.62 - (p.isDucking ? 0.55 : 0)) + responsiveCam.camYOffset;
    const targetZ =
      (inSkyOverdrive ? 7.85 : p.boostTimer > 0 ? 7.35 : 6.45) + responsiveCam.camZOffset;
    const targetFov = responsiveCam.fov;
    const targetRoll =
      p.bankAngle * 0.22 + (p.isGrinding ? (p.lane < 0 ? -0.075 : p.lane > 0 ? 0.075 : 0.05) : 0);

    this.camX = THREE.MathUtils.damp(this.camX, targetX, 7.2, effDt);
    this.camY = THREE.MathUtils.damp(this.camY, targetY, 8.0, effDt);
    this.camZ = THREE.MathUtils.damp(this.camZ, targetZ, 6.5, effDt);
    this.camFov = THREE.MathUtils.damp(this.camFov, targetFov, 7.0, effDt);
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 9.0, effDt);

    // Decaying trauma^2 camera shake on crashes & near-misses
    const shakeMag = this.state.cameraTrauma * this.state.cameraTrauma;
    const shakeX = (Math.sin(t * 67) * 0.45 + Math.cos(t * 91) * 0.25) * shakeMag;
    const shakeY = (Math.cos(t * 73) * 0.38 + Math.sin(t * 59) * 0.2) * shakeMag;
    const shakeRoll = Math.sin(t * 83) * 0.09 * shakeMag;

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    const lookY = inSkyOverdrive ? p.y + 0.4 : 1.35 + p.y * 0.48;
    this.camera.lookAt(p.x * (aspect < 1 ? 0.68 : 0.62), lookY, -14);
    this.camera.rotation.z += this.camRoll + shakeRoll;

    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private publishHud(force: boolean): void {
    if (
      !force &&
      this.lastPublishedPhase === this.state.phase &&
      (this.state.phase === 'title' ||
        this.state.phase === 'paused' ||
        this.state.phase === 'gameover')
    ) {
      return;
    }
    this.lastPublishedPhase = this.state.phase;
    const p = this.state.player;

    let missions: ActiveMission[];
    if (this.state.phase === 'playing' || this.state.phase === 'paused') {
      const metrics = getRunMissionMetrics(this.state);
      missions = this.progression.missions.map((m) => ({
        ...m,
        progress: evaluateLiveMissionProgress(m, metrics),
      }));
    } else {
      missions = this.progression.missions;
    }

    const districtConfig = getDistrictConfigById(this.state.districtId);

    this.callbacks.onHudUpdate({
      phase: this.state.phase,
      earnings: this.state.earnings,
      distance: Math.round(this.state.distance),
      multiplier: this.state.multiplier,
      effectiveMultiplier: getEffectiveMultiplier(this.state),
      heat: Math.round(this.state.heat),
      highScore: this.state.highScore,
      speedKmh: Math.round(this.state.speed * 3.6),
      isGrinding: p.isGrinding,
      isBoosted: p.boostTimer > 0 || p.skyOverdriveTimer > 0,
      isMuted: this.audio.getMuted(),
      coinsCollected: this.state.coinsCollected,
      magnetRemaining: p.magnetTimer,
      skyOverdriveRemaining: p.skyOverdriveTimer,
      doubleTipsRemaining: p.doubleTipsTimer,
      hasNanoShield: p.hasNanoShield,
      invulnRemaining: p.invulnTimer,
      screenFlashType: this.state.screenFlashType,
      summary: this.state.lastSummary,
      tipBank: this.progression.tipBank,
      equippedSkin: this.progression.equippedSkin,
      unlockedSkins: this.progression.unlockedSkins,
      perkLevels: this.progression.perkLevels,
      missions,
      lastSettlement: this.lastSettlement,
      districtId: this.state.districtId,
      districtName:
        this.state.districtLoop > 1
          ? `${districtConfig.name} · L${this.state.districtLoop}`
          : districtConfig.name,
      districtAccentCss: districtConfig.palette.accentCss,
      districtLoop: this.state.districtLoop,
      rivalActive: this.state.rival.active,
      rivalAiState: this.state.rival.aiState,
      rivalCallsign: this.state.rival.callsign,
      rivalProgress: Math.round(this.state.rival.overtakeProgress),
      rivalTimeRemaining: this.state.rival.timeRemaining,
      rivalSlipstream: this.state.rival.slipstreamActive,
      rivalDraftBoost: this.state.rival.draftBoostActive,
      rivalPassDirection: this.state.rival.passDirection,
      rivalAccentCss: this.rivalProfile.accentCss,
      rivalsOvertaken: this.state.rivalsOvertaken,
      districtsCrossed: this.state.districtsCrossed,
      gameMode: this.state.gameMode,
      raceTier: this.state.race.tier,
      raceTierName: this.state.race.tierName,
      racePrizeBase: this.state.race.prizeBase,
      raceTargetDistance: this.state.race.targetDistance,
      raceRivalDistance: Math.round(this.state.race.rivalDistance),
      racePlayerLeading: this.state.race.playerLeading,
      raceLeadMeters: Math.round(this.state.race.leadMeters),
      rivalArchetypeLabel: this.rivalProfile.archetypeLabel,
      raceCheckpointDistances: this.state.race.checkpointDistances,
      racePlayerCheckpointsWon: this.state.race.playerCheckpointsWon,
      raceRivalCheckpointsWon: this.state.race.rivalCheckpointsWon,
      raceNextCheckpointDist:
        this.state.race.nextCheckpointIndex < this.state.race.checkpointDistances.length
          ? this.state.race.checkpointDistances[this.state.race.nextCheckpointIndex]
          : null,
      raceRivalDraftingPlayer: this.state.race.rivalDraftingPlayer,
      raceRivalRearThreat: this.state.race.rivalRearThreat,
      bestRaceTimes: this.progression.bestRaceTimes ?? {},
      raceWins: this.progression.raceWins ?? 0,
      cupBossId: this.state.gameMode === 'cup' ? this.state.boss.bossId : this.selectedBossId,
      cupStageNumber: this.state.boss.stageNumber,
      cupBossTitle: this.state.boss.title,
      cupTrophyName: this.state.boss.trophyName,
      cupAbilityName: this.state.boss.abilityName,
      cupAbilityState: this.state.boss.abilityState,
      cupTelegraphLabel: this.state.boss.telegraphLabel,
      cupTelegraphProgress:
        this.state.boss.abilityState === 'telegraphing' && this.state.boss.telegraphDuration > 0
          ? Math.max(
              0,
              Math.min(
                1,
                1 - this.state.boss.telegraphTimer / this.state.boss.telegraphDuration,
              ),
            )
          : 0,
      cupThermalChill: this.state.boss.thermalChillTimer,
      cupStaggersLanded: this.state.boss.staggersLanded,
      cupDefeatedBosses: this.progression.cupDefeatedBosses ?? [],
      cupBestTimes: this.progression.cupBestTimes ?? {},
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.onTouchEnd);
    this.resizeObserver?.disconnect();

    this.audio.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    this.speedLines.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
