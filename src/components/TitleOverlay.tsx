import React, { useEffect, useState } from 'react';
import {
  BossId,
  CHAMPIONSHIP_STAGES,
  getBossStageConfig,
  isBossStageUnlocked,
} from '../game/championship';
import { isCompactLandscapeViewport, isCompactOrTouchDevice } from '../game/mobileControls';
import { getSkinById } from '../game/progression';
import { getRaceCircuitConfig, RACE_CIRCUITS, RaceTierId } from '../game/rivalCourier';
import { GameMode } from '../game/simulation';
import { SoundIcon, TitleLogoSvg } from './HudIcons';

interface TitleOverlayProps {
  highScore: number;
  tipBank: number;
  activeMissionCount: number;
  isMuted: boolean;
  gameMode: GameMode;
  raceTier: RaceTierId;
  bestRaceTimes: Partial<Record<RaceTierId, number>>;
  selectedBossId: BossId;
  cupDefeatedBosses: BossId[];
  cupBestTimes: Partial<Record<BossId, number>>;
  onSelectMode: (mode: GameMode) => void;
  onSelectRaceTier: (tier: RaceTierId) => void;
  onSelectBoss: (bossId: BossId) => void;
  onStart: () => void;
  onOpenGarage: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  highScore,
  tipBank,
  activeMissionCount,
  isMuted,
  gameMode,
  raceTier,
  bestRaceTimes,
  selectedBossId,
  cupDefeatedBosses,
  cupBestTimes,
  onSelectMode,
  onSelectRaceTier,
  onSelectBoss,
  onStart,
  onOpenGarage,
  onToggleMute,
}: TitleOverlayProps) {
  const [isTouchUI, setIsTouchUI] = useState(() => isCompactOrTouchDevice());
  const [isCompactLandscape, setIsCompactLandscape] = useState(() =>
    typeof window !== 'undefined'
      ? isCompactLandscapeViewport(window.innerWidth, window.innerHeight)
      : false,
  );

  useEffect(() => {
    const syncViewport = () => {
      setIsTouchUI(isCompactOrTouchDevice());
      setIsCompactLandscape(isCompactLandscapeViewport(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const activeCircuit = getRaceCircuitConfig(raceTier);
  const bestTimeForTier = bestRaceTimes[raceTier];
  const activeBoss = getBossStageConfig(selectedBossId);
  const activeBossSkin = getSkinById(activeBoss.rewardSkinId);
  const activeBossBestTime = cupBestTimes[selectedBossId];
  const activeBossUnlocked = isBossStageUnlocked(selectedBossId, cupDefeatedBosses);

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-top safe-bottom safe-x ${
        isCompactLandscape ? 'py-2 px-4' : 'sm:p-8'
      }`}
    >
      {/* Top Bar: Best Earnings + Tip Bank + Cup Trophies + Mute Toggle */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="flex items-stretch gap-2 min-w-0">
          {highScore > 0 && (
            <div className="bg-[#09071a]/88 border border-cyan-400/40 px-2.5 sm:px-3.5 py-1 sm:py-1.5">
              <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.16em] sm:tracking-[0.22em] text-cyan-300/85 uppercase whitespace-nowrap">
                BEST SHIFT
              </div>
              <div className="font-mono-num text-sm sm:text-xl font-extrabold text-white hud-text-shadow leading-tight">
                ${highScore.toFixed(2)}
              </div>
            </div>
          )}

          <div className="bg-[#09071a]/88 border border-amber-400/45 px-2.5 sm:px-3.5 py-1 sm:py-1.5">
            <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.16em] sm:tracking-[0.22em] text-amber-300/90 uppercase whitespace-nowrap">
              TIP BANK
            </div>
            <div
              data-testid="title-tip-bank"
              className="font-mono-num text-sm sm:text-xl font-extrabold text-amber-300 hud-text-shadow leading-tight"
            >
              ${tipBank.toFixed(2)}
            </div>
          </div>

          {cupDefeatedBosses.length > 0 && (
            <div className="hidden sm:block bg-[#09071a]/88 border border-yellow-400/45 px-3 py-1.5">
              <div className="text-[10px] font-bold tracking-[0.2em] text-yellow-300/90 uppercase whitespace-nowrap">
                CUP TROPHIES
              </div>
              <div className="font-mono-num text-xl font-extrabold text-yellow-300 hud-text-shadow leading-tight">
                {cupDefeatedBosses.length} / 3
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          aria-pressed={isMuted}
          className="pointer-events-auto min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center bg-[#09071a]/88 border border-cyan-400/50 hover:border-cyan-300 hover:bg-[#131033] text-cyan-300 transition-colors cursor-pointer shrink-0"
        >
          <SoundIcon muted={isMuted} />
        </button>
      </div>

      {/* Upper Negative-Space Title Lockup + 3-Mode Switch + Circuit/Boss Selector + Primary CTA */}
      <div
        className={`flex flex-col items-center text-center mb-auto px-1 ${
          isCompactLandscape ? 'mt-0.5' : 'mt-1.5 sm:mt-2'
        }`}
      >
        <TitleLogoSvg compact={isCompactLandscape} />

        <div
          className={`${
            isCompactLandscape ? 'mt-1.5' : 'mt-2.5 sm:mt-3.5'
          } w-full max-w-[372px] sm:max-w-[660px] flex flex-col items-center gap-2`}
        >
          {/* Compact 3-Mode Toggle */}
          <div
            role="group"
            aria-label="Game mode"
            className="w-full sm:w-auto grid grid-cols-3 sm:flex items-stretch gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              data-testid="mode-endless-btn"
              aria-pressed={gameMode === 'endless'}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectMode('endless');
              }}
              className={`pointer-events-auto min-h-[42px] px-2 sm:px-4 py-1.5 font-mono-num text-[10px] sm:text-xs font-extrabold tracking-[0.08em] sm:tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                gameMode === 'endless'
                  ? 'bg-[#00f0ff] text-[#09071a] border-cyan-100 shadow-[0_0_16px_rgba(0,240,255,0.45)]'
                  : 'bg-[#0b0922]/92 text-slate-300 border-slate-600/70 hover:border-cyan-400/60 hover:text-cyan-200'
              }`}
            >
              <span className="sm:hidden">ENDLESS</span>
              <span className="hidden sm:inline">ENDLESS SHIFT</span>
            </button>

            <button
              type="button"
              data-testid="mode-race-btn"
              aria-pressed={gameMode === 'race'}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectMode('race');
              }}
              className={`pointer-events-auto min-h-[42px] px-2 sm:px-4 py-1.5 font-mono-num text-[10px] sm:text-xs font-extrabold tracking-[0.08em] sm:tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                gameMode === 'race'
                  ? 'bg-[#34f5c5] text-[#09071a] border-emerald-100 shadow-[0_0_16px_rgba(52,245,197,0.45)]'
                  : 'bg-[#0b0922]/92 text-slate-300 border-slate-600/70 hover:border-emerald-400/60 hover:text-emerald-200'
              }`}
            >
              <span className="sm:hidden">RACE</span>
              <span className="hidden sm:inline">COURIER RACE</span>
            </button>

            <button
              type="button"
              data-testid="mode-cup-btn"
              aria-pressed={gameMode === 'cup'}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectMode('cup');
              }}
              className={`pointer-events-auto min-h-[42px] px-2 sm:px-4 py-1.5 font-mono-num text-[10px] sm:text-xs font-extrabold tracking-[0.08em] sm:tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                gameMode === 'cup'
                  ? 'bg-[#fbbf24] text-[#09071a] border-yellow-100 shadow-[0_0_18px_rgba(251,191,36,0.5)]'
                  : 'bg-[#0b0922]/92 text-amber-200/90 border-amber-500/50 hover:border-amber-300 hover:text-amber-100'
              }`}
            >
              <span className="sm:hidden">BOSS CUP</span>
              <span className="hidden sm:inline">CHAMPIONSHIP CUP</span>
            </button>
          </div>

          {/* 3-Circuit Tier Selector (when Courier Race selected) */}
          {gameMode === 'race' && (
            <div
              role="group"
              aria-label="Race circuit"
              data-testid="race-tier-selector"
              className="w-full sm:w-auto grid grid-cols-3 sm:flex items-stretch gap-1.5"
            >
              {RACE_CIRCUITS.map((circuit) => {
                const selected = circuit.id === raceTier;
                return (
                  <button
                    key={circuit.id}
                    type="button"
                    data-testid={`race-tier-${circuit.id}`}
                    aria-pressed={selected}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectRaceTier(circuit.id);
                    }}
                    className={`pointer-events-auto min-h-[42px] px-2 sm:px-3.5 py-1.5 font-mono-num text-[10px] sm:text-[11px] font-extrabold tracking-[0.08em] sm:tracking-[0.12em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#0c2329] text-emerald-200 border-emerald-300 shadow-[0_0_14px_rgba(52,245,197,0.35)]'
                        : 'bg-[#0b0922]/90 text-slate-300 border-slate-600/70 hover:border-emerald-400/50 hover:text-emerald-200'
                    }`}
                  >
                    {circuit.shortLabel}
                  </button>
                );
              })}
            </div>
          )}

          {/* 3-Stage Championship Boss Ladder (when Championship Cup selected) */}
          {gameMode === 'cup' && (
            <div
              role="group"
              aria-label="Championship Boss Stages"
              data-testid="cup-boss-ladder"
              className="w-full grid grid-cols-3 gap-1.5 sm:gap-2"
            >
              {CHAMPIONSHIP_STAGES.map((stage) => {
                const unlocked = isBossStageUnlocked(stage.id, cupDefeatedBosses);
                const defeated = cupDefeatedBosses.includes(stage.id);
                const selected = stage.id === selectedBossId;
                const stageBest = cupBestTimes[stage.id];
                return (
                  <button
                    key={stage.id}
                    type="button"
                    data-testid={`cup-stage-${stage.id}`}
                    disabled={!unlocked}
                    aria-pressed={selected}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (unlocked) onSelectBoss(stage.id);
                    }}
                    className={`pointer-events-auto min-h-[60px] px-2 sm:px-3 py-1.5 sm:py-2 text-left border transition-colors flex flex-col justify-between ${
                      !unlocked
                        ? 'bg-[#09071a]/80 border-slate-800/90 text-slate-500 cursor-not-allowed'
                        : selected
                          ? 'bg-[#1a1336]/96 border-amber-300 text-white shadow-[0_0_16px_rgba(251,191,36,0.34)] cursor-pointer'
                          : 'bg-[#0b0922]/92 border-slate-600/75 text-slate-200 hover:border-amber-400/65 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-[9px] sm:text-[10px] font-bold tracking-[0.12em] uppercase text-amber-300/90 whitespace-nowrap">
                        STG {stage.stageNumber}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-2.5 h-2.5 border border-white/40"
                          style={{ backgroundColor: stage.swatchAccent }}
                          aria-hidden="true"
                        />
                        <span
                          className={`font-mono-num text-[8px] sm:text-[9px] font-extrabold uppercase whitespace-nowrap ${
                            defeated
                              ? 'text-emerald-300'
                              : unlocked
                                ? 'text-cyan-300'
                                : 'text-slate-500'
                          }`}
                        >
                          {defeated ? 'WON' : unlocked ? 'OPEN' : 'LOCKED'}
                        </span>
                      </div>
                    </div>

                    <div className="font-display font-bold text-[11px] sm:text-sm tracking-[0.06em] uppercase leading-tight truncate mt-0.5">
                      {stage.callsign}
                    </div>

                    <div className="font-mono-num text-[9px] sm:text-[10px] text-slate-300/85 leading-tight truncate">
                      {stageBest !== undefined
                        ? `${stage.distance}M · ${stageBest.toFixed(1)}S`
                        : `${stage.distance}M · $${stage.prizeBase}`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              data-start="true"
              disabled={gameMode === 'cup' && !activeBossUnlocked}
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className={`pointer-events-auto cyber-cut min-h-[48px] active:scale-[0.98] font-display font-bold tracking-[0.18em] sm:tracking-[0.22em] uppercase transition-transform cursor-pointer whitespace-nowrap ${
                gameMode === 'cup'
                  ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#09071a] shadow-[0_0_24px_rgba(251,191,36,0.55)] border border-yellow-200/80'
                  : 'bg-[#ff2a85] hover:bg-[#ff4294] text-white shadow-[0_0_24px_rgba(255,42,133,0.58)] border border-pink-300/60'
              } ${isCompactLandscape ? 'text-base px-7 py-2.5' : 'text-base sm:text-xl px-7 sm:px-9 py-3'}`}
            >
              {gameMode === 'cup'
                ? `CHALLENGE ${activeBoss.callsign}`
                : gameMode === 'race'
                  ? 'START RACE'
                  : 'START SHIFT'}
            </button>

            <button
              type="button"
              data-testid="open-garage-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGarage();
              }}
              className={`pointer-events-auto cyber-cut min-h-[48px] bg-[#0e0c29]/95 hover:bg-[#191547] active:scale-[0.98] text-cyan-200 font-display font-bold tracking-[0.16em] sm:tracking-[0.18em] uppercase border border-cyan-400/65 shadow-[0_0_18px_rgba(0,240,255,0.2)] transition-colors cursor-pointer whitespace-nowrap ${
                isCompactLandscape ? 'text-sm px-5 py-2.5' : 'text-sm sm:text-base px-5 sm:px-6 py-3'
              }`}
            >
              GARAGE ({activeMissionCount} CONTRACTS)
            </button>
          </div>

          {gameMode === 'cup' ? (
            <span
              data-testid="cup-stage-summary"
              className="text-[10px] sm:text-xs tracking-[0.1em] sm:tracking-[0.13em] uppercase text-amber-200 font-bold bg-[#09071a]/88 px-3 py-1 border border-amber-400/45"
            >
              {activeBoss.abilityName} · REWARD: {activeBossSkin.name.toUpperCase()} SKIN
              {activeBossBestTime !== undefined ? ` · BEST ${activeBossBestTime.toFixed(1)}S` : ''}
            </span>
          ) : gameMode === 'race' ? (
            <span
              data-testid="race-circuit-summary"
              className="text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.14em] uppercase text-emerald-200 font-bold bg-[#09071a]/86 px-3 py-1 border border-emerald-400/40"
            >
              {activeCircuit.description} · ${activeCircuit.prizeBase}+ PRIZE
              {bestTimeForTier !== undefined ? ` · BEST ${bestTimeForTier.toFixed(1)}S` : ''}
            </span>
          ) : (
            !isTouchUI && (
              <span className="text-xs tracking-[0.24em] uppercase text-cyan-200 font-bold bg-[#09071a]/78 px-3 py-1 border border-cyan-400/30">
                PRESS SPACE OR ENTER TO LAUNCH
              </span>
            )
          )}
        </div>
      </div>

      {/* Bottom Safe Margin: Touch hints on mobile/tablet, keyboard hints on desktop */}
      <div className="flex justify-center pb-0.5">
        {isTouchUI ? (
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-slate-200/95 hud-text-shadow text-center">
            SWIPE OR TAP CONTROLS &nbsp;·&nbsp; GRIND NEON RAILS &nbsp;·&nbsp; KEEP PIZZA HOT
          </p>
        ) : (
          <p className="text-sm font-semibold tracking-[0.16em] uppercase text-slate-200/90 hud-text-shadow text-center">
            A / D Lane &nbsp;·&nbsp; W / Space Jump &amp; Grind Rails &nbsp;·&nbsp; S Dive / Duck &nbsp;·&nbsp; P Pause &nbsp;·&nbsp; M Mute
          </p>
        )}
      </div>
    </div>
  );
}

