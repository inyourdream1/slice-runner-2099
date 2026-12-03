import React, { useEffect, useState } from 'react';
import {
  POWERUP_DOUBLE_TIPS_DURATION,
  POWERUP_MAGNET_DURATION,
  POWERUP_SKY_DURATION,
} from '../game/constants';
import {
  isCompactLandscapeViewport,
  isCompactOrTouchDevice,
  TouchAction,
} from '../game/mobileControls';
import { DispatchMessage, HudState, PopupMessage } from '../game/SceneController';
import {
  DoubleTipsIcon,
  MagnetIcon,
  NanoShieldIcon,
  PauseIcon,
  PizzaHeatIcon,
  SkyOverdriveIcon,
  SoundIcon,
} from './HudIcons';

interface GameHudProps {
  hud: HudState;
  popups: PopupMessage[];
  dispatch: DispatchMessage | null;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onTouchAction: (action: TouchAction) => void;
  onTouchActionHold: (action: 'jump' | 'duck', held: boolean) => void;
}

export function GameHud({
  hud,
  popups,
  dispatch,
  onToggleMute,
  onTogglePause,
  onTouchAction,
  onTouchActionHold,
}: GameHudProps) {
  const [showTouchControls, setShowTouchControls] = useState(() => isCompactOrTouchDevice());
  const [isCompactLandscape, setIsCompactLandscape] = useState(() =>
    typeof window !== 'undefined'
      ? isCompactLandscapeViewport(window.innerWidth, window.innerHeight)
      : false,
  );

  useEffect(() => {
    const syncViewport = () => {
      setShowTouchControls(isCompactOrTouchDevice());
      setIsCompactLandscape(isCompactLandscapeViewport(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const heatPct = Math.max(0, Math.min(100, hud.heat));
  const heatRatio = heatPct / 100;
  const isHeatLocked = hud.skyOverdriveRemaining > 0;
  const isCryoChilled = hud.gameMode === 'cup' && hud.cupThermalChill > 0 && !isHeatLocked;
  const isHeatCritical = heatPct < 25 && !isHeatLocked;
  const isDoubleTips = hud.doubleTipsRemaining > 0;

  const heatBarColor = isHeatLocked
    ? '#ff3b7f'
    : isCryoChilled
      ? '#38bdf8'
      : heatPct > 55
        ? '#ff3b5c'
        : heatPct > 25
          ? '#ff9d00'
          : '#38bdf8';

  const flashStyle: React.CSSProperties | undefined =
    hud.screenFlashType === 'boost'
      ? { background: 'radial-gradient(circle at center, transparent 58%, rgba(255,115,0,0.38) 100%)' }
      : hud.screenFlashType === 'nearmiss'
        ? { background: 'radial-gradient(circle at center, transparent 60%, rgba(255,42,133,0.40) 100%)' }
        : hud.screenFlashType === 'powerup'
          ? { background: 'radial-gradient(circle at center, transparent 58%, rgba(0,245,255,0.36) 100%)' }
          : hud.screenFlashType === 'shield'
            ? { background: 'radial-gradient(circle at center, transparent 55%, rgba(16,245,175,0.46) 100%)' }
            : hud.screenFlashType === 'crash'
              ? { background: 'radial-gradient(circle at center, transparent 50%, rgba(255,25,60,0.55) 100%)' }
              : undefined;

  const magnetPct = Math.max(0, Math.min(100, (hud.magnetRemaining / POWERUP_MAGNET_DURATION) * 100));
  const skyPct = Math.max(0, Math.min(100, (hud.skyOverdriveRemaining / POWERUP_SKY_DURATION) * 100));
  const doublePct = Math.max(
    0,
    Math.min(100, (hud.doubleTipsRemaining / POWERUP_DOUBLE_TIPS_DURATION) * 100),
  );

  const featuredMission =
    hud.missions.length > 0
      ? hud.missions.find((m) => m.progress < m.target) ?? hud.missions[0]
      : null;
  const featuredDone = featuredMission ? featuredMission.progress >= featuredMission.target : false;
  const featuredPct = featuredMission
    ? Math.max(0, Math.min(100, (featuredMission.progress / featuredMission.target) * 100))
    : 0;

  const multiplierBadgeClass = isDoubleTips
    ? 'animate-pulse bg-[#ffd000] text-[#09071a] border-yellow-100 shadow-[0_0_14px_rgba(255,208,0,0.85)]'
    : hud.effectiveMultiplier >= 5
      ? 'bg-[#ff2a85] text-white border-pink-200'
      : hud.effectiveMultiplier >= 2
        ? 'bg-[#ff7b00] text-[#09071a] border-amber-200'
        : 'bg-[#161b38] text-cyan-300 border-cyan-400/60';

  const firePadPress = (action: TouchAction) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onTouchAction(action);
    if (action === 'jump' || action === 'duck') {
      onTouchActionHold(action, true);
    }
  };

  const releasePadHold = (action: 'jump' | 'duck') => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onTouchActionHold(action, false);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Peripheral Screen-Edge Juice Flash */}
      {hud.screenFlashType !== 'none' && flashStyle && (
        <div
          key={hud.screenFlashType}
          style={flashStyle}
          className="fixed inset-0 pointer-events-none animate-edge-flash"
        />
      )}

      {/* Critical Low Heat Subtle Red/Ice Peripheral Warning Vignette */}
      {isHeatCritical && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, transparent 62%, rgba(255,34,68,0.28) 100%)',
          }}
        />
      )}

      {/* ================================================================
          TOP PERIMETER HUD BAR (Adaptive Mobile 2-Row / Desktop 3-Column)
         ================================================================ */}
      <div
        data-testid="hud-top-bar"
        className={`safe-top safe-x flex flex-col gap-1.5 ${
          isCompactLandscape ? 'py-2 px-3' : 'sm:p-5'
        }`}
      >
        {/* ROW 1: Earnings (left) | Desktop Heat (center) | Controls (right) */}
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {/* TOP-LEFT: Earnings ($), Distance (m), Tip Multiplier */}
          <div className={`flex flex-col gap-1.5 shrink-0 ${isCompactLandscape ? 'min-w-[152px]' : 'sm:min-w-[182px]'}`}>
            <div
              className={`bg-[#09071a]/88 border border-cyan-400/40 shadow-[0_4px_18px_rgba(0,0,0,0.55)] ${
                isCompactLandscape ? 'px-2.5 py-1' : 'px-2.5 sm:px-3.5 py-1.5 sm:py-2'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                <div>
                  <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.16em] sm:tracking-[0.22em] text-cyan-300 uppercase">
                    EARNINGS
                  </div>
                  <div
                    data-testid="hud-earnings"
                    className={`font-mono-num font-extrabold text-white leading-tight hud-text-shadow ${
                      isCompactLandscape ? 'text-lg' : 'text-lg sm:text-3xl'
                    }`}
                  >
                    ${hud.earnings.toFixed(2)}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-0.5">
                  <div
                    data-testid="hud-multiplier"
                    className={`cyber-cut px-2 sm:px-2.5 py-0.5 sm:py-1 font-mono-num font-extrabold text-xs sm:text-base tracking-wider border ${multiplierBadgeClass}`}
                  >
                    {hud.effectiveMultiplier}X
                  </div>
                  {isDoubleTips && (
                    <span className="text-[9px] font-mono-num font-extrabold tracking-[0.14em] text-yellow-300 uppercase">
                      2X BOOST
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-0.5 sm:mt-1 flex items-center justify-between gap-2 text-[10px] sm:text-xs font-mono-num text-slate-300">
                <span data-testid="hud-distance">{hud.distance}m</span>
                <span
                  data-testid="hud-district"
                  className="font-bold tracking-[0.08em] uppercase truncate max-w-[96px] sm:max-w-[120px]"
                  style={{ color: hud.districtAccentCss }}
                >
                  {hud.districtName}
                  {hud.districtLoop > 1 ? ` · L${hud.districtLoop}` : ''}
                </span>
                <span className="hidden sm:inline text-cyan-300/85">{hud.speedKmh} KM/H</span>
              </div>
            </div>

            {hud.isGrinding && (
              <div className="bg-[#00f0ff]/92 text-[#09071a] font-display font-bold text-[10px] sm:text-xs tracking-[0.2em] uppercase px-2.5 py-0.5 w-fit">
                RAIL GRIND ACTIVE
              </div>
            )}

            {/* Desktop Power-Up Timer Stack */}
            <div data-testid="hud-powerups" className="hidden sm:flex flex-col gap-1.5 mt-0.5">
              {hud.magnetRemaining > 0 && (
                <div className="w-[178px] bg-[#09071a]/88 border border-cyan-400/50 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MagnetIcon />
                      <span className="text-[10px] font-bold tracking-[0.16em] text-cyan-200 uppercase truncate">
                        MAGNET
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-cyan-300">
                      {hud.magnetRemaining.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#151c36] overflow-hidden">
                    <div
                      className="h-full bg-[#00f5ff] transition-all duration-100 ease-linear"
                      style={{ width: `${magnetPct}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.skyOverdriveRemaining > 0 && (
                <div className="w-[178px] bg-[#09071a]/88 border border-pink-400/50 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <SkyOverdriveIcon />
                      <span className="text-[10px] font-bold tracking-[0.14em] text-pink-200 uppercase truncate">
                        OVERDRIVE
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-amber-300">
                      {hud.skyOverdriveRemaining.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#2a132c] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#ff2a85] to-[#ffae00] transition-all duration-100 ease-linear"
                      style={{ width: `${skyPct}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.doubleTipsRemaining > 0 && (
                <div className="w-[178px] bg-[#09071a]/88 border border-amber-400/55 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <DoubleTipsIcon />
                      <span className="text-[10px] font-bold tracking-[0.16em] text-yellow-200 uppercase truncate">
                        2X TIPS
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-yellow-300">
                      {hud.doubleTipsRemaining.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#29220e] overflow-hidden">
                    <div
                      className="h-full bg-[#ffd000] transition-all duration-100 ease-linear"
                      style={{ width: `${doublePct}%` }}
                    />
                  </div>
                </div>
              )}

              {hud.hasNanoShield && (
                <div className="w-[178px] bg-[#09071a]/88 border border-emerald-400/55 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <NanoShieldIcon />
                      <span className="text-[10px] font-bold tracking-[0.14em] text-emerald-200 uppercase truncate">
                        NANO-SHIELD
                      </span>
                    </div>
                    <span className="font-mono-num text-[9px] font-bold text-emerald-300 uppercase">
                      READY
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#0e2924] overflow-hidden">
                    <div className="h-full w-full bg-gradient-to-r from-[#10b981] to-[#34f5c5]" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* DESKTOP TOP-CENTER: PIZZA HEAT Progress Bar */}
          <div
            className={`hidden sm:flex flex-col items-center flex-1 min-w-0 max-w-[370px] ${
              isHeatCritical ? 'animate-heat-warn' : ''
            }`}
          >
            <div
              className={`w-full bg-[#09071a]/88 border px-3 py-2 shadow-[0_4px_18px_rgba(0,0,0,0.6)] ${
                isCryoChilled ? 'border-sky-400/85' : 'border-slate-700/80'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <PizzaHeatIcon hotRatio={heatRatio} />
                  <span
                    className={`text-[11px] font-bold tracking-[0.22em] uppercase truncate ${
                      isHeatLocked
                        ? 'text-pink-300'
                        : isCryoChilled
                          ? 'text-sky-300'
                          : isHeatCritical
                            ? 'text-rose-400'
                            : 'text-amber-200'
                    }`}
                  >
                    {isHeatLocked
                      ? 'HEAT LOCKED'
                      : isCryoChilled
                        ? 'CRYO CHILL!'
                        : isHeatCritical
                          ? 'LOW HEAT!'
                          : 'PIZZA HEAT'}
                  </span>
                </div>
                <span
                  data-testid="hud-heat"
                  className="font-mono-num text-sm font-extrabold text-white shrink-0"
                >
                  {heatPct}%
                </span>
              </div>

              <div className="relative h-3 w-full bg-[#15132c] overflow-hidden border border-slate-600/60">
                <div
                  className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-300 ease-out"
                  style={{ width: `${heatPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-100 ease-linear"
                  style={{
                    width: `${heatPct}%`,
                    backgroundColor: heatBarColor,
                    boxShadow: `0 0 12px ${heatBarColor}`,
                  }}
                />
                <div className="absolute top-0 bottom-0 left-1/4 w-[2px] bg-[#09071a]/85" />
              </div>
            </div>

            {/* Desktop Inline Courier Race Standings Strip */}
            {hud.gameMode === 'race' && (
              <div
                data-testid="hud-race-bar"
                className={`w-full mt-1.5 bg-[#09071a]/92 px-3 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.65)] border ${
                  hud.raceRivalDraftingPlayer
                    ? 'border-amber-400'
                    : hud.raceLeadMeters >= 0
                      ? 'border-emerald-400/75'
                      : 'border-fuchsia-400/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono-num font-bold tracking-[0.14em] uppercase text-slate-300 mb-0.5">
                  <span className="truncate text-emerald-300">{hud.raceTierName}</span>
                  <span className="text-amber-300 shrink-0">
                    CP {hud.racePlayerCheckpointsWon}-{hud.raceRivalCheckpointsWon}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono-num font-extrabold uppercase shrink-0 ${
                        hud.raceLeadMeters >= 0
                          ? 'bg-emerald-400 text-[#09071a]'
                          : 'bg-fuchsia-500 text-white'
                      }`}
                    >
                      {hud.raceLeadMeters >= 0 ? '1ST' : '2ND'}
                    </span>
                    <span className="text-[10px] font-bold tracking-[0.06em] text-slate-100 uppercase truncate">
                      VS {hud.rivalCallsign} · {hud.rivalArchetypeLabel}
                    </span>
                    <span
                      className={`font-mono-num text-[10px] font-extrabold shrink-0 ${
                        hud.raceLeadMeters >= 0 ? 'text-emerald-300' : 'text-pink-300'
                      }`}
                    >
                      {hud.raceLeadMeters >= 0 ? `+${hud.raceLeadMeters}m` : `${hud.raceLeadMeters}m`}
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-cyan-200 shrink-0">
                    {hud.distance}/{hud.raceTargetDistance}M
                  </span>
                </div>
                <div className="relative h-2 w-full bg-[#151230] border border-cyan-500/35">
                  <div
                    className="absolute inset-y-0 left-0 bg-cyan-400/25"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.distance / hud.raceTargetDistance) * 100))}%`,
                    }}
                  />
                  {/* Sector checkpoint tick marks (33% & 66%) */}
                  {hud.raceCheckpointDistances.map((cpDist, idx) => (
                    <div
                      key={idx}
                      className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-amber-300/90"
                      style={{
                        left: `${Math.max(4, Math.min(96, (cpDist / hud.raceTargetDistance) * 100))}%`,
                      }}
                    />
                  ))}
                  {/* Rival marker */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-3 border border-white/80"
                    style={{
                      left: `${Math.max(2, Math.min(98, (hud.raceRivalDistance / hud.raceTargetDistance) * 100))}%`,
                      backgroundColor: hud.rivalAccentCss,
                    }}
                  />
                  {/* Player marker */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-3.5 bg-[#00f5ff] border border-white shadow-[0_0_8px_#00f5ff]"
                    style={{
                      left: `${Math.max(2, Math.min(98, (hud.distance / hud.raceTargetDistance) * 100))}%`,
                    }}
                  />
                  {/* Finish gate stripe */}
                  <div className="absolute right-0 top-0 bottom-0 w-1 bg-emerald-300" />
                </div>
                {(hud.raceRivalDraftingPlayer || hud.raceRivalRearThreat || hud.rivalDraftBoost) && (
                  <div className="mt-1 flex items-center justify-between gap-2 text-[9px] font-mono-num font-extrabold uppercase">
                    {hud.raceRivalDraftingPlayer ? (
                      <span className="text-amber-300 animate-pulse">
                        RIVAL DRAFTING YOU — SWERVE!
                      </span>
                    ) : hud.raceRivalRearThreat ? (
                      <span className="text-pink-300">RIVAL CLOSING BEHIND!</span>
                    ) : (
                      <span className="text-cyan-300 animate-pulse">SLIPSTREAM DRAFT +</span>
                    )}
                    {hud.raceNextCheckpointDist !== null && (
                      <span className="text-amber-200/90 shrink-0">
                        NEXT CP {hud.raceNextCheckpointDist}M
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Desktop Inline Championship Cup Boss Showdown Strip */}
            {hud.gameMode === 'cup' && (
              <div className="w-full mt-1.5 flex flex-col gap-1">
                <div
                  data-testid="hud-boss-bar"
                  className={`w-full bg-[#09071a]/94 px-3 py-1.5 shadow-[0_4px_18px_rgba(0,0,0,0.72)] border ${
                    hud.cupAbilityState === 'telegraphing'
                      ? 'border-amber-400'
                      : hud.cupAbilityState === 'staggered'
                        ? 'border-cyan-300'
                        : hud.raceLeadMeters >= 0
                          ? 'border-emerald-400/80'
                          : 'border-amber-400/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[9px] font-mono-num font-bold tracking-[0.14em] uppercase text-slate-300 mb-0.5">
                    <span className="truncate" style={{ color: hud.rivalAccentCss }}>
                      STAGE {hud.cupStageNumber} · {hud.cupTrophyName}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {hud.cupStaggersLanded > 0 && (
                        <span className="text-cyan-300">STAGGER x{hud.cupStaggersLanded}</span>
                      )}
                      <span className="text-amber-300">
                        CP {hud.racePlayerCheckpointsWon}-{hud.raceRivalCheckpointsWon}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono-num font-extrabold uppercase shrink-0 ${
                          hud.raceLeadMeters >= 0
                            ? 'bg-emerald-400 text-[#09071a]'
                            : 'bg-amber-400 text-[#09071a]'
                        }`}
                      >
                        {hud.raceLeadMeters >= 0 ? '1ST' : '2ND'}
                      </span>
                      <span className="text-[10px] font-bold tracking-[0.06em] text-slate-100 uppercase truncate">
                        VS {hud.rivalCallsign} · {hud.cupBossTitle}
                      </span>
                      <span
                        className={`font-mono-num text-[10px] font-extrabold shrink-0 ${
                          hud.raceLeadMeters >= 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {hud.raceLeadMeters >= 0 ? `+${hud.raceLeadMeters}m` : `${hud.raceLeadMeters}m`}
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-cyan-200 shrink-0">
                      {hud.distance}/{hud.raceTargetDistance}M
                    </span>
                  </div>
                  <div className="relative h-2 w-full bg-[#151230] border border-amber-400/35">
                    <div
                      className="absolute inset-y-0 left-0 bg-cyan-400/25"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.distance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                      }}
                    />
                    {hud.raceCheckpointDistances.map((cpDist, idx) => (
                      <div
                        key={idx}
                        className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-amber-300/90"
                        style={{
                          left: `${Math.max(4, Math.min(96, (cpDist / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                        }}
                      />
                    ))}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-3 border border-white/90"
                      style={{
                        left: `${Math.max(2, Math.min(98, (hud.raceRivalDistance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                        backgroundColor: hud.rivalAccentCss,
                      }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-3.5 bg-[#00f5ff] border border-white shadow-[0_0_8px_#00f5ff]"
                      style={{
                        left: `${Math.max(2, Math.min(98, (hud.distance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                      }}
                    />
                    <div className="absolute right-0 top-0 bottom-0 w-1 bg-amber-300" />
                  </div>
                  {(hud.cupAbilityState === 'staggered' ||
                    hud.cupThermalChill > 0 ||
                    hud.raceRivalDraftingPlayer ||
                    hud.rivalDraftBoost) && (
                    <div className="mt-1 flex items-center justify-between gap-2 text-[9px] font-mono-num font-extrabold uppercase">
                      {hud.cupAbilityState === 'staggered' ? (
                        <span className="text-cyan-300">BOSS STAGGERED — PULL AWAY!</span>
                      ) : hud.cupThermalChill > 0 ? (
                        <span className="text-sky-300">
                          CRYO CHILL ({hud.cupThermalChill.toFixed(1)}S) — BOOST TO CLEAR
                        </span>
                      ) : hud.raceRivalDraftingPlayer ? (
                        <span className="text-amber-300">BOSS DRAFTING YOU — SWERVE!</span>
                      ) : (
                        <span className="text-cyan-300">SLIPSTREAM DRAFT + BOOST-PASS TO STAGGER</span>
                      )}
                      {hud.raceNextCheckpointDist !== null && (
                        <span className="text-amber-200/90 shrink-0">
                          NEXT CP {hud.raceNextCheckpointDist}M
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {hud.cupAbilityState === 'telegraphing' && (
                  <div
                    data-testid="hud-boss-telegraph"
                    className="w-full bg-[#1e0b16]/95 border border-amber-400 px-3 py-1.5 shadow-[0_4px_18px_rgba(245,158,11,0.35)]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num font-extrabold uppercase tracking-[0.12em] mb-1">
                      <span className="text-amber-300 truncate">
                        INCOMING: {hud.cupTelegraphLabel}
                      </span>
                      <span className="text-cyan-200 shrink-0">BOOST-PASS TO STAGGER</span>
                    </div>
                    <div className="h-1.5 w-full bg-[#331320] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-all duration-75 ease-linear"
                        style={{
                          width: `${Math.max(4, Math.min(100, Math.round(hud.cupTelegraphProgress * 100)))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Desktop Inline Rival Courier AI State Bar (Endless Shift) */}
            {hud.gameMode === 'endless' &&
              hud.rivalActive &&
              hud.rivalAiState !== 'overtaken' &&
              hud.rivalAiState !== 'escaped' && (
                <div
                  data-testid="hud-rival-bar"
                  className={`w-full mt-1.5 bg-[#09071a]/92 px-3 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.65)] border ${
                    hud.rivalAiState === 'overtake_ready'
                      ? 'border-amber-400 animate-pulse'
                      : 'border-fuchsia-400/65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-[10px] font-bold tracking-[0.18em] uppercase truncate"
                        style={{
                          color:
                            hud.rivalAiState === 'overtake_ready' ? '#fbbf24' : hud.rivalAccentCss,
                        }}
                      >
                        {hud.rivalAiState === 'overtake_ready'
                          ? `OVERTAKE ${hud.rivalCallsign}!`
                          : hud.rivalAiState === 'approaching'
                            ? `${hud.rivalCallsign} INBOUND`
                            : `${hud.rivalCallsign} DUEL`}
                      </span>
                      {hud.rivalAiState === 'overtake_ready' ? (
                        <span className="px-1.5 py-0.5 bg-amber-500/25 border border-amber-300 text-[9px] font-mono-num font-extrabold tracking-[0.1em] text-amber-200 uppercase">
                          {hud.rivalPassDirection === 'EITHER'
                            ? 'SWERVE PASS!'
                            : `PASS ${hud.rivalPassDirection}!`}
                        </span>
                      ) : (
                        hud.rivalDraftBoost && (
                          <span className="px-1.5 py-0.5 bg-cyan-500/25 border border-cyan-300/70 text-[9px] font-mono-num font-extrabold tracking-[0.1em] text-cyan-200 uppercase animate-pulse">
                            DRAFT BOOST +
                          </span>
                        )
                      )}
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-slate-200 shrink-0">
                      {hud.rivalAiState === 'overtake_ready'
                        ? `${hud.rivalTimeRemaining.toFixed(1)}s`
                        : `${Math.round(hud.rivalProgress)}% · ${hud.rivalTimeRemaining.toFixed(1)}s`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#1b102d] overflow-hidden border border-fuchsia-500/35">
                    <div
                      className={`h-full transition-all duration-100 ease-linear ${
                        hud.rivalAiState === 'overtake_ready'
                          ? 'bg-gradient-to-r from-[#ffaa00] via-[#ff2a85] to-[#00f5ff]'
                          : 'bg-gradient-to-r from-[#ff2a85] via-[#d946ef] to-[#00f5ff]'
                      }`}
                      style={{
                        width: `${
                          hud.rivalAiState === 'overtake_ready'
                            ? 100
                            : Math.max(0, Math.min(100, hud.rivalProgress))
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}
          </div>

          {/* TOP-RIGHT: High Score + Mute + Pause (>= 44x44px touch targets) + Desktop Contract */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="flex items-start gap-1.5 sm:gap-2">
              {!isCompactLandscape && (
                <div className="hidden md:block bg-[#09071a]/86 border border-pink-400/40 px-3 py-1.5 text-right shadow-[0_4px_18px_rgba(0,0,0,0.55)]">
                  <div className="text-[10px] font-bold tracking-[0.22em] text-pink-300/90 uppercase">
                    HIGH SCORE
                  </div>
                  <div className="font-mono-num text-base font-extrabold text-white">
                    ${Math.max(hud.highScore, hud.earnings).toFixed(2)}
                  </div>
                </div>
              )}

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.isMuted ? 'Unmute audio' : 'Mute audio'}
                aria-pressed={hud.isMuted}
                title="Mute / Unmute (M)"
                className="pointer-events-auto min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center bg-[#09071a]/88 border border-cyan-400/50 hover:border-cyan-300 hover:bg-[#141133] active:scale-95 transition-colors cursor-pointer"
              >
                <SoundIcon muted={hud.isMuted} />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                aria-label="Pause game"
                title="Pause (P / Esc)"
                className="pointer-events-auto min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center bg-[#09071a]/88 border border-pink-400/50 hover:border-pink-300 hover:bg-[#1e1033] active:scale-95 transition-colors cursor-pointer"
              >
                <PauseIcon paused={false} />
              </button>
            </div>

            {/* Desktop Compact Contract Tracker */}
            {featuredMission && (
              <div
                data-testid="hud-contract-tracker"
                className="hidden sm:block w-[205px] bg-[#09071a]/84 border border-amber-400/35 px-2.5 py-1.5 text-right shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
              >
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono-num font-bold tracking-[0.16em] uppercase">
                  <span className={featuredDone ? 'text-emerald-300' : 'text-amber-300'}>
                    {featuredDone ? 'CONTRACT READY' : 'CONTRACT'}
                  </span>
                  <span className="text-amber-200">+${featuredMission.reward}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-100 truncate mt-0.5">
                  {featuredMission.title}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1 flex-1 bg-[#171436] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        featuredDone ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${featuredPct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-cyan-200">
                    {Math.floor(featuredMission.progress)}/{featuredMission.target}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* MOBILE ROW 2 (< 640px): Slim Pizza Heat Bar + Inline Contract Progress */}
        <div className="sm:hidden flex items-stretch gap-1.5">
          <div
            className={`flex-1 min-w-0 bg-[#09071a]/88 border px-2.5 py-1.5 ${
              isCryoChilled ? 'border-sky-400/85' : 'border-slate-700/80'
            } ${isHeatCritical ? 'animate-heat-warn' : ''}`}
          >
            <div className="flex items-center justify-between gap-1 mb-1">
              <div className="flex items-center gap-1 min-w-0">
                <PizzaHeatIcon hotRatio={heatRatio} />
                <span
                  className={`text-[10px] font-bold tracking-[0.14em] uppercase truncate ${
                    isHeatLocked
                      ? 'text-pink-300'
                      : isCryoChilled
                        ? 'text-sky-300'
                        : isHeatCritical
                          ? 'text-rose-400'
                          : 'text-amber-200'
                  }`}
                >
                  {isHeatLocked
                    ? 'LOCKED'
                    : isCryoChilled
                      ? 'CRYO CHILL'
                      : isHeatCritical
                        ? 'LOW HEAT'
                        : 'HEAT'}
                </span>
              </div>
              <span
                data-testid="hud-heat-mobile"
                className="font-mono-num text-xs font-extrabold text-white shrink-0"
              >
                {heatPct}%
              </span>
            </div>
            <div className="relative h-2 w-full bg-[#15132c] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 transition-all duration-100 ease-linear"
                style={{
                  width: `${heatPct}%`,
                  backgroundColor: heatBarColor,
                }}
              />
              <div className="absolute top-0 bottom-0 left-1/4 w-[2px] bg-[#09071a]/85" />
            </div>
          </div>

          {featuredMission && (
            <div
              data-testid="hud-contract-tracker-mobile"
              className="w-[46%] max-w-[175px] bg-[#09071a]/88 border border-amber-400/35 px-2 py-1.5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num font-bold">
                <span className={featuredDone ? 'text-emerald-300' : 'text-amber-300'}>
                  {featuredDone ? 'READY' : `+$${featuredMission.reward}`}
                </span>
                <span className="text-cyan-200">
                  {Math.floor(featuredMission.progress)}/{featuredMission.target}
                </span>
              </div>
              <div className="text-[10px] font-semibold text-slate-100 truncate leading-tight">
                {featuredMission.title}
              </div>
              <div className="mt-1 h-1 w-full bg-[#171436] overflow-hidden">
                <div
                  className={`h-full ${featuredDone ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  style={{ width: `${featuredPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* MOBILE COURIER RACE STANDINGS STRIP (< 640px) */}
        {hud.gameMode === 'race' && (
          <div
            data-testid="hud-race-bar-mobile"
            className={`sm:hidden bg-[#09071a]/92 px-2.5 py-1 border ${
              hud.raceRivalDraftingPlayer
                ? 'border-amber-400'
                : hud.raceLeadMeters >= 0
                  ? 'border-emerald-400/75'
                  : 'border-fuchsia-400/75'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 mb-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`px-1 text-[9px] font-mono-num font-extrabold uppercase ${
                    hud.raceLeadMeters >= 0
                      ? 'bg-emerald-400 text-[#09071a]'
                      : 'bg-fuchsia-500 text-white'
                  }`}
                >
                  {hud.raceLeadMeters >= 0 ? '1ST' : '2ND'}
                </span>
                <span className="text-[9px] font-bold tracking-[0.1em] text-slate-100 uppercase truncate">
                  {hud.raceTierName} · {hud.rivalCallsign}
                </span>
                <span
                  className={`font-mono-num text-[9px] font-extrabold shrink-0 ${
                    hud.raceLeadMeters >= 0 ? 'text-emerald-300' : 'text-pink-300'
                  }`}
                >
                  {hud.raceLeadMeters >= 0 ? `+${hud.raceLeadMeters}m` : `${hud.raceLeadMeters}m`}
                </span>
                {hud.raceRivalDraftingPlayer ? (
                  <span className="text-[8px] font-mono-num font-extrabold text-amber-300 uppercase animate-pulse shrink-0">
                    SWERVE!
                  </span>
                ) : hud.rivalDraftBoost ? (
                  <span className="text-[8px] font-mono-num font-extrabold text-cyan-300 uppercase animate-pulse shrink-0">
                    DRAFT +
                  </span>
                ) : null}
              </div>
              <span className="font-mono-num text-[9px] font-bold text-cyan-200 shrink-0">
                CP {hud.racePlayerCheckpointsWon}-{hud.raceRivalCheckpointsWon} · {hud.distance}/{hud.raceTargetDistance}M
              </span>
            </div>
            <div className="relative h-1.5 w-full bg-[#151230] border border-cyan-500/35">
              <div
                className="absolute inset-y-0 left-0 bg-cyan-400/25"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.distance / hud.raceTargetDistance) * 100))}%`,
                }}
              />
              {hud.raceCheckpointDistances.map((cpDist, idx) => (
                <div
                  key={idx}
                  className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-amber-300/90"
                  style={{
                    left: `${Math.max(4, Math.min(96, (cpDist / hud.raceTargetDistance) * 100))}%`,
                  }}
                />
              ))}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-2.5 border border-white/80"
                style={{
                  left: `${Math.max(2, Math.min(98, (hud.raceRivalDistance / hud.raceTargetDistance) * 100))}%`,
                  backgroundColor: hud.rivalAccentCss,
                }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-3 bg-[#00f5ff] border border-white"
                style={{
                  left: `${Math.max(2, Math.min(98, (hud.distance / hud.raceTargetDistance) * 100))}%`,
                }}
              />
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-emerald-300" />
            </div>
          </div>
        )}

        {/* MOBILE CHAMPIONSHIP CUP BOSS SHOWDOWN STRIP (< 640px) */}
        {hud.gameMode === 'cup' && (
          <div className="sm:hidden flex flex-col gap-1">
            <div
              data-testid="hud-boss-bar-mobile"
              className={`bg-[#09071a]/94 px-2.5 py-1 border ${
                hud.cupAbilityState === 'telegraphing'
                  ? 'border-amber-400'
                  : hud.cupAbilityState === 'staggered'
                    ? 'border-cyan-300'
                    : hud.raceLeadMeters >= 0
                      ? 'border-emerald-400/80'
                      : 'border-amber-400/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`px-1 text-[9px] font-mono-num font-extrabold uppercase shrink-0 ${
                      hud.raceLeadMeters >= 0
                        ? 'bg-emerald-400 text-[#09071a]'
                        : 'bg-amber-400 text-[#09071a]'
                    }`}
                  >
                    {hud.raceLeadMeters >= 0 ? '1ST' : '2ND'}
                  </span>
                  <span className="text-[9px] font-bold tracking-[0.08em] text-slate-100 uppercase truncate">
                    STG {hud.cupStageNumber} · {hud.rivalCallsign}
                  </span>
                  <span
                    className={`font-mono-num text-[9px] font-extrabold shrink-0 ${
                      hud.raceLeadMeters >= 0 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {hud.raceLeadMeters >= 0 ? `+${hud.raceLeadMeters}m` : `${hud.raceLeadMeters}m`}
                  </span>
                  {hud.cupAbilityState === 'staggered' ? (
                    <span className="text-[8px] font-mono-num font-extrabold text-cyan-300 uppercase shrink-0">
                      STAGGERED!
                    </span>
                  ) : hud.cupThermalChill > 0 ? (
                    <span className="text-[8px] font-mono-num font-extrabold text-sky-300 uppercase shrink-0">
                      CHILL
                    </span>
                  ) : hud.rivalDraftBoost ? (
                    <span className="text-[8px] font-mono-num font-extrabold text-cyan-300 uppercase shrink-0">
                      DRAFT +
                    </span>
                  ) : null}
                </div>
                <span className="font-mono-num text-[9px] font-bold text-cyan-200 shrink-0">
                  {hud.distance}/{hud.raceTargetDistance}M
                </span>
              </div>
              <div className="relative h-1.5 w-full bg-[#151230] border border-amber-400/35">
                <div
                  className="absolute inset-y-0 left-0 bg-cyan-400/25"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.distance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                  }}
                />
                {hud.raceCheckpointDistances.map((cpDist, idx) => (
                  <div
                    key={idx}
                    className="absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-amber-300/90"
                    style={{
                      left: `${Math.max(4, Math.min(96, (cpDist / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                    }}
                  />
                ))}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2.5 border border-white/85"
                  style={{
                    left: `${Math.max(2, Math.min(98, (hud.raceRivalDistance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                    backgroundColor: hud.rivalAccentCss,
                  }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-3 bg-[#00f5ff] border border-white"
                  style={{
                    left: `${Math.max(2, Math.min(98, (hud.distance / Math.max(1, hud.raceTargetDistance)) * 100))}%`,
                  }}
                />
                <div className="absolute right-0 top-0 bottom-0 w-1 bg-amber-300" />
              </div>
            </div>

            {hud.cupAbilityState === 'telegraphing' && (
              <div
                data-testid="hud-boss-telegraph-mobile"
                className="bg-[#1e0b16]/95 border border-amber-400 px-2.5 py-1"
              >
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono-num font-extrabold uppercase mb-0.5">
                  <span className="text-amber-300 truncate">INCOMING: {hud.cupTelegraphLabel}</span>
                  <span className="text-cyan-200 shrink-0">BOOST TO STAGGER</span>
                </div>
                <div className="h-1 w-full bg-[#331320] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-all duration-75 ease-linear"
                    style={{
                      width: `${Math.max(4, Math.min(100, Math.round(hud.cupTelegraphProgress * 100)))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* MOBILE RIVAL COURIER AI STRIP (< 640px, Endless Shift) */}
        {hud.gameMode === 'endless' &&
          hud.rivalActive &&
          hud.rivalAiState !== 'overtaken' &&
          hud.rivalAiState !== 'escaped' && (
            <div
              data-testid="hud-rival-bar-mobile"
              className={`sm:hidden bg-[#09071a]/92 px-2.5 py-1 border ${
                hud.rivalAiState === 'overtake_ready'
                  ? 'border-amber-400 animate-pulse'
                  : 'border-fuchsia-400/65'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="text-[9px] font-bold tracking-[0.15em] uppercase truncate"
                    style={{
                      color:
                        hud.rivalAiState === 'overtake_ready' ? '#fbbf24' : hud.rivalAccentCss,
                    }}
                  >
                    {hud.rivalAiState === 'overtake_ready'
                      ? `OVERTAKE ${hud.rivalCallsign}!`
                      : `${hud.rivalCallsign}`}
                  </span>
                  {hud.rivalAiState === 'overtake_ready' ? (
                    <span className="px-1 bg-amber-500/25 border border-amber-300 text-[8px] font-mono-num font-extrabold text-amber-200 uppercase">
                      {hud.rivalPassDirection === 'EITHER'
                        ? 'SWERVE!'
                        : `PASS ${hud.rivalPassDirection}`}
                    </span>
                  ) : (
                    hud.rivalDraftBoost && (
                      <span className="px-1 bg-cyan-500/25 border border-cyan-300/70 text-[8px] font-mono-num font-extrabold text-cyan-200 uppercase animate-pulse">
                        BOOST +
                      </span>
                    )
                  )}
                </div>
                <span className="font-mono-num text-[10px] font-bold text-slate-200 shrink-0">
                  {hud.rivalAiState === 'overtake_ready'
                    ? `${hud.rivalTimeRemaining.toFixed(1)}s`
                    : `${Math.round(hud.rivalProgress)}% · ${hud.rivalTimeRemaining.toFixed(1)}s`}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#1b102d] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ease-linear ${
                    hud.rivalAiState === 'overtake_ready'
                      ? 'bg-gradient-to-r from-[#ffaa00] via-[#ff2a85] to-[#00f5ff]'
                      : 'bg-gradient-to-r from-[#ff2a85] via-[#d946ef] to-[#00f5ff]'
                  }`}
                  style={{
                    width: `${
                      hud.rivalAiState === 'overtake_ready'
                        ? 100
                        : Math.max(0, Math.min(100, hud.rivalProgress))
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

        {/* MOBILE ACTIVE POWER-UPS ROW (< 640px) */}
        {(hud.magnetRemaining > 0 ||
          hud.skyOverdriveRemaining > 0 ||
          hud.doubleTipsRemaining > 0 ||
          hud.hasNanoShield) && (
          <div className="sm:hidden flex flex-wrap gap-1.5">
            {hud.magnetRemaining > 0 && (
              <div className="bg-[#09071a]/88 border border-cyan-400/55 px-2 py-1 flex items-center gap-1.5">
                <MagnetIcon />
                <span className="font-mono-num text-[10px] font-bold text-cyan-200">
                  {hud.magnetRemaining.toFixed(1)}s
                </span>
              </div>
            )}
            {hud.skyOverdriveRemaining > 0 && (
              <div className="bg-[#09071a]/88 border border-pink-400/55 px-2 py-1 flex items-center gap-1.5">
                <SkyOverdriveIcon />
                <span className="font-mono-num text-[10px] font-bold text-amber-300">
                  {hud.skyOverdriveRemaining.toFixed(1)}s
                </span>
              </div>
            )}
            {hud.doubleTipsRemaining > 0 && (
              <div className="bg-[#09071a]/88 border border-amber-400/55 px-2 py-1 flex items-center gap-1.5">
                <DoubleTipsIcon />
                <span className="font-mono-num text-[10px] font-bold text-yellow-300">
                  {hud.doubleTipsRemaining.toFixed(1)}s
                </span>
              </div>
            )}
            {hud.hasNanoShield && (
              <div className="bg-[#09071a]/88 border border-emerald-400/55 px-2 py-1 flex items-center gap-1.5">
                <NanoShieldIcon />
                <span className="font-mono-num text-[10px] font-bold text-emerald-300">SHIELD</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Crisp Arcade Action Popups (positioned above center playfield so sightlines stay clear) */}
      <div className="fixed top-[23%] sm:top-[22%] left-1/2 pointer-events-none flex flex-col items-center gap-1">
        {popups.map((p) => {
          const colorClass =
            p.accent === 'cyan'
              ? 'text-cyan-300'
              : p.accent === 'magenta'
                ? 'text-pink-400'
                : p.accent === 'amber'
                  ? 'text-amber-300'
                  : p.accent === 'gold'
                    ? 'text-yellow-300'
                    : p.accent === 'emerald'
                      ? 'text-emerald-300'
                      : 'text-rose-400';
          return (
            <div key={p.id} className="animate-popup-rise text-center whitespace-nowrap">
              <div
                className={`font-display italic font-bold text-xl sm:text-3xl tracking-[0.14em] uppercase hud-text-shadow ${colorClass}`}
              >
                {p.label}
              </div>
              {p.sublabel && (
                <div className="font-mono-num text-[11px] sm:text-sm font-bold text-white tracking-[0.14em] sm:tracking-[0.18em] hud-text-shadow">
                  {p.sublabel}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Radio Dispatch Callout Strip (positioned clear of thumb controls on portrait & landscape mobile) */}
      {dispatch && (() => {
        const dispatchBorderClass =
          dispatch.accent === 'emerald'
            ? 'border-emerald-400/65'
            : dispatch.accent === 'gold'
              ? 'border-amber-300/65'
              : dispatch.channel && dispatch.accent === 'cyan'
                ? 'border-cyan-400/65'
                : 'border-pink-400/45';
        const dispatchChannelClass =
          dispatch.accent === 'emerald'
            ? 'text-emerald-300'
            : dispatch.accent === 'gold'
              ? 'text-amber-300'
              : dispatch.channel && dispatch.accent === 'cyan'
                ? 'text-cyan-300'
                : 'text-pink-400';
        return (
          <div
            key={dispatch.id}
            data-testid="hud-radio-dispatch"
            className={
              isCompactLandscape
                ? `fixed bottom-3 left-1/2 -translate-x-1/2 max-w-[min(360px,46vw)] bg-[#09071a]/88 border ${dispatchBorderClass} px-2.5 py-1 shadow-[0_4px_16px_rgba(0,0,0,0.65)]`
                : showTouchControls
                  ? `fixed bottom-24 left-3 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 max-w-[min(420px,92vw)] bg-[#09071a]/88 border ${dispatchBorderClass} px-3 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.65)]`
                  : `fixed bottom-5 left-5 max-w-[min(440px,92vw)] bg-[#09071a]/88 border ${dispatchBorderClass} px-3.5 py-2 shadow-[0_4px_16px_rgba(0,0,0,0.65)]`
            }
          >
            <div
              className={`text-[9px] sm:text-[10px] font-mono-num font-bold tracking-[0.2em] ${dispatchChannelClass} uppercase`}
            >
              {dispatch.channel ?? 'RADIO DISPATCH · CH-09'}
            </div>
            <div className="text-[11px] sm:text-xs font-semibold text-slate-100 tracking-wide leading-snug">
              {dispatch.text}
            </div>
          </div>
        );
      })()}

      {/* ================================================================
          MOBILE THUMB-ZONE CONTROLS (portrait phones, landscape phones, touch tablets)
          Low-profile corner pads leaving center highway & Vespa 100% clear.
          Full-screen swipe gestures remain active simultaneously!
         ================================================================ */}
      {hud.phase === 'playing' && showTouchControls && (
        <div
          data-testid="mobile-touch-controls"
          className={`fixed inset-x-0 bottom-0 z-20 pointer-events-none safe-bottom safe-x flex items-end justify-between ${
            isCompactLandscape ? 'pb-2 px-4' : 'pb-3'
          }`}
        >
          {/* Left Thumb: Lane Left / Lane Right */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="touch-btn-left"
              aria-label="Steer left"
              onPointerDown={firePadPress('left')}
              className="pointer-events-auto touch-none w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center bg-[#09071a]/76 border border-cyan-400/55 active:bg-[#00f0ff]/35 active:border-cyan-200 active:scale-95 text-cyan-200 transition-transform cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" aria-hidden="true">
                <path
                  d="M15 5L8 12L15 19"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="square"
                />
              </svg>
            </button>

            <button
              type="button"
              data-testid="touch-btn-right"
              aria-label="Steer right"
              onPointerDown={firePadPress('right')}
              className="pointer-events-auto touch-none w-14 h-14 min-w-[56px] min-h-[56px] flex items-center justify-center bg-[#09071a]/76 border border-cyan-400/55 active:bg-[#00f0ff]/35 active:border-cyan-200 active:scale-95 text-cyan-200 transition-transform cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" aria-hidden="true">
                <path
                  d="M9 5L16 12L9 19"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="square"
                />
              </svg>
            </button>
          </div>

          {/* Right Thumb: Duck / Jump */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="touch-btn-duck"
              aria-label="Duck or fast fall"
              onPointerDown={firePadPress('duck')}
              onPointerUp={releasePadHold('duck')}
              onPointerCancel={releasePadHold('duck')}
              onPointerLeave={releasePadHold('duck')}
              className="pointer-events-auto touch-none w-14 h-14 min-w-[56px] min-h-[56px] flex flex-col items-center justify-center bg-[#09071a]/76 border border-amber-400/55 active:bg-[#ffae00]/35 active:border-amber-200 active:scale-95 text-amber-200 transition-transform cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                <path
                  d="M6 9L12 15L18 9"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="square"
                />
              </svg>
              <span className="text-[9px] font-mono-num font-bold tracking-[0.12em] uppercase leading-none">
                DUCK
              </span>
            </button>

            <button
              type="button"
              data-testid="touch-btn-jump"
              aria-label="Jump"
              onPointerDown={firePadPress('jump')}
              onPointerUp={releasePadHold('jump')}
              onPointerCancel={releasePadHold('jump')}
              onPointerLeave={releasePadHold('jump')}
              className="pointer-events-auto touch-none w-14 h-14 min-w-[56px] min-h-[56px] flex flex-col items-center justify-center bg-[#180a28]/82 border border-pink-400/70 active:bg-[#ff2a85]/45 active:border-pink-200 active:scale-95 text-pink-200 transition-transform cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" aria-hidden="true">
                <path
                  d="M6 15L12 9L18 15"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="square"
                />
              </svg>
              <span className="text-[9px] font-mono-num font-bold tracking-[0.12em] uppercase leading-none">
                JUMP
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
