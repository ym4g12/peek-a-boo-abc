import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ALL_LETTERS, GLOBAL_PRAISE_SLOTS, MAX_HOME_MODULES } from '../data/defaults';
import { ALL_MODULE_IDS } from '../data/modules';
import {
  deleteMediaBlob,
  getMediaBlob,
  globalPraiseKey,
  letterPraiseKey,
  listMediaKeys,
  loadSettings,
  MODULE_AUDIO_PREFIX,
  MODULE_PHOTO_PREFIX,
  moduleAudioKey,
  modulePhotoKey,
  normalizeSettings,
  photoKey,
  saveSettings,
  setMediaBlob,
  wordAudioKey,
} from '../services/storage';
import type { AppSettings, LetterId, MediaRegistry, ModuleId } from '../types';

export type ToggleModuleResult = {
  ok: boolean;
  reason?: 'max' | 'min';
};

interface AppStoreContextValue {
  settings: AppSettings;
  media: MediaRegistry;
  isMediaLoaded: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleHomeModule: (moduleId: ModuleId) => ToggleModuleResult;
  toggleLetter: (letter: LetterId) => void;
  setUnlockedLetters: (letters: LetterId[]) => void;
  setCustomWord: (letter: LetterId, word: string) => void;
  saveLetterPhoto: (letter: LetterId, blob: Blob) => Promise<void>;
  removeLetterPhoto: (letter: LetterId) => Promise<void>;
  saveLetterWordAudio: (letter: LetterId, blob: Blob) => Promise<void>;
  removeLetterWordAudio: (letter: LetterId) => Promise<void>;
  saveLetterPraiseAudio: (letter: LetterId, blob: Blob) => Promise<void>;
  removeLetterPraiseAudio: (letter: LetterId) => Promise<void>;
  saveGlobalPraiseAudio: (slotId: string, blob: Blob) => Promise<void>;
  removeGlobalPraiseAudio: (slotId: string) => Promise<void>;
  saveModulePhoto: (assetId: string, blob: Blob) => Promise<void>;
  removeModulePhoto: (assetId: string) => Promise<void>;
  saveModuleAudio: (assetId: string, blob: Blob) => Promise<void>;
  removeModuleAudio: (assetId: string) => Promise<void>;
  reloadFromBackup: (nextSettings: AppSettings) => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

const EMPTY_MEDIA: MediaRegistry = {
  photoUrls: {},
  wordAudioLetters: [],
  letterPraiseLetters: [],
  globalPraiseSlots: [],
  modulePhotoUrls: {},
  moduleAudioKeys: [],
};

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [media, setMedia] = useState<MediaRegistry>(EMPTY_MEDIA);
  const [isMediaLoaded, setIsMediaLoaded] = useState(false);

  const photoUrlsRef = useRef<Partial<Record<LetterId, string>>>({});
  const modulePhotoUrlsRef = useRef<Record<string, string>>({});

  const revokeAllPhotos = useCallback(() => {
    for (const url of Object.values(photoUrlsRef.current)) {
      if (url) URL.revokeObjectURL(url);
    }
    photoUrlsRef.current = {};

    for (const url of Object.values(modulePhotoUrlsRef.current)) {
      if (url) URL.revokeObjectURL(url);
    }
    modulePhotoUrlsRef.current = {};
  }, []);

  const hydrateMedia = useCallback(async () => {
    revokeAllPhotos();
    const keys = await listMediaKeys();
    const keySet = new Set(keys);

    const nextPhotoUrls: Partial<Record<LetterId, string>> = {};
    const wordAudioLetters: LetterId[] = [];
    const letterPraiseLetters: LetterId[] = [];
    const globalPraiseSlots: string[] = [];
    const nextModulePhotoUrls: Record<string, string> = {};
    const nextModuleAudioKeys: string[] = [];

    for (const letter of ALL_LETTERS) {
      if (keySet.has(photoKey(letter))) {
        const blob = await getMediaBlob(photoKey(letter));
        if (blob) {
          nextPhotoUrls[letter] = URL.createObjectURL(blob);
        }
      }
      if (keySet.has(wordAudioKey(letter))) {
        wordAudioLetters.push(letter);
      }
      if (keySet.has(letterPraiseKey(letter))) {
        letterPraiseLetters.push(letter);
      }
    }

    for (const slot of GLOBAL_PRAISE_SLOTS) {
      if (keySet.has(globalPraiseKey(slot.id))) {
        globalPraiseSlots.push(slot.id);
      }
    }

    for (const key of keys) {
      if (key.startsWith(MODULE_PHOTO_PREFIX)) {
        const assetId = key.slice(MODULE_PHOTO_PREFIX.length);
        const blob = await getMediaBlob(key);
        if (blob) {
          nextModulePhotoUrls[assetId] = URL.createObjectURL(blob);
        }
      } else if (key.startsWith(MODULE_AUDIO_PREFIX)) {
        const assetId = key.slice(MODULE_AUDIO_PREFIX.length);
        nextModuleAudioKeys.push(assetId);
      }
    }

    photoUrlsRef.current = nextPhotoUrls;
    modulePhotoUrlsRef.current = nextModulePhotoUrls;

    setMedia({
      photoUrls: nextPhotoUrls,
      wordAudioLetters,
      letterPraiseLetters,
      globalPraiseSlots,
      modulePhotoUrls: nextModulePhotoUrls,
      moduleAudioKeys: nextModuleAudioKeys,
    });
    setIsMediaLoaded(true);
  }, [revokeAllPhotos]);

