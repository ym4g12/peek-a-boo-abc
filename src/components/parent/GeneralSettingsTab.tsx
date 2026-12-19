import React, { useState } from 'react';
import { Camera, Check, Globe, Mic, Moon, RotateCcw } from 'lucide-react';
import { ALL_LETTERS, STARTER_LETTERS } from '../../data/defaults';
import { getDisplayWord, LETTERS_MAP } from '../../data/letters';
import { useAppStore } from '../../hooks/useAppStore';
import type { CountingMax, LanguageMode, LetterId, SleepLimit } from '../../types';
import { LetterEditorDrawer } from './LetterEditorDrawer';

interface GeneralSettingsTabProps {
  onResetSleepTimer: () => void;
  onPreviewSleepy: () => void;
}

const SLEEP_OPTIONS: Array<{ value: SleepLimit; label: string }> = [
  { value: '3min', label: '3 分钟' },
  { value: '5min', label: '5 分钟' },
  { value: '8min', label: '8 分钟' },
  { value: '6letters', label: '6 轮互动' },
  { value: 'unlimited', label: '不限制' },
];

const LANGUAGE_OPTIONS: Array<{ value: LanguageMode; title: string; sub: string }> = [
  { value: 'bilingual', title: '双语启蒙', sub: '先英后中 EN+ZH' },
  { value: 'en', title: '纯英文', sub: 'English Only' },
  { value: 'zh', title: '纯中文', sub: '中文语音' },
];

