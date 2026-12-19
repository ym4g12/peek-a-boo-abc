import React, { useRef, useState } from 'react';
import { Download, ShieldCheck, Upload } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import {
  exportBackupPackage,
  importBackupPackage,
  triggerJsonDownload,
} from '../../services/backup';

export const BackupTab: React.FC = () => {
  const { settings, media, reloadFromBackup } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const photoCount =
    Object.keys(media.photoUrls).length + Object.keys(media.modulePhotoUrls).length;
  const audioCount =
    media.wordAudioLetters.length +
    media.letterPraiseLetters.length +
    media.globalPraiseSlots.length +
    media.moduleAudioKeys.length;

  const handleExport = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const pkg = await exportBackupPackage(settings);
      triggerJsonDownload(pkg);
      setMessage({
        type: 'ok',
        text: `导出成功！已打包 ${photoCount} 张照片、${audioCount} 段家长录音与全部模块/语言配置。`,
      });
    } catch {
      setMessage({ type: 'err', text: '导出失败，请稍后重试。' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setMessage(null);
    try {
      const importedSettings = await importBackupPackage(file);
      await reloadFromBackup(importedSettings);
      setMessage({
        type: 'ok',
        text: `导入成功！已同步「${importedSettings.babyName}」的模块与语言配置、自家照片及家长录音（完全兼容旧版 ABC 备份）。`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : '导入失败，请确认文件完整。',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Privacy guarantee banner */}
      <div className="flex items-start gap-3 rounded-3xl border-2 border-[#CBECE3] bg-[#EFFAF6] p-4">
        <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#2F856F]" />
        <div className="text-xs leading-relaxed text-[#296354]">
          <p className="font-display text-sm font-bold">100% 本地隐私保护</p>
          <p className="mt-0.5">
            所有宝宝/家人照片与家长录音仅存储在本机浏览器的 IndexedDB 中，绝不上传任何服务器。
            支持导出含全 7 模块素材的本地定制包，也完全向后兼容旧版 ABC 备份文件。
          </p>
        </div>
      </div>

      {/* Current local data summary */}
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-2xl border-2 border-[#EFE3CE] bg-white p-3">
          <p className="font-display text-2xl font-bold text-[#FF9E64]">
            {settings.enabledModules.length} / 7
          </p>
          <p className="text-xs font-semibold text-ink-soft">首页开启模块</p>
        </div>
        <div className="rounded-2xl border-2 border-[#EFE3CE] bg-white p-3">
          <p className="font-display text-2xl font-bold text-[#4E97CC]">
            {photoCount}
          </p>
          <p className="text-xs font-semibold text-ink-soft">自家照片</p>
        </div>
        <div className="rounded-2xl border-2 border-[#EFE3CE] bg-white p-3">
          <p className="font-display text-2xl font-bold text-[#52A379]">
            {audioCount}
          </p>
          <p className="text-xs font-semibold text-ink-soft">家长录音</p>
        </div>
      </div>

      {/* Export / Import actions */}
      <div className="rounded-3xl border-2 border-[#EFE3CE] bg-white p-4 space-y-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExport()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FF9E64] px-5 py-3.5 font-display text-base font-bold text-white shadow-sm hover:bg-[#EE8C52] disabled:opacity-50"
        >
          <Download className="h-5 w-5" />
          <span>{busy ? '处理中...' : '导出完整定制包（.json）'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFile}
          className="hidden"
        />

        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#5CA4DC] bg-[#EEF6FC] px-5 py-3.5 font-display text-base font-bold text-[#2F6EA3] hover:bg-[#E0EFFA] disabled:opacity-50"
        >
          <Upload className="h-5 w-5" />
          <span>导入定制包（兼容 v1 / v2 .json）</span>
        </button>

        {message && (
          <p
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
              message.type === 'ok'
                ? 'bg-[#E2F5F0] text-[#2B7A67]'
                : 'bg-[#FDECE8] text-[#C85A4A]'
            }`}
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
};
