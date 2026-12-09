import crypto from 'crypto';
import { spawn } from 'child_process';
import WebSocket from 'ws';

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const CHROMIUM_FULL_VERSION = '143.0.3650.75';
const CHROMIUM_MAJOR_VERSION = '143';
const SEC_MS_GEC_VERSION = `2-${CHROMIUM_FULL_VERSION}`;
const WIN_EPOCH_SEC = 11644473600;
const U32_MASK = 0xffffffff;

const SHA256_INITIAL: readonly number[] = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

const SHA256_STATE: readonly number[] = [
  0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a,
  0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2,
];

const SHA256_SCHEDULE: readonly number[] = [
  0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba,
  0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6,
  0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33,
  0xd258b060, 0x72766564,
];

const SHA256_ROUND_CONSTANTS: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const SHA256_ADJUSTMENT = 0xc9dc06a7;
const SHA256_BLOCK_CONSTANTS: readonly number[] = [
  ...SHA256_ROUND_CONSTANTS.slice(0, 14),
  SHA256_ADJUSTMENT,
  ...SHA256_ROUND_CONSTANTS.slice(15),
];

const SHA256_SIGMA0_ADJUSTMENT = 0x059c0b80;
const SHA256_SIGMA1_ADJUSTMENT = 0x000b92c0;

const CS64_COEFFICIENTS: ReadonlyArray<readonly [number, number]> = [
  [0xe82e91b1, 0xb32700d0],
  [0x44de24c6, 0x88dff51d],
  [0x3beb65bc, 0x29514038],
  [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5],
  [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6],
  [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da],
  [0xda79fa60, 0x207cc464],
  [0xbed20560, 0x3c3c74f3],
  [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1],
  [0xcb49e3c6, 0xc5626167],
];

const CS64_FACTOR = 0x82893933;
const CS64_ADJUSTMENT0 = 0xf2f90b1a;
const CS64_ADJUSTMENT1 = 0x0b1a0000;

let clockSkewSeconds = 0;

function u32(v: number): number {
  return v >>> 0;
}

function mul32(a: number, b: number): number {
  return Math.imul(a >>> 0, b >>> 0) >>> 0;
}

function rotr32(v: number, n: number): number {
  return ((v >>> n) | (v << (32 - n))) >>> 0;
}

function rol16(v: number): number {
  const x = v >>> 0;
  return ((x << 16) | (x >>> 16)) >>> 0;
}

function sigma0(v: number): number {
  return (rotr32(v, 7) ^ rotr32(v, 18) ^ (v >>> 3)) >>> 0;
}

function sigma1(v: number): number {
  return (rotr32(v, 17) ^ rotr32(v, 19) ^ (v >>> 10)) >>> 0;
}

function capSigma0(v: number): number {
  return (rotr32(v, 2) ^ rotr32(v, 13) ^ rotr32(v, 22)) >>> 0;
}

function capSigma1(v: number): number {
  return (rotr32(v, 6) ^ rotr32(v, 11) ^ rotr32(v, 25)) >>> 0;
}

function sha256Rounds(state: readonly number[], words: number[], firstRound = 0): number[] {
  let [a, b, c, d, e, f, g, h] = state.map((x) => x >>> 0);
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  for (let i = firstRound; i < 64; i++) {
    const ch = (g ^ (e & (f ^ g))) >>> 0;
    const t1 = u32(h + capSigma1(e) + ch + constants[i] + words[i]);
    const maj = ((a & b) | (c & (a | b))) >>> 0;
    const t2 = u32(capSigma0(a) + maj);
    h = g;
    g = f;
    f = e;
    e = u32(d + t1);
    d = c;
    c = b;
    b = a;
    a = u32(t1 + t2);
  }
  return [a, b, c, d, e, f, g, h];
}

function expandSha256Schedule(words: number[], firstWord = 16): void {
  for (let i = firstWord; i < 64; i++) {
    words[i] = u32(sigma1(words[i - 2]) + words[i - 7] + sigma0(words[i - 15]) + words[i - 16]);
  }
}

