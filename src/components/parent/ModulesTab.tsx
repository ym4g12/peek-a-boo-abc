import React, { useMemo, useState } from 'react';
import { Camera, Check, Info, Sparkles } from 'lucide-react';
import { ALL_DISCOVERY_ITEMS } from '../../data/animalsVehiclesData';
import { COLOR_ITEMS } from '../../data/colorShapeData';
import { MAX_HOME_MODULES } from '../../data/defaults';
import { EMOTION_ITEMS } from '../../data/emotionsBodyData';
import { MODULES_LIST } from '../../data/modules';
import { useAppStore } from '../../hooks/useAppStore';
import type { ModuleId } from '../../types';
import { AssetEditorDrawer, type CustomizableAssetItem } from './AssetEditorDrawer';

export const ModulesTab: React.FC = () => {
  const { settings, media, toggleHomeModule } = useAppStore();
  const [toast, setToast] = useState<string | null>(null);
  const [customizingModule, setCustomizingModule] = useState<
    'color_shape' | 'animals_vehicles' | 'emotions_body' | null
  >(null);

  const selectedCount = settings.enabledModules.length;
  const isAtMax = selectedCount >= MAX_HOME_MODULES;

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleToggle = (id: ModuleId) => {
    const res = toggleHomeModule(id);
    if (!res.ok) {
      if (res.reason === 'max') {
        showNotice('首页最多同时放 3 个，先关闭一个再开启新的');
      } else if (res.reason === 'min') {
        showNotice('首页至少需要保留 1 个启蒙模块哦');
      }
    } else {
      setToast(null);
    }
  };

  const drawerConfig = useMemo<{
    title: string;
    subtitle: string;
    items: CustomizableAssetItem[];
  } | null>(() => {
    if (customizingModule === 'color_shape') {
      return {
        title: '定制颜色玩具照片与声音',
        subtitle: '上传家里 6 种颜色的真实玩具照片（≤800px 本地保存）',
        items: COLOR_ITEMS.map((c) => ({
          assetId: c.assetId,
          labelZh: c.zhName,
          labelEn: c.enName,
          emoji: c.emoji,
          accentColor: c.strokeHex,
          bgTint: c.lightBg,
          speechSpec: c.nameSpec,
        })),
      };
    }
    if (customizingModule === 'animals_vehicles') {
      return {
        title: '定制动物与车车照片与声音',
        subtitle: '替换为宝宝最爱的玩具车或家里小宠物照片，并可录制专属配音',
        items: ALL_DISCOVERY_ITEMS.map((d) => ({
          assetId: d.assetId,
          labelZh: d.zhName,
          labelEn: d.enName,
          emoji: d.emoji,
          accentColor: d.accentColor,
          bgTint: d.bgTint,
          speechSpec: d.nameSpec,
        })),
      };
    }
    if (customizingModule === 'emotions_body') {
      return {
        title: '定制爸妈情绪表情照片',
        subtitle: '上传爸爸妈妈开心、难过、生气、困了、惊讶的夸张表情照片',
        items: EMOTION_ITEMS.map((e) => ({
          assetId: e.assetId,
          labelZh: e.zhName,
          labelEn: e.enName,
          emoji: e.emoji,
          accentColor: e.accentColor,
          bgTint: e.bgTint,
          speechSpec: e.speechSpec,
        })),
      };
    }
    return null;
  }, [customizingModule]);

  const countCustomFor = (modId: ModuleId): number => {
    const prefixes: Record<string, string[]> = {
      color_shape: ['color:'],
      animals_vehicles: ['animal:', 'vehicle:'],
      emotions_body: ['emotion:'],
    };
    const matched = prefixes[modId];
    if (!matched) return 0;
    const photoCnt = Object.keys(media.modulePhotoUrls).filter((k) =>
      matched.some((p) => k.startsWith(p)),
    ).length;
    const audioCnt = media.moduleAudioKeys.filter((k) =>
      matched.some((p) => k.startsWith(p)),
    ).length;
    return photoCnt + audioCnt;
  };

  return (
    <div className="space-y-4">
      {/* Header counter + toddler focus explanation */}
      <div className="rounded-3xl border-2 border-[#EFE3CE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              首页启蒙模块管理
            </h3>
            <p className="mt-0.5 text-xs text-ink-soft">
              2.5 岁宝宝适合少而精的界面：仅选 1 个时打开直接进入；选 2～3 个时首页展示超大卡片。
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3.5 py-1.5 font-display text-sm font-bold ${
              isAtMax
                ? 'bg-[#FFE8D6] text-[#B85D2A]'
                : 'bg-[#E2F5F0] text-[#2B7A67]'
            }`}
          >
            首页已展示：{selectedCount} / {MAX_HOME_MODULES}
          </span>
        </div>

        {toast && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#FFF3DF] px-3.5 py-2.5 text-xs font-bold text-[#A85E1E] border border-[#F2D19E]">
            <Info className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* All 7 modular cards */}
      <div className="space-y-2.5">
        {MODULES_LIST.map((mod) => {
          const isOn = settings.enabledModules.includes(mod.id);
          const isDisabledOff = !isOn && isAtMax;
          const customizableId =
            mod.id === 'color_shape' ||
            mod.id === 'animals_vehicles' ||
            mod.id === 'emotions_body'
              ? mod.id
              : null;
          const customCount = countCustomFor(mod.id);

          return (
            <div
              key={mod.id}
              style={{
                borderColor: isOn ? mod.borderTint : '#EFE3CE',
                backgroundColor: isOn ? '#FFFFFF' : '#FAF7F2',
              }}
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition-all ${
                isDisabledOff ? 'opacity-65' : ''
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div
                  style={{ backgroundColor: mod.bgTint }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
                >
                  {mod.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-base font-bold text-ink">
                      {mod.titleZh}
                    </span>
                    <span className="text-xs font-semibold text-ink-soft/80">
                      {mod.titleEn}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-soft">
                    {mod.subtitleZh}
                  </p>

                  {customizableId ? (
                    <button
                      type="button"
                      onClick={() => setCustomizingModule(customizableId)}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FFF2E4] px-2.5 py-1 text-[11px] font-bold text-[#B86128] hover:bg-[#FFE3C7]"
                    >
                      <Camera className="h-3 w-3" />
                      <span>
                        定制照片 / 录音{customCount > 0 ? `（已定 ${customCount} 项）` : ''}
                      </span>
                    </button>
                  ) : mod.id === 'abc' ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[11px] font-bold text-ink-soft">
                      <Sparkles className="h-3 w-3" />
                      字母照片/录音请在「通用与字母」页定制
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={isOn}
                aria-label={`${isOn ? '关闭' : '开启'} ${mod.titleZh}`}
                onClick={() => handleToggle(mod.id)}
                className={`relative flex h-9 w-16 shrink-0 items-center rounded-full p-1 transition-colors ${
                  isOn
                    ? 'bg-[#4EB59C]'
                    : isDisabledOff
                      ? 'bg-[#D8CFC2] cursor-not-allowed'
                      : 'bg-[#D8CFC2] hover:bg-[#CBBFA9]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                    isOn ? 'translate-x-7 text-[#2F856F]' : 'translate-x-0 text-ink-soft/40'
                  }`}
                >
                  {isOn && <Check className="h-4 w-4" strokeWidth={3} />}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {drawerConfig && (
        <AssetEditorDrawer
          title={drawerConfig.title}
          subtitle={drawerConfig.subtitle}
          items={drawerConfig.items}
          onClose={() => setCustomizingModule(null)}
        />
      )}
    </div>
  );
};
