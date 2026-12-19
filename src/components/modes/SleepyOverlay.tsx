import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sun } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import { LongPressRing } from '../common/LongPressRing';

interface SleepyOverlayProps {
  onParentWakeUp: () => void;
}

const STARS = [
  { top: '10%', left: '14%', size: 12, delay: 0 },
  { top: '16%', left: '78%', size: 16, delay: 0.6 },
  { top: '28%', left: '26%', size: 10, delay: 1.1 },
  { top: '24%', left: '88%', size: 11, delay: 0.3 },
  { top: '42%', left: '10%', size: 14, delay: 0.9 },
  { top: '48%', left: '84%', size: 13, delay: 1.5 },
  { top: '66%', left: '18%', size: 9, delay: 0.4 },
  { top: '72%', left: '82%', size: 12, delay: 1.2 },
];

export const SleepyOverlay: React.FC<SleepyOverlayProps> = ({ onParentWakeUp }) => {
  const { settings } = useAppStore();
  const [whisperVisible, setWhisperVisible] = useState(false);
  const [snoreCount, setSnoreCount] = useState(0);
  const lastHintTimeRef = useRef(0);

  useEffect(() => {
    audioManager.stopSpeech();
    void audioManager.speakSystem('sleepy_time', settings.languageMode);
    audioManager.startLullaby();

    return () => {
      audioManager.stopLullaby();
    };
  }, [settings.languageMode]);

  const handleSleepyTap = () => {
    audioManager.unlock(true);
    audioManager.playSoftSnore();
    setSnoreCount((c) => c + 1);
    setWhisperVisible(true);

    const now = Date.now();
    if (now - lastHintTimeRef.current > 4500) {
      lastHintTimeRef.current = now;
      void audioManager.speakSystem('snore_hint', settings.languageMode);
    }

    window.setTimeout(() => setWhisperVisible(false), 2400);
  };

  const titleText =
    settings.languageMode === 'zh'
      ? '拜拜啦，明天见！👋'
      : 'Bye-bye! Sleepy Time 👋';

  const subtitleText =
    settings.languageMode === 'en'
      ? `Good night, ${settings.babyName}. See you tomorrow!`
      : settings.languageMode === 'zh'
        ? `晚安，${settings.babyName}，明天再一起玩哦！`
        : `Good night, ${settings.babyName} · 晚安，明天见！`;

  const whisperText =
    settings.languageMode === 'en'
      ? 'Shhh... friends are sleeping 💤'
      : '嘘... 小伙伴睡着啦 💤';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.1, ease: 'easeInOut' }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#1D2947] via-[#1B2643] to-[#131B32] text-[#FFF6DC]"
    >
      {/* Twinkling storybook stars */}
      {STARS.map((star, i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.9, 1.2, 0.9] }}
          transition={{
            repeat: Infinity,
            duration: 3 + (i % 3),
            delay: star.delay,
          }}
          style={{ top: star.top, left: star.left, fontSize: star.size }}
          className="pointer-events-none absolute text-[#FFE699]"
        >
          ✦
        </motion.span>
      ))}

      {/* Top row: smiling crescent moon & corner 3s parent unlock */}
      <div className="safe-top safe-x flex w-full items-start justify-between">
        <motion.div
          animate={{ rotate: [-4, 4, -4] }}
          transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
          className="text-5xl sm:text-6xl pl-2 pt-1 select-none"
          aria-hidden="true"
        >
          🌙
        </motion.div>

        <LongPressRing
          onUnlock={() => {
            audioManager.stopLullaby();
            audioManager.stopSpeech();
            onParentWakeUp();
          }}
          durationMs={3000}
          size={46}
          strokeColor="#FFE08A"
          title="家长长按 3 秒唤醒并重置计时"
          className="bg-white/10 text-[#FFF6DC]/55 hover:text-[#FFF6DC]"
        >
          <Sun className="h-4 w-4" />
        </LongPressRing>
      </div>

      {/* Center sleepy tucked-in character */}
      <button
        type="button"
        onClick={handleSleepyTap}
        aria-label="Friends are sleeping"
        className="relative flex flex-col items-center justify-center px-6 focus:outline-none"
      >
        {/* Floating Zzz bubbles */}
        <motion.div
          key={`zzz-${snoreCount}`}
          initial={{ opacity: 0.4, y: 12, x: 40 }}
          animate={{ opacity: [0.3, 1, 0], y: -36, x: 64 }}
          transition={{ repeat: Infinity, duration: 3.2, ease: 'easeOut' }}
          className="pointer-events-none font-display text-2xl sm:text-3xl font-bold text-[#B8D4FF]"
        >
          Z z z...
        </motion.div>

        {/* Cozy sleepy character + blanket SVG */}
        <motion.div
          animate={{ scaleY: [1, 1.03, 1], y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
          className="relative"
        >
          <svg viewBox="0 0 260 220" className="h-56 w-64 sm:h-64 sm:w-72" fill="none">
            <rect
              x="26"
              y="76"
              width="208"
              height="92"
              rx="42"
              fill="#F6ECD9"
              stroke="#D9C7A7"
              strokeWidth="4"
            />
            <circle cx="130" cy="96" r="46" fill="#FFD166" stroke="#E0A526" strokeWidth="4" />
            <path d="M106 94 Q114 102 122 94" stroke="#4A3B32" strokeWidth="4" strokeLinecap="round" />
            <path d="M138 94 Q146 102 154 94" stroke="#4A3B32" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="102" cy="105" rx="7" ry="4.5" fill="#FF9E9E" opacity="0.65" />
            <ellipse cx="158" cy="105" rx="7" ry="4.5" fill="#FF9E9E" opacity="0.65" />
            <ellipse cx="130" cy="112" rx="6" ry="7" fill="#7D4F45" />
            <path
              d="M92 66 C112 22, 166 26, 188 54 L168 68 C144 56, 114 56, 92 66 Z"
              fill="#7A9CE0"
              stroke="#5879BD"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <circle cx="192" cy="54" r="10" fill="#FFF8E7" />
            <path
              d="M36 130 Q130 112 224 130 L224 188 C224 198, 214 204, 204 204 L56 204 C46 204, 36 198, 36 188 Z"
              fill="#6C89C9"
              stroke="#4D69A8"
              strokeWidth="4"
            />
            <path
              d="M38 134 Q130 116 222 134"
              stroke="#B7CCF5"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <text x="72" y="176" fill="#FFE699" fontSize="18">★</text>
            <text x="124" y="168" fill="#FFE699" fontSize="15">✦</text>
            <text x="174" y="178" fill="#FFE699" fontSize="18">★</text>
          </svg>
        </motion.div>

        <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#FFE699]">
          {titleText}
        </h2>
        <p className="mt-2 max-w-xs text-center font-body text-lg sm:text-xl text-[#D6E3FF]">
          {subtitleText}
        </p>

        {/* Soft tap whisper */}
        <div className="mt-4 h-10 flex items-center justify-center">
          {whisperVisible && (
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-full bg-white/[0.14] px-5 py-1.5 font-display text-base text-[#FFE699]"
            >
              {whisperText}
            </motion.span>
          )}
        </div>
      </button>

      {/* Subtle parent hint at bottom */}
      <p className="safe-bottom text-xs text-[#A8BCE6]/45">
        家长长按右上角太阳图标 3 秒可解锁继续游玩
      </p>
    </motion.div>
  );
};