function sha256Init(first7: Buffer): number[] {
  const words = new Array<number>(64).fill(0);
  words[14] = ((first7[0] << 16) | (first7[1] << 8) | first7[2]) >>> 0;
  words[15] = first7.readUInt32BE(3);
  for (let i = 16; i < 30; i++) {
    let val = SHA256_SCHEDULE[i - 16];
    if (i - 2 >= 14) {
      val += i === 16 ? (sigma1(words[i - 2]) ^ SHA256_SIGMA1_ADJUSTMENT) >>> 0 : sigma1(words[i - 2]);
    }
    if (i - 7 >= 14) {
      val += words[i - 7];
    }
    if (i - 15 >= 14) {
      val += i === 29 ? (sigma0(words[i - 15]) ^ SHA256_SIGMA0_ADJUSTMENT) >>> 0 : sigma0(words[i - 15]);
    }
    words[i] = val >>> 0;
  }
  words[30] = u32(
    sigma1(words[28]) +
      words[23] +
      sigma0(words[15]) +
      words[14] +
      SHA256_ADJUSTMENT -
      SHA256_ROUND_CONSTANTS[14]
  );
  expandSha256Schedule(words, 31);
  const working = sha256Rounds(SHA256_STATE, words, 14);
  return SHA256_INITIAL.map((x, idx) => u32(x + working[idx]));
}

function customSha256Digest(data: Buffer): Buffer {
  const totalLen = 57 + data.length;
  const rest = data.subarray(7);
  const padZeroCount = ((55 - totalLen) % 64 + 64) % 64;
  const padded = Buffer.alloc(rest.length + 1 + padZeroCount + 8);
  rest.copy(padded, 0);
  padded[rest.length] = 0x80;
  padded.writeBigUInt64BE(BigInt(totalLen) * 8n, padded.length - 8);

  let state = sha256Init(data.subarray(0, 7));
  for (let offset = 0; offset < padded.length; offset += 64) {
    const words = new Array<number>(64).fill(0);
    for (let j = 0; j < 16; j++) {
      words[j] = padded.readUInt32BE(offset + j * 4);
    }
    expandSha256Schedule(words, 16);
    const working = sha256Rounds(state, words, 0);
    state = state.map((x, idx) => u32(x + working[idx]));
  }

  const out = Buffer.alloc(32);
  for (let i = 0; i < 8; i++) {
    out.writeUInt32BE(state[i] >>> 0, i * 4);
  }
  return out;
}

function wordsLe4Even(data: Buffer): number[] {
  const rem = data.length % 4;
  const padded = rem === 0 ? data : Buffer.concat([data, Buffer.alloc(4 - rem)]);
  const words: number[] = [];
  for (let i = 0; i < padded.length; i += 4) {
    words.push(padded.readUInt32LE(i));
  }
  if (words.length % 2 !== 0) {
    words.push(0);
  }
  return words;
}

