import {
  EngineConfig,
  GeminiVoiceName,
  LoadEmotion,
  VoiceBreathLevel,
  VoicePreset,
  VoiceProvider,
} from '../types';
import { toCustomApiPayload } from './apiClient';

export type VoiceProfile = 'call' | 'companion' | 'desk_pet' | 'wechat';

export const VOICE_PROVIDER_OPTIONS: Array<{
  id: VoiceProvider;
  label: string;
  desc: string;
}> = [{ id: 'keyless', label: '无需密钥即可使用', desc: '' }];

export const VOICE_PRESET_OPTIONS: Array<{
  id: VoicePreset;
  label: string;
  desc: string;
  defaultVoice: GeminiVoiceName;
}> = [
  { id: 'lazy_teasing', label: '慵懒智感 · 清朗学长', desc: '松弛柔和·从容低语', defaultVoice: 'Fenrir' },
];

export const GEMINI_VOICE_OPTIONS: Array<{ id: GeminiVoiceName; label: string }> = [
  { id: 'Fenrir', label: '慵懒智感 · 清朗学长' },
];

export const VOICE_BREATH_OPTIONS: Array<{
  id: VoiceBreathLevel;
  label: string;
  desc: string;
}> = [
  { id: 'off', label: '清晰直白', desc: '少气声更利落' },
  { id: 'soft', label: '轻柔气声', desc: '微弱自然换气' },
  { id: 'medium', label: '微喘贴近', desc: '柔缓耳畔呼吸' },
  { id: 'whisper', label: '贴耳气声', desc: 'ASMR 贴耳感' },
];

export function normalizeVoicePreset(preset?: VoicePreset | string): VoicePreset {
  void preset;
  return 'lazy_teasing';
}

export function defaultVoiceForPreset(preset: VoicePreset): GeminiVoiceName {
  void preset;
  return 'Fenrir';
}

export function normalizeMaleVoiceName(
  voiceName?: GeminiVoiceName | string,
  fallbackPreset: VoicePreset = 'lazy_teasing'
): GeminiVoiceName {
  void voiceName;
  void fallbackPreset;
  return 'Fenrir';
}

interface CachedTtsAudio {
  audioBytes: Uint8Array;
  mimeType: string;
  japaneseText: string;
}

const ttsMemoryCache = new Map<string, CachedTtsAudio>();
const inFlightTtsRequests = new Map<string, Promise<CachedTtsAudio>>();

let sharedAudioEl: HTMLAudioElement | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeObjectUrl: string | null = null;
let activeAbortController: AbortController | null = null;
let activeRafId = 0;
let activePlayToken = 0;
let activeLoadingKey: string | null = null;
let activePlayingKey: string | null = null;
let audioUnlockedForSafari = false;
let activeCleanupHook: (() => void) | null = null;

function cancelProgressRaf() {
  if (activeRafId) {
    cancelAnimationFrame(activeRafId);
    activeRafId = 0;
  }
}

function revokeActiveObjectUrl() {
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore revoke errors
    }
    activeObjectUrl = null;
  }
}

function stopActiveBufferSource() {
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore already stopped
    }
    activeBufferSource = null;
  }
}

function ensureSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudioEl) {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    sharedAudioEl = el;
  }
  return sharedAudioEl;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function createWavBytes(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;

  // "RIFF"
  view.setUint8(0, 0x52);
  view.setUint8(1, 0x49);
  view.setUint8(2, 0x46);
  view.setUint8(3, 0x46);
  view.setUint32(4, 36 + pcmBytes.length, true);
  // "WAVE"
  view.setUint8(8, 0x57);
  view.setUint8(9, 0x41);
  view.setUint8(10, 0x56);
  view.setUint8(11, 0x45);
  // "fmt "
  view.setUint8(12, 0x66);
  view.setUint8(13, 0x6d);
  view.setUint8(14, 0x74);
  view.setUint8(15, 0x20);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // "data"
  view.setUint8(36, 0x64);
  view.setUint8(37, 0x61);
  view.setUint8(38, 0x74);
  view.setUint8(39, 0x61);
  view.setUint32(40, pcmBytes.length, true);

  const out = new Uint8Array(44 + pcmBytes.length);
  out.set(new Uint8Array(header), 0);
  out.set(pcmBytes, 44);
  return out;
}

/**
 * Call synchronously inside a user tap/click handler so iPhone Safari / Chrome unlocks
 * both AudioContext and the shared HTMLAudioElement before any async fetch.
 */
