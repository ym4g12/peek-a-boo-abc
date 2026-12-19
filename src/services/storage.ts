import { createStore, del, get, keys, set } from 'idb-keyval';
import {
  ALL_LETTERS,
  DEFAULT_COUNTING_MAX,
  DEFAULT_ENABLED_MODULES,
  DEFAULT_LANGUAGE_MODE,
  DEFAULT_SETTINGS,
  MAX_HOME_MODULES,
} from '../data/defaults';
import { ALL_MODULE_IDS } from '../data/modules';
import type {
  AppSettings,
  CustomAssetCategory,
  LetterId,
  ModuleId,
} from '../types';

const SETTINGS_KEY = 'peekaboo_abc_settings_v1';
const mediaStore = createStore('peekaboo-abc-media-db', 'parent-media');

export const MODULE_PHOTO_PREFIX = 'asset_photo:';
export const MODULE_AUDIO_PREFIX = 'asset_audio:';

export const photoKey = (letter: LetterId) => `photo:${letter}`;
export const wordAudioKey = (letter: LetterId) => `audio_word:${letter}`;
export const letterPraiseKey = (letter: LetterId) => `audio_praise:${letter}`;
export const globalPraiseKey = (slotId: string) => `audio_global_praise:${slotId}`;

export const moduleAssetId = (category: CustomAssetCategory, itemId: string) =>
  `${category}:${itemId}`;
export const modulePhotoKey = (assetId: string) => `${MODULE_PHOTO_PREFIX}${assetId}`;
export const moduleAudioKey = (assetId: string) => `${MODULE_AUDIO_PREFIX}${assetId}`;

export function normalizeSettings(parsed: Partial<AppSettings> | null | undefined): AppSettings {
  if (!parsed || typeof parsed !== 'object') {
    return {
      ...DEFAULT_SETTINGS,
      unlockedLetters: [...DEFAULT_SETTINGS.unlockedLetters],
      customWords: {},
      enabledModules: [...DEFAULT_ENABLED_MODULES],
    };
  }

  const validLetterSet = new Set<string>(ALL_LETTERS);
  const unlocked = Array.isArray(parsed.unlockedLetters)
    ? parsed.unlockedLetters.filter((l): l is LetterId => typeof l === 'string' && validLetterSet.has(l))
    : [...DEFAULT_SETTINGS.unlockedLetters];

  const customWords: Partial<Record<LetterId, string>> = {};
  if (parsed.customWords && typeof parsed.customWords === 'object') {
    for (const [k, v] of Object.entries(parsed.customWords)) {
      if (validLetterSet.has(k) && typeof v === 'string' && v.trim()) {
        customWords[k as LetterId] = v.trim();
      }
    }
  }

  const validModuleSet = new Set<string>(ALL_MODULE_IDS);
  const enabledModules: ModuleId[] = [];
  if (Array.isArray(parsed.enabledModules)) {
    for (const m of parsed.enabledModules) {
      if (
        typeof m === 'string' &&
        validModuleSet.has(m) &&
        !enabledModules.includes(m as ModuleId) &&
        enabledModules.length < MAX_HOME_MODULES
      ) {
        enabledModules.push(m as ModuleId);
      }
    }
  }

  const languageMode =
    parsed.languageMode === 'en' ||
    parsed.languageMode === 'bilingual' ||
    parsed.languageMode === 'zh'
      ? parsed.languageMode
      : DEFAULT_LANGUAGE_MODE;

  const countingMax =
    parsed.countingMax === 3 || parsed.countingMax === 5
      ? parsed.countingMax
      : DEFAULT_COUNTING_MAX;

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
    enabledModules:
      enabledModules.length > 0 ? enabledModules : [...DEFAULT_ENABLED_MODULES],
    languageMode,
    countingMax,
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return normalizeSettings(null);
    return normalizeSettings(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return normalizeSettings(null);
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
