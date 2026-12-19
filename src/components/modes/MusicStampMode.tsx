import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';

interface MusicStampModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

type SubActivity = 'music' | 'stamp';

// Strictly C-major pentatonic scale: C4 - D4 - E4 - G4 - A4 - C5 (never dissonant!)
const XYLOPHONE_BARS = [
  { note: 'C', label: 'Do', color: '#FF7B7B', dark: '#D95656', heightPct: 100 },
  { note: 'D', label: 'Re', color: '#FFA95E', dark: '#DA7E2F', heightPct: 92 },
  { note: 'E', label: 'Mi', color: '#FFD45E', dark: '#D4A426', heightPct: 84 },
  { note: 'G', label: 'Sol', color: '#6ECF9A', dark: '#45A872', heightPct: 76 },
  { note: 'A', label: 'La', color: '#6BB4EE', dark: '#428BC7', heightPct: 68 },
  { note: 'C5', label: 'Do', color: '#B48CE8', dark: '#8A5FC4', heightPct: 60 },
];

type StampThemeId = 'star' | 'flower' | 'dino' | 'car' | 'heart';

const STAMP_THEMES: Array<{
  id: StampThemeId;
  emoji: string;
  zh: string;
  en: string;
  palette: string[];
}> = [
  {
    id: 'star',
    emoji: '⭐',
    zh: '星星',
    en: 'Star',
    palette: ['#FFD166', '#FFA95E', '#FFE699', '#FF8C94', '#76CDB8'],
  },
  {
    id: 'flower',
    emoji: '🌸',
    zh: '花朵',
    en: 'Flower',
    palette: ['#FF9EB5', '#FFD166', '#C496E6', '#8CE0C5', '#FFAD85'],
  },
  {
    id: 'dino',
    emoji: '🦕',
    zh: '小恐龙',
    en: 'Dino',
    palette: ['#76C893', '#5CA4DC', '#FFD166', '#FF9E64', '#B48CE8'],
  },
  {
    id: 'car',
    emoji: '🚗',
    zh: '小汽车',
    en: 'Car',
    palette: ['#FF7B7B', '#5CA4DC', '#FFD45E', '#6ECF9A', '#FFA95E'],
  },
  {
    id: 'heart',
    emoji: '💖',
    zh: '爱心',
    en: 'Heart',
    palette: ['#FF7B9C', '#FF9E64', '#C496E6', '#FFD166', '#6EC6CA'],
  },
];

interface FloatingNote {
  id: number;
  x: number;
  y: number;
  color: string;
  symbol: string;
}

interface PlacedStamp {
  id: number;
  x: number;
  y: number;
  emoji: string;
  bgColor: string;
  rotate: number;
  scale: number;
}

