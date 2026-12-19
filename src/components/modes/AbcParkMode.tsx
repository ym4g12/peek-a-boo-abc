import React from 'react';
import type { PlayMode } from '../../types';
import { FeedMonsterMode } from './FeedMonsterMode';
import { PeekABooMode } from './PeekABooMode';
import { SingTapMode } from './SingTapMode';

interface AbcParkModeProps {
  subMode: PlayMode;
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

export const AbcParkMode: React.FC<AbcParkModeProps> = ({
  subMode,
  onRoundCompleted,
  isSuspended,
}) => {
  return (
    <>
      {subMode === 'peekaboo' && (
        <PeekABooMode
          onLetterCompleted={onRoundCompleted}
          isSuspended={isSuspended}
        />
      )}
      {subMode === 'monster' && (
        <FeedMonsterMode
          onLetterCompleted={onRoundCompleted}
          isSuspended={isSuspended}
        />
      )}
      {subMode === 'sing' && (
        <SingTapMode
          onLetterCompleted={onRoundCompleted}
          isSuspended={isSuspended}
        />
      )}
    </>
  );
};
