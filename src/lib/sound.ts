export interface AudioSettings {
  muted: boolean;
  master: number; // 0..1
  sfx: number;    // 0..1
  music: number;  // 0..1
}

const STORAGE_KEY = 'gz_audio_settings_v1';

const DEFAULT_SETTINGS: AudioSettings = {
  muted: false,
  master: 0.85,
  sfx: 0.9,
  music: 0.45,
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function loadSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: Boolean(parsed.muted),
      master: typeof parsed.master === 'number' ? clamp01(parsed.master) : DEFAULT_SETTINGS.master,
      sfx: typeof parsed.sfx === 'number' ? clamp01(parsed.sfx) : DEFAULT_SETTINGS.sfx,
      music: typeof parsed.music === 'number' ? clamp01(parsed.music) : DEFAULT_SETTINGS.music,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let settings: AudioSettings = loadSettings();
const listeners = new Set<(s: AudioSettings) => void>();

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let roomMusicGain: GainNode | null = null;
let reverbSend: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;

// Ambient pack-opening music state
let ambienceTimer: number | null = null;
let ambienceActive = false;
let ambienceStep = 0;

// Room background music registry (only Ancient Eggplant Temple track retained)
export const ROOM_MUSIC_URLS: Record<string, string> = {
  mystery_temple_interior: '/audio/music/mystery_temple_interior.wav',
};

export function resolveRoomMusicKey(roomId: string | null | undefined): string | null {
  if (!roomId) return null;
  return ROOM_MUSIC_URLS[roomId] ? roomId : null;
}

const ROOM_MUSIC_VOLUME_SCALE = 0.72;
const ROOM_MUSIC_CACHE_LIMIT = 8;
const roomMusicBufferCache = new Map<string, AudioBuffer>(); // LRU order: oldest first
const roomMusicLoading = new Map<string, Promise<AudioBuffer | null>>();

interface ActiveRoomTrack {
  key: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
  stopTimer: number | null;
}

let desiredRoomMusicKey: string | null = null;
let currentRoomTrack: ActiveRoomTrack | null = null;
const retiringRoomTracks = new Set<ActiveRoomTrack>();
let roomMusicGen = 0;

function roomMusicTargetGain(): number {
  if (!desiredRoomMusicKey || !ROOM_MUSIC_URLS[desiredRoomMusicKey]) return 0.0001;
  if (ambienceActive || settings.muted || settings.master <= 0.001 || settings.music <= 0.001) {
    return 0.0001;
  }
  return Math.max(0.0001, settings.music * ROOM_MUSIC_VOLUME_SCALE);
}

function syncGains(): void {
  if (!audioCtx || !masterGain || !sfxGain || !musicGain) return;
  const t = audioCtx.currentTime;
  const targetMaster = settings.muted ? 0.0001 : Math.max(0.0001, settings.master);
  masterGain.gain.setTargetAtTime(targetMaster, t, 0.025);
  sfxGain.gain.setTargetAtTime(Math.max(0.0001, settings.sfx), t, 0.02);
  musicGain.gain.setTargetAtTime(
    ambienceActive && !settings.muted ? Math.max(0.0001, settings.music * 0.42) : 0.0001,
    t,
    0.18,
  );
  if (roomMusicGain) {
    const isPlayingDesired = Boolean(currentRoomTrack && currentRoomTrack.key === desiredRoomMusicKey);
    roomMusicGain.gain.setTargetAtTime(
      isPlayingDesired ? roomMusicTargetGain() : 0.0001,
      t,
      isPlayingDesired ? 0.12 : 0.14,
    );
  }
}

function saveSettings(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota/privacy failures
    }
  }
  syncGains();
  syncRoomMusic();
  for (const fn of listeners) {
    try {
      fn({ ...settings });
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getAudioSettings(): AudioSettings {
  return { ...settings };
}

export function setAudioSettings(patch: Partial<AudioSettings>): void {
  settings = {
    muted: patch.muted !== undefined ? Boolean(patch.muted) : settings.muted,
    master: patch.master !== undefined ? clamp01(patch.master) : settings.master,
    sfx: patch.sfx !== undefined ? clamp01(patch.sfx) : settings.sfx,
    music: patch.music !== undefined ? clamp01(patch.music) : settings.music,
  };
  saveSettings();
}

export function subscribeAudioSettings(fn: (s: AudioSettings) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// Legacy helpers preserved for existing header mute button
export function setSoundEnabled(enabled: boolean): void {
  setAudioSettings({ muted: !enabled });
}

export function isSoundEnabled(): boolean {
  return !settings.muted;
}

function ensureGraph(): {
  ctx: AudioContext;
  sfxOut: GainNode;
  fxWet: GainNode;
  musicOut: GainNode;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioCtx = new AudioContextCtor();

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.18;

      masterGain = audioCtx.createGain();
      sfxGain = audioCtx.createGain();
      musicGain = audioCtx.createGain();
      roomMusicGain = audioCtx.createGain();
      roomMusicGain.gain.value = 0.0001;

      // Lightweight algorithmic stereo-ish delay/reverb tail for crystalline sparkles
      reverbSend = audioCtx.createGain();
      reverbSend.gain.value = 0.28;
      const delayA = audioCtx.createDelay(1.0);
      delayA.delayTime.value = 0.19;
      const delayB = audioCtx.createDelay(1.0);
      delayB.delayTime.value = 0.31;
      const fbA = audioCtx.createGain();
      fbA.gain.value = 0.32;
      const fbB = audioCtx.createGain();
      fbB.gain.value = 0.24;
      const wetFilter = audioCtx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 3400;

      reverbSend.connect(wetFilter);
      wetFilter.connect(delayA);
      wetFilter.connect(delayB);
      delayA.connect(fbA);
      fbA.connect(delayB);
      delayB.connect(fbB);
      fbB.connect(delayA);
      delayA.connect(sfxGain);
      delayB.connect(sfxGain);

      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      roomMusicGain.connect(masterGain);
      masterGain.connect(compressor);
      compressor.connect(audioCtx.destination);
      syncGains();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    if (!sfxGain || !reverbSend || !musicGain) return null;
    return { ctx: audioCtx, sfxOut: sfxGain, fxWet: reverbSend, musicOut: musicGain };
  } catch {
    return null;
  }
}

export function unlockAudio(): void {
  const g = ensureGraph();
  if (!g) return;
  if (g.ctx.state === 'suspended') {
    try {
      void g.ctx.resume().then(() => {
        syncRoomMusic();
      });
    } catch {
      // Ignore
    }
  } else {
    syncRoomMusic();
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 1.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Gently pink-ish shaped noise for warmer, non-harsh textures
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.25) * 1.4));
  }
  noiseBufferCache = buffer;
  return buffer;
}

