import React, { useEffect, useRef, useState } from 'react';
import { CompanionDecor, CompanionOutfit, LoadAction, LoadEmotion } from '../../types';
import { LOAD_PATCH_MANIFEST } from '../../data/loadPatchManifest';
import bgWatercolorParkRoad from '../../assets/images/watercolor_park_road_1796826401582.jpg';
import bgWatercolorLivingRoom from '../../assets/images/watercolor_living_room_1796826400980.jpg';
import bgWatercolorBedroom from '../../assets/images/watercolor_bedroom_daylight_1796826401521.jpg';
import bgWatercolorSunsetStreet from '../../assets/images/watercolor_sunset_street_1796826403225.jpg';
import bgWatercolorCafeWindow from '../../assets/images/watercolor_cafe_window_1796826431328.jpg';
import bgWatercolorNightStudy from '../../assets/images/watercolor_night_study_1796826431994.jpg';

export type TouchInteractionZone = 'pet_head' | 'poke_cheek' | 'caught_peek' | 'touch_outfit';

interface OutfitCalibration {
  id: CompanionOutfit;
  label: string;
  src: string;
  aspectRatio: number;
}

export const OUTFIT_CONFIG: Record<CompanionOutfit, OutfitCalibration> = {
  casual: {
    id: 'casual',
    label: '宽松服',
    src: '/assets/sprites/load_casual.png',
    aspectRatio: 1170 / 2102,
  },
  uniform: {
    id: 'uniform',
    label: '校服',
    src: '/assets/sprites/load_uniform.png',
    aspectRatio: 1174 / 2148,
  },
  outing: {
    id: 'outing',
    label: '出门服',
    src: '/assets/sprites/load_outing.png',
    aspectRatio: 1180 / 2133,
  },
};

export const DECOR_OPTIONS: Array<{ id: CompanionDecor; label: string }> = [
  { id: 'pure_black', label: '黑白渐变' },
  { id: 'wc_park_road', label: '水彩 · 林荫路' },
  { id: 'wc_living_room', label: '水彩 · 客厅' },
  { id: 'wc_bedroom', label: '水彩 · 卧室' },
  { id: 'wc_sunset_street', label: '水彩 · 日落街巷' },
  { id: 'wc_cafe_window', label: '水彩 · 咖啡窗边' },
  { id: 'wc_night_study', label: '水彩 · 夜色书房' },
];

export function normalizeCompanionDecor(decor?: CompanionDecor | string): CompanionDecor {
  switch (decor) {
    case 'pure_black':
    case 'minimal':
      return 'pure_black';
    case 'wc_park_road':
    case 'wc_living_room':
    case 'wc_bedroom':
    case 'wc_sunset_street':
    case 'wc_cafe_window':
    case 'wc_night_study':
      return decor;
    default:
      return 'pure_black';
  }
}

const DECOR_IMAGE_MAP: Partial<Record<CompanionDecor, string>> = {
  wc_park_road: bgWatercolorParkRoad,
  wc_living_room: bgWatercolorLivingRoom,
  wc_bedroom: bgWatercolorBedroom,
  wc_sunset_street: bgWatercolorSunsetStreet,
  wc_cafe_window: bgWatercolorCafeWindow,
  wc_night_study: bgWatercolorNightStudy,
};

interface LoadLive2DStageProps {
  outfit: CompanionOutfit;
  decor: CompanionDecor;
  emotion: LoadEmotion;
  action: LoadAction;
  actionSeq: number;
  isTypingByUser: boolean;
  isCharacterSpeaking: boolean;
  characterName: string;
  cameraMonitorEnabled?: boolean;
  onCameraSnapshot?: (base64Jpeg: string) => void;
  onInteract: (zone: TouchInteractionZone) => void;
}

const DecoratedBackdrop: React.FC<{ decor: CompanionDecor }> = ({ decor }) => {
  const normalized = normalizeCompanionDecor(decor);
  if (normalized === 'pure_black') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #ffffff 0%, #f4f4f4 10%, #d2d2d2 30%, #969696 54%, #525252 78%, #1c1c1c 94%, #0d0d0d 100%)',
        }}
      />
    );
  }

  const imgSrc = DECOR_IMAGE_MAP[normalized] || bgWatercolorLivingRoom;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-stone-100">
      <img
        src={imgSrc}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center scale-[1.02]"
      />
    </div>
  );
};

