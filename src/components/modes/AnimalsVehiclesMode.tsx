import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import {
  ALL_DISCOVERY_ITEMS,
  ANIMAL_ITEMS,
  VEHICLE_ITEMS,
  type DiscoveryItemDef,
} from '../../data/animalsVehiclesData';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';

interface AnimalsVehiclesModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

type CategoryFilter = 'mixed' | 'animal' | 'vehicle';

interface DiscoveryRound {
  target: DiscoveryItemDef;
  choices: DiscoveryItemDef[];
  roundKey: number;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getPool(filter: CategoryFilter): DiscoveryItemDef[] {
  if (filter === 'animal') return ANIMAL_ITEMS;
  if (filter === 'vehicle') return VEHICLE_ITEMS;
  return ALL_DISCOVERY_ITEMS;
}

function buildRound(
  filter: CategoryFilter,
  choiceCount: 2 | 3,
  prevTargetId: string | null,
  seq: number,
): DiscoveryRound {
  const pool = getPool(filter);
  const candidates = pool.filter((it) => it.id !== prevTargetId);
  const target = candidates[Math.floor(Math.random() * candidates.length)];

  // Prefer distractors from same kind in mixed mode occasionally, or full pool
  const distractors = pool
    .filter((it) => it.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, choiceCount - 1);
  const choices = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, choices, roundKey: seq };
}

/** Cute Picture-Book Yellow Excavator SVG (so toddlers unmistakably see an excavator!) */
const ExcavatorSvg: React.FC<{ className?: string }> = ({
  className = 'h-24 w-28 sm:h-28 sm:w-32',
}) => (
  <svg viewBox="0 0 150 115" className={className} fill="none">
    {/* Boom arm & dipper */}
    <path
      d="M78 52 L106 24 L126 50"
      stroke="#E6A117"
      strokeWidth="12"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M78 52 L106 24 L126 50"
      stroke="#FFD166"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Scoop bucket */}
    <path
      d="M118 52 L140 56 C142 70, 130 78, 116 74 L112 60 Z"
      fill="#7A6A5E"
      stroke="#4A3B32"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    {/* Cab body */}
    <rect
      x="24"
      y="34"
      width="56"
      height="42"
      rx="12"
      fill="#F7C234"
      stroke="#C98A12"
      strokeWidth="4"
    />
    {/* Cab window */}
    <rect
      x="44"
      y="41"
      width="28"
      height="20"
      rx="6"
      fill="#BCE4FA"
      stroke="#5C9EC9"
      strokeWidth="3"
    />
    {/* Base chassis */}
    <rect x="20" y="72" width="66" height="12" rx="6" fill="#5E5046" />
    {/* Caterpillar tracks */}
    <rect
      x="14"
      y="80"
      width="78"
      height="24"
      rx="12"
      fill="#4A3B32"
      stroke="#2E241E"
      strokeWidth="3.5"
    />
    <circle cx="29" cy="92" r="6" fill="#C9C1B8" />
    <circle cx="53" cy="92" r="6" fill="#C9C1B8" />
    <circle cx="77" cy="92" r="6" fill="#C9C1B8" />
  </svg>
);

