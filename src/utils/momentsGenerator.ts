import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../types';
import { toCustomApiPayload } from './apiClient';

interface PhotoPlanPayload {
  visualMode: 'load_scene' | 'still_life';
  sceneTitle: string;
  scenePromptEn: string;
  sceneDetailsZh: string;
  backdropKey: string;
  cameraAngle: string;
  timeMood: 'morning' | 'day' | 'dusk' | 'night' | 'rain';
  props: string[];
  stickyNoteText?: string;
}

const MOMENT_BACKDROP_MAP: Record<string, string> = {
  cafe_window: '/src/assets/images/moment_vn_cafe_window_1796817838263.jpg',
  seaside_pier: '/src/assets/images/moment_vn_seaside_pier_1796817837665.jpg',
};

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export async function renderRealtimeMomentPhotoCanvas(opts: {
  photoPlan: PhotoPlanPayload;
  outfit: CompanionOutfit;
  weather?: WeatherSnapshot;
  userName: string;
}): Promise<string> {
  const { photoPlan, weather } = opts;
  const W = 800;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const baseSrc =
    MOMENT_BACKDROP_MAP[photoPlan.backdropKey] ||
    (photoPlan.timeMood === 'dusk' || photoPlan.timeMood === 'night'
      ? MOMENT_BACKDROP_MAP.seaside_pier
      : MOMENT_BACKDROP_MAP.cafe_window);

  let bgImg: HTMLImageElement;
  try {
    bgImg = await loadImg(baseSrc);
  } catch {
    bgImg = await loadImg(MOMENT_BACKDROP_MAP.cafe_window);
  }

  // Clean framing variation without altering scene style or adding tags/stickers
  const jitterX = (Math.random() - 0.5) * 44;
  const jitterY = (Math.random() - 0.5) * 28;
  const zoom = 1.06 + Math.random() * 0.1;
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
  const drawY = Math.min(0, Math.max(H - drawH, (H - drawH) / 2 + jitterY));
  ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

  // Subtle natural light modulation matching time of day — zero labels, stickers, or text stamps
  if (photoPlan.timeMood === 'night') {
    const nightGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 80, W * 0.5, H * 0.5, W * 0.85);
    nightGrad.addColorStop(0, 'rgba(20, 26, 48, 0.12)');
    nightGrad.addColorStop(1, 'rgba(10, 14, 28, 0.38)');
    ctx.fillStyle = nightGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (photoPlan.timeMood === 'dusk') {
    const duskGrad = ctx.createLinearGradient(0, 0, W, H);
    duskGrad.addColorStop(0, 'rgba(248, 160, 102, 0.14)');
    duskGrad.addColorStop(1, 'rgba(64, 52, 92, 0.14)');
    ctx.fillStyle = duskGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (photoPlan.timeMood === 'morning') {
    const sunGrad = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.85);
    sunGrad.addColorStop(0, 'rgba(255, 250, 232, 0.16)');
    sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);
  } else if (photoPlan.timeMood === 'rain' || weather?.isRainy) {
    ctx.fillStyle = 'rgba(28, 42, 68, 0.16)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 242, 255, 0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 36; i++) {
      const rx = (i * 89 + Math.random() * 45) % W;
      const ry = (i * 137 + Math.random() * 60) % H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 28);
      ctx.stroke();
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

