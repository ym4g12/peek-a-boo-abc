import { createStore, del, get, keys, set } from 'idb-keyval';
import { ALL_LETTERS, DEFAULT_SETTINGS } from '../data/defaults';
import type { AppSettings, LetterId } from '../types';

const SETTINGS_KEY = 'peekaboo_abc_settings_v1';
const mediaStore = createStore('peekaboo-abc-media-db', 'parent-media');

export const photoKey = (letter: LetterId) => `photo:${letter}`;
export const wordAudioKey = (letter: LetterId) => `audio_word:${letter}`;
export const letterPraiseKey = (letter: LetterId) => `audio_praise:${letter}`;
export const globalPraiseKey = (slotId: string) => `audio_global_praise:${slotId}`;

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, unlockedLetters: [...DEFAULT_SETTINGS.unlockedLetters], customWords: {} };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;

    const validSet = new Set<string>(ALL_LETTERS);
    const unlocked = Array.isArray(parsed.unlockedLetters)
      ? parsed.unlockedLetters.filter((l): l is LetterId => typeof l === 'string' && validSet.has(l))
      : [...DEFAULT_SETTINGS.unlockedLetters];

    const customWords: Partial<Record<LetterId, string>> = {};
    if (parsed.customWords && typeof parsed.customWords === 'object') {
      for (const [k, v] of Object.entries(parsed.customWords)) {
        if (validSet.has(k) && typeof v === 'string' && v.trim()) {
          customWords[k as LetterId] = v.trim();
        }
      }
    }

    return {
      babyName:
        typeof parsed.babyName === 'string' && parsed.babyName.trim()
          ? parsed.babyName.trim()
          : DEFAULT_SETTINGS.babyName,
      unlockedLetters: unlocked.length > 0 ? unlocked : [...DEFAULT_SETTINGS.unlockedLetters],
      monsterChoices: parsed.monsterChoices === 3 ? 3 : 2,
      sleepLimit:
        parsed.sleepLimit === '3min' ||
        parsed.sleepLimit === '5min' ||
        parsed.sleepLimit === '8min' ||
        parsed.sleepLimit === '6letters' ||
        parsed.sleepLimit === 'unlimited'
          ? parsed.sleepLimit
          : DEFAULT_SETTINGS.sleepLimit,
      customWords,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, unlockedLetters: [...DEFAULT_SETTINGS.unlockedLetters], customWords: {} };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode issues gracefully
  }
}

export async function getMediaBlob(key: string): Promise<Blob | undefined> {
  try {
    return await get<Blob>(key, mediaStore);
  } catch {
    return undefined;
  }
}

export async function setMediaBlob(key: string, blob: Blob): Promise<void> {
  await set(key, blob, mediaStore);
}

export async function deleteMediaBlob(key: string): Promise<void> {
  await del(key, mediaStore);
}

export async function listMediaKeys(): Promise<string[]> {
  try {
    const all = await keys(mediaStore);
    return all.filter((k): k is string => typeof k === 'string');
  } catch {
    return [];
  }
}
