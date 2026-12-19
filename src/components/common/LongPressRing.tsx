import React from 'react';
import { useLongPress } from '../../hooks/useLongPress';

interface LongPressRingProps {
  onUnlock: () => void;
  durationMs?: number;
  size?: number;
  strokeColor?: string;
  className?: string;
  title?: string;
  children: React.ReactNode;
}

export const LongPressRing: React.FC<LongPressRingProps> = ({
  onUnlock,
  durationMs = 3000,
  size = 44,
  strokeColor = '#D98A4E',
  className = '',
  title = '长按 3 秒进入',
  children,
}) => {
  const { progress, isPressing, handlers } = useLongPress({
    durationMs,
    onComplete: onUnlock,
  });

  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      {...handlers}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center rounded-full select-none transition-transform ${
        isPressing ? 'scale-110' : 'scale-100'
      } ${className}`}
    >
      <svg
        width={size}
        height={size}
        className="pointer-events-none absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isPressing ? 'rgba(74, 59, 50, 0.14)' : 'transparent'}
          strokeWidth={strokeWidth}
        />
        {progress > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>
      <span className="relative z-10 flex items-center justify-center">{children}</span>
    </button>
  );
};
