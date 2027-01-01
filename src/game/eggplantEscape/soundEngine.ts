class EggplantSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private urgency = 0; // 0 (calm) .. 1 (King Elad right behind you!)
  private coinStreak = 0;
  private lastCoinAt = 0;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureCtx();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) this.stopMusic();
  }

  public isMuted() {
    return this.muted;
  }

  public setUrgency(u: number) {
    this.urgency = Math.max(0, Math.min(1, u));
  }

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    endFreq?: number,
    delay = 0,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playNoise(dur: number, vol: number, freq = 900) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public startMusic() {
    if (this.musicPlaying || this.muted) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    const schedule = () => {
      if (!this.musicPlaying || this.muted) return;
      const ctx = this.ensureCtx();
      if (ctx) {
        // Phrygian adventure scale for ancient temple tension!
        const bass = [110, 110, 116.54, 110, 130.81, 123.47, 116.54, 98];
        const marimba = [440, 523.25, 466.16, 440, 587.33, 523.25, 466.16, 392];
        const step = this.musicStep % 8;
        const barAccent = this.musicStep % 4 === 0;

        // Drum thump (faster & heavier when Elad approaches)
        this.playTone(barAccent ? 105 : 88, 0.14, 'sine', barAccent ? 0.07 + this.urgency * 0.05 : 0.045, 42);
        if (this.urgency > 0.45 && this.musicStep % 2 === 1) {
          this.playTone(130, 0.08, 'triangle', 0.045, 65);
        }
        // Bassline
        this.playTone(bass[step], 0.19, 'triangle', 0.032 + this.urgency * 0.02);
        // Temple marimba melody
        if (this.musicStep % 2 === 0 || this.urgency > 0.35) {
          this.playTone(
            marimba[step] * (this.urgency > 0.72 ? 1.06 : 1),
            0.13,
            'sine',
            0.024,
          );
        }
        // Shaker tick
        this.playNoise(0.04, 0.015 + this.urgency * 0.012, 3200);
        this.musicStep += 1;
      }
      const intervalMs = Math.round(250 - this.urgency * 75);
      this.musicTimer = window.setTimeout(schedule, Math.max(150, intervalMs));
    };
    schedule();
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playSwipe() {
    this.playTone(260, 0.09, 'sine', 0.06, 480);
  }

  public playJump() {
    this.playTone(220, 0.18, 'triangle', 0.09, 540);
    this.playNoise(0.08, 0.03, 1400);
  }

  public playSlide() {
    this.playNoise(0.24, 0.065, 520);
    this.playTone(190, 0.16, 'sawtooth', 0.025, 110);
  }

  public playCoin() {
    const now = performance.now();
    if (now - this.lastCoinAt < 900) this.coinStreak = Math.min(10, this.coinStreak + 1);
    else this.coinStreak = 0;
    this.lastCoinAt = now;
    const base = 740 + this.coinStreak * 42;
    this.playTone(base, 0.1, 'sine', 0.07);
    this.playTone(base * 1.498, 0.14, 'triangle', 0.045, undefined, 0.045);
  }

  public playCrystal() {
    [880, 1174.66, 1567.98].forEach((f, i) =>
      this.playTone(f, 0.22, 'sine', 0.06, undefined, i * 0.055),
    );
  }

  public playChest() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.playTone(f, 0.26, 'triangle', 0.075, undefined, i * 0.065),
    );
    this.playNoise(0.18, 0.035, 2800);
  }

  public playPowerUp() {
    [440, 554.37, 659.25, 880].forEach((f, i) =>
      this.playTone(f, 0.2, 'sawtooth', 0.04, undefined, i * 0.04),
    );
  }

  public playStumble() {
    this.playNoise(0.22, 0.12, 240);
    this.playTone(140, 0.24, 'sawtooth', 0.09, 48);
  }

  public playShieldBreak() {
    this.playNoise(0.24, 0.09, 2600);
    this.playTone(620, 0.2, 'triangle', 0.07, 180);
  }

  public playAlarm() {
    this.playTone(220, 0.65, 'sawtooth', 0.08, 196);
    this.playTone(311, 0.65, 'square', 0.04, 277, 0.12);
  }

  public playEladWarn() {
    this.playTone(170, 0.22, 'sawtooth', 0.065, 115);
    this.playTone(220, 0.18, 'triangle', 0.05, 130, 0.12);
  }

  public playCaught() {
    this.stopMusic();
    [293.66, 261.63, 220, 146.83].forEach((f, i) =>
      this.playTone(f, 0.34, 'sawtooth', 0.08, f * 0.85, i * 0.13),
    );
    this.playNoise(0.32, 0.1, 300);
  }

  public playUpgrade() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.playTone(f, 0.22, 'sine', 0.065, undefined, i * 0.05),
    );
  }

  public playClick() {
    this.playTone(620, 0.06, 'sine', 0.04, 480);
  }

  public dispose() {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const eggplantSound = new EggplantSoundEngine();