export async function generateRealtimeMomentPost(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  weather?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  outfit: CompanionOutfit;
  recentMessages: ChatMessage[];
  memories: MemoryItem[];
  wishes: WishItem[];
  recentMoments: MomentsPost[];
  engine: EngineConfig;
  mode?: 'auto' | 'text' | 'photo';
  topicFocus?: 'auto' | 'daily' | 'about_user';
  excludeCheckinKeys?: string[];
  usedMomentKeys?: string[];
}): Promise<MomentsPost & { photoKey?: string }> {
  const {
    character,
    userPersona,
    weather,
    outfit,
    recentMessages,
    memories,
    wishes,
    recentMoments,
    engine,
    mode = 'auto',
    topicFocus = 'auto',
    excludeCheckinKeys = [],
    usedMomentKeys = [],
  } = opts;

  const customConfig = toCustomApiPayload(engine);
  const recentChatSummary = recentMessages
    .filter((m) => m.characterId === character.id && m.sender !== 'system_event')
    .slice(-8)
    .map((m) => `${m.sender === 'user' ? userPersona.name : character.name}: ${m.text.slice(0, 80)}`)
    .join('\n');

  const recentMomentsSummaries = recentMoments
    .slice(0, 5)
    .map((p) => `- ${p.text.slice(0, 48)}`)
    .join('\n');

  const planRes = await fetch('/api/moments/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: character.name,
      characterPersona: character.persona,
      userName: userPersona.name,
      userDesc: userPersona.description,
      weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
      outfit,
      recentChatSummary,
      recentMemories: memories
        .filter((m) => m.enabled && m.characterId === character.id)
        .slice(0, 5)
        .map((m) => `${m.title}: ${m.content.slice(0, 60)}`)
        .join('\n'),
      recentWishes: wishes
        .slice(0, 3)
        .map((w) => w.text)
        .join('；'),
      recentMomentsSummaries,
      excludedScenes: [...excludeCheckinKeys, ...usedMomentKeys].slice(-12),
      mode,
      topicFocus,
      customConfig,
    }),
  });

  const planData = await planRes.json();
  if (!planRes.ok) {
    throw new Error(planData?.error || '生成朋友圈内容失败');
  }

  const topicKind: 'daily' | 'about_user' =
    planData.topicKind === 'about_user' ? 'about_user' : 'daily';

  if (!planData.hasPhoto) {
    return {
      id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      characterId: character.id,
      authorType: 'character',
      authorName: character.remark || character.nickname || character.name,
      authorAvatar: character.avatar,
      text: String(planData.text || '').trim() || '今天也安安静静地记着你。',
      topicKind,
      likedByUser: false,
      likedByChar: false,
      comments: [],
      createdAt: Date.now(),
    };
  }

  let imageUrl = planData.customImageUrl ? String(planData.customImageUrl) : '';
  const photoPlan: PhotoPlanPayload = planData.photoPlan;

  // Strictly use dedicated Moments-only VN scenes, alternating cleanly so consecutive Moments never match
  const lastMomentKey = usedMomentKeys[usedMomentKeys.length - 1] || '';
  if (photoPlan) {
    const validMomentKeys = ['cafe_window', 'seaside_pier'];
    if (!validMomentKeys.includes(photoPlan.backdropKey)) {
      photoPlan.backdropKey = lastMomentKey.includes('cafe_window') ? 'seaside_pier' : 'cafe_window';
    } else if (lastMomentKey.includes(photoPlan.backdropKey)) {
      photoPlan.backdropKey = photoPlan.backdropKey === 'cafe_window' ? 'seaside_pier' : 'cafe_window';
    }
    photoPlan.visualMode = 'still_life';
    photoPlan.stickyNoteText = undefined;
  }

  const resolvedPhotoKey = photoPlan
    ? `moment_vn_${photoPlan.backdropKey}_${photoPlan.timeMood}_${Date.now()}`
    : `moment_rt_${Date.now()}`;

  if (!imageUrl && photoPlan) {
    imageUrl = await renderRealtimeMomentPhotoCanvas({
      photoPlan,
      outfit,
      weather,
      userName: userPersona.name,
    });
  }

  // Ask multimodal Gemini to inspect the actual generated image and write an adapted caption
  let finalText = String(planData.textDraft || '').trim();
  const base64Idx = imageUrl.indexOf(',');
  const imageBase64 = imageUrl.startsWith('data:image/') && base64Idx > 0 ? imageUrl.slice(base64Idx + 1) : '';
  const imageMimeType = imageUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';

  try {
    const capRes = await fetch('/api/moments/caption', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: character.name,
        characterPersona: character.persona,
        userName: userPersona.name,
        topicKind,
        weatherText: weather ? `${weather.conditionText} ${weather.tempC}°C` : undefined,
        sceneDetailsZh: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle || '',
        imageBase64: imageBase64 || undefined,
        imageMimeType,
        customConfig,
      }),
    });
    const capData = await capRes.json();
    if (capRes.ok && capData?.text) {
      finalText = String(capData.text).trim();
    }
  } catch {
    // Keep textDraft if caption refinement fails
  }

  return {
    id: `mom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    characterId: character.id,
    authorType: 'character',
    authorName: character.remark || character.nickname || character.name,
    authorAvatar: character.avatar,
    text: finalText || photoPlan?.sceneDetailsZh || '顺手拍下一张。',
    imageUrl: imageUrl || undefined,
    imageDescription: photoPlan?.sceneDetailsZh || photoPlan?.sceneTitle,
    topicKind,
    likedByUser: false,
    likedByChar: false,
    comments: [],
    createdAt: Date.now(),
    photoKey: resolvedPhotoKey,
  };
}

export async function generateMomentCommentReply(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  post: MomentsPost;
  engine: EngineConfig;
}): Promise<string> {
  const res = await fetch('/api/moments/comment-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      characterName: opts.character.name,
      characterPersona: opts.character.persona,
      userName: opts.userPersona.name,
      postAuthorType: opts.post.authorType,
      postText: opts.post.text,
      postImageDescription: opts.post.imageDescription,
      comments: opts.post.comments.map((c) => ({ authorName: c.authorName, text: c.text })),
      customConfig: toCustomApiPayload(opts.engine),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || '回复评论失败');
  }
  return String(data?.reply || '').trim() || '看见你的评论了。';
}
