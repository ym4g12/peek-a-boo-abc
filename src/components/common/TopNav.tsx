import React from 'react';
import { Home, Lock } from 'lucide-react';
import { getModulePrimaryTitle, MODULES_MAP } from '../../data/modules';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { ModuleId, PlayMode } from '../../types';
import { LongPressRing } from './LongPressRing';

interface TopNavProps {
  activeModule: ModuleId | null;
  abcSubMode: PlayMode;
  showHomeButton: boolean;
  onGoHome: () => void;
  onSelectAbcSubMode: (mode: PlayMode) => void;
  onOpenParentStudio: () => void;
}

const ABC_SUB_TABS: Array<{
  id: PlayMode;
  emoji: string;
  labelZh: string;
  labelEn: string;
  bg: string;
  ring: string;
}> = [
  {
    id: 'peekaboo',
    emoji: '🎁',
    labelZh: '躲猫猫',
    labelEn: 'Peek-a-Boo',
    bg: '#FFE8D6',
    ring: '#F09362',
  },
  {
    id: 'monster',
    emoji: '👾',
    labelZh: '喂怪兽',
    labelEn: 'Monster',
    bg: '#E2F5F0',
    ring: '#4EB59C',
  },
  {
    id: 'sing',
    emoji: '🎵',
    labelZh: '字母歌',
    labelEn: 'ABC Song',
    bg: '#FFF2CC',
    ring: '#E8B23B',
  },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeModule,
  abcSubMode,
  showHomeButton,
  onGoHome,
  onSelectAbcSubMode,
  onOpenParentStudio,
}) => {
  const { settings } = useAppStore();
  const activeDef = activeModule ? MODULES_MAP[activeModule] : null;

  return (
    <header className="safe-top safe-x z-20 flex w-full shrink-0 items-center justify-between gap-2 pb-2">
      {/* Left slot: Home button when inside a module (hidden if single-module direct entry) */}
      <div className="flex w-12 sm:w-14 shrink-0 items-center justify-start">
        {activeModule && showHomeButton ? (
          <button
            type="button"
            onClick={() => {
              audioManager.unlock(true);
              audioManager.playPop(0);
              onGoHome();
            }}
            aria-label="返回首页"
            className="toy-button flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-[#EFE3CE] bg-white/90 text-ink shadow-card hover:bg-cream"
          >
            <Home className="h-5 w-5 sm:h-6 sm:w-6 text-[#D97A4A]" strokeWidth={2.5} />
          </button>
        ) : (
          <div className="h-11 w-11" />
        )}
      </div>

      {/* Center slot: Home title / ABC 3-mode pills / Active module badge */}
      {activeModule === null ? (
        <div className="flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/85 px-4 py-1.5 sm:px-5 sm:py-2 shadow-card">
          <span className="text-xl sm:text-2xl leading-none" aria-hidden="true">
            🌈
          </span>
          <span className="font-display text-base sm:text-lg font-bold text-ink">
            {settings.languageMode === 'en'
              ? `${settings.babyName}'s Wonder Park`
              : `${settings.babyName} 的启蒙乐园`}
          </span>
        </div>
      ) : activeModule === 'abc' ? (
        <nav
          aria-label="ABC Play Modes"
          className="flex items-center gap-2 sm:gap-3.5 rounded-full bg-white/85 p-1.5 shadow-card backdrop-blur-sm border-2 border-[#EFE3CE]"
        >
          {ABC_SUB_TABS.map((tab) => {
            const isActive = abcSubMode === tab.id;
            const label = settings.languageMode === 'en' ? tab.labelEn : tab.labelZh;
            return (
              <button
                key={tab.id}
                type="button"
                aria-label={label}
                onClick={() => {
                  audioManager.unlock(true);
                  audioManager.playPop(isActive ? 2 : 0);
                  onSelectAbcSubMode(tab.id);
                }}
                style={{
                  backgroundColor: isActive ? tab.bg : 'transparent',
                  boxShadow: isActive ? `0 0 0 3px ${tab.ring}` : 'none',
                }}
                className={`toy-button flex items-center gap-1.5 rounded-full px-3.5 py-2 sm:px-5 sm:py-2.5 text-lg sm:text-xl font-display font-bold transition-all ${
                  isActive ? 'text-ink scale-[1.03]' : 'text-ink-soft/80 hover:bg-cream'
                }`}
              >
                <span className="text-2xl sm:text-3xl leading-none" aria-hidden="true">
                  {tab.emoji}
                </span>
                <span className="hidden sm:inline text-sm sm:text-base">{label}</span>
              </button>
            );
          })}
        </nav>
      ) : activeDef ? (
        <div
          style={{
            backgroundColor: activeDef.bgTint,
            borderColor: activeDef.borderTint,
          }}
          className="flex items-center gap-2 rounded-full border-2 px-4 py-1.5 sm:px-5 sm:py-2 shadow-card"
        >
          <span className="text-xl sm:text-2xl leading-none" aria-hidden="true">
            {activeDef.emoji}
          </span>
          <span
            style={{ color: activeDef.accentColor }}
            className="font-display text-base sm:text-lg font-bold"
          >
            {getModulePrimaryTitle(activeDef, settings.languageMode)}
          </span>
        </div>
      ) : null}

      {/* Right slot: Low-contrast parent lock button (long-press 3s) */}
      <div className="flex w-12 sm:w-14 shrink-0 items-center justify-end">
        <LongPressRing
          onUnlock={onOpenParentStudio}
          durationMs={3000}
          size={46}
          strokeColor="#D98A4E"
          title="家长中心（长按 3 秒打开）"
          className="bg-cream-deep/65 text-ink-soft/55 hover:text-ink-soft/80"
        >
          <Lock className="h-4 w-4" strokeWidth={2.4} />
        </LongPressRing>
      </div>
    </header>
  );
};
