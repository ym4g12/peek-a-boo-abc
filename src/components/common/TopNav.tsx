import React from 'react';
import { Lock } from 'lucide-react';
import { audioManager } from '../../services/audioManager';
import type { PlayMode } from '../../types';
import { LongPressRing } from './LongPressRing';

interface TopNavProps {
  activeMode: PlayMode;
  onSelectMode: (mode: PlayMode) => void;
  onOpenParentStudio: () => void;
}

const MODE_TABS: Array<{ id: PlayMode; emoji: string; label: string; bg: string; ring: string }> = [
  {
    id: 'peekaboo',
    emoji: '🎁',
    label: '躲猫猫',
    bg: '#FFE8D6',
    ring: '#F09362',
  },
  {
    id: 'monster',
    emoji: '👾',
    label: '喂怪兽',
    bg: '#E2F5F0',
    ring: '#4EB59C',
  },
  {
    id: 'sing',
    emoji: '🎵',
    label: '点唱机',
    bg: '#FFF2CC',
    ring: '#E8B23B',
  },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeMode,
  onSelectMode,
  onOpenParentStudio,
}) => {
  return (
    <header className="safe-top safe-x z-20 flex w-full shrink-0 items-center justify-between gap-2 pb-2">
      {/* Spacer on left for balanced centering on wide screens */}
      <div className="hidden w-11 sm:block" />

      {/* 3 big chunky picture-book mode buttons */}
      <nav
        aria-label="Play Modes"
        className="flex items-center gap-2.5 sm:gap-4 rounded-full bg-white/80 p-1.5 shadow-card backdrop-blur-sm border-2 border-[#EFE3CE]"
      >
        {MODE_TABS.map((tab) => {
          const isActive = activeMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioManager.unlock();
                audioManager.playPop(isActive ? 2 : 0);
                onSelectMode(tab.id);
              }}
              style={{
                backgroundColor: isActive ? tab.bg : 'transparent',
                boxShadow: isActive ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-4 py-2 sm:px-5 sm:py-2.5 text-lg sm:text-xl font-display font-bold transition-all ${
                isActive ? 'text-ink scale-[1.03]' : 'text-ink-soft/80 hover:bg-cream'
              }`}
            >
              <span className="text-2xl sm:text-3xl leading-none" aria-hidden="true">
                {tab.emoji}
              </span>
              <span className="hidden sm:inline text-sm sm:text-base">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Low-contrast parent lock button: must press & hold 3s */}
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
    </header>
  );
};
