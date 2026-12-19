import React, { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Mic, RotateCcw, X } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import { compressImageToSquareBlob } from '../../services/mediaUtils';
import type { BilingualSpeechSpec } from '../../types';
import { AudioRecorderControl } from './AudioRecorderControl';

export interface CustomizableAssetItem {
  assetId: string;
  labelZh: string;
  labelEn: string;
  emoji: string;
  accentColor: string;
  bgTint: string;
  speechSpec: BilingualSpeechSpec;
}

interface AssetEditorDrawerProps {
  title: string;
  subtitle: string;
  items: CustomizableAssetItem[];
  onClose: () => void;
}

export const AssetEditorDrawer: React.FC<AssetEditorDrawerProps> = ({
  title,
  subtitle,
  items,
  onClose,
}) => {
  const {
    settings,
    media,
    saveModulePhoto,
    removeModulePhoto,
    saveModuleAudio,
    removeModuleAudio,
  } = useAppStore();

  const [selectedId, setSelectedId] = useState<string>(items[0]?.assetId ?? '');
  const [busyPhoto, setBusyPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const albumInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const activeItem = items.find((i) => i.assetId === selectedId) ?? items[0];
  if (!activeItem) return null;

  const photoUrl = media.modulePhotoUrls[activeItem.assetId];
  const hasPhoto = Boolean(photoUrl);
  const hasAudio = media.moduleAudioKeys.includes(activeItem.assetId);

  const handleImageChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageToSquareBlob(file, 800);
      await saveModulePhoto(activeItem.assetId, compressed);
    } catch {
      setPhotoError('图片处理失败，请换一张照片试试');
    } finally {
      setBusyPhoto(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[32px] sm:rounded-[32px] bg-[#FDF6E9] shadow-2xl border-t-4 sm:border-4 border-[#EFE3CE]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#EFE3CE] bg-white/90 px-5 py-4">
          <div>
            <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
            <p className="text-xs text-ink-soft">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭定制面板"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-deep text-ink hover:bg-[#EAD9BE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="parent-scroll flex-1 space-y-4 p-4 sm:p-5">
          {/* Item Selector Chips */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {items.map((item) => {
              const isSelected = item.assetId === activeItem.assetId;
              const itemHasPhoto = Boolean(media.modulePhotoUrls[item.assetId]);
              const itemHasAudio = media.moduleAudioKeys.includes(item.assetId);

              return (
                <button
                  key={item.assetId}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.assetId);
                    setPhotoError(null);
                  }}
                  style={{
                    borderColor: isSelected ? item.accentColor : '#EFE3CE',
                    backgroundColor: isSelected ? item.bgTint : '#FFFFFF',
                  }}
                  className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition-all ${
                    isSelected ? 'shadow-sm scale-[1.02]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {itemHasPhoto ? (
                    <img
                      src={media.modulePhotoUrls[item.assetId]}
                      alt={item.labelZh}
                      className="h-9 w-9 rounded-xl object-cover ring-2 ring-white"
                    />
                  ) : (
                    <span className="text-2xl leading-none">{item.emoji}</span>
                  )}
                  <span className="mt-1 text-xs font-bold text-ink truncate max-w-full">
                    {item.labelZh}
                  </span>
                  <div className="mt-0.5 flex h-3 items-center gap-1">
                    {itemHasPhoto && <Camera className="h-2.5 w-2.5 text-[#D97A4A]" />}
                    {itemHasAudio && <Mic className="h-2.5 w-2.5 text-[#4E97CC]" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Item Photo Customization */}
          <div className="flex flex-col items-center rounded-3xl border-2 border-[#EFE3CE] bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <span
                style={{ color: activeItem.accentColor }}
                className="font-display text-lg font-bold"
              >
                {activeItem.labelZh} · {activeItem.labelEn}
              </span>
            </div>

            {photoUrl ? (
              <div className="polaroid-frame rounded-2xl p-2">
                <img
                  src={photoUrl}
                  alt={activeItem.labelZh}
                  className="h-32 w-32 rounded-xl object-cover"
                />
              </div>
            ) : (
              <div
                style={{ backgroundColor: activeItem.bgTint }}
                className="flex h-28 w-28 items-center justify-center rounded-3xl text-6xl shadow-inner"
              >
                {activeItem.emoji}
              </div>
            )}

            <div className="mt-4 flex flex-wrap justify-center gap-2">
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
                disabled={busyPhoto}
                onClick={() => albumInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-[#FF9E64] px-4 py-2 font-display text-sm font-bold text-white shadow-sm hover:bg-[#EE8C52] disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4" />
                <span>{busyPhoto ? '压缩中...' : '从相册选图'}</span>
              </button>

              <button
                type="button"
                disabled={busyPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-[#5CA4DC] px-4 py-2 font-display text-sm font-bold text-white shadow-sm hover:bg-[#4992CA] disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                <span>拍照</span>
              </button>

              {hasPhoto && (
                <button
                  type="button"
                  onClick={() => void removeModulePhoto(activeItem.assetId)}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#E5D6BE] bg-cream px-3 py-2 text-xs font-bold text-ink-soft hover:bg-cream-deep"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>恢复默认图</span>
                </button>
              )}
            </div>

            {photoError && (
              <p className="mt-2 text-xs font-semibold text-[#C85A4A]">{photoError}</p>
            )}
          </div>

          {/* Selected Item Voice Recording */}
          <AudioRecorderControl
            key={activeItem.assetId}
            title={`录制「${activeItem.labelZh}」专属声音`}
            subtitle="录制后将优先播放爸爸妈妈的声音（仅存本机，随时可恢复默认）"
            hasCustomAudio={hasAudio}
            onSaveBlob={(blob) => saveModuleAudio(activeItem.assetId, blob)}
            onPreview={() =>
              audioManager.speakBilingual(activeItem.speechSpec, settings.languageMode)
            }
            onDelete={() => removeModuleAudio(activeItem.assetId)}
          />
        </div>
      </div>
    </div>
  );
};