function getActiveSfxGraph() {
  if (settings.muted || settings.master <= 0.001 || settings.sfx <= 0.001) return null;
  return ensureGraph();
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0,
  opts?: { endFreq?: number; attack?: number; wet?: number; filterFreq?: number; detune?: number },
): void {
  const g = getActiveSfxGraph();
  if (!g) return;
  try {
    const { ctx, sfxOut, fxWet } = g;
    const t0 = ctx.currentTime + delay;
    const attack = opts?.attack ?? 0.012;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (opts?.endFreq && opts.endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, t0 + duration);
    }
    if (opts?.detune) {
      osc.detune.setValueAtTime(opts.detune, t0);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.02, duration));

    let head: AudioNode = osc;
    if (opts?.filterFreq) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(opts.filterFreq, t0);
      osc.connect(lp);
      head = lp;
    }
    head.connect(gain);
    gain.connect(sfxOut);

    if (opts?.wet && opts.wet > 0) {
      const send = ctx.createGain();
      send.gain.value = opts.wet;
      gain.connect(send);
      send.connect(fxWet);
    }

    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  } catch {
    // Audio optional
  }
}

function noiseBurst(
  duration: number,
  volume: number,
  delay: number,
  opts: {
    type?: BiquadFilterType;
    startFreq: number;
    endFreq?: number;
    Q?: number;
    attack?: number;
    wet?: number;
    offset?: number;
  },
): void {
  const g = getActiveSfxGraph();
  if (!g) return;
  try {
    const { ctx, sfxOut, fxWet } = g;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type || 'bandpass';
    filter.frequency.setValueAtTime(opts.startFreq, t0);
    if (opts.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(opts.endFreq, t0 + duration);
    }
    filter.Q.value = opts.Q ?? 1.2;

    const gain = ctx.createGain();
    const attack = opts.attack ?? 0.01;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.015, duration));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxOut);
    if (opts.wet && opts.wet > 0) {
      const send = ctx.createGain();
      send.gain.value = opts.wet;
      gain.connect(send);
      send.connect(fxWet);
    }
    const startOffset = opts.offset ?? Math.random() * 0.4;
    src.start(t0, startOffset, Math.min(1.0, duration + 0.04));
    src.stop(t0 + duration + 0.05);
  } catch {
    // Audio optional
  }
}