export const LoadLive2DStage: React.FC<LoadLive2DStageProps> = ({
  outfit,
  decor,
  emotion,
  action,
  actionSeq,
  isTypingByUser,
  isCharacterSpeaking,
  characterName,
  onInteract,
}) => {
  const cal = OUTFIT_CONFIG[outfit];
  const patchSpec = LOAD_PATCH_MANIFEST[outfit];

  const headAnchorRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const [localEmotionOverride, setLocalEmotionOverride] = useState<LoadEmotion | null>(null);
  const [showPatWarmth, setShowPatWarmth] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [mouthFrame, setMouthFrame] = useState<0 | 1 | 2>(0);
  const [transitionBlink, setTransitionBlink] = useState(false);

  const activeEmotion: LoadEmotion = localEmotionOverride || emotion;

  // Natural periodic eye blink (and brief blink transition whenever Load switches expression)
  useEffect(() => {
    let blinkTimer: number | null = null;
    let closeTimer: number | null = null;
    let active = true;

    const scheduleNextBlink = () => {
      if (!active) return;
      const delay = 3200 + Math.random() * 2600;
      blinkTimer = window.setTimeout(() => {
        if (!active) return;
        setIsBlinking(true);
        closeTimer = window.setTimeout(() => {
          if (!active) return;
          setIsBlinking(false);
          scheduleNextBlink();
        }, 135);
      }, delay);
    };

    scheduleNextBlink();
    return () => {
      active = false;
      if (blinkTimer) window.clearTimeout(blinkTimer);
      if (closeTimer) window.clearTimeout(closeTimer);
    };
  }, []);

  // Trigger a clean expression-transition blink whenever Load's reply emotion changes
  const prevEmotionRef = useRef<LoadEmotion>(activeEmotion);
  useEffect(() => {
    if (prevEmotionRef.current === activeEmotion) return;
    prevEmotionRef.current = activeEmotion;
    setTransitionBlink(true);
    const tid = window.setTimeout(() => setTransitionBlink(false), 115);
    return () => window.clearTimeout(tid);
  }, [activeEmotion]);

  // Animate mouth patches cleanly while Load is speaking
  useEffect(() => {
    if (!isCharacterSpeaking) {
      setMouthFrame(0);
      return;
    }
    const sequence: Array<1 | 2 | 0> = [1, 2, 1, 2, 0, 1, 2];
    let step = 0;
    setMouthFrame(1);
    const id = window.setInterval(() => {
      step = (step + 1) % sequence.length;
      setMouthFrame(sequence[step]);
    }, 135);
    return () => window.clearInterval(id);
  }, [isCharacterSpeaking]);

  useEffect(() => {
    if (action === 'pat_head') {
      setShowPatWarmth(true);
      const t = window.setTimeout(() => setShowPatWarmth(false), 2400);
      return () => window.clearTimeout(t);
    }
  }, [action, actionSeq]);

  const classifyTouchZone = (clientY: number): TouchInteractionZone => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect) return 'touch_outfit';
    const relY = (clientY - rect.top) / rect.height;
    if (relY < 0.16) return 'pet_head';
    if (relY < 0.265) {
      return activeEmotion === 'gentle_peek' || activeEmotion === 'peek'
        ? 'caught_peek'
        : 'poke_cheek';
    }
    return 'touch_outfit';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = headAnchorRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const hitHead = relX >= 0.3 && relX <= 0.7 && relY >= 0.02 && relY <= 0.28;
    const hitTorso = relX >= 0.22 && relX <= 0.78 && relY > 0.28 && relY <= 0.74;
    if (!hitHead && !hitTorso) {
      return;
    }

    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    const nowMs = Date.now();
    const prevTap = lastTapRef.current;
    const isDoubleTap =
      nowMs - prevTap.time <= 380 && Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= 44;
    if (!isDoubleTap) {
      lastTapRef.current = { time: nowMs, x: e.clientX, y: e.clientY };
      return;
    }
    lastTapRef.current = { time: 0, x: 0, y: 0 };

    const zone = classifyTouchZone(e.clientY);
    if (zone === 'pet_head') {
      setLocalEmotionOverride('blush');
      setShowPatWarmth(true);
      window.setTimeout(() => setShowPatWarmth(false), 1800);
    } else if (zone === 'caught_peek') {
      setLocalEmotionOverride('peek');
    } else if (zone === 'poke_cheek') {
      setLocalEmotionOverride('blush');
    } else {
      setLocalEmotionOverride('smirk');
    }

    window.setTimeout(() => {
      setLocalEmotionOverride(null);
    }, 2200);

    onInteract(zone);
  };

  // Derive subtle VN pose & facial expression styling from Load's emotion + action + user typing state
  const showBlush = activeEmotion === 'blush' || activeEmotion === 'peek' || showPatWarmth;
  const showSleepyEyes = activeEmotion === 'sleepy' || activeEmotion === 'sad';
  const showBlinkEyes = !showSleepyEyes && (isBlinking || transitionBlink || activeEmotion === 'blink');

  const postureTransform = (() => {
    if (action === 'lean_in' || activeEmotion === 'smirk') {
      return 'translate3d(0px, -2px, 0) scale(1.018) rotate(-0.45deg)';
    }
    if (action === 'head_tilt' || activeEmotion === 'gentle_peek' || activeEmotion === 'peek') {
      return 'translate3d(0px, 0px, 0) scale(1.006) rotate(-0.9deg)';
    }
    if (action === 'pat_head' || activeEmotion === 'blush') {
      return 'translate3d(0px, 3px, 0) scale(1.01) rotate(0.95deg)';
    }
    if (activeEmotion === 'sad' || activeEmotion === 'sleepy') {
      return 'translate3d(0px, 5px, 0) scale(0.996) rotate(0.55deg)';
    }
    if (activeEmotion === 'angry') {
      return 'translate3d(0px, -2px, 0) scale(1.014) rotate(0.35deg)';
    }
    if (isTypingByUser) {
      return 'translate3d(0px, -1px, 0) scale(1.012) rotate(-0.3deg)';
    }
    return 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)';
  })();

  const spriteFilter =
    activeEmotion === 'angry'
      ? 'contrast(1.05) brightness(0.98)'
      : activeEmotion === 'sad' || activeEmotion === 'sleepy'
      ? 'saturate(0.92) brightness(0.98)'
      : 'none';

  return (
    <div
      onPointerDown={handlePointerDown}
      className="relative w-full h-full flex items-start justify-center overflow-hidden touch-none cursor-pointer"
    >
      <DecoratedBackdrop decor={decor} />

      {showPatWarmth && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6%] left-[24%] right-[24%] z-20 flex justify-center"
        >
          <div
            className="w-28 h-12 rounded-full blur-xl opacity-85 animate-pulse"
            style={{
              background:
                'radial-gradient(circle, rgba(245,194,142,0.55) 0%, rgba(244,174,146,0.24) 60%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Original Half-Body VN Sprite Stage with Video-Matched Expression Patches */}
      <div className="relative h-[160%] pt-[3%] flex items-start justify-center pointer-events-none">
        <div
          style={{
            aspectRatio: String(cal.aspectRatio),
            transform: postureTransform,
            transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="relative h-full max-w-none origin-top will-change-transform pointer-events-auto"
        >
          <div ref={headAnchorRef} className="relative w-full h-full">
            <img
              src={cal.src}
              alt={characterName}
              draggable={false}
              referrerPolicy="no-referrer"
              style={{ filter: spriteFilter, transition: 'filter 280ms ease' }}
              className="relative z-10 w-full h-full object-contain select-none"
            />

            {/* Soft cheek blush overlay matching VN blush expression */}
            <div
              aria-hidden="true"
              style={{
                opacity: showBlush ? 1 : 0,
                transition: 'opacity 320ms ease',
              }}
              className="pointer-events-none absolute inset-0 z-20"
            >
              <div
                style={{
                  left: '40.6%',
                  top: '17.1%',
                  width: '6.6%',
                  height: '2.1%',
                  background:
                    'radial-gradient(ellipse at center, rgba(244,132,140,0.48) 0%, rgba(244,132,140,0.16) 62%, transparent 100%)',
                  filter: 'blur(2px)',
                }}
                className="absolute rounded-full"
              />
              <div
                style={{
                  left: '52.2%',
                  top: '16.4%',
                  width: '6.6%',
                  height: '2.1%',
                  background:
                    'radial-gradient(ellipse at center, rgba(244,132,140,0.48) 0%, rgba(244,132,140,0.16) 62%, transparent 100%)',
                  filter: 'blur(2px)',
                }}
                className="absolute rounded-full"
              />
            </div>

            {/* Eye expression patches (natural blink or sleepy/sad half-lids) */}
            {(showBlinkEyes || showSleepyEyes) && (
              <>
                <img
                  src={showSleepyEyes ? patchSpec.eyeLSleepySrc : patchSpec.eyeLBlinkSrc}
                  alt=""
                  draggable={false}
                  style={{
                    left: `${patchSpec.eyeL.leftPct}%`,
                    top: `${patchSpec.eyeL.topPct}%`,
                    width: `${patchSpec.eyeL.widthPct}%`,
                    height: `${patchSpec.eyeL.heightPct}%`,
                  }}
                  className="pointer-events-none absolute z-20 object-fill select-none"
                />
                <img
                  src={showSleepyEyes ? patchSpec.eyeRSleepySrc : patchSpec.eyeRBlinkSrc}
                  alt=""
                  draggable={false}
                  style={{
                    left: `${patchSpec.eyeR.leftPct}%`,
                    top: `${patchSpec.eyeR.topPct}%`,
                    width: `${patchSpec.eyeR.widthPct}%`,
                    height: `${patchSpec.eyeR.heightPct}%`,
                  }}
                  className="pointer-events-none absolute z-20 object-fill select-none"
                />
              </>
            )}

            {/* Speaking mouth overlay synced with character voice / dialogue */}
            {isCharacterSpeaking && mouthFrame > 0 && (
              <img
                src={mouthFrame === 1 ? patchSpec.mouth1Src : patchSpec.mouth2Src}
                alt=""
                draggable={false}
                style={{
                  left: `${patchSpec.mouth.leftPct}%`,
                  top: `${patchSpec.mouth.topPct}%`,
                  width: `${patchSpec.mouth.widthPct}%`,
                  height: `${patchSpec.mouth.heightPct}%`,
                }}
                className="pointer-events-none absolute z-20 object-fill select-none"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
