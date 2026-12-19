import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import {
  COLOR_ITEMS,
  SHAPE_ITEMS,
  SIZE_SPEECH,
  SIZE_SUBJECTS,
  type ColorId,
  type ColorItemDef,
  type ShapeId,
  type ShapeItemDef,
  type SizeSubjectDef,
} from '../../data/colorShapeData';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';

interface ColorShapeSizeModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

type SubGame = 'color' | 'shape' | 'size';

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function pickRandomChoices<T extends { id: string }>(
  pool: T[],
  count: 2 | 3,
  prevTargetId: string | null,
): { target: T; choices: T[] } {
  const candidates = pool.length > 1 ? pool.filter((x) => x.id !== prevTargetId) : pool;
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const distractors = pool
    .filter((x) => x.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, count - 1);
  const choices = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, choices };
}

/** Cute Color-Changing Monster SVG */
const ColorMonsterSvg: React.FC<{
  fill: string;
  stroke: string;
  mood: 'hungry' | 'happy';
}> = ({ fill, stroke, mood }) => (
  <svg viewBox="0 0 220 185" className="h-36 w-44 sm:h-44 sm:w-52 drop-shadow-md" fill="none">
    <path
      d="M68 40 C58 18, 76 14, 88 35"
      fill={fill}
      stroke={stroke}
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M152 40 C162 18, 144 14, 132 35"
      fill={fill}
      stroke={stroke}
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M40 120 C36 62, 66 32, 110 32 C154 32, 184 62, 180 120 C178 162, 152 176, 110 176 C68 176, 42 162, 40 120 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth="5"
    />
    <ellipse cx="110" cy="148" rx="42" ry="18" fill="#FFFFFF" opacity="0.28" />
    {mood === 'happy' ? (
      <g>
        <path d="M72 82 Q83 68 94 82" stroke="#3B2F2A" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M126 82 Q137 68 148 82" stroke="#3B2F2A" strokeWidth="5.5" strokeLinecap="round" />
      </g>
    ) : (
      <g>
        <circle cx="83" cy="78" r="15" fill="#FFFFFF" stroke={stroke} strokeWidth="3.5" />
        <circle cx="85" cy="80" r="8" fill="#3B2F2A" />
        <circle cx="82" cy="76" r="3" fill="#FFFFFF" />
        <circle cx="137" cy="78" r="15" fill="#FFFFFF" stroke={stroke} strokeWidth="3.5" />
        <circle cx="135" cy="80" r="8" fill="#3B2F2A" />
        <circle cx="132" cy="76" r="3" fill="#FFFFFF" />
      </g>
    )}
    <ellipse cx="62" cy="102" rx="9" ry="5.5" fill="#FFFFFF" opacity="0.35" />
    <ellipse cx="158" cy="102" rx="9" ry="5.5" fill="#FFFFFF" opacity="0.35" />
    {mood === 'happy' ? (
      <path d="M84 118 Q110 142 136 118" stroke="#3B2F2A" strokeWidth="5.5" strokeLinecap="round" />
    ) : (
      <g>
        <path
          d="M78 112 Q110 104 142 112 C144 142, 130 154, 110 154 C90 154, 76 142, 78 112 Z"
          fill="#5B3640"
          stroke="#3B2F2A"
          strokeWidth="4"
        />
        <ellipse cx="110" cy="144" rx="20" ry="8" fill="#FF9E9E" />
        <rect x="92" y="110" width="11" height="9" rx="3.5" fill="#FFFFFF" />
        <rect x="117" y="110" width="11" height="9" rx="3.5" fill="#FFFFFF" />
      </g>
    )}
  </svg>
);

