import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Volume2 } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import type { BilingualSpeechSpec } from '../../types';

interface DailyHabitsModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

type HabitScene = 'brush' | 'wash' | 'tidy';

const HABIT_SPEECH: Record<string, BilingualSpeechSpec> = {
  brush_start: {
    enAudioPath: 'modules/habits/brush_start_en.mp3',
    enText: "Let's brush little bear's teeth!",
    zhAudioPath: 'modules/habits/brush_start_zh.mp3',
    zhText: '来帮小熊刷刷牙吧！',
  },
  brush_done: {
    enAudioPath: 'modules/habits/brush_done_en.mp3',
    enText: 'Sparkly clean teeth! Yay!',
    zhAudioPath: 'modules/habits/brush_done_zh.mp3',
    zhText: '牙齿刷得白白亮亮的，真棒！',
  },
  wash_start: {
    enAudioPath: 'modules/habits/wash_start_en.mp3',
    enText: 'Tap the little germs to make bubbles!',
    zhAudioPath: 'modules/habits/wash_start_zh.mp3',
    zhText: '点一点小细菌，变成香皂泡泡吧！',
  },
  wash_rinse: {
    enAudioPath: 'modules/habits/wash_rinse_en.mp3',
    enText: 'Tap the faucet to rinse with water!',
    zhAudioPath: 'modules/habits/wash_rinse_zh.mp3',
    zhText: '点一点水龙头，把泡泡冲干净吧！',
  },
  wash_done: {
    enAudioPath: 'modules/habits/wash_done_en.mp3',
    enText: 'Clean and fresh hands!',
    zhAudioPath: 'modules/habits/wash_done_zh.mp3',
    zhText: '小手洗得香香的，真干净！',
  },
  tidy_start: {
    enAudioPath: 'modules/habits/tidy_start_en.mp3',
    enText: "Let's put the toys into the box!",
    zhAudioPath: 'modules/habits/tidy_start_zh.mp3',
    zhText: '把玩具收进收纳箱吧！',
  },
  tidy_done: {
    enAudioPath: 'modules/habits/tidy_done_en.mp3',
    enText: 'Tidy room! What a good helper!',
    zhAudioPath: 'modules/habits/tidy_done_zh.mp3',
    zhText: '房间收得真整齐，小帮手真棒！',
  },
};

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

// 6 plaque spots on bear's upper & lower teeth (normalized % within teeth area)
const INITIAL_PLAQUE = [
  { id: 't1', x: 24, y: 34, hp: 2 },
  { id: 't2', x: 50, y: 30, hp: 2 },
  { id: 't3', x: 76, y: 34, hp: 2 },
  { id: 'b1', x: 28, y: 70, hp: 2 },
  { id: 'b2', x: 52, y: 74, hp: 2 },
  { id: 'b3', x: 74, y: 70, hp: 2 },
];

// 5 cute cartoon germs on two little hands (% coordinates inside stage)
const INITIAL_GERMS = [
  { id: 'g1', x: 24, y: 34, color: '#7BB661', face: '👾' },
  { id: 'g2', x: 38, y: 58, color: '#9D79D6', face: '🦠' },
  { id: 'g3', x: 64, y: 32, color: '#E88B5A', face: '👾' },
  { id: 'g4', x: 78, y: 50, color: '#61B6A5', face: '🦠' },
  { id: 'g5', x: 54, y: 66, color: '#E0799E', face: '👾' },
];

// 4 big scattered toys on bedroom floor
const INITIAL_TOYS = [
  { id: 'car', emoji: '🚗', labelZh: '小车', labelEn: 'Car', left: '10%', top: '12%' },
  { id: 'blocks', emoji: '🧱', labelZh: '积木', labelEn: 'Blocks', left: '66%', top: '10%' },
  { id: 'bear', emoji: '🧸', labelZh: '小熊', labelEn: 'Bear', left: '14%', top: '44%' },
  { id: 'ball', emoji: '⚽', labelZh: '皮球', labelEn: 'Ball', left: '68%', top: '42%' },
];

interface FoamBubble {
  id: number;
  x: number;
  y: number;
  size: number;
}

