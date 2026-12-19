import { ALL_LETTERS, GLOBAL_PRAISE_SLOTS } from '../data/defaults';
import type { AppSettings, BackupPackage, LetterId } from '../types';
import { base64ToBlob, blobToBase64 } from './mediaUtils';
import {
  deleteMediaBlob,
  getMediaBlob,
  globalPraiseKey,
  letterPraiseKey,
  photoKey,
  saveSettings,
  setMediaBlob,
  wordAudioKey,
} from './storage';

export async function exportBackupPackage(settings: AppSettings): Promise<BackupPackage> {
  const photos: BackupPackage['media']['photos'] = {};
  const wordAudio: BackupPackage['media']['wordAudio'] = {};
  const letterPraise: BackupPackage['media']['letterPraise'] = {};
  const globalPraise: BackupPackage['media']['globalPraise'] = {};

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

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: 'Peek-a-Boo ABC',
    settings,
    media: {
      photos,
      wordAudio,
      letterPraise,
      globalPraise,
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
  a.download = `peekaboo-abc-${safeName}-${date}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function importBackupPackage(file: File): Promise<AppSettings> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<BackupPackage>;

  if (parsed.appName !== 'Peek-a-Boo ABC' || parsed.version !== 1 || !parsed.settings) {
    throw new Error('文件格式不正确，请选择 Peek-a-Boo ABC 导出的定制包 (.json)。');
  }

  const validLetters = new Set<string>(ALL_LETTERS);
  const media = parsed.media;

  // Clear existing custom media so imported bundle cleanly mirrors source device
  for (const letter of ALL_LETTERS) {
    await deleteMediaBlob(photoKey(letter));
    await deleteMediaBlob(wordAudioKey(letter));
    await deleteMediaBlob(letterPraiseKey(letter));
  }
  for (const slot of GLOBAL_PRAISE_SLOTS) {
    await deleteMediaBlob(globalPraiseKey(slot.id));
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

  saveSettings(parsed.settings);
  return parsed.settings;
}
