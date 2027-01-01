import { whosThereSound } from './soundEngine';
import {
  COINS_PER_POINT,
  MAX_LIVES,
  ROUND_DURATION_SEC,
  STAGE_H,
  STAGE_W,
  STREAK_BONUS_EVERY,
  STREAK_BONUS_POINTS,
  TREE_HOLES,
  WHOS_THERE_BACKDROP_URL,
  WHOS_THERE_CHARACTERS,
  type TreeHoleDef,
  type WhosThereCaughtBreakdown,
  type WhosThereCharacterType,
  type WhosThereHudSnapshot,
  type WhosThereRunResult,
} from './types';

type OccupantPhase = 'emerging' | 'active' | 'caught' | 'mistake' | 'retreating';

interface HoleOccupant {
  instanceId: number;
  holeId: number;
  type: WhosThereCharacterType;
  phase: OccupantPhase;
  phaseTime: number;
  popProgress: number; // 0 = hidden deep inside hole, 1 = fully peeking out
  stayDuration: number; // only used for non-hatter characters
  outElapsedSec: number; // independent timer per active Hatter!
  nextScorePenaltyAt: number; // 1, 2, 3, 4...
  nextLifeLossAt: number; // 5, 10, 15...
  swaySeed: number;
  clicked: boolean; // double-click / double-score lock
  reactionTime: number;
  penaltyFlash: number;
  lifeFlash: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'star' | 'leaf' | 'spark' | 'ring' | 'heart' | 'apple';
  rot: number;
  vRot: number;
  gravity: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subText?: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Firefly {
  bx: number;
  by: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  color: string;
  size: number;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: WhosThereHudSnapshot) => void;
  onRunFinished: (result: WhosThereRunResult) => void;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInBack(x: number): number {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return c3 * x * x * x - c1 * x * x;
}

export class WhosThereEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private reduceMotion: boolean;

  private rafId = 0;
  private running = false;
  private paused = false;
  private disposed = false;
  private lastFrameMs = 0;
  private lastHudPushMs = 0;
  private worldTime = 0;

  // Viewport transform from STAGE_W x STAGE_H -> canvas CSS pixels (cover/contain hybrid preserving full playfield!)
  private viewW = STAGE_W;
  private viewH = STAGE_H;
  private dpr = 1;
  private stageScale = 1;
  private stageOffsetX = 0;
  private stageOffsetY = 0;

  // Loaded assets
  private backdropImg: HTMLImageElement | null = null;
  private sprites: Partial<Record<WhosThereCharacterType, HTMLImageElement>> = {};
  private spriteLoadedCount = 0;

  // Match state
  private roundElapsedSec = 0;
  private timeRemainingSec = ROUND_DURATION_SEC;
  private score = 0;
  private lives = MAX_LIVES;
  private bonusEarned = 0;
  private streak = 0;
  private caughtTotal = 0;
  private caughtBreakdown: WhosThereCaughtBreakdown = {
    troll: 0,
    ghost: 0,
    hatter: 0,
    golden_hatter: 0,
  };
  private mistakes = 0;
  private pointsLost = 0;
  private nextInstanceId = 1;
  private spawnCooldown = 0.65;
  private lastSpawnHoleId = -1;
  private ended = false;

  // Entities
  private occupants = new Map<number, HoleOccupant>();
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private fireflies: Firefly[] = [];
  private holeHoverId: number | null = null;

