import { getAudioSettings, subscribeAudioSettings, type AudioSettings } from '../../lib/sound';

/**
 * Dedicated Web Audio engine for "תופסי הגלים":
 * - Upbeat relaxing tropical island melody (steel-drum/marimba style synth)
 * - Continuous ocean wave ambience whose swell responds dynamically to live wave height
 * - Synchronized gameplay SFX (carve, crouch, jump, 4 distinct tricks, landings, wipeout, combos, coins/stars)
 * Respects GAMEZONE's global audio settings and cleans up completely on pause/exit.
 */
class SurfSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private oceanGain: GainNode | null = null;
  private oceanSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private paused = false;
  private modeTempoMs = 265;
  private unsubscribe: (() => void) | null = null;
  private lastCarveAt = 0;
  private lastWobbleAt = 0;

  private init(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 14;
        comp.ratio.value = 4;

        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(comp);
        comp.connect(this.ctx.destination);

        // Pre-build 2.5s pink-ish noise buffer for realistic surf & splashes
        const len = Math.floor(this.ctx.sampleRate * 2.5);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          b0 = 0.996 * b0 + w * 0.032;
          b1 = 0.985 * b1 + w * 0.036;
          b2 = 0.95 * b2 + w * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.24) * 1.45));
        }

        if (!this.unsubscribe) {
          this.unsubscribe = subscribeAudioSettings((s) => this.applySettings(s));
        }
        this.applySettings(getAudioSettings());
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return true;
    } catch {
      return false;
    }
  }

  private applySettings(s: AudioSettings): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const master = s.muted || this.paused ? 0.0001 : Math.max(0.0001, s.master);
    this.masterGain.gain.setTargetAtTime(master, t, 0.04);
    this.musicGain.gain.setTargetAtTime(Math.max(0.0001, s.music * 0.45), t, 0.06);
    this.sfxGain.gain.setTargetAtTime(Math.max(0.0001, s.sfx * 0.85), t, 0.03);
  }

  public unlock(): void {
    this.init();
  }

  public startAmbience(isAdvanced = false): void {
    if (!this.init() || !this.ctx || !this.noiseBuffer || !this.musicGain) return;
    this.paused = false;
    this.modeTempoMs = isAdvanced ? 235 : 275;
    this.applySettings(getAudioSettings());

    // Start looping ocean bed once
    if (!this.oceanSource) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        filter.Q.value = 0.7;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.09;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        src.start();

        this.oceanSource = src;
        this.oceanFilter = filter;
        this.oceanGain = gain;
      } catch {
        // Audio optional
      }
    }

    if (!this.musicPlaying) {
      this.musicPlaying = true;
      this.musicStep = 0;
      this.scheduleNextBeat();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.applySettings(getAudioSettings());
  }

  public updateWaveSwell(waveHeightNorm: number, speedNorm: number, inAir: boolean): void {
    if (!this.ctx || !this.oceanFilter || !this.oceanGain || this.paused) return;
    const s = getAudioSettings();
    if (s.muted) return;
    const t = this.ctx.currentTime;
    const targetFreq = inAir ? 360 : 420 + waveHeightNorm * 680 + speedNorm * 420;
    const targetVol = inAir ? 0.045 : 0.075 + waveHeightNorm * 0.065 + speedNorm * 0.045;
    this.oceanFilter.frequency.setTargetAtTime(targetFreq, t, 0.14);
    this.oceanGain.gain.setTargetAtTime(targetVol * Math.max(0.25, s.sfx), t, 0.14);
  }

  private scheduleNextBeat(): void {
    if (!this.musicPlaying || typeof window === 'undefined') return;
    this.playTropicalStep(this.musicStep);
    this.musicStep = (this.musicStep + 1) % 32;
    this.musicTimer = window.setTimeout(() => this.scheduleNextBeat(), this.modeTempoMs);
  }

  private playTropicalStep(step: number): void {
    if (!this.ctx || !this.musicGain || this.paused) return;
    const s = getAudioSettings();
    if (s.muted || s.music <= 0.01) return;

    const t = this.ctx.currentTime;
    // Bright C-Am-F-G tropical steel-drum / ukulele groove
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const chords = [
      [261.63, 329.63, 392.0], // C
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ];
    const bassNotes = [130.81, 110.0, 87.31, 98.0];
    const melody = [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
      440.0, 0, 523.25, 659.25, 523.25, 0, 440.0, 0,
      349.23, 0, 440.0, 523.25, 587.33, 523.25, 440.0, 0,
      392.0, 0, 493.88, 587.33, 659.25, 587.33, 493.88, 0,
    ];

    // Warm island bass on 0 and 4
    if (beat === 0 || beat === 4) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bassNotes[bar], t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }

    // Off-beat ukulele strum on 2 & 6
    if (beat === 2 || beat === 6) {
      chords[bar].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        const lp = this.ctx!.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + idx * 0.014);
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        g.gain.setValueAtTime(0.0001, t + idx * 0.014);
        g.gain.linearRampToValueAtTime(0.065, t + idx * 0.014 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.014 + 0.22);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain!);
        osc.start(t + idx * 0.014);
        osc.stop(t + idx * 0.014 + 0.25);
      });
    }

    // Soft shaker brush on odd beats
    if (beat % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 4600;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicGain);
      src.start(t, Math.random() * 0.8, 0.08);
      src.stop(t + 0.09);
    }

    // Sparkling steel-drum melody
    const melFreq = melody[step];
    if (melFreq > 0) {
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(melFreq, t);
      over.frequency.setValueAtTime(melFreq * 2, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.078, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      const ovG = this.ctx.createGain();
      ovG.gain.value = 0.22;
      osc.connect(g);
      over.connect(ovG);
      ovG.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      over.start(t);
      osc.stop(t + 0.31);
      over.stop(t + 0.31);
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const s = getAudioSettings();
    if (s.muted || s.sfx <= 0.01 || !this.init() || !this.ctx || !this.sfxGain) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq > 0 && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch {
      // Optional
    }
  }

  private playNoise(
    duration: number,
    startFreq: number,
    endFreq: number,
    vol: number,
    type: BiquadFilterType = 'bandpass',
    Q = 1.1,
    delay = 0,
  ): void {
    const s = getAudioSettings();
    if (s.muted || s.sfx <= 0.01 || !this.init() || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(startFreq, t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + duration);
      f.Q.value = Q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(t0, Math.random() * 1.1, Math.min(2.2, duration + 0.05));
      src.stop(t0 + duration + 0.06);
    } catch {
      // Optional
    }
  }

  public carve(): void {
    const now = performance.now();
    if (now - this.lastCarveAt < 230) return;
    this.lastCarveAt = now;
    this.playNoise(0.14, 1400, 3200, 0.09, 'bandpass', 1.4);
  }

  public crouch(): void {
    this.playTone(210, 145, 0.11, 'sine', 0.06);
  }

  public jump(highWave = false): void {
    this.playNoise(0.22, 900, 3000, highWave ? 0.2 : 0.13, 'bandpass', 1.2);
    this.playTone(highWave ? 300 : 240, highWave ? 780 : 540, highWave ? 0.26 : 0.18, 'triangle', 0.12);
    if (highWave) {
      this.playTone(587.33, 880, 0.22, 'sine', 0.09, 0.06);
    }
  }

  public trick(kind: 'frontflip' | 'backflip' | 'spin' | 'grab'): void {
    if (kind === 'frontflip') {
      this.playTone(360, 740, 0.18, 'sine', 0.095);
      this.playNoise(0.2, 1600, 4200, 0.09, 'bandpass', 2.0);
    } else if (kind === 'backflip') {
      this.playTone(420, 880, 0.2, 'triangle', 0.1);
      this.playNoise(0.22, 1800, 3600, 0.09, 'bandpass', 1.8);
    } else if (kind === 'spin') {
      this.playTone(520, 340, 0.12, 'sine', 0.08);
      this.playTone(340, 680, 0.15, 'sine', 0.09, 0.09);
      this.playNoise(0.18, 2200, 5000, 0.08, 'highpass', 1.2);
    } else {
      this.playTone(493.88, 659.25, 0.16, 'triangle', 0.095);
      this.playNoise(0.12, 1200, 2200, 0.07, 'bandpass', 1.3);
    }
  }

  public land(quality: 'perfect' | 'clean' | 'sketchy', comboCount = 1): void {
    this.playNoise(
      quality === 'perfect' ? 0.28 : 0.22,
      1900,
      460,
      quality === 'perfect' ? 0.22 : 0.16,
      'lowpass',
      0.9,
    );
    if (quality === 'perfect') {
      const pitchBoost = Math.min(8, comboCount) * 0.06;
      this.playTone(523.25 * (1 + pitchBoost), 523.25 * (1 + pitchBoost), 0.22, 'sine', 0.11);
      this.playTone(659.25 * (1 + pitchBoost), 659.25 * (1 + pitchBoost), 0.26, 'sine', 0.1, 0.06);
      this.playTone(783.99 * (1 + pitchBoost), 783.99 * (1 + pitchBoost), 0.34, 'triangle', 0.11, 0.12);
    } else if (quality === 'clean') {
      this.playTone(440, 554.37, 0.16, 'sine', 0.08);
    } else {
      this.playTone(230, 170, 0.18, 'sawtooth', 0.055);
    }
  }

  public wobble(): void {
    const now = performance.now();
    if (now - this.lastWobbleAt < 460) return;
    this.lastWobbleAt = now;
    this.playTone(290, 240, 0.11, 'triangle', 0.055);
    this.playTone(240, 300, 0.11, 'triangle', 0.05, 0.09);
  }

  public wipeout(): void {
    this.playNoise(0.55, 2200, 260, 0.32, 'lowpass', 0.8);
    this.playNoise(0.32, 3400, 900, 0.18, 'bandpass', 1.2, 0.05);
    this.playTone(280, 95, 0.36, 'sawtooth', 0.09);
    this.playTone(185, 68, 0.42, 'sine', 0.16, 0.04);
  }

  public recover(): void {
    this.playNoise(0.18, 900, 2000, 0.12, 'bandpass', 1.3);
    this.playTone(280, 440, 0.18, 'sine', 0.08);
  }

  public collectStar(comboCount = 1): void {
    const mult = 1 + Math.min(7, comboCount) * 0.045;
    this.playTone(783.99 * mult, 783.99 * mult, 0.16, 'sine', 0.095);
    this.playTone(1046.5 * mult, 1046.5 * mult, 0.24, 'triangle', 0.1, 0.055);
  }

  public finishRun(isNewBest: boolean): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, i) => {
      this.playTone(f, f, 0.38, 'triangle', 0.1, i * 0.09);
    });
    if (isNewBest) {
      this.playTone(1318.51, 1318.51, 0.55, 'sine', 0.11, 0.38);
      this.playTone(1567.98, 1567.98, 0.65, 'triangle', 0.11, 0.47);
    }
  }

  public stopAll(): void {
    this.musicPlaying = false;
    this.paused = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.oceanSource) {
      try {
        this.oceanSource.stop();
        this.oceanSource.disconnect();
      } catch {
        // Already stopped
      }
      this.oceanSource = null;
      this.oceanFilter = null;
      this.oceanGain = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      try {
        this.masterGain?.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      } catch {
        // Optional
      }
    }
  }

  public dispose(): void {
    this.stopAll();
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }
}

export const surfSound = new SurfSoundEngine();