// Gentle warm crystalline bell note
function bell(freq: number, duration: number, volume: number, delay = 0, wet = 0.45): void {
  tone(freq, duration, 'sine', volume, delay, { attack: 0.006, wet });
  tone(freq * 2.0, duration * 0.55, 'triangle', volume * 0.28, delay, { attack: 0.004, wet: wet * 0.6 });
  tone(freq * 3.01, duration * 0.3, 'sine', volume * 0.12, delay, { attack: 0.003 });
}

// Warm detuned pad note for swells and fanfare
function padChord(freqs: number[], duration: number, volume: number, delay = 0, filterFreq = 1800, wet = 0.4): void {
  const per = volume / Math.max(1, freqs.length * 0.72);
  freqs.forEach((f) => {
    tone(f, duration, 'triangle', per * 0.75, delay, { attack: Math.min(0.18, duration * 0.28), filterFreq, wet });
    tone(f, duration, 'sawtooth', per * 0.28, delay, {
      attack: Math.min(0.22, duration * 0.3),
      filterFreq: filterFreq * 0.75,
      detune: 6,
      wet,
    });
  });
}

// ---------- AMBIENT PACK-OPENING MUSIC BED (ORIGINAL SYNTH) ----------
const AMBIENCE_CHORDS = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 392.0],  // G6
];

function playAmbiencePulse(): void {
  if (!ambienceActive || settings.muted || settings.music <= 0.001 || settings.master <= 0.001) return;
  const g = ensureGraph();
  if (!g) return;
  try {
    const { ctx, musicOut } = g;
    const chord = AMBIENCE_CHORDS[ambienceStep % AMBIENCE_CHORDS.length];
    ambienceStep += 1;
    const t0 = ctx.currentTime;
    const dur = 3.2;

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), t0);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(idx === 0 ? 340 : 920, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.06, t0 + 0.85);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(musicOut);
      osc.start(t0);
      osc.stop(t0 + dur + 0.08);
    });

    // Soft distant crystalline twinkle
    const sparkleFreq = chord[(ambienceStep + 1) % chord.length] * 2;
    const spOsc = ctx.createOscillator();
    spOsc.type = 'sine';
    spOsc.frequency.setValueAtTime(sparkleFreq, t0 + 1.1);
    const spGain = ctx.createGain();
    spGain.gain.setValueAtTime(0.0001, t0 + 1.1);
    spGain.gain.linearRampToValueAtTime(0.032, t0 + 1.14);
    spGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.7);
    spOsc.connect(spGain);
    spGain.connect(musicOut);
    spOsc.start(t0 + 1.1);
    spOsc.stop(t0 + 2.8);
  } catch {
    // Audio optional
  }
}

export function startPackAmbience(): void {
  if (ambienceActive) return;
  ambienceActive = true;
  ambienceStep = 0;
  ensureGraph();
  syncGains();
  syncRoomMusic();
  playAmbiencePulse();
  if (typeof window !== 'undefined') {
    ambienceTimer = window.setInterval(playAmbiencePulse, 2900);
  }
}

