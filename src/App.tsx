import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { TopNav } from './components/common/TopNav';
import { FeedMonsterMode } from './components/modes/FeedMonsterMode';
import { PeekABooMode } from './components/modes/PeekABooMode';
import { SingTapMode } from './components/modes/SingTapMode';
import { SleepyOverlay } from './components/modes/SleepyOverlay';
import { ParentStudioModal } from './components/parent/ParentStudioModal';
import { AppStoreProvider, useAppStore } from './hooks/useAppStore';
import { useSleepTimer } from './hooks/useSleepTimer';
import { audioManager } from './services/audioManager';
import type { PlayMode } from './types';

const PeekABooShell: React.FC = () => {
  const { settings } = useAppStore();
  const [mode, setMode] = useState<PlayMode>('peekaboo');
  const [parentOpen, setParentOpen] = useState(false);

  const {
    isSleepy,
    recordLetterCompleted,
    checkPendingSleep,
    resetSession,
    triggerSleepNow,
  } = useSleepTimer(settings.sleepLimit, parentOpen);

  // Unlock iOS Safari AudioContext on very first touch/click anywhere
  useEffect(() => {
    const unlockOnce = () => audioManager.unlock();
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
    };
  }, []);

  // Keep page title personalized with babyName
  useEffect(() => {
    document.title = `Peek-a-Boo ABC · ${settings.babyName}`;
  }, [settings.babyName]);

  const handleSelectMode = (nextMode: PlayMode) => {
    audioManager.stopSpeech();
    setMode(nextMode);
    checkPendingSleep();
  };

  const isGameSuspended = parentOpen || isSleepy;

  return (
    <div className="storybook-bg relative flex h-full w-full flex-col overflow-hidden">
      {/* Subtle decorative corner storybook clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full bg-[#FFE9C7]/55 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-12 h-52 w-52 rounded-full bg-[#FFD8CE]/45 blur-2xl"
      />

      <TopNav
        activeMode={mode}
        onSelectMode={handleSelectMode}
        onOpenParentStudio={() => {
          audioManager.stopSpeech();
          setParentOpen(true);
        }}
      />

      <main className="relative z-10 flex flex-1 flex-col overflow-hidden">
        {mode === 'peekaboo' && (
          <PeekABooMode
            onLetterCompleted={recordLetterCompleted}
            isSuspended={isGameSuspended}
          />
        )}
        {mode === 'monster' && (
          <FeedMonsterMode
            onLetterCompleted={recordLetterCompleted}
            isSuspended={isGameSuspended}
          />
        )}
        {mode === 'sing' && (
          <SingTapMode
            onLetterCompleted={recordLetterCompleted}
            isSuspended={isGameSuspended}
          />
        )}
      </main>

      {/* Mechanism 4: Sleepy Time gentle farewell overlay */}
      <AnimatePresence>
        {isSleepy && <SleepyOverlay onParentWakeUp={resetSession} />}
      </AnimatePresence>

      {/* Parent Studio (long-press 3s hidden entry) */}
      {parentOpen && (
        <ParentStudioModal
          onClose={() => setParentOpen(false)}
          onResetSleepTimer={resetSession}
          onPreviewSleepy={triggerSleepNow}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <AppStoreProvider>
    <PeekABooShell />
  </AppStoreProvider>
);

export default App;
