import { getAudioSettings, subscribeAudioSettings } from '../../lib/sound';

export type DojoMusicMode = 'off' | 'dojo' | 'training' | 'battle' | 'sensei';

// Classic Japanese Yo pentatonic scale (D4, E4, G4, A4, B4, D5, E5, G5, A5)
const YO_SCALE = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];
// Hirajoshi / dramatic minor pentatonic for Sensei Challenge
const SENSEI_SCALE = [220.0, 246.94, 261.63, 329.63, 349.23, 440.0, 493.88, 523.25, 659.25];

let ctx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let currentMode: DojoMusicMode = 'off';
let loopTimer: number | null = null;
let stepIdx = 0;
let unsubAudio: (() => void) | null = null;

function ensureAudio(): { ctx: AudioContext; musicBus: GainNode; sfxBus: GainNode } | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      musicBus = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus.connect(ctx.destination);
      sfxBus.connect(ctx.destination);
      syncBusGains();
      if (!unsubAudio) {
        unsubAudio = subscribeAudioSettings(() => {
          syncBusGains();
        });
      }
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!musicBus || !sfxBus) return null;
    return { ctx, musicBus, sfxBus };
  } catch {
    return null;
  }
}

function syncBusGains(): void {
  if (!ctx || !musicBus || !sfxBus) return;
  const s = getAudioSettings();
  const t = ctx.currentTime;
  const m = s.muted ? 0.0001 : Math.max(0.0001, s.master * s.music * 0.48);
  const fx = s.muted ? 0.0001 : Math.max(0.0001, s.master * s.sfx * 0.8);
  musicBus.gain.setTargetAtTime(m, t, 0.06);
  sfxBus.gain.setTargetAtTime(fx, t, 0.03);
}

function playKoto(freq: number, dur: number, vol: number, bus: AudioNode, audio: AudioContext, delay = 0): void {
  const t0 = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const over = audio.createOscillator();
  osc.type = 'triangle';
  over.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  over.frequency.setValueAtTime(freq * 2, t0);

  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 5.2, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), t0 + dur);

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const overGain = audio.createGain();
  overGain.gain.value = 0.25;

  osc.connect(filter);
  over.connect(overGain);
  overGain.connect(filter);
  filter.connect(gain);
  gain.connect(bus);

  osc.start(t0);
  over.start(t0);
  osc.stop(t0 + dur + 0.04);
  over.stop(t0 + dur + 0.04);
}

function playTaiko(freq: number, vol: number, dur: number, bus: AudioNode, audio: AudioContext, delay = 0): void {
  const t0 = audio.currentTime + delay;
  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.5, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t0 + dur);

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function playFlute(freq: number, dur: number, vol: number, bus: AudioNode, audio: AudioContext, delay = 0): void {
  const t0 = audio.currentTime + delay;
  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  const vib = audio.createOscillator();
  const vibGain = audio.createGain();
  vib.frequency.value = 5.1;
  vibGain.gain.value = freq * 0.008;
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.18, dur * 0.25));
  gain.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(t0);
  vib.start(t0);
  osc.stop(t0 + dur + 0.04);
  vib.stop(t0 + dur + 0.04);
}

function playNoise(
  dur: number,
  vol: number,
  startFreq: number,
  endFreq: number,
  type: BiquadFilterType,
  bus: AudioNode,
  audio: AudioContext,
  delay = 0,
): void {
  const len = Math.floor(audio.sampleRate * Math.max(0.08, dur + 0.05));
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

  const t0 = audio.currentTime + delay;
  const src = audio.createBufferSource();
  src.buffer = buf;

  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(startFreq, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + dur);
  filter.Q.value = type === 'bandpass' ? 1.6 : 0.8;

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(bus);
  src.start(t0);
  src.stop(t0 + dur + 0.03);
}