function cs64DigestExact(data: Buffer, digest: Buffer): [number, number] {
  const keyA = (digest.readUInt32LE(0) | 1) >>> 0;
  const keyB = (digest.readUInt32LE(4) | 1) >>> 0;
  const factors = [mul32(keyA, CS64_FACTOR), mul32(keyB, CS64_FACTOR)] as const;

  const terms: number[] = [];
  const offsets: number[] = [];
  for (let idx = 0; idx < CS64_COEFFICIENTS.length; idx++) {
    const [coef, off] = CS64_COEFFICIENTS[idx];
    terms.push(mul32(coef, factors[idx % 2]));
    offsets.push(off >>> 0);
  }

  const msgWords = wordsLe4Even(Buffer.concat([Buffer.from([0]), data]));
  for (let idx = 0; idx < msgWords.length; idx++) {
    const w = msgWords[idx];
    let term = mul32(w, idx % 2 === 0 ? keyA : keyB);
    let off = mul32(rol16(w), idx % 2 === 0 ? 0xef0569fb : 0xc31713db);
    if (idx === 0) {
      term = u32(term + mul32(CS64_ADJUSTMENT0, factors[0]));
      off = u32(off + CS64_ADJUSTMENT1);
    }
    terms.push(term);
    offsets.push(off);
  }

  let swapAcc = 0;
  let swapLast = 0;
  let state = 0;
  let acc = 0;

  for (let idx = 0; idx < terms.length; idx += 2) {
    const x = terms[idx];
    const y = terms[idx + 1];

    let t = rol16(offsets[idx] + x);
    let q = mul32(t, 0x76f50f34);
    swapAcc = u32(swapAcc + u32(mul32(rol16(q), 0xc3efea97) + q));

    t = rol16(offsets[idx + 1] + y);
    q = mul32(t, 0x1881ce3c);
    swapLast = u32(mul32(rol16(q), 0x35bd1ec9) + q);
    swapAcc = u32(swapAcc + swapLast);

    state = u32(mul32(state, keyA) + x);
    state = mul32(rol16(state), 0xcf98b111);
    state = mul32(rol16(state), 0x87085b9f);
    state = mul32(rol16(state), 0x12ceb96d);
    state = mul32(rol16(state), 0x257e1d83);
    acc = u32(acc + state);

    t = u32(mul32(state, keyB) + y);
    t = mul32(rol16(t), 0xa27416f5);
    t = mul32(rol16(t), 0xd38396ff);
    state = mul32(rol16(mul32(rol16(t), 0x7c932b89)), 0xbfa49f69);
    acc = u32(acc + state);
  }

  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

export function generateSecMsGecV2(): string {
  const unixNow = Date.now() / 1000 + clockSkewSeconds;
  let ticks = Math.floor(unixNow) + WIN_EPOCH_SEC;
  ticks -= ticks % 300;
  const ticks100ns = BigInt(ticks) * 10000000n;
  const strToHash = Buffer.from(`${ticks100ns}${TRUSTED_CLIENT_TOKEN}`, 'ascii');
  const sha = customSha256Digest(strToHash);
  const [c0, c1] = cs64DigestExact(strToHash, sha);
  const cs64Buf = Buffer.alloc(8);
  cs64Buf.writeUInt32LE(c0, 0);
  cs64Buf.writeUInt32LE(c1, 4);
  return `${cs64Buf.toString('hex').toUpperCase()}-${sha.toString('hex').toUpperCase()}`;
}

async function syncEdgeClockSkew(): Promise<void> {
  try {
    const resp = await fetch(
      `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`
    );
    const serverDate = resp.headers.get('date');
    if (serverDate) {
      const serverMs = Date.parse(serverDate);
      if (Number.isFinite(serverMs)) {
        clockSkewSeconds = (serverMs - Date.now()) / 1000;
      }
    }
  } catch {
    // ignore clock sync failures
  }
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanControlChars(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/<breath>/gi, ' ')
    .trim();
}

export type KeylessPreset =
  | 'yandere_whisper'
  | 'soft_youth'
  | 'lazy_teasing'
  | 'cold_commanding'
  | 'husky_low'
  | 'fragile_clingy';

export function normalizeKeylessPreset(
  preset?: string
): 'yandere_whisper' | 'soft_youth' | 'lazy_teasing' | 'cold_commanding' {
  if (preset === 'soft_youth') return 'soft_youth';
  if (preset === 'lazy_teasing' || preset === 'fragile_clingy') return 'lazy_teasing';
  if (preset === 'cold_commanding' || preset === 'husky_low') return 'cold_commanding';
  return 'yandere_whisper';
}

export async function translateZhToJaKeyless(text: string): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  // Smooth consecutive ellipses into natural commas before machine translation so adjacent words translate cleanly
  const preNormalized = clean
    .replace(/[…]+/g, '，')
    .replace(/\.{3,}/g, '，')
    .replace(/，{2,}/g, '，')
    .trim();

  const normalizeMaleJa = (s: string) =>
    s
      .replace(/私たち/g, '僕たち')
      .replace(/私達/g, '僕たち')
      .replace(/私/g, '僕')
      .replace(/^[「『"']|[」』"']$/g, '')
      .trim();

  // 1. Primary keyless translator: MyMemory (zh-CN -> ja)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3200);
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      preNormalized.slice(0, 480)
    )}&langpair=zh-CN|ja`;
    const mmResp = await fetch(mmUrl, { signal: ctrl.signal }).catch(() => null);
    clearTimeout(timer);
    if (mmResp && mmResp.ok) {
      const json = (await mmResp.json().catch(() => null)) as {
        responseStatus?: number;
        responseData?: { translatedText?: string };
      } | null;
      const cand = String(json?.responseData?.translatedText || '').trim();
      if (cand && !cand.toUpperCase().includes('MYMEMORY WARNING') && /[\u3040-\u30ff]/.test(cand)) {
        return normalizeMaleJa(cand);
      }
    }
  } catch {
    // ignore MyMemory error
  }

  // 2. Secondary fallback: Google gtx (works on non-captcha IPs)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2200);
    const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=ja&dt=t&q=${encodeURIComponent(
      preNormalized
    )}`;
    const gtxResp = await fetch(gtxUrl, { signal: ctrl.signal }).catch(() => null);
    clearTimeout(timer);
    if (gtxResp && gtxResp.ok) {
      const json = (await gtxResp.json().catch(() => null)) as unknown;
      if (Array.isArray(json) && Array.isArray(json[0])) {
        const joined = (json[0] as unknown[])
          .map((item) => (Array.isArray(item) && typeof item[0] === 'string' ? item[0] : ''))
          .join('')
          .trim();
        if (joined && /[\u3040-\u30ff]/.test(joined)) {
          return normalizeMaleJa(joined);
        }
      }
    }
  } catch {
    // ignore GTX error
  }

  return '';
}