  useEffect(() => {
    void hydrateMedia();
    return () => revokeAllPhotos();
  }, [hydrateMedia, revokeAllPhotos]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = normalizeSettings({ ...prev, ...patch });
      saveSettings(next);
      return next;
    });
  }, []);

  const toggleHomeModule = useCallback(
    (moduleId: ModuleId): ToggleModuleResult => {
      const exists = settings.enabledModules.includes(moduleId);
      if (exists && settings.enabledModules.length <= 1) {
        return { ok: false, reason: 'min' };
      }
      if (!exists && settings.enabledModules.length >= MAX_HOME_MODULES) {
        return { ok: false, reason: 'max' };
      }

      setSettings((prev) => {
        const currentlyOn = prev.enabledModules.includes(moduleId);
        if (currentlyOn && prev.enabledModules.length <= 1) return prev;
        if (!currentlyOn && prev.enabledModules.length >= MAX_HOME_MODULES) return prev;

        const nextEnabled = currentlyOn
          ? prev.enabledModules.filter((id) => id !== moduleId)
          : ALL_MODULE_IDS.filter(
              (id) => id === moduleId || prev.enabledModules.includes(id),
            );
        const next: AppSettings = { ...prev, enabledModules: nextEnabled };
        saveSettings(next);
        return next;
      });
      return { ok: true };
    },
    [settings.enabledModules],
  );

  const toggleLetter = useCallback((letter: LetterId) => {
    setSettings((prev) => {
      const exists = prev.unlockedLetters.includes(letter);
      if (exists && prev.unlockedLetters.length <= 1) {
        return prev; // Always keep at least 1 letter enabled
      }
      const nextList = exists
        ? prev.unlockedLetters.filter((l) => l !== letter)
        : ALL_LETTERS.filter((l) => l === letter || prev.unlockedLetters.includes(l));
      const next = { ...prev, unlockedLetters: nextList };
      saveSettings(next);
      return next;
    });
  }, []);

  const setUnlockedLetters = useCallback((letters: LetterId[]) => {
    if (letters.length === 0) return;
    setSettings((prev) => {
      const next = { ...prev, unlockedLetters: [...letters] };
      saveSettings(next);
      return next;
    });
  }, []);

  const setCustomWord = useCallback((letter: LetterId, word: string) => {
    setSettings((prev) => {
      const nextCustom = { ...prev.customWords };
      const trimmed = word.trim();
      if (trimmed) {
        nextCustom[letter] = trimmed;
      } else {
        delete nextCustom[letter];
      }
      const next = { ...prev, customWords: nextCustom };
      saveSettings(next);
      return next;
    });
  }, []);

  const saveLetterPhoto = useCallback(async (letter: LetterId, blob: Blob) => {
    await setMediaBlob(photoKey(letter), blob);
    const prevUrl = photoUrlsRef.current[letter];
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const nextUrl = URL.createObjectURL(blob);
    photoUrlsRef.current = { ...photoUrlsRef.current, [letter]: nextUrl };
    setMedia((prev) => ({
      ...prev,
      photoUrls: { ...prev.photoUrls, [letter]: nextUrl },
    }));
  }, []);

  const removeLetterPhoto = useCallback(async (letter: LetterId) => {
    await deleteMediaBlob(photoKey(letter));
    const prevUrl = photoUrlsRef.current[letter];
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const nextMap = { ...photoUrlsRef.current };
    delete nextMap[letter];
    photoUrlsRef.current = nextMap;
    setMedia((prev) => {
      const copy = { ...prev.photoUrls };
      delete copy[letter];
      return { ...prev, photoUrls: copy };
    });
  }, []);

  const saveLetterWordAudio = useCallback(async (letter: LetterId, blob: Blob) => {
    await setMediaBlob(wordAudioKey(letter), blob);
    setMedia((prev) => ({
      ...prev,
      wordAudioLetters: prev.wordAudioLetters.includes(letter)
        ? prev.wordAudioLetters
        : [...prev.wordAudioLetters, letter],
    }));
  }, []);

  const removeLetterWordAudio = useCallback(async (letter: LetterId) => {
    await deleteMediaBlob(wordAudioKey(letter));
    setMedia((prev) => ({
      ...prev,
      wordAudioLetters: prev.wordAudioLetters.filter((l) => l !== letter),
    }));
  }, []);

  const saveLetterPraiseAudio = useCallback(async (letter: LetterId, blob: Blob) => {
    await setMediaBlob(letterPraiseKey(letter), blob);
    setMedia((prev) => ({
      ...prev,
      letterPraiseLetters: prev.letterPraiseLetters.includes(letter)
        ? prev.letterPraiseLetters
        : [...prev.letterPraiseLetters, letter],
    }));
  }, []);

  const removeLetterPraiseAudio = useCallback(async (letter: LetterId) => {
    await deleteMediaBlob(letterPraiseKey(letter));
    setMedia((prev) => ({
      ...prev,
      letterPraiseLetters: prev.letterPraiseLetters.filter((l) => l !== letter),
    }));
  }, []);

  const saveGlobalPraiseAudio = useCallback(async (slotId: string, blob: Blob) => {
    await setMediaBlob(globalPraiseKey(slotId), blob);
    setMedia((prev) => ({
      ...prev,
      globalPraiseSlots: prev.globalPraiseSlots.includes(slotId)
        ? prev.globalPraiseSlots
        : [...prev.globalPraiseSlots, slotId],
    }));
  }, []);

  const removeGlobalPraiseAudio = useCallback(async (slotId: string) => {
    await deleteMediaBlob(globalPraiseKey(slotId));
    setMedia((prev) => ({
      ...prev,
      globalPraiseSlots: prev.globalPraiseSlots.filter((id) => id !== slotId),
    }));
  }, []);

  const saveModulePhoto = useCallback(async (assetId: string, blob: Blob) => {
    await setMediaBlob(modulePhotoKey(assetId), blob);
    const prevUrl = modulePhotoUrlsRef.current[assetId];
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const nextUrl = URL.createObjectURL(blob);
    modulePhotoUrlsRef.current = { ...modulePhotoUrlsRef.current, [assetId]: nextUrl };
    setMedia((prev) => ({
      ...prev,
      modulePhotoUrls: { ...prev.modulePhotoUrls, [assetId]: nextUrl },
    }));
  }, []);

  const removeModulePhoto = useCallback(async (assetId: string) => {
    await deleteMediaBlob(modulePhotoKey(assetId));
    const prevUrl = modulePhotoUrlsRef.current[assetId];
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const nextMap = { ...modulePhotoUrlsRef.current };
    delete nextMap[assetId];
    modulePhotoUrlsRef.current = nextMap;
    setMedia((prev) => {
      const copy = { ...prev.modulePhotoUrls };
      delete copy[assetId];
      return { ...prev, modulePhotoUrls: copy };
    });
  }, []);

  const saveModuleAudio = useCallback(async (assetId: string, blob: Blob) => {
    await setMediaBlob(moduleAudioKey(assetId), blob);
    setMedia((prev) => ({
      ...prev,
      moduleAudioKeys: prev.moduleAudioKeys.includes(assetId)
        ? prev.moduleAudioKeys
        : [...prev.moduleAudioKeys, assetId],
    }));
  }, []);

  const removeModuleAudio = useCallback(async (assetId: string) => {
    await deleteMediaBlob(moduleAudioKey(assetId));
    setMedia((prev) => ({
      ...prev,
      moduleAudioKeys: prev.moduleAudioKeys.filter((k) => k !== assetId),
    }));
  }, []);

  const reloadFromBackup = useCallback(
    async (nextSettings: AppSettings) => {
      const normalized = normalizeSettings(nextSettings);
      setSettings(normalized);
      saveSettings(normalized);
      await hydrateMedia();
    },
    [hydrateMedia],
  );

  return (
    <AppStoreContext.Provider
      value={{
        settings,
        media,
        isMediaLoaded,
        updateSettings,
        toggleHomeModule,
        toggleLetter,
        setUnlockedLetters,
        setCustomWord,
        saveLetterPhoto,
        removeLetterPhoto,
        saveLetterWordAudio,
        removeLetterWordAudio,
        saveLetterPraiseAudio,
        removeLetterPraiseAudio,
        saveGlobalPraiseAudio,
        removeGlobalPraiseAudio,
        saveModulePhoto,
        removeModulePhoto,
        saveModuleAudio,
        removeModuleAudio,
        reloadFromBackup,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
