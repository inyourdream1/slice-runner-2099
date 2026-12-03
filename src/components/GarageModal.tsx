import React, { useEffect, useState } from 'react';
import {
  ActiveMission,
  BIKE_SKINS,
  computePerkModifiers,
  getSkinById,
  PERK_DEFINITIONS,
  PerkId,
  PerkLevels,
  SkinId,
} from '../game/progression';

interface GarageModalProps {
  tipBank: number;
  equippedSkin: SkinId;
  unlockedSkins: SkinId[];
  perkLevels: PerkLevels;
  missions: ActiveMission[];
  onPreviewSkin: (skinId: SkinId) => void;
  onRestoreSkin: () => void;
  onSelectOrBuySkin: (skinId: SkinId) => boolean;
  onUpgradePerk: (perkId: PerkId) => boolean;
  onClose: () => void;
}

export function GarageModal({
  tipBank,
  equippedSkin,
  unlockedSkins,
  perkLevels,
  missions,
  onPreviewSkin,
  onRestoreSkin,
  onSelectOrBuySkin,
  onUpgradePerk,
  onClose,
}: GarageModalProps) {
  const [activeTab, setActiveTab] = useState<'skins' | 'perks' | 'contracts'>('skins');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      onRestoreSkin();
    };
  }, [onClose, onRestoreSkin]);

  const activeSkinDef = getSkinById(equippedSkin);
  const modifiers = computePerkModifiers(perkLevels);

  // On desktop lg: two-column split always displays Contracts on the right, so keep left tab on skins/perks
  const desktopLeftTab = activeTab === 'perks' ? 'perks' : 'skins';

  const contractsContent = (
    <div className="flex flex-col gap-3.5 sm:gap-4">
      <div className="bg-[#0e0b29] border border-slate-700/80 p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/70 pb-2">
          <span className="font-display font-bold text-xs sm:text-sm tracking-[0.2em] text-amber-300 uppercase">
            ACTIVE CONTRACTS
          </span>
          <span className="font-mono-num text-[10px] sm:text-[11px] font-bold text-slate-300 whitespace-nowrap">
            PAYS ON COMPLETION
          </span>
        </div>

        {missions.map((m) => {
          const pct = Math.max(0, Math.min(100, (m.progress / m.target) * 100));
          return (
            <div
              key={m.id}
              data-testid={`mission-card-${m.kind}`}
              className="bg-[#151238] border border-slate-700/70 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-white leading-snug">
                    {m.title}
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-400 uppercase mt-0.5">
                    {m.isSingleRun ? 'SINGLE SHIFT TARGET' : 'CUMULATIVE CONTRACT'} · TIER {m.tier}
                  </div>
                </div>
                <span className="font-mono-num text-sm font-extrabold text-amber-300 shrink-0">
                  +${m.reward}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-mono-num text-cyan-200">
                <span>
                  {Math.floor(m.progress)} / {m.target}
                </span>
                <span>{Math.round(pct)}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full bg-[#09071a] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#00f0ff] to-[#ffd000]"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Bike Spec Summary */}
      <div className="bg-[#0e0b29] border border-slate-700/80 p-3.5 sm:p-4">
        <div className="text-[10px] font-mono-num font-bold tracking-[0.22em] text-cyan-300 uppercase">
          EQUIPPED LOADOUT
        </div>
        <div className="mt-1 font-display font-bold text-base text-white uppercase">
          {activeSkinDef.name}
          {activeSkinDef.bossUnlock && (
            <span className="ml-2 text-xs font-mono-num text-amber-300">
              · BOSS CROWN ACTIVE
            </span>
          )}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] font-mono-num text-slate-300">
          <div className="bg-[#151238] px-2.5 py-1.5 border border-slate-700/60">
            HEAT DRAIN: {Math.round(modifiers.heatDrainMultiplier * 100)}%
          </div>
          <div className="bg-[#151238] px-2.5 py-1.5 border border-slate-700/60">
            BOOST: +{modifiers.boostDurationBonus.toFixed(2)}s
          </div>
          <div className="bg-[#151238] px-2.5 py-1.5 border border-slate-700/60">
            POWER-UPS: {Math.round(modifiers.powerUpDurationMultiplier * 100)}%
          </div>
          <div className="bg-[#151238] px-2.5 py-1.5 border border-slate-700/60">
            TIP PAYOUT: {Math.round(modifiers.tipPayoutMultiplier * 100)}%
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="garage-title"
      data-testid="garage-modal"
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#050312]/82 p-0 sm:p-6"
    >
      <div className="sm:cyber-cut-lg w-full max-w-5xl bg-[#0b0922] border-t-2 sm:border-2 border-cyan-400/70 shadow-[0_0_50px_rgba(0,240,255,0.22)] flex flex-col max-h-[92dvh] sm:max-h-[90dvh]">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 px-4 sm:px-7 py-3 sm:py-4 border-b border-cyan-400/25 bg-[#0f0c2e] shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] sm:text-[10px] font-mono-num font-bold tracking-[0.22em] text-cyan-300 uppercase truncate">
              SECTOR 09 · TUNING BAY
            </div>
            <h2
              id="garage-title"
              className="font-display italic font-bold text-xl sm:text-3xl tracking-[0.1em] sm:tracking-[0.14em] text-white uppercase truncate"
            >
              GARAGE
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="bg-[#09071a] border border-amber-400/50 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-right">
              <div className="text-[8px] sm:text-[9px] font-bold tracking-[0.18em] text-amber-300/90 uppercase">
                TIP BANK
              </div>
              <div
                data-testid="garage-tip-bank"
                className="font-mono-num text-sm sm:text-xl font-extrabold text-amber-300 leading-tight"
              >
                ${tipBank.toFixed(2)}
              </div>
            </div>

            <button
              type="button"
              data-testid="close-garage-btn"
              onClick={onClose}
              className="min-h-[44px] px-3.5 sm:px-4 bg-[#17133a] hover:bg-[#231d54] active:scale-95 border border-slate-500/70 text-slate-100 font-display font-bold text-xs tracking-[0.18em] uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              DONE
            </button>
          </div>
        </div>

        {/* Mobile 3-Tab Switcher (< lg) */}
        <div className="lg:hidden px-4 pt-3 pb-2 bg-[#0b0922] border-b border-slate-800/80 shrink-0">
          <div className="grid grid-cols-3 gap-1.5 bg-[#070618] p-1 border border-slate-700/80">
            <button
              type="button"
              data-testid="garage-mobile-tab-skins"
              onClick={() => setActiveTab('skins')}
              className={`min-h-[44px] font-display font-bold text-xs tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'skins'
                  ? 'bg-[#00f0ff] text-[#09071a]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              SKINS ({unlockedSkins.length}/{BIKE_SKINS.length})
            </button>
            <button
              type="button"
              data-testid="garage-mobile-tab-perks"
              onClick={() => setActiveTab('perks')}
              className={`min-h-[44px] font-display font-bold text-xs tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'perks'
                  ? 'bg-[#ff2a85] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              PERKS
            </button>
            <button
              type="button"
              data-testid="garage-mobile-tab-contracts"
              onClick={() => setActiveTab('contracts')}
              className={`min-h-[44px] font-display font-bold text-xs tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === 'contracts'
                  ? 'bg-[#ffd000] text-[#09071a]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              CONTRACTS
            </button>
          </div>
        </div>

        {/* Scrollable Body (touch-action: pan-y enabled via .mobile-scroll) */}
        <div className="mobile-scroll grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 sm:gap-5 p-4 sm:p-7 overflow-y-auto safe-bottom">
          {/* Left Panel: Bike Skins / Perk Upgrades (hidden on mobile when Contracts tab selected) */}
          <div
            className={`${
              activeTab === 'contracts' ? 'hidden lg:flex' : 'flex'
            } flex-col gap-3.5 sm:gap-4`}
          >
            {/* Desktop 2-Tab Switcher (>= lg) */}
            <div className="hidden lg:grid grid-cols-2 gap-2 bg-[#070618] p-1 border border-slate-700/80">
              <button
                type="button"
                data-testid="garage-tab-skins"
                onClick={() => setActiveTab('skins')}
                className={`min-h-[44px] font-display font-bold text-sm tracking-[0.2em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                  desktopLeftTab === 'skins'
                    ? 'bg-[#00f0ff] text-[#09071a]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                BIKE SKINS ({unlockedSkins.length}/{BIKE_SKINS.length})
              </button>
              <button
                type="button"
                data-testid="garage-tab-perks"
                onClick={() => setActiveTab('perks')}
                className={`min-h-[44px] font-display font-bold text-sm tracking-[0.2em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                  desktopLeftTab === 'perks'
                    ? 'bg-[#ff2a85] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                PERK UPGRADES
              </button>
            </div>

            {desktopLeftTab === 'skins' ? (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                onMouseLeave={onRestoreSkin}
              >
                {BIKE_SKINS.map((skin) => {
                  const isUnlocked = unlockedSkins.includes(skin.id);
                  const isEquipped = equippedSkin === skin.id;
                  const isBossTrophy = Boolean(skin.bossUnlock);
                  const canAfford = !isBossTrophy && tipBank >= skin.cost;

                  return (
                    <div
                      key={skin.id}
                      data-testid={`skin-card-${skin.id}`}
                      onMouseEnter={() => onPreviewSkin(skin.id)}
                      onClick={() => onPreviewSkin(skin.id)}
                      className={`bg-[#110e30] border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                        isEquipped
                          ? 'border-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                          : isBossTrophy
                            ? 'border-amber-400/50 hover:border-amber-300'
                            : 'border-slate-700/80 hover:border-cyan-400/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            {skin.bossUnlock && (
                              <div className="font-mono-num text-[9px] font-bold tracking-[0.14em] text-amber-300 uppercase">
                                STAGE {skin.bossUnlock.stageNumber} TROPHY · CROWN &amp; ARMOR
                              </div>
                            )}
                            <div className="font-display font-bold text-base tracking-[0.08em] text-white uppercase truncate">
                              {skin.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                            <span
                              className="w-4 h-4 border border-white/30"
                              style={{ backgroundColor: skin.swatchPrimary }}
                            />
                            <span
                              className="w-4 h-4 border border-white/30"
                              style={{ backgroundColor: skin.swatchSecondary }}
                            />
                            <span
                              className="w-4 h-4 border border-white/30"
                              style={{ backgroundColor: skin.swatchGlow }}
                            />
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300/90 leading-snug">
                          {skin.tagline}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 min-w-0">
                        <span
                          className={`font-mono-num font-bold truncate ${
                            isBossTrophy && !isUnlocked
                              ? 'text-[10px] tracking-tight text-amber-300'
                              : 'text-[11px] text-slate-300'
                          }`}
                        >
                          {isUnlocked
                            ? isEquipped
                              ? 'ACTIVE FINISH'
                              : isBossTrophy
                                ? 'TROPHY OWNED'
                                : 'OWNED'
                            : skin.bossUnlock
                              ? `BEAT ${skin.bossUnlock.bossCallsign}`
                              : `$${skin.cost}`}
                        </span>
                        <button
                          type="button"
                          data-testid={`skin-action-${skin.id}`}
                          disabled={isEquipped || (!isUnlocked && !canAfford)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectOrBuySkin(skin.id);
                          }}
                          className={`min-h-[44px] px-3.5 font-display font-bold text-xs tracking-[0.15em] uppercase whitespace-nowrap shrink-0 transition-colors ${
                            isEquipped
                              ? 'bg-cyan-400/20 border border-cyan-300 text-cyan-200 cursor-default'
                              : isUnlocked
                                ? 'bg-[#00f0ff] hover:bg-[#52f6ff] text-[#09071a] cursor-pointer'
                                : canAfford
                                  ? 'bg-[#ff2a85] hover:bg-[#ff4996] text-white cursor-pointer'
                                  : isBossTrophy
                                    ? 'bg-[#1a1535] border border-amber-500/40 text-amber-300/75 cursor-not-allowed'
                                    : 'bg-[#1a1738] border border-slate-700 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isEquipped
                            ? 'EQUIPPED'
                            : isUnlocked
                              ? 'EQUIP'
                              : isBossTrophy
                                ? 'BOSS LOCKED'
                                : `UNLOCK $${skin.cost}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {PERK_DEFINITIONS.map((perk) => {
                  const tier = perkLevels[perk.id] ?? 0;
                  const isMaxed = tier >= 3;
                  const nextCost = isMaxed ? null : perk.costs[tier];
                  const canAfford = nextCost !== null && tipBank >= nextCost;
                  const activeBonus = tier > 0 ? perk.tierLabels[tier - 1] : 'Standard Spec';
                  const nextBonus = !isMaxed ? perk.tierLabels[tier] : 'Maxed Out';

                  return (
                    <div
                      key={perk.id}
                      data-testid={`perk-card-${perk.id}`}
                      className="bg-[#110e30] border border-slate-700/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-display font-bold text-base tracking-[0.08em] text-white uppercase">
                            {perk.name}
                          </div>
                          <div className="font-mono-num text-xs font-bold text-pink-300 shrink-0">
                            TIER {tier} / 3
                          </div>
                        </div>

                        <p className="mt-1 text-xs text-slate-300/90 leading-snug">
                          {perk.description}
                        </p>

                        <div className="mt-2.5 flex items-center gap-1.5">
                          {[0, 1, 2].map((idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 flex-1 ${
                                idx < tier ? 'bg-[#00f0ff]' : 'bg-[#211d48]'
                              }`}
                            />
                          ))}
                          <span className="ml-2 font-mono-num text-[11px] font-bold text-cyan-200 whitespace-nowrap">
                            {activeBonus}
                            {!isMaxed && ` -> ${nextBonus}`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`perk-upgrade-${perk.id}`}
                        disabled={isMaxed || !canAfford}
                        onClick={() => onUpgradePerk(perk.id)}
                        className={`min-h-[44px] px-4 font-display font-bold text-xs tracking-[0.18em] uppercase whitespace-nowrap shrink-0 transition-colors ${
                          isMaxed
                            ? 'bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 cursor-default'
                            : canAfford
                              ? 'bg-[#ff2a85] hover:bg-[#ff4996] text-white cursor-pointer'
                              : 'bg-[#1a1738] border border-slate-700 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMaxed ? 'MAXED' : `UPGRADE $${nextCost}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: Active Delivery Contracts (always shown on lg:, or when Contracts tab selected on mobile) */}
          <div className={activeTab === 'contracts' ? 'block' : 'hidden lg:block'}>
            {contractsContent}
          </div>
        </div>
      </div>
    </div>
  );
}
