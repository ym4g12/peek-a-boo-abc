import { ALL_LETTERS, GLOBAL_PRAISE_SLOTS } from '../data/defaults';
import type {
  AppSettings,
  BackupPackage,
  LetterId,
  SerializedMediaItem,
} from '../types';
import { base64ToBlob, blobToBase64 } from './mediaUtils';
import {
  deleteMediaBlob,
  getMediaBlob,
  globalPraiseKey,
  letterPraiseKey,
  listMediaKeys,
  MODULE_AUDIO_PREFIX,
  MODULE_PHOTO_PREFIX,
  moduleAudioKey,
  modulePhotoKey,
  normalizeSettings,
  photoKey,
  saveSettings,
  setMediaBlob,
  wordAudioKey,
} from './storage';

const SAFE_ASSET_ID_RE = /^(color|emotion|animal|vehicle):[a-z0-9_]+$/;

export async function exportBackupPackage(settings: AppSettings): Promise<BackupPackage> {
  const photos: BackupPackage['media']['photos'] = {};
  const wordAudio: BackupPackage['media']['wordAudio'] = {};
  const letterPraise: BackupPackage['media']['letterPraise'] = {};
  const globalPraise: BackupPackage['media']['globalPraise'] = {};
  const modulePhotos: Record<string, SerializedMediaItem> = {};
  const moduleAudio: Record<string, SerializedMediaItem> = {};

  for (const letter of ALL_LETTERS) {
    const p = await getMediaBlob(photoKey(letter));
    if (p) {
      photos[letter] = { mimeType: p.type || 'image/jpeg', base64: await blobToBase64(p) };
    }
    const w = await getMediaBlob(wordAudioKey(letter));
    if (w) {
      wordAudio[letter] = { mimeType: w.type || 'audio/mp4', base64: await blobToBase64(w) };
    }
    const lp = await getMediaBlob(letterPraiseKey(letter));
    if (lp) {
      letterPraise[letter] = { mimeType: lp.type || 'audio/mp4', base64: await blobToBase64(lp) };
    }
  }

  for (const slot of GLOBAL_PRAISE_SLOTS) {
    const gp = await getMediaBlob(globalPraiseKey(slot.id));
    if (gp) {
      globalPraise[slot.id] = { mimeType: gp.type || 'audio/mp4', base64: await blobToBase64(gp) };
    }
  }

  const allKeys = await listMediaKeys();
  for (const key of allKeys) {
    if (key.startsWith(MODULE_PHOTO_PREFIX)) {
      const assetId = key.slice(MODULE_PHOTO_PREFIX.length);
      const blob = await getMediaBlob(key);
      if (blob) {
        modulePhotos[assetId] = {
          mimeType: blob.type || 'image/jpeg',
          base64: await blobToBase64(blob),
        };
      }
    } else if (key.startsWith(MODULE_AUDIO_PREFIX)) {
      const assetId = key.slice(MODULE_AUDIO_PREFIX.length);
      const blob = await getMediaBlob(key);
      if (blob) {
        moduleAudio[assetId] = {
          mimeType: blob.type || 'audio/mp4',
          base64: await blobToBase64(blob),
        };
      }
    }
  }

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    appName: 'Peek-a-Boo ABC',
    settings,
    media: {
      photos,
      wordAudio,
      letterPraise,
      globalPraise,
      modulePhotos,
      moduleAudio,
    },
  };
}

export function triggerJsonDownload(pkg: BackupPackage): void {
  const json = JSON.stringify(pkg);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const safeName = (pkg.settings.babyName || 'baby').replace(/[^a-zA-Z0-9_-]/g, '');
  const date = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wonder-park-${safeName}-${date}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Imports both v1 (legacy ABC-only) and v2 (7-in-1 Wonder Park) JSON backup packages.
 */
export async function importBackupPackage(file: File): Promise<AppSettings> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<BackupPackage>;

  const validVersion = parsed.version === 1 || parsed.version === 2;
  if (parsed.appName !== 'Peek-a-Boo ABC' || !validVersion || !parsed.settings) {
    throw new Error('文件格式不正确，请选择本应用导出的定制包 (.json)。');
  }

  const validLetters = new Set<string>(ALL_LETTERS);
  const media = parsed.media;

  // Clear existing custom letter & praise media so imported bundle cleanly mirrors source device
  for (const letter of ALL_LETTERS) {
    await deleteMediaBlob(photoKey(letter));
    await deleteMediaBlob(wordAudioKey(letter));
    await deleteMediaBlob(letterPraiseKey(letter));
  }
  for (const slot of GLOBAL_PRAISE_SLOTS) {
    await deleteMediaBlob(globalPraiseKey(slot.id));
  }

  // Only clear existing module assets when importing a v2 package (preserve if importing legacy v1)
  if (parsed.version === 2) {
    const existingKeys = await listMediaKeys();
    for (const key of existingKeys) {
      if (key.startsWith(MODULE_PHOTO_PREFIX) || key.startsWith(MODULE_AUDIO_PREFIX)) {
        await deleteMediaBlob(key);
      }
    }
  }

  if (media?.photos) {
    for (const [k, item] of Object.entries(media.photos)) {
      if (validLetters.has(k) && item?.base64) {
        await setMediaBlob(photoKey(k as LetterId), base64ToBlob(item.base64, item.mimeType));
      }
    }
  }

  if (media?.wordAudio) {
    for (const [k, item] of Object.entries(media.wordAudio)) {
      if (validLetters.has(k) && item?.base64) {
        await setMediaBlob(wordAudioKey(k as LetterId), base64ToBlob(item.base64, item.mimeType));
      }
    }
  }

  if (media?.letterPraise) {
    for (const [k, item] of Object.entries(media.letterPraise)) {
      if (validLetters.has(k) && item?.base64) {
        await setMediaBlob(
          letterPraiseKey(k as LetterId),
          base64ToBlob(item.base64, item.mimeType),
        );
      }
    }
  }

  if (media?.globalPraise) {
    for (const [slotId, item] of Object.entries(media.globalPraise)) {
      if (item?.base64) {
        await setMediaBlob(globalPraiseKey(slotId), base64ToBlob(item.base64, item.mimeType));
      }
    }
  }

  if (media?.modulePhotos) {
    for (const [assetId, item] of Object.entries(media.modulePhotos)) {
      if (SAFE_ASSET_ID_RE.test(assetId) && item?.base64) {
        await setMediaBlob(
          modulePhotoKey(assetId),
          base64ToBlob(item.base64, item.mimeType),
        );
      }
    }
  }

  if (media?.moduleAudio) {
    for (const [assetId, item] of Object.entries(media.moduleAudio)) {
      if (SAFE_ASSET_ID_RE.test(assetId) && item?.base64) {
        await setMediaBlob(
          moduleAudioKey(assetId),
          base64ToBlob(item.base64, item.mimeType),
        );
      }
    }
  }

  const normalized = normalizeSettings(parsed.settings);
  saveSettings(normalized);
  return normalized;
}