/** Crisp Picture-Book Shape SVG (solid or dashed silhouette) */
const ShapeGraphic: React.FC<{
  shape: ShapeId;
  fill: string;
  stroke: string;
  dashed?: boolean;
  className?: string;
}> = ({ shape, fill, stroke, dashed = false, className = 'h-24 w-24 sm:h-28 sm:w-28' }) => {
  const dashProps = dashed
    ? { strokeDasharray: '10 8', strokeWidth: 6, fill: 'rgba(74, 59, 50, 0.1)' }
    : { strokeWidth: 5, fill };

  return (
    <svg viewBox="0 0 120 120" className={className} fill="none">
      {shape === 'circle' && (
        <circle cx="60" cy="60" r="44" stroke={stroke} {...dashProps} />
      )}
      {shape === 'square' && (
        <rect x="18" y="18" width="84" height="84" rx="16" stroke={stroke} {...dashProps} />
      )}
      {shape === 'triangle' && (
        <path
          d="M60 15 L106 98 Q108 103 102 103 L18 103 Q12 103 14 98 Z"
          stroke={stroke}
          strokeLinejoin="round"
          {...dashProps}
        />
      )}
      {shape === 'star' && (
        <path
          d="M60 12 L73 41 L105 45 L81 67 L88 99 L60 83 L32 99 L39 67 L15 45 L47 41 Z"
          stroke={stroke}
          strokeLinejoin="round"
          {...dashProps}
        />
      )}
      {shape === 'heart' && (
        <path
          d="M60 102 C56 98 16 72 16 44 C16 26 30 16 44 16 C53 16 58 22 60 27 C62 22 67 16 76 16 C90 16 104 26 104 44 C104 72 64 98 60 102 Z"
          stroke={stroke}
          strokeLinejoin="round"
          {...dashProps}
        />
      )}
    </svg>
  );
};

interface SizeRound {
  subject: SizeSubjectDef;
  askBig: boolean;
  bigOnLeft: boolean;
}

function buildSizeRound(prevSubjectId: string | null): SizeRound {
  const candidates = SIZE_SUBJECTS.filter((s) => s.id !== prevSubjectId);
  const subject = candidates[Math.floor(Math.random() * candidates.length)];
  return {
    subject,
    askBig: Math.random() > 0.45,
    bigOnLeft: Math.random() > 0.5,
  };
}

