import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { ALL_LETTERS } from '../../data/defaults';
import { LETTERS_MAP } from '../../data/letters';
import { audioManager } from '../../services/audioManager';
import type { LetterId } from '../../types';

interface SingTapModeProps {
  onLetterCompleted: () => void;
  isSuspended: boolean;
}

interface SongStep {
  letter: LetterId;
  midi: number;
  chordMidis: number[];
  /** Minimum musical beat duration; actual step always waits until vocal finishes! */
  minBeatMs: number;
  noteSec: number;
  /** Visual pitch height 0..5 (C..A) for melodic dance lift */
  pitchStep: number;
}

// Warm C-major triad harmonies (lower octave accompaniment)
const CHORD_C = [48, 52, 55];
const CHORD_F = [48, 53, 57];
const CHORD_G = [47, 50, 55];

/**
 * Melodic toddler-paced ABC Song (classic C-major Twinkle tune with full chords).
 * Scheduler awaits full vocal playback on every step so NO letter is ever cut off!
 */
const ABC_MELODY: SongStep[] = [
  // A B C D E F G
  { letter: 'A', midi: 60, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 0 },
  { letter: 'B', midi: 60, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 0 },
  { letter: 'C', midi: 67, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 4 },
  { letter: 'D', midi: 67, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 4 },
  { letter: 'E', midi: 69, chordMidis: CHORD_F, minBeatMs: 820, noteSec: 0.85, pitchStep: 5 },
  { letter: 'F', midi: 69, chordMidis: CHORD_F, minBeatMs: 820, noteSec: 0.85, pitchStep: 5 },
  { letter: 'G', midi: 67, chordMidis: CHORD_C, minBeatMs: 1320, noteSec: 1.3, pitchStep: 4 },
  // H I J K L M N O P
  { letter: 'H', midi: 65, chordMidis: CHORD_F, minBeatMs: 820, noteSec: 0.85, pitchStep: 3 },
  { letter: 'I', midi: 65, chordMidis: CHORD_F, minBeatMs: 820, noteSec: 0.85, pitchStep: 3 },
  { letter: 'J', midi: 64, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 2 },
  { letter: 'K', midi: 64, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 2 },
  { letter: 'L', midi: 62, chordMidis: CHORD_G, minBeatMs: 560, noteSec: 0.6, pitchStep: 1 },
  { letter: 'M', midi: 62, chordMidis: CHORD_G, minBeatMs: 560, noteSec: 0.6, pitchStep: 1 },
  { letter: 'N', midi: 62, chordMidis: CHORD_G, minBeatMs: 560, noteSec: 0.6, pitchStep: 1 },
  { letter: 'O', midi: 62, chordMidis: CHORD_G, minBeatMs: 560, noteSec: 0.6, pitchStep: 1 },
  { letter: 'P', midi: 60, chordMidis: CHORD_C, minBeatMs: 1320, noteSec: 1.3, pitchStep: 0 },
  // Q R S
  { letter: 'Q', midi: 67, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 4 },
  { letter: 'R', midi: 67, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 4 },
  { letter: 'S', midi: 65, chordMidis: CHORD_F, minBeatMs: 1280, noteSec: 1.25, pitchStep: 3 },
  // T U V
  { letter: 'T', midi: 64, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 2 },
  { letter: 'U', midi: 64, chordMidis: CHORD_C, minBeatMs: 820, noteSec: 0.85, pitchStep: 2 },
  { letter: 'V', midi: 62, chordMidis: CHORD_G, minBeatMs: 1280, noteSec: 1.25, pitchStep: 1 },
  // W X
  { letter: 'W', midi: 67, chordMidis: CHORD_C, minBeatMs: 960, noteSec: 1.0, pitchStep: 4 },
  { letter: 'X', midi: 65, chordMidis: CHORD_F, minBeatMs: 1240, noteSec: 1.2, pitchStep: 3 },
  // Y Z
  { letter: 'Y', midi: 64, chordMidis: CHORD_G, minBeatMs: 960, noteSec: 1.0, pitchStep: 2 },
  { letter: 'Z', midi: 60, chordMidis: CHORD_C, minBeatMs: 1550, noteSec: 1.5, pitchStep: 0 },
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  kind: 'ring' | 'symbol';
  symbol?: string;
}