function clampNumber(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

interface SubTimbreSpec {
  pitchOffset: number;
  rateOffset: number;
  eq: string;
  zhVoice: string;
}

// All 4 sub-timbres derive from Charon's clear, studio-clean, glitch-free vocal foundation
// (zero destructive asetrate resampling; clean 250Hz de-mud + upper clarity + distinct pitch/cadence)
const SUB_TIMBRE_SPECS: Record<'Puck' | 'Orus' | 'Fenrir' | 'Charon', SubTimbreSpec> = {
  Puck: {
    pitchOffset: 10,
    rateOffset: 3,
    eq: 'highpass=f=118,equalizer=f=245:t=q:w=1.15:g=-3.2,equalizer=f=3400:t=q:w=1.2:g=3.2,treble=g=2.4:f=6500',
    zhVoice: 'zh-CN-YunxiNeural',
  },
  Orus: {
    pitchOffset: 5,
    rateOffset: 0,
    eq: 'highpass=f=112,equalizer=f=255:t=q:w=1.15:g=-3.0,equalizer=f=3050:t=q:w=1.2:g=3.2,treble=g=2.2:f=6400',
    zhVoice: 'zh-CN-YunxiNeural',
  },
  Fenrir: {
    pitchOffset: -3,
    rateOffset: -3,
    eq: 'highpass=f=104,equalizer=f=265:t=q:w=1.15:g=-2.7,equalizer=f=2550:t=q:w=1.2:g=2.9,treble=g=1.9:f=6200',
    zhVoice: 'zh-CN-YunxiNeural',
  },
  Charon: {
    pitchOffset: 0,
    rateOffset: 0,
    eq: 'highpass=f=108,equalizer=f=260:t=q:w=1.15:g=-3.0,equalizer=f=2900:t=q:w=1.2:g=3.2,treble=g=2.1:f=6400',
    zhVoice: 'zh-CN-YunyangNeural',
  },
};

function resolveSubTimbre(voiceName?: string): 'Puck' | 'Orus' | 'Fenrir' | 'Charon' {
  if (voiceName === 'Orus' || voiceName === 'Fenrir' || voiceName === 'Charon') {
    return voiceName;
  }
  return 'Puck';
}

function resolveAcousticPlan(params: {
  voicePreset: KeylessPreset;
  voiceName?: string;
  voiceProfile: 'call' | 'companion' | 'desk_pet' | 'wechat';
}): {
  tractScale: number;
  pitchNum: number;
  rateNum: number;
  volume: string;
  zhVoice: string;
  filterGraph: string;
} {
  const preset = normalizeKeylessPreset(params.voicePreset);
  const sub = resolveSubTimbre(params.voiceName);

  if (params.voiceProfile === 'desk_pet') {
    return {
      tractScale: 1.0,
      pitchNum: 32,
      rateNum: 4,
      volume: '+0%',
      zhVoice: 'zh-CN-YunxiNeural',
      filterGraph:
        'highpass=f=122,equalizer=f=240:t=q:w=1.15:g=-3.2,equalizer=f=3400:t=q:w=1.2:g=3.2,treble=g=2.3:f=6500,alimiter=limit=0.95',
    };
  }

  // Presets 1-3 are rebuilt directly from Preset 4 (Charon/cold_commanding) clear acoustic architecture:
  // pure native neural synthesis + linear-phase EQ, zero asetrate glitching, clear adolescent/youth range.
  const presetCenter: Record<
    'yandere_whisper' | 'soft_youth' | 'lazy_teasing' | 'cold_commanding',
    { pitch: number; baseRate: number; volume: string; extraEq: string }
  > = {
    yandere_whisper: {
      pitch: 24,
      baseRate: -5,
      volume: '+0%',
      extraEq: ',equalizer=f=3200:t=q:w=1.2:g=0.9',
    },
    soft_youth: {
      pitch: 32,
      baseRate: 3,
      volume: '+0%',
      extraEq: ',equalizer=f=3600:t=q:w=1.2:g=1.0',
    },
    lazy_teasing: {
      pitch: 15,
      baseRate: -7,
      volume: '+0%',
      extraEq: ',equalizer=f=2300:t=q:w=1.2:g=0.8',
    },
    cold_commanding: {
      pitch: 20,
      baseRate: -1,
      volume: '+1%',
      extraEq: ',equalizer=f=2900:t=q:w=1.2:g=0.8',
    },
  };

  const center = presetCenter[preset];
  const spec = SUB_TIMBRE_SPECS[sub];

  const pitchNum = clampNumber(center.pitch + spec.pitchOffset, 10, 42);
  const rateNum = clampNumber(center.baseRate + spec.rateOffset, -12, 10);
  const filterGraph = `${spec.eq}${center.extraEq},alimiter=limit=0.95`;

  return {
    tractScale: 1.0,
    pitchNum,
    rateNum,
    volume: center.volume,
    zhVoice: spec.zhVoice,
    filterGraph,
  };
}

async function applyCleanVocalFilter(inputMp3: Buffer, filterGraph: string): Promise<Buffer> {
  return await new Promise<Buffer>((resolve) => {
    let settled = false;
    const outChunks: Buffer[] = [];
    const child = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'mp3',
        '-i',
        'pipe:0',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-af',
        filterGraph,
        '-f',
        'mp3',
        '-b:a',
        '96k',
        'pipe:1',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
        resolve(inputMp3);
      }
    }, 5000);

    child.stdout.on('data', (chunk: Buffer) => {
      outChunks.push(chunk);
    });

    child.on('error', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(inputMp3);
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const out = Buffer.concat(outChunks);
      if (code === 0 && out.length > 64) {
        resolve(out);
      } else {
        resolve(inputMp3);
      }
    });

    try {
      child.stdin.write(inputMp3);
      child.stdin.end();
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(inputMp3);
      }
    }
  });
}

