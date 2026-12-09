import {
  CompanionDecor,
  CompanionOutfit,
  EngineConfig,
  UserLocationSnapshot,
  WeatherSnapshot,
} from '../types';
import { toCustomApiPayload } from './apiClient';
import { resolveLoadCheckinPhoto } from '../data/loadCheckinPhotos';

export interface RealtimeCheckinResult {
  imageUrl: string;
  captionZh: string;
  captionJa?: string;
  locationTag: string;
  photoKey: string;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

const CHECKIN_BACKDROP_OPTIONS = [
  { key: 'park_bench', src: '/src/assets/images/checkin_vn_park_bench_1796817836759.jpg' },
  { key: 'arcade_alley', src: '/src/assets/images/checkin_vn_arcade_alley_1796817837588.jpg' },
];

function pickCheckinVnBackdrop(
  sceneQuery: string,
  weather?: WeatherSnapshot,
  sentKeys: string[] = []
): { key: string; src: string } {
  const q = sceneQuery.toLowerCase();
  const lastSent = sentKeys[sentKeys.length - 1] || '';
  let preferredKey =
    q.includes('街') || q.includes('买') || q.includes('路') || q.includes('站') || weather?.isRainy
      ? 'arcade_alley'
      : 'park_bench';

  if (lastSent.includes(`checkin_bg_${preferredKey}`)) {
    preferredKey = preferredKey === 'park_bench' ? 'arcade_alley' : 'park_bench';
  }
  return CHECKIN_BACKDROP_OPTIONS.find((o) => o.key === preferredKey) || CHECKIN_BACKDROP_OPTIONS[0];
}

function pickOutfitSprite(outfit: CompanionOutfit): string {
  if (outfit === 'uniform') return '/assets/sprites/load_uniform.png';
  if (outfit === 'outing') return '/assets/sprites/load_outing.png';
  return '/assets/sprites/load_casual.png';
}

/**
 * Composes a real-time check-in snapshot using dedicated Japanese VN check-in scenes
 * completely separate from Moments and Secret Base backgrounds.
 */
async function composeEmptyBoxPhotoCanvas(opts: {
  backdropSrc: string;
  spriteSrc: string;
  cameraAngle?: string;
  moodBadge?: string;
  locationTag?: string;
  weather?: WeatherSnapshot;
}): Promise<string> {
  const W = 540;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const [bgImg, spriteImg] = await Promise.all([
    loadImg(opts.backdropSrc),
    loadImg(opts.spriteSrc),
  ]);

  const jitterX = (Math.random() - 0.5) * 32;
  const zoom = 1.04 + Math.random() * 0.08;
  const bgAspect = bgImg.width / Math.max(1, bgImg.height);
  const canvasAspect = W / H;
  let drawW = W * zoom;
  let drawH = H * zoom;
  if (bgAspect > canvasAspect) {
    drawH = H * zoom;
    drawW = drawH * bgAspect;
  } else {
    drawW = W * zoom;
    drawH = drawW / bgAspect;
  }
  const drawX = Math.min(0, Math.max(W - drawW, (W - drawW) / 2 + jitterX));
  const drawY = (H - drawH) / 2;
  ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

  // Subtle ambient time-of-day atmospheric tint without dulling bright colors
  const hour = new Date().getHours();
  if (hour >= 21 || hour < 5) {
    ctx.fillStyle = 'rgba(22, 30, 56, 0.24)';
    ctx.fillRect(0, 0, W, H);
  } else if (hour >= 17 && hour < 20) {
    ctx.fillStyle = 'rgba(245, 168, 108, 0.14)';
    ctx.fillRect(0, 0, W, H);
  }

  // Framing variations while keeping Load crisp & naturally integrated
  const angle = opts.cameraAngle || 'half_body';
  let spriteScale = 1.02;
  let offsetX = 0;
  let offsetY = 62;
  if (angle === 'close_selfie' || angle === 'closeup') {
    spriteScale = 1.28;
    offsetX = 18;
    offsetY = 38;
  } else if (angle === 'window_side' || angle === 'side_glance') {
    spriteScale = 1.08;
    offsetX = -34;
    offsetY = 52;
  } else if (angle === 'street_walk' || angle === 'window_tilt') {
    spriteScale = 0.96;
    offsetX = 16;
    offsetY = 74;
  }

  const spAspect = spriteImg.width / Math.max(1, spriteImg.height);
  const spH = H * spriteScale;
  const spW = spH * spAspect;
  const spX = (W - spW) / 2 + offsetX;
  const spY = offsetY;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 18, 32, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(spriteImg, spX, spY, spW, spH);
  ctx.restore();

  // Rain streaks overlay if current weather is rainy
  if (opts.weather?.isRainy) {
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.36)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 28; i++) {
      const rx = ((i * 73 + Date.now()) % W);
      const ry = ((i * 119 + 41) % H);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 26);
      ctx.stroke();
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Generates a real-time check-in photo using dedicated Japanese VN check-in scenes.
 */
export async function generateRealtimeCheckinPhoto(opts: {
  sceneQuery: string;
  outfit: CompanionOutfit;
  decor?: CompanionDecor;
  weather?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  engine: EngineConfig;
  sentKeys?: string[];
  excludeMomentKeys?: string[];
}): Promise<RealtimeCheckinResult> {
  const {
    sceneQuery,
    outfit,
    decor,
    weather,
    gpsLocation,
    engine,
    sentKeys = [],
    excludeMomentKeys = [],
  } = opts;
  const combinedExcluded = [...sentKeys, ...excludeMomentKeys];
  const fallbackMeta = resolveLoadCheckinPhoto(sceneQuery, sentKeys);
  const backdrop = pickCheckinVnBackdrop(sceneQuery, weather, sentKeys);
  const spriteSrc = pickOutfitSprite(outfit);
  const uniquePhotoKey = `checkin_bg_${backdrop.key}_${outfit}_${Date.now()}`;

  try {
    const res = await fetch('/api/checkin-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenePrompt: sceneQuery,
        outfit,
        decor,
        weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
        gpsLocation,
        excludedScenes: combinedExcluded.slice(-12),
        customConfig: toCustomApiPayload(engine),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.imageUrl) {
        return {
          imageUrl: String(data.imageUrl),
          captionZh: String(data.captionZh || fallbackMeta.defaultCaption),
          captionJa: data.captionJa ? String(data.captionJa) : undefined,
          locationTag: String(data.locationTag || fallbackMeta.locationTag),
          photoKey: uniquePhotoKey,
        };
      }

      const spec = data.sceneSpec || {};
      const resolvedAngle = spec.cameraAngle || 'close_selfie';
      const composedUrl = await composeEmptyBoxPhotoCanvas({
        backdropSrc: backdrop.src,
        spriteSrc: spec.spriteSrc || spriteSrc,
        cameraAngle: resolvedAngle,
        moodBadge: spec.moodBadge || '实时报备',
        locationTag: spec.locationTag,
        weather,
      });

      return {
        imageUrl: composedUrl,
        captionZh: String(spec.captionZh || fallbackMeta.defaultCaption),
        captionJa: spec.captionJa ? String(spec.captionJa) : undefined,
        locationTag: String(spec.locationTag || gpsLocation?.district || fallbackMeta.locationTag),
        photoKey: `checkin_bg_${backdrop.key}_${resolvedAngle}_${Date.now()}`,
      };
    }
  } catch {
    // compose locally below
  }

  try {
    const composedUrl = await composeEmptyBoxPhotoCanvas({
      backdropSrc: backdrop.src,
      spriteSrc,
      cameraAngle: sceneQuery.includes('自拍') ? 'close_selfie' : 'window_side',
      moodBadge: fallbackMeta.label,
      locationTag: fallbackMeta.locationTag,
      weather,
    });
    return {
      imageUrl: composedUrl,
      captionZh: fallbackMeta.defaultCaption,
      locationTag: fallbackMeta.locationTag,
      photoKey: uniquePhotoKey,
    };
  } catch {
    return {
      imageUrl: fallbackMeta.imageUrl,
      captionZh: fallbackMeta.defaultCaption,
      locationTag: fallbackMeta.locationTag,
      photoKey: fallbackMeta.key,
    };
  }
}