export const AnimalsVehiclesMode: React.FC<AnimalsVehiclesModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [filter, setFilter] = useState<CategoryFilter>('mixed');
  const seqRef = useRef(1);
  const [round, setRound] = useState<DiscoveryRound>(() =>
    buildRound('mixed', settings.monsterChoices, null, 1),
  );
  const [isBusy, setIsBusy] = useState(false);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [wobbleId, setWobbleId] = useState<string | null>(null);

  const flowGenRef = useRef(0);
  const lastWrongTapRef = useRef(0);

  // Sync choice count if changed in Parent Studio
  useEffect(() => {
    if (round.choices.length !== settings.monsterChoices) {
      flowGenRef.current += 1;
      seqRef.current += 1;
      setIsBusy(false);
      setWinnerId(null);
      setRound(buildRound(filter, settings.monsterChoices, null, seqRef.current));
    }
  }, [settings.monsterChoices, round.choices.length, filter]);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  const playQuestionCue = useCallback(
    async (item: DiscoveryItemDef) => {
      if (item.sfxKind) {
        audioManager.playToySfx(item.sfxKind);
        await waitMs(750);
      }
      await audioManager.speakBilingual(item.askSpec, settings.languageMode);
    },
    [settings.languageMode],
  );

  // Auto-play sound cue & bilingual question at the start of every round
  useEffect(() => {
    if (isSuspended) return;
    const id = window.setTimeout(() => {
      void playQuestionCue(round.target);
    }, 320);
    return () => window.clearTimeout(id);
  }, [round, isSuspended, playQuestionCue]);

  const handleFilterChange = (next: CategoryFilter) => {
    if (next === filter) return;
    flowGenRef.current += 1;
    seqRef.current += 1;
    audioManager.unlock(true);
    audioManager.stopSpeech();
    audioManager.playPop(1);
    setIsBusy(false);
    setWinnerId(null);
    setWobbleId(null);
    setFilter(next);
    setRound(buildRound(next, settings.monsterChoices, null, seqRef.current));
  };

  const handleCardTap = async (item: DiscoveryItemDef) => {
    if (isSuspended || isBusy) return;
    audioManager.unlock(true);

    if (item.id === round.target.id) {
      const myGen = ++flowGenRef.current;
      setIsBusy(true);
      setWinnerId(item.id);
      audioManager.stopSpeech();

      if (item.sfxKind) {
        audioManager.playToySfx(item.sfxKind);
      } else {
        audioManager.playSparkle();
      }

      confetti({
        particleCount: 44,
        spread: 80,
        origin: { y: 0.45 },
        colors: [item.accentColor, '#FFD166', '#76CDB8', '#FF8C94', '#5CA4DC'],
        disableForReducedMotion: true,
      });

      // Speak bilingual item name (or parent's custom recording!) first
      await Promise.race([
        audioManager.speakBilingual(item.nameSpec, settings.languageMode),
        waitMs(4200),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(220);
      if (flowGenRef.current !== myGen) return;

      // Then play full praise (never cut off!)
      await Promise.race([
        Promise.all([
          audioManager.speakPraise(settings, media.globalPraiseSlots),
          waitMs(1200),
        ]),
        waitMs(8000),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(380);
      if (flowGenRef.current !== myGen) return;

      onRoundCompleted();
      seqRef.current += 1;
      setWinnerId(null);
      setIsBusy(false);
      setRound((prev) =>
        buildRound(filter, settings.monsterChoices, prev.target.id, seqRef.current),
      );
    } else {
      const now = Date.now();
      if (now - lastWrongTapRef.current < 420) return;
      lastWrongTapRef.current = now;

      audioManager.playGentleWobble();
      setWobbleId(item.id);
      void audioManager.speakBilingualSequence(
        [item.nameSpec, round.target.askSpec],
        settings.languageMode,
      );
      window.setTimeout(() => setWobbleId((c) => (c === item.id ? null : c)), 600);
    }
  };

  const soundBadge =
    settings.languageMode === 'en'
      ? round.target.soundBadgeEn
      : settings.languageMode === 'zh'
        ? round.target.soundBadgeZh
        : `${round.target.soundBadgeEn} · ${round.target.soundBadgeZh}`;

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between gap-3 py-2 sm:py-4 overflow-hidden">
      {/* Upper Sound Clue Stage */}
      <div className="flex flex-col items-center gap-2 pt-1">
        <motion.button
          type="button"
          onClick={() => {
            if (isBusy) return;
            audioManager.unlock(true);
            audioManager.playPop(2);
            void playQuestionCue(round.target);
          }}
          animate={
            winnerId
              ? { scale: [1, 1.12, 1] }
              : { scale: [1, 1.04, 1] }
          }
          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
          style={{
            borderColor: round.target.borderTint,
            backgroundColor: '#FFFFFF',
          }}
          className="toy-button flex items-center gap-3 rounded-[32px] border-4 px-6 py-4 shadow-card-lg"
        >
          <span
            style={{ backgroundColor: round.target.bgTint, color: round.target.accentColor }}
            className="flex h-14 w-14 items-center justify-center rounded-full"
          >
            <Volume2 className="h-8 w-8" />
          </span>
          <div className="text-left">
            <p
              style={{ color: round.target.accentColor }}
              className="font-display text-xl sm:text-2xl font-bold"
            >
              {soundBadge}
            </p>
            <p className="text-xs sm:text-sm font-semibold text-ink-soft">
              {settings.languageMode === 'en' ? 'Tap to listen again' : '点这里再听一次'}
            </p>
          </div>
        </motion.button>
      </div>

      {/* Center Giant Discovery Cards (2 or 3 choices) */}
      <div
        className={`grid w-full max-w-2xl gap-4 sm:gap-6 px-1 ${
          round.choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {round.choices.map((item) => {
          const photoUrl = media.modulePhotoUrls[item.assetId];
          const isWinner = winnerId === item.id;
          const isWobbling = wobbleId === item.id;
          const isVehicle = item.kind === 'vehicle';

          return (
            <motion.button
              key={`${round.roundKey}-${item.id}`}
              type="button"
              onClick={() => void handleCardTap(item)}
              initial={{ scale: 0.85, opacity: 0, y: 18 }}
              animate={
                isWinner
                  ? isVehicle
                    ? {
                        x: [0, -14, 240, 260],
                        y: [0, -4, -6, -6],
                        scale: [1, 1.08, 1.05, 0.95],
                        opacity: [1, 1, 1, 0],
                      }
                    : {
                        y: [0, -28, 0, -22, 0],
                        rotate: [0, -12, 360],
                        scale: [1, 1.16, 1.08],
                        opacity: 1,
                      }
                  : isWobbling
                    ? { x: [0, -10, 10, -7, 7, 0], rotate: [0, -4, 4, 0], opacity: 1, scale: 1 }
                    : { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }
              }
              transition={
                isWinner
                  ? isVehicle
                    ? { duration: 1.15, ease: 'easeInOut' }
                    : { duration: 0.9, ease: 'easeInOut' }
                  : { duration: 0.4 }
              }
              style={{
                borderColor: isWinner ? '#F4C430' : item.borderTint,
                backgroundColor: '#FFFFFF',
              }}
              className={`toy-button relative flex flex-col items-center justify-center gap-2.5 rounded-[36px] border-4 shadow-card-lg ${
                round.choices.length === 3
                  ? 'min-h-[168px] sm:min-h-[210px] p-3'
                  : 'min-h-[200px] sm:min-h-[240px] p-4'
              }`}
            >
              {photoUrl ? (
                <div className="polaroid-frame rounded-2xl p-1.5">
                  <img
                    src={photoUrl}
                    alt={item.enName}
                    className={`rounded-xl object-cover ${
                      round.choices.length === 3
                        ? 'h-24 w-24 sm:h-28 sm:w-28'
                        : 'h-32 w-32 sm:h-36 sm:w-36'
                    }`}
                  />
                </div>
              ) : (
                <div
                  style={{ backgroundColor: item.bgTint }}
                  className={`flex items-center justify-center rounded-[28px] ${
                    round.choices.length === 3
                      ? 'h-24 w-24 sm:h-28 sm:w-28 text-6xl sm:text-7xl'
                      : 'h-32 w-32 sm:h-36 sm:w-36 text-7xl sm:text-8xl'
                  }`}
                >
                  {item.id === 'excavator' ? (
                    <ExcavatorSvg className="h-24 w-28 sm:h-28 sm:w-32" />
                  ) : (
                    <span className="leading-none select-none" aria-hidden="true">
                      {item.emoji}
                    </span>
                  )}
                </div>
              )}

              <span
                style={{ color: item.accentColor }}
                className="font-display text-lg sm:text-xl font-bold leading-tight text-center"
              >
                {settings.languageMode === 'en'
                  ? item.enName
                  : settings.languageMode === 'zh'
                    ? item.zhName
                    : `${item.zhName} ${item.enName}`}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Bottom Category Filter: Animals / Vehicles / Mixed */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3 rounded-full border-2 border-[#EFE3CE] bg-white/90 p-1.5 shadow-card">
        {(
          [
            { id: 'mixed', emoji: '🌈', zh: '混合', en: 'All', bg: '#FFF2CC', ring: '#E8B23B' },
            { id: 'animal', emoji: '🐶', zh: '动物', en: 'Animals', bg: '#E2F5F0', ring: '#4EB59C' },
            { id: 'vehicle', emoji: '🚒', zh: '车车', en: 'Vehicles', bg: '#E6F2FC', ring: '#4A89C7' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleFilterChange(tab.id)}
              style={{
                backgroundColor: active ? tab.bg : 'transparent',
                boxShadow: active ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-4 py-2 sm:px-5 font-display text-sm sm:text-base font-bold transition-all ${
                active ? 'text-ink' : 'text-ink-soft/80'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                {tab.emoji}
              </span>
              <span>{settings.languageMode === 'en' ? tab.en : tab.zh}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
