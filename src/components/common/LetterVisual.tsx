import React from 'react';
import { getDisplayWord, LETTERS_MAP } from '../../data/letters';
import type { LetterId } from '../../types';

interface LetterVisualProps {
  letter: LetterId;
  photoUrl?: string;
  customWords: Partial<Record<LetterId, string>>;
  size?: 'md' | 'lg';
}

/** Custom storybook smiling Shark SVG for Michael's favorite animal! */
const FriendlySharkSvg: React.FC<{ className?: string }> = ({ className = 'w-28 h-28' }) => (
  <svg viewBox="0 0 160 160" className={className} fill="none" aria-hidden="true">
    {/* Soft ocean wave bubbles */}
    <circle cx="28" cy="40" r="7" fill="#B5E3F7" opacity="0.8" />
    <circle cx="134" cy="34" r="5" fill="#B5E3F7" opacity="0.85" />
    <circle cx="140" cy="52" r="3.5" fill="#B5E3F7" opacity="0.7" />
    {/* Dorsal fin */}
    <path
      d="M78 24 C66 44, 62 56, 62 66 L102 64 C94 46, 86 30, 78 24 Z"
      fill="#4C8EC4"
      stroke="#366E9C"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    {/* Tail fin */}
    <path
      d="M124 88 L150 66 C148 84, 145 96, 150 114 L124 98 Z"
      fill="#4C8EC4"
      stroke="#366E9C"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    {/* Chubby friendly body */}
    <ellipse
      cx="76"
      cy="92"
      rx="56"
      ry="38"
      fill="#5CA4DC"
      stroke="#366E9C"
      strokeWidth="4"
    />
    {/* Cream belly */}
    <path
      d="M28 102 C44 124, 96 126, 122 104 C104 114, 52 114, 28 102 Z"
      fill="#F5FAFE"
    />
    {/* Little side flipper */}
    <path
      d="M74 106 C64 122, 68 134, 82 132 C88 124, 90 114, 88 106 Z"
      fill="#4C8EC4"
      stroke="#366E9C"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    {/* Cute sparkling eye */}
    <circle cx="48" cy="80" r="8" fill="#2A3B4C" />
    <circle cx="45.5" cy="77.5" r="3" fill="#FFFFFF" />
    {/* Rosy cheek */}
    <ellipse cx="62" cy="92" rx="7" ry="4.5" fill="#F8A8B8" opacity="0.7" />
    {/* Big happy smile */}
    <path
      d="M32 96 Q46 110 62 98"
      stroke="#2A3B4C"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
    />
    {/* Tiny cute rounded teeth */}
    <path d="M41 101 L44 105 L47 102" fill="#FFFFFF" />
    <path d="M50 102 L53 106 L56 101" fill="#FFFFFF" />
  </svg>
);

export const LetterVisual: React.FC<LetterVisualProps> = ({
  letter,
  photoUrl,
  customWords,
  size = 'lg',
}) => {
  const def = LETTERS_MAP[letter];
  const displayWord = getDisplayWord(letter, customWords);
  const isCustomWord = displayWord.toLowerCase() !== def.word.toLowerCase();

  if (photoUrl) {
    return (
      <div
        className={`polaroid-frame rounded-[26px] p-2.5 pb-4 -rotate-1 transition-transform ${
          size === 'lg' ? 'w-44 sm:w-52' : 'w-32 sm:w-36'
        }`}
      >
        <div className="aspect-square w-full overflow-hidden rounded-[18px] bg-cream-deep">
          <img
            src={photoUrl}
            alt={displayWord}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>
        <p
          className="mt-2.5 text-center font-display font-bold tracking-wide truncate"
          style={{
            color: def.color,
            fontSize: size === 'lg' ? '1.35rem' : '1.05rem',
          }}
        >
          {displayWord}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className={`flex items-center justify-center rounded-full shadow-inner animate-float ${
          size === 'lg'
            ? 'h-36 w-36 sm:h-44 sm:w-44'
            : 'h-24 w-24 sm:h-28 sm:w-28'
        }`}
        style={{
          backgroundColor: def.bgTint,
          border: `5px solid ${def.color}33`,
        }}
      >
        {letter === 'S' && !isCustomWord ? (
          <FriendlySharkSvg
            className={size === 'lg' ? 'h-28 w-28 sm:h-36 sm:w-36' : 'h-20 w-20'}
          />
        ) : (
          <span
            role="img"
            aria-label={displayWord}
            className={
              size === 'lg'
                ? 'text-[4.8rem] sm:text-[5.8rem] leading-none'
                : 'text-[3.2rem] sm:text-[3.8rem] leading-none'
            }
          >
            {def.emoji}
          </span>
        )}
      </div>
      <span
        className="mt-2 font-display font-bold tracking-wide"
        style={{
          color: def.color,
          fontSize: size === 'lg' ? 'clamp(1.6rem, 4.5vw, 2.2rem)' : '1.25rem',
        }}
      >
        {displayWord}
      </span>
    </div>
  );
};