export function stopPackAmbience(): void {
  ambienceActive = false;
  if (ambienceTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(ambienceTimer);
    ambienceTimer = null;
  }
  syncGains();
  syncRoomMusic();
}

// ---------- CENTRAL ROOM BACKGROUND MUSIC (SEAMLESS LOOPING PCM WAV) ----------
function touchBufferCache(url: string, buffer: AudioBuffer): void {
  if (roomMusicBufferCache.has(url)) {
    roomMusicBufferCache.delete(url);
  }
  roomMusicBufferCache.set(url, buffer);
  // Evict oldest unused decoded buffers to keep mobile memory footprint low
  while (roomMusicBufferCache.size > ROOM_MUSIC_CACHE_LIMIT) {
    let evicted = false;
    for (const [k] of roomMusicBufferCache) {
      const inUse =
        (currentRoomTrack && ROOM_MUSIC_URLS[currentRoomTrack.key] === k) ||
        (desiredRoomMusicKey && ROOM_MUSIC_URLS[desiredRoomMusicKey] === k);
      if (!inUse) {
        roomMusicBufferCache.delete(k);
        evicted = true;
        break;
      }
    }
    if (!evicted) break;
  }
}

function disposeTrack(track: ActiveRoomTrack): void {
  if (track.stopTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(track.stopTimer);
    track.stopTimer = null;
  }
  retiringRoomTracks.delete(track);
  try {
    track.src.stop();
  } catch {
    // Already stopped
  }
  try {
    track.src.disconnect();
  } catch {
    // Ignore
  }
  try {
    track.gain.disconnect();
  } catch {
    // Ignore
  }
}

function retireTrack(track: ActiveRoomTrack, fast = false): void {
  if (currentRoomTrack === track) {
    currentRoomTrack = null;
  }
  if (track.stopTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(track.stopTimer);
    track.stopTimer = null;
  }
  retiringRoomTracks.add(track);
  if (audioCtx) {
    const t = audioCtx.currentTime;
    try {
      track.gain.gain.cancelScheduledValues(t);
      track.gain.gain.setTargetAtTime(0.0001, t, fast ? 0.08 : 0.14);
    } catch {
      // Ignore
    }
  }
  if (typeof window !== 'undefined') {
    track.stopTimer = window.setTimeout(() => {
      disposeTrack(track);
    }, fast ? 260 : 520);
  } else {
    disposeTrack(track);
  }
}

function retireAllRoomTracks(fast = false): void {
  if (currentRoomTrack) {
    retireTrack(currentRoomTrack, fast);
  }
  for (const t of Array.from(retiringRoomTracks)) {
    if (fast) disposeTrack(t);
  }
}

async function loadRoomMusicBuffer(url: string, ctx: AudioContext): Promise<AudioBuffer | null> {
  const cached = roomMusicBufferCache.get(url);
  if (cached) {
    touchBufferCache(url, cached);
    return cached;
  }
  const inflight = roomMusicLoading.get(url);
  if (inflight) return inflight;
  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      touchBufferCache(url, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      roomMusicLoading.delete(url);
    }
  })();
  roomMusicLoading.set(url, promise);
  return promise;
}

