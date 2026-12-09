let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Playful WeChat-style ascending two-tone notification pop chime when sending messages.
 */
export function playWechatSendChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // First crisp bubbly pop (G5 ~ 783.99Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(760, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.085, now + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.12);

    // Second playful lifted bell note (D6 ~ 1174.66Hz -> 1318.5Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1174.66, now + 0.068);
    osc2.frequency.exponentialRampToValueAtTime(1318.5, now + 0.125);
    gain2.gain.setValueAtTime(0.001, now + 0.068);
    gain2.gain.exponentialRampToValueAtTime(0.075, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.068);
    osc2.stop(now + 0.25);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playBoardTapSound(isPlayer = true): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isPlayer ? 420 : 510, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // ignore
  }
}

export function playCardFlipSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // ignore
  }
}

export function playGameWinChime(won: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = won ? [587.33, 739.99, 880] : [440, 392];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.085;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.065, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp synthesized finger snap ("啪") when Load snaps his fingers to forcibly switch games.
 */
export function playFingerSnapSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Short crisp friction burst (filtered white noise)
    const len = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 3.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2150, now);
    bandpass.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(bandpass);
    bandpass.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Resonant palm-pocket pop (rapid pitch sweep 1850Hz -> 580Hz)
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1850, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.032);
    oGain.gain.setValueAtTime(0.28, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // ignore
  }
}

export function playRevolverSpinSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980 + i * 55, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.022);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.032);
    }
  } catch {
    // ignore
  }
}

export function playTriggerClickSound(isLiveShot: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (!isLiveShot) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.exponentialRampToValueAtTime(310, now + 0.026);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
      return;
    }

    // Dramatic live shot (punchy low-pass burst + sub thump)
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.25);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(sGain);
    sGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.19);
  } catch {
    // ignore
  }
}

/**
 * Crisp Alipay / WeChat Pay success chime (bright ascending chime + sparkling finish).
 */
export function playPaymentSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 1046.5, start: 0, dur: 0.14, peak: 0.12 }, // C6
      { freq: 1318.51, start: 0.09, dur: 0.16, peak: 0.13 }, // E6
      { freq: 1567.98, start: 0.18, dur: 0.36, peak: 0.15 }, // G6
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  } catch {
    // ignore
  }
}

/**
 * Clean iOS-style two-tone push notification chime.
 */
export function playNotificationChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const pairs = [
      { freq: 880, delay: 0, dur: 0.16, peak: 0.09 },
      { freq: 1174.66, delay: 0.085, dur: 0.28, peak: 0.1 },
    ];
    pairs.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now + p.delay);
      gain.gain.setValueAtTime(0.001, now + p.delay);
      gain.gain.exponentialRampToValueAtTime(p.peak, now + p.delay + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.delay + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.delay);
      osc.stop(now + p.delay + p.dur + 0.02);
    });
  } catch {
    // ignore
  }
}

/**
 * Authoritative double-click system lock alert sound when Load locks an App as handset admin.
 */
export function playAdminLockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.11].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 340, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 310 : 190, now + offset + 0.07);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  } catch {
    // ignore
  }
}

/**
 * Soft incoming phone ringtone marimba phrase when Load calls the user.
 */
export function playIncomingRingtoneBurst(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const phrase = [659.25, 783.99, 987.77, 1318.51];
    phrase.forEach((freq, i) => {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp metallic "叮叮" double bell chime when bank recharge finishes.
 */
export function playDingDingChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = idx === 0 ? 1760 : 2093; // A6 -> C7 crisp bell ding-ding
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      overtone.frequency.setValueAtTime(baseFreq * 2, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.36);
      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      overtone.start(now + offset);
      osc.stop(now + offset + 0.38);
      overtone.stop(now + offset + 0.38);
    });
  } catch {
    // ignore
  }
}

let lastTickMs = 0;

/**
 * Crisp retro/pixel typewriter "哒" tick sound per character (matches crisp keyclick rhythm without background music).
 */
export function playTypewriterTick(charIndex = 0): void {
  const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowPerf - lastTickMs < 24) return;
  lastTickMs = nowPerf;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Slight organic pitch variation so consecutive "哒哒哒" feels alive like physical mechanical typing
    const detune = ((charIndex % 5) - 2) * 32;

    // 1. Crisp wooden/keystroke transient click
    const len = Math.floor(ctx.sampleRate * 0.014);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2450 + detune, now);
    bp.Q.setValueAtTime(2.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.018, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Short woody "哒" key body tap
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860 + detune, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.016);
    oGain.gain.setValueAtTime(0.012, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  } catch {
    // ignore
  }
}

/**
 * Two distinct screen-edge knock-knock sounds ("扣、扣") when summoning the pixel desk pet.
 */
export function playKnockKnockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    [0, 0.21].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const bodyOsc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      bodyOsc.type = 'triangle';
      const startFreq = idx === 0 ? 215 : 235;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(76, t + 0.055);
      bodyOsc.frequency.setValueAtTime(startFreq * 2.4, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(160, t + 0.028);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.24, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

      osc.connect(gain);
      bodyOsc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      bodyOsc.start(t);
      osc.stop(t + 0.095);
      bodyOsc.stop(t + 0.095);
    });
  } catch {
    // ignore
  }
}

