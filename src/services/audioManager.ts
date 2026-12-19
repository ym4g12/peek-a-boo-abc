import { DEFAULT_BABY_NAME } from '../data/defaults';
import { getDisplayWord, LETTERS_MAP } from '../data/letters';
import type {
  AppSettings,
  BilingualSpeechSpec,
  LanguageMode,
  LetterId,
} from '../types';
import {
  getMediaBlob,
  globalPraiseKey,
  letterPraiseKey,
  wordAudioKey,
} from './storage';

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

// Gentle C-major pentatonic scale frequencies (C5, D5, E5, G5, A5, C6, D6, E6)
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

// Warm lower-register C-major pentatonic keys for the Rainbow Xylophone (C4, D4, E4, G4, A4, C5)
const XYLOPHONE_KEYS_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

interface TrimmedAudioBuffer {
  buffer: AudioBuffer;
  trimStart: number;
  trimDuration: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Scans decoded PCM samples to trim dead leading/trailing silence added by TTS encoders.
 * Ensures sung letters hit crisply on the musical beat with zero awkward dead air.
 */
function computeTrimBounds(buffer: AudioBuffer): TrimmedAudioBuffer {
  const data = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const len = data.length;
  const startThreshold = 0.014;
  const endThreshold = 0.01;

  let startSample = 0;
  for (let i = 0; i < len; i += 1) {
    if (Math.abs(data[i]) >= startThreshold) {
      startSample = Math.max(0, i - Math.floor(sampleRate * 0.02));
      break;
    }
  }

  let endSample = len;
  for (let i = len - 1; i > startSample; i -= 1) {
    if (Math.abs(data[i]) >= endThreshold) {
      endSample = Math.min(len, i + Math.floor(sampleRate * 0.06));
      break;
    }
  }

  const trimStart = startSample / sampleRate;
  const trimDuration = Math.max(0.18, (endSample - startSample) / sampleRate);
  return { buffer, trimStart, trimDuration };
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private ctxUnlocked = false;
  private audioElUnlocked = false;
  private isAudioElBusy = false;
  private playToken = 0;
  private lullabyTimer: number | null = null;
  private cachedEnVoice: SpeechSynthesisVoice | null = null;
  private cachedZhVoice: SpeechSynthesisVoice | null = null;

  // Web Audio buffer cache & active voice source (used by melodic ABC song)
  private singBufferCache = new Map<string, TrimmedAudioBuffer>();
  private singBufferPending = new Map<string, Promise<TrimmedAudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceStopResolve: (() => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        this.cachedEnVoice = this.pickBestVoice('en');
        this.cachedZhVoice = this.pickBestVoice('zh');
      };
      refreshVoices();
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  /**
   * Unlocks Web Audio API & HTMLAudioElement safely on user gestures
   * (essential for iOS Safari / iPadOS standalone PWA).
   *
   * Important: never clobbers an actively playing audio element!
   */
  public unlock(fromUserGesture = false): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (fromUserGesture && ctx && !this.ctxUnlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        this.ctxUnlocked = true;
      } catch {
        // ignore
      }
    }

    if (fromUserGesture && !this.audioElUnlocked && !this.isAudioElBusy) {
      const el = this.ensureAudioElement();
      if (el) {
        el.src = SILENT_WAV_DATA_URI;
        el.volume = 0.01;
        el.play()
          .then(() => {
            this.audioElUnlocked = true;
            // Only pause if nothing else started playing on this element in the meantime!
            if (!this.isAudioElBusy && el.src === SILENT_WAV_DATA_URI) {
              el.pause();
              el.currentTime = 0;
            }
            el.volume = 1;
          })
          .catch(() => {
            el.volume = 1;
          });
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    return this.ctx;
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const el = document.createElement('audio');
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.preload = 'auto';
      this.audioEl = el;
    }
    return this.audioEl;
  }

  public stopSpeech(): void {
    this.playToken += 1;
    this.isAudioElBusy = false;

    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.activeVoiceStopResolve) {
      const fn = this.activeVoiceStopResolve;
      this.activeVoiceStopResolve = null;
      fn();
    }