function startDecodedRoomMusic(roomKey: string, buffer: AudioBuffer, gen: number): void {
  if (gen !== roomMusicGen) return;
  if (desiredRoomMusicKey !== roomKey) return;
  if (ambienceActive || settings.muted || settings.master <= 0.001 || settings.music <= 0.001) return;
  const g = ensureGraph();
  if (!g || !roomMusicGain) return;
  if (g.ctx.state !== 'running') {
    return;
  }

  // Already smoothly playing the exact desired room track — NEVER restart!
  if (currentRoomTrack && currentRoomTrack.key === roomKey) {
    const t = g.ctx.currentTime;
    currentRoomTrack.gain.gain.cancelScheduledValues(t);
    currentRoomTrack.gain.gain.setTargetAtTime(1.0, t, 0.22);
    roomMusicGain.gain.cancelScheduledValues(t);
    roomMusicGain.gain.setTargetAtTime(roomMusicTargetGain(), t, 0.22);
    return;
  }

  // Smoothly fade out any previous room track so zero overlap lingers
  retireAllRoomTracks(false);

  try {
    const src = g.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const trackGain = g.ctx.createGain();
    const t = g.ctx.currentTime;
    trackGain.gain.setValueAtTime(0.0001, t);
    trackGain.gain.setTargetAtTime(1.0, t, 0.24);

    src.connect(trackGain);
    trackGain.connect(roomMusicGain);

    roomMusicGain.gain.cancelScheduledValues(t);
    roomMusicGain.gain.setTargetAtTime(roomMusicTargetGain(), t, 0.16);

    src.start(t);
    currentRoomTrack = { key: roomKey, src, gain: trackGain, stopTimer: null };
  } catch {
    // Audio optional
  }
}

function syncRoomMusic(): void {
  const url = desiredRoomMusicKey ? ROOM_MUSIC_URLS[desiredRoomMusicKey] : undefined;
  const shouldPlay =
    Boolean(desiredRoomMusicKey && url) &&
    !ambienceActive &&
    !settings.muted &&
    settings.master > 0.001 &&
    settings.music > 0.001;

  if (!shouldPlay || !desiredRoomMusicKey || !url) {
    roomMusicGen += 1;
    retireAllRoomTracks(ambienceActive);
    if (audioCtx && roomMusicGain) {
      const t = audioCtx.currentTime;
      roomMusicGain.gain.cancelScheduledValues(t);
      roomMusicGain.gain.setTargetAtTime(0.0001, t, ambienceActive ? 0.08 : 0.14);
    }
    return;
  }

  // Already playing the exact right room — never restart on UI re-renders!
  if (currentRoomTrack && currentRoomTrack.key === desiredRoomMusicKey && audioCtx && roomMusicGain) {
    const t = audioCtx.currentTime;
    currentRoomTrack.gain.gain.cancelScheduledValues(t);
    currentRoomTrack.gain.gain.setTargetAtTime(1.0, t, 0.18);
    roomMusicGain.gain.cancelScheduledValues(t);
    roomMusicGain.gain.setTargetAtTime(roomMusicTargetGain(), t, 0.18);
    return;
  }

  const g = ensureGraph();
  if (!g || !roomMusicGain) return;
  if (g.ctx.state !== 'running') {
    // Pre-fetch/decode in the background so playback starts instantaneously on first gesture
    void loadRoomMusicBuffer(url, g.ctx);
    return;
  }

  // Immediately begin fading out the previous room track while loading the new one
  if (currentRoomTrack && currentRoomTrack.key !== desiredRoomMusicKey) {
    retireTrack(currentRoomTrack, false);
  }

  const targetKey = desiredRoomMusicKey;
  const myGen = ++roomMusicGen;
  const cached = roomMusicBufferCache.get(url);
  if (cached) {
    touchBufferCache(url, cached);
    startDecodedRoomMusic(targetKey, cached, myGen);
    return;
  }
  void loadRoomMusicBuffer(url, g.ctx).then((buf) => {
    if (!buf) return;
    startDecodedRoomMusic(targetKey, buf, myGen);
  });
}

export function setActiveRoomMusic(roomId: string | null): void {
  const normalized = resolveRoomMusicKey(roomId);
  if (desiredRoomMusicKey === normalized) {
    // Same room: ensure resume if previously suspended/unmuted, without restarting if playing
    if (normalized !== null && (!currentRoomTrack || currentRoomTrack.key !== normalized)) {
      syncRoomMusic();
    }
    return;
  }
  desiredRoomMusicKey = normalized;
  syncRoomMusic();
}

export function getActiveRoomMusicKey(): string | null {
  return currentRoomTrack?.key ?? null;
}

