import type { LanguageMode, ModuleDefinition, ModuleId } from '../types';

export const ALL_MODULE_IDS: ModuleId[] = [
  'abc',
  'color_shape',
  'animals_vehicles',
  'counting',
  'habits',
  'emotions_body',
  'music_stamp',
];

export const MODULES_LIST: ModuleDefinition[] = [
  {
    id: 'abc',
    titleZh: 'ABC 字母乐园',
    titleEn: 'ABC Park',
    subtitleZh: '躲猫猫 · 喂怪兽 · 字母歌',
    subtitleEn: 'Peek-a-Boo · Monster · ABC Song',
    emoji: '🔤',
    badgeEmoji: '🎁',
    accentColor: '#E57A44',
    bgTint: '#FFEFE2',
    borderTint: '#F4B98F',
    hasCustomAssets: true,
  },
  {
    id: 'color_shape',
    titleZh: '颜色形状大小',
    titleEn: 'Colors & Shapes',
    subtitleZh: '变色怪兽 · 找影子 · 大和小',
    subtitleEn: 'Colors · Shadows · Big & Small',
    emoji: '🎨',
    badgeEmoji: '⭐',
    accentColor: '#3D9E86',
    bgTint: '#E4F6F1',
    borderTint: '#93D6C4',
    hasCustomAssets: true,
  },
  {
    id: 'animals_vehicles',
    titleZh: '动物与交通工具',
    titleEn: 'Animals & Vehicles',
    subtitleZh: '听声辨物 · 小动物 & 工程车',
    subtitleEn: 'Listen & Find · Pets & Trucks',
    emoji: '🚒',
    badgeEmoji: '🐶',
    accentColor: '#4A89C7',
    bgTint: '#E6F2FC',
    borderTint: '#99C4EC',
    hasCustomAssets: true,
  },
  {
    id: 'counting',
    titleZh: '1–5 快乐数感',
    titleEn: '1–5 Counting',
    subtitleZh: '喂小鲨鱼与小恐龙数一数',
    subtitleEn: 'Count & Feed Little Friends',
    emoji: '🍎',
    badgeEmoji: '🦈',
    accentColor: '#D96459',
    bgTint: '#FDECE9',
    borderTint: '#F2ACA4',
    hasCustomAssets: false,
  },
  {
    id: 'habits',
    titleZh: '生活好习惯',
    titleEn: 'Daily Habits',
    subtitleZh: '刷牙 · 洗小手 · 收拾玩具',
    subtitleEn: 'Brush · Wash · Tidy Up',
    emoji: '🪥',
    badgeEmoji: '🫧',
    accentColor: '#569F6E',
    bgTint: '#E7F5EC',
    borderTint: '#9DD2AE',
    hasCustomAssets: false,
  },
  {
    id: 'emotions_body',
    titleZh: '情绪与身体部位',
    titleEn: 'Feelings & Body',
    subtitleZh: '情绪安抚 · 点点五官小手脚',
    subtitleEn: 'Emotions · Eyes, Nose & More',
    emoji: '😊',
    badgeEmoji: '💛',
    accentColor: '#C9872B',
    bgTint: '#FFF4DC',
    borderTint: '#F2CE7E',
    hasCustomAssets: true,
  },
  {
    id: 'music_stamp',
    titleZh: '音乐与魔法印章',
    titleEn: 'Music & Stamps',
    subtitleZh: '彩虹五音木琴 · 魔法印章画板',
    subtitleEn: 'Xylophone · Magic Stamp Canvas',
    emoji: '🎹',
    badgeEmoji: '✨',
    accentColor: '#8B6BC2',
    bgTint: '#F1EBFA',
    borderTint: '#C6B0EB',
    hasCustomAssets: false,
  },
];

export const MODULES_MAP: Record<ModuleId, ModuleDefinition> = MODULES_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ModuleId, ModuleDefinition>,
);

export function getModulePrimaryTitle(
  mod: ModuleDefinition,
  languageMode: LanguageMode,
): string {
  if (languageMode === 'en') return mod.titleEn;
  return mod.titleZh;
}

export function getModuleSecondaryTitle(
  mod: ModuleDefinition,
  languageMode: LanguageMode,
): string {
  if (languageMode === 'en') return mod.subtitleEn;
  if (languageMode === 'zh') return mod.subtitleZh;
  return mod.titleEn;
}