    if (this.audioEl) {
      try {
        this.audioEl.onended = null;
        this.audioEl.onerror = null;
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.revokeActiveUrl();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private revokeActiveUrl(): void {
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
  }

  private pickBestVoice(langPrefix: 'en' | 'zh'): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const matched = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (!matched.length) return langPrefix === 'en' ? (voices[0] ?? null) : null;

    const preferredNames =
      langPrefix === 'zh'
        ? [
            'xiaoyi',
            'xiaoxiao',
            'tingting',
            'ting-ting',
            'meijia',
            'sinji',
            'google 普通话',
            'natural',
            'enhanced',
          ]
        : [
            'ana',
            'aria',
            'samantha',
            'ava',
            'allison',
            'karen',
            'google us english',
            'natural',
            'enhanced',
            'premium',
          ];

    for (const needle of preferredNames) {
      const hit = matched.find((v) => v.name.toLowerCase().includes(needle));
      if (hit) return hit;
    }

    const exact = langPrefix === 'zh' ? 'zh-CN' : 'en-US';
    return matched.find((v) => v.lang === exact) ?? matched[0] ?? null;
  }

  private waitAbortable(ms: number, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        resolve(false);
        return;
      }
      window.setTimeout(() => {
        resolve(token === this.playToken);
      }, ms);
    });
  }

  private playUrl(url: string, token: number, isObjectUrl = false): Promise<boolean> {
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        if (isObjectUrl) URL.revokeObjectURL(url);
        resolve(false);
        return;
      }
      const el = this.ensureAudioElement();
      if (!el) {
        if (isObjectUrl) URL.revokeObjectURL(url);
        resolve(false);
        return;
      }

      this.revokeActiveUrl();
      if (isObjectUrl) {
        this.activeObjectUrl = url;
      }

      this.isAudioElBusy = true;
      let settled = false;
      let safetyTimer: number | null = null;

      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        el.onended = null;
        el.onerror = null;
        if (token === this.playToken) {
          this.isAudioElBusy = false;
        }
        if (isObjectUrl && this.activeObjectUrl === url) {
          this.revokeActiveUrl();
        }
        resolve(ok);
      };

      // Safety net in case mobile browser never fires ended on a stalled network request
      safetyTimer = window.setTimeout(() => finish(false), 18000);

      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.volume = 1;
      el.src = url;

      const playPromise = el.play();
      if (playPromise) {
        playPromise
          .then(() => {
            this.audioElUnlocked = true;
          })
          .catch(() => finish(false));
      }
    });
  }

  public async playBlob(blob: Blob): Promise<boolean> {
    this.unlock(true);
    this.stopSpeech();
    const token = this.playToken;
    const url = URL.createObjectURL(blob);
    return this.playUrl(url, token, true);
  }

  private speakFallback(
    text: string,
    token: number,
    lang: 'en-US' | 'zh-CN' = 'en-US',
  ): Promise<void> {
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        resolve();
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      let settled = false;
      let safetyTimer: number | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        resolve();
      };

      // iOS Safari occasionally drops utterance.onend — ensure promise always resolves cleanly
      const estMs = Math.max(4500, Math.min(10000, text.length * 260));
      safetyTimer = window.setTimeout(finish, estMs);

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = lang === 'zh-CN' ? 0.9 : 0.85;
        utter.pitch = lang === 'zh-CN' ? 1.06 : 1.08;
        const voice =
          lang === 'zh-CN'
            ? (this.cachedZhVoice ?? this.pickBestVoice('zh'))
            : (this.cachedEnVoice ?? this.pickBestVoice('en'));
        if (voice) utter.voice = voice;
        utter.onend = finish;
        utter.onerror = finish;
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    });
  }

  private async playMp3OrSpeak(
    relativeAudioPath: string | null | undefined,
    fallbackText: string,
    token: number,
    lang: 'en-US' | 'zh-CN' = 'en-US',
  ): Promise<boolean> {
    if (token !== this.playToken) return false;
    if (relativeAudioPath) {
      const ok = await this.playUrl(`./audio/${relativeAudioPath}`, token, false);
      if (ok) return token === this.playToken;
      if (token !== this.playToken) return false;
    }
    await this.speakFallback(fallbackText, token, lang);
    return token === this.playToken;
  }

  private async speakBilingualWithToken(
    spec: BilingualSpeechSpec,
    languageMode: LanguageMode,
    token: number,
  ): Promise<boolean> {
    if (token !== this.playToken) return false;

    if (spec.customAudioKey) {
      const customBlob = await getMediaBlob(spec.customAudioKey);
      if (token !== this.playToken) return false;
      if (customBlob && customBlob.size > 0) {
        const ok = await this.playUrl(URL.createObjectURL(customBlob), token, true);
        if (ok || token !== this.playToken) return ok && token === this.playToken;
      }
    }

    if (languageMode === 'en') {
      return this.playMp3OrSpeak(spec.enAudioPath, spec.enText, token, 'en-US');
    }

    if (languageMode === 'zh') {
      return this.playMp3OrSpeak(spec.zhAudioPath, spec.zhText, token, 'zh-CN');
    }

    // Bilingual: English first, pause ~350ms, then Chinese
    const enOk = await this.playMp3OrSpeak(spec.enAudioPath, spec.enText, token, 'en-US');
    if (!enOk || token !== this.playToken) return false;

    const stillActive = await this.waitAbortable(spec.pauseMs ?? 350, token);
    if (!stillActive) return false;

    return this.playMp3OrSpeak(spec.zhAudioPath, spec.zhText, token, 'zh-CN');
  }

  // =========================================================================
  // Bilingual Speech API for all 7 Modules
  // =========================================================================

  /**
   * Speaks a single bilingual prompt/label according to languageMode:
   * - Parent custom recording (if customAudioKey exists in IndexedDB)
   * - EN only / ZH only / Bilingual (EN -> 350ms pause -> ZH)
   * Returns true if finished completely without interruption.
   */
  public async speakBilingual(
    spec: BilingualSpeechSpec,
    languageMode: LanguageMode,
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;
    return this.speakBilingualWithToken(spec, languageMode, token);
  }

  /**
   * Speaks multiple bilingual phrases sequentially (e.g. gentle zero-frustration redirect).
   */
  public async speakBilingualSequence(
    specs: BilingualSpeechSpec[],
    languageMode: LanguageMode,
    gapMs = 220,
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;

    for (let i = 0; i < specs.length; i += 1) {
      if (token !== this.playToken) return false;
      const ok = await this.speakBilingualWithToken(specs[i], languageMode, token);
      if (!ok || token !== this.playToken) return false;
      if (i < specs.length - 1) {
        const keepGoing = await this.waitAbortable(gapMs, token);
        if (!keepGoing) return false;
      }
    }
    return token === this.playToken;
  }

  // =========================================================================
  // High-level ABC Voice Methods (Priority: Parent Recording -> Local MP3 -> WebSpeech)
  // =========================================================================

  /** Speaks just the letter name: "S!" */
  public async speakLetterName(letter: LetterId): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;
    const low = letter.toLowerCase();
    return this.playMp3OrSpeak(`letters/${low}_name.mp3`, `${letter}!`, token, 'en-US');
  }

  /**
   * Speaks letter phonics & word:
   * 1. Parent custom word recording (IndexedDB)
   * 2. Local MP3 (if word is still default)
   * 3. Web Speech API fallback (or when parent edited custom word without recording)
   */
  public async speakLetterPhonics(
    letter: LetterId,
    settings: AppSettings,
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;

    const customBlob = await getMediaBlob(wordAudioKey(letter));
    if (token !== this.playToken) return false;
    if (customBlob && customBlob.size > 0) {
      const ok = await this.playUrl(URL.createObjectURL(customBlob), token, true);
      if (ok || token !== this.playToken) return ok && token === this.playToken;
    }

    const def = LETTERS_MAP[letter];
    const activeWord = getDisplayWord(letter, settings.customWords);
    const hasCustomWord = activeWord.toLowerCase() !== def.word.toLowerCase();

    if (!hasCustomWord) {
      return this.playMp3OrSpeak(
        `letters/${def.lower}_phonics.mp3`,
        def.ttsPhonics,
        token,
        'en-US',
      );
    }
    await this.speakFallback(`${def.upper} is for ${activeWord}! ${activeWord}!`, token, 'en-US');
    return token === this.playToken;
  }

  /** "Where is S?" */
  public async speakWhereIs(letter: LetterId): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;
    return this.playMp3OrSpeak(
      `prompts/where_is_${letter.toLowerCase()}.mp3`,
      `Where is ${letter}?`,
      token,
      'en-US',
    );
  }

  /** Gentle zero-frustration guidance: "That's F! Let's find S!" */
  public async speakGentleRedirect(
    tappedLetter: LetterId,
    targetLetter: LetterId,
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;
    const firstOk = await this.playMp3OrSpeak(
      `prompts/thats_${tappedLetter.toLowerCase()}.mp3`,
      `That's ${tappedLetter}!`,
      token,
      'en-US',
    );
    if (!firstOk || token !== this.playToken) return false;
    return this.playMp3OrSpeak(
      `prompts/lets_find_${targetLetter.toLowerCase()}.mp3`,
      `Let's find ${targetLetter}!`,
      token,
      'en-US',
    );
  }

  /**
   * Speaks celebration praise for ANY module:
   * 1. Parent letter-specific praise recording (if letter provided & recorded)
   * 2. Random parent global praise recording (if any exist)
   * 3. Default praise matching settings.languageMode (EN / Bilingual / ZH)
   * Returns true if finished uninterrupted.
   */
  public async speakPraise(
    settings: AppSettings,
    globalPraiseSlotIds: string[],
    letter?: LetterId,
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;

    if (letter) {
      const letterBlob = await getMediaBlob(letterPraiseKey(letter));
      if (token !== this.playToken) return false;
      if (letterBlob && letterBlob.size > 0) {
        const ok = await this.playUrl(URL.createObjectURL(letterBlob), token, true);
        if (ok || token !== this.playToken) return ok && token === this.playToken;
      }
    }

    if (globalPraiseSlotIds.length > 0) {
      const chosenSlot =
        globalPraiseSlotIds[Math.floor(Math.random() * globalPraiseSlotIds.length)];
      const globalBlob = await getMediaBlob(globalPraiseKey(chosenSlot));
      if (token !== this.playToken) return false;
      if (globalBlob && globalBlob.size > 0) {
        const ok = await this.playUrl(URL.createObjectURL(globalBlob), token, true);
        if (ok || token !== this.playToken) return ok && token === this.playToken;
      }
    }

    const playDefaultEnglishPraise = async (): Promise<boolean> => {
      const name = settings.babyName.trim() || DEFAULT_BABY_NAME;
      const isDefaultName = name.toLowerCase() === DEFAULT_BABY_NAME.toLowerCase();

      if (isDefaultName) {
        const idx = 1 + Math.floor(Math.random() * 5);
        return this.playMp3OrSpeak(
          `praise/praise_${idx}.mp3`,
          `Yay! Good job, ${name}!`,
          token,
          'en-US',
        );
      }

      const idx = 1 + Math.floor(Math.random() * 3);
      return this.playMp3OrSpeak(
        `praise/praise_generic_${idx}.mp3`,
        `Yay! Good job, ${name}!`,
        token,
        'en-US',
      );
    };

    const zhLines = [
      { path: 'modules/praise_zh/praise_zh_1.mp3', text: '太棒啦！宝宝真聪明！' },
      { path: 'modules/praise_zh/praise_zh_2.mp3', text: '耶！答对啦！' },
      { path: 'modules/praise_zh/praise_zh_3.mp3', text: '好厉害呀，给你击掌！' },
    ];
    const zhShort = zhLines[Math.floor(Math.random() * zhLines.length)];

    if (settings.languageMode === 'zh') {
      return this.playMp3OrSpeak(zhShort.path, zhShort.text, token, 'zh-CN');
    }

    if (settings.languageMode === 'bilingual' && !letter) {
      // Keep bilingual celebration snappy: short generic EN + 300ms + ZH
      const enGenericIdx = 1 + Math.floor(Math.random() * 3);
      const enOk = await this.playMp3OrSpeak(
        `praise/praise_generic_${enGenericIdx}.mp3`,
        'Yay! Good job!',
        token,
        'en-US',
      );
      if (!enOk || token !== this.playToken) return false;
      const keepGoing = await this.waitAbortable(300, token);
      if (!keepGoing) return false;
      return this.playMp3OrSpeak(zhShort.path, zhShort.text, token, 'zh-CN');
    }

    return playDefaultEnglishPraise();
  }

  public async speakSystem(
    clip: 'peekaboo' | 'sleepy_time' | 'snore_hint' | 'yummy',
    languageMode: LanguageMode = 'en',
  ): Promise<boolean> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;

    const zhMap: Record<typeof clip, { path: string; text: string }> = {
      peekaboo: { path: 'modules/system_zh/peekaboo_zh.mp3', text: '躲猫猫！' },
      sleepy_time: {
        path: 'modules/system_zh/sleepy_time_zh.mp3',
        text: '睡觉时间到啦，拜拜，明天再一起玩哦！',
      },
      snore_hint: {
        path: 'modules/system_zh/snore_hint_zh.mp3',
        text: '嘘，小伙伴睡着啦，晚安！',
      },
      yummy: { path: 'modules/system_zh/yummy_zh.mp3', text: '啊呜，真好吃！' },
    };

    const enMap: Record<typeof clip, string> = {
      peekaboo: 'Peek-a-boo!',
      sleepy_time: 'Sleepy time! Bye-bye friends, see you tomorrow!',
      snore_hint: 'Shhh... sleepy time. Night night!',
      yummy: 'Yummy! Nom nom nom!',
    };

    if (languageMode === 'zh') {
      return this.playMp3OrSpeak(zhMap[clip].path, zhMap[clip].text, token, 'zh-CN');
    }

    if (languageMode === 'bilingual' && (clip === 'sleepy_time' || clip === 'snore_hint')) {
      const enOk = await this.playMp3OrSpeak(`system/${clip}.mp3`, enMap[clip], token, 'en-US');
      if (!enOk || token !== this.playToken) return false;
      const keepGoing = await this.waitAbortable(350, token);
      if (!keepGoing) return false;
      return this.playMp3OrSpeak(zhMap[clip].path, zhMap[clip].text, token, 'zh-CN');
    }

    return this.playMp3OrSpeak(`system/${clip}.mp3`, enMap[clip], token, 'en-US');
  }

  // =========================================================================
  // Melodic ABC Song Engine (Trimmed Web Audio Vocal + Warm Chord Harmony)
  // =========================================================================

  private async loadTrimmedSingBuffer(letter: LetterId): Promise<TrimmedAudioBuffer | null> {
    const low = letter.toLowerCase();
    const cached = this.singBufferCache.get(low);
    if (cached) return cached;

    const pending = this.singBufferPending.get(low);
    if (pending) return pending;

    const task = (async (): Promise<TrimmedAudioBuffer | null> => {
      const ctx = this.ensureContext();
      if (!ctx) return null;

      // Prefer pitch-tuned sing/{a..z}.mp3, fall back to letters/{a..z}_name.mp3
      const candidates = [`./audio/sing/${low}.mp3`, `./audio/letters/${low}_name.mp3`];
      for (const url of candidates) {
        try {
          const resp = await fetch(url);
          if (!resp.ok) continue;
          const arrayBuf = await resp.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
          const trimmed = computeTrimBounds(audioBuf);
          this.singBufferCache.set(low, trimmed);
          return trimmed;
        } catch {
          // try next candidate
        }
      }
      return null;
    })();

    this.singBufferPending.set(low, task);
    const res = await task;
    this.singBufferPending.delete(low);
    return res;
  }

  /** Preload upcoming letters so the ABC song plays with zero network jitter on mobile */
  public preloadSingLetters(letters: LetterId[]): void {
    for (const letter of letters) {
      if (!this.singBufferCache.has(letter.toLowerCase())) {
        void this.loadTrimmedSingBuffer(letter);
      }
    }
  }

  /**
   * Plays a rich warm celesta/marimba melody note plus gentle chord harmony for the ABC Song.
   */
  public playAbcSongNote(
    midiNote: number,
    chordMidis: number[],
    durationSec = 0.85,
  ): void {
    this.unlock(false);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Soft warm accompaniment chord (one octave lower, gentle pad)
    for (const chordMidi of chordMidis) {
      const cOsc = ctx.createOscillator();
      const cGain = ctx.createGain();
      cOsc.type = 'sine';
      cOsc.frequency.setValueAtTime(midiToFreq(chordMidi), now);
      cGain.gain.setValueAtTime(0.0008, now);
      cGain.gain.linearRampToValueAtTime(0.075, now + 0.03);
      cGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec * 1.15);
      cOsc.connect(cGain);
      cGain.connect(ctx.destination);
      cOsc.start(now);
      cOsc.stop(now + durationSec * 1.2);
    }

    // 2. Clear singing melody note (fundamental + warm octave bell shimmer)
    const freq = midiToFreq(midiNote);
    const lead = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const leadGain = ctx.createGain();
    const overGain = ctx.createGain();

    lead.type = 'triangle';
    lead.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    leadGain.gain.setValueAtTime(0.001, now);
    leadGain.gain.linearRampToValueAtTime(0.24, now + 0.018);
    leadGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    overGain.gain.setValueAtTime(0.08, now);
    overGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec * 0.5);

    lead.connect(leadGain);
    overtone.connect(overGain);
    overGain.connect(leadGain);
    leadGain.connect(ctx.destination);

    lead.start(now);
    overtone.start(now);
    lead.stop(now + durationSec + 0.05);
    overtone.stop(now + durationSec * 0.55);
  }

  /**
   * Plays one musical step of the ABC Song:
   * - Plays melodic celesta + chord harmony immediately
   * - Plays trimmed, pitch-tuned vocal letter clip and AWAITS completion so NO letter is ever cut off!
   */
  public async playSungLetter(
    letter: LetterId,
    midiNote: number,
    chordMidis: number[],
    noteDurationSec: number,
    withVoice: boolean,
  ): Promise<{ vocalDurationMs: number; cancelled: boolean }> {
    this.unlock(false);
    this.stopSpeech();
    const token = this.playToken;

    this.playAbcSongNote(midiNote, chordMidis, noteDurationSec);

    if (!withVoice) {
      return { vocalDurationMs: 0, cancelled: false };
    }

    const trimmed = await this.loadTrimmedSingBuffer(letter);
    if (token !== this.playToken) {
      return { vocalDurationMs: 0, cancelled: true };
    }

    const ctx = this.ensureContext();
    if (trimmed && ctx) {
      return new Promise((resolve) => {
        if (token !== this.playToken) {
          resolve({ vocalDurationMs: 0, cancelled: true });
          return;
        }

        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = trimmed.buffer;

        // Smooth 15ms fade-in & 30ms fade-out so syllables sound silky with zero pops
        const dur = trimmed.trimDuration;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(1.0, now + Math.min(0.015, dur * 0.2));
        gain.gain.setValueAtTime(1.0, now + Math.max(0.02, dur - 0.035));
        gain.gain.linearRampToValueAtTime(0.001, now + dur);

        src.connect(gain);
        gain.connect(ctx.destination);

        let settled = false;
        const done = (cancelled: boolean) => {
          if (settled) return;
          settled = true;
          if (this.activeVoiceSource === src) {
            this.activeVoiceSource = null;
            this.activeVoiceStopResolve = null;
          }
          resolve({ vocalDurationMs: Math.round(dur * 1000), cancelled });
        };

        this.activeVoiceSource = src;
        this.activeVoiceStopResolve = () => done(true);
        src.onended = () => done(token !== this.playToken);

        try {
          src.start(now, trimmed.trimStart, dur);
        } catch {
          done(false);
        }
      });
    }

    // Fallback: HTMLAudioElement (still awaited cleanly so it never gets cut off!)
    const startMs = performance.now();
    const low = letter.toLowerCase();
    const ok = await this.playMp3OrSpeak(
      `letters/${low}_name.mp3`,
      `${letter}!`,
      token,
      'en-US',
    );
    return {
      vocalDurationMs: Math.round(performance.now() - startMs),
      cancelled: !ok || token !== this.playToken,
    };
  }

  // =========================================================================
  // Built-in Web Audio API Gentle Toy & Picture-Book Sound Effects
  // =========================================================================

  /** Soft bubbly pop sound */
  public playPop(pitchOffset = 0): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const base = 340 + pitchOffset * 30;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Warm crisp wooden xylophone tone on C-major pentatonic scale */
  public playXylophone(noteIndex?: number): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const idx =
      typeof noteIndex === 'number'
        ? ((noteIndex % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length
        : Math.floor(Math.random() * PENTATONIC_HZ.length);
    const freq = PENTATONIC_HZ[idx];
    this.playWoodenMalletTone(ctx, freq, 0.26, 0.48);
  }

  /** Exact C4-D4-E4-G4-A4-C5 wooden xylophone bar for Music & Stamps module */
  public playPentatonicKey(barIndex: number): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const safeIdx =
      ((barIndex % XYLOPHONE_KEYS_HZ.length) + XYLOPHONE_KEYS_HZ.length) %
      XYLOPHONE_KEYS_HZ.length;
    this.playWoodenMalletTone(ctx, XYLOPHONE_KEYS_HZ[safeIdx], 0.3, 0.65);
  }

  private playWoodenMalletTone(
    ctx: AudioContext,
    freq: number,
    volume: number,
    decaySec: number,
  ): void {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 3, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.08, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + decaySec);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + decaySec + 0.03);
    osc2.stop(now + 0.15);
  }

  /** Friendly bouncy cartoon drum */
  public playDrum(kind: 'kick' | 'bongo' = 'kick'): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    if (kind === 'kick') {
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.4, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else {
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(155, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Crisp soap bubble pop for Wash Hands / Deep Breath */
  public playBubblePop(): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const startHz = 420 + Math.random() * 180;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(startHz * 2.4, now + 0.07);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Gentle toothbrush scrub swish */
  public playBrushSwish(): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Gentle refreshing water rinse swoosh for Wash Hands */
  public playWaterSplash(): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.85;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.linearRampToValueAtTime(1600, now + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(750, now + duration);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.15);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Playful synthesized vehicle & animal sound cues (gentle toddler volume) */
  public playToySfx(
    kind:
      | 'siren_fire'
      | 'siren_police'
      | 'siren_ambulance'
      | 'train'
      | 'car_horn'
      | 'bus_horn'
      | 'excavator'
      | 'airplane'
      | 'sneeze'
      | 'giggle'
      | 'breath',
  ): void {
    this.unlock(false);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'siren_fire' || kind === 'siren_ambulance') {
      const notes = kind === 'siren_fire' ? [660, 520, 660, 520] : [780, 620, 780, 620];
      notes.forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, now + i * 0.22);
        g.gain.setValueAtTime(0.001, now + i * 0.22);
        g.gain.linearRampToValueAtTime(0.14, now + i * 0.22 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.22 + 0.21);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.22);
        osc.stop(now + i * 0.22 + 0.22);
      });
      return;
    }

    if (kind === 'siren_police') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(860, now + 0.25);
      osc.frequency.linearRampToValueAtTime(520, now + 0.5);
      osc.frequency.linearRampToValueAtTime(860, now + 0.75);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.05);
      g.gain.setValueAtTime(0.13, now + 0.72);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.88);
      return;
    }

    if (kind === 'train') {
      // Classic gentle two-chord choo-choo train whistle
      [0, 0.34].forEach((offset) => {
        [523.25, 659.25].forEach((hz) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz, now + offset);
          g.gain.setValueAtTime(0.001, now + offset);
          g.gain.linearRampToValueAtTime(0.1, now + offset + 0.04);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.3);
        });
      });
      return;
    }

    if (kind === 'car_horn' || kind === 'bus_horn') {
      const baseHz = kind === 'car_horn' ? 440 : 290;
      [0, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseHz, now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.16, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
      return;
    }

    if (kind === 'excavator') {
      // Friendly chug-chug rumble
      [0, 0.16, 0.32, 0.48].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, now + offset);
        osc.frequency.setValueAtTime(95 + (offset > 0.2 ? 12 : 0), now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.14, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
      return;
    }

    if (kind === 'airplane') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.42);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
      return;
    }

    if (kind === 'sneeze') {
      // Cute "Ah... choo!" chirp
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.linearRampToValueAtTime(620, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.34);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      return;
    }

    if (kind === 'giggle') {
      [587, 698, 880, 784].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, now + idx * 0.085);
        g.gain.setValueAtTime(0.001, now + idx * 0.085);
        g.gain.linearRampToValueAtTime(0.16, now + idx * 0.085 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.08);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.085);
        osc.stop(now + idx * 0.085 + 0.09);
      });
      return;
    }

    if (kind === 'breath') {
      // Gentle calming inhale-exhale chime swell
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.linearRampToValueAtTime(440, now + 0.45);
      osc.frequency.linearRampToValueAtTime(392, now + 0.95);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.05);
    }
  }

  /** Cheerful sparkle chime arpeggio for opening surprise / correct answer */
  public playSparkle(): void {
    this.unlock(true);
    const notes = [0, 2, 3, 5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playXylophone(n), idx * 75);
    });
  }

  /** Gentle playful two-note wooden wobble (zero-frustration wrong-card sound) */
  public playGentleWobble(): void {
    this.unlock(true);
    this.playXylophone(1);
    window.setTimeout(() => this.playXylophone(0), 110);
  }

  /** Music-box note for ABC Sing & Tap and Sleepy Time lullaby */
  public playMusicBoxMidi(midiNote: number, volume = 0.2, durationSec = 0.7): void {
    this.unlock(false);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const freq = midiToFreq(midiNote);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const bell = ctx.createOscillator();
    const gain = ctx.createGain();
    const bellGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, now);

    bellGain.gain.setValueAtTime(volume * 0.22, now);
    bellGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec * 0.45);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    osc.connect(gain);
    bell.connect(bellGain);
    bellGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    bell.start(now);
    osc.stop(now + durationSec + 0.04);
    bell.stop(now + durationSec * 0.5);
  }

  /** Soft gentle sleep purr / yawn swoosh */
  public playSoftSnore(): void {
    this.unlock(true);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.45);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  /** Gentle Twinkle lullaby loop for Sleepy Time */
  public startLullaby(): void {
    this.stopLullaby();
    const melody: Array<[number, number]> = [
      [60, 750], [60, 750], [67, 750], [67, 750], [69, 750], [69, 750], [67, 1350],
      [65, 750], [65, 750], [64, 750], [64, 750], [62, 750], [62, 750], [60, 1500],
      [67, 750], [67, 750], [65, 750], [65, 750], [64, 750], [64, 750], [62, 1350],
      [67, 750], [67, 750], [65, 750], [65, 750], [64, 750], [64, 750], [62, 1500],
    ];
    let step = 0;

    const tick = () => {
      const [midi, ms] = melody[step % melody.length];
      this.playMusicBoxMidi(midi, 0.11, 1.0);
      step += 1;
      this.lullabyTimer = window.setTimeout(tick, ms);
    };

    this.lullabyTimer = window.setTimeout(tick, 900);
  }

  public stopLullaby(): void {
    if (this.lullabyTimer !== null) {
      window.clearTimeout(this.lullabyTimer);
      this.lullabyTimer = null;
    }
  }
}

export const audioManager = new AudioManager();