function buildKeylessSsml(params: {
  text: string;
  voicePreset: KeylessPreset;
  voiceName?: string;
  voiceBreathLevel: 'off' | 'soft' | 'medium' | 'whisper';
  voiceProfile: 'call' | 'companion' | 'desk_pet' | 'wechat';
  emotion?: string;
}): { ssml: string; usedVoice: string; filterGraph: string | null } {
  const cleaned = cleanControlChars(params.text);
  const isJapanese = /[\u3040-\u30ff]/.test(cleaned);

  const plan = resolveAcousticPlan({
    voicePreset: params.voicePreset,
    voiceName: params.voiceName,
    voiceProfile: params.voiceProfile,
  });

  // Strictly verified NATIVE MALE neural voices only — crystal clear, zero female voice.
  const edgeVoice = isJapanese ? 'ja-JP-KeitaNeural' : plan.zhVoice;
  let pitchNum = plan.pitchNum;
  let rateNum = plan.rateNum;

  if (params.voiceProfile !== 'desk_pet') {
    if (params.emotion === 'sad') {
      rateNum = clampNumber(rateNum - 2, -14, 14);
    } else if (params.emotion === 'sleepy') {
      rateNum = clampNumber(rateNum - 3, -14, 14);
    } else if (params.emotion === 'angry') {
      pitchNum = clampNumber(pitchNum - 2, -8, 26);
    }
  }

  const pitch = `${pitchNum >= 0 ? '+' : ''}${pitchNum}Hz`;
  const rate = `${rateNum >= 0 ? '+' : ''}${rateNum}%`;

  let bodyXml = escapeXml(cleaned);
  bodyXml = bodyXml
    .replace(/(?:…+|\.{3,})/g, isJapanese ? '、 ' : '， ')
    .replace(/([、，])/g, '$1 ');

  const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${
    isJapanese ? 'ja-JP' : 'zh-CN'
  }'><voice name='${edgeVoice}'><prosody pitch='${pitch}' rate='${rate}' volume='${plan.volume}'>${bodyXml}</prosody></voice></speak>`;
  return { ssml, usedVoice: edgeVoice, filterGraph: plan.filterGraph };
}

