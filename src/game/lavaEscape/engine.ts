import {
  getCachedLavaEscapeImages,
  PLATFORM_SPRITE_META,
  preloadLavaEscapeAssets,
  type LoadedLavaEscapeImages,
} from './assets';
import { lavaEscapeSound } from './soundEngine';
import type {
  FloatingText,
  Hazard,
  LavaEscapeAvatarPose,
  LavaEscapeHudSnapshot,
  LavaEscapeRunResult,
  Particle,
  Pickup,
  Platform,
  PlatformKind,
} from './types';

// World coordinate system (logical units inside the active volcano shaft)
const WORLD_W = 680;
const WALL_L = 44;
const WALL_R = WORLD_W - 44;
const PLAY_W = WALL_R - WALL_L;
const PIXELS_PER_METER = 38;

// Tuned vertical arcade platformer physics (apex = 760^2 / (2 * 1950) = 148.1 units)
const GRAVITY = 1950;
const MAX_FALL_SPEED = 940;
const JUMP_VEL = -760;
const DOUBLE_JUMP_VEL = -715;
const BOUNCE_VEL = -1140;
const MOVE_SPEED = 365;
const GROUND_ACCEL = 3200;
const AIR_ACCEL = 2500;
const GROUND_DECEL = 2900;
const AIR_DECEL = 1550;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.13;
const PLAYER_HALF_W = 20;

export interface LavaEscapeEngineCallbacks {
  onHudUpdate: (hud: LavaEscapeHudSnapshot) => void;
  onAvatarPose: (pose: LavaEscapeAvatarPose) => void;
  onGameOver: (result: LavaEscapeRunResult) => void;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getStageLabel(heightM: number): string {
  if (heightM < 25) return 'בסיס הלוע';
  if (heightM < 60) return 'מנהרות המגמה';
  if (heightM < 110) return 'אולם הקריסטלים';
  if (heightM < 170) return 'לב הר הגעש';
  return 'פסגת האש';
}

export class LavaEscapeGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: LavaEscapeEngineCallbacks;
  private images: LoadedLavaEscapeImages;
  private reduceMotion: boolean;
  private personalBestScore: number;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private running = false;
  private paused = false;
  private mode: 'idle' | 'countdown' | 'playing' | 'game_over' = 'idle';

  // Viewport geometry (CSS px)
  private viewW = 1280;
  private viewH = 720;
  private scale = 1;
  private shaftOffsetX = 0;

  // Player state (anchored at feet center)
  private player = {
    x: WORLD_W / 2,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 'right' as 'left' | 'right',
    onGround: true,
    groundPlatId: -1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    jumpsRemaining: 2,
    scaleX: 1,
    scaleY: 1,
    rotationDeg: 0,
    shieldActive: false,
    invulnTimer: 0,
    hitFlash: 0,
    heatRatio: 0,
    inLava: false,
    deathAnimTimer: 0,
  };

  // Camera & rising lava
  private cameraY = -175;
  private lavaY = 132;
  private startY = 0;
  private highestY = 0;
  private timeSec = 0;
  private runElapsedSec = 0;
  private shakeIntensity = 0;
  private dangerFlash = 0;

  // Progression & scoring
  private score = 0;
  private bonusScore = 0;
  private heightM = 0;
  private gemsCollected = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private deathReason: 'lava' | 'boulder' | 'fire' = 'lava';
  private gameOverEmitted = false;

  // World entities
  private nextId = 1;
  private platforms: Platform[] = [];
  private hazards: Hazard[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private ambientEmbers: Array<{ x: number; y: number; r: number; vy: number; sway: number; phase: number; color: string }> = [];
  private floatTexts: FloatingText[] = [];

  // Procedural spawners
  private lastPathPlatX = WORLD_W / 2;
  private lastPathPlatY = 0;
  private lastPathKind: PlatformKind = 'solid';
  private nextBoulderTimer = 4.2;
  private nextFireTimer = 7.0;
  private lastShieldHeightM = 0;

  // Inputs
  private input: InputState = { left: false, right: false, jumpHeld: false };
  private touchLeft = false;
  private touchRight = false;
  private keyLeft = false;
  private keyRight = false;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: LavaEscapeEngineCallbacks,
    options?: { reduceMotion?: boolean; personalBestScore?: number },
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.images = getCachedLavaEscapeImages();
    this.reduceMotion = Boolean(options?.reduceMotion);
    this.personalBestScore = Math.max(0, options?.personalBestScore || 0);

    this.initAmbientEmbers();
    this.handleResize();
    this.resetWorld('idle');

    void preloadLavaEscapeAssets().then((loaded) => {
      this.images = loaded;
    });
  }

