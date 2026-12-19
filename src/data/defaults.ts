import type { AppSettings, GlobalPraiseSlot, LetterId } from '../types';

export const DEFAULT_BABY_NAME = 'Michael';

/**
 * Michael's starter letter pool:
 * Fish (F), Noodle (N), Orange (O), Queen (Q), Shark (S), Whale (W), Zebra (Z)
 */
export const STARTER_LETTERS: LetterId[] = ['F', 'N', 'O', 'Q', 'S', 'W', 'Z'];

export const ALL_LETTERS: LetterId[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G',
  'H', 'I', 'J', 'K', 'L', 'M', 'N',
  'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y', 'Z',
];

export const GLOBAL_PRAISE_SLOTS: GlobalPraiseSlot[] = [
  { id: 'global_praise_1', label: '夸奖语 #1（例：Yay! Good job, Michael!）' },
  { id: 'global_praise_2', label: '夸奖语 #2（例：宝宝太棒啦！）' },
  { id: 'global_praise_3', label: '夸奖语 #3（例：Woohoo! High five!）' },
  { id: 'global_praise_4', label: '夸奖语 #4（例：真聪明，找对啦！）' },
  { id: 'global_praise_5', label: '夸奖语 #5（例：妈妈/爸爸爱你！）' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  babyName: DEFAULT_BABY_NAME,
  unlockedLetters: [...STARTER_LETTERS],
  monsterChoices: 2,
  sleepLimit: '5min',
  customWords: {},
};
