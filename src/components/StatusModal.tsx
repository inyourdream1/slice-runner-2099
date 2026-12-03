import React from 'react';
import { BossId, getNextBossStage } from '../game/championship';
import { ActiveMission, getSkinById, RunSettlement, SkinId } from '../game/progression';
import { RunSummary } from '../game/simulation';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050312]/74 p-4 safe-top safe-bottom"
    >
      <div className="cyber-cut-lg mobile-scroll w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[#0c0a24] border-2 border-cyan-400/70 p-6 sm:p-7 text-center shadow-[0_0_40px_rgba(0,240,255,0.22)]">
        <div className="text-xs font-mono-num font-bold tracking-[0.26em] text-cyan-300 uppercase">
          SHIFT ON HOLD
        </div>
        <h2
          id="pause-title"
          className="mt-1 font-display italic font-bold text-3xl tracking-[0.14em] text-white uppercase"
        >
          PAUSED
        </h2>

        <div className="mt-5 sm:mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="cyber-cut min-h-[48px] bg-[#00f0ff] hover:bg-[#4ff7ff] active:scale-[0.98] text-[#09071a] font-display font-bold text-base tracking-[0.2em] uppercase py-3 transition-colors cursor-pointer whitespace-nowrap"
          >
            RESUME SHIFT
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="min-h-[44px] bg-[#18143c] hover:bg-[#231d54] active:scale-[0.98] border border-pink-400/50 text-pink-200 font-display font-bold text-sm tracking-[0.2em] uppercase py-2.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            RESTART SHIFT
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="min-h-[44px] bg-transparent hover:bg-white/5 active:scale-[0.98] border border-slate-600/70 text-slate-300 font-display font-semibold text-xs tracking-[0.2em] uppercase py-2.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: RunSummary;
  tipBank: number;
  equippedSkin: SkinId;
  missions: ActiveMission[];
  settlement: RunSettlement | null;
  bestRaceTime?: number;
  onRetry: () => void;
  onStartBossStage: (bossId: BossId) => void;
  onEquipSkin: (skinId: SkinId) => boolean;
  onOpenGarage: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  summary,
  tipBank,
  equippedSkin,
  missions,
  settlement,
  bestRaceTime,
  onRetry,
  onStartBossStage,
  onEquipSkin,
  onOpenGarage,
  onTitle,
}: GameOverModalProps) {
  const isCup = summary.gameMode === 'cup';
  const isRace = summary.gameMode === 'race';
  const isCupWin = isCup && summary.raceResult === 'win';
  const isRaceWin = isRace && summary.raceResult === 'win';
  const isAnyWin = isCupWin || isRaceWin;
  const isRivalFinished = summary.failureReason === 'rival_finished';
  const isCold = summary.failureReason === 'cold';
  const circuitLabel = summary.raceTierName ?? 'STREET HEAT';
  const targetDist = summary.raceTargetDistance ?? 1500;
  const nextBossStage = isCup && summary.cupBossId ? getNextBossStage(summary.cupBossId) : null;
  const cupRewardSkin =
    isCupWin && summary.cupRewardSkinId ? getSkinById(summary.cupRewardSkinId) : null;
  const isRewardSkinEquipped = cupRewardSkin ? equippedSkin === cupRewardSkin.id : false;

  const eyebrow = isCupWin
    ? `STAGE ${summary.cupStageNumber ?? 1} CLEARED · ${summary.cupTrophyName ?? 'TROPHY WON'}`
    : isCup
      ? `STAGE ${summary.cupStageNumber ?? 1} · VS ${summary.rivalCallsign ?? 'BOSS'}`
      : isRaceWin
        ? `${circuitLabel} · 1ST PLACE`
        : isRace
          ? `${circuitLabel} · 2ND PLACE`
          : summary.isNewHighScore
            ? 'NEW SHIFT RECORD!'
            : 'SHIFT TERMINATED';

  const headline = isCupWin
    ? summary.cupStageNumber === 3
      ? 'SKYWAY CHAMPION!'
      : `${summary.cupTrophyName ?? 'BOSS DEFEATED'}!`
    : isRaceWin
      ? 'FIRST TO DELIVER!'
      : isRivalFinished
        ? isCup
          ? `${summary.rivalCallsign ?? 'BOSS'} HELD THE CROWN`
          : 'RIVAL DELIVERED FIRST'
        : isCold
          ? 'PIZZA COLD'
          : 'DELIVERY FAILED';

  const subReason = isCupWin
    ? `DEFEATED ${summary.rivalCallsign ?? 'BOSS'} OVER ${targetDist}M IN ${(summary.raceFinishTime ?? 0).toFixed(1)}S`
    : isRaceWin
      ? `BEAT ${summary.rivalCallsign ?? 'RIVAL'} TO ${targetDist}M IN ${(summary.raceFinishTime ?? 0).toFixed(1)}S`
      : isRivalFinished
        ? `${summary.rivalCallsign ?? 'RIVAL'} REACHED ${targetDist}M FIRST (${Math.abs(summary.raceGapMeters ?? 0)}M AHEAD)`
        : isCold
          ? 'THERMAL BOX HIT 0% — CUSTOMER CANCELLED ORDER'
          : 'HOVER-VESPA IMPACT — PIE LOST ON EXPRESSWAY 9';

  const borderClass = isCupWin
    ? 'border-amber-300/90'
    : isRaceWin
      ? 'border-emerald-400/85'
      : isCold
        ? 'border-sky-400/80'
        : 'border-rose-500/85';

  const accentTextClass = isCupWin
    ? 'text-amber-300'
    : isRaceWin
      ? 'text-emerald-300'
      : isCold
        ? 'text-sky-300'
        : 'text-rose-400';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050312]/78 p-3 sm:p-4 safe-top safe-bottom"
    >
      <div
        className={`cyber-cut-lg mobile-scroll w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#0c0a24] border-2 p-5 sm:p-7 text-center shadow-[0_0_45px_rgba(255,42,133,0.28)] ${borderClass}`}
      >
        <div className={`text-xs font-mono-num font-bold tracking-[0.24em] uppercase ${accentTextClass}`}>
          {eyebrow}
        </div>

        <h2
          id="gameover-title"
          className={`mt-1 font-display italic font-bold text-3xl sm:text-4xl tracking-[0.12em] uppercase ${accentTextClass}`}
        >
          {headline}
        </h2>

        <p className="mt-1 text-[11px] sm:text-xs font-mono-num tracking-[0.1em] text-slate-300 uppercase">
          {subReason}
        </p>

        {/* Exclusive Boss Bike Skin Unlock Banner on Championship Victory */}
        {isCupWin && cupRewardSkin && (
          <div
            data-testid="cup-skin-reward-banner"
            className="mt-3.5 bg-[#19123a] border border-amber-300/75 px-3.5 py-2.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex flex-col gap-0.5 shrink-0" aria-hidden="true">
                <span
                  className="w-5 h-2.5 border border-white/40"
                  style={{ backgroundColor: cupRewardSkin.swatchPrimary }}
                />
                <span
                  className="w-5 h-2.5 border border-white/40"
                  style={{ backgroundColor: cupRewardSkin.swatchSecondary }}
                />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono-num font-bold tracking-[0.16em] text-amber-300 uppercase">
                  {settlement?.cupWin?.unlockedSkinId
                    ? isRewardSkinEquipped
                      ? 'NEW BOSS SKIN UNLOCKED & EQUIPPED'
                      : 'NEW BOSS SKIN UNLOCKED'
                    : isRewardSkinEquipped
                      ? 'BOSS TROPHY ACTIVE ON BIKE'
                      : 'TROPHY SKIN EARNED'}
                </div>
                <div className="font-display font-bold text-sm sm:text-base text-white uppercase truncate">
                  {cupRewardSkin.name}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="cup-equip-reward-skin-btn"
              disabled={isRewardSkinEquipped}
              onClick={(e) => {
                e.currentTarget.blur();
                onEquipSkin(cupRewardSkin.id);
              }}
              className={`min-h-[40px] px-3.5 font-display font-bold text-xs tracking-[0.15em] uppercase whitespace-nowrap shrink-0 transition-colors ${
                isRewardSkinEquipped
                  ? 'bg-cyan-400/20 border border-cyan-300 text-cyan-200 cursor-default'
                  : 'bg-[#00f0ff] hover:bg-[#52f6ff] text-[#09071a] cursor-pointer'
              }`}
            >
              {isRewardSkinEquipped ? 'EQUIPPED' : 'EQUIP SKIN'}
            </button>
          </div>
        )}

        {/* Primary Earnings + Settlement Breakdown */}
        <div className="mt-3.5 sm:mt-4 bg-[#141033] border border-cyan-400/40 py-3 px-3.5 sm:py-3.5 sm:px-4">
          <div className="flex items-center justify-between gap-2 text-left">
            <div>
              <div className="text-[10px] font-bold tracking-[0.22em] text-cyan-300 uppercase">
                SHIFT EARNINGS
              </div>
              <div
                data-testid="gameover-earnings"
                className="font-mono-num text-2xl sm:text-3xl font-extrabold text-white mt-0.5"
              >
                ${summary.earnings.toFixed(2)}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-bold tracking-[0.18em] text-amber-300 uppercase">
                TIP BANK
              </div>
              <div
                data-testid="gameover-tip-bank"
                className="font-mono-num text-xl sm:text-2xl font-extrabold text-amber-300 mt-0.5"
              >
                ${tipBank.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-700/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-slate-300">
            <span>BEST SHIFT: ${summary.highScore.toFixed(2)}</span>
            {settlement && settlement.missionBonus > 0 ? (
              <span className="text-emerald-300 font-bold">
                CONTRACTS: +${settlement.missionBonus.toFixed(2)}
              </span>
            ) : (
              <span className="text-cyan-200/80">
                BANKED +${(settlement?.totalAdded ?? summary.earnings).toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {/* Stat Tiles */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <div className="bg-[#120e2e] border border-slate-700/70 py-2 px-1.5 sm:px-2">
            <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.14em] sm:tracking-[0.18em] text-slate-400 uppercase">
              DISTANCE
            </div>
            <div className="font-mono-num text-sm sm:text-base font-extrabold text-white mt-0.5">
              {summary.distance}m
            </div>
          </div>

          <div className="bg-[#120e2e] border border-slate-700/70 py-2 px-1.5 sm:px-2">
            <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.14em] sm:tracking-[0.18em] text-slate-400 uppercase">
              {isCup ? 'STAGGERS' : 'MAX TIP'}
            </div>
            <div className="font-mono-num text-sm sm:text-base font-extrabold text-amber-300 mt-0.5">
              {isCup ? summary.cupStaggersLanded ?? 0 : `${summary.maxMultiplier}X`}
            </div>
          </div>

          <div className="bg-[#120e2e] border border-slate-700/70 py-2 px-1.5 sm:px-2">
            <div className="text-[9px] sm:text-[10px] font-bold tracking-[0.14em] sm:tracking-[0.18em] text-slate-400 uppercase">
              CLOSE CALLS
            </div>
            <div className="font-mono-num text-sm sm:text-base font-extrabold text-pink-400 mt-0.5">
              {summary.nearMisses}
            </div>
          </div>
        </div>

        {(isRace || isCup) && (
          <div
            className={`mt-2 bg-[#120e2e] border px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono-num ${
              isCup ? 'border-amber-400/40' : 'border-emerald-400/35'
            }`}
          >
            <span className={isCup ? 'text-amber-200 truncate' : 'text-emerald-200 truncate'}>
              {summary.rivalCallsign ?? 'RIVAL'} · {isCup ? summary.cupBossTitle ?? 'BOSS' : summary.rivalArchetypeLabel ?? 'COURIER'}
            </span>
            <span className="text-amber-300">
              SECTORS{' '}
              <strong className="text-white">
                {summary.racePlayerCheckpointsWon ?? 0}-{summary.raceRivalCheckpointsWon ?? 0}
              </strong>
            </span>
            {bestRaceTime !== undefined && (
              <span className="text-cyan-200">
                BEST <strong className="text-white">{bestRaceTime.toFixed(1)}S</strong>
              </span>
            )}
          </div>
        )}

        {((summary.rivalsOvertaken ?? 0) > 0 || (summary.districtsCrossed ?? 0) > 0) && (
          <div className="mt-2 bg-[#120e2e] border border-fuchsia-400/35 px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono-num">
            <span className="text-cyan-200">
              DISTRICTS CROSSED:{' '}
              <strong className="text-white">{summary.districtsCrossed ?? 0}</strong>
            </span>
            <span className="text-fuchsia-300">
              RIVALS BEAT:{' '}
              <strong className="text-white">{summary.rivalsOvertaken ?? 0}</strong>
            </span>
          </div>
        )}

        {/* Completed & Next Contracts */}
        <div className="mt-2.5 sm:mt-3 bg-[#100d29] border border-slate-700/70 p-3 text-left">
          {settlement && settlement.completedMissions.length > 0 && (
            <div className="mb-2 pb-2 border-b border-emerald-400/30">
              <div className="text-[10px] font-mono-num font-bold tracking-[0.18em] text-emerald-300 uppercase">
                CONTRACTS COMPLETED THIS SHIFT
              </div>
              {settlement.completedMissions.map((cm) => (
                <div
                  key={cm.id}
                  className="flex items-center justify-between text-xs font-semibold text-emerald-200 mt-0.5"
                >
                  <span>{cm.title}</span>
                  <span className="font-mono-num font-bold">+${cm.reward}</span>
                </div>
              ))}
            </div>
          )}

          <div className="text-[10px] font-mono-num font-bold tracking-[0.18em] text-cyan-300 uppercase mb-1.5">
            ACTIVE CONTRACTS
          </div>
          <div className="flex flex-col gap-1.5">
            {missions.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 text-xs text-slate-200"
              >
                <span className="truncate">{m.title}</span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                  {Math.floor(m.progress)}/{m.target} · +${m.reward}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 sm:mt-5 flex flex-col gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {isCupWin && nextBossStage ? (
              <button
                type="button"
                data-start="true"
                data-testid="cup-next-stage-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartBossStage(nextBossStage.id);
                }}
                className="cyber-cut min-h-[48px] bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-[0.98] text-[#09071a] font-display font-bold text-sm sm:text-base tracking-[0.16em] uppercase py-3 shadow-[0_0_24px_rgba(251,191,36,0.5)] transition-colors cursor-pointer whitespace-nowrap"
              >
                NEXT: {nextBossStage.callsign}
              </button>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRetry();
                }}
                className={`cyber-cut min-h-[48px] active:scale-[0.98] font-display font-bold text-base tracking-[0.18em] uppercase py-3 transition-colors cursor-pointer whitespace-nowrap ${
                  isAnyWin
                    ? 'bg-[#34f5c5] hover:bg-[#5ef9d3] text-[#09071a] shadow-[0_0_24px_rgba(52,245,197,0.45)]'
                    : 'bg-[#ff2a85] hover:bg-[#ff4294] text-white shadow-[0_0_24px_rgba(255,42,133,0.45)]'
                }`}
              >
                <span className="sm:hidden">{isCup ? 'REMATCH BOSS' : isRace ? 'RACE AGAIN' : 'RETRY SHIFT'}</span>
                <span className="hidden sm:inline">{isCup ? 'REMATCH (SPACE)' : isRace ? 'REMATCH (SPACE)' : 'RETRY (SPACE)'}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="gameover-garage-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenGarage();
              }}
              className="cyber-cut min-h-[48px] bg-[#16123b] hover:bg-[#221c56] active:scale-[0.98] border border-cyan-400/65 text-cyan-200 font-display font-bold text-sm tracking-[0.18em] uppercase py-3 transition-colors cursor-pointer whitespace-nowrap"
            >
              GARAGE &amp; PERKS
            </button>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="min-h-[44px] bg-transparent hover:bg-white/5 active:scale-[0.98] border border-slate-600/70 text-slate-300 font-display font-semibold text-xs tracking-[0.2em] uppercase py-2.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