export const DailyHabitsMode: React.FC<DailyHabitsModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [scene, setScene] = useState<HabitScene>('brush');

  // Brush Teeth state
  const [plaque, setPlaque] = useState(() => INITIAL_PLAQUE.map((p) => ({ ...p })));
  const [brushPos, setBrushPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const [foam, setFoam] = useState<FoamBubble[]>([]);
  const [brushDone, setBrushDone] = useState(false);

  // Wash Hands state
  const [poppedGerms, setPoppedGerms] = useState<string[]>([]);
  const [rinsing, setRinsing] = useState(false);
  const [washDone, setWashDone] = useState(false);

  // Tidy Up state
  const [tidiedIds, setTidiedIds] = useState<string[]>([]);
  const [tidyDone, setTidyDone] = useState(false);

  const mouthAreaRef = useRef<HTMLDivElement | null>(null);
  const lastSwishRef = useRef(0);
  const foamIdRef = useRef(1);
  const flowGenRef = useRef(0);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  // Announce scene prompt on entry/switch
  useEffect(() => {
    if (isSuspended) return;
    const key =
      scene === 'brush' ? 'brush_start' : scene === 'wash' ? 'wash_start' : 'tidy_start';
    const id = window.setTimeout(() => {
      void audioManager.speakBilingual(HABIT_SPEECH[key], settings.languageMode);
    }, 300);
    return () => window.clearTimeout(id);
  }, [scene, isSuspended, settings.languageMode]);

  const resetSceneState = (targetScene: HabitScene) => {
    flowGenRef.current += 1;
    setPlaque(INITIAL_PLAQUE.map((p) => ({ ...p })));
    setFoam([]);
    setBrushDone(false);
    setBrushPos({ x: 50, y: 50, active: false });
    setPoppedGerms([]);
    setRinsing(false);
    setWashDone(false);
    setTidiedIds([]);
    setTidyDone(false);
    setScene(targetScene);
  };

  const celebrateHabitSuccess = async (doneSpeechKey: 'brush_done' | 'wash_done' | 'tidy_done') => {
    const myGen = ++flowGenRef.current;
    audioManager.playSparkle();
    confetti({
      particleCount: 52,
      spread: 85,
      origin: { y: 0.45 },
      colors: ['#76CDB8', '#FFD166', '#FF8C94', '#5CA4DC', '#A6E3D4'],
      disableForReducedMotion: true,
    });

    await Promise.race([
      audioManager.speakBilingual(HABIT_SPEECH[doneSpeechKey], settings.languageMode),
      waitMs(4500),
    ]);
    if (flowGenRef.current !== myGen) return;

    await waitMs(220);
    if (flowGenRef.current !== myGen) return;

    await Promise.race([
      Promise.all([
        audioManager.speakPraise(settings, media.globalPraiseSlots),
        waitMs(1300),
      ]),
      waitMs(8000),
    ]);
    if (flowGenRef.current !== myGen) return;

    onRoundCompleted();
  };

  // ---------------- Brush Teeth interaction (swipe OR tap!) ----------------
  const scrubAtClientPoint = (clientX: number, clientY: number) => {
    if (isSuspended || brushDone) return;
    const rect = mouthAreaRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(5, Math.min(95, ((clientY - rect.top) / rect.height) * 100));
    setBrushPos({ x: xPct, y: yPct, active: true });

    const now = Date.now();
    if (now - lastSwishRef.current < 130) return;
    lastSwishRef.current = now;

    audioManager.unlock(true);
    audioManager.playBrushSwish();

    // Spawn cute foam bubble
    const newBubble: FoamBubble = {
      id: foamIdRef.current++,
      x: xPct + (Math.random() * 10 - 5),
      y: yPct + (Math.random() * 10 - 5),
      size: 16 + Math.random() * 14,
    };
    setFoam((prev) => [...prev.slice(-14), newBubble]);

    // Reduce hp on nearby plaque spots (generous radius so 2.5yo toddlers easily hit!)
    setPlaque((prev) => {
      let cleanedAny = false;
      const next = prev.map((spot) => {
        if (spot.hp <= 0) return spot;
        const dist = Math.hypot(spot.x - xPct, spot.y - yPct);
        if (dist <= 28) {
          cleanedAny = true;
          return { ...spot, hp: spot.hp - 1 };
        }
        return spot;
      });
      // If toddler tapped anywhere in mouth without hitting exact radius, still help clean 1 spot!
      if (!cleanedAny) {
        const firstDirty = next.findIndex((s) => s.hp > 0);
        if (firstDirty >= 0) {
          next[firstDirty] = { ...next[firstDirty], hp: next[firstDirty].hp - 1 };
        }
      }
      const allClean = next.every((s) => s.hp <= 0);
      if (allClean) {
        setBrushDone(true);
        void celebrateHabitSuccess('brush_done');
      }
      return next;
    });
  };

  // ---------------- Wash Hands interaction ----------------
  const handleGermTap = (germId: string) => {
    if (isSuspended || washDone || rinsing || poppedGerms.includes(germId)) return;
    audioManager.unlock(true);
    audioManager.playBubblePop();

    const next = [...poppedGerms, germId];
    setPoppedGerms(next);

    if (next.length === INITIAL_GERMS.length) {
      window.setTimeout(() => {
        void audioManager.speakBilingual(HABIT_SPEECH.wash_rinse, settings.languageMode);
      }, 280);
    }
  };

  const handleFaucetTap = async () => {
    if (isSuspended || rinsing || washDone) return;
    const myGen = ++flowGenRef.current;
    audioManager.unlock(true);
    audioManager.stopSpeech();
    audioManager.playWaterSplash();
    setRinsing(true);

    await waitMs(1150);
    if (flowGenRef.current !== myGen) return;

    setRinsing(false);
    setWashDone(true);
    void celebrateHabitSuccess('wash_done');
  };

  // ---------------- Tidy Up interaction ----------------
  const handleToyTap = (toyId: string, idx: number) => {
    if (isSuspended || tidyDone || tidiedIds.includes(toyId)) return;
    audioManager.unlock(true);
    audioManager.playXylophone(idx * 2);

    const next = [...tidiedIds, toyId];
    setTidiedIds(next);

    if (next.length === INITIAL_TOYS.length) {
      setTidyDone(true);
      window.setTimeout(() => {
        void celebrateHabitSuccess('tidy_done');
      }, 520);
    }
  };

  const allGermsBubbled = poppedGerms.length === INITIAL_GERMS.length;
  const remainingSpots = plaque.filter((s) => s.hp > 0).length;

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between gap-2 py-1 sm:py-3 overflow-hidden">
      {/* ===================== SCENE 1: BRUSH TEETH ===================== */}
      {scene === 'brush' && (
        <div className="flex flex-1 w-full max-w-lg flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock(true);
              void audioManager.speakBilingual(HABIT_SPEECH.brush_start, settings.languageMode);
            }}
            className="toy-button flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/95 px-5 py-1.5 shadow-card"
          >
            <Volume2 className="h-5 w-5 text-[#569F6E]" />
            <span className="font-display text-base sm:text-lg font-bold text-ink">
              {brushDone
                ? settings.languageMode === 'en'
                  ? 'Sparkly Clean Teeth! ✨'
                  : '小熊牙齿亮晶晶啦！✨'
                : settings.languageMode === 'en'
                  ? 'Swipe or tap teeth to brush!'
                  : `左右划一划或点一点刷牙（还剩 ${remainingSpots} 处）`}
            </span>
          </button>

          {/* Giant Friendly Bear Face with Interactive Mouth */}
          <div className="relative flex flex-col items-center justify-center">
            <svg viewBox="0 0 300 280" className="h-72 w-72 sm:h-80 sm:w-80 drop-shadow-lg" fill="none">
              {/* Bear ears */}
              <circle cx="64" cy="64" r="36" fill="#C98D5B" stroke="#9B663B" strokeWidth="5" />
              <circle cx="64" cy="64" r="20" fill="#F2C6A0" />
              <circle cx="236" cy="64" r="36" fill="#C98D5B" stroke="#9B663B" strokeWidth="5" />
              <circle cx="236" cy="64" r="20" fill="#F2C6A0" />
              {/* Bear head */}
              <ellipse cx="150" cy="150" rx="116" ry="108" fill="#D99B66" stroke="#9B663B" strokeWidth="5" />
              {/* Eyes */}
              {brushDone ? (
                <g>
                  <path d="M92 104 Q106 88 120 104" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
                  <path d="M180 104 Q194 88 208 104" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <circle cx="106" cy="100" r="12" fill="#4A3B32" />
                  <circle cx="102" cy="96" r="4" fill="#FFFFFF" />
                  <circle cx="194" cy="100" r="12" fill="#4A3B32" />
                  <circle cx="190" cy="96" r="4" fill="#FFFFFF" />
                </g>
              )}
              {/* Rosy cheeks */}
              <ellipse cx="74" cy="134" rx="16" ry="10" fill="#FF9E9E" opacity="0.6" />
              <ellipse cx="226" cy="134" rx="16" ry="10" fill="#FF9E9E" opacity="0.6" />
              {/* Cream muzzle */}
              <ellipse cx="150" cy="176" rx="84" ry="66" fill="#FCEBD6" />
              {/* Cute bear nose */}
              <ellipse cx="150" cy="126" rx="18" ry="12" fill="#5C3D2E" />
              <ellipse cx="145" cy="122" rx="5" ry="3" fill="#9E7B68" />
            </svg>

            {/* Interactive Open Mouth + Teeth Overlay */}
            <div
              ref={mouthAreaRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubAtClientPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pressure > 0) {
                  scrubAtClientPoint(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => setBrushPos((p) => ({ ...p, active: false }))}
              style={{ touchAction: 'none' }}
              className="absolute bottom-[34px] sm:bottom-[40px] h-[108px] w-[166px] sm:h-[120px] sm:w-[184px] cursor-pointer overflow-hidden rounded-[44px] border-4 border-[#9B663B] bg-[#7D3C45] shadow-inner select-none"
            >
              {/* Upper teeth row */}
              <div className="flex w-full justify-around px-2 pt-0.5">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-9 sm:h-10 w-8 sm:w-9 rounded-b-xl border-2 border-[#E6DFD5] bg-white shadow-sm"
                  />
                ))}
              </div>
              {/* Tongue */}
              <div className="mx-auto mt-1 h-6 w-24 rounded-full bg-[#F28492]/80" />
              {/* Lower teeth row */}
              <div className="absolute bottom-0.5 left-0 flex w-full justify-around px-2">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-9 sm:h-10 w-8 sm:w-9 rounded-t-xl border-2 border-[#E6DFD5] bg-white shadow-sm"
                  />
                ))}
              </div>

              {/* Pale yellow plaque spots */}
              {plaque.map(
                (spot) =>
                  spot.hp > 0 && (
                    <motion.div
                      key={spot.id}
                      animate={{ scale: spot.hp === 2 ? 1 : 0.68, opacity: spot.hp === 2 ? 0.92 : 0.6 }}
                      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-6 w-7 rounded-full bg-[#EAD37B] blur-[1px]"
                    />
                  ),
              )}

              {/* Toothpaste bubbles */}
              {!brushDone &&
                foam.map((b) => (
                  <motion.span
                    key={b.id}
                    initial={{ scale: 0.4, opacity: 0.9 }}
                    animate={{ scale: 1.15, opacity: 0 }}
                    transition={{ duration: 0.7 }}
                    style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.size, height: b.size }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#BFE8F7] bg-white/90"
                  />
                ))}

              {/* Sparkles when completely clean! */}
              {brushDone && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: [1, 1.15, 1] }}
                  transition={{ repeat: Infinity, duration: 1.4 }}
                  className="pointer-events-none absolute inset-0 flex items-center justify-around text-2xl sm:text-3xl"
                >
                  <span>✨</span>
                  <span>🌟</span>
                  <span>✨</span>
                </motion.div>
              )}

              {/* Following Toothbrush */}
              {!brushDone && (
                <motion.div
                  animate={{
                    left: `${brushPos.x}%`,
                    top: `${brushPos.y}%`,
                    rotate: brushPos.active ? [-16, 16, -16] : -10,
                  }}
                  transition={{ duration: 0.16 }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-4xl sm:text-5xl drop-shadow"
                >
                  🪥
                </motion.div>
              )}
            </div>
          </div>

          {brushDone && (
            <button
              type="button"
              onClick={() => resetSceneState('brush')}
              className="toy-button flex items-center gap-2 rounded-full bg-[#569F6E] px-6 py-2.5 font-display text-lg font-bold text-white shadow-toy-btn border-4 border-white"
            >
              <RotateCcw className="h-5 w-5" />
              <span>{settings.languageMode === 'en' ? 'Brush Again!' : '再刷一次'}</span>
            </button>
          )}
        </div>
      )}

      {/* ===================== SCENE 2: WASH HANDS ===================== */}
      {scene === 'wash' && (
        <div className="flex flex-1 w-full max-w-lg flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock(true);
              void audioManager.speakBilingual(
                allGermsBubbled ? HABIT_SPEECH.wash_rinse : HABIT_SPEECH.wash_start,
                settings.languageMode,
              );
            }}
            className="toy-button flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/95 px-5 py-1.5 shadow-card"
          >
            <Volume2 className="h-5 w-5 text-[#4A89C7]" />
            <span className="font-display text-base sm:text-lg font-bold text-ink">
              {washDone
                ? settings.languageMode === 'en'
                  ? 'Clean & Fresh Hands! ✨'
                  : '小手香香真干净！✨'
                : allGermsBubbled
                  ? settings.languageMode === 'en'
                    ? 'Tap the faucet to rinse!'
                    : '点水龙头冲走泡泡吧！'
                  : settings.languageMode === 'en'
                    ? 'Tap the germs to pop bubbles!'
                    : '点一点小细菌变成泡泡！'}
            </span>
          </button>

          {/* Cute Two Hands Canvas */}
          <div className="relative flex h-64 w-full max-w-sm sm:h-72 items-center justify-center rounded-[40px] border-4 border-[#CBE3F7] bg-[#F2F9FF] shadow-card-lg overflow-hidden">
            {/* Water stream animation during rinse */}
            <AnimatePresence>
              {rinsing && (
                <motion.div
                  initial={{ y: -220, opacity: 0.9 }}
                  animate={{ y: 260, opacity: [0.95, 0.9, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1, ease: 'easeIn' }}
                  className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-around text-5xl"
                >
                  <span>💧</span>
                  <span>🌊</span>
                  <span>💧</span>
                  <span>🌊</span>
                  <span>💧</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Two friendly cartoon hands SVG */}
            <svg viewBox="0 0 320 220" className="h-56 w-80 select-none" fill="none">
              {/* Left hand */}
              <g fill="#FFD8BA" stroke="#D9A37C" strokeWidth="4.5" strokeLinejoin="round">
                <rect x="44" y="42" width="18" height="62" rx="9" />
                <rect x="65" y="28" width="18" height="72" rx="9" />
                <rect x="86" y="34" width="18" height="68" rx="9" />
                <rect x="107" y="48" width="17" height="58" rx="8.5" />
                <rect x="26" y="88" width="24" height="17" rx="8.5" transform="rotate(-24 26 88)" />
                <rect x="42" y="86" width="82" height="84" rx="34" />
              </g>
              {/* Right hand */}
              <g fill="#FFD8BA" stroke="#D9A37C" strokeWidth="4.5" strokeLinejoin="round">
                <rect x="196" y="48" width="17" height="58" rx="8.5" />
                <rect x="216" y="34" width="18" height="68" rx="9" />
                <rect x="237" y="28" width="18" height="72" rx="9" />
                <rect x="258" y="42" width="18" height="62" rx="9" />
                <rect x="270" y="78" width="24" height="17" rx="8.5" transform="rotate(24 270 78)" />
                <rect x="196" y="86" width="82" height="84" rx="34" />
              </g>
            </svg>

            {/* Germs -> Colorful Soap Bubbles */}
            {!washDone &&
              INITIAL_GERMS.map((germ) => {
                const isBubble = poppedGerms.includes(germ.id);
                return (
                  <motion.button
                    key={germ.id}
                    type="button"
                    onClick={() => handleGermTap(germ.id)}
                    animate={
                      rinsing
                        ? { y: 140, opacity: 0, scale: 0.4 }
                        : isBubble
                          ? { scale: [0.6, 1.2, 1], y: [0, -6, 0] }
                          : { scale: [1, 1.08, 1], rotate: [-6, 6, -6] }
                    }
                    transition={
                      rinsing
                        ? { duration: 0.85 }
                        : { repeat: Infinity, duration: isBubble ? 2.2 : 1.8 }
                    }
                    style={{ left: `${germ.x}%`, top: `${germ.y}%` }}
                    className="absolute z-20 -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                  >
                    {isBubble ? (
                      <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-4 border-[#8CCBF5] bg-white/85 text-2xl shadow-md">
                        🫧
                      </div>
                    ) : (
                      <div
                        style={{ backgroundColor: germ.color }}
                        className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-4 border-white text-3xl shadow-card"
                      >
                        {germ.face}
                      </div>
                    )}
                  </motion.button>
                );
              })}

            {washDone && (
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                className="pointer-events-none absolute inset-0 flex items-center justify-around text-4xl"
              >
                <span>✨</span>
                <span>🌸</span>
                <span>✨</span>
              </motion.div>
            )}
          </div>

          {/* Big Faucet Rinse Button (appears when all germs are turned into bubbles) */}
          <div className="flex h-16 items-center justify-center">
            {allGermsBubbled && !washDone && (
              <motion.button
                type="button"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: [1, 1.07, 1], opacity: 1 }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                onClick={() => void handleFaucetTap()}
                className="toy-button flex items-center gap-2.5 rounded-full border-4 border-white bg-[#4A90E2] px-8 py-3 font-display text-xl font-bold text-white shadow-toy-btn"
              >
                <span className="text-2xl">🚰</span>
                <span>{settings.languageMode === 'en' ? 'Rinse with Water!' : '打开水龙头冲冲水！'}</span>
              </motion.button>
            )}
            {washDone && (
              <button
                type="button"
                onClick={() => resetSceneState('wash')}
                className="toy-button flex items-center gap-2 rounded-full border-4 border-white bg-[#4A90E2] px-6 py-2.5 font-display text-lg font-bold text-white shadow-toy-btn"
              >
                <RotateCcw className="h-5 w-5" />
                <span>{settings.languageMode === 'en' ? 'Wash Again!' : '再洗一次'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===================== SCENE 3: TIDY UP TOYS ===================== */}
      {scene === 'tidy' && (
        <div className="flex flex-1 w-full max-w-lg flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock(true);
              void audioManager.speakBilingual(HABIT_SPEECH.tidy_start, settings.languageMode);
            }}
            className="toy-button flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/95 px-5 py-1.5 shadow-card"
          >
            <Volume2 className="h-5 w-5 text-[#E57A44]" />
            <span className="font-display text-base sm:text-lg font-bold text-ink">
              {tidyDone
                ? settings.languageMode === 'en'
                  ? 'Tidy Room! Good Helper! ✨'
                  : '房间真整齐，小帮手真棒！✨'
                : settings.languageMode === 'en'
                  ? `Tap toys to tidy up (${tidiedIds.length} / ${INITIAL_TOYS.length})`
                  : `点一点把玩具收进箱子（${tidiedIds.length} / ${INITIAL_TOYS.length}）`}
            </span>
          </button>

          {/* Cozy Room Floor + Open Toy Box */}
          <div className="relative h-72 w-full max-w-md sm:h-80 rounded-[40px] border-4 border-[#EFE3CE] bg-gradient-to-b from-[#FFFDF7] to-[#FCEFD9] shadow-card-lg overflow-hidden">
            {/* Scattered toys flying into box when tapped */}
            {INITIAL_TOYS.map((toy, idx) => {
              const inBox = tidiedIds.includes(toy.id);
              return (
                <motion.button
                  key={toy.id}
                  type="button"
                  onClick={() => handleToyTap(toy.id, idx)}
                  style={{ left: toy.left, top: toy.top }}
                  animate={
                    inBox
                      ? {
                          left: '40%',
                          top: '68%',
                          scale: [1, 1.15, 0.35],
                          opacity: [1, 1, 0],
                          rotate: [0, -18, 24],
                        }
                      : { scale: 1, opacity: 1, rotate: [0, -3, 3, 0] }
                  }
                  transition={
                    inBox
                      ? { duration: 0.55, ease: 'easeInOut' }
                      : { repeat: Infinity, duration: 2.8 + idx * 0.3 }
                  }
                  className="toy-button absolute z-20 flex h-20 w-20 sm:h-24 sm:w-24 flex-col items-center justify-center rounded-[26px] border-4 border-white bg-white/90 shadow-card"
                >
                  <span className="text-5xl sm:text-6xl leading-none select-none">{toy.emoji}</span>
                </motion.button>
              );
            })}

            {/* Room Sparkles when clean */}
            {tidyDone && (
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: [1, 1.12, 1] }}
                transition={{ repeat: Infinity, duration: 1.8 }}
                className="pointer-events-none absolute inset-x-0 top-12 flex justify-around text-4xl"
              >
                <span>✨</span>
                <span>🌟</span>
                <span>✨</span>
              </motion.div>
            )}

            {/* Open Wooden Toy Storage Box at Bottom Center */}
            <motion.div
              animate={tidiedIds.length > 0 ? { scale: [1, 1.05, 1] } : { scale: 1 }}
              key={tidiedIds.length}
              transition={{ duration: 0.3 }}
              className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 flex h-24 w-48 sm:h-28 sm:w-56 flex-col items-center justify-end rounded-[28px] border-4 border-[#C7894E] bg-[#EAA968] pb-2.5 shadow-card"
            >
              <div className="absolute -top-3 inset-x-2 h-6 rounded-full border-4 border-[#C7894E] bg-[#B37239]" />
              <div className="relative z-10 flex gap-1 text-2xl">
                {tidiedIds.map((id) => {
                  const found = INITIAL_TOYS.find((t) => t.id === id);
                  return <span key={id}>{found?.emoji}</span>;
                })}
              </div>
              <span className="font-display text-sm font-bold text-white drop-shadow-sm">
                {settings.languageMode === 'en' ? 'Toy Box' : '玩具收纳箱'}
              </span>
            </motion.div>
          </div>

          {tidyDone && (
            <button
              type="button"
              onClick={() => resetSceneState('tidy')}
              className="toy-button flex items-center gap-2 rounded-full border-4 border-white bg-[#E57A44] px-6 py-2.5 font-display text-lg font-bold text-white shadow-toy-btn"
            >
              <RotateCcw className="h-5 w-5" />
              <span>{settings.languageMode === 'en' ? 'Tidy Again!' : '再收一次'}</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom 3 Big Scene Switcher Icons */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3 rounded-full border-2 border-[#EFE3CE] bg-white/90 p-1.5 shadow-card">
        {(
          [
            { id: 'brush', emoji: '🪥', zh: '刷牙', en: 'Brush', bg: '#E7F5EC', ring: '#569F6E' },
            { id: 'wash', emoji: '🫧', zh: '洗手', en: 'Wash', bg: '#E6F2FC', ring: '#4A89C7' },
            { id: 'tidy', emoji: '🧸', zh: '收玩具', en: 'Tidy Up', bg: '#FFEFE2', ring: '#E57A44' },
          ] as const
        ).map((tab) => {
          const active = scene === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioManager.unlock(true);
                audioManager.stopSpeech();
                audioManager.playPop(1);
                resetSceneState(tab.id);
              }}
              style={{
                backgroundColor: active ? tab.bg : 'transparent',
                boxShadow: active ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-4 py-2 sm:px-5 font-display text-sm sm:text-base font-bold transition-all ${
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