function tickMusic(): void {
  if (currentMode === 'off') return;
  const s = getAudioSettings();
  if (s.muted || s.master <= 0.01 || s.music <= 0.01) return;
  const g = ensureAudio();
  if (!g || g.ctx.state !== 'running') return;
  const { ctx: audio, musicBus: bus } = g;

  const step = stepIdx++;
  if (currentMode === 'dojo') {
    // Serene calm koto & gentle shakuhachi flute
    const pattern = [0, 3, 2, 4, 5, 3, 1, 2];
    const n = YO_SCALE[pattern[step % pattern.length]];
    playKoto(n, 1.35, 0.16, bus, audio);
    if (step % 4 === 0) {
      playFlute(YO_SCALE[(step / 4) % 2 === 0 ? 5 : 4], 2.2, 0.075, bus, audio, 0.15);
    }
    if (step % 8 === 0) {
      playTaiko(78, 0.12, 0.5, bus, audio);
    }
  } else if (currentMode === 'training') {
    const pattern = [0, 2, 3, 5, 4, 3, 2, 1];
    const n = YO_SCALE[pattern[step % pattern.length]];
    playKoto(n, 0.55, 0.14, bus, audio);
    if (step % 2 === 0) {
      playTaiko(92, step % 4 === 0 ? 0.18 : 0.09, 0.24, bus, audio);
    }
    if (step % 4 === 2) {
      playNoise(0.06, 0.05, 2200, 1400, 'bandpass', bus, audio);
    }
  } else if (currentMode === 'battle') {
    const pattern = [0, 3, 5, 3, 4, 6, 5, 2, 1, 3, 5, 7, 6, 5, 4, 3];
    const n = YO_SCALE[pattern[step % pattern.length]];
    playKoto(n, 0.36, 0.17, bus, audio);
    if (step % 4 === 0) playTaiko(82, 0.28, 0.32, bus, audio);
    else if (step % 4 === 2) playTaiko(108, 0.19, 0.22, bus, audio);
    if (step % 2 === 1) playNoise(0.055, 0.06, 3000, 1800, 'bandpass', bus, audio);
    if (step % 8 === 0) playKoto(YO_SCALE[0] * 0.5, 0.9, 0.18, bus, audio);
    if (step % 16 === 8) playFlute(YO_SCALE[7], 1.1, 0.08, bus, audio);
  } else if (currentMode === 'sensei') {
    const pattern = [0, 2, 3, 5, 6, 5, 3, 1, 0, 3, 4, 7, 6, 4, 3, 2];
    const n = SENSEI_SCALE[pattern[step % pattern.length]];
    playKoto(n, 0.38, 0.2, bus, audio);
    if (step % 2 === 0) {
      playTaiko(step % 8 === 0 ? 64 : 88, step % 4 === 0 ? 0.34 : 0.2, 0.36, bus, audio);
    }
    if (step % 4 === 3) {
      playTaiko(124, 0.14, 0.16, bus, audio, 0.08);
    }
    if (step % 8 === 0) {
      playFlute(SENSEI_SCALE[5], 1.45, 0.1, bus, audio);
    }
    if (step % 16 === 0) {
      playKoto(SENSEI_SCALE[0] * 0.5, 1.8, 0.24, bus, audio);
    }
  }
}

