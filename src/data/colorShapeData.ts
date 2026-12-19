import type { BilingualSpeechSpec } from '../types';
import { moduleAssetId, moduleAudioKey } from '../services/storage';

export type ColorId = 'red' | 'yellow' | 'blue' | 'green' | 'orange' | 'purple';
export type ShapeId = 'circle' | 'square' | 'triangle' | 'star' | 'heart';

export interface ColorItemDef {
  id: ColorId;
  assetId: string;
  enName: string;
  zhName: string;
  hex: string;
  strokeHex: string;
  lightBg: string;
  emoji: string;
  nameSpec: BilingualSpeechSpec;
  feedPromptSpec: BilingualSpeechSpec;
}

export interface ShapeItemDef {
  id: ShapeId;
  enName: string;
  zhName: string;
  color: string;
  stroke: string;
  lightBg: string;
  nameSpec: BilingualSpeechSpec;
  findPromptSpec: BilingualSpeechSpec;
}

export interface SizeSubjectDef {
  id: string;
  emoji: string;
  bgTint: string;
  borderTint: string;
}

export const COLOR_ITEMS: ColorItemDef[] = [
  {
    id: 'red',
    assetId: moduleAssetId('color', 'red'),
    enName: 'Red',
    zhName: '红色',
    hex: '#EF5B5B',
    strokeHex: '#C63D3D',
    lightBg: '#FDECEC',
    emoji: '🍓',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'red')),
      enAudioPath: 'modules/colors/red_en.mp3',
      enText: 'Red!',
      zhAudioPath: 'modules/colors/red_zh.mp3',
      zhText: '红色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_red_en.mp3',
      enText: 'Feed the red one!',
      zhAudioPath: 'modules/colors/feed_red_zh.mp3',
      zhText: '喂给红色的小怪兽！',
    },
  },
  {
    id: 'yellow',
    assetId: moduleAssetId('color', 'yellow'),
    enName: 'Yellow',
    zhName: '黄色',
    hex: '#F4C430',
    strokeHex: '#C99814',
    lightBg: '#FFF8DF',
    emoji: '🍌',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'yellow')),
      enAudioPath: 'modules/colors/yellow_en.mp3',
      enText: 'Yellow!',
      zhAudioPath: 'modules/colors/yellow_zh.mp3',
      zhText: '黄色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_yellow_en.mp3',
      enText: 'Feed the yellow one!',
      zhAudioPath: 'modules/colors/feed_yellow_zh.mp3',
      zhText: '喂给黄色的小怪兽！',
    },
  },
  {
    id: 'blue',
    assetId: moduleAssetId('color', 'blue'),
    enName: 'Blue',
    zhName: '蓝色',
    hex: '#4A90E2',
    strokeHex: '#2E6CB8',
    lightBg: '#E9F3FE',
    emoji: '🐳',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'blue')),
      enAudioPath: 'modules/colors/blue_en.mp3',
      enText: 'Blue!',
      zhAudioPath: 'modules/colors/blue_zh.mp3',
      zhText: '蓝色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_blue_en.mp3',
      enText: 'Feed the blue one!',
      zhAudioPath: 'modules/colors/feed_blue_zh.mp3',
      zhText: '喂给蓝色的小怪兽！',
    },
  },
  {
    id: 'green',
    assetId: moduleAssetId('color', 'green'),
    enName: 'Green',
    zhName: '绿色',
    hex: '#52B788',
    strokeHex: '#348F64',
    lightBg: '#E8F7F0',
    emoji: '🐸',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'green')),
      enAudioPath: 'modules/colors/green_en.mp3',
      enText: 'Green!',
      zhAudioPath: 'modules/colors/green_zh.mp3',
      zhText: '绿色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_green_en.mp3',
      enText: 'Feed the green one!',
      zhAudioPath: 'modules/colors/feed_green_zh.mp3',
      zhText: '喂给绿色的小怪兽！',
    },
  },
  {
    id: 'orange',
    assetId: moduleAssetId('color', 'orange'),
    enName: 'Orange',
    zhName: '橙色',
    hex: '#F79246',
    strokeHex: '#D16C20',
    lightBg: '#FFF1E5',
    emoji: '🍊',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'orange')),
      enAudioPath: 'modules/colors/orange_en.mp3',
      enText: 'Orange!',
      zhAudioPath: 'modules/colors/orange_zh.mp3',
      zhText: '橙色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_orange_en.mp3',
      enText: 'Feed the orange one!',
      zhAudioPath: 'modules/colors/feed_orange_zh.mp3',
      zhText: '喂给橙色的小怪兽！',
    },
  },
  {
    id: 'purple',
    assetId: moduleAssetId('color', 'purple'),
    enName: 'Purple',
    zhName: '紫色',
    hex: '#9B72CF',
    strokeHex: '#734CA8',
    lightBg: '#F3ECFA',
    emoji: '🍇',
    nameSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('color', 'purple')),
      enAudioPath: 'modules/colors/purple_en.mp3',
      enText: 'Purple!',
      zhAudioPath: 'modules/colors/purple_zh.mp3',
      zhText: '紫色！',
    },
    feedPromptSpec: {
      enAudioPath: 'modules/colors/feed_purple_en.mp3',
      enText: 'Feed the purple one!',
      zhAudioPath: 'modules/colors/feed_purple_zh.mp3',
      zhText: '喂给紫色的小怪兽！',
    },
  },
];

