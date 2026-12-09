import { CompanionOutfit } from '../types';

export interface PatchRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface OutfitPatchSpec {
  mouth: PatchRect;
  eyeL: PatchRect;
  eyeR: PatchRect;
  mouth1Src: string;
  mouth2Src: string;
  eyeLBlinkSrc: string;
  eyeRBlinkSrc: string;
  eyeLSleepySrc: string;
  eyeRSleepySrc: string;
}

export const LOAD_PATCH_MANIFEST: Record<CompanionOutfit, OutfitPatchSpec> = {
  casual: {
    mouth: { leftPct: 47.094, topPct: 19.648, widthPct: 7.009, heightPct: 2.046 },
    eyeL: { leftPct: 41.368, topPct: 14.462, widthPct: 6.068, heightPct: 2.236 },
    eyeR: { leftPct: 51.966, topPct: 13.606, widthPct: 6.068, heightPct: 2.236 },
    mouth1Src: '/assets/sprites/patches/casual_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/casual_mouth_2.png',
    eyeLBlinkSrc: '/assets/sprites/patches/casual_eyeL_blink.png',
    eyeRBlinkSrc: '/assets/sprites/patches/casual_eyeR_blink.png',
    eyeLSleepySrc: '/assets/sprites/patches/casual_eyeL_sleepy.png',
    eyeRSleepySrc: '/assets/sprites/patches/casual_eyeR_sleepy.png',
  },
  uniform: {
    mouth: { leftPct: 47.104, topPct: 20.81, widthPct: 7.07, heightPct: 2.002 },
    eyeL: { leftPct: 41.397, topPct: 15.736, widthPct: 6.048, heightPct: 2.188 },
    eyeR: { leftPct: 52.129, topPct: 14.991, widthPct: 5.877, heightPct: 2.188 },
    mouth1Src: '/assets/sprites/patches/uniform_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/uniform_mouth_2.png',
    eyeLBlinkSrc: '/assets/sprites/patches/uniform_eyeL_blink.png',
    eyeRBlinkSrc: '/assets/sprites/patches/uniform_eyeR_blink.png',
    eyeLSleepySrc: '/assets/sprites/patches/uniform_eyeL_sleepy.png',
    eyeRSleepySrc: '/assets/sprites/patches/uniform_eyeR_sleepy.png',
  },
  outing: {
    mouth: { leftPct: 46.441, topPct: 19.737, widthPct: 7.881, heightPct: 2.344 },
    eyeL: { leftPct: 41.186, topPct: 15.002, widthPct: 6.017, heightPct: 2.203 },
    eyeR: { leftPct: 51.949, topPct: 14.205, widthPct: 5.932, heightPct: 2.203 },
    mouth1Src: '/assets/sprites/patches/outing_mouth_1.png',
    mouth2Src: '/assets/sprites/patches/outing_mouth_2.png',
    eyeLBlinkSrc: '/assets/sprites/patches/outing_eyeL_blink.png',
    eyeRBlinkSrc: '/assets/sprites/patches/outing_eyeR_blink.png',
    eyeLSleepySrc: '/assets/sprites/patches/outing_eyeL_sleepy.png',
    eyeRSleepySrc: '/assets/sprites/patches/outing_eyeR_sleepy.png',
  },
};