export function setDojoMusicMode(mode: DojoMusicMode): void {
  if (currentMode === mode) return;
  currentMode = mode;
  if (loopTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
  stepIdx = 0;
  if (mode === 'off' || typeof window === 'undefined') return;
  ensureAudio();
  const intervalMs =
    mode === 'dojo' ? 860 : mode === 'training' ? 420 : mode === 'battle' ? 275 : 250;
  tickMusic();
  loopTimer = window.setInterval(tickMusic, intervalMs);
}

export function stopDojoMusic(): void {
  setDojoMusicMode('off');
}

function withSfx(fn: (audio: AudioContext, bus: GainNode) => void): void {
  const s = getAudioSettings();
  if (s.muted || s.master <= 0.01 || s.sfx <= 0.01) return;
  const g = ensureAudio();
  if (!g) return;
  try {
    fn(g.ctx, g.sfxBus);
  } catch {
    // Optional audio
  }
}

export const dojoSfx = {
  cardSelect: () =>
    withSfx((a, b) => {
      playKoto(587.33, 0.18, 0.22, b, a);
      playNoise(0.08, 0.09, 1800, 3400, 'bandpass', b, a);
    }),
  cardSlide: () =>
    withSfx((a, b) => {
      playNoise(0.2, 0.12, 900, 2600, 'bandpass', b, a);
    }),
  cardFlip: () =>
    withSfx((a, b) => {
      playNoise(0.14, 0.15, 1400, 4600, 'bandpass', b, a);
      playKoto(440, 0.16, 0.18, b, a, 0.02);
    }),
  attackFire: () =>
    withSfx((a, b) => {
      playNoise(0.55, 0.24, 1600, 280, 'lowpass', b, a);
      playTaiko(90, 0.28, 0.35, b, a);
      playKoto(523.25, 0.24, 0.14, b, a, 0.05);
      playKoto(659.25, 0.28, 0.12, b, a, 0.12);
    }),
  attackWater: () =>
    withSfx((a, b) => {
      playNoise(0.6, 0.22, 520, 2400, 'bandpass', b, a);
      playFlute(392, 0.35, 0.12, b, a, 0.04);
      playFlute(587.33, 0.38, 0.1, b, a, 0.16);
    }),
  attackSnow: () =>
    withSfx((a, b) => {
      playNoise(0.45, 0.14, 4200, 1800, 'highpass', b, a);
      [880, 1174.66, 1318.51, 1760].forEach((f, i) => {
        playKoto(f, 0.42, 0.12, b, a, i * 0.06);
      });
    }),
  roundWin: () =>
    withSfx((a, b) => {
      playKoto(587.33, 0.35, 0.22, b, a);
      playKoto(783.99, 0.42, 0.24, b, a, 0.09);
      playKoto(880, 0.52, 0.26, b, a, 0.18);
    }),
  roundLose: () =>
    withSfx((a, b) => {
      playKoto(392, 0.28, 0.18, b, a);
      playKoto(329.63, 0.36, 0.2, b, a, 0.1);
      playTaiko(72, 0.22, 0.34, b, a, 0.14);
    }),
  roundDraw: () =>
    withSfx((a, b) => {
      playTaiko(110, 0.2, 0.22, b, a);
      playKoto(440, 0.28, 0.16, b, a, 0.04);
      playKoto(440, 0.32, 0.16, b, a, 0.16);
    }),
  matchWin: () =>
    withSfx((a, b) => {
      playTaiko(78, 0.32, 0.55, b, a);
      [440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => {
        playKoto(f, 0.8, 0.2, b, a, i * 0.085);
      });
      playFlute(880, 1.1, 0.12, b, a, 0.38);
    }),
  matchLose: () =>
    withSfx((a, b) => {
      playTaiko(68, 0.28, 0.5, b, a);
      playFlute(329.63, 0.45, 0.12, b, a, 0.08);
      playFlute(293.66, 0.55, 0.12, b, a, 0.36);
      playFlute(220, 0.9, 0.14, b, a, 0.68);
    }),
  beltUp: () =>
    withSfx((a, b) => {
      // Resonant bronze gong + ascending pentatonic celebration
      playTaiko(65, 0.38, 1.2, b, a);
      playKoto(130.81, 1.5, 0.22, b, a);
      [293.66, 392, 440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => {
        playKoto(f, 0.85, 0.2, b, a, 0.12 + i * 0.08);
      });
      playFlute(1174.66, 1.2, 0.1, b, a, 0.68);
    }),
  ninjaAward: () =>
    withSfx((a, b) => {
      playTaiko(58, 0.42, 1.4, b, a);
      playTaiko(87, 0.32, 0.7, b, a, 0.25);
      [220, 293.66, 392, 440, 587.33, 659.25, 880, 1174.66, 1318.51].forEach((f, i) => {
        playKoto(f, 1.0, 0.22, b, a, 0.1 + i * 0.09);
      });
      playFlute(880, 1.5, 0.14, b, a, 0.75);
      playFlute(1318.51, 1.5, 0.11, b, a, 0.95);
    }),
  timerTick: () =>
    withSfx((a, b) => {
      playNoise(0.04, 0.09, 2600, 1800, 'bandpass', b, a);
    }),
  screenTransition: () =>
    withSfx((a, b) => {
      playNoise(0.18, 0.08, 700, 2000, 'bandpass', b, a);
      playKoto(493.88, 0.22, 0.12, b, a, 0.02);
    }),
  senseiGreet: () =>
    withSfx((a, b) => {
      playTaiko(72, 0.22, 0.5, b, a);
      playKoto(293.66, 0.55, 0.18, b, a, 0.05);
      playKoto(440, 0.75, 0.2, b, a, 0.18);
    }),
};
