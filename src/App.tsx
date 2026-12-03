import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { GameOverModal, PauseModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  BossId,
  getDefaultSelectedBoss,
  isValidBossId,
} from './game/championship';
import { RACE_TARGET_DISTANCE } from './game/constants';
import { TouchAction } from './game/mobileControls';
import { createDefaultPerkLevels, PerkId, SkinId } from './game/progression';
import { getRaceCircuitConfig, RaceTierId } from './game/rivalCourier';
import {
  DispatchMessage,
  HudState,
  PopupMessage,
  SceneController,
} from './game/SceneController';
import { GameMode } from './game/simulation';

const DEFAULT_CIRCUIT = getRaceCircuitConfig('street');

const INITIAL_HUD: HudState = {
  phase: 'title',
  earnings: 0,
  distance: 0,
  multiplier: 1,
  effectiveMultiplier: 1,
  heat: 100,
  highScore: 0,
  speedKmh: 100,
  isGrinding: false,
  isBoosted: false,
  isMuted: false,
  coinsCollected: 0,
  magnetRemaining: 0,
  skyOverdriveRemaining: 0,
  doubleTipsRemaining: 0,
  hasNanoShield: false,
  invulnRemaining: 0,
  screenFlashType: 'none',
  summary: null,
  tipBank: 0,
  equippedSkin: 'crimson',
  unlockedSkins: ['crimson'],
  perkLevels: createDefaultPerkLevels(),
  missions: [],
  lastSettlement: null,
  districtId: 'neon_core',
  districtName: 'NEON CORE',
  districtAccentCss: '#38f8ff',
  districtLoop: 1,
  rivalActive: false,
  rivalAiState: 'idle',
  rivalCallsign: 'KURO-9',
  rivalProgress: 0,
  rivalTimeRemaining: 0,
  rivalSlipstream: false,
  rivalDraftBoost: false,
  rivalPassDirection: 'EITHER',
  rivalAccentCss: '#e879f9',
  rivalsOvertaken: 0,
  districtsCrossed: 0,
  gameMode: 'endless',
  raceTier: DEFAULT_CIRCUIT.id,
  raceTierName: DEFAULT_CIRCUIT.name,
  racePrizeBase: DEFAULT_CIRCUIT.prizeBase,
  raceTargetDistance: RACE_TARGET_DISTANCE,
  raceRivalDistance: 0,
  racePlayerLeading: false,
  raceLeadMeters: 0,
  rivalArchetypeLabel: 'TURBO SPRINTER',
  raceCheckpointDistances: [Math.round(RACE_TARGET_DISTANCE / 3), Math.round((RACE_TARGET_DISTANCE * 2) / 3)],
  racePlayerCheckpointsWon: 0,
  raceRivalCheckpointsWon: 0,
  raceNextCheckpointDist: Math.round(RACE_TARGET_DISTANCE / 3),
  raceRivalDraftingPlayer: false,
  raceRivalRearThreat: false,
  bestRaceTimes: {},
  raceWins: 0,
  cupBossId: 'volt_viper',
  cupStageNumber: 1,
  cupBossTitle: 'ARC INTERCEPTOR',
  cupTrophyName: 'BRONZE CUP',
  cupAbilityName: 'ARC-WAVE BARRIER',
  cupAbilityState: 'idle',
  cupTelegraphLabel: 'ARC-WAVE BARRIER',
  cupTelegraphProgress: 0,
  cupThermalChill: 0,
  cupStaggersLanded: 0,
  cupDefeatedBosses: [],
  cupBestTimes: {},
};

function getInitialGameMode(): GameMode {
  if (typeof window === 'undefined') return 'endless';
  const mode = new URLSearchParams(window.location.search).get('mode');
  if (mode === 'race' || mode === 'cup') return mode;
  return 'endless';
}

function getInitialRaceTier(): RaceTierId {
  if (typeof window === 'undefined') return 'street';
  const tier = new URLSearchParams(window.location.search).get('tier');
  if (tier === 'derby' || tier === 'apex') return tier;
  return 'street';
}

