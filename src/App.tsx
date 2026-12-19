import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { TopNav } from './components/common/TopNav';
import { HomeHub } from './components/home/HomeHub';
import { AbcParkMode } from './components/modes/AbcParkMode';
import { AnimalsVehiclesMode } from './components/modes/AnimalsVehiclesMode';
import { ColorShapeSizeMode } from './components/modes/ColorShapeSizeMode';
import { CountingMode } from './components/modes/CountingMode';
import { DailyHabitsMode } from './components/modes/DailyHabitsMode';
import { EmotionsBodyMode } from './components/modes/EmotionsBodyMode';
import { MusicStampMode } from './components/modes/MusicStampMode';
import { SleepyOverlay } from './components/modes/SleepyOverlay';
import { ParentStudioModal } from './components/parent/ParentStudioModal';
import { AppStoreProvider, useAppStore } from './hooks/useAppStore';
import { useSleepTimer } from './hooks/useSleepTimer';
import { audioManager } from './services/audioManager';
import type { ModuleId, PlayMode } from './types';

const WonderParkShell: React.FC = () => {
  const { settings } = useAppStore();
  // When parent enables only 1 module, directly enter it without extra tap
  const [activeModule, setActiveModule] = useState<ModuleId | null>(() =>
    settings.enabledModules.length === 1 ? settings.enabledModules[0] : null,
  );
  const [abcSubMode, setAbcSubMode] = useState<PlayMode>('peekaboo');
  const [parentOpen, setParentOpen] = useState(false);
  const prevEnabledCountRef = useRef(settings.enabledModules.length);

  const {
    isSleepy,
    recordRoundCompleted,
    checkPendingSleep,
    resetSession,
    triggerSleepNow,
  } = useSleepTimer(settings.sleepLimit, parentOpen);

  // Unlock iOS Safari / mobile AudioContext & HTMLAudio safely on real user gestures
  useEffect(() => {
    const unlockFromGesture = () => audioManager.unlock(true);
    window.addEventListener('pointerdown', unlockFromGesture, { passive: true });
    window.addEventListener('touchstart', unlockFromGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockFromGesture);
      window.removeEventListener('touchstart', unlockFromGesture);
    };
  }, []);

  // Keep page title personalized with babyName
  useEffect(() => {
    document.title = `Wonder Park · ${settings.babyName}`;
  }, [settings.babyName]);

  // Synchronize activeModule when parent changes enabledModules in Parent Studio
  useEffect(() => {
    const enabled = settings.enabledModules;
    if (enabled.length === 1) {
      setActiveModule(enabled[0]);
    } else if (
      (activeModule !== null && !enabled.includes(activeModule)) ||
      prevEnabledCountRef.current === 1
    ) {
      setActiveModule(null);
    }
    prevEnabledCountRef.current = enabled.length;
  }, [settings.enabledModules, activeModule]);

  const handleEnterModule = (moduleId: ModuleId) => {
    audioManager.stopSpeech();
    setActiveModule(moduleId);
    checkPendingSleep();
  };

  const handleGoHome = () => {
    audioManager.stopSpeech();
    if (settings.enabledModules.length === 1) {
      setActiveModule(settings.enabledModules[0]);
    } else {
      setActiveModule(null);
    }
    checkPendingSleep();
  };

  const handleSelectAbcSubMode = (nextMode: PlayMode) => {
    audioManager.stopSpeech();
    setAbcSubMode(nextMode);
    checkPendingSleep();
  };

  const isGameSuspended = parentOpen || isSleepy;
  const showHomeButton = settings.enabledModules.length > 1;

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
        activeModule={activeModule}
        abcSubMode={abcSubMode}
        showHomeButton={showHomeButton}
        onGoHome={handleGoHome}
        onSelectAbcSubMode={handleSelectAbcSubMode}
        onOpenParentStudio={() => {
          audioManager.stopSpeech();
          setParentOpen(true);
        }}
      />

      <main className="relative z-10 flex flex-1 flex-col overflow-hidden">
        {activeModule === null && <HomeHub onEnterModule={handleEnterModule} />}

        {activeModule === 'abc' && (
          <AbcParkMode
            subMode={abcSubMode}
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'color_shape' && (
          <ColorShapeSizeMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'counting' && (
          <CountingMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'habits' && (
          <DailyHabitsMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'emotions_body' && (
          <EmotionsBodyMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'animals_vehicles' && (
          <AnimalsVehiclesMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}

        {activeModule === 'music_stamp' && (
          <MusicStampMode
            onRoundCompleted={recordRoundCompleted}
            isSuspended={isGameSuspended}
          />
        )}
      </main>

      {/* Global Sleepy Time gentle farewell overlay */}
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
    <WonderParkShell />
  </AppStoreProvider>
);

export default App;