export const MusicStampMode: React.FC<MusicStampModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings } = useAppStore();
  const [activity, setActivity] = useState<SubActivity>('music');

  // Music state
  const [activeKey, setActiveKey] = useState<number | null>(null);
  const [activeDrum, setActiveDrum] = useState<'kick' | 'bongo' | null>(null);
  const [notes, setNotes] = useState<FloatingNote[]>([]);

  // Stamp canvas state
  const [stampTheme, setStampTheme] = useState<StampThemeId>('star');
  const [stamps, setStamps] = useState<PlacedStamp[]>([]);
  const [sweeping, setSweeping] = useState(false);

  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const lastStampPointRef = useRef<{ x: number; y: number } | null>(null);
  const idCounterRef = useRef(1);
  const tapMilestoneRef = useRef(0);

  const countGentleMilestone = (threshold: number) => {
    tapMilestoneRef.current += 1;
    if (tapMilestoneRef.current >= threshold) {
      tapMilestoneRef.current = 0;
      onRoundCompleted();
    }
  };

  const spawnNote = (color: string, xPct: number, yPct: number) => {
    const id = idCounterRef.current++;
    const symbols = ['♪', '♫', '✨', '★'];
    const symbol = symbols[id % symbols.length];
    setNotes((prev) => [...prev.slice(-12), { id, x: xPct, y: yPct, color, symbol }]);
    window.setTimeout(() => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    }, 850);
  };

  const handleBarPress = (idx: number) => {
    if (isSuspended) return;
    audioManager.unlock(true);
    audioManager.playPentatonicKey(idx);
    setActiveKey(idx);
    spawnNote(XYLOPHONE_BARS[idx].color, 10 + idx * 16, 45);
    countGentleMilestone(18);
    window.setTimeout(() => {
      setActiveKey((cur) => (cur === idx ? null : cur));
    }, 180);
  };

  const handleDrumPress = (kind: 'kick' | 'bongo') => {
    if (isSuspended) return;
    audioManager.unlock(true);
    audioManager.playDrum(kind);
    setActiveDrum(kind);
    spawnNote(kind === 'kick' ? '#FF8C7A' : '#5CA4DC', kind === 'kick' ? 32 : 68, 72);
    countGentleMilestone(18);
    window.setTimeout(() => {
      setActiveDrum((cur) => (cur === kind ? null : cur));
    }, 190);
  };

  const placeStampAt = (clientX: number, clientY: number, isDrag: boolean) => {
    if (isSuspended || sweeping) return;
    const rect = canvasBoxRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 8 || y < 8 || x > rect.width - 8 || y > rect.height - 8) return;

    if (isDrag && lastStampPointRef.current) {
      const dist = Math.hypot(
        x - lastStampPointRef.current.x,
        y - lastStampPointRef.current.y,
      );
      if (dist < 54) return;
    }
    lastStampPointRef.current = { x, y };

    const themeDef = STAMP_THEMES.find((t) => t.id === stampTheme) ?? STAMP_THEMES[0];
    const id = idCounterRef.current++;
    const bgColor = themeDef.palette[id % themeDef.palette.length];
    const rotate = Math.round(Math.random() * 34 - 17);
    const scale = 0.88 + Math.random() * 0.34;

    audioManager.unlock(true);
    audioManager.playPentatonicKey(id % 6);
    countGentleMilestone(15);

    setStamps((prev) => [
      ...prev.slice(-45),
      { id, x, y, emoji: themeDef.emoji, bgColor, rotate, scale },
    ]);
  };

  const handleRainbowSweep = () => {
    if (isSuspended || stamps.length === 0) return;
    audioManager.unlock(true);
    audioManager.playSparkle();
    setSweeping(true);
    window.setTimeout(() => {
      setStamps([]);
      setSweeping(false);
    }, 420);
  };

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between gap-2.5 py-1 sm:py-3 overflow-hidden">
      {/* Top 2 Big Icon Switcher */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-4 rounded-full border-2 border-[#EFE3CE] bg-white/90 p-1.5 shadow-card">
        {(
          [
            { id: 'music', emoji: '🎹', zh: '五音木琴 & 小鼓', en: 'Xylophone', bg: '#F1EBFA', ring: '#8B6BC2' },
            { id: 'stamp', emoji: '🎨', zh: '魔法印章画板', en: 'Magic Stamps', bg: '#FFF2CC', ring: '#E8B23B' },
          ] as const
        ).map((tab) => {
          const active = activity === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioManager.unlock(true);
                audioManager.playPop(1);
                setActivity(tab.id);
              }}
              style={{
                backgroundColor: active ? tab.bg : 'transparent',
                boxShadow: active ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-4 py-1.5 sm:px-6 font-display text-sm sm:text-base font-bold transition-all ${
                active ? 'text-ink' : 'text-ink-soft/80'
              }`}
            >
              <span className="text-xl sm:text-2xl leading-none" aria-hidden="true">
                {tab.emoji}
              </span>
              <span>{settings.languageMode === 'en' ? tab.en : tab.zh}</span>
            </button>
          );
        })}
      </div>

      {/* ===================== ACTIVITY 1: RAINBOW PENTATONIC XYLOPHONE & DRUMS ===================== */}
      {activity === 'music' && (
        <div className="relative flex flex-1 w-full max-w-2xl flex-col items-center justify-between gap-3 py-1">
          {/* Floating note particles */}
          <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
            {notes.map((n) => (
              <motion.span
                key={n.id}
                initial={{ opacity: 1, y: 0, scale: 0.7 }}
                animate={{ opacity: 0, y: -75, scale: 1.4 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                style={{ left: `${n.x}%`, top: `${n.y}%`, color: n.color }}
                className="absolute font-display text-4xl font-bold drop-shadow-sm"
              >
                {n.symbol}
              </motion.span>
            ))}
          </div>

          {/* 6 Giant Rainbow Pentatonic Xylophone Bars (C-D-E-G-A-C5) */}
          <div className="relative flex flex-1 w-full items-center justify-center rounded-[36px] border-4 border-[#EFE3CE] bg-white/85 px-3 py-4 sm:px-6 sm:py-5 shadow-card-lg">
            {/* Wooden rails behind bars */}
            <div className="pointer-events-none absolute inset-x-6 top-[28%] h-3 rounded-full bg-[#DFC39B]" />
            <div className="pointer-events-none absolute inset-x-6 bottom-[28%] h-3 rounded-full bg-[#DFC39B]" />

            <div className="relative z-10 grid h-full w-full grid-cols-6 items-center gap-2 sm:gap-3.5">
              {XYLOPHONE_BARS.map((bar, idx) => {
                const pressed = activeKey === idx;
                return (
                  <motion.button
                    key={bar.note}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleBarPress(idx);
                    }}
                    animate={pressed ? { scale: 0.92, y: 4 } : { scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                    style={{
                      height: `${bar.heightPct}%`,
                      backgroundColor: bar.color,
                      boxShadow: pressed
                        ? `0 2px 0 ${bar.dark}`
                        : `0 8px 0 ${bar.dark}, 0 10px 18px rgba(74, 59, 50, 0.14)`,
                    }}
                    className="flex flex-col items-center justify-between rounded-[24px] py-3 sm:py-4 text-white select-none focus:outline-none"
                  >
                    <span className="h-3.5 w-3.5 rounded-full bg-white/75 shadow-inner" />
                    <span className="font-display text-lg sm:text-2xl font-bold drop-shadow-sm">
                      {bar.label}
                    </span>
                    <span className="h-3.5 w-3.5 rounded-full bg-white/75 shadow-inner" />
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Two Chunky Bouncy Cartoon Drums */}
          <div className="grid w-full max-w-md grid-cols-2 gap-4 sm:gap-6 pb-1">
            <motion.button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleDrumPress('kick');
              }}
              animate={activeDrum === 'kick' ? { scale: [1, 0.9, 1.07, 1] } : { scale: 1 }}
              transition={{ duration: 0.22 }}
              className="flex h-28 sm:h-32 flex-col items-center justify-center rounded-[36px] border-[5px] border-[#E0685A] bg-[#FFF4E6] shadow-card-lg select-none"
            >
              <span className="text-4xl sm:text-5xl leading-none">🥁</span>
              <span className="mt-1 font-display text-sm sm:text-base font-bold text-[#C85346]">
                {settings.languageMode === 'en' ? 'Boom Drum' : '咚咚大鼓'}
              </span>
            </motion.button>

            <motion.button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleDrumPress('bongo');
              }}
              animate={activeDrum === 'bongo' ? { scale: [1, 0.9, 1.07, 1] } : { scale: 1 }}
              transition={{ duration: 0.22 }}
              className="flex h-28 sm:h-32 flex-col items-center justify-center rounded-[36px] border-[5px] border-[#4A90E2] bg-[#EDF6FF] shadow-card-lg select-none"
            >
              <span className="text-4xl sm:text-5xl leading-none">🪘</span>
              <span className="mt-1 font-display text-sm sm:text-base font-bold text-[#346EB3]">
                {settings.languageMode === 'en' ? 'Tap Bongo' : '哒哒小鼓'}
              </span>
            </motion.button>
          </div>
        </div>
      )}

      {/* ===================== ACTIVITY 2: MAGIC STAMP CANVAS ===================== */}
      {activity === 'stamp' && (
        <div className="flex flex-1 w-full max-w-2xl flex-col items-center justify-between gap-2.5 overflow-hidden">
          {/* Warm Storybook Paper Canvas */}
          <div
            ref={canvasBoxRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              lastStampPointRef.current = null;
              placeStampAt(e.clientX, e.clientY, false);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pressure > 0) {
                placeStampAt(e.clientX, e.clientY, true);
              }
            }}
            onPointerUp={() => {
              lastStampPointRef.current = null;
            }}
            style={{ touchAction: 'none' }}
            className="relative flex-1 w-full overflow-hidden rounded-[36px] border-4 border-[#EFE3CE] bg-[#FFFDF7] shadow-card-lg select-none cursor-pointer"
          >
            {stamps.length === 0 && !sweeping && (
              <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center text-center opacity-60 px-6">
                <span className="text-5xl">✨</span>
                <p className="mt-2 font-display text-lg sm:text-xl font-bold text-ink-soft">
                  {settings.languageMode === 'en'
                    ? 'Tap or slide anywhere to stamp!'
                    : '点一点或划一划，印出魔法图案！'}
                </p>
              </div>
            )}

            {/* Placed Stamps */}
            <AnimatePresence>
              {stamps.map((s) => (
                <motion.div
                  key={s.id}
                  initial={{ scale: 0.2, opacity: 0, rotate: s.rotate - 20 }}
                  animate={
                    sweeping
                      ? { x: 260, opacity: 0, scale: 0.4, rotate: 90 }
                      : { scale: s.scale, opacity: 1, rotate: s.rotate }
                  }
                  exit={{ opacity: 0, scale: 0.2 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 16 }}
                  style={{
                    left: s.x,
                    top: s.y,
                    backgroundColor: `${s.bgColor}33`,
                    borderColor: s.bgColor,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-[3px] text-4xl sm:text-5xl shadow-sm"
                >
                  <span className="leading-none">{s.emoji}</span>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Corner Rainbow Broom to Clear Canvas */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleRainbowSweep}
              aria-label="彩虹扫把清空画板"
              className="toy-button absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-full border-4 border-white bg-gradient-to-r from-[#FF9E64] via-[#FFD166] to-[#76CDB8] px-4 py-2 font-display text-sm sm:text-base font-bold text-ink shadow-toy-btn"
            >
              <span className="text-xl">🧹</span>
              <span>{settings.languageMode === 'en' ? 'Clear' : '彩虹扫把'}</span>
            </button>
          </div>

          {/* Bottom 5 Big Stamp Theme Buttons */}
          <div className="grid w-full grid-cols-5 gap-2 sm:gap-3 px-0.5">
            {STAMP_THEMES.map((theme) => {
              const active = stampTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    audioManager.unlock(true);
                    audioManager.playPop(2);
                    setStampTheme(theme.id);
                  }}
                  style={{
                    borderColor: active ? theme.palette[0] : '#EFE3CE',
                    backgroundColor: active ? `${theme.palette[0]}26` : '#FFFFFF',
                  }}
                  className={`toy-button flex flex-col items-center justify-center gap-0.5 rounded-2xl border-[3px] py-2 shadow-card transition-transform ${
                    active ? 'scale-105' : ''
                  }`}
                >
                  <span className="text-3xl sm:text-4xl leading-none">{theme.emoji}</span>
                  <span className="font-display text-xs sm:text-sm font-bold text-ink">
                    {settings.languageMode === 'en' ? theme.en : theme.zh}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
