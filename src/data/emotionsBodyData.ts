import type { BilingualSpeechSpec } from '../types';
import { moduleAssetId, moduleAudioKey } from '../services/storage';

export type EmotionId = 'happy' | 'sad' | 'angry' | 'sleepy' | 'surprised';
export type BodyPartId = 'eyes' | 'nose' | 'mouth' | 'ears' | 'hands' | 'feet';

export interface EmotionItemDef {
  id: EmotionId;
  assetId: string;
  enName: string;
  zhName: string;
  emoji: string;
  accentColor: string;
  bgTint: string;
  borderTint: string;
  needsComfort: boolean;
  comfortLabelEn?: string;
  comfortLabelZh?: string;
  comfortType?: 'breath' | 'hug';
  speechSpec: BilingualSpeechSpec;
}

export interface BodyPartDef {
  id: BodyPartId;
  enName: string;
  zhName: string;
  emoji: string;
  nameSpec: BilingualSpeechSpec;
  whereSpec: BilingualSpeechSpec;
}

export const EMOTION_ITEMS: EmotionItemDef[] = [
  {
    id: 'happy',
    assetId: moduleAssetId('emotion', 'happy'),
    enName: 'Happy',
    zhName: '开心',
    emoji: '😄',
    accentColor: '#E59A1A',
    bgTint: '#FFF6D8',
    borderTint: '#F2CF76',
    needsComfort: false,
    speechSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('emotion', 'happy')),
      enAudioPath: 'modules/emotions/happy_en.mp3',
      enText: 'Happy! Haha!',
      zhAudioPath: 'modules/emotions/happy_zh.mp3',
      zhText: '开心！哈哈！',
    },
  },
  {
    id: 'sad',
    assetId: moduleAssetId('emotion', 'sad'),
    enName: 'Sad',
    zhName: '难过',
    emoji: '😢',
    accentColor: '#4E8EC9',
    bgTint: '#EAF3FC',
    borderTint: '#9EC5EB',
    needsComfort: true,
    comfortLabelEn: 'Give a Big Hug',
    comfortLabelZh: '抱一抱',
    comfortType: 'hug',
    speechSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('emotion', 'sad')),
      enAudioPath: 'modules/emotions/sad_en.mp3',
      enText: "Sad. It's okay!",
      zhAudioPath: 'modules/emotions/sad_zh.mp3',
      zhText: '难过，没关系哦！',
    },
  },
  {
    id: 'angry',
    assetId: moduleAssetId('emotion', 'angry'),
    enName: 'Angry',
    zhName: '生气',
    emoji: '😠',
    accentColor: '#DF5E52',
    bgTint: '#FDECEB',
    borderTint: '#F2A9A2',
    needsComfort: true,
    comfortLabelEn: 'Deep Breath & Blow',
    comfortLabelZh: '吹口气变开心',
    comfortType: 'breath',
    speechSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('emotion', 'angry')),
      enAudioPath: 'modules/emotions/angry_en.mp3',
      enText: "Angry! Let's take a deep breath!",
      zhAudioPath: 'modules/emotions/angry_zh.mp3',
      zhText: '生气啦，深呼吸一下吧！',
    },
  },
  {
    id: 'sleepy',
    assetId: moduleAssetId('emotion', 'sleepy'),
    enName: 'Sleepy',
    zhName: '困了',
    emoji: '😴',
    accentColor: '#7A6BC4',
    bgTint: '#F0ECFA',
    borderTint: '#C1B3EB',
    needsComfort: false,
    speechSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('emotion', 'sleepy')),
      enAudioPath: 'modules/emotions/sleepy_en.mp3',
      enText: 'Sleepy! Time to rest!',
      zhAudioPath: 'modules/emotions/sleepy_zh.mp3',
      zhText: '困啦，打个哈欠！',
    },
  },
  {
    id: 'surprised',
    assetId: moduleAssetId('emotion', 'surprised'),
    enName: 'Surprised',
    zhName: '惊讶',
    emoji: '😮',
    accentColor: '#4BA184',
    bgTint: '#E7F6F1',
    borderTint: '#9AD4C1',
    needsComfort: false,
    speechSpec: {
      customAudioKey: moduleAudioKey(moduleAssetId('emotion', 'surprised')),
      enAudioPath: 'modules/emotions/surprised_en.mp3',
      enText: 'Surprised! Oh wow!',
      zhAudioPath: 'modules/emotions/surprised_zh.mp3',
      zhText: '惊讶！哇哦！',
    },
  },
];

