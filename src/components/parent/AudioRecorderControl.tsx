import React, { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Trash2 } from 'lucide-react';
import { audioManager } from '../../services/audioManager';
import {
  startAudioRecording,
  type ActiveRecordingSession,
} from '../../services/mediaUtils';

interface AudioRecorderControlProps {
  title: string;
  subtitle: string;
  hasCustomAudio: boolean;
  onSaveBlob: (blob: Blob) => Promise<void>;
  onPreview: () => Promise<unknown> | void;
  onDelete: () => Promise<void>;
}

/**
 * Mobile-friendly recorder supporting both "Hold to Record" and "Tap to Start / Tap to Stop"
 * so iOS Safari's first-time mic permission prompt never breaks recording flow.
 */
export const AudioRecorderControl: React.FC<AudioRecorderControlProps> = ({
  title,
  subtitle,
  hasCustomAudio,
  onSaveBlob,
  onPreview,
  onDelete,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);

  const sessionRef = useRef<ActiveRecordingSession | null>(null);
  const pointerDownAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const startingRef = useRef<boolean>(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimer();
      sessionRef.current?.cancel();
    };
  }, []);

  const beginRecording = async () => {
    if (startingRef.current || isRecording) return;
    startingRef.current = true;
    setErrorMsg(null);
    setStatusText(null);
    audioManager.stopSpeech();

    try {
      const session = await startAudioRecording(15000, async (blob) => {
        clearTimer();
        setIsRecording(false);
        sessionRef.current = null;
        if (blob.size > 400) {
          await onSaveBlob(blob);
          setStatusText('已自动保存录音（最长 15 秒）');
        }
      });
      sessionRef.current = session;
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '无法打开麦克风，请检查权限';
      setErrorMsg(msg);
    } finally {
      startingRef.current = false;
    }
  };

  const finishRecording = async () => {
    if (!sessionRef.current) return;
    clearTimer();
    const session = sessionRef.current;
    sessionRef.current = null;
    setIsRecording(false);

    try {
      const blob = await session.stop();
      if (blob.size < 400) {
        setErrorMsg('录音时间太短，请再试一次');
        return;
      }
      await onSaveBlob(blob);
      setStatusText('录音已保存到本机');
    } catch {
      setErrorMsg('保存录音失败，请重试');
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    pointerDownAtRef.current = Date.now();
    if (isRecording) {
      void finishRecording();
    } else {
      void beginRecording();
    }
  };

  const handlePointerUp = () => {
    // If user held down >= 450ms ("Hold to Record"), releasing saves immediately!
    // If user tapped quickly (< 450ms), keep recording until they tap again ("Tap to Stop").
    if (isRecording && Date.now() - pointerDownAtRef.current >= 450) {
      void finishRecording();
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#EFE3CE] bg-[#FFFCF6] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-display text-base font-bold text-ink">{title}</h4>
          <p className="text-xs text-ink-soft">{subtitle}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            hasCustomAudio
              ? 'bg-[#E2F5F0] text-[#2F856F]'
              : 'bg-[#F5E9D3] text-ink-soft'
          }`}
        >
          {hasCustomAudio ? '已录制家长声音' : '使用默认童声'}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className={`flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm font-bold text-white shadow-sm transition-transform active:scale-95 ${
            isRecording
              ? 'bg-[#E06D7A] animate-pulse'
              : 'bg-[#4E97CC] hover:bg-[#3F86BB]'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-4 w-4" fill="currentColor" />
              <span>录音中 {seconds}s（松开或点击停止）</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              <span>按住或点击录音</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isRecording}
          onClick={() => {
            audioManager.unlock();
            void onPreview();
          }}
          className="flex items-center gap-1.5 rounded-xl border-2 border-[#E5D6BE] bg-white px-3.5 py-3 text-sm font-bold text-ink hover:bg-cream disabled:opacity-40"
        >
          <Play className="h-4 w-4" fill="currentColor" />
          <span>试听</span>
        </button>

        {hasCustomAudio && (
          <button
            type="button"
            disabled={isRecording}
            onClick={() => {
              setStatusText(null);
              void onDelete();
            }}
            title="删除并恢复默认语音"
            className="flex items-center gap-1 rounded-xl border-2 border-[#F4D3CE] bg-[#FFF5F3] px-3 py-3 text-sm font-bold text-[#C85A4A] hover:bg-[#FDECE8] disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">恢复默认</span>
          </button>
        )}
      </div>

      {statusText && (
        <p className="mt-2 text-xs font-semibold text-[#2F856F]">{statusText}</p>
      )}
      {errorMsg && (
        <p className="mt-2 text-xs font-semibold text-[#C85A4A]">{errorMsg}</p>
      )}
    </div>
  );
};
