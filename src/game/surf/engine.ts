import { onOranSurfboardLoaded, SURFBOARD_MAP } from './boards';
import { surfSound } from './soundEngine';
import { drawAnimatedSurfer, preloadOranSurfAssets } from './spriteRenderer';
import {
  SURF_MODES,
  SURF_TRICKS,
  type SurfAvatarProfile,
  type SurfboardDef,
  type SurfboardId,
  type SurferAnimState,
  type SurfHudSnapshot,
  type SurfMode,
  type SurfRunResult,
  type TrickId,
} from './types';

interface WaterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'drop' | 'foam' | 'sparkle' | 'ring';
}

interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface SeaStar {
  id: number;
  x: number; // world X relative to camera
  heightOffset: number; // pixels above wave surface
  collected: boolean;
  bobPhase: number;
  isGolden: boolean;
}

interface HazardObj {
  id: number;
  x: number;
  kind: 'buoy' | 'log';
  width: number;
  height: number;
  hit: boolean;
  passed: boolean;
  bobPhase: number;
}

interface SurfEngineCallbacks {
  onHudUpdate: (hud: SurfHudSnapshot) => void;
  onRunComplete: (result: SurfRunResult) => void;
}

const DAY_BG_SRC = '/src/assets/images/surf_ocean_horizon_bg_1798464253072.jpg';
const SUNSET_BG_SRC = '/src/assets/images/surf_sunset_horizon_bg_1798464255250.jpg';

const GRAVITY = 1280;
const BASE_JUMP_VEL = 590;
const MAX_CHARGE_TIME = 0.55;
const COMBO_WINDOW_SEC = 4.2;

