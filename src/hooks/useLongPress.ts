import { useCallback, useEffect, useRef, useState } from 'react';

interface UseLongPressOptions {
  durationMs?: number;
  onComplete: () => void;
}

export function useLongPress({ durationMs = 3000, onComplete }: UseLongPressOptions) {
  const [progress, setProgress] = useState(0);
  const [isPressing, setIsPressing] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cancel = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPressing(false);
    setProgress(0);
  }, []);

  const start = useCallback(() => {
    cancel();
    completedRef.current = false;
    setIsPressing(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        if (!completedRef.current) {
          completedRef.current = true;
          setIsPressing(false);
          setProgress(0);
          onCompleteRef.current();
        }
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [cancel, durationMs]);

  useEffect(() => cancel, [cancel]);

  return {
    progress,
    isPressing,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        e.preventDefault();
        start();
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}
