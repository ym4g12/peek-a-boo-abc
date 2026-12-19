import React, { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, RotateCcw, X } from 'lucide-react';
import { getDisplayWord, LETTERS_MAP } from '../../data/letters';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import { compressImageToSquareBlob } from '../../services/mediaUtils';
import { getMediaBlob, letterPraiseKey } from '../../services/storage';
import type { LetterId } from '../../types';
import { LetterVisual } from '../common/LetterVisual';
import { AudioRecorderControl } from './AudioRecorderControl';

interface LetterEditorDrawerProps {
  letter: LetterId;
  onClose: () => void;
}

export const LetterEditorDrawer: React.FC<LetterEditorDrawerProps> = ({
  letter,
  onClose,
}) => {
  const {
    settings,
    media,
    setCustomWord,
    saveLetterPhoto,
    removeLetterPhoto,
    saveLetterWordAudio,
    removeLetterWordAudio,
    saveLetterPraiseAudio,
    removeLetterPraiseAudio,
  } = useAppStore();

  const def = LETTERS_MAP[letter];
  const [wordDraft, setWordDraft] = useState(
    () => settings.customWords[letter] ?? def.word,
  );
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const albumInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const hasPhoto = Boolean(media.photoUrls[letter]);
  const hasWordAudio = media.wordAudioLetters.includes(letter);
  const hasPraiseAudio = media.letterPraiseLetters.includes(letter);

  const handleWordBlurOrSave = () => {
    const trimmed = wordDraft.trim();
    if (!trimmed || trimmed.toLowerCase() === def.word.toLowerCase()) {
      setCustomWord(letter, '');
      setWordDraft(def.word);
    } else {
      setCustomWord(letter, trimmed);
    }
  };

  const handleImageChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageToSquareBlob(file, 800);
      await saveLetterPhoto(letter, compressed);
    } catch {
      setPhotoError('图片处理失败，请换一张照片试试');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[32px] sm:rounded-[32px] bg-[#FDF6E9] shadow-2xl border-t-4 sm:border-4 border-[#EFE3CE]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#EFE3CE] bg-white/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-2xl font-display text-2xl font-bold text-white shadow-sm"
              style={{ backgroundColor: def.color }}
            >
              {def.upper}
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                定制字母 {def.upper} {def.lower}
              </h3>
              <p className="text-xs text-ink-soft">
                照片与录音仅存在本机，绝不上传网络
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-deep text-ink hover:bg-[#EAD9BE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="parent-scroll flex-1 space-y-4 p-5">
          {/* Preview + Photo upload */}
          <div className="flex flex-col items-center rounded-3xl border-2 border-[#EFE3CE] bg-white p-4">
            <LetterVisual
              letter={letter}
              photoUrl={media.photoUrls[letter]}
              customWords={settings.customWords}
              size="md"
            />

            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <input
                ref={albumInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChosen}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageChosen}
                className="hidden"
              />

              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => albumInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-[#FF9E64] px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm hover:bg-[#EE8C52] disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4" />
                <span>{isProcessingPhoto ? '压缩处理中...' : '从相册选图'}</span>
              </button>

              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-[#5CA4DC] px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm hover:bg-[#4992CA] disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>拍照</span>
              </button>

              {hasPhoto && (
                <button
                  type="button"
                  onClick={() => void removeLetterPhoto(letter)}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#E5D6BE] bg-cream px-3.5 py-2.5 text-sm font-bold text-ink-soft hover:bg-cream-deep"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>恢复默认图标</span>
                </button>
              )}
            </div>
            {photoError && (
              <p className="mt-2 text-xs font-semibold text-[#C85A4A]">{photoError}</p>
            )}
          </div>

          {/* Custom word editor */}
          <div className="rounded-2xl border-2 border-[#EFE3CE] bg-[#FFFCF6] p-3.5">
            <label
              htmlFor="custom-word-input"
              className="block font-display text-base font-bold text-ink"
            >
              自定义词条名称
            </label>
            <p className="text-xs text-ink-soft">
              默认：{def.word}（例如可把 M 改为 Mama、D 改为 Dada）
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                id="custom-word-input"
                type="text"
                value={wordDraft}
                onChange={(e) => setWordDraft(e.target.value)}
                onBlur={handleWordBlurOrSave}
                placeholder={def.word}
                maxLength={24}
                className="flex-1 rounded-xl border-2 border-[#E5D6BE] bg-white px-3.5 py-2.5 font-display text-base font-semibold text-ink focus:border-[#FF9E64] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleWordBlurOrSave}
                className="rounded-xl bg-[#76CDB8] px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-[#5FBCAA]"
              >
                保存
              </button>
              {settings.customWords[letter] && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomWord(letter, '');
                    setWordDraft(def.word);
                  }}
                  className="rounded-xl border-2 border-[#E5D6BE] bg-white px-3 py-2.5 text-xs font-bold text-ink-soft"
                >
                  重置
                </button>
              )}
            </div>
          </div>

          {/* Recording Slot 1: Letter & Word pronunciation */}
          <AudioRecorderControl
            title="① 录制字母与单词读音"
            subtitle={`点开卡片朗读（如：“${def.upper}! ${getDisplayWord(letter, settings.customWords)}!”）`}
            hasCustomAudio={hasWordAudio}
            onSaveBlob={(blob) => saveLetterWordAudio(letter, blob)}
            onPreview={() => audioManager.speakLetterPhonics(letter, settings)}
            onDelete={() => removeLetterWordAudio(letter)}
          />

          {/* Recording Slot 2: Letter-specific praise */}
          <AudioRecorderControl
            title="② 录制该字母专属夸奖语"
            subtitle={`喂小怪兽找到 ${def.upper} 时优先播放（未录则随机播通用夸奖）`}
            hasCustomAudio={hasPraiseAudio}
            onSaveBlob={(blob) => saveLetterPraiseAudio(letter, blob)}
            onPreview={async () => {
              const blob = await getMediaBlob(letterPraiseKey(letter));
              if (blob) {
                await audioManager.playBlob(blob);
              } else {
                await audioManager.speakPraise(settings, media.globalPraiseSlots);
              }
            }}
            onDelete={() => removeLetterPraiseAudio(letter)}
          />
        </div>
      </div>
    </div>
  );
};