export const ColorShapeSizeMode: React.FC<ColorShapeSizeModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [subGame, setSubGame] = useState<SubGame>('color');

  // Color round state
  const [colorRound, setColorRound] = useState<{ target: ColorItemDef; choices: ColorItemDef[] }>(
    () => pickRandomChoices(COLOR_ITEMS, settings.monsterChoices, null),
  );
  // Shape round state
  const [shapeRound, setShapeRound] = useState<{ target: ShapeItemDef; choices: ShapeItemDef[] }>(
    () => pickRandomChoices(SHAPE_ITEMS, settings.monsterChoices, null),
  );
  // Size round state
  const [sizeRound, setSizeRound] = useState<SizeRound>(() => buildSizeRound(null));

  const [isBusy, setIsBusy] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [flyingId, setFlyingId] = useState<string | null>(null);
  const [wobbleId, setWobbleId] = useState<string | null>(null);
  const [flyDelta, setFlyDelta] = useState<{ x: number; y: number }>({ x: 0, y: -200 });

  const targetAnchorRef = useRef<HTMLDivElement | null>(null);
  const flowGenRef = useRef(0);
  const lastWrongTapRef = useRef(0);

  // Rebuild choices if parent changes 2/3 choice count
  useEffect(() => {
    setColorRound((prev) =>
      prev.choices.length === settings.monsterChoices
        ? prev
        : pickRandomChoices(COLOR_ITEMS, settings.monsterChoices, null),
    );
    setShapeRound((prev) =>
      prev.choices.length === settings.monsterChoices
        ? prev
        : pickRandomChoices(SHAPE_ITEMS, settings.monsterChoices, null),
    );
  }, [settings.monsterChoices]);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  const speakCurrentPrompt = useCallback(() => {
    if (subGame === 'color') {
      void audioManager.speakBilingual(colorRound.target.feedPromptSpec, settings.languageMode);
    } else if (subGame === 'shape') {
      void audioManager.speakBilingual(shapeRound.target.findPromptSpec, settings.languageMode);
    } else {
      void audioManager.speakBilingual(
        sizeRound.askBig ? SIZE_SPEECH.askBig : SIZE_SPEECH.askSmall,
        settings.languageMode,
      );
    }
  }, [subGame, colorRound.target, shapeRound.target, sizeRound.askBig, settings.languageMode]);

  // Speak round prompt whenever round or subGame changes
  useEffect(() => {
    if (isSuspended) return;
    const id = window.setTimeout(() => {
      speakCurrentPrompt();
    }, 300);
    return () => window.clearTimeout(id);
  }, [subGame, colorRound, shapeRound, sizeRound, isSuspended, speakCurrentPrompt]);

  const switchSubGame = (next: SubGame) => {
    if (next === subGame) return;
    flowGenRef.current += 1;
    audioManager.unlock(true);
    audioManager.stopSpeech();
    audioManager.playPop(1);
    setIsBusy(false);
    setCelebrating(false);
    setFlyingId(null);
    setWobbleId(null);
    setSubGame(next);
  };

  const computeFlyDelta = (sourceEl: HTMLElement) => {
    const srcRect = sourceEl.getBoundingClientRect();
    const dstRect = targetAnchorRef.current?.getBoundingClientRect();
    if (!dstRect) return { x: 0, y: -200 };
    return {
      x: dstRect.left + dstRect.width / 2 - (srcRect.left + srcRect.width / 2),
      y: dstRect.top + dstRect.height * 0.56 - (srcRect.top + srcRect.height / 2),
    };
  };

  const handleColorTap = async (
    item: ColorItemDef,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (isSuspended || isBusy) return;
    audioManager.unlock(true);

    if (item.id === colorRound.target.id) {
      const myGen = ++flowGenRef.current;
      setFlyDelta(computeFlyDelta(e.currentTarget));
      setIsBusy(true);
      setFlyingId(item.id);
      audioManager.stopSpeech();
      audioManager.playSparkle();

      await waitMs(480);
      if (flowGenRef.current !== myGen) return;

      setCelebrating(true);
      confetti({
        particleCount: 42,
        spread: 75,
        origin: { y: 0.34 },
        colors: [item.hex, '#FFD166', '#FFFFFF', '#76CDB8'],
        disableForReducedMotion: true,
      });

      await Promise.race([
        Promise.all([
          audioManager.speakPraise(settings, media.globalPraiseSlots),
          waitMs(1400),
        ]),
        waitMs(8500),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(360);
      if (flowGenRef.current !== myGen) return;

      onRoundCompleted();
      setFlyingId(null);
      setCelebrating(false);
      setIsBusy(false);
      setColorRound((prev) =>
        pickRandomChoices(COLOR_ITEMS, settings.monsterChoices, prev.target.id as ColorId),
      );
    } else {
      const now = Date.now();
      if (now - lastWrongTapRef.current < 420) return;
      lastWrongTapRef.current = now;
      audioManager.playGentleWobble();
      setWobbleId(item.id);
      void audioManager.speakBilingualSequence(
        [item.nameSpec, colorRound.target.feedPromptSpec],
        settings.languageMode,
      );
      window.setTimeout(() => setWobbleId((c) => (c === item.id ? null : c)), 600);
    }
  };

  const handleShapeTap = async (
    item: ShapeItemDef,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (isSuspended || isBusy) return;
    audioManager.unlock(true);

    if (item.id === shapeRound.target.id) {
      const myGen = ++flowGenRef.current;
      setFlyDelta(computeFlyDelta(e.currentTarget));
      setIsBusy(true);
      setFlyingId(item.id);
      audioManager.stopSpeech();
      audioManager.playSparkle();

      await waitMs(460);
      if (flowGenRef.current !== myGen) return;

      setCelebrating(true);
      confetti({
        particleCount: 44,
        spread: 80,
        origin: { y: 0.36 },
        colors: [item.color, '#FFD166', '#FF8C94', '#76CDB8'],
        disableForReducedMotion: true,
      });

      await Promise.race([
        Promise.all([
          audioManager.speakPraise(settings, media.globalPraiseSlots),
          waitMs(1400),
        ]),
        waitMs(8500),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(360);
      if (flowGenRef.current !== myGen) return;

      onRoundCompleted();
      setFlyingId(null);
      setCelebrating(false);
      setIsBusy(false);
      setShapeRound((prev) =>
        pickRandomChoices(SHAPE_ITEMS, settings.monsterChoices, prev.target.id as ShapeId),
      );
    } else {
      const now = Date.now();
      if (now - lastWrongTapRef.current < 420) return;
      lastWrongTapRef.current = now;
      audioManager.playGentleWobble();
      setWobbleId(item.id);
      void audioManager.speakBilingualSequence(
        [item.nameSpec, shapeRound.target.findPromptSpec],
        settings.languageMode,
      );
      window.setTimeout(() => setWobbleId((c) => (c === item.id ? null : c)), 600);
    }
  };

  const handleSizeTap = async (tappedBig: boolean) => {
    if (isSuspended || isBusy) return;
    audioManager.unlock(true);
    const tappedKey = tappedBig ? 'big' : 'small';

    if (tappedBig === sizeRound.askBig) {
      const myGen = ++flowGenRef.current;
      setIsBusy(true);
      setCelebrating(true);
      setFlyingId(tappedKey);
      audioManager.stopSpeech();
      audioManager.playSparkle();

      confetti({
        particleCount: 42,
        spread: 75,
        origin: { y: 0.45 },
        colors: ['#FF8C7A', '#FFD166', '#76CDB8', '#5CA4DC'],
        disableForReducedMotion: true,
      });

      await Promise.race([
        audioManager.speakBilingual(
          tappedBig ? SIZE_SPEECH.big : SIZE_SPEECH.small,
          settings.languageMode,
        ),
        waitMs(3500),
      ]);
      if (flowGenRef.current !== myGen) return;

      await Promise.race([
        Promise.all([
          audioManager.speakPraise(settings, media.globalPraiseSlots),
          waitMs(1100),
        ]),
        waitMs(7500),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(350);
      if (flowGenRef.current !== myGen) return;

      onRoundCompleted();
      setFlyingId(null);
      setCelebrating(false);
      setIsBusy(false);
      setSizeRound((prev) => buildSizeRound(prev.subject.id));
    } else {
      const now = Date.now();
      if (now - lastWrongTapRef.current < 420) return;
      lastWrongTapRef.current = now;
      audioManager.playGentleWobble();
      setWobbleId(tappedKey);
      void audioManager.speakBilingualSequence(
        [
          tappedBig ? SIZE_SPEECH.big : SIZE_SPEECH.small,
          sizeRound.askBig ? SIZE_SPEECH.askBig : SIZE_SPEECH.askSmall,
        ],
        settings.languageMode,
      );
      window.setTimeout(() => setWobbleId((c) => (c === tappedKey ? null : c)), 600);
    }
  };

  const labelFor = (en: string, zh: string) =>
    settings.languageMode === 'en' ? en : settings.languageMode === 'zh' ? zh : `${zh} · ${en}`;

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between gap-2 py-1 sm:py-3 overflow-hidden">
      {/* Main Game Stage */}
      {subGame === 'color' && (
        <div className="flex flex-1 w-full max-w-xl flex-col items-center justify-between py-1">
          <div className="relative flex flex-col items-center">
            <AnimatePresence>
              {celebrating && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: -16 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute -top-2 z-20 flex gap-2 text-3xl"
                >
                  <span>✨</span>
                  <span>💖</span>
                  <span>⭐</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              ref={targetAnchorRef}
              onClick={() => {
                if (isBusy) return;
                audioManager.unlock(true);
                audioManager.playPop(2);
                speakCurrentPrompt();
              }}
              animate={
                celebrating
                  ? { scale: [1, 1.1, 0.96, 1.08, 1] }
                  : { y: [0, -5, 0] }
              }
              transition={
                celebrating
                  ? { duration: 0.6, repeat: 1 }
                  : { repeat: Infinity, duration: 2.5, ease: 'easeInOut' }
              }
              className="cursor-pointer select-none"
            >
              <ColorMonsterSvg
                fill={colorRound.target.hex}
                stroke={colorRound.target.strokeHex}
                mood={celebrating ? 'happy' : 'hungry'}
              />
            </motion.div>

            <button
              type="button"
              onClick={() => {
                if (isBusy) return;
                audioManager.unlock(true);
                audioManager.playPop(1);
                speakCurrentPrompt();
              }}
              style={{
                borderColor: `${colorRound.target.hex}55`,
                color: colorRound.target.strokeHex,
              }}
              className="toy-button mt-1 flex items-center gap-2 rounded-full border-2 bg-white/95 px-5 py-1.5 shadow-card"
            >
              <Volume2 className="h-5 w-5" />
              <span className="font-display text-base sm:text-lg font-bold">
                {labelFor(colorRound.target.enName, colorRound.target.zhName)}
              </span>
            </button>
          </div>

          <div
            className={`grid w-full gap-3.5 sm:gap-5 px-1 ${
              colorRound.choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {colorRound.choices.map((item) => {
              const photoUrl = media.modulePhotoUrls[item.assetId];
              const isFlying = flyingId === item.id;
              const isWobbling = wobbleId === item.id;

              return (
                <motion.button
                  key={`${colorRound.target.id}-${item.id}`}
                  type="button"
                  onClick={(e) => void handleColorTap(item, e)}
                  initial={{ scale: 0.82, opacity: 0 }}
                  animate={
                    isFlying
                      ? {
                          x: [0, flyDelta.x * 0.5, flyDelta.x],
                          y: [0, Math.min(flyDelta.y * 0.5 - 75, -130), flyDelta.y],
                          scale: [1, 1.1, 0.2],
                          opacity: [1, 1, 0],
                        }
                      : isWobbling
                        ? { x: [0, -10, 10, -6, 6, 0], rotate: [0, -4, 4, 0], opacity: 1, scale: 1 }
                        : { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }
                  }
                  transition={
                    isFlying ? { duration: 0.48, ease: 'easeInOut' } : { duration: 0.4 }
                  }
                  style={{
                    borderColor: item.hex,
                    backgroundColor: '#FFFFFF',
                  }}
                  className="toy-button flex min-h-[146px] sm:min-h-[180px] flex-col items-center justify-center gap-2 rounded-[32px] border-[5px] p-3 shadow-card-lg"
                >
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={item.enName}
                      className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl object-cover ring-4"
                      style={{ ['--tw-ring-color' as string]: item.hex }}
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: item.hex }}
                      className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full shadow-inner text-4xl sm:text-5xl"
                    >
                      <span aria-hidden="true">{item.emoji}</span>
                    </div>
                  )}
                  <span
                    style={{ color: item.strokeHex }}
                    className="font-display text-base sm:text-lg font-bold"
                  >
                    {settings.languageMode === 'en' ? item.enName : item.zhName}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {subGame === 'shape' && (
        <div className="flex flex-1 w-full max-w-xl flex-col items-center justify-between py-1">
          <div className="flex flex-col items-center gap-2 pt-2">
            <motion.div
              ref={targetAnchorRef}
              onClick={() => {
                if (isBusy) return;
                audioManager.unlock(true);
                audioManager.playPop(1);
                speakCurrentPrompt();
              }}
              animate={celebrating ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              className="relative flex h-40 w-40 sm:h-48 sm:w-48 cursor-pointer items-center justify-center rounded-[40px] border-4 border-[#EFE3CE] bg-white/90 shadow-card"
            >
              {celebrating ? (
                <motion.div
                  initial={{ scale: 0.5, rotate: -12 }}
                  animate={{ scale: 1.08, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                >
                  <ShapeGraphic
                    shape={shapeRound.target.id}
                    fill={shapeRound.target.color}
                    stroke={shapeRound.target.stroke}
                    className="h-28 w-28 sm:h-36 sm:w-36"
                  />
                </motion.div>
              ) : (
                <ShapeGraphic
                  shape={shapeRound.target.id}
                  fill="none"
                  stroke="#5E4D42"
                  dashed
                  className="h-28 w-28 sm:h-36 sm:w-36"
                />
              )}
              {celebrating && (
                <span className="pointer-events-none absolute -top-3 text-3xl">✨⭐✨</span>
              )}
            </motion.div>

            <button
              type="button"
              onClick={() => {
                if (isBusy) return;
                audioManager.unlock(true);
                audioManager.playPop(1);
                speakCurrentPrompt();
              }}
              className="toy-button flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/95 px-5 py-1.5 text-ink shadow-card"
            >
              <Volume2 className="h-5 w-5 text-[#3D9E86]" />
              <span className="font-display text-base sm:text-lg font-bold">
                {labelFor(shapeRound.target.enName, shapeRound.target.zhName)}
              </span>
            </button>
          </div>

          <div
            className={`grid w-full gap-3.5 sm:gap-5 px-1 ${
              shapeRound.choices.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {shapeRound.choices.map((item) => {
              const isFlying = flyingId === item.id;
              const isWobbling = wobbleId === item.id;
              return (
                <motion.button
                  key={`${shapeRound.target.id}-${item.id}`}
                  type="button"
                  onClick={(e) => void handleShapeTap(item, e)}
                  initial={{ scale: 0.82, opacity: 0 }}
                  animate={
                    isFlying
                      ? {
                          x: [0, flyDelta.x * 0.5, flyDelta.x],
                          y: [0, Math.min(flyDelta.y * 0.5 - 70, -120), flyDelta.y],
                          scale: [1, 1.12, 0.85],
                          opacity: [1, 1, 0],
                        }
                      : isWobbling
                        ? { x: [0, -10, 10, -6, 6, 0], opacity: 1, scale: 1 }
                        : { x: 0, y: 0, scale: 1, opacity: 1 }
                  }
                  transition={
                    isFlying ? { duration: 0.45, ease: 'easeInOut' } : { duration: 0.4 }
                  }
                  style={{
                    borderColor: `${item.color}88`,
                    backgroundColor: '#FFFFFF',
                  }}
                  className="toy-button flex min-h-[146px] sm:min-h-[176px] flex-col items-center justify-center gap-1.5 rounded-[32px] border-4 p-3 shadow-card-lg"
                >
                  <ShapeGraphic
                    shape={item.id}
                    fill={item.color}
                    stroke={item.stroke}
                    className="h-20 w-20 sm:h-24 sm:w-24"
                  />
                  <span
                    style={{ color: item.stroke }}
                    className="font-display text-base sm:text-lg font-bold"
                  >
                    {settings.languageMode === 'en' ? item.enName : item.zhName}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {subGame === 'size' && (
        <div className="flex flex-1 w-full max-w-xl flex-col items-center justify-center gap-5 py-2">
          <button
            type="button"
            onClick={() => {
              if (isBusy) return;
              audioManager.unlock(true);
              audioManager.playPop(1);
              speakCurrentPrompt();
            }}
            className="toy-button flex items-center gap-2.5 rounded-full border-2 border-[#EFE3CE] bg-white px-6 py-2.5 shadow-card"
          >
            <Volume2 className="h-6 w-6 text-[#E57A44]" />
            <span className="font-display text-xl sm:text-2xl font-bold text-ink">
              {sizeRound.askBig
                ? labelFor('Which one is BIG?', '哪一个是大大的？')
                : labelFor('Which one is SMALL?', '哪一个是小小的？')}
            </span>
          </button>

          <div className="grid w-full grid-cols-2 gap-4 sm:gap-6 px-1">
            {[sizeRound.bigOnLeft, !sizeRound.bigOnLeft].map((isBigCard, idx) => {
              const key = isBigCard ? 'big' : 'small';
              const isWinner = celebrating && flyingId === key;
              const isWobbling = wobbleId === key;
              return (
                <motion.button
                  key={`${sizeRound.subject.id}-${idx}-${sizeRound.askBig}`}
                  type="button"
                  onClick={() => void handleSizeTap(isBigCard)}
                  animate={
                    isWinner
                      ? { scale: [1, 1.16, 1.06], y: [0, -14, 0] }
                      : isWobbling
                        ? { x: [0, -10, 10, -6, 6, 0] }
                        : { scale: 1, x: 0, y: 0 }
                  }
                  transition={{ duration: 0.5 }}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderColor: isWinner ? '#F4C430' : sizeRound.subject.borderTint,
                  }}
                  className="toy-button flex min-h-[220px] sm:min-h-[260px] flex-col items-center justify-center gap-3 rounded-[36px] border-4 p-4 shadow-card-lg"
                >
                  <div
                    style={{ backgroundColor: sizeRound.subject.bgTint }}
                    className={`flex items-center justify-center rounded-full ${
                      isBigCard
                        ? 'h-36 w-36 sm:h-44 sm:w-44 text-[5.4rem] sm:text-[6.8rem]'
                        : 'h-16 w-16 sm:h-20 sm:w-20 text-4xl sm:text-5xl'
                    }`}
                  >
                    <span className="leading-none select-none" aria-hidden="true">
                      {sizeRound.subject.emoji}
                    </span>
                  </div>
                  <span className="font-display text-lg sm:text-xl font-bold text-ink-soft">
                    {isBigCard
                      ? labelFor('BIG', '大大的')
                      : labelFor('small', '小小的')}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom 3 Sub-Game Switcher Pills */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3 rounded-full border-2 border-[#EFE3CE] bg-white/90 p-1.5 shadow-card">
        {(
          [
            { id: 'color', emoji: '🎨', zh: '颜色怪兽', en: 'Colors', bg: '#FFE8D6', ring: '#F09362' },
            { id: 'shape', emoji: '⭐', zh: '找影子', en: 'Shapes', bg: '#E2F5F0', ring: '#4EB59C' },
            { id: 'size', emoji: '🐘', zh: '大和小', en: 'Big/Small', bg: '#FFF2CC', ring: '#E8B23B' },
          ] as const
        ).map((tab) => {
          const active = subGame === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchSubGame(tab.id)}
              style={{
                backgroundColor: active ? tab.bg : 'transparent',
                boxShadow: active ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-3.5 py-2 sm:px-5 font-display text-sm sm:text-base font-bold transition-all ${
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
    </div>
  );
};
