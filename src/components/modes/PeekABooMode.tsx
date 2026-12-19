import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Volume2 } from 'lucide-react';
import { getDisplayPhrase, LETTERS_MAP } from '../../data/letters';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { LetterId } from '../../types';
import { LetterVisual } from '../common/LetterVisual';

interface PeekABooModeProps {
  onLetterCompleted: () => void;
  isSuspended: boolean;
}

type SurpriseProp = 'gift' | 'egg' | 'bush';

const SURPRISE_PROPS: SurpriseProp[] = ['gift', 'egg', 'bush'];

function pickNextLetter(pool: LetterId[], prev: LetterId | null): LetterId {
  if (pool.length === 0) return 'S';
  if (pool.length === 1) return pool[0];
  const candidates = pool.filter((l) => l !== prev);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** Cute Gift Box SVG */
const GiftBoxSvg: React.FC<{ cracked: boolean }> = ({ cracked }) => (
  <svg viewBox="0 0 220 220" className="h-56 w-56 sm:h-64 sm:w-64 drop-shadow-lg" fill="none">
    {/* Soft ground shadow */}
    <ellipse cx="110" cy="196" rx="74" ry="14" fill="#E3D2BA" />
    {/* Box base */}
    <rect x="40" y="92" width="140" height="102" rx="22" fill="#FF8C7A" stroke="#D96252" strokeWidth="5" />
    {/* Vertical ribbon */}
    <rect x="96" y="92" width="28" height="102" fill="#FFD166" />
    {/* Cute peeking eyes when tapped once */}
    {cracked && (
      <g>
        <circle cx="88" cy="84" r="9" fill="#4A3B32" />
        <circle cx="85" cy="81" r="3" fill="#FFF" />
        <circle cx="132" cy="84" r="9" fill="#4A3B32" />
        <circle cx="129" cy="81" r="3" fill="#FFF" />
      </g>
    )}
    {/* Box lid (lifts slightly when cracked) */}
    <g
      style={{
        transform: cracked ? 'translateY(-16px) rotate(-6deg)' : 'translateY(0)',
        transformOrigin: '110px 80px',
        transition: 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      <rect x="30" y="64" width="160" height="36" rx="14" fill="#FFA494" stroke="#D96252" strokeWidth="5" />
      <rect x="96" y="64" width="28" height="36" fill="#FFD166" />
      {/* Bow loops */}
      <path
        d="M110 64 C88 26, 48 34, 62 64 C72 68, 92 66, 110 64 Z"
        fill="#FFD166"
        stroke="#E0A526"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M110 64 C132 26, 172 34, 158 64 C148 68, 128 66, 110 64 Z"
        fill="#FFD166"
        stroke="#E0A526"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <circle cx="110" cy="62" r="11" fill="#FFE08A" stroke="#E0A526" strokeWidth="4" />
    </g>
    {/* Cute polka dots */}
    <circle cx="64" cy="128" r="7" fill="#FFF3E0" opacity="0.7" />
    <circle cx="156" cy="124" r="7" fill="#FFF3E0" opacity="0.7" />
    <circle cx="68" cy="166" r="6" fill="#FFF3E0" opacity="0.7" />
    <circle cx="152" cy="164" r="6" fill="#FFF3E0" opacity="0.7" />
  </svg>
);

/** Cute Spotted Pastel Egg SVG */
const BigEggSvg: React.FC<{ cracked: boolean }> = ({ cracked }) => (
  <svg viewBox="0 0 220 220" className="h-56 w-56 sm:h-64 sm:w-64 drop-shadow-lg" fill="none">
    <ellipse cx="110" cy="198" rx="64" ry="13" fill="#E3D2BA" />
    {/* Egg shell */}
    <path
      d="M110 26 C158 26, 180 94, 176 140 C172 178, 146 196, 110 196 C74 196, 48 178, 44 140 C40 94, 62 26, 110 26 Z"
      fill="#FFF4D2"
      stroke="#E6B966"
      strokeWidth="5"
    />
    {/* Pastel spots */}
    <circle cx="78" cy="144" r="14" fill="#9BD7D1" opacity="0.85" />
    <circle cx="144" cy="134" r="16" fill="#F8AD9D" opacity="0.85" />
    <circle cx="102" cy="70" r="12" fill="#B6C9F0" opacity="0.85" />
    <circle cx="138" cy="84" r="9" fill="#FFD166" opacity="0.9" />
    <circle cx="114" cy="166" r="10" fill="#F8AD9D" opacity="0.7" />
    {/* Crack line on tap 1 */}
    {cracked && (
      <g>
        <path
          d="M52 108 L82 96 L104 114 L128 94 L152 110 L170 100"
          stroke="#7A5A3E"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="92" cy="90" r="7" fill="#4A3B32" />
        <circle cx="90" cy="88" r="2.5" fill="#FFF" />
        <circle cx="130" cy="88" r="7" fill="#4A3B32" />
        <circle cx="128" cy="86" r="2.5" fill="#FFF" />
      </g>
    )}
  </svg>
);

/** Cute Fluffy Bush SVG */
const LittleBushSvg: React.FC<{ cracked: boolean }> = ({ cracked }) => (
  <svg viewBox="0 0 220 220" className="h-56 w-56 sm:h-64 sm:w-64 drop-shadow-lg" fill="none">
    <ellipse cx="110" cy="192" rx="82" ry="14" fill="#E3D2BA" />
    {/* Bush clouds */}
    <circle cx="66" cy="144" r="42" fill="#82C896" stroke="#539E68" strokeWidth="5" />
    <circle cx="154" cy="144" r="42" fill="#82C896" stroke="#539E68" strokeWidth="5" />
    <circle cx="110" cy="108" r="52" fill="#92D6A4" stroke="#539E68" strokeWidth="5" />
    <rect x="64" y="136" width="92" height="50" rx="18" fill="#82C896" />
    <path d="M50 184 H170" stroke="#539E68" strokeWidth="5" strokeLinecap="round" />
    {/* Little flowers */}
    <g>
      <circle cx="62" cy="138" r="8" fill="#FFE08A" />
      <circle cx="62" cy="138" r="3.5" fill="#F08A5D" />
      <circle cx="156" cy="132" r="8" fill="#FFB5C2" />
      <circle cx="156" cy="132" r="3.5" fill="#FFE08A" />
      <circle cx="118" cy="76" r="7" fill="#FFFFFF" />
      <circle cx="118" cy="76" r="3" fill="#FFD166" />
    </g>
    {/* Cute blinking eyes peeking from bush */}
    <g
      style={{
        transform: cracked ? 'scale(1.18)' : 'scale(1)',
        transformOrigin: '110px 124px',
        transition: 'transform 0.2s ease',
      }}
    >
      <ellipse cx="92" cy="124" rx="9" ry={cracked ? 11 : 7} fill="#FFFFFF" />
      <circle cx="93" cy="124" r="5" fill="#4A3B32" />
      <circle cx="91" cy="122" r="2" fill="#FFF" />
      <ellipse cx="128" cy="124" rx="9" ry={cracked ? 11 : 7} fill="#FFFFFF" />
      <circle cx="127" cy="124" r="5" fill="#4A3B32" />
      <circle cx="125" cy="122" r="2" fill="#FFF" />
    </g>
  </svg>
);

export const PeekABooMode: React.FC<PeekABooModeProps> = ({
  onLetterCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [letter, setLetter] = useState<LetterId>(() =>
    pickNextLetter(settings.unlockedLetters, null),
  );
  const [propType, setPropType] = useState<SurpriseProp>('gift');
  const [tapCount, setTapCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [bounceKey, setBounceKey] = useState(0);
  const propIdxRef = useRef(0);

  // If parent removed current letter from unlocked pool, pick a valid one
  useEffect(() => {
    if (!settings.unlockedLetters.includes(letter)) {
      setLetter(pickNextLetter(settings.unlockedLetters, null));
      setRevealed(false);
      setTapCount(0);
    }
  }, [settings.unlockedLetters, letter]);

  const fireStarBurst = useCallback((color: string) => {
    confetti({
      particleCount: 42,
      spread: 75,
      origin: { y: 0.52 },
      colors: [color, '#FFD166', '#FF8C7A', '#6EC6CA', '#A8E0A8'],
      scalar: 1.1,
      disableForReducedMotion: true,
    });
  }, []);

  const handleContainerTap = () => {
    if (isSuspended) return;
    audioManager.unlock(true);

    if (tapCount === 0) {
      // First tap: exciting crack / peek!
      setTapCount(1);
      audioManager.playPop(1);
      setBounceKey((k) => k + 1);
      return;
    }

    // Second tap: PEEK-A-BOO surprise burst!
    const def = LETTERS_MAP[letter];
    setRevealed(true);
    setTapCount(2);
    audioManager.playSparkle();
    fireStarBurst(def.color);

    window.setTimeout(() => {
      void audioManager.speakLetterName(letter);
    }, 180);
  };

  const handleCardTap = () => {
    if (isSuspended) return;
    audioManager.unlock(true);
    setBounceKey((k) => k + 1);
    audioManager.playXylophone();
    void audioManager.speakLetterPhonics(letter, settings);

    confetti({
      particleCount: 18,
      spread: 55,
      origin: { y: 0.5 },
      colors: [LETTERS_MAP[letter].color, '#FFD166', '#FFF0B5'],
      scalar: 0.85,
      disableForReducedMotion: true,
    });
  };

  const handleNext = () => {
    if (isSuspended) return;
    audioManager.unlock(true);
    audioManager.playPop(3);
    audioManager.stopSpeech();

    onLetterCompleted();

    propIdxRef.current = (propIdxRef.current + 1) % SURPRISE_PROPS.length;
    setPropType(SURPRISE_PROPS[propIdxRef.current]);
    setLetter((prev) => pickNextLetter(settings.unlockedLetters, prev));
    setRevealed(false);
    setTapCount(0);
  };

  const def = LETTERS_MAP[letter];
  const displayPhrase = getDisplayPhrase(letter, settings.customWords);

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between py-2 sm:py-4">
      {/* Main interactive stage */}
      <div className="flex flex-1 w-full max-w-lg flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.button
              key={`hidden-${letter}-${propType}`}
              type="button"
              onClick={handleContainerTap}
              initial={{ scale: 0.72, opacity: 0, y: 24 }}
              animate={{
                scale: tapCount === 1 ? [1, 1.14, 0.94, 1.06, 1] : 1,
                rotate: tapCount === 1 ? [0, -8, 8, -5, 0] : 0,
                opacity: 1,
                y: 0,
              }}
              exit={{ scale: 1.35, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18 }}
              aria-label="Tap for Peek-a-Boo surprise"
              className="group relative flex flex-col items-center justify-center rounded-[44px] p-6 focus:outline-none"
            >
              {/* Soft sunlit halo behind surprise prop */}
              <div className="absolute h-60 w-60 sm:h-72 sm:w-72 rounded-full bg-white/60 blur-xl" />

              <div className={`relative z-10 ${tapCount === 0 ? 'animate-wiggle' : ''}`}>
                {propType === 'gift' && <GiftBoxSvg cracked={tapCount > 0} />}
                {propType === 'egg' && <BigEggSvg cracked={tapCount > 0} />}
                {propType === 'bush' && <LittleBushSvg cracked={tapCount > 0} />}
              </div>

              {/* Friendly visual tap hint pill */}
              <motion.div
                key={`hint-${bounceKey}`}
                animate={{ scale: [1, 1.07, 1] }}
                transition={{ repeat: Infinity, duration: 1.8 }}
                className="relative z-10 mt-3 rounded-full bg-white/90 px-6 py-2 shadow-card border-2 border-[#F0DFC4]"
              >
                <span className="font-display text-xl sm:text-2xl font-bold text-[#D97A4A]">
                  {tapCount === 0 ? '✨ Tap! Tap! ✨' : '👀 One more tap!'}
                </span>
              </motion.div>
            </motion.button>
          ) : (
            <motion.div
              key={`revealed-${letter}`}
              initial={{ scale: 0.45, opacity: 0, y: 36 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, x: -40 }}
              transition={{ type: 'spring', stiffness: 290, damping: 18 }}
              className="flex w-full flex-col items-center justify-center"
            >
              {/* Big clickable storybook letter + picture card */}
              <motion.button
                key={`card-bounce-${bounceKey}`}
                type="button"
                onClick={handleCardTap}
                initial={bounceKey > 0 ? { scale: 0.92 } : false}
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                style={{
                  borderColor: `${def.color}55`,
                }}
                className="toy-button relative flex w-full max-w-[350px] sm:max-w-[410px] flex-col items-center rounded-[38px] border-4 bg-white/95 px-5 py-4 sm:px-6 sm:py-6 shadow-card-lg"
              >
                {/* Sound badge */}
                <span
                  className="absolute right-4 top-4 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full"
                  style={{ backgroundColor: def.bgTint, color: def.color }}
                  aria-hidden="true"
                >
                  <Volume2 className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>

                {/* Giant Uppercase + Lowercase letter pair */}
                <div
                  className="flex items-baseline gap-3 font-display font-bold leading-none tracking-tight"
                  style={{
                    color: def.color,
                    fontSize: 'clamp(3.6rem, 13vw, 6.2rem)',
                  }}
                >
                  <span>{def.upper}</span>
                  <span className="opacity-90">{def.lower}</span>
                </div>

                {/* Parent Polaroid photo OR adorable default illustration */}
                <div className="mt-3 sm:mt-4">
                  <LetterVisual
                    letter={letter}
                    photoUrl={media.photoUrls[letter]}
                    customWords={settings.customWords}
                    size="lg"
                  />
                </div>

                {/* Phonics whisper pill */}
                <div
                  className="mt-3 rounded-full px-5 py-1.5 font-display text-lg sm:text-xl font-semibold"
                  style={{
                    backgroundColor: def.bgTint,
                    color: def.color,
                  }}
                >
                  {displayPhrase}
                </div>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom big rounded Next Surprise button (only shown once revealed) */}
      <div className="flex h-20 sm:h-24 items-center justify-center">
        <AnimatePresence>
          {revealed && (
            <motion.button
              type="button"
              initial={{ scale: 0.7, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 20 }}
              onClick={handleNext}
              aria-label="Next surprise"
              className="toy-button flex h-16 sm:h-[72px] min-w-[170px] items-center justify-center gap-3 rounded-full bg-[#FF9E64] px-8 text-white shadow-toy-btn border-4 border-white"
            >
              <span className="font-display text-2xl sm:text-3xl font-bold">Next</span>
              <ArrowRight className="h-8 w-8 sm:h-9 sm:w-9" strokeWidth={3} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