  private initAmbientEmbers(): void {
    this.ambientEmbers = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + (i % 4) * 1.1,
      vy: 0.04 + Math.random() * 0.08,
      sway: 0.008 + Math.random() * 0.015,
      phase: Math.random() * Math.PI * 2,
      color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FB923C' : '#F97316',
    }));
  }

  public setReduceMotion(val: boolean): void {
    this.reduceMotion = val;
  }

  public setPersonalBest(bestScore: number): void {
    this.personalBestScore = Math.max(this.personalBestScore, bestScore || 0);
  }

  public handleResize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect?.width || window.innerWidth));
    const h = Math.max(420, Math.round(rect?.height || window.innerHeight));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Responsive scale: fill width comfortably on portrait phones, show tall clear shaft on desktop
    const scaleByWidth = w / WORLD_W;
    const scaleByHeight = h / 760;
    if (w < 680) {
      this.scale = clamp(scaleByWidth * 1.04, 0.56, 1.08);
    } else {
      this.scale = clamp(Math.min(scaleByHeight * 1.02, scaleByWidth * 0.84), 0.72, 1.18);
    }
    this.shaftOffsetX = (w - WORLD_W * this.scale) * 0.5;
  }

  private worldToScreenX(wx: number): number {
    return this.shaftOffsetX + wx * this.scale;
  }

  private worldToScreenY(wy: number): number {
    return this.viewH * 0.54 + (wy - this.cameraY) * this.scale;
  }

  public resetWorld(nextMode: 'idle' | 'countdown' | 'playing'): void {
    this.mode = nextMode;
    this.paused = false;
    this.timeSec = 0;
    this.runElapsedSec = 0;
    this.score = 0;
    this.bonusScore = 0;
    this.heightM = 0;
    this.gemsCollected = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.deathReason = 'lava';
    this.gameOverEmitted = false;
    this.shakeIntensity = 0;
    this.dangerFlash = 0;

    this.platforms = [];
    this.hazards = [];
    this.pickups = [];
    this.particles = [];
    this.floatTexts = [];

    this.startY = 0;
    this.highestY = 0;
    this.cameraY = -175;
    this.lavaY = 132;
    this.nextBoulderTimer = 4.5;
    this.nextFireTimer = 7.6;
    this.lastShieldHeightM = 0;

    // Wide welcoming starting basalt ledge above the glowing magma pool
    const startPlatWidth = 228;
    const startPlat = this.createPlatform('solid', WORLD_W / 2 - startPlatWidth / 2, 0, startPlatWidth);
    this.platforms.push(startPlat);

    // Two comfortable flanking ledges so the opening screen looks lively and readable
    this.platforms.push(this.createPlatform('solid', WALL_L + 22, -88, 134));
    this.platforms.push(this.createPlatform('solid', WALL_R - 156, -92, 134));
    // Place a welcoming golden magma gem above the first flanking jump
    this.pickups.push(this.createPickup('gem', WALL_L + 89, -138));
    this.pickups.push(this.createPickup('gem', WALL_R - 89, -142));

    this.lastPathPlatX = WORLD_W / 2;
    this.lastPathPlatY = -92;
    this.lastPathKind = 'solid';

    // Pre-generate tall climb tower above start
    this.generateUpTo(this.cameraY - 1600);

    // Place player standing on the starting rock platform
    this.player = {
      x: WORLD_W / 2,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 'right',
      onGround: true,
      groundPlatId: startPlat.id,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      scaleX: 1,
      scaleY: 1,
      rotationDeg: 0,
      shieldActive: false,
      invulnTimer: 0,
      hitFlash: 0,
      heatRatio: 0,
      inLava: false,
      deathAnimTimer: 0,
    };

    this.keyLeft = false;
    this.keyRight = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.input = { left: false, right: false, jumpHeld: false };

    this.emitHud(true);
    this.emitAvatarPose();
  }

  public startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const step = (now: number) => {
      if (!this.running) return;
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = clamp(rawDt, 0.001, 0.045);

      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = window.requestAnimationFrame(step);
    };
    this.rafId = window.requestAnimationFrame(step);
  }

  public stopLoop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setMode(mode: 'idle' | 'countdown' | 'playing' | 'game_over'): void {
    this.mode = mode;
    if (mode === 'playing') {
      this.paused = false;
      lavaEscapeSound.setPaused(false);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    lavaEscapeSound.setPaused(paused);
  }

  public setMoveKey(dir: 'left' | 'right', pressed: boolean): void {
    if (dir === 'left') this.keyLeft = pressed;
    else this.keyRight = pressed;
    this.syncMoveInput();
  }

  public setTouchMove(dir: 'left' | 'right', pressed: boolean): void {
    if (dir === 'left') this.touchLeft = pressed;
    else this.touchRight = pressed;
    this.syncMoveInput();
  }

  private syncMoveInput(): void {
    this.input.left = this.keyLeft || this.touchLeft;
    this.input.right = this.keyRight || this.touchRight;
  }

  public triggerJumpDown(): void {
    if (this.paused || this.mode !== 'playing') return;
    this.input.jumpHeld = true;
    lavaEscapeSound.unlock();

    // First jump via ground or coyote time uses jump buffer
    if (this.player.onGround || this.player.coyoteTimer > 0) {
      this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
      return;
    }

    // Mid-air double jump!
    if (this.player.jumpsRemaining > 0) {
      this.performDoubleJump();
      return;
    }

    // Out of air jumps: buffer for snappy takeoff upon touching down
    this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
  }

  public triggerJumpUp(): void {
    this.input.jumpHeld = false;
    // Variable jump height cut when player releases jump mid-ascent
    if (this.mode === 'playing' && this.player.vy < -240) {
      this.player.vy *= 0.62;
    }
  }

  private createPlatform(kind: PlatformKind, x: number, y: number, width: number): Platform {
    const meta = PLATFORM_SPRITE_META[kind];
    const height = width / meta.aspect;
    const clampedX = clamp(x, WALL_L + 6, WALL_R - width - 6);
    const maxMove = Math.max(0, Math.min(clampedX - (WALL_L + 10), WALL_R - 10 - (clampedX + width)));
    const moveRange = kind === 'moving' ? Math.max(36, Math.min(115, maxMove > 36 ? maxMove : 88)) : 0;
    const safeBaseX =
      kind === 'moving'
        ? clamp(clampedX, WALL_L + 10 + moveRange, WALL_R - 10 - width - moveRange)
        : clampedX;

    return {
      id: this.nextId++,
      kind,
      x: safeBaseX,
      y,
      width,
      height,
      baseX: safeBaseX,
      moveRange:
        kind === 'moving'
          ? Math.min(moveRange, (PLAY_W - width - 20) * 0.45)
          : 0,
      moveSpeed: kind === 'moving' ? randRange(1.25, 2.05 + Math.min(0.85, Math.abs(y) / 3800)) : 0,
      movePhase: Math.random() * Math.PI * 2,
      state: 'idle',
      stateTimer: 0,
      shakeAmount: 0,
      opacity: 1,
      heatTimer: 0,
      bounceAnim: 0,
      vanishPeriod: randRange(3.2, 4.4),
      vanishPhase: Math.random() * 4,
      landingDip: 0,
    };
  }

  private createPickup(kind: 'gem' | 'shield', x: number, y: number): Pickup {
    return {
      id: this.nextId++,
      kind,
      x: clamp(x, WALL_L + 36, WALL_R - 36),
      y,
      radius: kind === 'shield' ? 22 : 19,
      bobPhase: Math.random() * Math.PI * 2,
      collected: false,
      collectAnim: 0,
    };
  }

  private pickPlatformKind(hMeters: number): PlatformKind {
    // Progressive introduction of volcanic platform mechanics
    const r = Math.random();
    if (hMeters < 10) {
      if (r < 0.78) return 'solid';
      return 'bounce';
    }
    if (hMeters < 26) {
      if (r < 0.54) return 'solid';
      if (r < 0.74) return 'moving';
      if (r < 0.88) return 'crumble';
      return 'bounce';
    }
    if (hMeters < 52) {
      if (r < 0.36) return 'solid';
      if (r < 0.57) return 'moving';
      if (r < 0.74) return 'crumble';
      if (r < 0.87) return 'magma';
      return 'bounce';
    }
    if (r < 0.24) return 'solid';
    if (r < 0.44) return 'moving';
    if (r < 0.61) return 'crumble';
    if (r < 0.76) return 'magma';
    if (r < 0.89) return 'vanish';
    return 'bounce';
  }

  private generateUpTo(targetY: number): void {
    let safety = 0;
    while (this.lastPathPlatY > targetY && safety < 140) {
      safety += 1;
      const hMeters = Math.max(0, Math.round((this.startY - this.lastPathPlatY) / PIXELS_PER_METER));
      const difficulty = clamp(hMeters / 135, 0, 1);

      let kind = this.pickPlatformKind(hMeters);
      // Avoid chaining two disappearing/crumbling ledges right after each other unfairly
      if ((this.lastPathKind === 'vanish' || this.lastPathKind === 'crumble') && kind === 'vanish') {
        kind = Math.random() < 0.65 ? 'solid' : 'moving';
      }

      // Guaranteed reachable vertical spacing (< 148.1 apex)
      const gapMin = 74 + difficulty * 22;
      const gapMax = 96 + difficulty * 24;
      const vGap = this.lastPathKind === 'bounce'
        ? randRange(125, 165) // bounce crystal launches 333 units up!
        : randRange(gapMin, gapMax);
      const nextY = this.lastPathPlatY - Math.min(vGap, 122);

      // Platform widths gently narrow as climb grows harder, while always feeling fair
      const baseW =
        kind === 'solid'
          ? randRange(122 - difficulty * 24, 152 - difficulty * 22)
          : kind === 'moving'
            ? randRange(112 - difficulty * 18, 138 - difficulty * 16)
            : kind === 'bounce'
              ? randRange(106, 128)
              : kind === 'vanish'
                ? randRange(110, 134)
                : randRange(108 - difficulty * 16, 134 - difficulty * 14);

      const maxDx = kind === 'moving' ? 175 : 210;
      // Encourage alternating zigzag flow up the volcano shaft
      const preferDir = this.lastPathPlatX > WORLD_W * 0.56 ? -1 : this.lastPathPlatX < WORLD_W * 0.44 ? 1 : Math.random() < 0.5 ? -1 : 1;
      const dx = preferDir * randRange(65, maxDx);
      const nextCenterX = clamp(this.lastPathPlatX + dx, WALL_L + baseW * 0.5 + 14, WALL_R - baseW * 0.5 - 14);
      const nextX = nextCenterX - baseW * 0.5;

      const mainPlat = this.createPlatform(kind, nextX, nextY, baseW);
      this.platforms.push(mainPlat);

      // Spawn golden crystal gem above ~42% of ledges or protective shield periodically
      if (hMeters >= 18 && hMeters - this.lastShieldHeightM >= 36 && Math.random() < 0.24 && !this.player.shieldActive) {
        this.pickups.push(this.createPickup('shield', nextCenterX, nextY - 52));
        this.lastShieldHeightM = hMeters;
      } else if (Math.random() < 0.42) {
        const gemArcCount = Math.random() < 0.2 ? 2 : 1;
        for (let i = 0; i < gemArcCount; i += 1) {
          this.pickups.push(
            this.createPickup('gem', nextCenterX + (gemArcCount === 2 ? (i === 0 ? -24 : 24) : 0), nextY - (kind === 'bounce' ? 76 : 48) - i * 16),
          );
        }
      }

      // Optional flanking stepping stone for alternate routes and bonus gems
      if (Math.random() < 0.34 - difficulty * 0.12) {
        const altW = randRange(96, 122);
        const altSideLeft = nextCenterX > WORLD_W * 0.5;
        const altX = altSideLeft
          ? randRange(WALL_L + 16, Math.max(WALL_L + 22, WORLD_W * 0.45 - altW))
          : randRange(Math.min(WALL_R - altW - 22, WORLD_W * 0.55), WALL_R - altW - 16);
        if (Math.abs(altX + altW * 0.5 - nextCenterX) > baseW * 0.5 + altW * 0.5 + 18) {
          const altKind: PlatformKind = Math.random() < 0.65 ? 'solid' : 'crumble';
          const altY = nextY + randRange(-14, 18);
          this.platforms.push(this.createPlatform(altKind, altX, altY, altW));
          if (Math.random() < 0.55) {
            this.pickups.push(this.createPickup('gem', altX + altW * 0.5, altY - 46));
          }
        }
      }

      this.lastPathPlatX = mainPlat.x + mainPlat.width * 0.5;
      this.lastPathPlatY = nextY;
      this.lastPathKind = kind;
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    opts: {
      colors: string[];
      speedMin?: number;
      speedMax?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
      gravity?: number;
      angleMin?: number;
      angleMax?: number;
      kind?: Particle['kind'];
    },
  ): void {
    const scaleCount = this.reduceMotion ? Math.max(1, Math.round(count * 0.4)) : count;
    for (let i = 0; i < scaleCount; i += 1) {
      const ang = randRange(opts.angleMin ?? 0, opts.angleMax ?? Math.PI * 2);
      const spd = randRange(opts.speedMin ?? 60, opts.speedMax ?? 220);
      const maxLife = randRange(opts.lifeMin ?? 0.25, opts.lifeMax ?? 0.65);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: randRange(opts.sizeMin ?? 3, opts.sizeMax ?? 7),
        life: maxLife,
        maxLife,
        color: opts.colors[i % opts.colors.length],
        alpha: 1,
        gravity: opts.gravity ?? 520,
        kind: opts.kind ?? 'spark',
      });
    }
  }

  private addFloatText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatTexts.push({
      x,
      y,
      vy: -78,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private update(dt: number): void {
    this.timeSec += dt;

    // Gentle ambient embers rise in all modes
    for (const e of this.ambientEmbers) {
      e.y -= e.vy * dt;
      e.x += Math.sin(this.timeSec * 1.4 + e.phase) * e.sway * dt;
      if (e.y < -0.05) {
        e.y = 1.05;
        e.x = Math.random();
      }
    }

    // Decay screen shake & hit flashes
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    this.dangerFlash = Math.max(0, this.dangerFlash - dt * 2.4);
    this.player.hitFlash = Math.max(0, this.player.hitFlash - dt * 3.8);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    // Update particles & float texts always so death splashes animate smoothly
    this.updateParticles(dt);

    // Update moving/vanish/crumble platform visuals softly even during countdown
    this.updatePlatforms(dt, this.mode === 'playing');

    if (this.mode === 'idle' || this.mode === 'countdown') {
      // Friendly breathing hover on the safe starting ledge
      this.player.scaleX = 1 + Math.sin(this.timeSec * 3.6) * 0.025;
      this.player.scaleY = 1 - Math.sin(this.timeSec * 3.6) * 0.025;
      this.player.rotationDeg = Math.sin(this.timeSec * 2.2) * 1.5;
      this.emitAvatarPose();
      return;
    }

    if (this.mode === 'game_over') {
      this.player.deathAnimTimer += dt;
      if (this.player.inLava) {
        this.player.y += 45 * dt;
        this.player.rotationDeg += 140 * dt;
      } else {
        this.player.vy = Math.min(MAX_FALL_SPEED, this.player.vy + GRAVITY * 0.7 * dt);
        this.player.y += this.player.vy * dt;
        this.player.rotationDeg += 220 * dt;
      }
      this.emitAvatarPose();
      return;
    }

    // ---- ACTIVE GAMEPLAY ----
    this.runElapsedSec += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // Horizontal movement with crisp arcade accel & air steering
    const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const accel = this.player.onGround ? GROUND_ACCEL : AIR_ACCEL;
    const decel = this.player.onGround ? GROUND_DECEL : AIR_DECEL;

    if (dir !== 0) {
      this.player.vx += dir * accel * dt;
      this.player.vx = clamp(this.player.vx, -MOVE_SPEED, MOVE_SPEED);
      this.player.facing = dir > 0 ? 'right' : 'left';
    } else if (Math.abs(this.player.vx) <= decel * dt) {
      this.player.vx = 0;
    } else {
      this.player.vx -= Math.sign(this.player.vx) * decel * dt;
    }

    // Coyote time & jump buffer
    if (this.player.onGround) {
      this.player.coyoteTimer = COYOTE_TIME;
    } else {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
    }
    this.player.jumpBufferTimer = Math.max(0, this.player.jumpBufferTimer - dt);

    if (this.player.jumpBufferTimer > 0 && this.player.coyoteTimer > 0) {
      this.performJump(JUMP_VEL, false);
    }

    // Integrate player physics
    const prevY = this.player.y;
    this.player.vy = Math.min(MAX_FALL_SPEED, this.player.vy + GRAVITY * dt);
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Clamp cleanly against left/right illustrated basalt walls
    if (this.player.x < WALL_L + PLAYER_HALF_W) {
      this.player.x = WALL_L + PLAYER_HALF_W;
      if (this.player.vx < -140) this.player.vx = Math.abs(this.player.vx) * 0.18;
      else this.player.vx = 0;
    } else if (this.player.x > WALL_R - PLAYER_HALF_W) {
      this.player.x = WALL_R - PLAYER_HALF_W;
      if (this.player.vx > 140) this.player.vx = -Math.abs(this.player.vx) * 0.18;
      else this.player.vx = 0;
    }

    // Check platform landings (one-way top collision)
    const wasOnGround = this.player.onGround;
    const prevGroundId = this.player.groundPlatId;
    this.player.onGround = false;
    this.player.groundPlatId = -1;
    let standingPlat: Platform | null = null;

    if (this.player.vy >= 0) {
      for (const p of this.platforms) {
        if (p.state === 'gone' || p.opacity < 0.25) continue;
        const leftBound = p.x - PLAYER_HALF_W * 0.65;
        const rightBound = p.x + p.width + PLAYER_HALF_W * 0.65;
        if (this.player.x >= leftBound && this.player.x <= rightBound) {
          const hitTol = wasOnGround && prevGroundId === p.id ? 14 : 9;
          if (prevY <= p.y + hitTol && this.player.y >= p.y - 2) {
            this.player.y = p.y;
            standingPlat = p;
            break;
          }
        }
      }
    }

    if (standingPlat) {
      const impactVy = this.player.vy;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.groundPlatId = standingPlat.id;
      this.player.jumpsRemaining = 2;

      // Ride moving platforms horizontally
      if (standingPlat.kind === 'moving') {
        const prevPlatX =
          standingPlat.baseX +
          Math.sin((this.timeSec - dt) * standingPlat.moveSpeed + standingPlat.movePhase) * standingPlat.moveRange;
        this.player.x = clamp(
          this.player.x + (standingPlat.x - prevPlatX),
          WALL_L + PLAYER_HALF_W,
          WALL_R - PLAYER_HALF_W,
        );
      }

      if (!wasOnGround && impactVy > 130) {
        standingPlat.landingDip = Math.min(8, impactVy / 95);
        this.player.scaleX = 1.18;
        this.player.scaleY = 0.82;
        this.spawnParticles(this.player.x, standingPlat.y, 7, {
          colors: ['#D6D3D1', '#A8A29E', '#FDE68A'],
          speedMin: 40,
          speedMax: 150,
          sizeMin: 3,
          sizeMax: 6,
          lifeMin: 0.22,
          lifeMax: 0.45,
          gravity: 160,
          angleMin: Math.PI * 1.05,
          angleMax: Math.PI * 1.95,
          kind: 'dust',
        });
        if (standingPlat.kind !== 'bounce') {
          lavaEscapeSound.playLand();
        }
      }

      // Platform-specific reactions
      if (standingPlat.kind === 'bounce') {
        standingPlat.bounceAnim = 1;
        this.performJump(BOUNCE_VEL, true);
        this.spawnParticles(this.player.x, standingPlat.y - 4, 16, {
          colors: ['#5EEAD4', '#22D3EE', '#FEF08A', '#FFFFFF'],
          speedMin: 110,
          speedMax: 320,
          sizeMin: 3,
          sizeMax: 7,
          lifeMin: 0.3,
          lifeMax: 0.65,
          gravity: 220,
          angleMin: Math.PI * 1.08,
          angleMax: Math.PI * 1.92,
          kind: 'spark',
        });
        this.bonusScore += 25;
        this.addFloatText(this.player.x, standingPlat.y - 38, 'זינוק על! +25', '#5EEAD4', 1.06);
      } else if (standingPlat.kind === 'crumble') {
        if (standingPlat.state === 'idle') {
          standingPlat.state = 'triggered';
          standingPlat.stateTimer = 0.48;
          lavaEscapeSound.playCrumble();
        }
      } else if (standingPlat.kind === 'magma') {
        standingPlat.heatTimer += dt;
        this.player.heatRatio = clamp(standingPlat.heatTimer / 1.15, 0, 1);
        if (Math.random() < 0.35) {
          this.spawnParticles(this.player.x + randRange(-14, 14), standingPlat.y, 1, {
            colors: ['#FEF08A', '#F97316', '#EF4444'],
            speedMin: 40,
            speedMax: 110,
            sizeMin: 2.5,
            sizeMax: 5,
            lifeMin: 0.2,
            lifeMax: 0.42,
            gravity: -180,
            angleMin: Math.PI * 1.15,
            angleMax: Math.PI * 1.85,
            kind: 'ember',
          });
        }
        if (standingPlat.heatTimer >= 1.15) {
          standingPlat.heatTimer = 0;
          this.player.heatRatio = 0;
          this.performJump(JUMP_VEL * 0.94, false);
          this.shakeIntensity = Math.max(this.shakeIntensity, 5.5);
          this.dangerFlash = Math.max(this.dangerFlash, 0.38);
          lavaEscapeSound.playMagmaSizzle();
          this.addFloatText(this.player.x, standingPlat.y - 44, 'לוהט!', '#FCA5A5', 1.0);
        }
      } else {
        this.player.heatRatio = Math.max(0, this.player.heatRatio - dt * 3);
      }
    } else {
      this.player.heatRatio = Math.max(0, this.player.heatRatio - dt * 2.5);
    }

    // Spring squash & stretch back to normal smoothly
    const spring = Math.min(1, dt * 14);
    this.player.scaleX += (1 - this.player.scaleX) * spring;
    this.player.scaleY += (1 - this.player.scaleY) * spring;
    const targetRot = this.player.onGround
      ? clamp(this.player.vx / 55, -6, 6)
      : clamp(this.player.vx / 34, -12, 12);
    this.player.rotationDeg += (targetRot - this.player.rotationDeg) * Math.min(1, dt * 12);

    // Track highest climb & update score
    if (this.player.y < this.highestY) {
      this.highestY = this.player.y;
    }
    this.heightM = Math.max(0, Math.round((this.startY - this.highestY) / PIXELS_PER_METER));
    this.score = this.heightM * 10 + this.bonusScore;

    // Smooth vertical camera follows player upward gently
    const desiredCamY = Math.min(this.cameraY, this.player.y - 52);
    this.cameraY += (desiredCamY - this.cameraY) * Math.min(1, dt * 6.5);

    // Rising lava speed escalates gracefully with height (+ gentle rubber-band so tension stays thrilling)
    const baseLavaSpeed = 42 + Math.min(92, this.heightM * 0.68);
    const lavaGap = this.lavaY - this.player.y;
    const catchupBoost = lavaGap > 560 ? Math.min(95, (lavaGap - 560) * 0.25) : 0;
    this.lavaY -= (baseLavaSpeed + catchupBoost) * dt;
    // Never let lava sit weirdly below bottom of camera indefinitely when climbing super fast
    if (this.lavaY > this.cameraY + 640) {
      this.lavaY = this.cameraY + 640;
    }

    // Ramp soundtrack intensity with height & lava danger
    const lavaDanger = this.computeLavaDanger();
    lavaEscapeSound.setIntensity(clamp(this.heightM / 130 * 0.65 + lavaDanger * 0.45, 0, 1));

    // Generate higher platforms ahead of the camera and prune far-below objects
    this.generateUpTo(this.cameraY - 1100);
    this.pruneEntities();

    // Update collectibles & hazards
    this.updatePickups(dt);
    this.updateHazards(dt);

    // Check falling into rising lava
    if (this.player.y >= this.lavaY + 12) {
      if (this.player.shieldActive) {
        // Emergency phoenix crystal shield rescue!
        this.player.shieldActive = false;
        this.player.invulnTimer = 1.6;
        this.player.y = this.lavaY - 6;
        this.performJump(BOUNCE_VEL * 1.05, true);
        this.shakeIntensity = 9;
        this.spawnParticles(this.player.x, this.lavaY, 22, {
          colors: ['#5EEAD4', '#22D3EE', '#FEF08A', '#FFFFFF'],
          speedMin: 120,
          speedMax: 340,
          sizeMin: 4,
          sizeMax: 9,
          lifeMin: 0.35,
          lifeMax: 0.78,
          gravity: 340,
          angleMin: Math.PI * 1.05,
          angleMax: Math.PI * 1.95,
          kind: 'spark',
        });
        lavaEscapeSound.playShieldBreak();
        this.addFloatText(this.player.x, this.lavaY - 56, 'המגן הציל אותך!', '#67E8F9', 1.2);
      } else {
        this.triggerGameOver('lava');
        return;
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
    this.emitAvatarPose();
  }

  private performJump(velocity: number, isBounce: boolean): void {
    this.player.vy = velocity;
    this.player.onGround = false;
    this.player.groundPlatId = -1;
    this.player.coyoteTimer = 0;
    this.player.jumpBufferTimer = 0;
    // Keep 1 mid-air double jump ready after a normal or crystal-bounce launch
    this.player.jumpsRemaining = 1;
    this.player.scaleX = isBounce ? 0.76 : 0.84;
    this.player.scaleY = isBounce ? 1.28 : 1.18;
    if (isBounce) {
      lavaEscapeSound.playBounce();
      this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);
    } else {
      lavaEscapeSound.playJump();
      this.spawnParticles(this.player.x, this.player.y, 5, {
        colors: ['#E7E5E4', '#FDBA74'],
        speedMin: 35,
        speedMax: 120,
        sizeMin: 3,
        sizeMax: 5.5,
        lifeMin: 0.18,
        lifeMax: 0.36,
        gravity: 110,
        angleMin: Math.PI * 1.1,
        angleMax: Math.PI * 1.9,
        kind: 'dust',
      });
    }
  }

  private performDoubleJump(): void {
    this.player.vy = DOUBLE_JUMP_VEL;
    this.player.onGround = false;
    this.player.groundPlatId = -1;
    this.player.coyoteTimer = 0;
    this.player.jumpBufferTimer = 0;
    this.player.jumpsRemaining = 0;
    this.player.scaleX = 0.78;
    this.player.scaleY = 1.24;
    const facingDir = this.player.facing === 'right' ? 1 : -1;
    this.player.rotationDeg = facingDir * 14;
    lavaEscapeSound.playDoubleJump();
    this.spawnParticles(this.player.x, this.player.y - 4, 11, {
      colors: ['#FEF9C3', '#FBBF24', '#FB923C', '#FFFFFF'],
      speedMin: 65,
      speedMax: 195,
      sizeMin: 3,
      sizeMax: 6.5,
      lifeMin: 0.2,
      lifeMax: 0.44,
      gravity: 130,
      angleMin: Math.PI * 0.08,
      angleMax: Math.PI * 0.92,
      kind: 'spark',
    });
  }

  private updatePlatforms(dt: number, allowCrumbleAdvance: boolean): void {
    for (const p of this.platforms) {
      p.landingDip = Math.max(0, p.landingDip - dt * 26);
      p.bounceAnim = Math.max(0, p.bounceAnim - dt * 4.5);

      if (p.kind === 'moving') {
        p.x = p.baseX + Math.sin(this.timeSec * p.moveSpeed + p.movePhase) * p.moveRange;
      }

      if (p.kind === 'crumble' && p.state === 'triggered' && allowCrumbleAdvance) {
        p.stateTimer -= dt;
        p.shakeAmount = 4.2 * (1 - clamp(p.stateTimer / 0.48, 0, 1));
        if (Math.random() < 0.42) {
          this.spawnParticles(p.x + randRange(8, p.width - 8), p.y + 18, 1, {
            colors: ['#78716C', '#44403C', '#FB923C'],
            speedMin: 20,
            speedMax: 90,
            sizeMin: 3,
            sizeMax: 6,
            lifeMin: 0.35,
            lifeMax: 0.7,
            gravity: 650,
            angleMin: Math.PI * 0.25,
            angleMax: Math.PI * 0.75,
            kind: 'rock',
          });
        }
        if (p.stateTimer <= 0) {
          p.state = 'gone';
          p.opacity = 0;
          this.spawnParticles(p.x + p.width * 0.5, p.y + 14, 14, {
            colors: ['#57534E', '#78716C', '#F97316', '#292524'],
            speedMin: 70,
            speedMax: 220,
            sizeMin: 4,
            sizeMax: 9,
            lifeMin: 0.45,
            lifeMax: 0.9,
            gravity: 780,
            kind: 'rock',
          });
        }
      }

      if (p.kind === 'vanish') {
        const cycle = ((this.timeSec + p.vanishPhase) % p.vanishPeriod) / p.vanishPeriod;
        if (cycle < 0.56) {
          p.opacity = 1;
          p.state = 'idle';
          p.shakeAmount = 0;
        } else if (cycle < 0.72) {
          const fade = 1 - (cycle - 0.56) / 0.16;
          p.opacity = clamp(0.32 + fade * 0.68, 0.28, 1);
          p.shakeAmount = 2.0;
          p.state = 'triggered';
        } else if (cycle < 0.90) {
          if (p.state !== 'gone' && Math.abs(p.y - this.player.y) < 360) {
            lavaEscapeSound.playVanish();
            this.spawnParticles(p.x + p.width * 0.5, p.y + 8, 8, {
              colors: ['#C4B5FD', '#94A3B8', '#E2E8F0'],
              speedMin: 25,
              speedMax: 95,
              sizeMin: 5,
              sizeMax: 11,
              lifeMin: 0.35,
              lifeMax: 0.75,
              gravity: -65,
              kind: 'smoke',
            });
          }
          p.opacity = 0;
          p.state = 'gone';
          p.shakeAmount = 0;
        } else {
          // Materializing back in
          p.opacity = clamp((cycle - 0.90) / 0.10, 0.15, 1);
          p.state = 'idle';
          p.shakeAmount = 0;
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const pCenterX = this.player.x;
    const pCenterY = this.player.y - 34;

    for (const item of this.pickups) {
      if (item.collected) {
        item.collectAnim += dt * 4.5;
        continue;
      }
      const bobY = item.y + Math.sin(this.timeSec * 3.4 + item.bobPhase) * 6;
      const dx = pCenterX - item.x;
      const dy = pCenterY - bobY;
      const distSq = dx * dx + dy * dy;
      const pickupRad = item.radius + 30;

      if (distSq <= pickupRad * pickupRad) {
        item.collected = true;
        if (item.kind === 'gem') {
          this.gemsCollected += 1;
          this.combo += 1;
          this.comboTimer = 4.2;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          const mult = Math.min(4, 1 + Math.floor((this.combo - 1) / 3));
          const pts = 50 * mult;
          this.bonusScore += pts;
          this.spawnParticles(item.x, bobY, 12, {
            colors: ['#FEF08A', '#FBBF24', '#F97316', '#FFFFFF'],
            speedMin: 80,
            speedMax: 240,
            sizeMin: 3,
            sizeMax: 6.5,
            lifeMin: 0.28,
            lifeMax: 0.62,
            gravity: 260,
            kind: 'spark',
          });
          lavaEscapeSound.playGem(this.combo);
          this.addFloatText(
            item.x,
            bobY - 12,
            mult > 1 ? `+${pts} · x${mult}` : `+${pts}`,
            '#FDE047',
            mult > 1 ? 1.15 : 1.0,
          );
        } else {
          this.player.shieldActive = true;
          this.bonusScore += 80;
          this.spawnParticles(item.x, bobY, 18, {
            colors: ['#67E8F9', '#2DD4BF', '#FEF08A', '#FFFFFF'],
            speedMin: 90,
            speedMax: 260,
            sizeMin: 3.5,
            sizeMax: 7.5,
            lifeMin: 0.32,
            lifeMax: 0.7,
            gravity: 160,
            kind: 'spark',
          });
          lavaEscapeSound.playShieldPickup();
          this.addFloatText(item.x, bobY - 14, 'מגן פניקס!', '#67E8F9', 1.2);
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    // Spawn falling flaming boulders starting from 12m
    if (this.heightM >= 12) {
      this.nextBoulderTimer -= dt;
      if (this.nextBoulderTimer <= 0) {
        const diff = clamp((this.heightM - 12) / 140, 0, 1);
        this.nextBoulderTimer = randRange(3.4 - diff * 1.4, 5.4 - diff * 1.8);
        const targetX = clamp(this.player.x + randRange(-140, 140), WALL_L + 44, WALL_R - 44);
        this.hazards.push({
          id: this.nextId++,
          kind: 'boulder',
          x: targetX,
          y: this.cameraY - this.viewH * 0.55 / this.scale - 60,
          radius: 26,
          vx: randRange(-26, 26),
          vy: 0,
          rotation: 0,
          vRot: randRange(-4.5, 4.5),
          life: 6,
          maxLife: 6,
          warnTimer: 0.95,
          active: false,
          hitDone: false,
          height: 64,
        });
        lavaEscapeSound.playBoulderWarn();
      }
    }

    // Spawn vertical erupting fire bursts from the lava starting from 24m
    if (this.heightM >= 24) {
      this.nextFireTimer -= dt;
      if (this.nextFireTimer <= 0) {
        const diff = clamp((this.heightM - 24) / 150, 0, 1);
        this.nextFireTimer = randRange(5.2 - diff * 1.8, 7.8 - diff * 2.2);
        const burstX = clamp(this.player.x + randRange(-180, 180), WALL_L + 52, WALL_R - 52);
        this.hazards.push({
          id: this.nextId++,
          kind: 'fire_burst',
          x: burstX,
          y: this.lavaY,
          radius: 28,
          vx: 0,
          vy: 0,
          rotation: 0,
          vRot: 0,
          life: 2.35,
          maxLife: 2.35,
          warnTimer: 1.05,
          active: false,
          hitDone: false,
          height: 0,
        });
      }
    }

    const pCenterX = this.player.x;
    const pCenterY = this.player.y - 34;

    for (const h of this.hazards) {
      h.life -= dt;
      if (h.kind === 'boulder') {
        if (h.warnTimer > 0) {
          h.warnTimer -= dt;
          h.y = this.cameraY - (this.viewH * 0.56) / this.scale - 40;
          if (h.warnTimer <= 0) {
            h.active = true;
            h.vy = 240;
          }
          continue;
        }
        h.vy = Math.min(620, h.vy + 460 * dt);
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rotation += h.vRot * dt;
        if (Math.random() < 0.55) {
          this.spawnParticles(h.x + randRange(-12, 12), h.y - 16, 1, {
            colors: ['#FEF08A', '#FB923C', '#EF4444'],
            speedMin: 18,
            speedMax: 70,
            sizeMin: 3,
            sizeMax: 6.5,
            lifeMin: 0.22,
            lifeMax: 0.45,
            gravity: -140,
            kind: 'ember',
          });
        }
        if (h.y > this.lavaY + 12) {
          this.spawnParticles(h.x, this.lavaY, 10, {
            colors: ['#FEF08A', '#F97316', '#EA580C'],
            speedMin: 90,
            speedMax: 240,
            sizeMin: 4,
            sizeMax: 8,
            lifeMin: 0.3,
            lifeMax: 0.65,
            gravity: 560,
            angleMin: Math.PI * 1.1,
            angleMax: Math.PI * 1.9,
            kind: 'splash',
          });
          h.life = 0;
          continue;
        }
        if (h.active && !h.hitDone && this.player.invulnTimer <= 0) {
          const dx = pCenterX - h.x;
          const dy = pCenterY - h.y;
          const rSum = h.radius + 18;
          if (dx * dx + dy * dy <= rSum * rSum) {
            h.hitDone = true;
            this.handleHazardHit('boulder', h.x, h.y);
            h.life = 0;
          }
        }
      } else {
        // fire_burst rising plume from lava
        h.y = this.lavaY;
        if (h.warnTimer > 0) {
          h.warnTimer -= dt;
          if (h.warnTimer <= 0) {
            h.active = true;
            lavaEscapeSound.playFireBurst();
            this.shakeIntensity = Math.max(this.shakeIntensity, 4);
          }
          continue;
        }
        const activeProgress = 1 - clamp(h.life / 1.3, 0, 1);
        const plumePeak = Math.sin(clamp(activeProgress, 0, 1) * Math.PI);
        h.height = plumePeak * 430;
        if (Math.random() < 0.45 && h.height > 40) {
          this.spawnParticles(h.x + randRange(-20, 20), this.lavaY - randRange(20, h.height), 1, {
            colors: ['#FEF08A', '#F97316', '#EF4444'],
            speedMin: 30,
            speedMax: 90,
            sizeMin: 3,
            sizeMax: 6.5,
            lifeMin: 0.25,
            lifeMax: 0.5,
            gravity: -240,
            kind: 'ember',
          });
        }
        if (h.active && h.height > 60 && this.player.invulnTimer <= 0) {
          const insideX = Math.abs(pCenterX - h.x) <= h.radius + 12;
          const insideY = pCenterY >= this.lavaY - h.height + 24 && pCenterY <= this.lavaY;
          if (insideX && insideY) {
            this.handleHazardHit('fire', h.x, pCenterY);
          }
        }
      }
    }
  }

  private handleHazardHit(reason: 'boulder' | 'fire', hx: number, hy: number): void {
    if (this.player.shieldActive) {
      this.player.shieldActive = false;
      this.player.invulnTimer = 1.5;
      this.player.hitFlash = 1;
      this.shakeIntensity = 8;
      this.spawnParticles(this.player.x, this.player.y - 34, 18, {
        colors: ['#67E8F9', '#2DD4BF', '#FEF08A', '#FFFFFF'],
        speedMin: 100,
        speedMax: 300,
        sizeMin: 4,
        sizeMax: 8,
        lifeMin: 0.3,
        lifeMax: 0.65,
        gravity: 220,
        kind: 'spark',
      });
      lavaEscapeSound.playShieldBreak();
      this.addFloatText(this.player.x, this.player.y - 78, 'המגן ספג פגיעה!', '#67E8F9', 1.15);
      return;
    }

    // Without shield: dramatic knockback burst + game over!
    this.shakeIntensity = 12;
    this.dangerFlash = 0.85;
    this.spawnParticles(hx, hy, 22, {
      colors: ['#FEF08A', '#F97316', '#EF4444', '#44403C'],
      speedMin: 110,
      speedMax: 320,
      sizeMin: 4,
      sizeMax: 9,
      lifeMin: 0.35,
      lifeMax: 0.8,
      gravity: 480,
      kind: 'spark',
    });
    this.triggerGameOver(reason);
  }

  private triggerGameOver(reason: 'lava' | 'boulder' | 'fire'): void {
    if (this.gameOverEmitted) return;
    this.gameOverEmitted = true;
    this.mode = 'game_over';
    this.deathReason = reason;
    this.player.inLava = reason === 'lava';
    this.player.vy = reason === 'lava' ? -120 : -360;
    this.player.hitFlash = 1;
    this.shakeIntensity = 14;
    this.dangerFlash = 0.9;

    this.spawnParticles(this.player.x, Math.min(this.player.y, this.lavaY), 28, {
      colors: ['#FEF08A', '#FDBA74', '#F97316', '#DC2626'],
      speedMin: 120,
      speedMax: 360,
      sizeMin: 4.5,
      sizeMax: 10.5,
      lifeMin: 0.4,
      lifeMax: 0.95,
      gravity: 640,
      angleMin: Math.PI * 1.04,
      angleMax: Math.PI * 1.96,
      kind: 'splash',
    });

    lavaEscapeSound.stopMusic();
    lavaEscapeSound.playLavaFall();

    this.emitHud(true);
    const result: LavaEscapeRunResult = {
      score: Math.round(this.score),
      heightM: this.heightM,
      gemsCollected: this.gemsCollected,
      maxCombo: this.maxCombo,
      elapsedSec: Math.max(1, Number(this.runElapsedSec.toFixed(1))),
      deathReason: reason,
      isLocalNewBest: Math.round(this.score) > this.personalBestScore && this.score > 0,
    };
    this.callbacks.onGameOver(result);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i -= 1) {
      const f = this.floatTexts[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.floatTexts.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.95;
    }
  }

  private pruneEntities(): void {
    const cutY = Math.max(this.lavaY + 180, this.cameraY + 720);
    this.platforms = this.platforms.filter((p) => p.y < cutY);
    this.pickups = this.pickups.filter((p) => p.y < cutY && !(p.collected && p.collectAnim > 1.2));
    this.hazards = this.hazards.filter((h) => h.life > 0 && (h.kind === 'fire_burst' || h.y < cutY));
  }

  private computeLavaDanger(): number {
    const gap = this.lavaY - this.player.y;
    return clamp(1 - (gap - 60) / 360, 0, 1);
  }

  private emitHud(force: boolean): void {
    if (!force && this.mode === 'idle') return;
    this.callbacks.onHudUpdate({
      score: Math.round(this.score),
      heightM: this.heightM,
      gemsCollected: this.gemsCollected,
      combo: this.combo,
      maxCombo: this.maxCombo,
      shieldActive: this.player.shieldActive,
      lavaDanger: this.computeLavaDanger(),
      elapsedSec: this.runElapsedSec,
      stageLabel: getStageLabel(this.heightM),
    });
  }

  private emitAvatarPose(): void {
    const shakeX = this.shakeIntensity > 0.1 && !this.reduceMotion ? randRange(-this.shakeIntensity, this.shakeIntensity) : 0;
    const shakeY = this.shakeIntensity > 0.1 && !this.reduceMotion ? randRange(-this.shakeIntensity, this.shakeIntensity) : 0;
    this.callbacks.onAvatarPose({
      visible: this.player.deathAnimTimer < 0.72,
      screenX: this.worldToScreenX(this.player.x) + shakeX,
      screenY: this.worldToScreenY(this.player.y) + shakeY,
      scale: this.scale,
      facing: this.player.facing,
      scaleX: this.player.scaleX,
      scaleY: this.player.scaleY,
      rotationDeg: this.player.rotationDeg,
      moving: Math.abs(this.player.vx) > 25 && this.player.onGround,
      falling: !this.player.onGround && this.player.vy > 80,
      shielded: this.player.shieldActive,
      heatRatio: this.player.heatRatio,
      hitFlash: this.player.hitFlash,
      inLava: this.player.inLava,
    });
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;

    const shakeX = this.shakeIntensity > 0.1 && !this.reduceMotion ? randRange(-this.shakeIntensity, this.shakeIntensity) : 0;
    const shakeY = this.shakeIntensity > 0.1 && !this.reduceMotion ? randRange(-this.shakeIntensity, this.shakeIntensity) : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Full-bleed scrolling illustrated volcano cavern backdrop
    this.renderBackdrop(ctx, w, h);

    // 2. Soft volcanic shaft side depth shading framing the playable column
    this.renderShaftAtmosphere(ctx, w, h);

    // 3. Ambient glowing embers drifting across full viewport
    for (const e of this.ambientEmbers) {
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x * w, e.y * h, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Illustrated platforms
    for (const p of this.platforms) {
      this.renderPlatform(ctx, p);
    }

    // 5. Contact shadow directly beneath the real <WorldAvatar /> on nearby ledge
    this.renderPlayerShadow(ctx);

    // 6. Illustrated collectibles (magma crystal gems & phoenix shield)
    for (const item of this.pickups) {
      this.renderPickup(ctx, item);
    }

    // 7. Telegraphed volcanic hazards (falling flaming boulders & erupting fire plumes)
    for (const hz of this.hazards) {
      this.renderHazard(ctx, hz);
    }

    // 8. World-space particles (dust, rocks, embers, splashes, sparkles)
    this.renderParticles(ctx);

    // 9. Rising dual-layer illustrated molten lava wave stretching edge-to-edge
    this.renderLava(ctx, w, h);

    // 10. Floating score popups
    this.renderFloatTexts(ctx);

    // 11. Subtle danger heat-glow vignette when lava closes in or player hits magma
    const danger = Math.max(this.dangerFlash, this.computeLavaDanger() * 0.65);
    if (danger > 0.06) {
      const vg = ctx.createLinearGradient(0, h, 0, h * 0.35);
      vg.addColorStop(0, `rgba(239, 68, 68, ${danger * 0.42})`);
      vg.addColorStop(0.5, `rgba(249, 115, 22, ${danger * 0.14})`);
      vg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = vg;
      ctx.fillRect(-20, 0, w + 40, h + 20);
    }

    ctx.restore();
  }

  private renderBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = this.images.shaftBg;
    if (bg) {
      const tileH = Math.max(h * 1.15, (w / bg.width) * bg.height * 0.72);
      const drawW = Math.max(w + 24, tileH * (bg.width / bg.height));
      const drawX = (w - drawW) * 0.5;
      // Seamless mirrored vertical parallax tiling as player climbs
      const scrollY = (-this.cameraY * 0.24) % tileH;
      const baseOffset = ((scrollY % tileH) + tileH) % tileH;
      const tileIdxBase = Math.floor((-this.cameraY * 0.24) / tileH);

      for (let i = -1; i <= 1; i += 1) {
        const yPos = baseOffset + i * tileH;
        if (yPos > h + 20 || yPos + tileH < -20) continue;
        const mirror = Math.abs(tileIdxBase + i) % 2 === 1;
        ctx.save();
        if (mirror) {
          ctx.translate(0, yPos + tileH);
          ctx.scale(1, -1);
          ctx.drawImage(bg, drawX, 0, drawW, tileH + 2);
        } else {
          ctx.drawImage(bg, drawX, yPos, drawW, tileH + 2);
        }
        ctx.restore();
      }

      // Soft dark volcanic readability veil so sprites & player avatar pop crisply
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      veil.addColorStop(0, 'rgba(18, 6, 12, 0.34)');
      veil.addColorStop(0.55, 'rgba(22, 8, 10, 0.16)');
      veil.addColorStop(1, 'rgba(42, 10, 4, 0.28)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1C0A10');
      g.addColorStop(0.55, '#3B1312');
      g.addColorStop(1, '#7C2D12');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private renderShaftAtmosphere(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const leftEdge = this.worldToScreenX(WALL_L);
    const rightEdge = this.worldToScreenX(WALL_R);

    if (leftEdge > 8) {
      const lg = ctx.createLinearGradient(0, 0, leftEdge + 26, 0);
      lg.addColorStop(0, 'rgba(12, 4, 6, 0.72)');
      lg.addColorStop(0.75, 'rgba(28, 10, 8, 0.42)');
      lg.addColorStop(1, 'rgba(28, 10, 8, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, leftEdge + 26, h);
    }
    if (rightEdge < w - 8) {
      const rg = ctx.createLinearGradient(w, 0, rightEdge - 26, 0);
      rg.addColorStop(0, 'rgba(12, 4, 6, 0.72)');
      rg.addColorStop(0.75, 'rgba(28, 10, 8, 0.42)');
      rg.addColorStop(1, 'rgba(28, 10, 8, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rightEdge - 26, 0, w - rightEdge + 26, h);
    }
  }

  private renderPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
    if (p.opacity <= 0.02) return;
    const screenY = this.worldToScreenY(p.y);
    if (screenY > this.viewH + 140 || screenY < -180) return;

    const img = this.images.platforms[p.kind];
    const meta = PLATFORM_SPRITE_META[p.kind];
    const jx = p.shakeAmount > 0 && !this.reduceMotion ? randRange(-p.shakeAmount, p.shakeAmount) : 0;
    const bounceOffset = Math.sin(p.bounceAnim * Math.PI) * 7;
    const sx = this.worldToScreenX(p.x + jx);
    const drawW = p.width * this.scale;
    const drawH = p.height * this.scale;
    const surfaceOffset = drawH * (meta.surfaceYFrac ?? 0.24);
    const sy = screenY - surfaceOffset + p.landingDip * this.scale - bounceOffset * this.scale;

    ctx.save();
    ctx.globalAlpha = p.opacity;

    // Subtle magical rim glow on special platforms (bounce / magma / moving)
    if (p.kind === 'bounce') {
      const glow = ctx.createRadialGradient(sx + drawW * 0.5, screenY + 6, 6, sx + drawW * 0.5, screenY + 6, drawW * 0.62);
      glow.addColorStop(0, 'rgba(45, 212, 191, 0.34)');
      glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 20, screenY - 36, drawW + 40, drawH + 50);
    } else if (p.kind === 'magma') {
      const heatAlpha = 0.28 + Math.sin(this.timeSec * 6) * 0.1 + clamp(p.heatTimer, 0, 1) * 0.35;
      const glow = ctx.createRadialGradient(sx + drawW * 0.5, screenY + 8, 8, sx + drawW * 0.5, screenY + 8, drawW * 0.64);
      glow.addColorStop(0, `rgba(251, 146, 60, ${heatAlpha})`);
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 24, screenY - 30, drawW + 48, drawH + 50);
    }

    if (img) {
      ctx.drawImage(img, sx, sy, drawW, drawH);
    }

    // Visual heating progress bar cleanly across front face of magma rock while standing on it
    if (p.kind === 'magma' && p.heatTimer > 0.05) {
      const ratio = clamp(p.heatTimer / 1.15, 0, 1);
      const barY = screenY + 14 * this.scale;
      ctx.fillStyle = 'rgba(20, 8, 4, 0.78)';
      ctx.fillRect(sx + drawW * 0.16, barY, drawW * 0.68, 6 * this.scale);
      ctx.fillStyle = ratio > 0.68 ? '#EF4444' : '#FACC15';
      ctx.fillRect(sx + drawW * 0.16, barY, drawW * 0.68 * ratio, 6 * this.scale);
    }

    ctx.restore();
  }

  private renderPlayerShadow(ctx: CanvasRenderingContext2D): void {
    if (this.player.inLava || this.player.deathAnimTimer > 0.1) return;
    let bestY = Infinity;
    for (const p of this.platforms) {
      if (p.state === 'gone' || p.opacity < 0.35) continue;
      if (p.y >= this.player.y - 2 && p.y - this.player.y < 140 && this.player.x >= p.x - 10 && this.player.x <= p.x + p.width + 10) {
        if (p.y < bestY) bestY = p.y;
      }
    }
    if (!Number.isFinite(bestY)) return;
    const dist = bestY - this.player.y;
    const frac = clamp(1 - dist / 140, 0.15, 1);
    const sx = this.worldToScreenX(this.player.x);
    const sy = this.worldToScreenY(bestY) + 2;
    ctx.save();
    ctx.globalAlpha = frac * 0.42;
    ctx.fillStyle = '#090306';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 22 * this.scale * frac, 6 * this.scale * frac, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderPickup(ctx: CanvasRenderingContext2D, item: Pickup): void {
    if (item.collected) return;
    const bobY = item.y + Math.sin(this.timeSec * 3.4 + item.bobPhase) * 6;
    const sx = this.worldToScreenX(item.x);
    const sy = this.worldToScreenY(bobY);
    if (sy > this.viewH + 90 || sy < -90) return;

    const img = item.kind === 'shield' ? this.images.shield : this.images.gem;
    const pulse = 1 + Math.sin(this.timeSec * 4.8 + item.bobPhase) * 0.08;
    const drawH = (item.kind === 'shield' ? 54 : 46) * this.scale * pulse;
    const aspect = item.kind === 'shield' ? 218 / 260 : 180 / 260;
    const drawW = drawH * aspect;

    ctx.save();
    const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, drawH * 0.72);
    if (item.kind === 'shield') {
      glow.addColorStop(0, 'rgba(103, 232, 249, 0.56)');
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    } else {
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.52)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, drawH * 0.72, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      ctx.drawImage(img, sx - drawW * 0.5, sy - drawH * 0.5, drawW, drawH);
    }
    ctx.restore();
  }

  private renderHazard(ctx: CanvasRenderingContext2D, hz: Hazard): void {
    if (hz.kind === 'boulder') {
      const sx = this.worldToScreenX(hz.x);
      if (hz.warnTimer > 0) {
        const blink = 0.45 + Math.sin(this.timeSec * 22) * 0.4;
        ctx.save();
        ctx.globalAlpha = blink;
        // Thin vertical danger sightline
        const lineG = ctx.createLinearGradient(sx, 0, sx, this.viewH * 0.48);
        lineG.addColorStop(0, 'rgba(251, 146, 60, 0.75)');
        lineG.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = lineG;
        ctx.fillRect(sx - 3, 0, 6, this.viewH * 0.48);

        // Top warning crest
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#7C2D12';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, 68);
        ctx.lineTo(sx - 15, 42);
        ctx.lineTo(sx + 15, 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      const sy = this.worldToScreenY(hz.y);
      if (sy > this.viewH + 100 || sy < -160) return;
      const drawH = 82 * this.scale;
      const drawW = drawH * (235 / 320);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(hz.rotation);
      if (this.images.boulder) {
        ctx.drawImage(this.images.boulder, -drawW * 0.5, -drawH * 0.52, drawW, drawH);
      }
      ctx.restore();
      return;
    }

    // fire_burst rising plume from lava
    const sx = this.worldToScreenX(hz.x);
    const lavaSy = this.worldToScreenY(this.lavaY);
    if (hz.warnTimer > 0) {
      const blink = 0.45 + Math.sin(this.timeSec * 20) * 0.4;
      ctx.save();
      ctx.globalAlpha = blink;
      const wg = ctx.createRadialGradient(sx, lavaSy - 8, 4, sx, lavaSy - 8, 56 * this.scale);
      wg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      wg.addColorStop(0.55, 'rgba(249, 115, 22, 0.58)');
      wg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(sx, lavaSy - 8, 56 * this.scale, 26 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (hz.height > 8 && this.images.fire) {
      const drawH = hz.height * this.scale * 1.12;
      const drawW = Math.min(126 * this.scale, drawH * 0.46 + 40 * this.scale);
      ctx.save();
      ctx.globalAlpha = clamp(hz.height / 140, 0.35, 0.96);
      ctx.drawImage(this.images.fire, sx - drawW * 0.5, lavaSy - drawH + 24 * this.scale, drawW, drawH);
      ctx.restore();
    }
  }

  private renderLava(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const sy = this.worldToScreenY(this.lavaY);
    if (sy > h + 90) return;

    // Warm molten radiance rising above the crest of the lava wave
    const glow = ctx.createLinearGradient(0, sy - 110, 0, sy + 40);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0)');
    glow.addColorStop(0.65, 'rgba(249, 115, 22, 0.34)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0.55)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, sy - 110, w, 150);

    const waveImg = this.images.lavaWave;
    if (waveImg) {
      const tileW = Math.max(560, Math.min(880, w * 0.78));
      const tileH = tileW * (waveImg.height / waveImg.width);
      // Back slower molten layer
      const offsetBack = ((this.timeSec * 32) % tileW);
      const bobBack = Math.sin(this.timeSec * 2.2) * 5;
      ctx.save();
      ctx.globalAlpha = 0.85;
      for (let x = -offsetBack - tileW; x < w + tileW; x += tileW - 4) {
        ctx.drawImage(waveImg, x, sy - tileH * 0.34 + bobBack, tileW, tileH);
      }
      ctx.restore();

      // Front brighter molten crest layer
      const offsetFront = ((this.timeSec * -54) % tileW);
      const bobFront = Math.cos(this.timeSec * 2.9) * 4;
      for (let x = -offsetFront - tileW; x < w + tileW; x += tileW - 4) {
        ctx.drawImage(waveImg, x, sy - tileH * 0.24 + bobFront, tileW, tileH);
      }

      // Solid molten body extending below wave to bottom of viewport
      const bodyTop = sy + tileH * 0.56;
      if (bodyTop < h + 40) {
        const bg = ctx.createLinearGradient(0, bodyTop, 0, h);
        bg.addColorStop(0, '#EA580C');
        bg.addColorStop(0.45, '#DC2626');
        bg.addColorStop(1, '#7F1D1D');
        ctx.fillStyle = bg;
        ctx.fillRect(0, bodyTop - 16, w, h - bodyTop + 60);
      }
    } else {
      const bg = ctx.createLinearGradient(0, sy, 0, h);
      bg.addColorStop(0, '#FEF08A');
      bg.addColorStop(0.2, '#F97316');
      bg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = bg;
      ctx.fillRect(0, sy, w, h - sy + 40);
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const sx = this.worldToScreenX(p.x);
      const sy = this.worldToScreenY(p.y);
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * this.scale * (0.4 + p.alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderFloatTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floatTexts) {
      const sx = this.worldToScreenX(f.x);
      const sy = this.worldToScreenY(f.y);
      const alpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      const fontSize = Math.round(20 * this.scale * f.scale);
      ctx.font = `900 ${fontSize}px "Secular One", "Rubik", sans-serif`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(28, 8, 4, 0.92)';
      ctx.strokeText(f.text, sx, sy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, sy);
    }
    ctx.restore();
  }

  public dispose(): void {
    this.stopLoop();
  }
}
