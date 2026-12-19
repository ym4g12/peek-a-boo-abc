export type LetterId =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N'
  | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U'
  | 'V' | 'W' | 'X' | 'Y' | 'Z';

export type PlayMode = 'peekaboo' | 'monster' | 'sing';

export type ModuleId =
  | 'abc'
  | 'color_shape'
  | 'animals_vehicles'
  | 'counting'
  | 'habits'
  | 'emotions_body'
  | 'music_stamp';

export type LanguageMode = 'en' | 'bilingual' | 'zh';

export type CountingMax = 3 | 5;

export type SleepLimit = '3min' | '5min' | '8min' | '6letters' | 'unlimited';

export type MonsterChoiceCount = 2 | 3;

export type CustomAssetCategory = 'color' | 'emotion' | 'animal' | 'vehicle';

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

export interface ModuleDefinition {
  id: ModuleId;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  emoji: string;
  badgeEmoji: string;
  accentColor: string;
  bgTint: string;
  borderTint: string;
  hasCustomAssets: boolean;
}

export interface BilingualSpeechSpec {
  /** Optional IndexedDB key for parent custom recording (highest priority) */
  customAudioKey?: string;
  /** Relative path under public/audio/, e.g. 'modules/colors/red_en.mp3' */
  enAudioPath?: string;
  enText: string;
  /** Relative path under public/audio/, e.g. 'modules/colors/red_zh.mp3' */
  zhAudioPath?: string;
  zhText: string;
  /** Pause between EN and ZH in bilingual mode (default 350ms) */
  pauseMs?: number;
}

export interface AppSettings {
  babyName: string;
  unlockedLetters: LetterId[];
  monsterChoices: MonsterChoiceCount;
  sleepLimit: SleepLimit;
  customWords: Partial<Record<LetterId, string>>;
  enabledModules: ModuleId[];
  languageMode: LanguageMode;
  countingMax: CountingMax;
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
  /** Object URLs for custom module item photos (key: `${category}:${itemId}`) */
  modulePhotoUrls: Record<string, string>;
  /** Module item keys with parent custom audio (key: `${category}:${itemId}`) */
  moduleAudioKeys: string[];
}

export interface SerializedMediaItem {
  mimeType: string;
  base64: string;
}

export interface BackupPackage {
  version: 1 | 2;
  exportedAt: string;
  appName: 'Peek-a-Boo ABC';
  settings: AppSettings;
  media: {
    photos: Partial<Record<LetterId, SerializedMediaItem>>;
    wordAudio: Partial<Record<LetterId, SerializedMediaItem>>;
    letterPraise: Partial<Record<LetterId, SerializedMediaItem>>;
    globalPraise: Record<string, SerializedMediaItem>;
    modulePhotos?: Record<string, SerializedMediaItem>;
    moduleAudio?: Record<string, SerializedMediaItem>;
  };
}
