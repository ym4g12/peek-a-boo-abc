import type { BilingualSpeechSpec } from '../types';

export type CountingItemId = 'apple' | 'strawberry' | 'dino' | 'star';
export type CountingBuddyId = 'shark' | 'dino';

export interface CountingItemDef {
  id: CountingItemId;
  buddy: CountingBuddyId;
  buddyNameEn: string;
  buddyNameZh: string;
  emoji: string;
  enSingular: string;
  enPlural: string;
  zhUnit: string;
  accentColor: string;
  bgTint: string;
  borderTint: string;
}

export const COUNTING_ITEMS: CountingItemDef[] = [
  {
    id: 'apple',
    buddy: 'shark',
    buddyNameEn: 'Baby Shark',
    buddyNameZh: '小鲨鱼',
    emoji: '🍎',
    enSingular: 'apple',
    enPlural: 'apples',
    zhUnit: '个苹果',
    accentColor: '#DF5A53',
    bgTint: '#FDECEC',
    borderTint: '#F4A6A1',
  },
  {
    id: 'strawberry',
    buddy: 'dino',
    buddyNameEn: 'Baby Dino',
    buddyNameZh: '小恐龙',
    emoji: '🍓',
    enSingular: 'strawberry',
    enPlural: 'strawberries',
    zhUnit: '颗草莓',
    accentColor: '#E0567B',
    bgTint: '#FDECF2',
    borderTint: '#F2A5BC',
  },
  {
    id: 'dino',
    buddy: 'shark',
    buddyNameEn: 'Baby Shark',
    buddyNameZh: '小鲨鱼',
    emoji: '🦕',
    enSingular: 'little dinosaur',
    enPlural: 'little dinosaurs',
    zhUnit: '只小恐龙',
    accentColor: '#4BA178',
    bgTint: '#E8F7EF',
    borderTint: '#9AD4B6',
  },
  {
    id: 'star',
    buddy: 'dino',
    buddyNameEn: 'Baby Dino',
    buddyNameZh: '小恐龙',
    emoji: '⭐',
    enSingular: 'star',
    enPlural: 'stars',
    zhUnit: '颗星星',
    accentColor: '#D69B18',
    bgTint: '#FFF7DF',
    borderTint: '#F2D074',
  },
];

const NUMBER_WORDS_EN = ['', 'One!', 'Two!', 'Three!', 'Four!', 'Five!'];
const NUMBER_WORDS_ZH = ['', '一！', '二！', '三！', '四！', '五！'];

export function getNumberSpeechSpec(n: number): BilingualSpeechSpec {
  const safe = Math.max(1, Math.min(5, n));
  return {
    enAudioPath: `modules/counting/num_${safe}_en.mp3`,
    enText: NUMBER_WORDS_EN[safe],
    zhAudioPath: `modules/counting/num_${safe}_zh.mp3`,
    zhText: NUMBER_WORDS_ZH[safe],
    pauseMs: 240,
  };
}

export function getCountingAskSpec(
  count: number,
  item: CountingItemDef,
): BilingualSpeechSpec {
  const safe = Math.max(1, Math.min(5, count));
  const enNoun = safe === 1 ? item.enSingular : item.enPlural;
  const zhNum = safe === 2 ? '两' : String(safe);
  return {
    enAudioPath: `modules/counting/ask_${safe}_${item.id}_en.mp3`,
    enText: `Give ${item.buddyNameEn} ${safe} ${enNoun}!`,
    zhAudioPath: `modules/counting/ask_${safe}_${item.id}_zh.mp3`,
    zhText: `给${item.buddyNameZh}${zhNum}${item.zhUnit}吧！`,
  };
}
