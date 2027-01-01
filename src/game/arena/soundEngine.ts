import { getAudioSettings } from '../../lib/sound';
import type { WeaponId } from './types';

/**
 * Web Audio synthesizer for crisp Platform Fighter SFX:
 * weapon swings, meaty knockback hits, double-jump air puffs, wall jumps,
 * pickup chimes, dodge dashes, special blasts, KO ring-out explosions, and victory fanfare.
 */
class ArenaSoundEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    const prefs = getAudioSettings();
    if (prefs.muted || prefs.sfx <= 0.01) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private getVolume(mult = 1): number {
    const prefs = getAudioSettings();
    return prefs.muted ? 0 : Math.min(1, prefs.sfx * mult);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playWhoosh(weapon: WeaponId = 'unarmed'): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = weapon === 'hammer' ? 0.19 : weapon === 'spear' ? 0.13 : 0.11;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const startFreq = weapon === 'sword' ? 1650 : weapon === 'hammer' ? 480 : weapon === 'spear' ? 1350 : 920;
      const endFreq = weapon === 'sword' ? 520 : weapon === 'hammer' ? 160 : 320;
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.getVolume(weapon === 'hammer' ? 0.3 : 0.22), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    } catch {
      // Safe no-op
    }
  }

  public playHit(heavy = false, damagePercent = 0): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const highLaunch = damagePercent >= 90 || heavy;
      osc.type = highLaunch ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(highLaunch ? 240 : 195, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + (highLaunch ? 0.24 : 0.13));
      gain.gain.setValueAtTime(this.getVolume(highLaunch ? 0.42 : 0.28), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (highLaunch ? 0.26 : 0.14));
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (highLaunch ? 0.28 : 0.16));

      // High-percent metallic crunch ping (feels like Smash/Brawlhalla smash launch!)
      if (damagePercent >= 95 && heavy) {
        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'square';
        ping.frequency.setValueAtTime(760, now);
        ping.frequency.exponentialRampToValueAtTime(220, now + 0.16);
        pg.gain.setValueAtTime(this.getVolume(0.18), now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        ping.connect(pg).connect(ctx.destination);
        ping.start(now);
        ping.stop(now + 0.2);
      }
    } catch {
      // Safe no-op
    }
  }

  public playRingOut(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Explosive boom + sky sparkle
      const boom = ctx.createOscillator();
      const bg = ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(140, now);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.48);
      bg.gain.setValueAtTime(this.getVolume(0.45), now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      boom.connect(bg).connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 0.54);

      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(523.25, now + 0.05);
      chime.frequency.exponentialRampToValueAtTime(1046.5, now + 0.34);
      cg.gain.setValueAtTime(this.getVolume(0.24), now + 0.05);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      chime.connect(cg).connect(ctx.destination);
      chime.start(now + 0.05);
      chime.stop(now + 0.4);
    } catch {
      // Safe no-op
    }
  }

  public playPickup(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [440, 659.25, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(this.getVolume(0.22), t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    } catch {
      // Safe no-op
    }
  }

  public playBlock(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      gain.gain.setValueAtTime(this.getVolume(0.2), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {
      // Safe no-op
    }
  }

  public playDodge(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
      gain.gain.setValueAtTime(this.getVolume(0.18), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch {
      // Safe no-op
    }
  }

  public playJump(isAirJump = false): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isAirJump ? 'sine' : 'triangle';
      const base = isAirJump ? 320 : 190;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.15, now + 0.11);
      gain.gain.setValueAtTime(this.getVolume(0.16), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch {
      // Safe no-op
    }
  }

  public playSpecial(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [240, 360, 540, 720];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.035);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.34 + idx * 0.035);
        gain.gain.setValueAtTime(this.getVolume(0.17), now + idx * 0.035);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4 + idx * 0.035);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.035);
        osc.stop(now + 0.44 + idx * 0.035);
      });
    } catch {
      // Safe no-op
    }
  }

  public playBell(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [660, 990].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(this.getVolume(0.24), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    } catch {
      // Safe no-op
    }
  }

  public playResult(win: boolean): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = win ? [392, 523.25, 659.25, 783.99] : [330, 293.66, 220];
      notes.forEach((n, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = win ? 'triangle' : 'sawtooth';
        const t = now + idx * 0.11;
        osc.frequency.setValueAtTime(n, t);
        gain.gain.setValueAtTime(this.getVolume(win ? 0.24 : 0.16), t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    } catch {
      // Safe no-op
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}

export const arenaSound = new ArenaSoundEngine();
