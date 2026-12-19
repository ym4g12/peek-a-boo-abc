import React from 'react';
import { motion } from 'framer-motion';
import {
  getModulePrimaryTitle,
  getModuleSecondaryTitle,
  MODULES_MAP,
} from '../../data/modules';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { ModuleId } from '../../types';

interface HomeHubProps {
  onEnterModule: (moduleId: ModuleId) => void;
}

export const HomeHub: React.FC<HomeHubProps> = ({ onEnterModule }) => {
  const { settings } = useAppStore();
  const activeModules = settings.enabledModules
    .map((id) => MODULES_MAP[id])
    .filter(Boolean);

  const count = activeModules.length;

  const greetingText =
    settings.languageMode === 'en'
      ? `Hi ${settings.babyName}! Let's play!`
      : settings.languageMode === 'zh'
        ? `你好呀，${settings.babyName}！今天玩什么？`
        : `Hi ${settings.babyName} · 今天玩什么？`;

  const gridClass =
    count === 1
      ? 'grid-cols-1 max-w-md'
      : count === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl'
        : 'grid-cols-1 sm:grid-cols-3 max-w-5xl';

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-center gap-4 sm:gap-6 py-2 sm:py-6 overflow-hidden">
      {/* Warm gentle greeting pill */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-full border-2 border-[#EFE3CE] bg-white/85 px-5 py-1.5 shadow-sm"
      >
        <p className="font-display text-base sm:text-xl font-bold text-ink">
          ✨ {greetingText} ✨
        </p>
      </motion.div>

      {/* 1~3 Giant Picture-Book Module Cards */}
      <div
        className={`grid w-full flex-1 sm:flex-none items-stretch justify-center gap-3.5 sm:gap-6 px-1 ${gridClass}`}
      >
        {activeModules.map((mod, idx) => {
          const primary = getModulePrimaryTitle(mod, settings.languageMode);
          const secondary = getModuleSecondaryTitle(mod, settings.languageMode);

          return (
            <motion.button
              key={mod.id}
              type="button"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 290,
                damping: 20,
                delay: idx * 0.06,
              }}
              onClick={() => {
                audioManager.unlock(true);
                audioManager.playPop(idx);
                onEnterModule(mod.id);
              }}
              style={{
                backgroundColor: '#FFFFFF',
                borderColor: mod.borderTint,
              }}
              className={`toy-button group relative flex overflow-hidden rounded-[36px] border-4 shadow-card-lg text-left sm:text-center focus:outline-none ${
                count === 3
                  ? 'flex-row sm:flex-col items-center justify-start sm:justify-center gap-4 sm:gap-4 px-5 py-4 sm:px-5 sm:py-8 min-h-[124px] sm:min-h-[300px]'
                  : count === 2
                    ? 'flex-row sm:flex-col items-center justify-start sm:justify-center gap-5 sm:gap-5 px-6 py-5 sm:px-7 sm:py-10 min-h-[156px] sm:min-h-[320px]'
                    : 'flex-col items-center justify-center gap-5 px-8 py-10 min-h-[280px] text-center'
              }`}
            >
              {/* Soft tinted background accent bubble */}
              <div
                aria-hidden="true"
                style={{ backgroundColor: mod.bgTint }}
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-75 transition-transform duration-300 group-hover:scale-110"
              />

              {/* Big tactile picture-book emblem */}
              <div
                style={{ backgroundColor: mod.bgTint }}
                className={`relative z-10 flex shrink-0 items-center justify-center rounded-[28px] shadow-inner ${
                  count === 3
                    ? 'h-20 w-20 sm:h-28 sm:w-28 text-5xl sm:text-6xl'
                    : 'h-24 w-24 sm:h-32 sm:w-32 text-6xl sm:text-7xl'
                }`}
              >
                <span className="leading-none select-none" aria-hidden="true">
                  {mod.emoji}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 -right-1.5 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white text-lg sm:text-xl shadow-sm"
                >
                  {mod.badgeEmoji}
                </span>
              </div>

              {/* Labels */}
              <div className="relative z-10 flex flex-1 sm:flex-none flex-col justify-center">
                <span
                  style={{ color: mod.accentColor }}
                  className="font-display text-2xl sm:text-[26px] font-bold leading-snug"
                >
                  {primary}
                </span>
                <span className="mt-1 font-body text-sm sm:text-base font-semibold text-ink-soft">
                  {secondary}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