function edgeTimestamp(): string {
  return new Date().toUTCString().replace('GMT', 'GMT+0000 (Coordinated Universal Time)');
}

async function runEdgeTtsWsOnce(ssml: string, timeoutMs = 9500): Promise<Buffer> {
  const connId = crypto.randomUUID().replace(/-/g, '');
  const reqId = crypto.randomUUID().replace(/-/g, '');
  const muid = crypto.randomBytes(16).toString('hex').toUpperCase();
  const secMsGec = generateSecMsGecV2();
  const url =
    `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` +
    `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${secMsGec}` +
    `&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}` +
    `&ConnectionId=${connId}`;

  return await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        reject(new Error('KEYLESS_TTS_TIMEOUT'));
      }
    }, timeoutMs);

    const finishOk = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const audio = Buffer.concat(chunks);
      if (audio.length < 32) {
        reject(new Error('KEYLESS_TTS_EMPTY_AUDIO'));
        return;
      }
      resolve(audio);
    };

    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };

    const ws = new WebSocket(url, {
      headers: {
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
        'Sec-WebSocket-Version': '13',
        Cookie: `muid=${muid};`,
        'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR_VERSION}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR_VERSION}.0.0.0`,
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      handshakeTimeout: 6500,
    });

    ws.on('unexpected-response', (_req, res) => {
      finishErr(new Error(`EDGE_WS_HTTP_${res.statusCode || 500}`));
    });

    ws.on('error', (err) => {
      finishErr(err instanceof Error ? err : new Error(String(err)));
    });

    ws.on('open', () => {
      const ts = edgeTimestamp();
      const speechConfig =
        `X-Timestamp:${ts}\r\n` +
        `Content-Type:application/json; charset=utf-8\r\n` +
        `Path:speech.config\r\n\r\n` +
        `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-96kbitrate-mono-mp3"}}}}\r\n`;

      const ssmlMsg =
        `X-RequestId:${reqId}\r\n` +
        `Content-Type:application/ssml+xml\r\n` +
        `X-Timestamp:${ts}Z\r\n` +
        `Path:ssml\r\n\r\n` +
        ssml;

      ws.send(speechConfig);
      ws.send(ssmlMsg);
    });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        if (buf.length < 2) return;
        const headerLen = buf.readUInt16BE(0);
        if (2 + headerLen >= buf.length) return;
        const headerStr = buf.subarray(2, 2 + headerLen).toString('utf8');
        if (headerStr.includes('Path:audio')) {
          chunks.push(buf.subarray(2 + headerLen));
        }
      } else {
        const msg = typeof data === 'string' ? data : data.toString('utf8');
        if (msg.includes('Path:turn.end')) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          finishOk();
        }
      }
    });

    ws.on('close', () => {
      if (!settled) {
        if (chunks.length > 0) {
          finishOk();
        } else {
          finishErr(new Error('KEYLESS_TTS_CLOSED_EARLY'));
        }
      }
    });
  });
}

export async function synthesizeKeylessMaleVoice(params: {
  text: string;
  voicePreset: KeylessPreset;
  voiceName?: string;
  voiceBreathLevel: 'off' | 'soft' | 'medium' | 'whisper';
  voiceProfile: 'call' | 'companion' | 'desk_pet' | 'wechat';
  emotion?: string;
}): Promise<{ audioBase64: string; mimeType: string; byteLength: number; edgeVoice: string }> {
  const { ssml, usedVoice, filterGraph } = buildKeylessSsml(params);

  let audioBuf: Buffer | null = null;
  let lastErr: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      audioBuf = await runEdgeTtsWsOnce(ssml, 9500);
      break;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (lastErr.message.includes('EDGE_WS_HTTP_403')) {
        await syncEdgeClockSkew();
      }
    }
  }

  if (!audioBuf || audioBuf.length < 32) {
    throw lastErr || new Error('免API实时男声合成失败');
  }

  const finalAudio = filterGraph ? await applyCleanVocalFilter(audioBuf, filterGraph) : audioBuf;

  return {
    audioBase64: finalAudio.toString('base64'),
    mimeType: 'audio/mpeg',
    byteLength: finalAudio.length,
    edgeVoice: usedVoice,
  };
}
