import lettersJson from './letters.json';
import type { LetterDefinition, LetterId } from '../types';

export const LETTERS: LetterDefinition[] = lettersJson as LetterDefinition[];

export const LETTERS_MAP: Record<LetterId, LetterDefinition> = LETTERS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LetterId, LetterDefinition>,
);

/**
 * Returns the active display word for a letter, preferring parent's custom word.
 */
export function getDisplayWord(
  letterId: LetterId,
  customWords: Partial<Record<LetterId, string>>,
): string {
  const custom = customWords[letterId]?.trim();
  return custom || LETTERS_MAP[letterId].word;
}

/**
 * Returns the active display phrase for a letter, reflecting custom words if changed.
 */
export function getDisplayPhrase(
  letterId: LetterId,
  customWords: Partial<Record<LetterId, string>>,
): string {
  const def = LETTERS_MAP[letterId];
  const custom = customWords[letterId]?.trim();
  if (!custom || custom.toLowerCase() === def.word.toLowerCase()) {
    return def.phrase;
  }
  return `${def.upper}! ${def.lower}-${def.lower}-${custom}!`;
}