export function unlockVoicePlayback(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
      try {
        const silentBuf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore WebAudio unlock error
  }

  if (!audioUnlockedForSafari && !activePlayingKey) {
    const el = ensureSharedAudioElement();
    if (el) {
      try {
        const silentWav = createWavBytes(new Uint8Array(64), 24000, 1, 16);
        const blob = new Blob([silentWav.buffer as ArrayBuffer], { type: 'audio/wav' });
        const primeUrl = URL.createObjectURL(blob);
        el.muted = true;
        el.src = primeUrl;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            audioUnlockedForSafari = true;
            el.pause();
            el.muted = false;
            el.removeAttribute('src');
            el.load();
            URL.revokeObjectURL(primeUrl);
          }).catch(() => {
            el.muted = false;
            URL.revokeObjectURL(primeUrl);
          });
        } else {
          el.muted = false;
          URL.revokeObjectURL(primeUrl);
        }
      } catch {
        // ignore
      }
    }
  }
}

function releaseAudioPlaybackElements() {
  cancelProgressRaf();
  stopActiveBufferSource();
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onplaying = null;
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.onstalled = null;
      sharedAudioEl.pause();
      sharedAudioEl.muted = false;
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    } catch {
      // ignore
    }
  }
  revokeActiveObjectUrl();
}

export function stopLoadVoice(): void {
  activePlayToken += 1;
  activeLoadingKey = null;
  activePlayingKey = null;
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }
  const cleanup = activeCleanupHook;
  activeCleanupHook = null;
  releaseAudioPlaybackElements();
  if (cleanup) {
    try {
      cleanup();
    } catch {
      // ignore
    }
  }
}

export function isVoiceLoadingOrPlaying(dedupeKey?: string): boolean {
  if (!dedupeKey) {
    return Boolean(activeLoadingKey || activePlayingKey);
  }
  return activeLoadingKey === dedupeKey || activePlayingKey === dedupeKey;
}