function getInitialBossId(): BossId | undefined {
  if (typeof window === 'undefined') return undefined;
  const boss = new URLSearchParams(window.location.search).get('boss');
  return isValidBossId(boss) ? boss : undefined;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [selectedMode, setSelectedMode] = useState<GameMode>(() => getInitialGameMode());
  const [selectedRaceTier, setSelectedRaceTier] = useState<RaceTierId>(() => getInitialRaceTier());
  const [selectedBossId, setSelectedBossId] = useState<BossId>(() => getInitialBossId() ?? 'volt_viper');
  const [popups, setPopups] = useState<PopupMessage[]>([]);
  const [dispatch, setDispatch] = useState<DispatchMessage | null>(null);
  const [garageOpen, setGarageOpen] = useState(false);
  const dispatchTimerRef = useRef<number | null>(null);
  const syncedInitialBossRef = useRef(Boolean(getInitialBossId()));

  const handlePopup = useCallback((popup: PopupMessage) => {
    setPopups((prev) => [...prev.filter((item) => item.label !== popup.label).slice(-1), popup]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((item) => item.id !== popup.id));
    }, 1180);
  }, []);

  const handleDispatch = useCallback((msg: DispatchMessage) => {
    setDispatch(msg);
    if (dispatchTimerRef.current !== null) {
      window.clearTimeout(dispatchTimerRef.current);
    }
    dispatchTimerRef.current = window.setTimeout(() => {
      setDispatch(null);
      dispatchTimerRef.current = null;
    }, 3600);
  }, []);

  const callbacksRef = useRef({
    onHudUpdate: (next: HudState) => {
      setHud(next);
      if (!syncedInitialBossRef.current) {
        syncedInitialBossRef.current = true;
        setSelectedBossId(getDefaultSelectedBoss(next.cupDefeatedBosses));
      }
    },
    onPopup: handlePopup,
    onDispatch: handleDispatch,
  });

  useEffect(() => {
    callbacksRef.current = {
      onHudUpdate: (next: HudState) => {
        setHud(next);
        if (!syncedInitialBossRef.current) {
          syncedInitialBossRef.current = true;
          setSelectedBossId(getDefaultSelectedBoss(next.cupDefeatedBosses));
        }
      },
      onPopup: handlePopup,
      onDispatch: handleDispatch,
    };
  }, [handlePopup, handleDispatch]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const initialMode: GameMode = getInitialGameMode();
    const initialTier: RaceTierId = getInitialRaceTier();
    const initialBoss = getInitialBossId();

    const controller = new SceneController(
      mount,
      {
        onHudUpdate: (next) => callbacksRef.current.onHudUpdate(next),
        onPopup: (popup) => callbacksRef.current.onPopup(popup),
        onDispatch: (msg) => callbacksRef.current.onDispatch(msg),
      },
      autostart,
      initialMode,
      initialTier,
      initialBoss,
    );
    controllerRef.current = controller;

    return () => {
      if (dispatchTimerRef.current !== null) {
        window.clearTimeout(dispatchTimerRef.current);
      }
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleSelectMode = useCallback((mode: GameMode) => {
    setSelectedMode(mode);
    controllerRef.current?.setGameMode(mode);
  }, []);

  const handleSelectRaceTier = useCallback((tier: RaceTierId) => {
    setSelectedRaceTier(tier);
    controllerRef.current?.setRaceTier(tier);
  }, []);

  const handleSelectBoss = useCallback((bossId: BossId) => {
    setSelectedBossId(bossId);
    controllerRef.current?.setBossId(bossId);
  }, []);

  const handleStart = useCallback(() => {
    setGarageOpen(false);
    controllerRef.current?.setInputBlocked(false);
    controllerRef.current?.startShift(selectedMode, selectedRaceTier, selectedBossId);
  }, [selectedMode, selectedRaceTier, selectedBossId]);

  const handleStartBossStage = useCallback((bossId: BossId) => {
    setGarageOpen(false);
    setSelectedMode('cup');
    setSelectedBossId(bossId);
    controllerRef.current?.setInputBlocked(false);
    controllerRef.current?.setGameMode('cup');
    controllerRef.current?.setBossId(bossId);
    controllerRef.current?.startShift('cup', selectedRaceTier, bossId);
  }, [selectedRaceTier]);

  const handleTogglePause = useCallback(() => {
    controllerRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    controllerRef.current?.toggleMute();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setGarageOpen(false);
    controllerRef.current?.setInputBlocked(false);
    controllerRef.current?.returnToTitle();
  }, []);

  const handleOpenGarage = useCallback(() => {
    setGarageOpen(true);
    controllerRef.current?.setInputBlocked(true);
  }, []);

  const handleCloseGarage = useCallback(() => {
    setGarageOpen(false);
    controllerRef.current?.setInputBlocked(false);
    controllerRef.current?.restoreEquippedSkin();
  }, []);

  const handlePreviewSkin = useCallback((skinId: SkinId) => {
    controllerRef.current?.previewSkin(skinId);
  }, []);

  const handleRestoreSkin = useCallback(() => {
    controllerRef.current?.restoreEquippedSkin();
  }, []);

  const handleSelectOrBuySkin = useCallback((skinId: SkinId) => {
    return controllerRef.current?.selectOrBuySkin(skinId) ?? false;
  }, []);

  const handleUpgradePerk = useCallback((perkId: PerkId) => {
    return controllerRef.current?.upgradePerk(perkId) ?? false;
  }, []);

  const handleTouchAction = useCallback((action: TouchAction) => {
    controllerRef.current?.triggerTouchAction(action);
  }, []);

  const handleTouchActionHold = useCallback((action: 'jump' | 'duck', held: boolean) => {
    controllerRef.current?.setTouchActionHold(action, held);
  }, []);

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#09071a]">
      {/* Isolated WebGL Canvas Container — never re-mounts on React state changes */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {hud.phase === 'title' && !garageOpen && (
        <TitleOverlay
          highScore={hud.highScore}
          tipBank={hud.tipBank}
          activeMissionCount={hud.missions.length}
          isMuted={hud.isMuted}
          gameMode={selectedMode}
          raceTier={selectedRaceTier}
          bestRaceTimes={hud.bestRaceTimes}
          selectedBossId={selectedBossId}
          cupDefeatedBosses={hud.cupDefeatedBosses}
          cupBestTimes={hud.cupBestTimes}
          onSelectMode={handleSelectMode}
          onSelectRaceTier={handleSelectRaceTier}
          onSelectBoss={handleSelectBoss}
          onStart={handleStart}
          onOpenGarage={handleOpenGarage}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          popups={popups}
          dispatch={dispatch}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onTouchAction={handleTouchAction}
          onTouchActionHold={handleTouchActionHold}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStart}
          onTitle={handleReturnTitle}
        />
      )}

      {/* Game Over Modal */}
      {hud.phase === 'gameover' && hud.summary && !garageOpen && (
        <GameOverModal
          summary={hud.summary}
          tipBank={hud.tipBank}
          equippedSkin={hud.equippedSkin}
          missions={hud.missions}
          settlement={hud.lastSettlement}
          bestRaceTime={
            hud.summary.gameMode === 'cup' && hud.summary.cupBossId
              ? hud.cupBestTimes[hud.summary.cupBossId]
              : hud.summary.raceTier
                ? hud.bestRaceTimes[hud.summary.raceTier]
                : undefined
          }
          onRetry={handleStart}
          onStartBossStage={handleStartBossStage}
          onEquipSkin={handleSelectOrBuySkin}
          onOpenGarage={handleOpenGarage}
          onTitle={handleReturnTitle}
        />
      )}

      {/* Garage & Contracts Modal */}
      {garageOpen && (
        <GarageModal
          tipBank={hud.tipBank}
          equippedSkin={hud.equippedSkin}
          unlockedSkins={hud.unlockedSkins}
          perkLevels={hud.perkLevels}
          missions={hud.missions}
          onPreviewSkin={handlePreviewSkin}
          onRestoreSkin={handleRestoreSkin}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onUpgradePerk={handleUpgradePerk}
          onClose={handleCloseGarage}
        />
      )}
    </main>
  );
}
