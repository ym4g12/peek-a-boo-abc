export type LetterId =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N'
  | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U'
  | 'V' | 'W' | 'X' | 'Y' | 'Z';

export type PlayMode = 'peekaboo' | 'monster' | 'sing';

export type SleepLimit = '3min' | '5min' | '8min' | '6letters' | 'unlimited';

export type MonsterChoiceCount = 2 | 3;

export interface LetterDefinition {
  id: LetterId;
  upper: LetterId;
  lower: string;
  word: string;
  phonics: string;
  phrase: string;
  ttsPhonics: string;
  emoji: string;
  color: string;
  bgTint: string;
}

export interface AppSettings {
  babyName: string;
  unlockedLetters: LetterId[];
  monsterChoices: MonsterChoiceCount;
  sleepLimit: SleepLimit;
  customWords: Partial<Record<LetterId, string>>;
}

export interface GlobalPraiseSlot {
  id: string;
  label: string;
}

export interface MediaRegistry {
  /** Object URLs for parent-uploaded letter photos */
  photoUrls: Partial<Record<LetterId, string>>;
  /** Letters with parent-recorded word/phonics audio */
  wordAudioLetters: LetterId[];
  /** Letters with parent-recorded letter-specific praise audio */
  letterPraiseLetters: LetterId[];
  /** Global praise slot IDs that have custom recordings */
  globalPraiseSlots: string[];
}

export interface BackupPackage {
  version: 1;
  exportedAt: string;
  appName: 'Peek-a-Boo ABC';
  settings: AppSettings;
  media: {
    photos: Partial<Record<LetterId, { mimeType: string; base64: string }>>;
    wordAudio: Partial<Record<LetterId, { mimeType: string; base64: string }>>;
    letterPraise: Partial<Record<LetterId, { mimeType: string; base64: string }>>;
    globalPraise: Record<string, { mimeType: string; base64: string }>;
  };
}