export const CALM_SPEECH = {
  breath: {
    enAudioPath: 'modules/emotions/calm_breath_en.mp3',
    enText: 'Deep breath! Blow rainbow bubbles! All happy now!',
    zhAudioPath: 'modules/emotions/calm_breath_zh.mp3',
    zhText: '呼，吹出彩虹泡泡，心情变好啦！',
  } as BilingualSpeechSpec,
  hug: {
    enAudioPath: 'modules/emotions/calm_hug_en.mp3',
    enText: 'Big warm hug! Feeling happy again!',
    zhAudioPath: 'modules/emotions/calm_hug_zh.mp3',
    zhText: '大大的抱抱，又开心起来啦！',
  } as BilingualSpeechSpec,
};

export const BODY_PART_ITEMS: BodyPartDef[] = [
  {
    id: 'eyes',
    enName: 'Eyes',
    zhName: '眼睛',
    emoji: '👀',
    nameSpec: {
      enAudioPath: 'modules/body/eyes_en.mp3',
      enText: 'Eyes!',
      zhAudioPath: 'modules/body/eyes_zh.mp3',
      zhText: '眼睛！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_eyes_en.mp3',
      enText: 'Where are the eyes?',
      zhAudioPath: 'modules/body/where_eyes_zh.mp3',
      zhText: '眼睛在哪里呀？',
    },
  },
  {
    id: 'nose',
    enName: 'Nose',
    zhName: '鼻子',
    emoji: '👃',
    nameSpec: {
      enAudioPath: 'modules/body/nose_en.mp3',
      enText: 'Nose!',
      zhAudioPath: 'modules/body/nose_zh.mp3',
      zhText: '鼻子！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_nose_en.mp3',
      enText: 'Where is the nose?',
      zhAudioPath: 'modules/body/where_nose_zh.mp3',
      zhText: '鼻子在哪里呀？',
    },
  },
  {
    id: 'mouth',
    enName: 'Mouth',
    zhName: '嘴巴',
    emoji: '👄',
    nameSpec: {
      enAudioPath: 'modules/body/mouth_en.mp3',
      enText: 'Mouth!',
      zhAudioPath: 'modules/body/mouth_zh.mp3',
      zhText: '嘴巴！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_mouth_en.mp3',
      enText: 'Where is the mouth?',
      zhAudioPath: 'modules/body/where_mouth_zh.mp3',
      zhText: '嘴巴在哪里呀？',
    },
  },
  {
    id: 'ears',
    enName: 'Ears',
    zhName: '耳朵',
    emoji: '👂',
    nameSpec: {
      enAudioPath: 'modules/body/ears_en.mp3',
      enText: 'Ears!',
      zhAudioPath: 'modules/body/ears_zh.mp3',
      zhText: '耳朵！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_ears_en.mp3',
      enText: 'Where are the ears?',
      zhAudioPath: 'modules/body/where_ears_zh.mp3',
      zhText: '耳朵在哪里呀？',
    },
  },
  {
    id: 'hands',
    enName: 'Hands',
    zhName: '小手',
    emoji: '👐',
    nameSpec: {
      enAudioPath: 'modules/body/hands_en.mp3',
      enText: 'Hands!',
      zhAudioPath: 'modules/body/hands_zh.mp3',
      zhText: '小手！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_hands_en.mp3',
      enText: 'Where are the hands?',
      zhAudioPath: 'modules/body/where_hands_zh.mp3',
      zhText: '小手在哪里呀？',
    },
  },
  {
    id: 'feet',
    enName: 'Feet',
    zhName: '小脚',
    emoji: '🦶',
    nameSpec: {
      enAudioPath: 'modules/body/feet_en.mp3',
      enText: 'Feet!',
      zhAudioPath: 'modules/body/feet_zh.mp3',
      zhText: '小脚！',
    },
    whereSpec: {
      enAudioPath: 'modules/body/where_feet_en.mp3',
      enText: 'Where are the feet?',
      zhAudioPath: 'modules/body/where_feet_zh.mp3',
      zhText: '小脚在哪里呀？',
    },
  },
];
