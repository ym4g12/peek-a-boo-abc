import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import {
  COUNTING_ITEMS,
  getCountingAskSpec,
  getNumberSpeechSpec,
  type CountingBuddyId,
  type CountingItemDef,
} from '../../data/countingData';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { CountingMax } from '../../types';

interface CountingModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

interface CountingRound {
  targetCount: number;
  item: CountingItemDef;
  roundKey: number;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function buildCountingRound(
  maxCount: CountingMax,
  prevCount: number | null,
  prevItemId: string | null,
  seq: number,
): CountingRound {
  const nums = Array.from({ length: maxCount }, (_, i) => i + 1);
  const countCandidates = nums.length > 1 ? nums.filter((n) => n !== prevCount) : nums;
  const targetCount = countCandidates[Math.floor(Math.random() * countCandidates.length)];

  const itemCandidates = COUNTING_ITEMS.filter((it) => it.id !== prevItemId);
  const item = itemCandidates[Math.floor(Math.random() * itemCandidates.length)];
  return { targetCount, item, roundKey: seq };
}

/** Adorable Baby Shark or Baby Dino SVG */
const CountingBuddySvg: React.FC<{
  buddy: CountingBuddyId;
  mood: 'waiting' | 'eating';
}> = ({ buddy, mood }) => {
  if (buddy === 'shark') {
    return (
      <svg viewBox="0 0 210 155" className="h-32 w-44 sm:h-40 sm:w-52 drop-shadow-md" fill="none">
        {/* Top dorsal fin */}
        <path
          d="M102 22 C116 8, 134 26, 128 46 L94 46 Z"
          fill="#6BA8E5"
          stroke="#427BB8"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Tail */}
        <path
          d="M44 92 L16 66 L26 94 L16 122 L44 102 Z"
          fill="#6BA8E5"
          stroke="#427BB8"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Body */}
        <ellipse
          cx="114"
          cy="92"
          rx="74"
          ry="50"
          fill="#7BB7F2"
          stroke="#427BB8"
          strokeWidth="5"
        />
        {/* Soft cream belly */}
        <path
          d="M58 106 Q114 146 172 106 Q142 128 114 128 Q86 128 58 106 Z"
          fill="#FFF9EE"
        />
        {/* Eye */}
        {mood === 'eating' ? (
          <path d="M132 76 Q144 64 156 76" stroke="#2D3E50" strokeWidth="5" strokeLinecap="round" />
        ) : (
          <g>
            <circle cx="144" cy="74" r="12" fill="#FFFFFF" stroke="#427BB8" strokeWidth="3" />
            <circle cx="146" cy="75" r="6.5" fill="#2D3E50" />
            <circle cx="143" cy="72" r="2.5" fill="#FFFFFF" />
          </g>
        )}
        <ellipse cx="126" cy="90" rx="9" ry="5" fill="#FF9E9E" opacity="0.65" />
        {/* Mouth */}
        {mood === 'eating' ? (
          <path d="M138 102 Q158 116 174 102" stroke="#2D3E50" strokeWidth="5" strokeLinecap="round" />
        ) : (
          <path
            d="M136 98 Q160 94 182 102 C178 122 154 126 136 114 Z"
            fill="#FF8C94"
            stroke="#2D3E50"
            strokeWidth="3.5"
          />
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 210 155" className="h-32 w-44 sm:h-40 sm:w-52 drop-shadow-md" fill="none">
      {/* Cute yellow back spikes */}
      <circle cx="62" cy="56" r="11" fill="#FFD166" stroke="#D99B2B" strokeWidth="3.5" />
      <circle cx="80" cy="40" r="11" fill="#FFD166" stroke="#D99B2B" strokeWidth="3.5" />
      <circle cx="104" cy="30" r="11" fill="#FFD166" stroke="#D99B2B" strokeWidth="3.5" />
      {/* Tail */}
      <path
        d="M52 112 C22 114, 14 96, 30 92 C40 90, 50 96, 62 96 Z"
        fill="#76C893"
        stroke="#489864"
        strokeWidth="4.5"
      />
      {/* Chubby body & head */}
      <ellipse cx="110" cy="96" rx="64" ry="48" fill="#82D49E" stroke="#489864" strokeWidth="5" />
      <ellipse cx="122" cy="112" rx="34" ry="22" fill="#E8F9EC" />
      {/* Eyes */}
      {mood === 'eating' ? (
        <g>
          <path d="M112 72 Q122 60 132 72" stroke="#2D4A38" strokeWidth="5" strokeLinecap="round" />
          <path d="M142 72 Q152 60 162 72" stroke="#2D4A38" strokeWidth="5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="122" cy="70" r="11" fill="#FFFFFF" stroke="#489864" strokeWidth="3" />
          <circle cx="124" cy="71" r="6" fill="#2D4A38" />
          <circle cx="121" cy="68" r="2.3" fill="#FFFFFF" />
          <circle cx="152" cy="70" r="11" fill="#FFFFFF" stroke="#489864" strokeWidth="3" />
          <circle cx="150" cy="71" r="6" fill="#2D4A38" />
          <circle cx="147" cy="68" r="2.3" fill="#FFFFFF" />
        </g>
      )}
      <ellipse cx="106" cy="86" rx="8" ry="5" fill="#FF9E9E" opacity="0.65" />
      <ellipse cx="164" cy="86" rx="8" ry="5" fill="#FF9E9E" opacity="0.65" />
      {mood === 'eating' ? (
        <path d="M122 92 Q137 108 152 92" stroke="#2D4A38" strokeWidth="5" strokeLinecap="round" />
      ) : (
        <path
          d="M120 90 Q138 86 156 90 C156 108 148 114 138 114 C128 114 120 108 120 90 Z"
          fill="#FF8C94"
          stroke="#2D4A38"
          strokeWidth="3.5"
        />
      )}
    </svg>
  );
};

export const CountingMode: React.FC<CountingModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const roundSeqRef = useRef(1);
  const [round, setRound] = useState<CountingRound>(() =>
    buildCountingRound(settings.countingMax, null, null, 1),
  );
  const [fedCount, setFedCount] = useState(0);
  const [isEating, setIsEating] = useState(false);
  const [basketShakeKey, setBasketShakeKey] = useState(0);

  const flowGenRef = useRef(0);

  // Reset if parent changes countingMax (1-3 vs 1-5) and current target exceeds it
  useEffect(() => {
    if (round.targetCount > settings.countingMax) {
      flowGenRef.current += 1;
      roundSeqRef.current += 1;
      setFedCount(0);
      setIsEating(false);
      setRound(buildCountingRound(settings.countingMax, null, null, roundSeqRef.current));
    }
  }, [settings.countingMax, round.targetCount]);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  const speakPrompt = useCallback(() => {
    void audioManager.speakBilingual(
      getCountingAskSpec(round.targetCount, round.item),
      settings.languageMode,
    );
  }, [round.targetCount, round.item, settings.languageMode]);

  useEffect(() => {
    if (isSuspended) return;
    const id = window.setTimeout(() => {
      speakPrompt();
    }, 300);
    return () => window.clearTimeout(id);
  }, [round, isSuspended, speakPrompt]);

  const handleBasketTap = async () => {
    if (isSuspended || isEating) return;
    if (fedCount >= round.targetCount) return;

    audioManager.unlock(true);
    const nextCount = fedCount + 1;
    setFedCount(nextCount);
    setBasketShakeKey((k) => k + 1);
    audioManager.playXylophone(nextCount - 1);

    if (nextCount < round.targetCount) {
      // Count aloud clearly: "One!" / "一！"
      void audioManager.speakBilingual(getNumberSpeechSpec(nextCount), settings.languageMode);
      return;
    }

    // Reached exact target number!
    const myGen = ++flowGenRef.current;
    setIsEating(true);

    // Speak final count number first so baby hears the full counting sequence
    await Promise.race([
      audioManager.speakBilingual(getNumberSpeechSpec(nextCount), settings.languageMode),
      waitMs(2600),
    ]);
    if (flowGenRef.current !== myGen) return;

    audioManager.playSparkle();
    confetti({
      particleCount: 50,
      spread: 85,
      origin: { y: 0.36 },
      colors: [round.item.accentColor, '#FFD166', '#76CDB8', '#FF8C94', '#5CA4DC'],
      disableForReducedMotion: true,
    });

    await Promise.race([
      Promise.all([
        audioManager.speakPraise(settings, media.globalPraiseSlots),
        waitMs(1500),
      ]),
      waitMs(9000),
    ]);
    if (flowGenRef.current !== myGen) return;

    await waitMs(400);
    if (flowGenRef.current !== myGen) return;

    onRoundCompleted();
    roundSeqRef.current += 1;
    setFedCount(0);
    setIsEating(false);
    setRound((prev) =>
      buildCountingRound(
        settings.countingMax,
        prev.targetCount,
        prev.item.id,
        roundSeqRef.current,
      ),
    );
  };

  // Show a generous basket of tappable items (5 or 6 items)
  const basketItems = Array.from({ length: Math.max(5, round.targetCount + 1) }, (_, i) => i);

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between py-2 sm:py-4 overflow-hidden">
      {/* Upper Buddy + Big Numeral + 1-to-1 Dot Placeholders */}
      <div className="flex w-full max-w-xl flex-col items-center gap-2">
        <div className="flex items-center justify-center gap-4 sm:gap-7">
          <motion.div
            onClick={() => {
              if (isEating) return;
              audioManager.unlock(true);
              audioManager.playPop(2);
              speakPrompt();
            }}
            animate={
              isEating
                ? { scale: [1, 1.12, 0.96, 1.08, 1], rotate: [0, -4, 4, 0] }
                : { y: [0, -5, 0] }
            }
            transition={
              isEating
                ? { duration: 0.65, repeat: 2 }
                : { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }
            }
            className="cursor-pointer select-none"
          >
            <CountingBuddySvg buddy={round.item.buddy} mood={isEating ? 'eating' : 'waiting'} />
          </motion.div>

          {/* Giant Number Badge */}
          <button
            type="button"
            onClick={() => {
              if (isEating) return;
              audioManager.unlock(true);
              audioManager.playPop(1);
              speakPrompt();
            }}
            style={{
              backgroundColor: round.item.bgTint,
              borderColor: round.item.borderTint,
              color: round.item.accentColor,
            }}
            className="toy-button relative flex h-24 w-24 sm:h-28 sm:w-28 flex-col items-center justify-center rounded-[30px] border-4 shadow-card"
          >
            <span className="font-display text-6xl sm:text-7xl font-bold leading-none">
              {round.targetCount}
            </span>
            <Volume2 className="absolute right-2 top-2 h-4 w-4 opacity-70" />
          </button>
        </div>

        {/* Plate with N dashed circular slots showing exact 1-to-1 quantity */}
        <div className="flex w-full max-w-md flex-wrap items-center justify-center gap-3 rounded-[32px] border-4 border-[#EFE3CE] bg-white/95 px-4 py-3.5 shadow-card">
          {Array.from({ length: round.targetCount }, (_, idx) => {
            const filled = idx < fedCount;
            return (
              <div
                key={`${round.roundKey}-slot-${idx}`}
                style={{
                  borderColor: filled ? round.item.accentColor : '#D8C9B2',
                  backgroundColor: filled ? round.item.bgTint : '#FAF6EE',
                }}
                className="relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-[3.5px] border-dashed transition-colors"
              >
                <AnimatePresence>
                  {filled && (
                    <motion.span
                      initial={{ scale: 0.2, y: 70, opacity: 0 }}
                      animate={{ scale: isEating ? [1, 1.25, 0] : 1, y: 0, opacity: isEating ? [1, 1, 0] : 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      className="text-4xl sm:text-5xl leading-none select-none"
                    >
                      {round.item.emoji}
                    </motion.span>
                  )}
                </AnimatePresence>
                {!filled && (
                  <span className="font-display text-lg font-bold text-[#CBBAA2]">
                    {idx + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lower Warm Basket of Big Tappable Items */}
      <div className="flex w-full max-w-lg flex-col items-center gap-2 pb-1">
        <p className="rounded-full bg-white/85 px-4 py-1 font-display text-sm sm:text-base font-bold text-ink-soft shadow-sm">
          {settings.languageMode === 'en'
            ? `Tap to feed (${fedCount} / ${round.targetCount})`
            : `点一点放进盘子里（${fedCount} / ${round.targetCount}）`}
        </p>

        <motion.button
          key={basketShakeKey}
          type="button"
          onClick={() => void handleBasketTap()}
          disabled={isEating}
          animate={basketShakeKey > 0 ? { scale: [1, 0.96, 1.03, 1] } : { scale: 1 }}
          transition={{ duration: 0.25 }}
          style={{
            borderColor: '#E3C396',
            backgroundColor: '#FFF6E4',
          }}
          className="toy-button grid w-full grid-cols-3 gap-2.5 sm:gap-4 rounded-[38px] border-4 p-4 sm:p-5 shadow-card-lg"
        >
          {basketItems.map((idx) => {
            const alreadyUsed = idx < fedCount;
            return (
              <div
                key={idx}
                className={`flex h-16 sm:h-20 items-center justify-center rounded-2xl bg-white/90 text-5xl sm:text-6xl shadow-sm transition-all ${
                  alreadyUsed ? 'opacity-25 scale-90' : 'opacity-100 scale-100'
                }`}
              >
                <span className="leading-none select-none" aria-hidden="true">
                  {round.item.emoji}
                </span>
              </div>
            );
          })}
        </motion.button>
      </div>
    </div>
  );
};