export const GeneralSettingsTab: React.FC<GeneralSettingsTabProps> = ({
  onResetSleepTimer,
  onPreviewSleepy,
}) => {
  const {
    settings,
    media,
    updateSettings,
    toggleLetter,
    setUnlockedLetters,
  } = useAppStore();

  const [editingLetter, setEditingLetter] = useState<LetterId | null>(null);
  const [nameInput, setNameInput] = useState(settings.babyName);

  const commitName = () => {
    const clean = nameInput.trim() || 'Michael';
    setNameInput(clean);
    updateSettings({ babyName: clean });
  };

  return (
    <div className="space-y-5">
      {/* Language Mode + Baby Name + Difficulty + Sleep Limit */}
      <section className="rounded-3xl border-2 border-[#EFE3CE] bg-white p-4 space-y-4">
        {/* Global Language Mode */}
        <div>
          <p className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
            <Globe className="h-4 w-4 text-[#4A89C7]" />
            <span>全局语音语言模式</span>
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = settings.languageMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateSettings({ languageMode: opt.value })}
                  className={`flex flex-col items-center rounded-xl border-2 px-2 py-2.5 text-center transition-colors ${
                    active
                      ? 'border-[#4A89C7] bg-[#E6F2FC] text-[#285E94]'
                      : 'border-[#EFE3CE] bg-[#FFFCF6] text-ink-soft'
                  }`}
                >
                  <span className="font-display text-sm font-bold">{opt.title}</span>
                  <span className="mt-0.5 text-[11px] opacity-80">{opt.sub}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Baby Name */}
        <div>
          <label
            htmlFor="baby-name-input"
            className="block font-display text-base font-bold text-ink"
          >
            宝宝小名
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="baby-name-input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={commitName}
              maxLength={20}
              className="flex-1 rounded-xl border-2 border-[#E5D6BE] bg-[#FFFCF6] px-3.5 py-2 font-display text-base font-bold text-ink focus:border-[#FF9E64] focus:outline-none"
            />
            <button
              type="button"
              onClick={commitName}
              className="rounded-xl bg-[#FF9E64] px-4 py-2 font-display text-sm font-bold text-white"
            >
              保存
            </button>
          </div>
        </div>

        {/* Choice count (applies to Feed Monster, Color/Shape & Animals/Vehicles) */}
        <div>
          <p className="font-display text-base font-bold text-ink">
            辨物/配对卡片数量
          </p>
          <p className="text-xs text-ink-soft">
            同时作用于「喂怪兽」「颜色形状」「动物与交通工具」
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {([2, 3] as const).map((cnt) => {
              const active = settings.monsterChoices === cnt;
              return (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => updateSettings({ monsterChoices: cnt })}
                  className={`rounded-xl border-2 py-2.5 font-display text-sm font-bold transition-colors ${
                    active
                      ? 'border-[#4EB59C] bg-[#E2F5F0] text-[#2B7A67]'
                      : 'border-[#EFE3CE] bg-[#FFFCF6] text-ink-soft'
                  }`}
                >
                  {cnt === 2 ? '2 选 1（推荐 2.5 岁）' : '3 选 1（进阶挑战）'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Counting difficulty (1-3 vs 1-5) */}
        <div>
          <p className="font-display text-base font-bold text-ink">
            快乐数感难度范围
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {([3, 5] as CountingMax[]).map((maxVal) => {
              const active = settings.countingMax === maxVal;
              return (
                <button
                  key={maxVal}
                  type="button"
                  onClick={() => updateSettings({ countingMax: maxVal })}
                  className={`rounded-xl border-2 px-2 py-2.5 font-display text-xs sm:text-sm font-bold transition-colors ${
                    active
                      ? 'border-[#D96459] bg-[#FDECE9] text-[#A83E35]'
                      : 'border-[#EFE3CE] bg-[#FFFCF6] text-ink-soft'
                  }`}
                >
                  {maxVal === 3 ? '1 – 3（推荐低龄）' : '1 – 5（进阶数数）'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sleepy time anti-addiction setting */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-base font-bold text-ink">
              全局晚安告别时长（防沉迷）
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onResetSleepTimer}
                className="flex items-center gap-1 whitespace-nowrap rounded-lg bg-cream px-2.5 py-1.5 text-xs font-bold text-ink-soft hover:bg-cream-deep"
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                <span>重置计时</span>
              </button>
              <button
                type="button"
                onClick={onPreviewSleepy}
                className="flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#E7EEF9] px-2.5 py-1.5 text-xs font-bold text-[#3B5B9C] hover:bg-[#D5E3F7]"
              >
                <Moon className="h-3 w-3 shrink-0" />
                <span>预览晚安</span>
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {SLEEP_OPTIONS.map((opt) => {
              const active = settings.sleepLimit === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updateSettings({ sleepLimit: opt.value });
                    onResetSleepTimer();
                  }}
                  className={`rounded-xl border-2 px-3.5 py-2 font-display text-sm font-bold ${
                    active
                      ? 'border-[#6C89C9] bg-[#E8EFFB] text-[#355291]'
                      : 'border-[#EFE3CE] bg-[#FFFCF6] text-ink-soft'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Letter of the Week Grid + Click to customize */}
      <section className="rounded-3xl border-2 border-[#EFE3CE] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              本周启蒙字母（已开启 {settings.unlockedLetters.length} / 26）
            </h3>
            <p className="text-xs text-ink-soft">
              点击勾选框开关字母；点击卡片本体定制照片、词条和家长录音
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUnlockedLetters(STARTER_LETTERS)}
              className="rounded-xl bg-[#FFE8D6] px-3 py-1.5 text-xs font-bold text-[#B85D2A]"
            >
              仅开首批 7 个
            </button>
            <button
              type="button"
              onClick={() => setUnlockedLetters(ALL_LETTERS)}
              className="rounded-xl bg-[#E2F5F0] px-3 py-1.5 text-xs font-bold text-[#2F856F]"
            >
              全部开启
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {ALL_LETTERS.map((id) => {
            const def = LETTERS_MAP[id];
            const unlocked = settings.unlockedLetters.includes(id);
            const hasPhoto = Boolean(media.photoUrls[id]);
            const hasAudio =
              media.wordAudioLetters.includes(id) ||
              media.letterPraiseLetters.includes(id);
            const word = getDisplayWord(id, settings.customWords);

            return (
              <div
                key={id}
                style={{
                  borderColor: unlocked ? `${def.color}88` : '#EFE3CE',
                  backgroundColor: unlocked ? def.bgTint : '#FAF7F2',
                }}
                className="relative flex flex-col rounded-2xl border-2 p-2 transition-all"
              >
                {/* Unlock checkbox in top-right */}
                <button
                  type="button"
                  onClick={() => toggleLetter(id)}
                  aria-label={`${unlocked ? '关闭' : '开启'}字母 ${id}`}
                  style={{
                    backgroundColor: unlocked ? def.color : '#FFFFFF',
                    borderColor: unlocked ? def.color : '#D5C7B2',
                  }}
                  className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-white"
                >
                  {unlocked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </button>

                {/* Main card area opens LetterEditorDrawer */}
                <button
                  type="button"
                  onClick={() => setEditingLetter(id)}
                  className="flex flex-1 flex-col items-center pt-5 pb-0.5 text-center"
                >
                  <span
                    className="font-display text-xl sm:text-2xl font-bold leading-none"
                    style={{ color: unlocked ? def.color : '#A39585' }}
                  >
                    {def.upper}
                    <span className="text-base sm:text-lg opacity-80">{def.lower}</span>
                  </span>
                  <span className="mt-1 text-xl leading-none">
                    {hasPhoto ? (
                      <img
                        src={media.photoUrls[id]}
                        alt={word}
                        className="h-7 w-7 rounded-lg object-cover ring-2 ring-white"
                      />
                    ) : (
                      def.emoji
                    )}
                  </span>
                  <span className="mt-1 max-w-full truncate text-[11px] font-bold text-ink-soft">
                    {word}
                  </span>

                  {/* Custom media badges */}
                  <div className="mt-1 flex h-3.5 items-center gap-1">
                    {hasPhoto && (
                      <Camera className="h-3 w-3 text-[#D97A4A]" />
                    )}
                    {hasAudio && (
                      <Mic className="h-3 w-3 text-[#4E97CC]" />
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {editingLetter && (
        <LetterEditorDrawer
          letter={editingLetter}
          onClose={() => setEditingLetter(null)}
        />
      )}
    </div>
  );
};