// ---------- SOUND EFFECTS ----------
export const sfx = {
  click: () => {
    tone(560, 0.055, 'triangle', 0.045, 0, { endFreq: 420 });
  },
  coin: () => {
    bell(987.77, 0.22, 0.07, 0, 0.25);
    bell(1318.51, 0.34, 0.08, 0.065, 0.3);
  },
  flip: () => {
    noiseBurst(0.11, 0.07, 0, { type: 'bandpass', startFreq: 1800, endFreq: 3200, Q: 1.5 });
    tone(320, 0.09, 'triangle', 0.05, 0.01, { endFreq: 520 });
  },
  packAnticipation: () => {
    // Rising magical tension shimmer + warm low sub swell
    tone(92, 0.88, 'sine', 0.14, 0, { endFreq: 158, attack: 0.25 });
    tone(185, 0.85, 'triangle', 0.065, 0.05, { endFreq: 370, attack: 0.3, filterFreq: 950, wet: 0.45 });
    tone(277, 0.82, 'sine', 0.05, 0.14, { endFreq: 554, attack: 0.28, wet: 0.55 });
    noiseBurst(0.82, 0.065, 0.04, { type: 'bandpass', startFreq: 420, endFreq: 2400, Q: 2.0, attack: 0.28, wet: 0.4 });
  },
  packShake: (intensity = 1) => {
    const k = Math.max(0.6, Math.min(1.6, intensity));
    // Metallic foil crinkle + muted low pulse
    tone(95 * k, 0.09, 'sine', 0.09 * k, 0, { endFreq: 54 });
    noiseBurst(0.08, 0.085 * k, 0, { type: 'highpass', startFreq: 2400, endFreq: 5200, Q: 0.9 });
    noiseBurst(0.09, 0.075 * k, 0.09, { type: 'bandpass', startFreq: 1900 * k, endFreq: 4200, Q: 1.5 });
    tone(118 * k, 0.08, 'triangle', 0.06 * k, 0.11, { endFreq: 68 });
  },
  packOpen: () => {
    // Crisp confirmation chime when modal opens
    bell(392.0, 0.38, 0.07, 0, 0.35);
    bell(523.25, 0.45, 0.075, 0.06, 0.35);
    bell(659.25, 0.55, 0.08, 0.12, 0.4);
  },
  packTear: () => {
    // Layered realistic foil rip (broadband crinkle + upward tear sweep)
    noiseBurst(0.38, 0.17, 0, { type: 'bandpass', startFreq: 1100, endFreq: 4600, Q: 1.3, attack: 0.015 });
    noiseBurst(0.24, 0.13, 0.05, { type: 'highpass', startFreq: 3200, endFreq: 6800, Q: 0.8, attack: 0.01 });
    tone(180, 0.22, 'sawtooth', 0.045, 0, { endFreq: 420, filterFreq: 1200 });
  },
  packBurst: () => {
    // Dramatic opening boom + glowing harmonic bloom + sparkle cascade
    tone(118, 0.55, 'sine', 0.22, 0, { endFreq: 38, attack: 0.008 });
    noiseBurst(0.42, 0.14, 0, { type: 'lowpass', startFreq: 3200, endFreq: 480, Q: 0.8, attack: 0.01, wet: 0.5 });
    padChord([261.63, 392.0, 523.25, 659.25], 1.1, 0.13, 0.02, 2200, 0.55);
    const shimmer = [783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    shimmer.forEach((f, idx) => {
      bell(f, 0.55, 0.055, 0.06 + idx * 0.055, 0.6);
    });
  },
  cardEmerge: () => {
    // Silky airy card whoosh flying out of pack
    noiseBurst(0.32, 0.11, 0, { type: 'bandpass', startFreq: 650, endFreq: 2600, Q: 1.4, attack: 0.04, wet: 0.35 });
    tone(290, 0.28, 'sine', 0.055, 0.02, { endFreq: 620, attack: 0.05, wet: 0.3 });
    bell(880, 0.24, 0.035, 0.14, 0.35);
  },
  cardFlip: () => {
    // Crisp tactile trading-card snap/flip
    noiseBurst(0.14, 0.12, 0, { type: 'bandpass', startFreq: 1600, endFreq: 4400, Q: 1.8, attack: 0.008 });
    tone(240, 0.12, 'triangle', 0.06, 0.01, { endFreq: 560 });
  },
  cardLand: (rarity: 'common' | 'rare' | 'epic' | 'legendary' = 'common') => {
    // Soft table settle thump scaling subtly with rarity
    const bass = rarity === 'legendary' ? 0.2 : rarity === 'epic' ? 0.15 : 0.09;
    const freq = rarity === 'legendary' ? 76 : rarity === 'epic' ? 88 : 112;
    tone(freq, 0.2, 'sine', bass, 0, { endFreq: 42, attack: 0.005 });
    noiseBurst(0.08, 0.05, 0, { type: 'lowpass', startFreq: 700, endFreq: 220 });
  },
  reveal: (rarity: 'common' | 'rare' | 'epic' | 'legendary') => {
    if (rarity === 'common') {
      // Clean warm marimba-like dyad
      bell(440.0, 0.34, 0.075, 0, 0.25);
      bell(554.37, 0.42, 0.065, 0.075, 0.28);
    } else if (rarity === 'rare') {
      // Sparkling crystalline sapphire arpeggio
      padChord([293.66, 440.0, 587.33], 0.72, 0.09, 0, 1900, 0.4);
      [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
        bell(f, 0.52, 0.075, idx * 0.07, 0.5);
      });
    } else if (rarity === 'epic') {
      // Dramatic resonant violet energy burst + chord swell
      tone(98, 0.52, 'sine', 0.19, 0, { endFreq: 44, attack: 0.01 });
      noiseBurst(0.32, 0.1, 0, { type: 'bandpass', startFreq: 520, endFreq: 2900, Q: 1.8, wet: 0.5 });
      padChord([261.63, 311.13, 392.0, 493.88, 622.25], 1.2, 0.14, 0.02, 2100, 0.6);
      [523.25, 622.25, 783.99, 1046.5, 1244.51].forEach((f, idx) => {
        bell(f, 0.68, 0.08, 0.05 + idx * 0.075, 0.65);
      });
    } else {
      // LEGENDARY: Full cinematic fanfare + sub boom + golden shimmer glissando
      tone(104, 0.85, 'sine', 0.26, 0, { endFreq: 36, attack: 0.008 });
      noiseBurst(0.55, 0.14, 0, { type: 'bandpass', startFreq: 420, endFreq: 4200, Q: 1.3, wet: 0.65 });
      padChord([261.63, 329.63, 392.0, 493.88, 587.33], 1.8, 0.16, 0.02, 2600, 0.7);
      // Heroic brass-like triad hit
      [523.25, 659.25, 783.99].forEach((f) => {
        tone(f, 0.9, 'sawtooth', 0.048, 0.12, { attack: 0.04, filterFreq: 1850, wet: 0.55 });
      });
      // Rising radiant harp/bell glissando
      const gliss = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0];
      gliss.forEach((f, idx) => {
        bell(f, 0.95, 0.085, 0.08 + idx * 0.068, 0.72);
      });
      // Final crowning chime
      bell(1567.98, 1.5, 0.09, 0.72, 0.8);
      bell(2093.0, 1.65, 0.095, 0.78, 0.85);
    }
  },
  win: () => {
    padChord([261.63, 329.63, 392.0], 0.7, 0.09, 0, 1700, 0.35);
    bell(523.25, 0.35, 0.08, 0, 0.35);
    bell(659.25, 0.38, 0.08, 0.1, 0.35);
    bell(783.99, 0.55, 0.095, 0.2, 0.45);
  },
  lose: () => {
    tone(310, 0.18, 'sawtooth', 0.045, 0, { endFreq: 260, filterFreq: 900 });
    tone(240, 0.32, 'sawtooth', 0.045, 0.12, { endFreq: 170, filterFreq: 750 });
  },
  match: () => {
    bell(659.25, 0.28, 0.075, 0, 0.3);
    bell(880.0, 0.38, 0.08, 0.065, 0.35);
  },
};