export class SurfGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: SurfEngineCallbacks;

  private dayBg = new Image();
  private sunsetBg = new Image();
  private dayReady = false;
  private sunsetReady = false;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private rafId = 0;
  private lastTs = 0;
  private hudEmitAccum = 0;

  private mode: SurfMode = 'normal';
  private board: SurfboardDef = SURFBOARD_MAP.classic_teal;
  private avatar: SurfAvatarProfile;
  private bestScoreForMode = 0;

  private running = false;
  private paused = false;
  private finished = false;
  private pageVisible = true;
  private reduceMotion = false;

  // Input flags (supports keyboard + on-screen touch/click buttons)
  private inputLeft = false;
  private inputRight = false;
  private inputJumpHeld = false;
  private queuedTrick: TrickId | null = null;
  private jumpWasPressed = false;

  // World & time state
  private timeSec = 0;
  private worldScroll = 0;
  private elapsedSec = 0;
  private distanceM = 0;
  private score = 0;
  private lives = 3;
  private maxLives = 3;
  private speed = 340;
  private screenShake = 0;
  private celebratingTimer = 0;

  // Player physics state (screen X in [0.16..0.68] of viewport width)
  private playerScreenFrac = 0.30;
  private playerY = 400;
  private playerVy = 0;
  private inAir = false;
  private airStartHeight = 0;
  private peakAirHeight = 0;
  private isHighWaveJump = false;
  private chargeTime = 0;
  private isCharging = false;

  // Trick & combo state
  private animState: SurferAnimState = 'idle';
  private animTime = 0;
  private activeTrick: {
    id: TrickId;
    elapsed: number;
    duration: number;
    done: boolean;
  } | null = null;
  private tricksInCurrentAir: TrickId[] = [];
  private trickBreakdown: Record<TrickId, number> = {
    frontflip: 0,
    backflip: 0,
    spin: 0,
    grab: 0,
  };
  private tricksLanded = 0;
  private perfectLandings = 0;
  private highWaveJumps = 0;
  private wipeouts = 0;
  private starsCollected = 0;

  private comboCount = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;
  private maxCombo = 0;
  private pendingAirPoints = 0;

  private stability = 100;
  private wipeoutTimer = 0;
  private recoverTimer = 0;
  private landAbsorbTimer = 0;
  private invulnTimer = 0;
  private lastLandingLabel: string | null = null;
  private landingLabelTimer = 0;
  private hintText: string | null = null;
  private inTube = false;
  private tubeAccumSec = 0;

  // Spawners & entities
  private stars: SeaStar[] = [];
  private hazards: HazardObj[] = [];
  private particles: WaterParticle[] = [];
  private callouts: FloatingCallout[] = [];
  private nextEntityId = 1;
  private nextStarScroll = 240;
  private nextHazardScroll = 980;
  private sprayAccum = 0;
  private birds = Array.from({ length: 5 }, (_, i) => ({
    x: i * 0.23,
    y: 0.14 + (i % 3) * 0.055,
    speed: 0.025 + (i % 3) * 0.011,
    phase: i * 1.4,
    scale: 0.8 + (i % 3) * 0.22,
  }));

  private ro: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    avatar: SurfAvatarProfile,
    callbacks: SurfEngineCallbacks,
    reduceMotion = false,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.avatar = avatar;
    this.callbacks = callbacks;
    this.reduceMotion = reduceMotion;

    this.dayBg.onload = () => {
      this.dayReady = true;
      if (!this.running) this.render();
    };
    this.dayBg.src = DAY_BG_SRC;

    this.sunsetBg.onload = () => {
      this.sunsetReady = true;
      if (!this.running) this.render();
    };
    this.sunsetBg.src = SUNSET_BG_SRC;

    preloadOranSurfAssets();
    onOranSurfboardLoaded(() => {
      if (!this.running) this.render();
    });

    this.handleResize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.handleResize());
      this.ro.observe(canvas);
    }

    document.addEventListener('visibilitychange', this.onVisibilityChange);
    // Paint one crisp live background frame immediately
    this.resetWorldState('normal', 'classic_teal', 0);
    this.render();
  }

  private onVisibilityChange = (): void => {
    this.pageVisible = !document.hidden;
    if (this.pageVisible && this.running && !this.paused && !this.rafId) {
      this.lastTs = performance.now();
      this.rafId = window.requestAnimationFrame(this.loop);
    } else if (!this.pageVisible && this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  };

  public handleResize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(1.75, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (!this.running) this.render();
  }

  public setReduceMotion(val: boolean): void {
    this.reduceMotion = val;
  }

  public setAvatar(avatar: SurfAvatarProfile): void {
    this.avatar = avatar;
    if (!this.running) this.render();
  }

  public startRun(mode: SurfMode, boardId: SurfboardId, bestScoreForMode: number): void {
    surfSound.unlock();
    this.resetWorldState(mode, boardId, bestScoreForMode);
    this.running = true;
    this.paused = false;
    this.finished = false;
    surfSound.startAmbience(mode === 'advanced');
    this.lastTs = performance.now();
    this.emitHud();
    if (!this.rafId) {
      this.rafId = window.requestAnimationFrame(this.loop);
    }
  }

  public setPaused(paused: boolean): void {
    if (!this.running || this.finished) return;
    this.paused = paused;
    surfSound.setPaused(paused);
    if (paused) {
      this.inputLeft = false;
      this.inputRight = false;
      this.inputJumpHeld = false;
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      this.render();
    } else {
      this.lastTs = performance.now();
      if (!this.rafId) {
        this.rafId = window.requestAnimationFrame(this.loop);
      }
    }
  }

  public finishEarly(): void {
    if (!this.running || this.finished) return;
    this.completeRun(true);
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    surfSound.stopAll();
  }

  public dispose(): void {
    this.stop();
    this.ro?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  // ---------- INPUT API ----------
  public setControl(control: 'left' | 'right' | 'jump', down: boolean): void {
    if (control === 'left') this.inputLeft = down;
    else if (control === 'right') this.inputRight = down;
    else if (control === 'jump') {
      if (down && !this.inputJumpHeld) {
        this.jumpWasPressed = true;
      }
      this.inputJumpHeld = down;
    }
  }

  public triggerTrick(trick: TrickId): void {
    if (!this.running || this.paused || this.finished) return;
    if (!this.inAir || this.wipeoutTimer > 0 || this.recoverTimer > 0) {
      // Friendly hint if player taps trick on the water
      this.pushCallout(
        this.getPlayerX(),
        this.playerY - 102,
        'קפוץ קודם!',
        undefined,
        '#FEF08A',
        '#0F172A',
        0.92,
      );
      return;
    }
    this.queuedTrick = trick;
  }

  public resetWorldState(mode: SurfMode, boardId: SurfboardId, bestScoreForMode: number): void {
    const cfg = SURF_MODES[mode];
    this.mode = mode;
    this.board = SURFBOARD_MAP[boardId] || SURFBOARD_MAP.classic_teal;
    this.bestScoreForMode = bestScoreForMode;

    this.timeSec = 0;
    this.worldScroll = 0;
    this.elapsedSec = 0;
    this.distanceM = 0;
    this.score = 0;
    this.maxLives = cfg.maxLives;
    this.lives = cfg.maxLives;
    this.speed = cfg.baseSpeed * this.board.speedBonus;
    this.screenShake = 0;
    this.celebratingTimer = 0;

    this.playerScreenFrac = 0.28;
    const baseY = this.sampleWaveY(this.playerScreenFrac * this.width);
    this.playerY = baseY;
    this.playerVy = 0;
    this.inAir = false;
    this.airStartHeight = 0;
    this.peakAirHeight = 0;
    this.isHighWaveJump = false;
    this.chargeTime = 0;
    this.isCharging = false;

    this.animState = 'idle';
    this.animTime = 0;
    this.activeTrick = null;
    this.tricksInCurrentAir = [];
    this.trickBreakdown = { frontflip: 0, backflip: 0, spin: 0, grab: 0 };
    this.tricksLanded = 0;
    this.perfectLandings = 0;
    this.highWaveJumps = 0;
    this.wipeouts = 0;
    this.starsCollected = 0;

    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.pendingAirPoints = 0;

    this.stability = 100;
    this.wipeoutTimer = 0;
    this.recoverTimer = 0;
    this.landAbsorbTimer = 0;
    this.invulnTimer = 0;
    this.lastLandingLabel = null;
    this.landingLabelTimer = 0;
    this.inTube = false;
    this.tubeAccumSec = 0;
    this.hintText =
      mode === 'practice'
        ? 'החזק רווח/↑ כדי להתכופף ולקפוץ, ובאוויר לחץ Z/X/C/V לתרגילים!'
        : null;

    this.stars = [];
    this.hazards = [];
    this.particles = [];
    this.callouts = [];
    this.nextStarScroll = 260;
    this.nextHazardScroll = mode === 'advanced' ? 880 : 1120;
    this.inputLeft = false;
    this.inputRight = false;
    this.inputJumpHeld = false;
    this.queuedTrick = null;
    this.jumpWasPressed = false;
  }

  private getPlayerX(): number {
    return this.width * this.playerScreenFrac;
  }

  /**
   * Continuous travelling ocean wave height field.
   * Escalates gently with elapsed run time and game mode waveScale.
   */
  private sampleWaveY(screenX: number, scrollOverride?: number): number {
    const cfg = SURF_MODES[this.mode];
    const progressBoost = 1 + Math.min(0.45, this.elapsedSec / 95);
    const scale = cfg.waveScale * progressBoost;
    const scroll = scrollOverride ?? this.worldScroll;
    const wx = screenX + scroll;

    const baseLine = this.height * 0.72;
    // Broad rolling swell
    const swell1 = Math.sin(wx * 0.0052 - this.timeSec * 0.65) * 44 * scale;
    // Secondary harmonic crest for steeper ramps & troughs
    const swell2 = Math.sin(wx * 0.0114 + this.timeSec * 0.9) * 20 * scale;
    // Periodic dramatic ramp / barrel wave packet!
    const packet = Math.pow(Math.max(0, Math.sin(wx * 0.0021 - 0.5)), 4) * 58 * scale;
    // Delicate surface chop
    const chop = Math.sin(wx * 0.029 - this.timeSec * 2.1) * 4.5;

    return baseLine - (swell1 + swell2 + packet + chop);
  }

  private sampleWaveSlope(screenX: number): number {
    const d = 14;
    const yL = this.sampleWaveY(screenX - d);
    const yR = this.sampleWaveY(screenX + d);
    return Math.atan2(yR - yL, d * 2);
  }

  private isBarrelWaveAt(screenX: number): boolean {
    const wx = screenX + this.worldScroll;
    return Math.pow(Math.max(0, Math.sin(wx * 0.0021 - 0.5)), 4) > 0.62;
  }

  private loop = (ts: number): void => {
    if (!this.running || this.paused || !this.pageVisible) {
      this.rafId = 0;
      return;
    }
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.update(dt);
    this.render();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const cfg = SURF_MODES[this.mode];
    this.timeSec += dt;
    this.animTime += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.landingLabelTimer > 0) {
      this.landingLabelTimer -= dt;
      if (this.landingLabelTimer <= 0) this.lastLandingLabel = null;
    }
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    // Celebratory ending hop before showing Results overlay
    if (this.finished) {
      this.celebratingTimer += dt;
      this.animState = 'celebrate';
      this.updateParticles(dt);
      this.updateCallouts(dt);
      if (this.celebratingTimer >= 1.15) {
        this.running = false;
        surfSound.stopAll();
        this.callbacks.onRunComplete(this.buildResult(true));
      }
      return;
    }

    this.elapsedSec += dt;

    // Time limit check for Challenge modes
    if (cfg.durationSec > 0 && this.elapsedSec >= cfg.durationSec) {
      this.completeRun(true);
      return;
    }

    // Dynamic combo window decay (pauses while airborne so players can chain huge combos!)
    if (!this.inAir && this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1;
        this.comboTimer = 0;
      }
    }

    // Smooth wave difficulty speed ramp
    const targetCruise = cfg.baseSpeed * this.board.speedBonus * (1 + Math.min(0.42, this.elapsedSec / 110));
    if (this.wipeoutTimer > 0) {
      this.speed += (targetCruise * 0.25 - this.speed) * Math.min(1, dt * 4);
    } else if (this.inputRight && !this.inAir) {
      this.speed += (targetCruise * 1.38 - this.speed) * Math.min(1, dt * 4.5);
      this.playerScreenFrac = Math.min(0.56, this.playerScreenFrac + dt * 0.22);
      surfSound.carve();
    } else if (this.inputLeft && !this.inAir) {
      this.speed += (targetCruise * 0.72 - this.speed) * Math.min(1, dt * 4.2);
      this.playerScreenFrac = Math.max(0.18, this.playerScreenFrac - dt * 0.22);
      surfSound.carve();
    } else {
      this.speed += (targetCruise - this.speed) * Math.min(1, dt * 2.2);
      // Gentle drift back to sweet-spot screen lane
      this.playerScreenFrac += (0.30 - this.playerScreenFrac) * Math.min(1, dt * 0.55);
    }

    this.worldScroll += this.speed * dt;
    this.distanceM += (this.speed * dt) / 28;
    if (this.wipeoutTimer <= 0 && !this.inAir) {
      // Gentle continuous surfing distance score
      this.score += Math.round(dt * 12 * (this.comboMultiplier));
    }

    const px = this.getPlayerX();
    const waveY = this.sampleWaveY(px);
    const slope = this.sampleWaveSlope(px);
    const waveHeightNorm = Math.max(0, Math.min(1, (this.height * 0.78 - waveY) / 150));

    surfSound.updateWaveSwell(waveHeightNorm, Math.min(1, this.speed / 550), this.inAir);

    // Hint fading in Practice mode
    if (this.mode === 'practice' && this.tricksLanded >= 2) {
      this.hintText = 'נסה לשלב 2 תרגילים בקפיצה אחת כדי לבנות קומבו!';
    }

    // Handle Wipeout & Recovery timers
    if (this.wipeoutTimer > 0) {
      this.wipeoutTimer -= dt;
      this.animState = 'wipeout';
      this.playerY = waveY + 6;
      if (this.wipeoutTimer <= 0) {
        if (this.mode !== 'practice' && this.lives <= 0) {
          this.completeRun(false);
          return;
        }
        this.recoverTimer = 1.05;
        this.stability = 88;
        this.invulnTimer = 1.6;
        surfSound.recover();
      }
      this.updateEntities(dt, px);
      this.updateParticles(dt);
      this.updateCallouts(dt);
      return;
    }

    if (this.recoverTimer > 0) {
      this.recoverTimer -= dt;
      this.animState = 'recover';
      this.playerY = waveY;
      if (this.recoverTimer <= 0) {
        this.animState = 'idle';
      }
      this.updateEntities(dt, px);
      this.updateParticles(dt);
      this.updateCallouts(dt);
      return;
    }

    if (this.landAbsorbTimer > 0) {
      this.landAbsorbTimer -= dt;
    }

    // Jump Charge & Launch Logic
    if (!this.inAir) {
      this.inTube = this.isBarrelWaveAt(px) && !this.isCharging && this.landAbsorbTimer <= 0;
      if (this.inTube) {
        this.tubeAccumSec += dt;
        this.score += Math.round(dt * 42 * this.comboMultiplier);
        if (this.tubeAccumSec >= 1.2) {
          this.tubeAccumSec = 0;
          this.pushCallout(px, waveY - 115, 'בתוך הצינור! +100', undefined, '#67E8F9', '#083344', 1.05);
          this.score += 100 * this.comboMultiplier;
          surfSound.collectStar(this.comboCount);
        }
      } else {
        this.tubeAccumSec = 0;
      }

      if (this.inputJumpHeld) {
        if (!this.isCharging) {
          this.isCharging = true;
          this.chargeTime = 0;
          surfSound.crouch();
        }
        this.chargeTime = Math.min(MAX_CHARGE_TIME, this.chargeTime + dt);
      } else if (this.isCharging || this.jumpWasPressed) {
        const chargeRatio = this.isCharging ? Math.min(1, this.chargeTime / MAX_CHARGE_TIME) : 0.28;
        this.isCharging = false;
        this.jumpWasPressed = false;
        this.launchJump(px, waveY, slope, chargeRatio, waveHeightNorm);
      }
    }
    this.jumpWasPressed = false;

    // Physics when riding wave vs airborne
    if (!this.inAir) {
      this.playerY = waveY;

      // Dynamic balance physics! Steep faces & sharp carving challenge player stability
      const steepness = Math.abs(slope);
      const carvingDrain = (this.inputLeft || this.inputRight ? 4.5 : 0) + steepness * 16;
      const counterBalance =
        (slope < -0.18 && this.inputRight) || (slope > 0.18 && this.inputLeft) ? 18 : 0;
      const calmRecover = steepness < 0.22 && !this.inputLeft && !this.inputRight ? 16 : 5;
      const stabDelta = (calmRecover + counterBalance - carvingDrain / this.board.stabilityBonus) * dt;
      this.stability = Math.max(0, Math.min(100, this.stability + stabDelta));

      if (this.stability < 34) {
        surfSound.wobble();
      }
      if (this.stability <= 0) {
        this.triggerWipeout(px, waveY, 'איבדת שיווי משקל!');
        return;
      }

      // Continuous carving wake & spray droplets
      this.sprayAccum += dt * (this.speed / 280) * (this.inputLeft || this.inputRight ? 2.4 : 1.0);
      while (this.sprayAccum >= 0.032) {
        this.sprayAccum -= 0.032;
        this.spawnWakeSpray(px - 42, waveY + 4, this.inputLeft || this.inputRight);
      }

      // Set authentic surface animation state
      if (this.isCharging) {
        this.animState = 'crouch';
      } else if (this.landAbsorbTimer > 0) {
        this.animState = 'land_absorb';
      } else if (this.stability < 34) {
        this.animState = 'wobble';
      } else if (this.inputLeft) {
        this.animState = 'lean_left';
      } else if (this.inputRight) {
        this.animState = 'lean_right';
      } else if (this.inTube) {
        this.animState = 'tube_ride';
      } else {
        this.animState = 'idle';
      }
    } else {
      // Airborne gravity & mid-air control!
      this.inTube = false;
      if (this.inputRight) {
        this.playerScreenFrac = Math.min(0.62, this.playerScreenFrac + dt * 0.14);
      } else if (this.inputLeft) {
        this.playerScreenFrac = Math.max(0.16, this.playerScreenFrac - dt * 0.14);
      }

      this.playerVy += GRAVITY * dt;
      this.playerY += this.playerVy * dt;

      const curHeight = Math.max(0, waveY - this.playerY);
      if (curHeight > this.peakAirHeight) this.peakAirHeight = curHeight;

      // Start queued trick when player has enough clearance
      if (this.queuedTrick && !this.activeTrick) {
        const def = SURF_TRICKS[this.queuedTrick];
        if (curHeight >= def.minAirHeight) {
          this.activeTrick = {
            id: def.id,
            elapsed: 0,
            duration: def.durationSec / Math.max(0.95, this.board.speedBonus),
            done: false,
          };
          this.queuedTrick = null;
          this.animTime = 0;
          surfSound.trick(def.id);
          this.pushCallout(
            px,
            this.playerY - 108,
            def.name,
            `+${def.points}`,
            '#FEF08A',
            '#0F2B46',
            1.02,
          );
        }
      }

      // Advance active trick frame-by-frame
      if (this.activeTrick) {
        this.activeTrick.elapsed += dt;
        const def = SURF_TRICKS[this.activeTrick.id];
        this.animState = def.animState;
        if (this.activeTrick.elapsed >= this.activeTrick.duration) {
          const trickId = this.activeTrick.id;
          const varietyBonus = this.tricksInCurrentAir.includes(trickId) ? 0.72 : 1.0;
          const pts = Math.round(def.points * varietyBonus * this.board.trickScoreMult);
          this.pendingAirPoints += pts;
          this.tricksInCurrentAir.push(trickId);
          this.trickBreakdown[trickId] += 1;
          this.activeTrick = null;
          this.animState = 'jump_apex';
          this.spawnSparkles(px, this.playerY - 28, '#FEF08A', 7);
        }
      } else {
        this.animState = this.playerVy < -90 ? 'jump_launch' : 'jump_apex';
      }

      // Aurora / Crystal board magic airborne trail!
      if (this.board.sparkleTrail && !this.reduceMotion && Math.random() < 0.55) {
        this.particles.push({
          x: px - 22 + (Math.random() - 0.5) * 20,
          y: this.playerY + (Math.random() - 0.5) * 14,
          vx: -90 - Math.random() * 50,
          vy: (Math.random() - 0.5) * 40,
          size: 4 + Math.random() * 4,
          life: 0,
          maxLife: 0.48,
          color: this.board.id === 'aurora_legend' ? (Math.random() > 0.5 ? '#2DD4BF' : '#F0ABFC') : '#67E8F9',
          kind: 'sparkle',
        });
      }

      // Landing Detection!
      if (this.playerY >= waveY && this.playerVy >= 0) {
        this.handleLanding(px, waveY, slope);
      }
    }

    this.updateEntities(dt, px);
    this.updateParticles(dt);
    this.updateCallouts(dt);
  }

  private launchJump(
    px: number,
    waveY: number,
    slope: number,
    chargeRatio: number,
    waveHeightNorm: number,
  ): void {
    // Rising ramp wave gives natural club-penguin-style big air boost!
    const rampBoost = slope < -0.14 ? 1.24 : 1.0;
    const boost = BASE_JUMP_VEL * (0.76 + chargeRatio * 0.46) * rampBoost * this.board.jumpBonus;
    this.playerVy = -boost;
    this.inAir = true;
    this.airStartHeight = waveY;
    this.peakAirHeight = 0;
    this.pendingAirPoints = 0;
    this.tricksInCurrentAir = [];
    this.activeTrick = null;
    this.isHighWaveJump = waveHeightNorm >= 0.46 && chargeRatio >= 0.45;
    this.animState = 'jump_launch';
    this.animTime = 0;
    this.hintText = this.mode === 'practice' && this.tricksLanded < 2 ? 'עכשיו לחץ Z / X / C / V באוויר!' : this.hintText;

    surfSound.jump(this.isHighWaveJump);
    this.spawnSplashBurst(px, waveY, this.isHighWaveJump ? 22 : 14, this.isHighWaveJump ? 1.3 : 1.0);

    if (this.isHighWaveJump) {
      this.highWaveJumps += 1;
      this.pendingAirPoints += 160;
      this.pushCallout(px, waveY - 110, 'קפיצת גל ענק!', '+160', '#38BDF8', '#082F49', 1.15);
    }
  }

  private handleLanding(px: number, waveY: number, slope: number): void {
    this.playerY = waveY;
    this.playerVy = 0;
    this.inAir = false;
    this.queuedTrick = null;
    this.landAbsorbTimer = 0.24;

    // If player lands mid-flip / incomplete trick -> genuine wipeout!
    if (this.activeTrick) {
      const pctDone = this.activeTrick.elapsed / this.activeTrick.duration;
      if (pctDone < 0.72) {
        this.activeTrick = null;
        this.triggerWipeout(px, waveY, 'נפילה באמצע תרגיל!');
        return;
      }
      // Late near-complete trick still lands cleanly as sketchy/clean!
      const def = SURF_TRICKS[this.activeTrick.id];
      this.pendingAirPoints += Math.round(def.points * 0.85 * this.board.trickScoreMult);
      this.tricksInCurrentAir.push(def.id);
      this.trickBreakdown[def.id] += 1;
      this.activeTrick = null;
    }

    const landedTricks = this.tricksInCurrentAir.length;
    const matchedSlope = Math.abs(slope) < 0.34;
    const quality: 'perfect' | 'clean' | 'sketchy' =
      landedTricks > 0 && matchedSlope && this.stability >= 32
        ? 'perfect'
        : landedTricks > 0 && Math.abs(slope) < 0.52
          ? 'clean'
          : Math.abs(slope) >= 0.52
            ? 'sketchy'
            : 'clean';

    // Score & Combo calculation
    if (landedTricks > 0 || this.isHighWaveJump) {
      this.tricksLanded += landedTricks;
      this.comboCount += Math.max(1, landedTricks);
      this.comboMultiplier = Math.min(8, 1 + Math.floor(this.comboCount * 0.55));
      this.comboTimer = COMBO_WINDOW_SEC;
      if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;

      const airBonus = Math.round(this.peakAirHeight * 0.7);
      const qMult = quality === 'perfect' ? 1.5 : quality === 'clean' ? 1.2 : 0.9;
      const totalPts = Math.round((this.pendingAirPoints + airBonus) * qMult * this.comboMultiplier);
      this.score += totalPts;

      if (quality === 'perfect') {
        this.perfectLandings += 1;
        this.stability = Math.min(100, this.stability + 26);
        this.speed += 52;
        this.lastLandingLabel = 'נחיתה מושלמת!';
        this.pushCallout(
          px,
          waveY - 122,
          `מושלם! +${totalPts}`,
          this.comboCount >= 2 ? `קומבו x${this.comboMultiplier}` : undefined,
          '#FEF08A',
          '#713F12',
          1.22,
        );
        this.spawnSparkles(px, waveY - 12, '#FEF08A', 16);
      } else if (quality === 'clean') {
        this.stability = Math.min(100, this.stability + 10);
        this.lastLandingLabel = 'נחיתה נקייה!';
        this.pushCallout(px, waveY - 110, `נקי! +${totalPts}`, undefined, '#67E8F9', '#083344', 1.05);
      } else {
        this.stability = Math.max(12, this.stability - 22);
        this.lastLandingLabel = 'רעד קל';
        this.pushCallout(px, waveY - 104, `זהירות! +${totalPts}`, undefined, '#FDBA74', '#431407', 0.96);
      }
      this.landingLabelTimer = 1.4;
    } else if (this.peakAirHeight > 50) {
      const hopPts = Math.round(this.peakAirHeight * 0.4);
      this.score += hopPts;
      this.stability = Math.min(100, this.stability + 6);
    }

    this.pendingAirPoints = 0;
    this.isHighWaveJump = false;
    this.airStartHeight = waveY;
    this.peakAirHeight = 0;

    surfSound.land(quality, this.comboCount);
    this.spawnSplashBurst(px, waveY, landedTricks > 0 ? 24 : 15, quality === 'perfect' ? 1.25 : 1.0);
    if (quality === 'perfect') this.screenShake = 5;
  }

  private triggerWipeout(px: number, waveY: number, reason: string): void {
    this.wipeoutTimer = 1.25;
    this.activeTrick = null;
    this.queuedTrick = null;
    this.inAir = false;
    this.isCharging = false;
    this.pendingAirPoints = 0;
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.wipeouts += 1;
    this.screenShake = 13;
    if (this.mode !== 'practice') {
      this.lives = Math.max(0, this.lives - 1);
    }
    this.lastLandingLabel = reason;
    this.landingLabelTimer = 1.8;
    surfSound.wipeout();
    this.spawnSplashBurst(px, waveY, 34, 1.65);
    this.pushCallout(px, waveY - 108, 'ווייפאאוט!', reason, '#FCA5A5', '#450A0A', 1.25);
  }

  private updateEntities(dt: number, px: number): void {
    const cfg = SURF_MODES[this.mode];

    // Spawn collectible sea stars along wave crests & sky jump arcs
    while (this.worldScroll + this.width + 260 > this.nextStarScroll) {
      const highArc = Math.random() < 0.42;
      const count = highArc ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        this.stars.push({
          id: this.nextEntityId++,
          x: this.nextStarScroll + i * 76,
          heightOffset: highArc ? 128 + (i === 1 ? 56 : 0) : 44 + (i % 2) * 18,
          collected: false,
          bobPhase: Math.random() * Math.PI * 2,
          isGolden: highArc && i === 1,
        });
      }
      this.nextStarScroll += 420 + Math.random() * 280;
    }

    // Spawn floating buoys / driftwood obstacles in challenge modes
    if (cfg.hazardRate > 0) {
      while (this.worldScroll + this.width + 320 > this.nextHazardScroll) {
        const isBuoy = Math.random() < 0.55;
        this.hazards.push({
          id: this.nextEntityId++,
          x: this.nextHazardScroll,
          kind: isBuoy ? 'buoy' : 'log',
          width: isBuoy ? 38 : 66,
          height: isBuoy ? 56 : 26,
          hit: false,
          passed: false,
          bobPhase: Math.random() * Math.PI * 2,
        });
        const gap = Math.max(460, 1080 - this.elapsedSec * 4.5) / cfg.hazardRate;
        this.nextHazardScroll += gap + Math.random() * 340;
      }
    }

    // Update collectibles & collision
    for (const s of this.stars) {
      if (s.collected) continue;
      const sx = s.x - this.worldScroll;
      const sy = this.sampleWaveY(sx) - s.heightOffset + Math.sin(this.timeSec * 3.5 + s.bobPhase) * 8;
      if (Math.hypot(sx - px, sy - (this.playerY - 34)) < 54) {
        s.collected = true;
        this.starsCollected += 1;
        const pts = (s.isGolden ? 150 : 60) * this.comboMultiplier;
        this.score += pts;
        this.stability = Math.min(100, this.stability + 5);
        this.comboTimer = Math.max(this.comboTimer, COMBO_WINDOW_SEC * 0.75);
        surfSound.collectStar(this.comboCount);
        this.spawnSparkles(sx, sy, s.isGolden ? '#FDE047' : '#67E8F9', 10);
        this.pushCallout(
          sx,
          sy - 20,
          s.isGolden ? `כוכב זהב! +${pts}` : `+${pts}`,
          undefined,
          s.isGolden ? '#FEF08A' : '#A5F3FC',
          '#0F172A',
          0.95,
        );
      }
    }
    this.stars = this.stars.filter((s) => !s.collected && s.x - this.worldScroll > -120);

    // Update obstacles & collision
    for (const h of this.hazards) {
      const hx = h.x - this.worldScroll;
      const hy = this.sampleWaveY(hx) + Math.sin(this.timeSec * 4 + h.bobPhase) * 3;
      const dx = Math.abs(hx - px);
      const boardBottom = this.playerY + 4;
      const hurdleTop = hy - h.height + 12;

      if (!h.hit && this.wipeoutTimer <= 0 && this.recoverTimer <= 0 && this.invulnTimer <= 0) {
        if (dx < h.width * 0.45 + 26 && boardBottom > hurdleTop) {
          h.hit = true;
          this.triggerWipeout(px, this.sampleWaveY(px), h.kind === 'buoy' ? 'התנגשת במצוף!' : 'פגעת בעץ צף!');
        }
      }
      if (!h.passed && !h.hit && hx < px - 38 && this.inAir) {
        h.passed = true;
        const pts = 90 * this.comboMultiplier;
        this.score += pts;
        this.pushCallout(px, this.playerY - 120, `עברת מכשול! +${pts}`, undefined, '#86EFAC', '#064E3B', 0.96);
        surfSound.collectStar(this.comboCount);
      }
    }
    this.hazards = this.hazards.filter((h) => h.x - this.worldScroll > -180);

    // Keep birds drifting gracefully
    for (const b of this.birds) {
      b.x += b.speed * dt;
      if (b.x > 1.15) b.x = -0.1;
    }
  }

  private spawnWakeSpray(x: number, y: number, intense: boolean): void {
    if (this.reduceMotion) return;
    const count = intense ? 3 : 1;
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: -160 - Math.random() * 140,
        vy: -35 - Math.random() * (intense ? 120 : 65),
        size: 3 + Math.random() * (intense ? 6 : 4),
        life: 0,
        maxLife: 0.35 + Math.random() * 0.28,
        color: Math.random() > 0.3 ? 'rgba(240,253,255,0.9)' : 'rgba(125,211,252,0.8)',
        kind: Math.random() > 0.45 ? 'drop' : 'foam',
      });
    }
  }

  private spawnSplashBurst(x: number, y: number, count: number, power = 1): void {
    if (this.reduceMotion) return;
    // Expanding concentric foam ring
    this.particles.push({
      x,
      y: y + 4,
      vx: -this.speed * 0.2,
      vy: 0,
      size: 16 * power,
      life: 0,
      maxLife: 0.48,
      color: 'rgba(240, 253, 255, 0.85)',
      kind: 'ring',
    });
    for (let i = 0; i < count; i += 1) {
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = (140 + Math.random() * 260) * power;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + 2,
        vx: Math.cos(ang) * spd - this.speed * 0.22,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 6.5 * Math.min(1.2, power),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color: Math.random() > 0.25 ? '#F0FDFF' : '#7DD3FC',
        kind: 'drop',
      });
    }
  }

  private spawnSparkles(x: number, y: number, color: string, count: number): void {
    if (this.reduceMotion) return;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 5 + Math.random() * 5,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.25,
        color,
        kind: 'sparkle',
      });
    }
  }

  private pushCallout(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string,
    stroke: string,
    scale = 1,
  ): void {
    this.callouts.push({
      x,
      y,
      vy: -68,
      text,
      subtext,
      color,
      stroke,
      life: 0,
      maxLife: 1.05,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life += dt;
      if (p.kind === 'ring') {
        p.x += p.vx * dt;
        p.size += dt * 155;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'drop') p.vy += 680 * dt;
        if (p.kind === 'foam') p.vy += 120 * dt;
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  private updateCallouts(dt: number): void {
    for (const c of this.callouts) {
      c.life += dt;
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.18, dt);
    }
    this.callouts = this.callouts.filter((c) => c.life < c.maxLife);
  }

  private completeRun(completedFullRun: boolean): void {
    this.finished = true;
    this.celebratingTimer = 0;
    const isNewBest = this.score > this.bestScoreForMode;
    surfSound.finishRun(isNewBest);
    this.spawnSparkles(this.getPlayerX(), this.playerY - 60, '#FEF08A', 28);
    this.pushCallout(
      this.getPlayerX(),
      this.playerY - 145,
      completedFullRun ? 'גלישה מדהימה!' : 'הגלישה הסתיימה',
      `${Math.round(this.score).toLocaleString('he-IL')} נק׳ = מטבעות!`,
      '#FEF08A',
      '#0F2B46',
      1.32,
    );
    this.emitHud();
  }

  private buildResult(completedFullRun: boolean): SurfRunResult {
    const rank: SurfRunResult['rank'] =
      this.score >= 5500 ? 'S' : this.score >= 3000 ? 'A' : this.score >= 1200 ? 'B' : 'C';
    return {
      mode: this.mode,
      score: Math.round(this.score),
      distanceM: Math.round(this.distanceM),
      elapsedSec: Math.round(this.elapsedSec),
      tricksLanded: this.tricksLanded,
      perfectLandings: this.perfectLandings,
      highWaveJumps: this.highWaveJumps,
      maxCombo: this.maxCombo,
      starsCollected: this.starsCollected,
      wipeouts: this.wipeouts,
      completedFullRun,
      rank,
      trickBreakdown: { ...this.trickBreakdown },
    };
  }

  private emitHud(): void {
    const cfg = SURF_MODES[this.mode];
    const px = this.getPlayerX();
    const waveY = this.sampleWaveY(px);
    const waveH = (this.height * 0.78 - waveY) / 140;
    const waveHeightLabel: SurfHudSnapshot['waveHeightLabel'] =
      waveH > 0.75 ? 'ענק' : waveH > 0.5 ? 'גבוה' : waveH > 0.28 ? 'בינוני' : 'רגוע';

    this.callbacks.onHudUpdate({
      score: Math.round(this.score),
      distanceM: Math.round(this.distanceM),
      timeRemainingSec: cfg.durationSec > 0 ? Math.max(0, Math.ceil(cfg.durationSec - this.elapsedSec)) : 0,
      elapsedSec: Math.floor(this.elapsedSec),
      comboCount: this.comboCount,
      comboMultiplier: this.comboMultiplier,
      comboTimerFrac: this.comboTimer / COMBO_WINDOW_SEC,
      stability: Math.round(this.stability),
      lives: this.lives,
      maxLives: this.maxLives,
      waveHeightLabel,
      speedKmh: Math.round(this.speed / 10.5),
      chargeFrac: this.isCharging ? Math.min(1, this.chargeTime / MAX_CHARGE_TIME) : 0,
      animState: this.animState,
      activeTrickLabel: this.activeTrick ? SURF_TRICKS[this.activeTrick.id].name : null,
      lastLandingLabel: this.lastLandingLabel,
      inAir: this.inAir,
      canTrick: this.inAir && !this.activeTrick && waveY - this.playerY >= 24,
      inTube: this.inTube,
      starsCollected: this.starsCollected,
      bestScoreForMode: Math.max(this.bestScoreForMode, Math.round(this.score)),
      mode: this.mode,
      hintText: this.hintText,
    });
  }

  // ---------- RENDER PIPELINE ----------
  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cfg = SURF_MODES[this.mode];
    const isSunset = cfg.theme === 'sunset';

    ctx.save();
    if (this.screenShake > 0.3 && !this.reduceMotion) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Illustrated Sky & Distant Tropical Islands Backdrop (slow parallax feel)
    const bgImg = isSunset ? this.sunsetBg : this.dayBg;
    const bgLoaded = isSunset ? this.sunsetReady : this.dayReady;
    if (bgLoaded) {
      const aspect = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight);
      const drawH = h * 0.72;
      const drawW = Math.max(w * 1.15, drawH * aspect);
      const panOffset = -((this.worldScroll * 0.04) % (drawW * 0.14));
      ctx.drawImage(bgImg, panOffset, 0, drawW, drawH);
      // Fill lower sky-horizon blend behind ocean waves
      const under = ctx.createLinearGradient(0, drawH - 36, 0, h);
      under.addColorStop(0, isSunset ? '#0D5E6A' : '#0EA5B7');
      under.addColorStop(1, isSunset ? '#072A40' : '#064E74');
      ctx.fillStyle = under;
      ctx.fillRect(0, drawH - 2, w, h - drawH + 4);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, isSunset ? '#FB7185' : '#38BDF8');
      sky.addColorStop(0.55, isSunset ? '#FDE68A' : '#7DD3FC');
      sky.addColorStop(1, '#0284C7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Animated Sun Glints & Soaring Seabirds
    this.drawSunReflections(ctx, w, h, isSunset);
    this.drawSeabirds(ctx, w, h, isSunset);

    // 3. Far Parallax Ocean Swell Layer
    this.drawBgWaveLayer(
      ctx,
      w,
      h,
      0.54,
      0.22,
      16,
      isSunset ? 'rgba(13, 98, 114, 0.78)' : 'rgba(6, 148, 162, 0.78)',
      isSunset ? 'rgba(254, 215, 170, 0.55)' : 'rgba(224, 242, 254, 0.55)',
      0.0045,
      1.1,
    );

    // 4. Mid Parallax Approaching Swell Layer with curling foam highlights
    this.drawBgWaveLayer(
      ctx,
      w,
      h,
      0.62,
      0.52,
      26,
      isSunset ? 'rgba(9, 108, 118, 0.88)' : 'rgba(2, 132, 199, 0.86)',
      isSunset ? 'rgba(255, 241, 200, 0.72)' : 'rgba(240, 253, 255, 0.76)',
      0.0068,
      2.3,
    );

    // 5. MAIN INTERACTIVE SURF WAVE (solid translucent emerald/turquoise face + curling barrel lip!)
    this.drawMainWave(ctx, w, h, isSunset);

    // 6. Collectible Sea Stars & Floating Obstacles (Buoys & Driftwood)
    this.drawCollectibles(ctx, w);
    this.drawHazards(ctx, w);

    // 7. Player Water Shadow + Grounded Contact Ripple on wave surface
    const px = this.getPlayerX();
    const waveY = this.sampleWaveY(px);
    const slope = this.sampleWaveSlope(px);
    const airH = Math.max(0, waveY - this.playerY);
    const shadowScale = Math.max(0.32, 1 - airH / 320);

    ctx.save();
    ctx.translate(px, waveY + 4);
    ctx.rotate(slope);
    ctx.fillStyle = `rgba(4, 47, 68, ${(0.34 * shadowScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 68 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 8. Charge Jump Spring Arc Indicator right beneath board while crouching
    if (this.isCharging && !this.inAir) {
      const q = Math.min(1, this.chargeTime / MAX_CHARGE_TIME);
      ctx.save();
      ctx.strokeStyle = q > 0.78 ? '#FEF08A' : '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, waveY + 2, 46 + q * 16, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    }

    // 9. FULLY ARTICULATED FRAME-BY-FRAME ANIMATED SURFER + SURFBOARD!
    const trickProgress = this.activeTrick
      ? Math.min(1, this.activeTrick.elapsed / this.activeTrick.duration)
      : this.animState === 'crouch'
        ? Math.min(1, this.chargeTime / MAX_CHARGE_TIME)
        : this.animState === 'wipeout'
          ? Math.max(0, Math.min(1, 1 - this.wipeoutTimer / 1.25))
          : this.animState === 'recover'
            ? Math.max(0, Math.min(1, 1 - this.recoverTimer / 1.05))
            : this.animState === 'land_absorb'
              ? Math.max(0, Math.min(1, 1 - this.landAbsorbTimer / 0.24))
              : (this.animTime * 1.35) % 1;

    // Gentle invulnerability flash after recovering from wipeout
    const blinkSkip = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0;
    if (!blinkSkip) {
      drawAnimatedSurfer(
        ctx,
        px,
        this.playerY,
        this.board,
        this.avatar,
        this.animState,
        trickProgress,
        slope,
        this.timeSec,
        Math.min(1.12, Math.max(0.86, h / 660)),
      );
    }

    // 10. Foreground Dynamic Water Splashes, Foam & Sparkles
    this.drawParticles(ctx);

    // 11. Fast Low Foreground Ocean Mist / Whitewater Lip for real depth & speed!
    this.drawForegroundFoam(ctx, w, h, isSunset);

    // 12. Crisp Floating Hebrew Score & Trick Callouts
    this.drawCallouts(ctx);

    ctx.restore();
  }

  private drawSunReflections(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isSunset: boolean,
  ): void {
    const sunX = isSunset ? w * 0.46 : w * 0.80;
    for (let i = 0; i < 10; i += 1) {
      const f = i / 9;
      const y = h * (0.48 + f * 0.14);
      const halfW = (24 + f * 96) * (0.7 + 0.3 * Math.sin(this.timeSec * 2.8 + i * 1.4));
      const sx = sunX + Math.sin(this.timeSec * 1.6 + i) * 18;
      ctx.fillStyle = isSunset
        ? `rgba(254, 240, 138, ${(0.28 - f * 0.12).toFixed(2)})`
        : `rgba(255, 255, 255, ${(0.34 - f * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.roundRect(sx - halfW, y, halfW * 2, 3.5 + f * 2.5, 4);
      ctx.fill();
    }
  }

  private drawSeabirds(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isSunset: boolean,
  ): void {
    ctx.strokeStyle = isSunset ? 'rgba(67, 20, 7, 0.72)' : 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const bx = b.x * w;
      const by = b.y * h + Math.sin(this.timeSec * 2.2 + b.phase) * 9;
      const flap = Math.sin(this.timeSec * 5.8 + b.phase) * 8 * b.scale;
      const span = 14 * b.scale;
      ctx.beginPath();
      ctx.moveTo(bx - span, by - flap);
      ctx.quadraticCurveTo(bx - span * 0.45, by - 7 * b.scale, bx, by);
      ctx.quadraticCurveTo(bx + span * 0.45, by - 7 * b.scale, bx + span, by - flap);
      ctx.stroke();
    }
  }

  private drawBgWaveLayer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    baseYFrac: number,
    parallax: number,
    amp: number,
    fillColor: string,
    crestColor: string,
    freq: number,
    phaseShift: number,
  ): void {
    const step = 28;
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wx = x + this.worldScroll * parallax;
      const y =
        h * baseYFrac +
        Math.sin(wx * freq + phaseShift - this.timeSec * 0.9) * amp +
        Math.cos(wx * freq * 1.9 + this.timeSec * 1.1) * (amp * 0.35);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(w + step, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Sunlit crest ribbon
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wx = x + this.worldScroll * parallax;
      const y =
        h * baseYFrac +
        Math.sin(wx * freq + phaseShift - this.timeSec * 0.9) * amp +
        Math.cos(wx * freq * 1.9 + this.timeSec * 1.1) * (amp * 0.35);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = crestColor;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  private drawMainWave(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isSunset: boolean,
  ): void {
    const step = 18;
    const pts: Array<[number, number]> = [];
    for (let x = -step; x <= w + step * 2; x += step) {
      pts.push([x, this.sampleWaveY(x)]);
    }

    // Translucent sunlit curling barrel lip ribbon rising behind steep wave packets
    ctx.beginPath();
    let startedBarrel = false;
    for (let i = 0; i < pts.length; i += 1) {
      const [x, y] = pts[i];
      if (this.isBarrelWaveAt(x)) {
        const crestH = 38 + Math.sin(this.timeSec * 6 + x * 0.04) * 5;
        if (!startedBarrel) {
          ctx.moveTo(x, y + 6);
          startedBarrel = true;
        }
        ctx.lineTo(x, y - crestH);
      } else if (startedBarrel) {
        ctx.lineTo(x, y + 6);
        startedBarrel = false;
      }
    }
    ctx.strokeStyle = isSunset ? 'rgba(45, 212, 191, 0.38)' : 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Rich comic-shaded ocean body
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(w + step * 2, h);
    ctx.lineTo(-step, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, h * 0.45, 0, h);
    if (isSunset) {
      grad.addColorStop(0, '#14B8A6');
      grad.addColorStop(0.28, '#0D9488');
      grad.addColorStop(0.65, '#0F4C5C');
      grad.addColorStop(1, '#082F49');
    } else {
      grad.addColorStop(0, '#22D3EE');
      grad.addColorStop(0.25, '#06B6D4');
      grad.addColorStop(0.62, '#0284C7');
      grad.addColorStop(1, '#0C4A6E');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle diagonal sunlit caustic stripes sliding inside the wave face!
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = isSunset ? 'rgba(254, 240, 138, 0.16)' : 'rgba(224, 242, 254, 0.22)';
    ctx.lineWidth = 14;
    const stripeSpacing = 130;
    const offset = -((this.worldScroll * 0.85) % stripeSpacing);
    for (let sx = offset - 200; sx < w + 260; sx += stripeSpacing) {
      ctx.beginPath();
      ctx.moveTo(sx, h * 0.35);
      ctx.quadraticCurveTo(sx - 55, h * 0.68, sx - 135, h + 10);
      ctx.stroke();
    }
    ctx.restore();

    // Thick inked comic foam edge along the breaking wave crest!
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#0B253A';
    ctx.lineWidth = 15;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#F0FDFF';
    ctx.lineWidth = 9.5;
    ctx.stroke();

    // Scalloped whitewater foam puffs along crest
    ctx.fillStyle = '#FFFFFF';
    const foamStep = 44;
    const fStart = -((this.worldScroll) % foamStep);
    for (let fx = fStart; fx < w + foamStep; fx += foamStep) {
      const fy = this.sampleWaveY(fx);
      const r = 6 + Math.sin(this.timeSec * 4.5 + fx * 0.08) * 2.5;
      ctx.beginPath();
      ctx.arc(fx, fy + 1, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCollectibles(ctx: CanvasRenderingContext2D, w: number): void {
    for (const s of this.stars) {
      const sx = s.x - this.worldScroll;
      if (sx < -60 || sx > w + 60) continue;
      const sy = this.sampleWaveY(sx) - s.heightOffset + Math.sin(this.timeSec * 3.5 + s.bobPhase) * 8;
      const r = s.isGolden ? 20 : 14;
      const spin = this.timeSec * (s.isGolden ? 2.6 : 1.8) + s.bobPhase;

      ctx.save();
      ctx.translate(sx, sy);

      // Soft radial glow
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
      glow.addColorStop(0, s.isGolden ? 'rgba(253,224,71,0.58)' : 'rgba(103,232,249,0.48)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(spin) * 0.25);
      ctx.fillStyle = s.isGolden ? '#FACC15' : '#67E8F9';
      ctx.strokeStyle = s.isGolden ? '#713F12' : '#0E7490';
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.46;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gloss dot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.25, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawHazards(ctx: CanvasRenderingContext2D, w: number): void {
    for (const h of this.hazards) {
      const hx = h.x - this.worldScroll;
      if (hx < -90 || hx > w + 90) continue;
      const hy = this.sampleWaveY(hx) + Math.sin(this.timeSec * 4 + h.bobPhase) * 3;
      const tilt = Math.sin(this.timeSec * 3.6 + h.bobPhase) * 0.12;

      ctx.save();
      ctx.translate(hx, hy + 4);
      ctx.rotate(tilt);

      if (h.kind === 'buoy') {
        // Classic striped red-and-white warning sea buoy
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#450A0A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-10, -42);
        ctx.lineTo(10, -42);
        ctx.lineTo(16, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-13, -24, 26, 10);
        ctx.strokeRect(-13, -24, 26, 10);

        // Beacon top light
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, -48, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Illustrated floating driftwood log
        ctx.fillStyle = '#92400E';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-34, -18, 68, 22, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.ellipse(-28, -7, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'sparkle') {
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        const s = p.size * (0.5 + a * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'foam' ? 1.15 : a * 0.9 + 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawForegroundFoam(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isSunset: boolean,
  ): void {
    const step = 34;
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wx = x + this.worldScroll * 1.45;
      const y = h * 0.94 + Math.sin(wx * 0.015 + this.timeSec * 3.2) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(w + step, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = isSunset ? 'rgba(255, 247, 237, 0.28)' : 'rgba(240, 253, 255, 0.34)';
    ctx.fill();
    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D): void {
    for (const c of this.callouts) {
      const t = c.life / c.maxLife;
      const alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.45 : 1.0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '900 24px "Rubik", "Heebo", system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = c.stroke;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = '800 15px "Rubik", "Heebo", system-ui, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(c.subtext, 0, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.subtext, 0, 24);
      }
      ctx.restore();
    }
  }
}