function decodeBase64ToBytes(rawBase64: string): Uint8Array {
  const cleaned = String(rawBase64 || '')
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('音频数据为空');
  }
  const binary = atob(cleaned);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hasRiffWaveHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 44) return false;
  return (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

function hasOtherEncodedHeader(bytes: Uint8Array, mimeLower: string): boolean {
  if (bytes.length < 16) return false;
  if (mimeLower.includes('pcm') || mimeLower.includes('l16')) return false;
  const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const isMp3Sync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  const isOgg = bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53;
  const isWebm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (isId3 || isMp3Sync || isOgg || isWebm) return true;
  return (
    mimeLower.includes('mpeg') ||
    mimeLower.includes('mp3') ||
    mimeLower.includes('ogg') ||
    mimeLower.includes('webm') ||
    mimeLower.includes('aac') ||
    mimeLower.includes('mp4')
  );
}

function normalizeDecodedAudio(
  rawBase64: string,
  rawMime?: string
): { audioBytes: Uint8Array; mimeType: string } {
  const bytes = decodeBase64ToBytes(rawBase64);
  if (bytes.length < 16) {
    throw new Error('返回的音频长度异常');
  }
  const mimeLower = String(rawMime || '').toLowerCase();

  if (hasRiffWaveHeader(bytes)) {
    if (bytes.length <= 44) {
      throw new Error('WAV 音频数据不完整');
    }
    return { audioBytes: bytes, mimeType: 'audio/wav' };
  }

  if (hasOtherEncodedHeader(bytes, mimeLower)) {
    const cleanMime = (rawMime || 'audio/mpeg').split(';')[0].trim() || 'audio/mpeg';
    return { audioBytes: bytes, mimeType: cleanMime };
  }

  const rateMatch = mimeLower.match(/rate=(\d+)/);
  const chanMatch = mimeLower.match(/channels=(\d+)/);
  const sampleRate = rateMatch ? Math.max(8000, Math.min(96000, Number(rateMatch[1]))) : 24000;
  const channels = chanMatch ? Math.max(1, Math.min(2, Number(chanMatch[1]))) : 1;
  return {
    audioBytes: createWavBytes(bytes, sampleRate, channels, 16),
    mimeType: 'audio/wav',
  };
}

interface PresetAcousticProfile {
  playbackRate: number;
  detuneCents: number;
  highpassHz: number;
  lowshelfHz: number;
  lowshelfDb: number;
  presenceHz: number;
  presenceDb: number;
  airDb: number;
  lowpassHz: number;
}

function getPresetAcousticProfile(
  voicePreset: VoicePreset,
  voiceName: GeminiVoiceName,
  profile: VoiceProfile,
  modeKey: 'speech' | 'singing' | 'recording'
): PresetAcousticProfile {
  if (modeKey === 'singing') {
    return {
      playbackRate: 1.0,
      detuneCents: 0,
      highpassHz: 75,
      lowshelfHz: 190,
      lowshelfDb: 1.0,
      presenceHz: 2800,
      presenceDb: 1.2,
      airDb: 1.0,
      lowpassHz: 12000,
    };
  }

  // All presets use crystal-clear server-side youthful rational vocal shaping at clean 1.0x playback
  void voicePreset;
  void voiceName;
  void profile;
  return {
    playbackRate: 1.0,
    detuneCents: 0,
    highpassHz: 45,
    lowshelfHz: 180,
    lowshelfDb: 0,
    presenceHz: 2600,
    presenceDb: 0,
    airDb: 0,
    lowpassHz: 13500,
  };
}

export async function playLoadJapaneseVoice(params: {
  text: string;
  japaneseText?: string;
  voiceMode?: 'speech' | 'singing' | 'recording';
  voiceProfile?: VoiceProfile;
  characterName?: string;
  emotion?: LoadEmotion | string;
  engine?: EngineConfig;
  dedupeKey?: string;
  forceRefresh?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: (japaneseText: string, durationSec?: number) => void;
  onProgress?: (ratio: number) => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): Promise<{ played: boolean; japaneseText: string; error?: string; deduped?: boolean }> {
  const cleanText = String(params.text || params.japaneseText || '').trim();
  if (!cleanText) {
    params.onLoadingChange?.(false);
    return { played: false, japaneseText: '', error: '缺少语音台词内容' };
  }

  unlockVoicePlayback();

  const modeKey = params.voiceMode || 'speech';
  const profile: VoiceProfile = params.voiceProfile || 'call';
  const configuredProvider: VoiceProvider = 'keyless';
  const configuredPreset: VoicePreset = 'lazy_teasing';
  const configuredVoice: GeminiVoiceName = 'Fenrir';
  const configuredBreath: VoiceBreathLevel = params.engine?.voiceBreathLevel || 'whisper';

  const voicePreset: VoicePreset = configuredPreset;
  const voiceName: GeminiVoiceName = configuredVoice;
  const voiceBreathLevel: VoiceBreathLevel = profile === 'desk_pet' ? 'soft' : configuredBreath;

  const cacheKey = `${configuredProvider}::${profile}::${voicePreset}::${voiceName}::${voiceBreathLevel}::${modeKey}::${
    params.emotion || 'gentle_peek'
  }::${params.japaneseText || cleanText}`;
  const logicalKey = params.dedupeKey || cacheKey;

  if (!params.forceRefresh && activeLoadingKey === logicalKey) {
    return {
      played: false,
      japaneseText: String(params.japaneseText || cleanText).trim(),
      deduped: true,
    };
  }

  stopLoadVoice();

  const token = activePlayToken;
  activeLoadingKey = logicalKey;
  let resolvedJa = String(params.japaneseText || '').trim();
  let loadingClosed = false;

  const setLoading = (loading: boolean) => {
    if (!loading) {
      if (loadingClosed) return;
      loadingClosed = true;
      if (activeLoadingKey === logicalKey) {
        activeLoadingKey = null;
      }
    }
    params.onLoadingChange?.(loading);
  };

  setLoading(true);

  let settled = false;
  const settleCleanup = () => {
    if (settled) return;
    settled = true;
    setLoading(false);
    if (activePlayingKey === logicalKey) {
      activePlayingKey = null;
    }
    params.onEnd?.();
  };
  activeCleanupHook = settleCleanup;

  try {
    let cached = params.forceRefresh ? undefined : ttsMemoryCache.get(cacheKey);
    if (!cached) {
      let pendingReq = params.forceRefresh ? undefined : inFlightTtsRequests.get(cacheKey);
      if (!pendingReq) {
        const controller = new AbortController();
        activeAbortController = controller;
        const fetchTimeout = window.setTimeout(() => controller.abort(), 24000);

        pendingReq = (async (): Promise<CachedTtsAudio> => {
          try {
            let lastErr: Error | null = null;
            for (let attempt = 0; attempt < 2; attempt++) {
              if (attempt > 0) {
                await new Promise((r) => setTimeout(r, 350));
              }
              try {
                const res = await fetch('/api/tts', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  signal: controller.signal,
                  body: JSON.stringify({
                    text: cleanText,
                    japaneseText: params.japaneseText || undefined,
                    voiceMode: modeKey,
                    voiceProvider: configuredProvider,
                    voiceProfile: profile,
                    voicePreset,
                    voiceName,
                    voiceBreathLevel,
                    emotion: params.emotion || 'gentle_peek',
                    characterName: params.characterName || 'Load',
                    customConfig: params.engine ? toCustomApiPayload(params.engine) : undefined,
                  }),
                });
                const data = await res.json().catch(() => ({}));
                const jaFromServer = data?.japaneseText ? String(data.japaneseText).trim() : '';
                if (jaFromServer) {
                  resolvedJa = jaFromServer;
                }
                if (!res.ok) {
                  const errMsg =
                    typeof data?.error === 'string' && data.error.trim()
                      ? data.error.trim()
                      : `语音请求失败 (${res.status})`;
                  const nonRetryable =
                    res.status === 400 ||
                    res.status === 401 ||
                    res.status === 403 ||
                    res.status === 503 ||
                    data?.code === 'TTS_NOT_CONFIGURED';
                  const err = new Error(errMsg);
                  if (nonRetryable) {
                    throw Object.assign(err, { noRetry: true });
                  }
                  throw err;
                }
                if (!data?.audioBase64 || data?.audioUnavailable) {
                  throw new Error(
                    typeof data?.error === 'string' && data.error.trim()
                      ? data.error.trim()
                      : '语音未返回有效音频数据'
                  );
                }
                const normalized = normalizeDecodedAudio(String(data.audioBase64), data?.mimeType);
                const payload: CachedTtsAudio = {
                  audioBytes: normalized.audioBytes,
                  mimeType: normalized.mimeType,
                  japaneseText: jaFromServer || resolvedJa || cleanText,
                };
                if (ttsMemoryCache.size > 48) {
                  const firstKey = ttsMemoryCache.keys().next().value;
                  if (firstKey) ttsMemoryCache.delete(firstKey);
                }
                ttsMemoryCache.set(cacheKey, payload);
                return payload;
              } catch (attemptErr) {
                if (
                  attemptErr instanceof Error &&
                  (attemptErr.name === 'AbortError' ||
                    (attemptErr as { noRetry?: boolean }).noRetry)
                ) {
                  throw attemptErr;
                }
                lastErr =
                  attemptErr instanceof Error ? attemptErr : new Error('语音请求失败，请点击重试');
              }
            }
            throw lastErr || new Error('语音请求失败，请点击重试');
          } catch (fetchErr) {
            if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
              throw new Error('语音生成超时，请点击重试');
            }
            throw fetchErr;
          } finally {
            window.clearTimeout(fetchTimeout);
            if (activeAbortController === controller) {
              activeAbortController = null;
            }
            if (inFlightTtsRequests.get(cacheKey) === pendingReq) {
              inFlightTtsRequests.delete(cacheKey);
            }
          }
        })();

        inFlightTtsRequests.set(cacheKey, pendingReq);
      }

      cached = await pendingReq;
    }

    if (token !== activePlayToken) {
      return { played: false, japaneseText: cached.japaneseText || resolvedJa || cleanText };
    }

    resolvedJa = cached.japaneseText || resolvedJa || cleanText;
    const acoustic = getPresetAcousticProfile(voicePreset, voiceName, profile, modeKey);
    const { playbackRate, detuneCents } = acoustic;

    const playViaAudioContext = async (): Promise<boolean> => {
      const ctx = getOrCreateAudioContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') return false;
      if (token !== activePlayToken) return false;

      const copyBuf = cached.audioBytes.slice(0).buffer;
      const audioBuffer = await ctx.decodeAudioData(copyBuf);
      if (token !== activePlayToken) return false;

      stopActiveBufferSource();
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = playbackRate;
      if ('detune' in source && detuneCents !== 0) {
        try {
          source.detune.value = detuneCents;
        } catch {
          // ignore if detune not supported
        }
      }

      // Per-preset close-mic vocal shaping chain for unmistakable male voice differentiation
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = acoustic.highpassHz;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = acoustic.lowshelfHz;
      warmth.gain.value = acoustic.lowshelfDb;

      const formantPresence = ctx.createBiquadFilter();
      formantPresence.type = 'peaking';
      formantPresence.frequency.value = acoustic.presenceHz;
      formantPresence.Q.value = 1.25;
      formantPresence.gain.value = acoustic.presenceDb;

      const airPresence = ctx.createBiquadFilter();
      airPresence.type = 'highshelf';
      airPresence.frequency.value = 5000;
      airPresence.gain.value = acoustic.airDb;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = acoustic.lowpassHz;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 2.8;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.16;

      source.connect(highpass);
      highpass.connect(warmth);
      warmth.connect(formantPresence);
      formantPresence.connect(airPresence);
      airPresence.connect(lowpass);
      lowpass.connect(compressor);
      compressor.connect(ctx.destination);

      activeBufferSource = source;

      const effectiveRate = playbackRate * Math.pow(2, detuneCents / 1200);
      const realDurSec = Math.max(0.25, audioBuffer.duration / Math.max(0.5, effectiveRate));
      const startAt = performance.now();

      setLoading(false);
      activePlayingKey = logicalKey;
      params.onStart?.(resolvedJa, realDurSec);
      params.onProgress?.(0.06);

      const pumpCtx = () => {
        if (token !== activePlayToken || activeBufferSource !== source) return;
        const elapsed = (performance.now() - startAt) / 1000;
        const ratio = Math.min(0.99, Math.max(0.06, elapsed / realDurSec));
        params.onProgress?.(ratio);
        if (elapsed < realDurSec) {
          activeRafId = requestAnimationFrame(pumpCtx);
        }
      };
      cancelProgressRaf();
      activeRafId = requestAnimationFrame(pumpCtx);

      source.onended = () => {
        cancelProgressRaf();
        try {
          source.disconnect();
          highpass.disconnect();
          warmth.disconnect();
          formantPresence.disconnect();
          airPresence.disconnect();
          lowpass.disconnect();
          compressor.disconnect();
        } catch {
          // ignore
        }
        if (activeBufferSource === source) activeBufferSource = null;
        revokeActiveObjectUrl();
        if (token === activePlayToken) {
          activeCleanupHook = null;
          settled = true;
          setLoading(false);
          if (activePlayingKey === logicalKey) activePlayingKey = null;
          params.onProgress?.(1);
          params.onEnd?.();
        }
      };

      source.start(0);
      return true;
    };

    const blob = new Blob([cached.audioBytes.buffer as ArrayBuffer], { type: cached.mimeType });
    const objectUrl = URL.createObjectURL(blob);
    revokeActiveObjectUrl();
    activeObjectUrl = objectUrl;

    const el = ensureSharedAudioElement();

    const playViaHtmlAudio = async (): Promise<boolean> => {
      if (!el) return false;
      return await new Promise<boolean>((resolve, reject) => {
        if (token !== activePlayToken) {
          resolve(false);
          return;
        }

        let startNotified = false;
        let endedOrFailed = false;
        let settledPromise = false;
        let playbackStartedAt = 0;

        const clearPlaybackWatchdog = () => {
          window.clearTimeout(loadStallTimer);
        };

        const resolveOnce = (val: boolean) => {
          if (settledPromise) return;
          settledPromise = true;
          resolve(val);
        };

        const rejectOnce = (err: Error) => {
          if (settledPromise) return;
          settledPromise = true;
          reject(err);
        };

        const pumpAudioProgress = () => {
          if (endedOrFailed || token !== activePlayToken || el.paused || el.ended) {
            return;
          }
          const dur =
            Number.isFinite(el.duration) && el.duration > 0.2
              ? el.duration / (el.playbackRate || 1)
              : Math.max(1.5, resolvedJa.length * 0.16);
          const cur =
            Number.isFinite(el.currentTime) && el.currentTime > 0
              ? el.currentTime / (el.playbackRate || 1)
              : (performance.now() - playbackStartedAt) / 1000;
          const ratio = Math.min(0.99, Math.max(0.06, cur / Math.max(0.4, dur)));
          params.onProgress?.(ratio);
          activeRafId = requestAnimationFrame(pumpAudioProgress);
        };

        const fireStart = () => {
          if (startNotified || endedOrFailed) return;
          startNotified = true;
          clearPlaybackWatchdog();
          audioUnlockedForSafari = true;
          playbackStartedAt = performance.now();
          setLoading(false);
          if (token === activePlayToken) {
            activePlayingKey = logicalKey;
            const dur =
              Number.isFinite(el.duration) && el.duration > 0.2
                ? el.duration / (el.playbackRate || 1)
                : undefined;
            params.onStart?.(resolvedJa, dur);
            params.onProgress?.(0.06);
            cancelProgressRaf();
            activeRafId = requestAnimationFrame(pumpAudioProgress);
            resolveOnce(true);
          } else {
            resolveOnce(false);
          }
        };

        const finishPlayback = () => {
          if (endedOrFailed) return;
          endedOrFailed = true;
          clearPlaybackWatchdog();
          cancelProgressRaf();
          releaseAudioPlaybackElements();
          if (token === activePlayToken) {
            activeCleanupHook = null;
            settled = true;
            setLoading(false);
            if (activePlayingKey === logicalKey) activePlayingKey = null;
            params.onProgress?.(1);
            params.onEnd?.();
          }
          resolveOnce(true);
        };

        const failPlayback = (reason: Error) => {
          if (endedOrFailed) return;
          endedOrFailed = true;
          clearPlaybackWatchdog();
          cancelProgressRaf();
          releaseAudioPlaybackElements();
          if (startNotified) {
            if (token === activePlayToken) {
              activeCleanupHook = null;
              settled = true;
              setLoading(false);
              if (activePlayingKey === logicalKey) activePlayingKey = null;
              params.onError?.(reason.message);
            }
          } else {
            rejectOnce(reason);
          }
        };

        const loadStallTimer = window.setTimeout(() => {
          if (!startNotified && !endedOrFailed) {
            failPlayback(new Error('音频缓冲超时，请重试'));
          }
        }, 4500);

        el.onplaying = () => {
          fireStart();
        };
        el.onended = () => {
          finishPlayback();
        };
        el.onerror = () => {
          failPlayback(new Error('音频格式解码失败'));
        };

        try {
          el.pause();
          el.src = objectUrl;
          el.playbackRate = playbackRate;
          el.load();
          const playPromise = el.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise
              .then(() => {
                if (!endedOrFailed && !el.paused) {
                  fireStart();
                }
              })
              .catch((playErr: unknown) => {
                const errName =
                  playErr && typeof playErr === 'object' && 'name' in playErr
                    ? String((playErr as { name?: string }).name)
                    : '';
                failPlayback(
                  new Error(
                    errName === 'NotAllowedError'
                      ? 'SAFARI_AUTOPLAY_BLOCKED'
                      : playErr instanceof Error
                      ? playErr.message
                      : '音频播放失败'
                  )
                );
              });
          } else if (!el.paused) {
            fireStart();
          }
        } catch (syncErr) {
          failPlayback(syncErr instanceof Error ? syncErr : new Error('音频播放异常'));
        }
      });
    };

    // Prefer unlocked AudioContext first (instant decode, zero async-NotAllowedError, full EQ & pitch shaping)
    try {
      const playedViaCtx = await playViaAudioContext();
      if (playedViaCtx) {
        return { played: true, japaneseText: resolvedJa };
      }
    } catch {
      // fall through to HTMLAudioElement fallback
    }

    try {
      const played = await playViaHtmlAudio();
      return { played, japaneseText: resolvedJa };
    } catch (htmlErr) {
      if (token !== activePlayToken) {
        return { played: false, japaneseText: resolvedJa };
      }
      // Retry AudioContext once after HTMLAudio failure
      try {
        const playedViaCtx = await playViaAudioContext();
        if (playedViaCtx) {
          return { played: true, japaneseText: resolvedJa };
        }
      } catch {
        // fall through
      }
      const msg = htmlErr instanceof Error ? htmlErr.message : '';
      if (msg === 'SAFARI_AUTOPLAY_BLOCKED' || msg.includes('NotAllowed')) {
        throw new Error('请点击气泡或屏幕以开启语音播报');
      }
      throw htmlErr instanceof Error ? htmlErr : new Error('音频解码或播放失败，请点击重试');
    }
  } catch (err) {
    if (token !== activePlayToken) {
      return { played: false, japaneseText: resolvedJa || cleanText };
    }
    const errMsg = err instanceof Error ? err.message : '语音生成失败，请点击重试';
    releaseAudioPlaybackElements();
    activeCleanupHook = null;
    settled = true;
    setLoading(false);
    if (activePlayingKey === logicalKey) activePlayingKey = null;
    params.onError?.(errMsg);
    return { played: false, japaneseText: resolvedJa || cleanText, error: errMsg };
  } finally {
    if (token === activePlayToken && activeLoadingKey === logicalKey && !loadingClosed) {
      setLoading(false);
    }
    if (activeCleanupHook === settleCleanup && settled) {
      activeCleanupHook = null;
    }
  }
}
