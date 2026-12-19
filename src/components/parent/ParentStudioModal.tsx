import React, { useState } from 'react';
import { HardDriveDownload, Heart, Sliders, X } from 'lucide-react';
import { BackupTab } from './BackupTab';
import { GeneralSettingsTab } from './GeneralSettingsTab';
import { PraiseStudioTab } from './PraiseStudioTab';

interface ParentStudioModalProps {
  onClose: () => void;
  onResetSleepTimer: () => void;
  onPreviewSleepy: () => void;
}

type ParentTab = 'general' | 'praise' | 'backup';

export const ParentStudioModal: React.FC<ParentStudioModalProps> = ({
  onClose,
  onResetSleepTimer,
  onPreviewSleepy,
}) => {
  const [tab, setTab] = useState<ParentTab>('general');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-0 sm:p-4 backdrop-blur-sm">
      <div className="flex h-full sm:h-[90dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#FDF6E9] sm:rounded-[34px] sm:border-4 border-[#EFE3CE] shadow-2xl">
        {/* Top bar */}
        <div className="safe-top flex items-center justify-between border-b-2 border-[#EFE3CE] bg-white/90 px-5 pb-3.5 pt-4">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">
              家长定制中心 · Parent Studio
            </h2>
            <p className="text-xs text-ink-soft">
              管理字母进度、替换自家照片、录制爸爸妈妈的声音
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="返回游玩界面"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-deep text-ink hover:bg-[#EAD9BE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="grid grid-cols-3 gap-2 border-b-2 border-[#EFE3CE] bg-white/60 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold transition-colors ${
              tab === 'general'
                ? 'bg-[#FF9E64] text-white shadow-sm'
                : 'text-ink-soft hover:bg-cream-deep/60'
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>字母与设置</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('praise')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold transition-colors ${
              tab === 'praise'
                ? 'bg-[#FF9E64] text-white shadow-sm'
                : 'text-ink-soft hover:bg-cream-deep/60'
            }`}
          >
            <Heart className="h-4 w-4" />
            <span>夸奖语录音</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold transition-colors ${
              tab === 'backup'
                ? 'bg-[#FF9E64] text-white shadow-sm'
                : 'text-ink-soft hover:bg-cream-deep/60'
            }`}
          >
            <HardDriveDownload className="h-4 w-4" />
            <span>跨设备备份</span>
          </button>
        </div>

        {/* Tab body */}
        <div className="parent-scroll safe-bottom flex-1 p-4 sm:p-5">
          {tab === 'general' && (
            <GeneralSettingsTab
              onResetSleepTimer={onResetSleepTimer}
              onPreviewSleepy={() => {
                onClose();
                onPreviewSleepy();
              }}
            />
          )}
          {tab === 'praise' && <PraiseStudioTab />}
          {tab === 'backup' && <BackupTab />}
        </div>
      </div>
    </div>
  );
};
