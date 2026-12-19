import React from 'react';
import { GLOBAL_PRAISE_SLOTS } from '../../data/defaults';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';
import { getMediaBlob, globalPraiseKey } from '../../services/storage';
import { AudioRecorderControl } from './AudioRecorderControl';

export const PraiseStudioTab: React.FC = () => {
  const { settings, media, saveGlobalPraiseAudio, removeGlobalPraiseAudio } =
    useAppStore();

  return (
    <div className="space-y-3.5">
      <div className="rounded-3xl border-2 border-[#EFE3CE] bg-white p-4">
        <h3 className="font-display text-base font-bold text-ink">
          爸爸妈妈专属夸奖语（全乐园通用）
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          录制 3~5 条温暖热情的夸奖（例如：“Yay! Good job, {settings.babyName}!” 或“宝宝太棒啦！”）。
          当宝宝在任意启蒙模块完成小任务时，都会优先随机播放你的声音！未录制时使用默认离线童声夸奖。
        </p>
      </div>

      {GLOBAL_PRAISE_SLOTS.map((slot) => {
        const hasAudio = media.globalPraiseSlots.includes(slot.id);
        return (
          <AudioRecorderControl
            key={slot.id}
            title={slot.label}
            subtitle={hasAudio ? '各模块任务成功时将参与随机播放' : '可录制爸爸或妈妈的专属表扬'}
            hasCustomAudio={hasAudio}
            onSaveBlob={(blob) => saveGlobalPraiseAudio(slot.id, blob)}
            onPreview={async () => {
              const blob = await getMediaBlob(globalPraiseKey(slot.id));
              if (blob) {
                await audioManager.playBlob(blob);
              } else {
                await audioManager.speakPraise(settings, []);
              }
            }}
            onDelete={() => removeGlobalPraiseAudio(slot.id)}
          />
        );
      })}
    </div>
  );
};
