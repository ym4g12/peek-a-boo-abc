import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import { ALL_LETTERS } from '../../data/defaults';
import { LETTERS_MAP } from '../../data/letters';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { LetterId } from '../../types';

interface FeedMonsterModeProps {
  onLetterCompleted: () => void;
  isSuspended: boolean;
}

interface MonsterRound {
  target: LetterId;
  choices: LetterId[];
}

function buildRound(
  unlocked: LetterId[],
  choiceCount: 2 | 3,
  prevTarget: LetterId | null,
): MonsterRound {
  const pool = unlocked.length > 0 ? unlocked : (['S', 'F'] as LetterId[]);
  const targetCandidates =
    pool.length > 1 ? pool.filter((l) => l !== prevTarget) : pool;
  const target =
    targetCandidates[Math.floor(Math.random() * targetCandidates.length)];

  const distractorsSource =
    pool.length >= choiceCount
      ? pool.filter((l) => l !== target)
      : ALL_LETTERS.filter((l) => l !== target);

  const shuffled = [...distractorsSource].sort(() => Math.random() - 0.5);
  const picked = [target, ...shuffled.slice(0, choiceCount - 1)].sort(
    () => Math.random() - 0.5,
  );
  return { target, choices: picked };
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Friendly, cute storybook SVG Monster */
const CuteMonsterSvg: React.FC<{
  mood: 'hungry' | 'chewing' | 'giggle';
}> = ({ mood }) => (
  <svg viewBox="0 0 240 200" className="h-44 w-52 sm:h-52 sm:w-60 drop-shadow-md" fill="none">
    {/* Little fuzzy horns */}
    <path
      d="M72 44 C62 18, 80 14, 92 38"
      fill="#FFD166"
      stroke="#D99B2B"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M168 44 C178 18, 160 14, 148 38"
      fill="#FFD166"
      stroke="#D99B2B"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {/* Chubby mint body */}
    <path
      d="M44 128 C40 66, 72 34, 120 34 C168 34, 200 66, 196 128 C194 172, 166 188, 120 188 C74 188, 46 172, 44 128 Z"
      fill="#76CDB8"
      stroke="#499E8A"
      strokeWidth="5"
    />
    {/* Cute belly patch */}
    <ellipse cx="120" cy="158" rx="46" ry="20" fill="#A6E3D4" opacity="0.7" />
    {/* Little waving arms */}
    <path
      d="M46 116 C22 108, 18 128, 36 138"
      stroke="#499E8A"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <path
      d="M46 116 C22 108, 18 128, 36 138"
      stroke="#76CDB8"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M194 116 C218 108, 222 128, 204 138"
      stroke="#499E8A"
      strokeWidth="12"
      strokeLinecap="round"
    />
    <path
      d="M194 116 C218 108, 222 128, 204 138"
      stroke="#76CDB8"
      strokeWidth="6"
      strokeLinecap="round"
    />

    {/* Eyes */}
    {mood === 'chewing' ? (
      <g>
        <path
          d="M78 86 Q90 72 102 86"
          stroke="#354A45"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M138 86 Q150 72 162 86"
          stroke="#354A45"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </g>
    ) : (
      <g>
        <circle cx="90" cy="82" r="17" fill="#FFFFFF" stroke="#499E8A" strokeWidth="3.5" />
        <circle cx="92" cy="84" r="9" fill="#354A45" />
        <circle cx="88" cy="80" r="3.5" fill="#FFFFFF" />

        <circle cx="150" cy="82" r="17" fill="#FFFFFF" stroke="#499E8A" strokeWidth="3.5" />
        <circle cx="148" cy="84" r="9" fill="#354A45" />
        <circle cx="144" cy="80" r="3.5" fill="#FFFFFF" />
      </g>
    )}

    {/* Rosy cheeks */}
    <ellipse cx="66" cy="108" rx="11" ry="6.5" fill="#FF9E9E" opacity="0.65" />
    <ellipse cx="174" cy="108" rx="11" ry="6.5" fill="#FF9E9E" opacity="0.65" />

    {/* Mouth: eager open when hungry, cute happy smile when chewing */}
    {mood === 'chewing' ? (
      <g>
        <path
          d="M92 124 Q120 148 148 124"
          stroke="#354A45"
          strokeWidth="5.5"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="120" cy="136" rx="12" ry="7" fill="#FF8C94" />
      </g>
    ) : (
      <g>
        <path
          d="M84 118 Q120 110 156 118 C158 152, 142 164, 120 164 C98 164, 82 152, 84 118 Z"
          fill="#5B3640"
          stroke="#354A45"
          strokeWidth="4"
        />
        <ellipse cx="120" cy="154" rx="22" ry="9" fill="#FF8C94" />
        <rect x="98" y="116" width="12" height="10" rx="4" fill="#FFFFFF" />
        <rect x="130" y="116" width="12" height="10" rx="4" fill="#FFFFFF" />
      </g>
    )}
  </svg>
);

export const FeedMonsterMode: React.FC<FeedMonsterModeProps> = ({
  onLetterCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [round, setRound] = useState<MonsterRound>(() =>
    buildRound(settings.unlockedLetters, settings.monsterChoices, null),
  );
  const [mood, setMood] = useState<'hungry' | 'chewing' | 'giggle'>('hungry');
  const [flyingLetter, setFlyingLetter] = useState<LetterId | null>(null);
  const [wobbleLetter, setWobbleLetter] = useState<LetterId | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const monsterRef = useRef<HTMLDivElement | null>(null);
  const [flyDelta, setFlyDelta] = useState<{ x: number; y: number }>({ x: 0, y: -220 });
  const flowGenRef = useRef(0);
  const lastWrongTapRef = useRef(0);

  // Speak "Where is X?" cleanly at the start of every round
  useEffect(() => {
    if (isSuspended) return;
    const id = window.setTimeout(() => {
      void audioManager.speakWhereIs(round.target);
    }, 300);
    return () => window.clearTimeout(id);
  }, [round, isSuspended]);

  // Keep round valid if parent changes unlocked pool or choice count
  useEffect(() => {
    const validTarget = settings.unlockedLetters.includes(round.target);
    if (!validTarget || round.choices.length !== settings.monsterChoices) {
      flowGenRef.current += 1;
      setIsBusy(false);
      setFlyingLetter(null);
      setMood('hungry');
      setRound(buildRound(settings.unlockedLetters, settings.monsterChoices, null));
    }
  }, [settings.unlockedLetters, settings.monsterChoices, round.target, round.choices.length]);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  const handleMonsterTap = () => {
    if (isSuspended || isBusy) return;
    audioManager.unlock(true);
    audioManager.playPop(2);
    setMood('giggle');
    void audioManager.speakWhereIs(round.target);
    window.setTimeout(() => {
      setMood((m) => (m === 'giggle' ? 'hungry' : m));
    }, 500);
  };

  const handleCardTap = useCallback(
    async (chosen: LetterId, e: React.MouseEvent<HTMLButtonElement>) => {
      if (isSuspended || isBusy) return;
      audioManager.unlock(true);

      if (chosen === round.target) {
        const myGen = ++flowGenRef.current;

        // Calculate parabolic arc from tapped card to monster mouth
        const cardRect = e.currentTarget.getBoundingClientRect();
        const monsterRect = monsterRef.current?.getBoundingClientRect();
        if (monsterRect) {
          const dx =
            monsterRect.left + monsterRect.width / 2 - (cardRect.left + cardRect.width / 2);
          const dy =
            monsterRect.top + monsterRect.height * 0.62 - (cardRect.top + cardRect.height / 2);
          setFlyDelta({ x: dx, y: dy });
        } else {
          setFlyDelta({ x: 0, y: -220 });
        }

        setIsBusy(true);
        setFlyingLetter(chosen);
        audioManager.stopSpeech();
        audioManager.playSparkle();

        // Wait for parabolic flight into monster mouth (~480ms)
        await waitMs(480);
        if (flowGenRef.current !== myGen) return;

        setMood('chewing');
        confetti({
          particleCount: 45,
          spread: 80,
          origin: { y: 0.34 },
          colors: ['#FF8C94', '#FFD166', '#76CDB8', '#9BD7D1', '#FFA494'],
          disableForReducedMotion: true,
        });

        // ALWAYS wait for full praise speech to finish (plus min 1500ms celebration, capped at 9500ms)
        await Promise.race([
          Promise.all([
            audioManager.speakPraise(settings, media.globalPraiseSlots, chosen),
            waitMs(1500),
          ]),
          waitMs(9500),
        ]);
        if (flowGenRef.current !== myGen) return;

        // Gentle calm breath before next question so sentences never overlap or get clipped
        await waitMs(400);
        if (flowGenRef.current !== myGen) return;

        onLetterCompleted();
        setFlyingLetter(null);
        setMood('hungry');
        setIsBusy(false);
        setRound((prev) =>
          buildRound(settings.unlockedLetters, settings.monsterChoices, prev.target),
        );
      } else {
        // Prevent frantic double-tap within 400ms from clipping gentle redirect speech
        const now = Date.now();
        if (now - lastWrongTapRef.current < 400) return;
        lastWrongTapRef.current = now;

        // ZERO-FRUSTRATION gentle wobble & friendly redirect
        audioManager.playGentleWobble();
        setWobbleLetter(chosen);
        void audioManager.speakGentleRedirect(chosen, round.target);
        window.setTimeout(() => {
          setWobbleLetter((cur) => (cur === chosen ? null : cur));
        }, 600);
      }
    },
    [
      isSuspended,
      isBusy,
      round.target,
      settings,
      media.globalPraiseSlots,
      onLetterCompleted,
    ],
  );

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between py-2 sm:py-4">
      {/* Upper Monster Stage */}
      <div className="relative flex flex-col items-center justify-center pt-1 sm:pt-3">
        {/* Floating hearts & stars when chewing */}
        <AnimatePresence>
          {mood === 'chewing' && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.7 }}
              animate={{ opacity: 1, y: -18, scale: 1.15 }}
              exit={{ opacity: 0, y: -32 }}
              className="pointer-events-none absolute -top-2 z-20 flex gap-3 text-3xl sm:text-4xl"
            >
              <span>💖</span>
              <span>⭐</span>
              <span>💛</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          ref={monsterRef}
          onClick={handleMonsterTap}
          animate={
            mood === 'chewing'
              ? { scale: [1, 1.09, 0.96, 1.08, 1], rotate: [0, -3, 3, -2, 0] }
              : mood === 'giggle'
                ? { scale: [1, 1.07, 1], y: [0, -8, 0] }
                : { y: [0, -5, 0] }
          }
          transition={
            mood === 'hungry'
              ? { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }
              : { duration: 0.65, repeat: mood === 'chewing' ? 2 : 0 }
          }
          role="button"
          tabIndex={0}
          aria-label="Tap monster to hear question again"
          className="relative cursor-pointer select-none"
        >
          <CuteMonsterSvg mood={mood} />
        </motion.div>

        {/* Friendly repeat-prompt speaker pill */}
        <button
          type="button"
          onClick={handleMonsterTap}
          className="toy-button mt-1 flex items-center gap-2 rounded-full bg-white/90 px-5 py-2 shadow-card border-2 border-[#D6EFE8] text-[#3F8D7A]"
        >
          <Volume2 className="h-5 w-5 sm:h-6 sm:w-6" />
          <span className="font-display text-lg sm:text-xl font-bold">
            {mood === 'chewing' ? `Yay, ${settings.babyName}!` : 'Listen again'}
          </span>
        </button>
      </div>

      {/* Lower Giant Letter Cards (2 or 3 choices) */}
      <div
        className={`mb-2 sm:mb-4 grid w-full max-w-xl gap-4 sm:gap-6 px-1 ${
          round.choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {round.choices.map((choiceId) => {
          const def = LETTERS_MAP[choiceId];
          const isFlying = flyingLetter === choiceId;
          const isWobbling = wobbleLetter === choiceId;

          return (
            <motion.button
              key={`${round.target}-${choiceId}`}
              type="button"
              onClick={(e) => void handleCardTap(choiceId, e)}
              initial={{ scale: 0.8, opacity: 0, y: 20 }}
              animate={
                isFlying
                  ? {
                      x: [0, flyDelta.x * 0.5, flyDelta.x],
                      y: [0, Math.min(flyDelta.y * 0.5 - 85, -140), flyDelta.y],
                      scale: [1, 1.12, 0.2],
                      rotate: [0, -10, 14],
                      opacity: [1, 1, 0],
                    }
                  : isWobbling
                    ? {
                        x: [0, -10, 10, -7, 7, 0],
                        rotate: [0, -4, 4, -2, 0],
                        scale: 1,
                        opacity: 1,
                      }
                    : { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }
              }
              transition={
                isFlying
                  ? { duration: 0.52, ease: 'easeInOut' }
                  : isWobbling
                    ? { duration: 0.45 }
                    : { type: 'spring', stiffness: 300, damping: 20 }
              }
              style={{
                borderColor: `${def.color}55`,
                backgroundColor: '#FFFFFF',
              }}
              className={`toy-button relative flex flex-col items-center justify-center rounded-[34px] border-4 shadow-card-lg ${
                round.choices.length === 3
                  ? 'min-h-[148px] sm:min-h-[180px] py-4 px-2'
                  : 'min-h-[170px] sm:min-h-[210px] py-6 px-4'
              }`}
            >
              {/* Soft tinted inner badge */}
              <div
                className="flex items-baseline justify-center gap-1.5 rounded-[26px] px-4 py-3 sm:px-6 sm:py-4 font-display font-bold leading-none"
                style={{
                  backgroundColor: def.bgTint,
                  color: def.color,
                  fontSize:
                    round.choices.length === 3
                      ? 'clamp(2.5rem, 9vw, 4rem)'
                      : 'clamp(3.6rem, 13vw, 5.2rem)',
                }}
              >
                <span>{def.upper}</span>
                <span className="opacity-85 text-[0.78em]">{def.lower}</span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
