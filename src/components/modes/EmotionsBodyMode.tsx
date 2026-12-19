import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import {
  BODY_PART_ITEMS,
  CALM_SPEECH,
  EMOTION_ITEMS,
  type BodyPartDef,
  type BodyPartId,
  type EmotionId,
  type EmotionItemDef,
} from '../../data/emotionsBodyData';
import { useAppStore } from '../../hooks/useAppStore';
import { audioManager } from '../../services/audioManager';

interface EmotionsBodyModeProps {
  onRoundCompleted: () => void;
  isSuspended: boolean;
}

type SubMode = 'emotions' | 'body';

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function pickNextBodyPart(prevId: BodyPartId | null): BodyPartDef {
  const candidates = BODY_PART_ITEMS.filter((b) => b.id !== prevId);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** Expressive Cartoon Storybook Character Face for Emotions */
const EmotionFaceSvg: React.FC<{ emotion: EmotionId }> = ({ emotion }) => {
  const bgMap: Record<EmotionId, string> = {
    happy: '#FFD166',
    sad: '#9AC5F4',
    angry: '#FF9B8A',
    sleepy: '#C7B8EA',
    surprised: '#8CE0C5',
  };

  return (
    <svg viewBox="0 0 200 200" className="h-40 w-40 sm:h-48 sm:w-48 drop-shadow-md" fill="none">
      <circle cx="100" cy="100" r="82" fill={bgMap[emotion]} stroke="#4A3B32" strokeWidth="5" />
      {/* Cheeks */}
      <ellipse cx="52" cy="116" rx="13" ry="8" fill="#FF8C94" opacity="0.55" />
      <ellipse cx="148" cy="116" rx="13" ry="8" fill="#FF8C94" opacity="0.55" />

      {emotion === 'happy' && (
        <g>
          <path d="M58 84 Q72 68 86 84" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
          <path d="M114 84 Q128 68 142 84" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
          <path
            d="M66 118 Q100 156 134 118 Z"
            fill="#FF7D85"
            stroke="#4A3B32"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        </g>
      )}

      {emotion === 'sad' && (
        <g>
          <path d="M56 76 Q70 82 84 72" stroke="#4A3B32" strokeWidth="5" strokeLinecap="round" />
          <path d="M144 76 Q130 82 116 72" stroke="#4A3B32" strokeWidth="5" strokeLinecap="round" />
          <circle cx="72" cy="94" r="9" fill="#4A3B32" />
          <circle cx="128" cy="94" r="9" fill="#4A3B32" />
          {/* Cute little tear drop */}
          <path d="M60 112 Q54 128 62 130 Q70 128 60 112 Z" fill="#4EA8DE" />
          <path d="M74 142 Q100 122 126 142" stroke="#4A3B32" strokeWidth="5.5" strokeLinecap="round" />
        </g>
      )}

      {emotion === 'angry' && (
        <g>
          <path d="M54 70 L86 84" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
          <path d="M146 70 L114 84" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
          <circle cx="72" cy="96" r="9" fill="#4A3B32" />
          <circle cx="128" cy="96" r="9" fill="#4A3B32" />
          <path d="M74 140 Q100 124 126 140" stroke="#4A3B32" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}

      {emotion === 'sleepy' && (
        <g>
          <path d="M58 94 Q72 106 86 94" stroke="#4A3B32" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M114 94 Q128 106 142 94" stroke="#4A3B32" strokeWidth="5.5" strokeLinecap="round" />
          <ellipse cx="100" cy="130" rx="14" ry="16" fill="#7D4F45" stroke="#4A3B32" strokeWidth="4" />
          <text x="148" y="54" fill="#4A3B32" fontSize="22" fontWeight="bold">Z</text>
        </g>
      )}

      {emotion === 'surprised' && (
        <g>
          <circle cx="72" cy="86" r="14" fill="#FFFFFF" stroke="#4A3B32" strokeWidth="4" />
          <circle cx="72" cy="86" r="7" fill="#4A3B32" />
          <circle cx="128" cy="86" r="14" fill="#FFFFFF" stroke="#4A3B32" strokeWidth="4" />
          <circle cx="128" cy="86" r="7" fill="#4A3B32" />
          <ellipse cx="100" cy="134" rx="16" ry="20" fill="#FF8C94" stroke="#4A3B32" strokeWidth="4.5" />
        </g>
      )}
    </svg>
  );
};

export const EmotionsBodyMode: React.FC<EmotionsBodyModeProps> = ({
  onRoundCompleted,
  isSuspended,
}) => {
  const { settings, media } = useAppStore();
  const [subMode, setSubMode] = useState<SubMode>('emotions');

  // Emotions state
  const [activeEmotion, setActiveEmotion] = useState<EmotionItemDef>(EMOTION_ITEMS[0]);
  const [comfortBurst, setComfortBurst] = useState<'breath' | 'hug' | null>(null);
  const [emotionAnimKey, setEmotionAnimKey] = useState(0);

  // Body parts state
  const [targetPart, setTargetPart] = useState<BodyPartDef>(() => pickNextBodyPart(null));
  const [reactingPart, setReactingPart] = useState<BodyPartId | null>(null);
  const [bodyBusy, setBodyBusy] = useState(false);

  const flowGenRef = useRef(0);
  const lastWrongTapRef = useRef(0);

  useEffect(() => {
    return () => {
      flowGenRef.current += 1;
    };
  }, []);

  const speakBodyQuestion = useCallback(() => {
    void audioManager.speakBilingual(targetPart.whereSpec, settings.languageMode);
  }, [targetPart, settings.languageMode]);

  useEffect(() => {
    if (isSuspended || subMode !== 'body') return;
    const id = window.setTimeout(() => {
      speakBodyQuestion();
    }, 300);
    return () => window.clearTimeout(id);
  }, [subMode, targetPart, isSuspended, speakBodyQuestion]);

  const handleSelectEmotion = (item: EmotionItemDef) => {
    if (isSuspended) return;
    audioManager.unlock(true);
    audioManager.playPop(1);
    setComfortBurst(null);
    setActiveEmotion(item);
    setEmotionAnimKey((k) => k + 1);
    void audioManager.speakBilingual(item.speechSpec, settings.languageMode);
  };

  const handleComfortAction = async () => {
    if (isSuspended || !activeEmotion.needsComfort || !activeEmotion.comfortType) return;
    const myGen = ++flowGenRef.current;
    const kind = activeEmotion.comfortType;

    audioManager.unlock(true);
    audioManager.stopSpeech();
    audioManager.playToySfx('breath');
    setComfortBurst(kind);

    confetti({
      particleCount: 42,
      spread: 85,
      origin: { y: 0.45 },
      colors: ['#FF8C94', '#FFD166', '#76CDB8', '#9AC5F4', '#C7B8EA'],
      disableForReducedMotion: true,
    });

    // Smoothly turn back into beaming Happy smile!
    await waitMs(480);
    if (flowGenRef.current !== myGen) return;

    const happyDef = EMOTION_ITEMS[0];
    setActiveEmotion(happyDef);
    setEmotionAnimKey((k) => k + 1);

    await Promise.race([
      audioManager.speakBilingual(CALM_SPEECH[kind], settings.languageMode),
      waitMs(5500),
    ]);
    if (flowGenRef.current !== myGen) return;

    setComfortBurst(null);
    onRoundCompleted();
  };

  const handleBodyPartTap = async (part: BodyPartDef) => {
    if (isSuspended || bodyBusy) return;
    audioManager.unlock(true);
    setReactingPart(part.id);

    // Cute sensory feedback per body part!
    if (part.id === 'nose') {
      audioManager.playToySfx('sneeze');
    } else if (part.id === 'mouth') {
      audioManager.playToySfx('giggle');
    } else {
      audioManager.playPop(2);
    }

    if (part.id === targetPart.id) {
      const myGen = ++flowGenRef.current;
      setBodyBusy(true);
      audioManager.stopSpeech();

      confetti({
        particleCount: 40,
        spread: 75,
        origin: { y: 0.45 },
        colors: ['#FFD166', '#FF8C94', '#76CDB8', '#5CA4DC'],
        disableForReducedMotion: true,
      });

      await Promise.race([
        audioManager.speakBilingual(part.nameSpec, settings.languageMode),
        waitMs(3200),
      ]);
      if (flowGenRef.current !== myGen) return;

      await Promise.race([
        Promise.all([
          audioManager.speakPraise(settings, media.globalPraiseSlots),
          waitMs(1200),
        ]),
        waitMs(8000),
      ]);
      if (flowGenRef.current !== myGen) return;

      await waitMs(360);
      if (flowGenRef.current !== myGen) return;

      onRoundCompleted();
      setReactingPart(null);
      setBodyBusy(false);
      setTargetPart((prev) => pickNextBodyPart(prev.id));
    } else {
      const now = Date.now();
      if (now - lastWrongTapRef.current < 420) return;
      lastWrongTapRef.current = now;
      void audioManager.speakBilingualSequence(
        [part.nameSpec, targetPart.whereSpec],
        settings.languageMode,
      );
      window.setTimeout(() => {
        setReactingPart((cur) => (cur === part.id ? null : cur));
      }, 750);
    }
  };

  const emotionPhotoUrl = media.modulePhotoUrls[activeEmotion.assetId];

  const labelFor = (en: string, zh: string) =>
    settings.languageMode === 'en' ? en : settings.languageMode === 'zh' ? zh : `${zh} · ${en}`;

  return (
    <div className="safe-x safe-bottom flex flex-1 flex-col items-center justify-between gap-2 py-1 sm:py-3 overflow-hidden">
      {/* ===================== SUB-MODE 1: EMOTIONS ===================== */}
      {subMode === 'emotions' && (
        <div className="flex flex-1 w-full max-w-xl flex-col items-center justify-between py-1">
          {/* Center Character / Mom & Dad Custom Expression Photo */}
          <div className="relative flex flex-1 flex-col items-center justify-center gap-3">
            <AnimatePresence>
              {comfortBurst && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.5, y: 20 }}
                  animate={{ opacity: [0, 1, 0], scale: 1.6, y: -40 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.1 }}
                  className="pointer-events-none absolute -top-2 z-20 flex gap-3 text-4xl"
                >
                  {comfortBurst === 'breath' ? (
                    <>
                      <span>🫧</span>
                      <span>🌈</span>
                      <span>🫧</span>
                    </>
                  ) : (
                    <>
                      <span>💖</span>
                      <span>🤗</span>
                      <span>💛</span>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              key={`${activeEmotion.id}-${emotionAnimKey}`}
              type="button"
              onClick={() => handleSelectEmotion(activeEmotion)}
              initial={{ scale: 0.78, rotate: -5 }}
              animate={
                activeEmotion.id === 'angry'
                  ? { scale: [1, 1.08, 0.96, 1.05, 1], x: [0, -6, 6, -4, 4, 0] }
                  : activeEmotion.id === 'happy'
                    ? { scale: [1, 1.1, 1], y: [0, -12, 0] }
                    : activeEmotion.id === 'surprised'
                      ? { scale: [0.85, 1.16, 1] }
                      : { scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.55 }}
              style={{
                borderColor: activeEmotion.borderTint,
                backgroundColor: '#FFFFFF',
              }}
              className="toy-button flex flex-col items-center justify-center rounded-[42px] border-4 px-7 py-5 shadow-card-lg"
            >
              {emotionPhotoUrl ? (
                <div className="polaroid-frame rounded-3xl p-2">
                  <img
                    src={emotionPhotoUrl}
                    alt={activeEmotion.zhName}
                    className="h-40 w-40 sm:h-48 sm:w-48 rounded-2xl object-cover"
                  />
                </div>
              ) : (
                <EmotionFaceSvg emotion={activeEmotion.id} />
              )}

              <span
                style={{ color: activeEmotion.accentColor }}
                className="mt-2 font-display text-2xl sm:text-3xl font-bold"
              >
                {labelFor(activeEmotion.enName, activeEmotion.zhName)}
              </span>
            </motion.button>

            {/* Soothing Easter Egg button when Angry or Sad */}
            <div className="flex h-14 items-center justify-center">
              <AnimatePresence>
                {activeEmotion.needsComfort && (
                  <motion.button
                    type="button"
                    initial={{ scale: 0.6, opacity: 0, y: 12 }}
                    animate={{ scale: [1, 1.06, 1], opacity: 1, y: 0 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ repeat: Infinity, duration: 1.6 }}
                    onClick={() => void handleComfortAction()}
                    className="toy-button flex items-center gap-2 rounded-full border-4 border-white bg-gradient-to-r from-[#FF9E64] to-[#F279A2] px-7 py-2.5 font-display text-lg sm:text-xl font-bold text-white shadow-toy-btn"
                  >
                    <span className="text-2xl">
                      {activeEmotion.comfortType === 'breath' ? '🫧' : '🤗'}
                    </span>
                    <span>
                      {settings.languageMode === 'en'
                        ? activeEmotion.comfortLabelEn
                        : activeEmotion.comfortLabelZh}
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* 5 Emotion Selector Cards */}
          <div className="grid w-full grid-cols-5 gap-2 sm:gap-3 px-0.5">
            {EMOTION_ITEMS.map((item) => {
              const isSelected = activeEmotion.id === item.id;
              const thumb = media.modulePhotoUrls[item.assetId];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectEmotion(item)}
                  style={{
                    backgroundColor: isSelected ? item.bgTint : '#FFFFFF',
                    borderColor: isSelected ? item.accentColor : '#EFE3CE',
                  }}
                  className={`toy-button flex flex-col items-center justify-center gap-1 rounded-2xl border-[3px] py-2.5 px-1 shadow-card transition-transform ${
                    isSelected ? 'scale-105' : ''
                  }`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.zhName}
                      className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="text-3xl sm:text-4xl leading-none">{item.emoji}</span>
                  )}
                  <span className="font-display text-xs sm:text-sm font-bold text-ink">
                    {settings.languageMode === 'en' ? item.enName : item.zhName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================== SUB-MODE 2: BODY PARTS ===================== */}
      {subMode === 'body' && (
        <div className="flex flex-1 w-full max-w-lg flex-col items-center justify-between py-1">
          <button
            type="button"
            onClick={() => {
              if (bodyBusy) return;
              audioManager.unlock(true);
              audioManager.playPop(1);
              speakBodyQuestion();
            }}
            className="toy-button flex items-center gap-2 rounded-full border-2 border-[#EFE3CE] bg-white/95 px-5 py-2 shadow-card"
          >
            <Volume2 className="h-5 w-5 text-[#C9872B]" />
            <span className="font-display text-lg sm:text-xl font-bold text-ink">
              {settings.languageMode === 'en'
                ? targetPart.whereSpec.enText
                : targetPart.whereSpec.zhText}
            </span>
          </button>

          {/* Interactive Cute Bear-Baby Body Stage with generous tap zones */}
          <div className="relative flex flex-1 items-center justify-center">
            <div className="relative h-[320px] w-[280px] sm:h-[360px] sm:w-[310px] select-none">
              <svg viewBox="0 0 280 320" className="h-full w-full drop-shadow-md" fill="none">
                {/* Ears */}
                <g
                  style={{
                    transform: reactingPart === 'ears' ? 'scale(1.12)' : 'scale(1)',
                    transformOrigin: '140px 64px',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  <circle cx="68" cy="60" r="30" fill="#D99B66" stroke="#9B663B" strokeWidth="4.5" />
                  <circle cx="68" cy="60" r="16" fill="#F6CCA6" />
                  <circle cx="212" cy="60" r="30" fill="#D99B66" stroke="#9B663B" strokeWidth="4.5" />
                  <circle cx="212" cy="60" r="16" fill="#F6CCA6" />
                </g>

                {/* Torso */}
                <ellipse cx="140" cy="222" rx="64" ry="62" fill="#76CDB8" stroke="#499E8A" strokeWidth="4.5" />
                <circle cx="140" cy="216" r="24" fill="#FFF4D2" opacity="0.85" />
                <text x="129" y="224" fontSize="22">⭐</text>

                {/* Hands / Arms */}
                <g
                  style={{
                    transform: reactingPart === 'hands' ? 'translateY(-10px)' : 'translateY(0)',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  <ellipse cx="62" cy="206" rx="26" ry="18" transform="rotate(-18 62 206)" fill="#E0A572" stroke="#9B663B" strokeWidth="4" />
                  <ellipse cx="218" cy="206" rx="26" ry="18" transform="rotate(18 218 206)" fill="#E0A572" stroke="#9B663B" strokeWidth="4" />
                </g>

                {/* Feet */}
                <g
                  style={{
                    transform: reactingPart === 'feet' ? 'translateY(-8px)' : 'translateY(0)',
                    transition: 'transform 0.2s ease',
                  }}
                >
                  <ellipse cx="102" cy="290" rx="28" ry="18" fill="#E0A572" stroke="#9B663B" strokeWidth="4" />
                  <ellipse cx="178" cy="290" rx="28" ry="18" fill="#E0A572" stroke="#9B663B" strokeWidth="4" />
                </g>

                {/* Big Cute Head */}
                <circle cx="140" cy="110" r="74" fill="#E0A572" stroke="#9B663B" strokeWidth="5" />
                <ellipse cx="140" cy="130" rx="44" ry="34" fill="#FCEBD6" />

                {/* Eyes */}
                {reactingPart === 'eyes' ? (
                  <g>
                    <path d="M98 96 Q110 84 122 96" stroke="#4A3B32" strokeWidth="5.5" strokeLinecap="round" />
                    <path d="M158 96 Q170 84 182 96" stroke="#4A3B32" strokeWidth="5.5" strokeLinecap="round" />
                  </g>
                ) : (
                  <g>
                    <circle cx="110" cy="94" r="12" fill="#4A3B32" />
                    <circle cx="106" cy="90" r="4" fill="#FFFFFF" />
                    <circle cx="170" cy="94" r="12" fill="#4A3B32" />
                    <circle cx="166" cy="90" r="4" fill="#FFFFFF" />
                  </g>
                )}

                {/* Cheeks */}
                <ellipse cx="84" cy="118" rx="11" ry="6.5" fill="#FF9E9E" opacity="0.6" />
                <ellipse cx="196" cy="118" rx="11" ry="6.5" fill="#FF9E9E" opacity="0.6" />

                {/* Nose */}
                <ellipse
                  cx="140"
                  cy="116"
                  rx={reactingPart === 'nose' ? 18 : 14}
                  ry={reactingPart === 'nose' ? 13 : 10}
                  fill="#5C3D2E"
                />

                {/* Mouth */}
                {reactingPart === 'mouth' ? (
                  <path
                    d="M116 134 Q140 166 164 134 Z"
                    fill="#FF7D85"
                    stroke="#4A3B32"
                    strokeWidth="4"
                  />
                ) : (
                  <path
                    d="M120 138 Q140 156 160 138"
                    stroke="#4A3B32"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                )}
              </svg>

              {/* Generous Accessible Interactive Hit Buttons for all 6 Body Parts */}
              {/* Ears (Left & Right) */}
              <button
                type="button"
                aria-label="Ears"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[3])}
                className="absolute left-[10%] top-[6%] h-[22%] w-[24%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              <button
                type="button"
                aria-label="Ears"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[3])}
                className="absolute right-[10%] top-[6%] h-[22%] w-[24%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              {/* Eyes */}
              <button
                type="button"
                aria-label="Eyes"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[0])}
                className="absolute left-[28%] top-[21%] h-[14%] w-[44%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              {/* Nose */}
              <button
                type="button"
                aria-label="Nose"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[1])}
                className="absolute left-[38%] top-[31%] h-[12%] w-[24%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              {/* Mouth */}
              <button
                type="button"
                aria-label="Mouth"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[2])}
                className="absolute left-[34%] top-[41%] h-[14%] w-[32%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              {/* Hands (Left & Right) */}
              <button
                type="button"
                aria-label="Hands"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[4])}
                className="absolute left-[6%] top-[54%] h-[22%] w-[28%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              <button
                type="button"
                aria-label="Hands"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[4])}
                className="absolute right-[6%] top-[54%] h-[22%] w-[28%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />
              {/* Feet */}
              <button
                type="button"
                aria-label="Feet"
                onClick={() => void handleBodyPartTap(BODY_PART_ITEMS[5])}
                className="absolute bottom-[1%] left-[20%] h-[18%] w-[60%] rounded-full focus:outline-none active:bg-[#FFD166]/30"
              />

              {/* Cute reaction bubble (e.g. "阿嚏!" / "哈哈!") */}
              <AnimatePresence>
                {reactingPart && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5, y: 10 }}
                    animate={{ opacity: 1, scale: 1.1, y: -8 }}
                    exit={{ opacity: 0 }}
                    className="pointer-events-none absolute right-0 top-2 rounded-full bg-white px-3.5 py-1.5 font-display text-base font-bold text-[#D97A4A] shadow-card"
                  >
                    {reactingPart === 'nose'
                      ? '🤧 阿嚏！Achoo!'
                      : reactingPart === 'mouth'
                        ? '😆 哈哈！Haha!'
                        : reactingPart === 'eyes'
                          ? '😉 眨眨眼！'
                          : '✨ 找到了！'}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {/* Bottom 2 Big Icon Switcher */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-4 rounded-full border-2 border-[#EFE3CE] bg-white/90 p-1.5 shadow-card">
        {(
          [
            { id: 'emotions', emoji: '😊', zh: '情绪变变变', en: 'Emotions', bg: '#FFF4DC', ring: '#E59A1A' },
            { id: 'body', emoji: '👃', zh: '点点五官身体', en: 'Body Parts', bg: '#E7F5EC', ring: '#569F6E' },
          ] as const
        ).map((tab) => {
          const active = subMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === subMode) return;
                flowGenRef.current += 1;
                audioManager.unlock(true);
                audioManager.stopSpeech();
                audioManager.playPop(1);
                setBodyBusy(false);
                setReactingPart(null);
                setSubMode(tab.id);
              }}
              style={{
                backgroundColor: active ? tab.bg : 'transparent',
                boxShadow: active ? `0 0 0 3px ${tab.ring}` : 'none',
              }}
              className={`toy-button flex items-center gap-1.5 rounded-full px-4 py-2 sm:px-6 font-display text-sm sm:text-base font-bold transition-all ${
                active ? 'text-ink' : 'text-ink-soft/80'
              }`}
            >
              <span className="text-xl sm:text-2xl leading-none" aria-hidden="true">
                {tab.emoji}
              </span>
              <span>{settings.languageMode === 'en' ? tab.en : tab.zh}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
