import { getAudioSettings, subscribeAudioSettings, type AudioSettings } from '../../lib/sound';

/**
 * Web Audio soundtrack and SFX synthesizer for "בריחה מהלבה" (Lava Escape):
 * - Energetic volcanic arcade percussion + warm bass/marimba ostinato that intensifies with climb height
 * - Subtle low-frequency bubbling magma ambience
 * - Crisp action SFX for jump, bounce crystal, rock landing, crumble, vanish, gems, shield, hazards & results
 * Synced cleanly with GAMEZONE's global audio settings.
 */
class LavaEscapeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rumbleSource: AudioBufferSourceNode | null = null;
  private rumbleGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private paused = false;
  private intensity = 0; // 0..1
  private unsubscribe: (() => void) | null = null;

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

        // Filtered noise buffer for rock cracks, fire bursts, lava sizzle & magma bed
        const len = Math.floor(this.ctx.sampleRate * 2.0);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          b0 = 0.995 * b0 + w * 0.03;
          b1 = 0.98 * b1 + w * 0.04;
          b2 = 0.94 * b2 + w * 0.05;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.16) * 1.4));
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
    this.musicGain.gain.setTargetAtTime(Math.max(0.0001, s.music * 0.44), t, 0.06);
    this.sfxGain.gain.setTargetAtTime(Math.max(0.0001, s.sfx * 0.85), t, 0.03);
  }

  public unlock(): void {
    this.init();
  }

  public setIntensity(val: number): void {
    this.intensity = Math.max(0, Math.min(1, val));
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.applySettings(getAudioSettings());
  }

  public startAmbience(): void {
    if (!this.init() || !this.ctx || !this.noiseBuffer || !this.musicGain) return;
    if (this.rumbleSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.4);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start();
    this.rumbleSource = src;
    this.rumbleGain = gain;
  }

  public stopAmbience(): void {
    if (this.rumbleSource) {
      try {
        this.rumbleSource.stop();
        this.rumbleSource.disconnect();
      } catch {
        // ignore stopped source
      }
      this.rumbleSource = null;
      this.rumbleGain = null;
    }
  }

  public startMusic(): void {
    if (!this.init()) return;
    this.paused = false;
    this.applySettings(getAudioSettings());
    this.startAmbience();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;

    // A-minor energetic volcanic climb pattern (frequencies in Hz)
    const bassSeq = [110, 0, 110, 130.81, 146.83, 0, 130.81, 98, 110, 0, 110, 164.81, 146.83, 130.81, 123.47, 98];
    const arpSeq = [440, 523.25, 659.25, 523.25, 587.33, 440, 523.25, 392, 440, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 392];

    const tick = () => {
      if (!this.musicPlaying) return;
      if (!this.paused && this.ctx && this.musicGain && !getAudioSettings().muted) {
        const now = this.ctx.currentTime;
        const step = this.musicStep % 16;

        // Tribal arcade tom kick on beats
        if (step % 4 === 0 || (this.intensity > 0.45 && step % 4 === 2)) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(118, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
          g.gain.setValueAtTime(0.32, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 0.15);
        }

        // Crisp volcanic shaker on off-beats
        if (this.noiseBuffer && (step % 2 === 1 || this.intensity > 0.6)) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 3400;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.065 + this.intensity * 0.04, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
          src.connect(hp);
          hp.connect(g);
          g.connect(this.musicGain);
          src.start(now);
          src.stop(now + 0.05);
        }

        // Pulsing warm bass
        const bFreq = bassSeq[step];
        if (bFreq > 0) {
          const osc = this.ctx.createOscillator();
          const filt = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = bFreq;
          filt.type = 'lowpass';
          filt.frequency.value = 420 + this.intensity * 300;
          g.gain.setValueAtTime(0.24, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(filt);
          filt.connect(g);
          g.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 0.17);
        }

        // Playful marimba-crystal arpeggio
        if (step % 2 === 0 || this.intensity > 0.35) {
          const freq = arpSeq[step];
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = step % 4 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.095 + this.intensity * 0.045, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 0.14);
        }

        this.musicStep += 1;
      }

      const intervalMs = Math.max(122, Math.round(168 - this.intensity * 38));
      this.musicTimer = window.setTimeout(tick, intervalMs);
    };

    tick();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.stopAmbience();
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.init() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private playNoise(duration: number, freq: number, q: number, volume: number, type: BiquadFilterType = 'bandpass'): void {
    if (!this.init() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  public playCountdown(go: boolean): void {
    if (go) {
      this.playTone(587.33, 587.33, 0.09, 'triangle', 0.25, 0);
      this.playTone(880, 1046.5, 0.28, 'triangle', 0.28, 0.06);
    } else {
      this.playTone(440, 392, 0.14, 'triangle', 0.22, 0);
    }
  }

  public playJump(): void {
    this.playTone(220, 520, 0.13, 'triangle', 0.22, 0);
    this.playTone(330, 660, 0.09, 'sine', 0.12, 0.015);
  }

  public playDoubleJump(): void {
    this.playNoise(0.11, 1450, 1.3, 0.14, 'bandpass');
    this.playTone(340, 790, 0.15, 'triangle', 0.24, 0);
    this.playTone(523.25, 1046.5, 0.13, 'sine', 0.14, 0.02);
  }

  public playBounce(): void {
    this.playTone(260, 920, 0.26, 'sine', 0.28, 0);
    this.playTone(523.25, 1174.66, 0.22, 'triangle', 0.2, 0.03);
    this.playTone(784, 1567.98, 0.18, 'sine', 0.12, 0.07);
  }

  public playLand(): void {
    this.playTone(135, 62, 0.075, 'sine', 0.16, 0);
    this.playNoise(0.065, 520, 1.2, 0.1, 'lowpass');
  }

  public playCrumble(): void {
    this.playNoise(0.24, 420, 1.1, 0.26, 'bandpass');
    this.playTone(165, 70, 0.2, 'sawtooth', 0.09, 0);
  }

  public playVanish(): void {
    this.playNoise(0.22, 1100, 1.4, 0.16, 'bandpass');
    this.playTone(420, 210, 0.18, 'sine', 0.1, 0);
  }

  public playGem(combo: number): void {
    const semitones = Math.min(12, Math.max(0, combo - 1));
    const mult = Math.pow(2, semitones / 12);
    this.playTone(659.25 * mult, 880 * mult, 0.14, 'triangle', 0.24, 0);
    this.playTone(987.77 * mult, 1318.5 * mult, 0.18, 'sine', 0.16, 0.05);
  }

  public playShieldPickup(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.22, 0);
    this.playTone(659.25, 659.25, 0.14, 'triangle', 0.22, 0.07);
    this.playTone(1046.5, 1318.5, 0.26, 'sine', 0.24, 0.14);
  }

  public playShieldBreak(): void {
    this.playNoise(0.25, 1900, 2.0, 0.28, 'highpass');
    this.playTone(720, 180, 0.28, 'sawtooth', 0.18, 0);
    this.playTone(440, 880, 0.18, 'sine', 0.16, 0.04);
  }

  public playMagmaSizzle(): void {
    this.playNoise(0.18, 2200, 1.3, 0.14, 'highpass');
  }

  public playBoulderWarn(): void {
    this.playTone(640, 420, 0.18, 'triangle', 0.12, 0);
  }

  public playFireBurst(): void {
    this.playNoise(0.36, 640, 0.9, 0.24, 'bandpass');
    this.playTone(180, 95, 0.26, 'sawtooth', 0.07, 0);
  }

  public playLavaFall(): void {
    this.playNoise(0.65, 950, 0.8, 0.34, 'lowpass');
    this.playTone(290, 68, 0.55, 'sawtooth', 0.14, 0);
    this.playTone(180, 52, 0.65, 'sine', 0.22, 0.08);
  }

  public playNewBest(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.24, 'triangle', 0.22, i * 0.09);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore close errors
      }
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.rumbleGain = null;
    }
  }
}

export const lavaEscapeSound = new LavaEscapeSoundEngine();