const RAINBOW_COLORS = [
  '#FF8C7A',
  '#FFD166',
  '#76CDB8',
  '#6CA8E0',
  '#C496E6',
  '#F8A8C0',
  '#96D68B',
];
const SYMBOLS = ['♪', '♫', '★', '✦', '♡'];

export const SingTapMode: React.FC<SingTapModeProps> = ({
  onLetterCompleted,
  isSuspended,
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const noteCounterRef = useRef(0);

  const currentStep = ABC_MELODY[stepIdx % ABC_MELODY.length];
  const def = LETTERS_MAP[currentStep.letter];

  // Lightweight 60fps canvas animation for toddler screen-pat rainbow rings & notes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.kind === 'ring' ? 0.022 : 0.017;
        if (p.kind === 'ring') {
          p.radius += (p.maxRadius - p.radius) * 0.14;
        }
        if (p.alpha > 0.02) {
          alive.push(p);
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          if (p.kind === 'ring') {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 6;
            ctx.stroke();
          } else {
            ctx.fillStyle = p.color;
            ctx.font = `bold ${Math.round(p.radius)}px Fredoka, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.symbol ?? '♪', p.x, p.y);
          }
          ctx.restore();
        }
      }
      particlesRef.current = alive;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Preload upcoming vocal clips ahead of time for zero-jitter mobile playback
  useEffect(() => {
    const upcoming: LetterId[] = [];
    for (let offset = 0; offset < 6; offset += 1) {
      upcoming.push(ABC_MELODY[(stepIdx + offset) % ABC_MELODY.length].letter);
    }
    audioManager.preloadSingLetters(upcoming);
  }, [stepIdx]);

  // Melodic ABC song scheduler: ALWAYS awaits vocal completion so NO letter is ever cut off!
  useEffect(() => {
    if (!isPlaying || isSuspended) {
      audioManager.stopSpeech();
      return;
    }

    let aborted = false;
    let nextTimer: number | null = null;
    const step = ABC_MELODY[stepIdx % ABC_MELODY.length];

    const runStep = async () => {
      const startedAt = performance.now();
      const { cancelled } = await audioManager.playSungLetter(
        step.letter,
        step.midi,
        step.chordMidis,
        step.noteSec,
        voiceEnabled,
      );
      if (aborted || cancelled) return;

      const elapsed = performance.now() - startedAt;
      // Ensure at least the musical beat duration AND a small clean breath after vocal finishes
      const minGapAfterVoice = voiceEnabled ? 110 : 0;
      const waitDuration = Math.max(minGapAfterVoice, step.minBeatMs - elapsed);

      nextTimer = window.setTimeout(() => {
        if (aborted) return;
        setStepIdx((prev) => {
          const next = (prev + 1) % ABC_MELODY.length;
          if (next === 7 || next === 16 || next === 0) {
            onLetterCompleted();
          }
          return next;
        });
      }, waitDuration);
    };

    void runStep();

    return () => {
      aborted = true;
      if (nextTimer !== null) {
        window.clearTimeout(nextTimer);
      }
      audioManager.stopSpeech();
    };
  }, [isPlaying, isSuspended, stepIdx, voiceEnabled, onLetterCompleted]);

  const spawnTapMagic = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const baseColor =
      RAINBOW_COLORS[noteCounterRef.current % RAINBOW_COLORS.length];

    particlesRef.current.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 14,
      maxRadius: 96,
      color: baseColor,
      alpha: 0.95,
      kind: 'ring',
    });
    particlesRef.current.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 8,
      maxRadius: 56,
      color: RAINBOW_COLORS[(noteCounterRef.current + 2) % RAINBOW_COLORS.length],
      alpha: 0.85,
      kind: 'ring',
    });

    for (let i = 0; i < 4; i += 1) {
      const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.8;
      const speed = 1.6 + Math.random() * 2.2;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        radius: 26 + Math.random() * 14,
        maxRadius: 40,
        color: RAINBOW_COLORS[(noteCounterRef.current + i) % RAINBOW_COLORS.length],
        alpha: 1,
        kind: 'symbol',
        symbol: SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      });
    }

    audioManager.unlock(true);
    audioManager.playXylophone(noteCounterRef.current);
    noteCounterRef.current += 1;
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSuspended) return;
    spawnTapMagic(e.clientX, e.clientY);
  };

  // Gentle vertical lift matching the musical pitch height (C4 low -> A4 high)
  const melodicLiftY = -currentStep.pitchStep * 4;

  return (
    <div
      onPointerDown={handleStagePointerDown}
      className="safe-x safe-bottom relative flex flex-1 flex-col items-center justify-between overflow-hidden py-2 sm:py-4"
    >
      {/* Full-bleed touch rainbow particle canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      />

      {/* Alphabet progress ribbon */}
      <div className="relative z-20 flex flex-wrap justify-center gap-1 sm:gap-1.5 max-w-xl px-1">
        {ALL_LETTERS.map((l, idx) => {
          const isCurrent = l === currentStep.letter;
          const letterDef = LETTERS_MAP[l];
          return (
            <button
              key={l}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                spawnTapMagic(e.clientX, e.clientY);
                setStepIdx(idx);
              }}
              style={{
                backgroundColor: isCurrent ? letterDef.color : 'rgba(255,255,255,0.75)',
                color: isCurrent ? '#FFFFFF' : '#7D6A5C',
              }}
              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full font-display text-xs sm:text-sm font-bold transition-transform ${
                isCurrent ? 'scale-125 shadow-md' : 'opacity-75'
              }`}
            >
              {l}
            </button>
          );
        })}
      </div>

      {/* Center giant dancing melodic letter */}
      <div className="pointer-events-none relative z-20 flex flex-1 flex-col items-center justify-center">
        <motion.div
          key={currentStep.letter}
          initial={{ scale: 0.72, rotate: -5, opacity: 0.5, y: 12 }}
          animate={{ scale: 1, rotate: 0, opacity: 1, y: melodicLiftY }}
          transition={{ type: 'spring', stiffness: 310, damping: 16 }}
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: `${def.color}66`,
          }}
          className="relative flex h-60 w-60 sm:h-72 sm:w-72 flex-col items-center justify-center rounded-[52px] border-[6px] shadow-card-lg"
        >
          {/* Floating melodic music badge */}
          <span
            style={{ backgroundColor: def.bgTint, color: def.color }}
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full"
          >
            <Music className="h-5 w-5" />
          </span>

          <div
            className="flex items-baseline gap-2 font-display font-bold leading-none"
            style={{
              color: def.color,
              fontSize: 'clamp(4.8rem, 18vw, 6.8rem)',
            }}
          >
            <span>{def.upper}</span>
            <span className="text-[0.82em] opacity-85">{def.lower}</span>
          </div>
          <span className="mt-2 text-5xl sm:text-6xl leading-none" aria-hidden="true">
            {def.emoji}
          </span>
        </motion.div>

        <p className="mt-4 rounded-full bg-white/80 px-5 py-1.5 font-display text-base sm:text-lg font-semibold text-ink-soft shadow-sm">
          ✨ 拍拍屏幕，一起唱字母歌！ ✨
        </p>
      </div>

      {/* Simple bottom Play/Pause + Voice toggle */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="relative z-20 flex items-center gap-4 pb-1"
      >
        <button
          type="button"
          onClick={() => {
            audioManager.unlock(true);
            audioManager.playPop(1);
            setIsPlaying((p) => !p);
          }}
          aria-label={isPlaying ? 'Pause song' : 'Play song'}
          className="toy-button flex h-16 w-16 sm:h-[72px] sm:w-[72px] items-center justify-center rounded-full bg-[#F2B544] text-white shadow-toy-btn border-4 border-white"
        >
          {isPlaying ? (
            <Pause className="h-8 w-8" fill="currentColor" />
          ) : (
            <Play className="h-8 w-8 translate-x-0.5" fill="currentColor" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            audioManager.unlock(true);
            audioManager.playPop(2);
            setVoiceEnabled((v) => !v);
          }}
          aria-label={voiceEnabled ? 'Melody only' : 'Enable singing voice'}
          className={`toy-button flex h-14 items-center gap-2 rounded-full border-4 border-white px-5 font-display text-base font-bold shadow-card ${
            voiceEnabled
              ? 'bg-[#6EC6CA] text-white'
              : 'bg-white/90 text-ink-soft'
          }`}
        >
          {voiceEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          <span>{voiceEnabled ? '旋律唱读' : '纯旋律伴奏'}</span>
        </button>
      </div>
    </div>
  );
};
