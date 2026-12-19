/**
 * Local-only image compression (center square crop, <= 800px WebP/JPEG)
 * and cross-browser MediaRecorder helper (iOS Safari + Chrome + Android).
 */

export async function compressImageToSquareBlob(
  file: File,
  maxSize = 800,
): Promise<Blob> {
  const { source, width, height, cleanup } = await loadDrawableImage(file);

  try {
    const side = Math.min(width, height);
    const sx = Math.floor((width - side) / 2);
    const sy = Math.floor((height - side) / 2);
    const target = Math.min(side, maxSize);

    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, side, side, 0, 0, target, target);

    // Prefer WebP if browser canvas actually outputs WebP; fallback to JPEG (older iOS Safari)
    const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.82);
    if (webpBlob && webpBlob.type === 'image/webp') {
      return webpBlob;
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    if (!jpegBlob) throw new Error('Image compression failed');
    return jpegBlob;
  } finally {
    cleanup();
  }
}

async function loadDrawableImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore
    }
  }
  return '';
}

export interface ActiveRecordingSession {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export async function startAudioRecording(
  maxDurationMs = 15000,
  onAutoStop?: (blob: Blob) => void,
): Promise<ActiveRecordingSession> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持录音功能，请使用 Safari 或 Chrome 并允许麦克风权限。');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const mimeType = pickSupportedAudioMimeType();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  let finished = false;
  let cancelled = false;
  let resolveStop: ((blob: Blob) => void) | null = null;
  let rejectStop: ((err: Error) => void) | null = null;

  const stopTracks = () => {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onerror = () => {
    finished = true;
    stopTracks();
    rejectStop?.(new Error('录音过程中出现错误'));
  };

  recorder.onstop = () => {
    finished = true;
    stopTracks();
    if (cancelled) return;
    const finalType = recorder.mimeType || mimeType || 'audio/mp4';
    const blob = new Blob(chunks, { type: finalType });
    if (resolveStop) {
      resolveStop(blob);
    } else if (onAutoStop) {
      onAutoStop(blob);
    }
  };

  recorder.start(200);

  const timer = window.setTimeout(() => {
    if (!finished && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, maxDurationMs);

  return {
    stop: () =>
      new Promise<Blob>((resolve, reject) => {
        window.clearTimeout(timer);
        if (finished) {
          const finalType = recorder.mimeType || mimeType || 'audio/mp4';
          resolve(new Blob(chunks, { type: finalType }));
          return;
        }
        resolveStop = resolve;
        rejectStop = reject;
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stopTracks();
          reject(new Error('录音未开始'));
        }
      }),
    cancel: () => {
      window.clearTimeout(timer);
      cancelled = true;
      if (!finished && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
    },
  };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode media'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}