  // Screen juice
  private shakeTime = 0;
  private shakeIntensity = 0;
  private flashColor: string | null = null;
  private flashAlpha = 0;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    reduceMotion = false,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Who\'s There.');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.reduceMotion = reduceMotion;

    this.initFireflies();
    this.preloadAssets();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.resize();
    this.render();
  }

  private handleVisibilityChange = (): void => {
    if (!document.hidden && this.running && !this.ended) {
      this.lastFrameMs = performance.now();
    }
  };

  private initFireflies(): void {
    const palette = ['253, 224, 71', '94, 250, 238', '216, 180, 254', '134, 239, 172'];
    this.fireflies = Array.from({ length: 22 }, (_, i) => ({
      bx: 90 + ((i * 113) % (STAGE_W - 180)),
      by: 80 + ((i * 89) % (STAGE_H - 180)),
      rx: 28 + (i % 4) * 14,
      ry: 16 + (i % 3) * 11,
      speed: 0.45 + (i % 5) * 0.14,
      phase: i * 1.37,
      color: palette[i % palette.length],
      size: 2.2 + (i % 3) * 1.0,
    }));
  }

  private preloadAssets(): void {
    const bg = new Image();
    bg.referrerPolicy = 'no-referrer';
    bg.onload = () => {
      if (this.disposed) return;
      this.backdropImg = bg;
      if (!this.running) this.render();
    };
    bg.onerror = () => {
      if (this.disposed) return;
      this.backdropImg = null;
    };
    bg.src = WHOS_THERE_BACKDROP_URL;

    (Object.keys(WHOS_THERE_CHARACTERS) as WhosThereCharacterType[]).forEach((key) => {
      const meta = WHOS_THERE_CHARACTERS[key];
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (this.disposed) return;
        this.sprites[key] = img;
        this.spriteLoadedCount += 1;
        if (!this.running) this.render();
      };
      img.onerror = () => {
        if (this.disposed) return;
        delete this.sprites[key];
      };
      img.src = meta.spriteUrl;
    });
  }

  public setReduceMotion(val: boolean): void {
    this.reduceMotion = val;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.viewW = rect.width;
    this.viewH = rect.height;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.viewW * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.viewH * this.dpr));

    // Fit full 1280x720 playable stage safely inside viewport with zero clipping of tree holes
    const sx = this.viewW / STAGE_W;
    const sy = this.viewH / STAGE_H;
    this.stageScale = Math.min(sx, sy);
    this.stageOffsetX = (this.viewW - STAGE_W * this.stageScale) * 0.5;
    this.stageOffsetY = (this.viewH - STAGE_H * this.stageScale) * 0.5;

    if (!this.running) {
      this.render();
    }
  }

  public startNewRun(): void {
    if (this.disposed) return;
    this.occupants.clear();
    this.particles = [];
    this.floatingTexts = [];
    this.roundElapsedSec = 0;
    this.timeRemainingSec = ROUND_DURATION_SEC;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.bonusEarned = 0;
    this.streak = 0;
    this.caughtTotal = 0;
    this.caughtBreakdown = { troll: 0, ghost: 0, hatter: 0, golden_hatter: 0 };
    this.mistakes = 0;
    this.pointsLost = 0;
    this.spawnCooldown = 0.5;
    this.lastSpawnHoleId = -1;
    this.holeHoverId = null;
    this.ended = false;
    this.paused = false;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = null;
    this.lastFrameMs = performance.now();
    this.lastHudPushMs = 0;

    whosThereSound.setIntensity(0);
    whosThereSound.startAmbience();
    this.pushHud(true);

    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.running = true;
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  public setPaused(paused: boolean): void {
    if (!this.running || this.ended) return;
    this.paused = paused;
    whosThereSound.setPaused(paused);
    if (!paused) {
      this.lastFrameMs = performance.now();
    }
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    whosThereSound.stopAll();
  }

  public dispose(): void {
    this.disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.stop();
  }

  private lastLoopErrorAt = 0;

  private loop = (now: number): void => {
    if (this.disposed || !this.running) return;
    const safeNow = Number.isFinite(now) ? now : performance.now();
    const rawDt = (safeNow - this.lastFrameMs) / 1000;
    this.lastFrameMs = safeNow;
    const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0.001, rawDt)) : 1 / 60;

    try {
      if (!this.paused) {
        this.update(dt);
      }
      if (!this.disposed && this.running) {
        this.render();
      }
      if (!this.disposed && this.running && safeNow - this.lastHudPushMs >= 90) {
        this.pushHud(false);
        this.lastHudPushMs = safeNow;
      }
    } catch (err) {
      if (safeNow - this.lastLoopErrorAt > 2000) {
        this.lastLoopErrorAt = safeNow;
        console.error('[WhosThereEngine] frame error recovered:', err);
      }
    }

    if (!this.disposed && this.running) {
      this.rafId = window.requestAnimationFrame(this.loop);
    }
  };

  private pushHud(force: boolean): void {
    if (force) this.lastHudPushMs = performance.now();
    let activeHatters = 0;
    this.occupants.forEach((occ) => {
      if (
        (occ.type === 'hatter' || occ.type === 'golden_hatter') &&
        (occ.phase === 'emerging' || occ.phase === 'active')
      ) {
        activeHatters += 1;
      }
    });
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: MAX_LIVES,
      timeRemainingSec: Math.max(0, this.timeRemainingSec),
      bonusEarned: this.bonusEarned,
      streak: this.streak,
      activeHatters,
      caughtTotal: this.caughtTotal,
      caughtBreakdown: { ...this.caughtBreakdown },
      mistakes: this.mistakes,
      pointsLost: this.pointsLost,
    });
  }

  private screenToStage(clientX: number, clientY: number): { sx: number; sy: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (!Number.isFinite(this.stageScale) || this.stageScale <= 0) {
      return { sx: -9999, sy: -9999 };
    }
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    return {
      sx: (x - this.stageOffsetX) / this.stageScale,
      sy: (y - this.stageOffsetY) / this.stageScale,
    };
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.running || this.paused || this.ended) {
      this.holeHoverId = null;
      return;
    }
    const { sx, sy } = this.screenToStage(clientX, clientY);
    const hit = this.findHitOccupant(sx, sy);
    this.holeHoverId = hit ? hit.holeId : null;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    whosThereSound.unlock();
    if (!this.running || this.paused || this.ended) return;
    const { sx, sy } = this.screenToStage(clientX, clientY);
    const occ = this.findHitOccupant(sx, sy);
    if (!occ) return;
    this.interactWithOccupant(occ);
  }

  private findHitOccupant(sx: number, sy: number): HoleOccupant | null {
    // Check front row first so overlapping depth feels completely natural
    const ordered = [...TREE_HOLES].sort((a, b) => (a.row === 'front' ? -1 : b.row === 'front' ? 1 : 0));
    for (const hole of ordered) {
      const occ = this.occupants.get(hole.id);
      if (!occ || occ.clicked) continue;
      if (occ.phase !== 'emerging' && occ.phase !== 'active') continue;
      if (occ.popProgress < 0.24) continue;

      const spriteH = 148 * hole.scale;
      const centerX = hole.cx;
      const baseBottomY = hole.cy + hole.ry * 0.72;
      const liftY = occ.popProgress * (hole.ry * 1.18 + 38 * hole.scale);
      const topY = baseBottomY - liftY - spriteH * 0.24;
      const bottomY = hole.cy + hole.ry * 0.95;
      const halfW = hole.rx * 1.18;

      if (sx >= centerX - halfW && sx <= centerX + halfW && sy >= topY && sy <= bottomY) {
        return occ;
      }
    }
    return null;
  }

  private interactWithOccupant(occ: HoleOccupant): void {
    // Hard double-click lock
    if (occ.clicked) return;
    occ.clicked = true;

    const hole = TREE_HOLES[occ.holeId];
    const meta = WHOS_THERE_CHARACTERS[occ.type];
    const burstX = hole.cx;
    const burstY = hole.cy - 28 * hole.scale;

    if (meta.isForbidden) {
      // Funny Snow White mistake! -1 life with comic dizzy reaction
      occ.phase = 'mistake';
      occ.phaseTime = 0;
      occ.reactionTime = 0;
      this.mistakes += 1;
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);

      whosThereSound.snowWhiteOops();
      this.triggerShake(13, 0.36);
      this.triggerFlash('rgba(251, 113, 133, 0.46)');

      this.spawnMistakeBurst(burstX, burstY);
      this.floatingTexts.push({
        x: burstX,
        y: burstY - 40,
        vy: -56,
        text: 'אופס! לא שלגיה!',
        subText: '-1 חיים',
        color: '#FFF7ED',
        stroke: '#BE123C',
        size: 28,
        life: 0,
        maxLife: 1.35,
      });

      this.pushHud(true);
      if (this.lives <= 0) {
        this.finishRun('no_lives');
      }
      return;
    }

    // Valid catch! Immediately stops any Hatter penalties!
    occ.phase = 'caught';
    occ.phaseTime = 0;
    occ.reactionTime = 0;

    let earned = meta.catchPoints;
    this.score += earned;
    this.caughtTotal += 1;
    if (occ.type !== 'snow_white') {
      this.caughtBreakdown[occ.type] += 1;
    }
    this.streak += 1;

    if (occ.type === 'ghost') {
      this.bonusEarned += meta.catchPoints - WHOS_THERE_CHARACTERS.troll.catchPoints;
    } else if (occ.type === 'golden_hatter') {
      this.bonusEarned += meta.catchPoints;
    }

    whosThereSound.catchCharacter(occ.type);

    if (occ.type === 'troll') {
      this.spawnTrollBurst(burstX, burstY);
      this.floatingTexts.push({
        x: burstX,
        y: burstY - 34,
        vy: -62,
        text: `+${earned}`,
        color: '#BBF7D0',
        stroke: '#14532D',
        size: 32,
        life: 0,
        maxLife: 0.9,
      });
    } else if (occ.type === 'ghost') {
      this.spawnGhostBurst(burstX, burstY);
      this.floatingTexts.push({
        x: burstX,
        y: burstY - 40,
        vy: -70,
        text: `+${earned}`,
        subText: 'ניקוד כפול!',
        color: '#E0F2FE',
        stroke: '#0369A1',
        size: 36,
        life: 0,
        maxLife: 1.15,
      });
      this.triggerFlash('rgba(56, 189, 248, 0.22)');
    } else if (occ.type === 'hatter') {
      this.spawnHatterBurst(burstX, burstY, false);
      this.triggerShake(8, 0.2);
      this.floatingTexts.push({
        x: burstX,
        y: burstY - 42,
        vy: -68,
        text: `+${earned}`,
        subText: 'נעצר!',
        color: '#FFE4E6',
        stroke: '#9F1239',
        size: 35,
        life: 0,
        maxLife: 1.1,
      });
    } else if (occ.type === 'golden_hatter') {
      this.spawnHatterBurst(burstX, burstY, true);
      this.triggerShake(14, 0.3);
      this.triggerFlash('rgba(250, 204, 21, 0.34)');
      this.floatingTexts.push({
        x: burstX,
        y: burstY - 50,
        vy: -74,
        text: `+${earned}!`,
        subText: 'בונוס מוזהב!',
        color: '#FEF9C3',
        stroke: '#854D0E',
        size: 46,
        life: 0,
        maxLife: 1.5,
      });
    }

    // Streak bonus every 5 clean catches!
    if (this.streak > 0 && this.streak % STREAK_BONUS_EVERY === 0) {
      this.score += STREAK_BONUS_POINTS;
      this.bonusEarned += STREAK_BONUS_POINTS;
      whosThereSound.streakBonus();
      this.floatingTexts.push({
        x: STAGE_W * 0.5,
        y: 138,
        vy: -36,
        text: `רצף ${this.streak}! +${STREAK_BONUS_POINTS}`,
        color: '#FDE047',
        stroke: '#713F12',
        size: 32,
        life: 0,
        maxLife: 1.35,
      });
    }

    this.pushHud(true);
  }

  private triggerShake(intensity: number, duration: number): void {
    if (this.reduceMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private triggerFlash(color: string): void {
    if (this.reduceMotion) return;
    this.flashColor = color;
    this.flashAlpha = 1;
  }

  private spawnTrollBurst(x: number, y: number): void {
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: 0.38, size: 18, color: '#4ADE80',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    const colors = ['#4ADE80', '#86EFAC', '#22C55E', '#BEF264', '#FDE047'];
    for (let i = 0; i < 16; i += 1) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
      const spd = 110 + Math.random() * 190;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        life: 0, maxLife: 0.45 + Math.random() * 0.35,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        shape: i % 2 === 0 ? 'leaf' : 'circle',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        gravity: 340,
      });
    }
  }

  private spawnGhostBurst(x: number, y: number): void {
    // Double expanding magical ring!
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: 0.52, size: 16, color: '#7DD3FC',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: 0.65, size: 8, color: '#E879F9',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    const colors = ['#E0F2FE', '#38BDF8', '#C084FC', '#FFFFFF', '#5EEAD4'];
    for (let i = 0; i < 28; i += 1) {
      const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
      const spd = 95 + Math.random() * 240;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        life: 0, maxLife: 0.6 + Math.random() * 0.45,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        shape: i % 3 === 0 ? 'star' : 'spark',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        gravity: -40,
      });
    }
  }

  private spawnHatterBurst(x: number, y: number, isGolden: boolean): void {
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: isGolden ? 0.65 : 0.44, size: 22,
      color: isGolden ? '#FACC15' : '#FB7185',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    const colors = isGolden
      ? ['#FEF08A', '#FACC15', '#F59E0B', '#FFFFFF', '#FDE047']
      : ['#FB7185', '#F43F5E', '#FDA4AF', '#C084FC', '#FDE047'];
    const count = isGolden ? 40 : 22;
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = (isGolden ? 140 : 110) + Math.random() * (isGolden ? 290 : 200);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 100,
        life: 0, maxLife: (isGolden ? 0.72 : 0.5) + Math.random() * 0.45,
        size: (isGolden ? 8 : 6) + Math.random() * 8,
        color: colors[i % colors.length],
        shape: i % 2 === 0 ? 'star' : 'spark',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        gravity: isGolden ? 260 : 320,
      });
    }
  }

  private spawnMistakeBurst(x: number, y: number): void {
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: 0.48, size: 18, color: '#FB7185',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    for (let i = 0; i < 18; i += 1) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
      const spd = 120 + Math.random() * 190;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 110,
        life: 0, maxLife: 0.65 + Math.random() * 0.35,
        size: 10 + Math.random() * 6,
        color: i % 2 === 0 ? '#EF4444' : '#FDE047',
        shape: i % 3 === 0 ? 'apple' : 'star',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
        gravity: 390,
      });
    }
  }

  private spawnLifeLossImpact(hole: TreeHoleDef, isGolden: boolean): void {
    const x = hole.cx;
    const y = hole.cy - 20 * hole.scale;
    this.triggerShake(16, 0.4);
    this.triggerFlash(isGolden ? 'rgba(234, 179, 8, 0.45)' : 'rgba(225, 29, 72, 0.5)');
    whosThereSound.loseLife();

    this.particles.push({
      x, y, vx: 0, vy: 0, life: 0, maxLife: 0.56, size: 22,
      color: isGolden ? '#FACC15' : '#F43F5E',
      shape: 'ring', rot: 0, vRot: 0, gravity: 0,
    });
    for (let i = 0; i < 14; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 100 + Math.random() * 160;
      this.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 60,
        life: 0, maxLife: 0.55 + Math.random() * 0.3,
        size: 8 + Math.random() * 5,
        color: isGolden ? '#FACC15' : '#F43F5E',
        shape: 'heart', rot: 0, vRot: 0, gravity: 240,
      });
    }
    this.floatingTexts.push({
      x,
      y: y - 78,
      vy: -48,
      text: '-1 חיים!',
      color: '#FEE2E2',
      stroke: '#881337',
      size: 36,
      life: 0,
      maxLife: 1.25,
    });
  }

  private getDifficultyProgress(): number {
    return Math.min(1, Math.max(0, this.roundElapsedSec / 58));
  }

  private pickSpawnCharacter(activeHatters: number, activeSnowWhite: number): WhosThereCharacterType {
    const d = this.getDifficultyProgress();
    const canSpawnHatter = activeHatters < (d > 0.45 ? 2 : 1) && this.roundElapsedSec >= 5.5;
    const canSpawnSnow = activeSnowWhite < 1 && this.roundElapsedSec >= 7.5;

    const weights: Array<{ type: WhosThereCharacterType; w: number }> = [
      { type: 'troll', w: 52 - d * 14 },
      { type: 'ghost', w: 28 + d * 6 },
    ];
    if (canSpawnHatter) {
      weights.push({ type: 'hatter', w: 12 + d * 12 });
      // Golden Mad Hatter is genuinely rarer (~1/4 of regular hatter!)
      if (this.roundElapsedSec >= 12) {
        weights.push({ type: 'golden_hatter', w: 3.2 + d * 3.8 });
      }
    }
    if (canSpawnSnow) {
      weights.push({ type: 'snow_white', w: 11 + d * 7 });
    }

    const total = weights.reduce((acc, item) => acc + item.w, 0);
    let r = Math.random() * total;
    for (const item of weights) {
      r -= item.w;
      if (r <= 0) return item.type;
    }
    return 'troll';
  }

  private trySpawn(): void {
    const d = this.getDifficultyProgress();
    const maxConcurrent = d < 0.2 ? 2 : d < 0.55 ? 3 : 4;
    if (this.occupants.size >= maxConcurrent) return;

    let activeHatters = 0;
    let activeSnowWhite = 0;
    this.occupants.forEach((occ) => {
      if (occ.type === 'hatter' || occ.type === 'golden_hatter') activeHatters += 1;
      if (occ.type === 'snow_white') activeSnowWhite += 1;
    });

    const candidates = TREE_HOLES.filter(
      (h) => h.unlockAtSec <= this.roundElapsedSec && !this.occupants.has(h.id),
    );
    if (candidates.length === 0) return;

    // Avoid repeating the exact same hole immediately when alternatives exist
    const filtered = candidates.filter((h) => h.id !== this.lastSpawnHoleId);
    const pool = filtered.length > 0 ? filtered : candidates;
    const hole = pool[Math.floor(Math.random() * pool.length)];

    const type = this.pickSpawnCharacter(activeHatters, activeSnowWhite);
    const meta = WHOS_THERE_CHARACTERS[type];

    // Fair stay duration for non-Hatter characters (Hatters stay until clicked!)
    let stayDuration = 2.6;
    if (type === 'troll') stayDuration = 2.75 - d * 0.85 + Math.random() * 0.45;
    else if (type === 'ghost') stayDuration = 2.25 - d * 0.7 + Math.random() * 0.35;
    else if (type === 'snow_white') stayDuration = 2.4 - d * 0.6 + Math.random() * 0.4;
    else if (meta.staysUntilClicked) stayDuration = Infinity;

    const occ: HoleOccupant = {
      instanceId: this.nextInstanceId++,
      holeId: hole.id,
      type,
      phase: 'emerging',
      phaseTime: 0,
      popProgress: 0,
      stayDuration: Math.max(1.25, stayDuration),
      outElapsedSec: 0,
      nextScorePenaltyAt: 1,
      nextLifeLossAt: 5,
      swaySeed: Math.random() * Math.PI * 2,
      clicked: false,
      reactionTime: 0,
      penaltyFlash: 0,
      lifeFlash: 0,
    };

    this.occupants.set(hole.id, occ);
    this.lastSpawnHoleId = hole.id;
    whosThereSound.popUp(type);

    // Subtle dust puff on emerging from dark tree hollow
    for (let i = 0; i < 6; i += 1) {
      this.particles.push({
        x: hole.cx + (Math.random() - 0.5) * hole.rx * 1.1,
        y: hole.cy + hole.ry * 0.35,
        vx: (Math.random() - 0.5) * 60,
        vy: -30 - Math.random() * 45,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        size: 5 + Math.random() * 5,
        color: type === 'golden_hatter' ? '#FDE047' : type === 'ghost' ? '#7DD3FC' : 'rgba(148,163,184,0.65)',
        shape: 'circle',
        rot: 0,
        vRot: 0,
        gravity: -20,
      });
    }
  }

  private update(dt: number): void {
    this.worldTime += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeIntensity = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
    }

    if (!this.ended) {
      this.roundElapsedSec += dt;
      this.timeRemainingSec = Math.max(0, ROUND_DURATION_SEC - this.roundElapsedSec);
      const d = this.getDifficultyProgress();
      whosThereSound.setIntensity(d);

      if (!Number.isFinite(this.spawnCooldown)) {
        this.spawnCooldown = 0.65;
      }
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        this.trySpawn();
        const minCd = 1.25 - d * 0.58;
        const maxCd = 1.95 - d * 0.85;
        this.spawnCooldown = Math.max(0.55, minCd + Math.random() * Math.max(0.2, maxCd - minCd));
      }
    }

    // Update occupants & independent Hatter penalty timers
    const toRemove: number[] = [];
    this.occupants.forEach((occ, holeId) => {
      occ.phaseTime += dt;
      occ.penaltyFlash = Math.max(0, occ.penaltyFlash - dt * 3.2);
      occ.lifeFlash = Math.max(0, occ.lifeFlash - dt * 2.2);

      const meta = WHOS_THERE_CHARACTERS[occ.type];
      const hole = TREE_HOLES[holeId];

      if (occ.phase === 'emerging') {
        const dur = meta.staysUntilClicked ? 0.34 : 0.28;
        const p = Math.min(1, occ.phaseTime / dur);
        occ.popProgress = easeOutBack(p);
        if (p >= 1) {
          occ.phase = 'active';
          occ.phaseTime = 0;
          occ.popProgress = 1;
        }
      } else if (occ.phase === 'active') {
        occ.popProgress = 1;
        if (meta.staysUntilClicked) {
          // Independent Hatter timer: NEVER auto-hides!
          if (!this.ended) {
            occ.outElapsedSec += dt;
            // Per-second negative score tick
            while (occ.outElapsedSec >= occ.nextScorePenaltyAt) {
              const penalty = meta.pointPenaltyPerSec;
              this.score -= penalty;
              this.pointsLost += penalty;
              occ.penaltyFlash = 1;
              occ.nextScorePenaltyAt += 1;

              whosThereSound.hatterPenaltyTick(occ.type === 'golden_hatter');
              this.floatingTexts.push({
                x: hole.cx + (Math.random() - 0.5) * 32,
                y: hole.cy - 108 * hole.scale,
                vy: -42,
                text: `-${penalty}`,
                color: occ.type === 'golden_hatter' ? '#FDE047' : '#FCA5A5',
                stroke: occ.type === 'golden_hatter' ? '#713F12' : '#7F1D1D',
                size: occ.type === 'golden_hatter' ? 30 : 25,
                life: 0,
                maxLife: 0.9,
              });
            }
            // Every 5 seconds: lose 1 life!
            while (occ.outElapsedSec >= occ.nextLifeLossAt && !this.ended) {
              occ.nextLifeLossAt += meta.lifeLossEverySec;
              occ.lifeFlash = 1;
              this.lives = Math.max(0, this.lives - 1);
              this.spawnLifeLossImpact(hole, occ.type === 'golden_hatter');
              this.pushHud(true);
              if (this.lives <= 0) {
                this.finishRun('no_lives');
                return;
              }
            }
          }
        } else if (occ.phaseTime >= occ.stayDuration) {
          occ.phase = 'retreating';
          occ.phaseTime = 0;
        }
      } else if (occ.phase === 'caught') {
        occ.reactionTime += dt;
        const dur = occ.type === 'golden_hatter' ? 0.42 : 0.28;
        if (occ.reactionTime >= dur) {
          toRemove.push(holeId);
        }
      } else if (occ.phase === 'mistake') {
        occ.reactionTime += dt;
        if (occ.reactionTime >= 0.72) {
          occ.phase = 'retreating';
          occ.phaseTime = 0;
        }
      } else if (occ.phase === 'retreating') {
        const dur = 0.26;
        const p = Math.min(1, occ.phaseTime / dur);
        occ.popProgress = Math.max(0, 1 - easeInBack(p));
        if (p >= 1) {
          toRemove.push(holeId);
        }
      }
    });
    if (this.ended) return;
    toRemove.forEach((id) => this.occupants.delete(id));

    // Update particles (bounded for flat long-session memory)
    this.particles = this.particles.filter((p) => {
      p.life += dt;
      if (p.life >= p.maxLife) return false;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.rot += p.vRot * dt;
      return true;
    });
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }

    // Update floating text callouts (bounded for flat long-session memory)
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life += dt;
      if (ft.life >= ft.maxLife) return false;
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      return true;
    });
    if (this.floatingTexts.length > 40) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 40);
    }

    if (!this.ended && this.timeRemainingSec <= 0) {
      this.finishRun('time_up');
    }
  }

  private finishRun(reason: 'time_up' | 'no_lives'): void {
    if (this.ended) return;
    this.ended = true;
    this.running = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }

    const finalScore = this.score;
    const result: WhosThereRunResult = {
      score: finalScore,
      coinsEstimate: Math.max(0, finalScore) * COINS_PER_POINT,
      timeSurvivedSec: Math.max(1, Math.round(this.roundElapsedSec)),
      bonusEarned: this.bonusEarned,
      caughtTotal: this.caughtTotal,
      caughtBreakdown: { ...this.caughtBreakdown },
      mistakes: this.mistakes,
      pointsLost: this.pointsLost,
      endedReason: reason,
    };

    whosThereSound.stopAll();
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: MAX_LIVES,
      timeRemainingSec: Math.max(0, this.timeRemainingSec),
      bonusEarned: this.bonusEarned,
      streak: this.streak,
      activeHatters: 0,
      caughtTotal: this.caughtTotal,
      caughtBreakdown: { ...this.caughtBreakdown },
      mistakes: this.mistakes,
      pointsLost: this.pointsLost,
      endedReason: reason,
    });
    this.render();
    this.callbacks.onRunFinished(result);
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    try {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Rich midnight indigo fill behind letterboxed edges
    ctx.fillStyle = '#090B1A';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Screen shake offset on impacts
    let shX = 0;
    let shY = 0;
    if (this.shakeTime > 0 && !this.reduceMotion) {
      const m = this.shakeIntensity * (this.shakeTime / 0.35);
      shX = (Math.random() - 0.5) * m * 2;
      shY = (Math.random() - 0.5) * m * 2;
    }

    // Draw full-bleed backdrop to fill wide/tall viewports seamlessly
    if (
      this.backdropImg &&
      this.backdropImg.complete &&
      this.backdropImg.naturalWidth > 0 &&
      this.backdropImg.naturalHeight > 0
    ) {
      const imgAspect = this.backdropImg.naturalWidth / this.backdropImg.naturalHeight;
      const viewAspect = this.viewW / Math.max(1, this.viewH);
      let bw = this.viewW;
      let bh = this.viewH;
      let bx = 0;
      let by = 0;
      if (viewAspect > imgAspect) {
        bh = this.viewW / imgAspect;
        by = (this.viewH - bh) * 0.5;
      } else {
        bw = this.viewH * imgAspect;
        bx = (this.viewW - bw) * 0.5;
      }
      ctx.drawImage(this.backdropImg, bx + shX * 0.35, by + shY * 0.35, bw, bh);
    }

    // Enter virtual 1280x720 stage coordinate space
    ctx.translate(this.stageOffsetX + shX, this.stageOffsetY + shY);
    ctx.scale(this.stageScale, this.stageScale);

    // Background mist layer drifting behind back row
    this.drawMistBand(ctx, 320, 0.2, '104, 214, 224', 0.14);
    this.drawMistBand(ctx, 385, -0.14, '167, 139, 250', 0.12);

    // Draw BACK row of hollow trees + characters inside them
    TREE_HOLES.filter((h) => h.row === 'back').forEach((hole) => {
      this.drawTreeHoleUnit(ctx, hole);
    });

    // Mid-depth drifting fog separating back and front rows for rich 2.5D depth
    this.drawMistBand(ctx, 488, 0.26, '124, 206, 232', 0.16);
    this.drawMistBand(ctx, 515, -0.18, '192, 132, 252', 0.11);

    // Draw FRONT row of hollow trees + characters inside them
    TREE_HOLES.filter((h) => h.row === 'front').forEach((hole) => {
      this.drawTreeHoleUnit(ctx, hole);
    });

    // Foreground fireflies drifting playfully across the clearing
    this.drawFireflies(ctx);

    // Render independent warning badges above active Hatters so they're never occluded
    TREE_HOLES.forEach((hole) => {
      const occ = this.occupants.get(hole.id);
      if (
        occ &&
        (occ.type === 'hatter' || occ.type === 'golden_hatter') &&
        (occ.phase === 'emerging' || occ.phase === 'active')
      ) {
        this.drawHatterWarningBadge(ctx, hole, occ);
      }
    });

      // Particles & floating score/penalty popups
      this.drawParticles(ctx);
      this.drawFloatingTexts(ctx);
    } finally {
      ctx.restore();
    }

    // Subtle atmospheric screen flash (impact / ghost magic / golden bonus)
    if (this.flashAlpha > 0.01 && this.flashColor) {
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = this.flashAlpha;
      const g = ctx.createRadialGradient(
        this.viewW * 0.5, this.viewH * 0.5, this.viewW * 0.18,
        this.viewW * 0.5, this.viewH * 0.5, this.viewW * 0.72,
      );
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, this.flashColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }
  }

  private drawMistBand(
    ctx: CanvasRenderingContext2D,
    yBase: number,
    speed: number,
    rgb: string,
    alpha: number,
  ): void {
    const t = this.reduceMotion ? 0 : this.worldTime;
    for (let i = 0; i < 3; i += 1) {
      const cx = STAGE_W * 0.5 + Math.sin(t * speed + i * 2.15) * 340 + (i - 1) * 290;
      const cy = yBase + Math.cos(t * 0.35 + i * 1.4) * 14;
      const rx = 280 + i * 45;
      const ry = 54;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, rx);
      grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
      grad.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.45})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFireflies(ctx: CanvasRenderingContext2D): void {
    const t = this.reduceMotion ? 0 : this.worldTime;
    for (const f of this.fireflies) {
      const fx = f.bx + Math.sin(t * f.speed + f.phase) * f.rx;
      const fy = f.by + Math.cos(t * f.speed * 0.8 + f.phase * 1.4) * f.ry;
      const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5 + f.phase * 2), 2);
      const r = f.size * 4.2;
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      grad.addColorStop(0, `rgba(${f.color}, ${(pulse * 0.9).toFixed(3)})`);
      grad.addColorStop(0.42, `rgba(${f.color}, ${(pulse * 0.28).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${f.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawTreeHoleUnit(ctx: CanvasRenderingContext2D, hole: TreeHoleDef): void {
    const occ = this.occupants.get(hole.id);
    const isUnlocked = this.roundElapsedSec >= hole.unlockAtSec;
    const isHovered = this.holeHoverId === hole.id && occ && !occ.clicked;
    const { cx, cy, rx, ry, scale } = hole;

    ctx.save();
    ctx.globalAlpha = isUnlocked ? 1 : 0.72;

    // 1. Soft mossy contact shadow under trunk
    ctx.fillStyle = 'rgba(4, 7, 18, 0.56)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 1.46, rx * 1.56, ry * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Hand-inked illustrated ancient gnarled hollow tree trunk BODY
    const trunkW = rx * 1.44;
    const trunkTop = cy - ry * 1.82;
    const trunkBot = cy + ry * 1.44;

    const barkGrad = ctx.createLinearGradient(cx - trunkW, trunkTop, cx + trunkW, trunkBot);
    barkGrad.addColorStop(0, '#3C2D46');
    barkGrad.addColorStop(0.32, '#2B2335');
    barkGrad.addColorStop(0.68, '#1E1B2B');
    barkGrad.addColorStop(1, '#121320');

    ctx.fillStyle = barkGrad;
    ctx.strokeStyle = '#070912';
    ctx.lineWidth = 4.5 * scale;
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(cx - trunkW * 1.08, trunkBot);
    // Left root flare
    ctx.quadraticCurveTo(cx - trunkW * 0.92, cy + ry * 0.75, cx - trunkW * 0.86, cy - ry * 0.15);
    ctx.quadraticCurveTo(cx - trunkW * 0.94, cy - ry * 1.05, cx - trunkW * 0.72, trunkTop + 16);
    // Top gnarled crown edge
    ctx.quadraticCurveTo(cx - trunkW * 0.28, trunkTop - 22, cx + trunkW * 0.04, trunkTop - 8);
    ctx.quadraticCurveTo(cx + trunkW * 0.44, trunkTop - 26, cx + trunkW * 0.74, trunkTop + 18);
    // Right trunk slope & root flare
    ctx.quadraticCurveTo(cx + trunkW * 0.95, cy - ry * 0.9, cx + trunkW * 0.86, cy - ry * 0.1);
    ctx.quadraticCurveTo(cx + trunkW * 0.94, cy + ry * 0.72, cx + trunkW * 1.08, trunkBot);
    // Ground base curve
    ctx.quadraticCurveTo(cx, trunkBot + 22 * scale, cx - trunkW * 1.08, trunkBot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle moonlight rim highlight along left bark edge
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.2)';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - trunkW * 0.78, trunkTop + 26);
    ctx.quadraticCurveTo(cx - trunkW * 0.88, cy - ry * 0.15, cx - trunkW * 0.82, cy + ry * 0.85);
    ctx.stroke();

    // Hand-inked vertical bark grain grooves
    ctx.strokeStyle = 'rgba(8, 10, 20, 0.58)';
    ctx.lineWidth = 2.4 * scale;
    [-0.58, -0.34, 0.34, 0.58].forEach((off, i) => {
      const gx = cx + trunkW * off;
      ctx.beginPath();
      ctx.moveTo(gx, trunkTop + 28 + (i % 2) * 14);
      ctx.quadraticCurveTo(gx + (i % 2 === 0 ? -8 : 8) * scale, cy, gx + off * 14 * scale, trunkBot - 16);
      ctx.stroke();
    });

    // Lush mossy crown cap across top of trunk
    ctx.fillStyle = hole.variant === 1 ? '#1E4E4A' : '#254D3E';
    ctx.strokeStyle = '#070912';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - trunkW * 0.76, trunkTop + 22);
    ctx.quadraticCurveTo(cx - trunkW * 0.45, trunkTop - 22, cx - trunkW * 0.08, trunkTop - 2);
    ctx.quadraticCurveTo(cx + trunkW * 0.32, trunkTop - 28, cx + trunkW * 0.76, trunkTop + 20);
    ctx.quadraticCurveTo(cx + trunkW * 0.4, trunkTop + 44, cx + trunkW * 0.08, trunkTop + 26);
    ctx.quadraticCurveTo(cx - trunkW * 0.36, trunkTop + 42, cx - trunkW * 0.76, trunkTop + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tiny glowing forest mushrooms tucked beside trunk roots
    const mushColor = hole.variant === 0 ? '#2DD4BF' : hole.variant === 1 ? '#C084FC' : '#38BDF8';
    this.drawMiniMushroom(ctx, cx - trunkW * 0.78, trunkBot - 6, 13 * scale, mushColor);
    this.drawMiniMushroom(ctx, cx + trunkW * 0.74, trunkBot - 8, 10 * scale, hole.variant === 2 ? '#F472B6' : '#2DD4BF');

    // 3. Recessed velvety-dark HOLLOW INTERIOR
    const holeGrad = ctx.createRadialGradient(cx, cy - ry * 0.1, rx * 0.1, cx, cy + ry * 0.15, rx * 1.15);
    holeGrad.addColorStop(0, '#020309');
    holeGrad.addColorStop(0.68, '#050611');
    holeGrad.addColorStop(1, '#12101F');

    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8 * scale, rx * 1.02, ry * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active danger / magic aura glowing right out of the hollow!
    if (occ) {
      const meta = WHOS_THERE_CHARACTERS[occ.type];
      const pulse = this.reduceMotion ? 0.65 : 0.55 + 0.45 * Math.sin(this.worldTime * (meta.staysUntilClicked ? 7.5 : 4.2));
      const auraGrad = ctx.createRadialGradient(cx, cy - 8 * scale, rx * 0.18, cx, cy, rx * 1.55);
      auraGrad.addColorStop(0, meta.glowColor);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = pulse * (occ.type === 'golden_hatter' ? 0.92 : isHovered ? 0.85 : 0.58);
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4 * scale, rx * 1.5, ry * 1.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle sleeping glowing eyes in dark empty holes occasionally (spooky charm!)
    if (!occ && isUnlocked && !this.reduceMotion) {
      const eyeCycle = (this.worldTime + hole.id * 4.7) % 19;
      if (eyeCycle < 2.2) {
        const ea = Math.sin((eyeCycle / 2.2) * Math.PI) * 0.55;
        ctx.fillStyle = `rgba(167, 243, 208, ${ea.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(cx - 14 * scale, cy + 12 * scale, 4.2 * scale, 2.5 * scale, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 14 * scale, cy + 12 * scale, 4.2 * scale, 2.5 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. CHARACTER clipped INSIDE the arched tree hole portal!
    if (occ) {
      this.drawOccupantClipped(ctx, hole, occ, Boolean(isHovered));
    }

    // 5. FRONT curved bark lip & rim edge (strictly in front of lower torso for true depth!)
    ctx.strokeStyle = occ && (occ.type === 'hatter' || occ.type === 'golden_hatter')
      ? (occ.type === 'golden_hatter' ? '#FACC15' : '#FB7185')
      : '#4F3E5E';
    ctx.lineWidth = occ && occ.type === 'golden_hatter' ? 6.5 * scale : 5 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8 * scale, rx * 1.03, ry * 1.08, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();

    // Dark outer crisp ink rim framing the whole hole mouth
    ctx.strokeStyle = '#070912';
    ctx.lineWidth = 5.5 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8 * scale, rx * 1.07, ry * 1.13, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Lower solid wooden bark lip covering anything below the hollow opening
    ctx.fillStyle = '#251E2E';
    ctx.strokeStyle = '#070912';
    ctx.lineWidth = 3.5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.08, cy + ry * 0.56);
    ctx.quadraticCurveTo(cx, cy + ry * 1.48, cx + rx * 1.08, cy + ry * 0.56);
    ctx.quadraticCurveTo(cx, cy + ry * 1.12, cx - rx * 1.08, cy + ry * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawMiniMushroom(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    capColor: string,
  ): void {
    ctx.save();
    // Stem
    ctx.fillStyle = '#D6D3D1';
    ctx.strokeStyle = '#09090B';
    ctx.lineWidth = 2;
    ctx.fillRect(x - size * 0.22, y - size * 0.4, size * 0.44, size * 0.65);
    ctx.strokeRect(x - size * 0.22, y - size * 0.4, size * 0.44, size * 0.65);
    // Glowing cap
    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.4, size * 0.72, size * 0.48, 0, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawOccupantClipped(
    ctx: CanvasRenderingContext2D,
    hole: TreeHoleDef,
    occ: HoleOccupant,
    isHovered: boolean,
  ): void {
    const rawImg = this.sprites[occ.type];
    const img = rawImg && rawImg.complete && rawImg.naturalWidth > 0 ? rawImg : null;
    const meta = WHOS_THERE_CHARACTERS[occ.type];
    const { cx, cy, rx, ry, scale } = hole;

    ctx.save();

    // Tall portal clip region: opens wide ABOVE the tree hole, curves tight along the BOTTOM bark lip!
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.55, cy - ry * 3.8);
    ctx.lineTo(cx + rx * 1.55, cy - ry * 3.8);
    ctx.lineTo(cx + rx * 1.55, cy + ry * 0.1);
    ctx.ellipse(cx, cy + 8 * scale, rx * 1.02, ry * 1.04, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.clip();

    // Distinct per-character motion!
    const t = this.worldTime + occ.swaySeed;
    const isHatter = occ.type === 'hatter' || occ.type === 'golden_hatter';
    const urgency = isHatter ? Math.min(1, (occ.outElapsedSec % 5) / 5) : 0;

    let offsetX = 0;
    let offsetY = 0;
    let rot = 0;
    let scaleX = 1;
    let scaleY = 1;
    let alpha = 1;

    const baseH = 166 * scale;
    const baseW = baseH * meta.aspectRatio;
    const hiddenY = cy + ry * 1.98;
    const peekY = cy + ry * 0.88 - 8 * scale;

    const yPos = hiddenY + (peekY - hiddenY) * occ.popProgress;

    if (occ.phase === 'active' || occ.phase === 'emerging') {
      if (occ.type === 'troll') {
        offsetY = Math.sin(t * 5.2) * 5 * scale;
        rot = Math.sin(t * 3.1) * 0.06;
      } else if (occ.type === 'ghost') {
        offsetX = Math.sin(t * 2.8) * 7 * scale;
        offsetY = Math.sin(t * 4.4) * 8 * scale;
        rot = Math.sin(t * 2.2) * 0.08;
        alpha = 0.88 + 0.12 * Math.sin(t * 5.5);
      } else if (isHatter) {
        const shakeAmt = (occ.type === 'golden_hatter' ? 3.5 : 2.2) + urgency * 7.5;
        offsetX = this.reduceMotion ? 0 : Math.sin(t * (22 + urgency * 18)) * shakeAmt;
        offsetY = Math.sin(t * 7.5) * 4 * scale;
        rot = Math.sin(t * 8.4) * (0.04 + urgency * 0.065);
        const throb = 1 + urgency * 0.06 * Math.sin(t * 14);
        scaleX *= throb;
        scaleY *= throb;
      } else if (occ.type === 'snow_white') {
        offsetY = Math.sin(t * 4.0) * 4 * scale;
        rot = Math.sin(t * 2.6) * 0.05;
      }
    } else if (occ.phase === 'caught') {
      const p = Math.min(1, occ.reactionTime / (occ.type === 'golden_hatter' ? 0.42 : 0.28));
      scaleX = 1 + Math.sin(p * Math.PI) * 0.34;
      scaleY = 1 - p * 0.55;
      offsetY = -p * 42 * scale;
      rot = p * (occ.type === 'golden_hatter' ? 0.65 : 0.28);
      alpha = Math.max(0, 1 - p * 1.15);
    } else if (occ.phase === 'mistake') {
      // Hilarious dizzy cartoon wobble for clicking Snow White!
      const p = occ.reactionTime;
      rot = Math.sin(p * 26) * 0.28;
      offsetX = Math.sin(p * 32) * 11 * scale;
      scaleX = 1 + Math.sin(p * 18) * 0.14;
      scaleY = 1 - Math.sin(p * 18) * 0.1;
    }

    if (isHovered) {
      scaleX *= 1.07;
      scaleY *= 1.07;
    }

    ctx.translate(cx + offsetX, yPos + offsetY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);
    ctx.globalAlpha = alpha;

    // Dangerous glowing ring / spark aura behind active Hatter!
    if (isHatter && (occ.phase === 'active' || occ.phase === 'emerging')) {
      const ringColor = occ.type === 'golden_hatter' ? 'rgba(250, 204, 21, 0.85)' : 'rgba(244, 63, 94, 0.78)';
      ctx.save();
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = occ.type === 'golden_hatter' ? 28 : 20;
      if (img) {
        ctx.drawImage(img, -baseW * 0.5, -baseH, baseW, baseH);
      }
      ctx.restore();
    } else if (occ.type === 'ghost' && img) {
      ctx.save();
      ctx.shadowColor = 'rgba(125, 211, 252, 0.85)';
      ctx.shadowBlur = 22;
      ctx.drawImage(img, -baseW * 0.5, -baseH, baseW, baseH);
      ctx.restore();
    } else if (img) {
      ctx.drawImage(img, -baseW * 0.5, -baseH, baseW, baseH);
    } else {
      // Safe fallback silhouette only if image is still loading
      ctx.fillStyle = meta.accentHex;
      ctx.beginPath();
      ctx.arc(0, -baseH * 0.5, baseW * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brief white/red impact flash on catch or penalty tick
    if (occ.penaltyFlash > 0.05) {
      ctx.fillStyle = `rgba(244, 63, 94, ${(occ.penaltyFlash * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -baseH * 0.55, baseW * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle dark occlusion fade at the bottom so character blends naturally into the dark hole
    ctx.restore();

    // Inner lower recess shadow drawn cleanly across clipped base
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8 * scale, rx * 1.02, ry * 1.04, 0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.closePath();
    const shGrad = ctx.createLinearGradient(cx, cy, cx, cy + ry * 1.1);
    shGrad.addColorStop(0, 'rgba(3, 4, 12, 0)');
    shGrad.addColorStop(1, 'rgba(3, 4, 12, 0.65)');
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.restore();
  }

  private drawHatterWarningBadge(
    ctx: CanvasRenderingContext2D,
    hole: TreeHoleDef,
    occ: HoleOccupant,
  ): void {
    const isGolden = occ.type === 'golden_hatter';
    const cyclePos = occ.outElapsedSec % 5;
    const secsLeft = Math.max(0, 5 - cyclePos);
    const progress = cyclePos / 5; // 0..1 toward next life loss
    const urgent = progress >= 0.58;

    const jitter = urgent && !this.reduceMotion ? Math.sin(this.worldTime * 36) * 2.5 : 0;
    const bx = hole.cx + jitter;
    const by = hole.cy - 154 * hole.scale;
    const r = (isGolden ? 27 : 24) * hole.scale;

    ctx.save();

    // Pulsing danger halo behind badge
    if (urgent || isGolden) {
      const pulse = 0.65 + 0.35 * Math.sin(this.worldTime * (urgent ? 18 : 7));
      const g = ctx.createRadialGradient(bx, by, r * 0.5, bx, by, r * 1.85);
      g.addColorStop(0, isGolden ? `rgba(250,204,21,${0.55 * pulse})` : `rgba(244,63,94,${0.55 * pulse})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp circular dark dial backing
    ctx.fillStyle = urgent ? '#4C0519' : isGolden ? '#422006' : '#1E1B2E';
    ctx.strokeStyle = isGolden ? '#FDE047' : urgent ? '#FDA4AF' : '#FB7185';
    ctx.lineWidth = 3 * hole.scale;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Radial countdown progress arc toward 5s life loss!
    ctx.strokeStyle = isGolden ? '#FACC15' : urgent ? '#EF4444' : '#FB7185';
    ctx.lineWidth = 5 * hole.scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(bx, by, r - 4 * hole.scale, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
    ctx.stroke();

    // Seconds remaining until life loss
    ctx.fillStyle = '#FFFDF5';
    ctx.font = `900 ${Math.round(16 * hole.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(secsLeft.toFixed(1), bx, by + 1);

    // Compact floating label above badge
    ctx.font = `900 ${Math.round(12 * hole.scale)}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#09090B';
    const label = isGolden ? 'כובען מוזהב!' : 'לחץ מהר!';
    ctx.strokeText(label, bx, by - r - 11 * hole.scale);
    ctx.fillStyle = isGolden ? '#FEF08A' : urgent ? '#FECDD3' : '#FFE4E6';
    ctx.fillText(label, bx, by - r - 11 * hole.scale);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.shape === 'ring') {
        const radius = p.size + t * 92;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - t));
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'star') {
        this.traceStar(ctx, 5, p.size, p.size * 0.45);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.shape === 'leaf') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.1, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.35, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.35, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'apple') {
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(3, -p.size * 0.75, 4, 2, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'heart') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        const s = p.size * 0.55;
        ctx.moveTo(0, s);
        ctx.bezierCurveTo(-s * 1.5, 0, -s * 1.5, -s * 1.2, 0, -s * 0.3);
        ctx.bezierCurveTo(s * 1.5, -s * 1.2, s * 1.5, 0, 0, s);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private traceStar(
    ctx: CanvasRenderingContext2D,
    points: number,
    outerR: number,
    innerR: number,
  ): void {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const ang = (i * Math.PI) / points - Math.PI * 0.5;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      const t = ft.life / ft.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
      const pop = t < 0.18 ? easeOutBack(t / 0.18) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `900 ${ft.size}px system-ui, sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = ft.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.subText) {
        ctx.font = `800 ${Math.round(ft.size * 0.56)}px system-ui, sans-serif`;
        ctx.lineWidth = 4.5;
        ctx.strokeText(ft.subText, 0, ft.size * 0.82);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(ft.subText, 0, ft.size * 0.82);
      }

      ctx.restore();
    }
  }
}
