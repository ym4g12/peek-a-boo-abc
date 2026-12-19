import { DEFAULT_BABY_NAME } from '../data/defaults';
import { getDisplayWord, LETTERS_MAP } from '../data/letters';
import type { AppSettings, LetterId } from '../types';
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

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private isUnlocked = false;
  private playToken = 0;
  private lullabyTimer: number | null = null;
  private cachedVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        this.cachedVoice = this.pickBestEnglishVoice();
      };
      refreshVoices();
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  /**
   * Unlocks Web Audio API & HTMLAudioElement on the very first user gesture
   * (essential for iOS Safari / iPadOS standalone PWA).
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!this.isUnlocked) {
      this.isUnlocked = true;

      if (ctx) {
        try {
          const buffer = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.connect(ctx.destination);
          src.start(0);
        } catch {
          // ignore
        }
      }

      const el = this.ensureAudioElement();
      if (el) {
        el.src = SILENT_WAV_DATA_URI;
        el.volume = 0.01;
        el.play()
          .then(() => {
            el.pause();
            el.currentTime = 0;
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
    if (this.audioEl) {
      try {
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

  private pickBestEnglishVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (!english.length) return voices[0] ?? null;

    const preferredNames = [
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
      const match = english.find((v) => v.name.toLowerCase().includes(needle));
      if (match) return match;
    }

    return english.find((v) => v.lang === 'en-US') ?? english[0] ?? null;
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

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        el.onended = null;
        el.onerror = null;
        if (isObjectUrl && this.activeObjectUrl === url) {
          this.revokeActiveUrl();
        }
        resolve(ok);
      };

      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.volume = 1;
      el.src = url;

      const playPromise = el.play();
      if (playPromise) {
        playPromise.catch(() => finish(false));
      }
    });
  }

  public async playBlob(blob: Blob): Promise<boolean> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;
    const url = URL.createObjectURL(blob);
    return this.playUrl(url, token, true);
  }

  private speakFallback(text: string, token: number): Promise<void> {
    return new Promise((resolve) => {
      if (token !== this.playToken) {
        resolve();
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = 0.85;
        utter.pitch = 1.08;
        const voice = this.cachedVoice ?? this.pickBestEnglishVoice();
        if (voice) utter.voice = voice;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }

  private async playMp3OrSpeak(
    relativeAudioPath: string | null,
    fallbackText: string,
    token: number,
  ): Promise<void> {
    if (token !== this.playToken) return;
    if (relativeAudioPath) {
      const ok = await this.playUrl(`./audio/${relativeAudioPath}`, token, false);
      if (ok || token !== this.playToken) return;
    }
    await this.speakFallback(fallbackText, token);
  }

  // =========================================================================
  // High-level Voice Methods (Priority: Parent Recording -> Local MP3 -> WebSpeech)
  // =========================================================================

  /** Speaks just the letter name: "S!" */
  public async speakLetterName(letter: LetterId): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;
    const low = letter.toLowerCase();
    await this.playMp3OrSpeak(`letters/${low}_name.mp3`, `${letter}!`, token);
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
  ): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;

    const customBlob = await getMediaBlob(wordAudioKey(letter));
    if (token !== this.playToken) return;
    if (customBlob && customBlob.size > 0) {
      const ok = await this.playUrl(URL.createObjectURL(customBlob), token, true);
      if (ok || token !== this.playToken) return;
    }

    const def = LETTERS_MAP[letter];
    const activeWord = getDisplayWord(letter, settings.customWords);
    const hasCustomWord = activeWord.toLowerCase() !== def.word.toLowerCase();

    if (!hasCustomWord) {
      await this.playMp3OrSpeak(
        `letters/${def.lower}_phonics.mp3`,
        def.ttsPhonics,
        token,
      );
    } else {
      await this.speakFallback(`${def.upper} is for ${activeWord}! ${activeWord}!`, token);
    }
  }

  /** "Where is S?" */
  public async speakWhereIs(letter: LetterId): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;
    await this.playMp3OrSpeak(
      `prompts/where_is_${letter.toLowerCase()}.mp3`,
      `Where is ${letter}?`,
      token,
    );
  }

  /** Gentle zero-frustration guidance: "That's F! Let's find S!" */
  public async speakGentleRedirect(
    tappedLetter: LetterId,
    targetLetter: LetterId,
  ): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;
    await this.playMp3OrSpeak(
      `prompts/thats_${tappedLetter.toLowerCase()}.mp3`,
      `That's ${tappedLetter}!`,
      token,
    );
    if (token !== this.playToken) return;
    await this.playMp3OrSpeak(
      `prompts/lets_find_${targetLetter.toLowerCase()}.mp3`,
      `Let's find ${targetLetter}!`,
      token,
    );
  }

  /**
   * Speaks praise after feeding the monster:
   * 1. Parent letter-specific praise recording (if set)
   * 2. Random parent global praise recording (if any exist)
   * 3. Local MP3 praise (personalized for Michael or generic)
   * 4. Web Speech API with current babyName
   */
  public async speakPraise(
    settings: AppSettings,
    globalPraiseSlotIds: string[],
    letter?: LetterId,
  ): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;

    if (letter) {
      const letterBlob = await getMediaBlob(letterPraiseKey(letter));
      if (token !== this.playToken) return;
      if (letterBlob && letterBlob.size > 0) {
        const ok = await this.playUrl(URL.createObjectURL(letterBlob), token, true);
        if (ok || token !== this.playToken) return;
      }
    }

    if (globalPraiseSlotIds.length > 0) {
      const chosenSlot =
        globalPraiseSlotIds[Math.floor(Math.random() * globalPraiseSlotIds.length)];
      const globalBlob = await getMediaBlob(globalPraiseKey(chosenSlot));
      if (token !== this.playToken) return;
      if (globalBlob && globalBlob.size > 0) {
        const ok = await this.playUrl(URL.createObjectURL(globalBlob), token, true);
        if (ok || token !== this.playToken) return;
      }
    }

    const name = settings.babyName.trim() || DEFAULT_BABY_NAME;
    const isDefaultName = name.toLowerCase() === DEFAULT_BABY_NAME.toLowerCase();

    if (isDefaultName) {
      const idx = 1 + Math.floor(Math.random() * 5);
      await this.playMp3OrSpeak(
        `praise/praise_${idx}.mp3`,
        `Yay! Good job, ${name}!`,
        token,
      );
    } else {
      const lines = [
        `Yay! Good job, ${name}!`,
        `Woohoo! You did it, ${name}!`,
        `Amazing, ${name}!`,
      ];
      const text = lines[Math.floor(Math.random() * lines.length)];
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        await this.speakFallback(text, token);
      } else {
        const idx = 1 + Math.floor(Math.random() * 3);
        await this.playMp3OrSpeak(`praise/praise_generic_${idx}.mp3`, text, token);
      }
    }
  }

  public async speakSystem(
    clip: 'peekaboo' | 'sleepy_time' | 'snore_hint' | 'yummy',
  ): Promise<void> {
    this.unlock();
    this.stopSpeech();
    const token = this.playToken;
    const fallbackMap: Record<typeof clip, string> = {
      peekaboo: 'Peek-a-boo!',
      sleepy_time: 'Sleepy time! Bye-bye ABC, see you tomorrow!',
      snore_hint: 'Shhh... ABC is sleeping. Night night!',
      yummy: 'Yummy! Nom nom nom!',
    };
    await this.playMp3OrSpeak(`system/${clip}.mp3`, fallbackMap[clip], token);
  }

  // =========================================================================
  // Built-in Web Audio API Gentle Toy & Picture-Book Sound Effects
  // =========================================================================

  /** Soft bubbly pop sound */
  public playPop(pitchOffset = 0): void {
    this.unlock();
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
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const idx =
      typeof noteIndex === 'number'
        ? ((noteIndex % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length
        : Math.floor(Math.random() * PENTATONIC_HZ.length);
    const freq = PENTATONIC_HZ[idx];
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
    gain.gain.linearRampToValueAtTime(0.26, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.5);
    osc2.stop(now + 0.15);
  }

  /** Cheerful sparkle chime arpeggio for opening surprise / correct monster feed */
  public playSparkle(): void {
    this.unlock();
    const notes = [0, 2, 3, 5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playXylophone(n), idx * 75);
    });
  }

  /** Gentle playful two-note wooden wobble (zero-frustration wrong-card sound) */
  public playGentleWobble(): void {
    this.unlock();
    this.playXylophone(1);
    window.setTimeout(() => this.playXylophone(0), 110);
  }

  /** Music-box note for ABC Sing & Tap and Sleepy Time lullaby */
  public playMusicBoxMidi(midiNote: number, volume = 0.2, durationSec = 0.7): void {
    this.unlock();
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
    this.unlock();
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

  /** Gentle Brahms-style lullaby loop for Sleepy Time */
  public startLullaby(): void {
    this.stopLullaby();
    // Twinkle / gentle pentatonic lullaby in soft upper register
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
