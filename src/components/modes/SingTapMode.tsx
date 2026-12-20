import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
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
  durationMs: number;
}

/**
 * Gentle, slow toddler-paced ABC melody (classic Twinkle/Alphabet tune in C major).
 * Uses the original child voice (letters/{a..z}_name.mp3) + original music box,
 * while awaiting each letter's voice completion so NO letter is ever cut off early.
 */
const ABC_MELODY: SongStep[] = [
  // A B C D E F G
  { letter: 'A', midi: 60, durationMs: 920 },
  { letter: 'B', midi: 60, durationMs: 920 },
  { letter: 'C', midi: 67, durationMs: 920 },
  { letter: 'D', midi: 67, durationMs: 920 },
  { letter: 'E', midi: 69, durationMs: 920 },
  { letter: 'F', midi: 69, durationMs: 920 },
  { letter: 'G', midi: 67, durationMs: 1450 },
  // H I J K L M N O P
  { letter: 'H', midi: 65, durationMs: 920 },
  { letter: 'I', midi: 65, durationMs: 920 },
  { letter: 'J', midi: 64, durationMs: 920 },
  { letter: 'K', midi: 64, durationMs: 920 },
  { letter: 'L', midi: 62, durationMs: 680 },
  { letter: 'M', midi: 62, durationMs: 680 },
  { letter: 'N', midi: 62, durationMs: 680 },
  { letter: 'O', midi: 62, durationMs: 680 },
  { letter: 'P', midi: 60, durationMs: 1450 },
  // Q R S
  { letter: 'Q', midi: 67, durationMs: 920 },
  { letter: 'R', midi: 67, durationMs: 920 },
  { letter: 'S', midi: 65, durationMs: 1400 },
  // T U V
  { letter: 'T', midi: 64, durationMs: 920 },
  { letter: 'U', midi: 64, durationMs: 920 },
  { letter: 'V', midi: 62, durationMs: 1400 },
  // W X
  { letter: 'W', midi: 67, durationMs: 1050 },
  { letter: 'X', midi: 65, durationMs: 1350 },
  // Y Z
  { letter: 'Y', midi: 64, durationMs: 1050 },
  { letter: 'Z', midi: 60, durationMs: 1700 },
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

  // Gentle ABC song scheduler: original music box + original child voice,
  // awaiting letter voice completion so letters never cut off mid-pronunciation.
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
      audioManager.playMusicBoxMidi(step.midi, 0.2, 0.85);

      if (voiceEnabled) {
        const finished = await audioManager.speakLetterName(step.letter);
        if (aborted || !finished) return;
      }

      const elapsed = performance.now() - startedAt;
      const waitDuration = Math.max(voiceEnabled ? 80 : 0, step.durationMs - elapsed);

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

      {/* Alphabet progress ribbon (compact warm dots/letters) */}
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

      {/* Center giant dancing letter */}
      <div className="pointer-events-none relative z-20 flex flex-1 flex-col items-center justify-center">
        <motion.div
          key={currentStep.letter}
          initial={{ scale: 0.65, rotate: -6, opacity: 0.4 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 16 }}
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: `${def.color}66`,
          }}
          className="flex h-60 w-60 sm:h-72 sm:w-72 flex-col items-center justify-center rounded-[52px] border-[6px] shadow-card-lg"
        >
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
          ✨ Tap anywhere to make music! ✨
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
          aria-label={voiceEnabled ? 'Music box only' : 'Enable voice'}
          className={`toy-button flex h-14 items-center gap-2 rounded-full border-4 border-white px-5 font-display text-base font-bold shadow-card ${
            voiceEnabled
              ? 'bg-[#6EC6CA] text-white'
              : 'bg-white/90 text-ink-soft'
          }`}
        >
          {voiceEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          <span>{voiceEnabled ? '唱读 + 八音盒' : '纯八音盒'}</span>
        </button>
      </div>
    </div>
  );
};