export const SHAPE_ITEMS: ShapeItemDef[] = [
  {
    id: 'circle',
    enName: 'Circle',
    zhName: '圆形',
    color: '#FF8C7A',
    stroke: '#D96252',
    lightBg: '#FFF0ED',
    nameSpec: {
      enAudioPath: 'modules/shapes/circle_en.mp3',
      enText: 'Circle!',
      zhAudioPath: 'modules/shapes/circle_zh.mp3',
      zhText: '圆形！',
    },
    findPromptSpec: {
      enAudioPath: 'modules/shapes/find_circle_en.mp3',
      enText: 'Find the circle!',
      zhAudioPath: 'modules/shapes/find_circle_zh.mp3',
      zhText: '找找圆形在哪里！',
    },
  },
  {
    id: 'square',
    enName: 'Square',
    zhName: '正方形',
    color: '#5CA4DC',
    stroke: '#3B7FB5',
    lightBg: '#EAF4FC',
    nameSpec: {
      enAudioPath: 'modules/shapes/square_en.mp3',
      enText: 'Square!',
      zhAudioPath: 'modules/shapes/square_zh.mp3',
      zhText: '正方形！',
    },
    findPromptSpec: {
      enAudioPath: 'modules/shapes/find_square_en.mp3',
      enText: 'Find the square!',
      zhAudioPath: 'modules/shapes/find_square_zh.mp3',
      zhText: '找找正方形在哪里！',
    },
  },
  {
    id: 'triangle',
    enName: 'Triangle',
    zhName: '三角形',
    color: '#63BA86',
    stroke: '#3F9462',
    lightBg: '#EAF7EF',
    nameSpec: {
      enAudioPath: 'modules/shapes/triangle_en.mp3',
      enText: 'Triangle!',
      zhAudioPath: 'modules/shapes/triangle_zh.mp3',
      zhText: '三角形！',
    },
    findPromptSpec: {
      enAudioPath: 'modules/shapes/find_triangle_en.mp3',
      enText: 'Find the triangle!',
      zhAudioPath: 'modules/shapes/find_triangle_zh.mp3',
      zhText: '找找三角形在哪里！',
    },
  },
  {
    id: 'star',
    enName: 'Star',
    zhName: '星星',
    color: '#F4C430',
    stroke: '#CC9B12',
    lightBg: '#FFF8DF',
    nameSpec: {
      enAudioPath: 'modules/shapes/star_en.mp3',
      enText: 'Star!',
      zhAudioPath: 'modules/shapes/star_zh.mp3',
      zhText: '星星！',
    },
    findPromptSpec: {
      enAudioPath: 'modules/shapes/find_star_en.mp3',
      enText: 'Find the star!',
      zhAudioPath: 'modules/shapes/find_star_zh.mp3',
      zhText: '找找星星在哪里！',
    },
  },
  {
    id: 'heart',
    enName: 'Heart',
    zhName: '爱心',
    color: '#F279A2',
    stroke: '#CC4E79',
    lightBg: '#FDEEF4',
    nameSpec: {
      enAudioPath: 'modules/shapes/heart_en.mp3',
      enText: 'Heart!',
      zhAudioPath: 'modules/shapes/heart_zh.mp3',
      zhText: '爱心！',
    },
    findPromptSpec: {
      enAudioPath: 'modules/shapes/find_heart_en.mp3',
      enText: 'Find the heart!',
      zhAudioPath: 'modules/shapes/find_heart_zh.mp3',
      zhText: '找找爱心在哪里！',
    },
  },
];

export const SIZE_SUBJECTS: SizeSubjectDef[] = [
  { id: 'elephant', emoji: '🐘', bgTint: '#EAF2FC', borderTint: '#9EC2E8' },
  { id: 'car', emoji: '🚗', bgTint: '#FDEEEB', borderTint: '#F0AFA4' },
  { id: 'apple', emoji: '🍎', bgTint: '#FDECEC', borderTint: '#F2A2A2' },
  { id: 'dino', emoji: '🦕', bgTint: '#E9F7F0', borderTint: '#9AD4B7' },
  { id: 'bear', emoji: '🧸', bgTint: '#FFF4E4', borderTint: '#EBC692' },
];

export const SIZE_SPEECH = {
  askBig: {
    enAudioPath: 'modules/sizes/ask_big_en.mp3',
    enText: 'Which one is big?',
    zhAudioPath: 'modules/sizes/ask_big_zh.mp3',
    zhText: '哪一个是大大的？',
  } as BilingualSpeechSpec,
  askSmall: {
    enAudioPath: 'modules/sizes/ask_small_en.mp3',
    enText: 'Which one is small?',
    zhAudioPath: 'modules/sizes/ask_small_zh.mp3',
    zhText: '哪一个是小小的？',
  } as BilingualSpeechSpec,
  big: {
    enAudioPath: 'modules/sizes/big_en.mp3',
    enText: 'Big!',
    zhAudioPath: 'modules/sizes/big_zh.mp3',
    zhText: '大大的！',
  } as BilingualSpeechSpec,
  small: {
    enAudioPath: 'modules/sizes/small_en.mp3',
    enText: 'Small!',
    zhAudioPath: 'modules/sizes/small_zh.mp3',
    zhText: '小小的！',
  } as BilingualSpeechSpec,
};
