import { getAudioSettings, subscribeAudioSettings, type AudioSettings } from '../../lib/sound';
import type { WhosThereCharacterType } from './types';

/**
 * Dedicated Web Audio engine for "מי שם?!" in Whispering Forest:
 * - Playful spooky storybook forest music loop (celesta/marimba pizzicato in D minor)
 * - Soft midnight wind ambience bed
 * - Distinct SFX for each character spawn, catch, magical ghost burst, hatter warning tick,
 *   negative penalty buzz, life-loss impact, golden jackpot, funny Snow White oops & results.
 * Fully synchronized with GAMEZONE's global audio settings.
 */
class WhosThereSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private paused = false;
  private intensity = 0; // 0..1 ramps tempo subtly during late game
  private unsubscribe: (() => void) | null = null;
  private lastTickAt = 0;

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

        // Soft filtered pink noise for midnight forest breeze
        const len = Math.floor(this.ctx.sampleRate * 2.2);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          b0 = 0.996 * b0 + w * 0.025;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.95 * b2 + w * 0.04;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.14) * 1.4));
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
    this.musicGain.gain.setTargetAtTime(Math.max(0.0001, s.music * 0.42), t, 0.06);
    this.sfxGain.gain.setTargetAtTime(Math.max(0.0001, s.sfx * 0.85), t, 0.03);
  }

  public unlock(): void {
    this.init();
  }

  public setIntensity(val: number): void {
    this.intensity = Math.max(0, Math.min(1, val));
  }

  public startAmbience(): void {
    if (!this.init() || !this.ctx || !this.noiseBuffer || !this.masterGain) return;
    this.paused = false;
    this.applySettings(getAudioSettings());

    if (!this.windSource) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 340;
        filter.Q.value = 0.8;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.035;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start();

        this.windSource = src;
        this.windGain = gain;
      } catch {
        // Optional audio
      }
    }

    if (!this.musicPlaying) {
      if (this.musicTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
      this.musicPlaying = true;
      this.musicStep = 0;
      this.scheduleNextBeat();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.applySettings(getAudioSettings());
  }

  private scheduleNextBeat(): void {
    if (!this.musicPlaying || typeof window === 'undefined') return;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.playSpookyStep(this.musicStep);
    } catch {
      // Keep scheduler alive even if an audio node hiccups
    }
    this.musicStep = (this.musicStep + 1) % 32;
    const tempoMs = Math.round(285 - this.intensity * 52);
    this.musicTimer = window.setTimeout(() => this.scheduleNextBeat(), tempoMs);
  }

  private playSpookyStep(step: number): void {
    if (!this.ctx || !this.musicGain || this.paused) return;
    const s = getAudioSettings();
    if (s.muted || s.music <= 0.01) return;

    const t = this.ctx.currentTime;
    const bar = Math.floor(step / 8);
    const beat = step % 8;

    // Playful eerie D minor -> Bb -> Gm -> A7 storybook groove
    const bassNotes = [146.83, 116.54, 98.0, 110.0];
    const chords = [
      [293.66, 349.23, 440.0], // Dm
      [233.08, 293.66, 349.23], // Bb
      [196.0, 233.08, 293.66], // Gm
      [220.0, 277.18, 329.63], // A
    ];
    const melody = [
      587.33, 0, 698.46, 659.25, 587.33, 0, 440.0, 0,
      466.16, 0, 587.33, 523.25, 466.16, 0, 349.23, 0,
      392.0, 0, 466.16, 587.33, 698.46, 587.33, 466.16, 0,
      440.0, 0, 554.37, 659.25, 554.37, 0, 440.0, 0,
    ];

    // Bouncy pizzicato bass
    if (beat === 0 || beat === 4) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassNotes[bar], t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.3);
    }

    // Sneaky off-beat muted harpsichord/staccato chord
    if (beat === 2 || beat === 6) {
      chords[bar].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        const lp = this.ctx!.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.01);
        lp.type = 'lowpass';
        lp.frequency.value = 1400;
        g.gain.setValueAtTime(0.0001, t + idx * 0.01);
        g.gain.linearRampToValueAtTime(0.055, t + idx * 0.01 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.01 + 0.16);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain!);
        osc.start(t + idx * 0.01);
        osc.stop(t + idx * 0.01 + 0.19);
      });
    }

    // Whimsical celesta / marimba melody
    const mel = melody[step];
    if (mel > 0) {
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const ovG = this.ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(mel, t);
      over.frequency.setValueAtTime(mel * 2, t);
      ovG.gain.value = 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.068, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(g);
      over.connect(ovG);
      ovG.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      over.start(t);
      osc.stop(t + 0.28);
      over.stop(t + 0.28);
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
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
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

  public popUp(type: WhosThereCharacterType): void {
    if (type === 'ghost') {
      this.playTone(480, 920, 0.19, 'sine', 0.07);
      this.playTone(720, 1080, 0.16, 'triangle', 0.045, 0.05);
    } else if (type === 'golden_hatter') {
      this.playTone(587.33, 880, 0.16, 'triangle', 0.11);
      this.playTone(880, 1174.66, 0.22, 'sine', 0.1, 0.08);
      this.playTone(220, 165, 0.28, 'sawtooth', 0.055, 0.02);
    } else if (type === 'hatter') {
      this.playTone(260, 195, 0.16, 'sawtooth', 0.06);
      this.playTone(390, 520, 0.12, 'triangle', 0.07, 0.03);
    } else if (type === 'snow_white') {
      this.playTone(420, 580, 0.12, 'sine', 0.055);
    } else {
      this.playTone(220, 390, 0.11, 'sine', 0.075);
    }
  }

  public catchCharacter(type: WhosThereCharacterType): void {
    if (type === 'troll') {
      this.playTone(330, 560, 0.11, 'triangle', 0.11);
      this.playTone(523.25, 659.25, 0.13, 'sine', 0.09, 0.04);
    } else if (type === 'ghost') {
      // Magical double-points shimmer cascade
      [587.33, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        this.playTone(f, f * 1.04, 0.22, 'sine', 0.085, i * 0.045);
      });
    } else if (type === 'hatter') {
      // Snappy relief whack
      this.playTone(280, 140, 0.09, 'sawtooth', 0.08);
      this.playTone(440, 659.25, 0.18, 'triangle', 0.1, 0.04);
      this.playTone(659.25, 880, 0.22, 'sine', 0.09, 0.1);
    } else if (type === 'golden_hatter') {
      // Jackpot golden fanfare!
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
        this.playTone(f, f, 0.34, i % 2 === 0 ? 'triangle' : 'sine', 0.11, i * 0.052);
      });
    }
  }

  public hatterPenaltyTick(isGolden: boolean): void {
    const now = performance.now();
    if (now - this.lastTickAt < 180) return;
    this.lastTickAt = now;
    if (isGolden) {
      this.playTone(240, 125, 0.16, 'sawtooth', 0.08);
      this.playTone(190, 95, 0.14, 'triangle', 0.06, 0.04);
    } else {
      this.playTone(210, 145, 0.11, 'sawtooth', 0.055);
    }
  }

  public loseLife(): void {
    this.playTone(165, 58, 0.38, 'sawtooth', 0.12);
    this.playTone(130, 52, 0.42, 'sine', 0.16, 0.02);
    this.playTone(320, 140, 0.22, 'triangle', 0.08, 0.05);
  }

  public snowWhiteOops(): void {
    // Funny cartoon slide-boing mistake effect!
    this.playTone(620, 240, 0.16, 'sine', 0.12);
    this.playTone(260, 510, 0.14, 'triangle', 0.11, 0.11);
    this.playTone(490, 180, 0.22, 'sine', 0.12, 0.22);
    this.playTone(160, 90, 0.26, 'sawtooth', 0.065, 0.24);
  }

  public streakBonus(): void {
    this.playTone(659.25, 659.25, 0.15, 'triangle', 0.09);
    this.playTone(880, 880, 0.2, 'sine', 0.1, 0.06);
    this.playTone(1174.66, 1174.66, 0.28, 'sine', 0.09, 0.12);
  }

  public finishRun(isNewBest: boolean): void {
    const notes = [293.66, 392.0, 466.16, 587.33];
    notes.forEach((f, i) => {
      this.playTone(f, f, 0.36, 'triangle', 0.1, i * 0.085);
    });
    if (isNewBest) {
      this.playTone(783.99, 783.99, 0.45, 'sine', 0.11, 0.36);
      this.playTone(1174.66, 1174.66, 0.6, 'triangle', 0.11, 0.46);
    }
  }

  public stopAll(): void {
    this.musicPlaying = false;
    this.paused = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.windSource) {
      try {
        this.windSource.stop();
        this.windSource.disconnect();
      } catch {
        // Already stopped
      }
      this.windSource = null;
      this.windGain = null;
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

export const whosThereSound = new WhosThereSoundEngine();
