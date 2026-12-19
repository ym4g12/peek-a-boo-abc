import { useCallback, useEffect, useRef, useState } from 'react';
import type { SleepLimit } from '../types';

function limitToSeconds(limit: SleepLimit): number | null {
  switch (limit) {
    case '3min':
      return 3 * 60;
    case '5min':
      return 5 * 60;
    case '8min':
      return 8 * 60;
    default:
      return null;
  }
}

export function useSleepTimer(sleepLimit: SleepLimit, isPaused: boolean) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [completedRounds, setCompletedRounds] = useState(0);
  const [isSleepy, setIsSleepy] = useState(false);

  const pendingSleepRef = useRef(false);
  const limitSeconds = limitToSeconds(sleepLimit);

  // Tick elapsed seconds while playing (paused during Parent Studio or Sleepy Time)
  useEffect(() => {
    if (isPaused || isSleepy || limitSeconds === null) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= limitSeconds) {
          pendingSleepRef.current = true;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPaused, isSleepy, limitSeconds]);

  // If time limit reached and user hasn't finished a turn within 12s, still gently trigger
  useEffect(() => {
    if (isPaused || isSleepy || limitSeconds === null) return;
    if (elapsedSeconds >= limitSeconds) {
      pendingSleepRef.current = true;
      const safety = window.setTimeout(() => {
        if (pendingSleepRef.current) {
          setIsSleepy(true);
        }
      }, 12000);
      return () => window.clearTimeout(safety);
    }
  }, [elapsedSeconds, isPaused, isSleepy, limitSeconds]);

  /**
   * Called by any game module right when an interaction/round completes.
   * Ensures Sleepy Time triggers smoothly AFTER finishing the current turn!
   */
  const recordRoundCompleted = useCallback(() => {
    if (isSleepy || sleepLimit === 'unlimited') return;

    setCompletedRounds((prev) => {
      const next = prev + 1;
      if (sleepLimit === '6letters' && next >= 6) {
        pendingSleepRef.current = true;
        window.setTimeout(() => setIsSleepy(true), 600);
      } else if (pendingSleepRef.current) {
        window.setTimeout(() => setIsSleepy(true), 450);
      }
      return next;
    });
  }, [isSleepy, sleepLimit]);

  const checkPendingSleep = useCallback(() => {
    if (!isSleepy && pendingSleepRef.current) {
      setIsSleepy(true);
    }
  }, [isSleepy]);

  const resetSession = useCallback(() => {
    pendingSleepRef.current = false;
    setElapsedSeconds(0);
    setCompletedRounds(0);
    setIsSleepy(false);
  }, []);

  const triggerSleepNow = useCallback(() => {
    pendingSleepRef.current = true;
    setIsSleepy(true);
  }, []);

  return {
    isSleepy,
    elapsedSeconds,
    completedLetters: completedRounds,
    completedRounds,
    recordLetterCompleted: recordRoundCompleted,
    recordRoundCompleted,
    checkPendingSleep,
    resetSession,
    triggerSleepNow,
  };
}
