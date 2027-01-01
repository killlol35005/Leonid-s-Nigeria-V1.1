import { ARENA_FIGHTERS, getFighterById } from './fighters';
import { arenaSound } from './soundEngine';
import {
  ARENA_FLOOR_Y,
  ARENA_LOGICAL_H,
  ARENA_LOGICAL_W,
  ARENA_STAGE_BG_URL,
  type ArenaFighterDef,
  type SpecialVisualTheme,
} from './types';

export type ClassicControlAction =
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'attack'
  | 'block'
  | 'dodge'
  | 'special';

export type ClassicFighterState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'attack'
  | 'block'
  | 'dodge'
  | 'hit'
  | 'special'
  | 'victory'
  | 'defeat';

export interface ClassicFighterHud {
  id: string;
  name: string;
  spriteUrl: string;
  hp: number;
  maxHp: number;
  special: number; // 0..100
  comboCount: number;
  state: ClassicFighterState;
  accentColor: string;
}

export interface ClassicHudSnapshot {
  player: ClassicFighterHud;
  opponent: ClassicFighterHud;
  roundTimeSec: number;
  maxRoundTimeSec: number;
  bannerText: string | null;
  bannerTone: 'gold' | 'red' | 'cyan' | null;
  hitsLanded: number;
  blocksSuccess: number;
  dodgesSuccess: number;
  specialsUsed: number;
  score: number;
  winner: 'player' | 'opponent' | 'draw' | null;
}

export interface ClassicMatchResult {
  outcome: 'win' | 'loss' | 'draw';
  heroId: string;
  opponentId: string;
  elapsedSec: number;
  score: number;
  hitsLanded: number;
  blocksSuccess: number;
  dodgesSuccess: number;
  specialsUsed: number;
  maxCombo: number;
  playerHpRemaining: number;
}

export interface ClassicEngineCallbacks {
  onHudUpdate: (hud: ClassicHudSnapshot) => void;
  onMatchEnd: (result: ClassicMatchResult) => void;
}

export const CLASSIC_ROUND_SECONDS = 90;
const CLASSIC_GRAVITY = 1950;
const CLASSIC_JUMP_VEL = -760;
const CLASSIC_MIN_X = 115;
const CLASSIC_MAX_X = ARENA_LOGICAL_W - 115;
const CLASSIC_DODGE_SPEED = 690;
const CLASSIC_DODGE_DURATION = 0.24;
const CLASSIC_DODGE_COOLDOWN = 0.72;

interface ClassicControls {
  moveLeft: boolean;
  moveRight: boolean;
  jump: boolean;
  attack: boolean;
  block: boolean;
  dodge: boolean;
  special: boolean;
}

interface ClassicFighterRuntime {
  def: ArenaFighterDef;
  isPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  special: number;
  state: ClassicFighterState;
  stateTime: number;
  stateDuration: number;
  onGround: boolean;
  attackHitApplied: boolean;
  invulnTimer: number;
  hitFlashTimer: number;
  dodgeCooldown: number;
  dodgeDir: number;
  comboCount: number;
  comboTimer: number;
  animPhase: number;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; tint: string }>;
  controls: ClassicControls;
  buffer: { attack: number; jump: number; dodge: number; special: number };
}

interface ClassicParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'star' | 'ring';
}

interface ClassicFloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  maxLife: number;
}

interface ClassicShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  theme: SpecialVisualTheme;
}

function emptyClassicControls(): ClassicControls {
  return {
    moveLeft: false,
    moveRight: false,
    jump: false,
    attack: false,
    block: false,
    dodge: false,
    special: false,
  };
}

function createClassicFighter(
  def: ArenaFighterDef,
  isPlayer: boolean,
  x: number,
  facing: 1 | -1,
): ClassicFighterRuntime {
  return {
    def,
    isPlayer,
    x,
    y: ARENA_FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: def.maxHp,
    special: 30,
    state: 'idle',
    stateTime: 0,
    stateDuration: 0,
    onGround: true,
    attackHitApplied: false,
    invulnTimer: 0,
    hitFlashTimer: 0,
    dodgeCooldown: 0,
    dodgeDir: 0,
    comboCount: 0,
    comboTimer: 0,
    animPhase: isPlayer ? 0 : Math.PI * 0.5,
    afterimages: [],
    controls: emptyClassicControls(),
    buffer: { attack: 0, jump: 0, dodge: 0, special: 0 },
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class ClassicArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: ClassicEngineCallbacks;

  private rafId: number | null = null;
  private lastTs = 0;
  private running = false;
  private paused = false;
  private ended = false;
  private disposed = false;
  private reduceMotion = false;
  private visibilityPause = false;
  private worldTime = 0;
  private hudAccum = 0;

  private bgImg: HTMLImageElement | null = null;
  private spriteCache = new Map<string, HTMLImageElement>();

  private player: ClassicFighterRuntime;
  private opponent: ClassicFighterRuntime;

  private roundTimeRemaining = CLASSIC_ROUND_SECONDS;
  private elapsedMatchSec = 0;
  private introTimer = 0;
  private introStage: 'ready' | 'fight' | 'done' = 'done';
  private outroTimer = 0;
  private winner: 'player' | 'opponent' | 'draw' | null = null;

  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeStrength = 0;
  private bannerText: string | null = null;
  private bannerTone: 'gold' | 'red' | 'cyan' | null = null;
  private bannerTimer = 0;

  private aiThinkTimer = 0.25;
  private aiAttackCooldown = 0.45;
  private aiBlockTimer = 0;

  private hitsLanded = 0;
  private blocksSuccess = 0;
  private dodgesSuccess = 0;
  private specialsUsed = 0;
  private maxCombo = 0;

  private particles: ClassicParticle[] = [];
  private texts: ClassicFloatingText[] = [];
  private shockwaves: ClassicShockwave[] = [];
  private dustMotes: Array<{ x: number; y: number; vx: number; vy: number; r: number; a: number }> = [];

  private handleVisibilityBound = () => {
    if (document.hidden && this.running && !this.ended) {
      this.visibilityPause = true;
    } else if (!document.hidden && this.visibilityPause) {
      this.visibilityPause = false;
      this.lastTs = performance.now();
    }
  };

  constructor(canvas: HTMLCanvasElement, callbacks: ClassicEngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize classic arena 2D canvas');
    this.ctx = context;
    this.callbacks = callbacks;

    this.player = createClassicFighter(ARENA_FIGHTERS[0], true, 360, 1);
    this.opponent = createClassicFighter(ARENA_FIGHTERS[1], false, 920, -1);

    for (let i = 0; i < 22; i++) {
      this.dustMotes.push({
        x: Math.random() * ARENA_LOGICAL_W,
        y: Math.random() * ARENA_LOGICAL_H,
        vx: (Math.random() - 0.5) * 20,
        vy: -14 - Math.random() * 22,
        r: 1.8 + Math.random() * 2.2,
        a: 0.25 + Math.random() * 0.4,
      });
    }

    this.preloadAssets();
    this.resize();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityBound);
    }
    this.render();
  }

  private preloadAssets(): void {
    if (typeof Image === 'undefined') return;
    const bg = new Image();
    bg.src = ARENA_STAGE_BG_URL;
    bg.onload = () => {
      if (!this.disposed && !this.running) this.render();
    };
    this.bgImg = bg;
    for (const f of ARENA_FIGHTERS) {
      this.ensureSprite(f.spriteUrl);
    }
  }

  private ensureSprite(url: string): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const cached = this.spriteCache.get(url);
    if (cached) return cached;
    const img = new Image();
    img.src = url;
    img.onload = () => {
      if (!this.disposed && !this.running) this.render();
    };
    this.spriteCache.set(url, img);
    return img;
  }

  public setReduceMotion(reduce: boolean): void {
    this.reduceMotion = reduce;
  }

  public previewFighters(heroId: string, oppId: string): void {
    if (this.running) return;
    const hero = getFighterById(heroId);
    const opp = getFighterById(oppId);
    this.ensureSprite(hero.spriteUrl);
    this.ensureSprite(opp.spriteUrl);
    this.player = createClassicFighter(hero, true, 360, 1);
    this.opponent = createClassicFighter(opp, false, 920, -1);
    this.render();
  }

  public startMatch(heroId: string, oppId: string): void {
    arenaSound.unlock();
    const hero = getFighterById(heroId);
    const opp = getFighterById(oppId);
    this.ensureSprite(hero.spriteUrl);
    this.ensureSprite(opp.spriteUrl);

    // Player on LEFT facing RIGHT, Opponent on RIGHT facing LEFT
    this.player = createClassicFighter(hero, true, 360, 1);
    this.opponent = createClassicFighter(opp, false, 920, -1);

    this.roundTimeRemaining = CLASSIC_ROUND_SECONDS;
    this.elapsedMatchSec = 0;
    this.introTimer = 1.2;
    this.introStage = 'ready';
    this.outroTimer = 0;
    this.winner = null;
    this.ended = false;
    this.paused = false;
    this.visibilityPause = false;
    this.hitstopTimer = 0;
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.aiThinkTimer = 0.25;
    this.aiAttackCooldown = 0.55;
    this.aiBlockTimer = 0;

    this.hitsLanded = 0;
    this.blocksSuccess = 0;
    this.dodgesSuccess = 0;
    this.specialsUsed = 0;
    this.maxCombo = 0;

    this.particles = [];
    this.texts = [];
    this.shockwaves = [];

    this.setBanner('היכונו לדו-קרב!', 'gold', 0.72);
    arenaSound.playBell();

    this.running = true;
    this.hudAccum = 0;
    this.emitHud();
    this.lastTs = performance.now();
    this.scheduleLoop();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.player.controls = emptyClassicControls();
      this.lastTs = performance.now();
    }
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.player.controls = emptyClassicControls();
    this.opponent.controls = emptyClassicControls();
  }

  public setControl(action: ClassicControlAction, pressed: boolean, forceTrigger = false): void {
    if (!this.running || this.paused || this.ended) return;
    const prev = this.player.controls[action];
    this.player.controls[action] = pressed;
    if (pressed && (!prev || forceTrigger)) {
      if (action === 'attack') this.player.buffer.attack = 0.18;
      if (action === 'jump') this.player.buffer.jump = 0.18;
      if (action === 'dodge') this.player.buffer.dodge = 0.16;
      if (action === 'special') this.player.buffer.special = 0.2;
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const width = Math.max(320, Math.round((rect.width || ARENA_LOGICAL_W) * dpr));
    const height = Math.max(180, Math.round((rect.height || ARENA_LOGICAL_H) * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    if (!this.running) this.render();
  }

  public dispose(): void {
    this.disposed = true;
    this.stop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityBound);
    }
  }

  private scheduleLoop(): void {
    if (this.rafId !== null || this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (ts: number): void => {
    this.rafId = null;
    if (this.disposed || !this.running) return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0, 0.05);
    try {
      if (!this.paused && !this.visibilityPause) {
        this.update(dt);
      }
      this.render();
    } catch {
      // keep loop resilient
    }
    if (this.running && !this.disposed) this.scheduleLoop();
  };

  private computeScore(): number {
    const hpPct = Math.round((this.player.hp / this.player.def.maxHp) * 100);
    const winBonus = this.winner === 'player' ? 420 : this.winner === 'draw' ? 160 : 0;
    return Math.max(
      0,
      winBonus +
        this.hitsLanded * 32 +
        this.blocksSuccess * 38 +
        this.dodgesSuccess * 42 +
        this.specialsUsed * 70 +
        this.maxCombo * 48 +
        (this.winner === 'player' ? hpPct * 3 : 0),
    );
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      player: {
        id: this.player.def.id,
        name: this.player.def.name,
        spriteUrl: this.player.def.spriteUrl,
        hp: Math.max(0, Math.round(this.player.hp)),
        maxHp: this.player.def.maxHp,
        special: Math.round(clamp(this.player.special, 0, 100)),
        comboCount: this.player.comboCount,
        state: this.player.state,
        accentColor: this.player.def.accentColor,
      },
      opponent: {
        id: this.opponent.def.id,
        name: this.opponent.def.name,
        spriteUrl: this.opponent.def.spriteUrl,
        hp: Math.max(0, Math.round(this.opponent.hp)),
        maxHp: this.opponent.def.maxHp,
        special: Math.round(clamp(this.opponent.special, 0, 100)),
        comboCount: this.opponent.comboCount,
        state: this.opponent.state,
        accentColor: this.opponent.def.accentColor,
      },
      roundTimeSec: Math.max(0, Math.ceil(this.roundTimeRemaining)),
      maxRoundTimeSec: CLASSIC_ROUND_SECONDS,
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      hitsLanded: this.hitsLanded,
      blocksSuccess: this.blocksSuccess,
      dodgesSuccess: this.dodgesSuccess,
      specialsUsed: this.specialsUsed,
      score: this.computeScore(),
      winner: this.winner,
    });
  }

  private setBanner(text: string, tone: 'gold' | 'red' | 'cyan', duration: number): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private triggerShake(strength: number, duration: number): void {
    if (this.reduceMotion) return;
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private update(dt: number): void {
    this.worldTime += dt;
    for (const m of this.dustMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -10) {
        m.y = ARENA_LOGICAL_H + 10;
        m.x = Math.random() * ARENA_LOGICAL_W;
      }
      if (m.x < -10) m.x = ARENA_LOGICAL_W + 10;
      if (m.x > ARENA_LOGICAL_W + 10) m.x = -10;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.25, dt);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0 && !this.ended) {
        this.bannerText = null;
        this.bannerTone = null;
      }
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeStrength = 0;
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.introStage !== 'done') {
      this.introTimer -= dt;
      this.player.animPhase += dt * 4.5;
      this.opponent.animPhase += dt * 4.5;
      if (this.introStage === 'ready' && this.introTimer <= 0.45) {
        this.introStage = 'fight';
        this.setBanner('קרב!', 'cyan', 0.65);
      }
      if (this.introTimer <= 0) this.introStage = 'done';
      this.hudAccum += dt;
      if (this.hudAccum >= 0.06) {
        this.hudAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.winner !== null) {
      this.outroTimer -= dt;
      this.player.animPhase += dt * 6;
      this.opponent.animPhase += dt * 6;
      if (this.outroTimer <= 0 && !this.ended) {
        this.ended = true;
        this.running = false;
        this.emitHud();
        this.callbacks.onMatchEnd({
          outcome: this.winner === 'player' ? 'win' : this.winner === 'opponent' ? 'loss' : 'draw',
          heroId: this.player.def.id,
          opponentId: this.opponent.def.id,
          elapsedSec: Math.max(1, Math.round(this.elapsedMatchSec)),
          score: this.computeScore(),
          hitsLanded: this.hitsLanded,
          blocksSuccess: this.blocksSuccess,
          dodgesSuccess: this.dodgesSuccess,
          specialsUsed: this.specialsUsed,
          maxCombo: this.maxCombo,
          playerHpRemaining: Math.max(0, Math.round(this.player.hp)),
        });
      }
      return;
    }

    this.elapsedMatchSec += dt;
    this.roundTimeRemaining = Math.max(0, this.roundTimeRemaining - dt);
    this.player.special = Math.min(100, this.player.special + dt * 7.2);
    this.opponent.special = Math.min(100, this.opponent.special + dt * 6.0);

    this.updateAi(dt);
    this.updateFighter(this.player, this.opponent, dt);
    this.updateFighter(this.opponent, this.player, dt);

    // Pushbox separation
    const dx = this.opponent.x - this.player.x;
    const minDist = 74;
    if (
      Math.abs(this.opponent.y - this.player.y) < 90 &&
      Math.abs(dx) < minDist &&
      this.player.state !== 'dodge' &&
      this.opponent.state !== 'dodge'
    ) {
      const push = (minDist - Math.abs(dx)) * 0.5;
      const sign = dx === 0 ? 1 : Math.sign(dx);
      this.player.x = clamp(this.player.x - sign * push, CLASSIC_MIN_X, CLASSIC_MAX_X);
      this.opponent.x = clamp(this.opponent.x + sign * push, CLASSIC_MIN_X, CLASSIC_MAX_X);
    }

    // Check KO or Timeout
    if (this.player.hp <= 0 || this.opponent.hp <= 0) {
      if (this.opponent.hp <= 0 && this.player.hp > 0) this.finish('player', 'נוקאאוט! ניצחון!');
      else if (this.player.hp <= 0 && this.opponent.hp > 0) this.finish('opponent', 'נוקאאוט! הפסד');
      else this.finish('draw', 'תיקו כפול!');
      return;
    }
    if (this.roundTimeRemaining <= 0) {
      const pPct = this.player.hp / this.player.def.maxHp;
      const oPct = this.opponent.hp / this.opponent.def.maxHp;
      if (pPct > oPct) this.finish('player', 'תם הזמן! ניצחון!');
      else if (oPct > pPct) this.finish('opponent', 'תם הזמן! הפסד');
      else this.finish('draw', 'תיקו מותח!');
      return;
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private finish(winner: 'player' | 'opponent' | 'draw', banner: string): void {
    this.winner = winner;
    this.outroTimer = 1.6;
    this.hitstopTimer = 0.09;
    this.triggerShake(13, 0.36);
    this.setBanner(banner, winner === 'player' ? 'gold' : winner === 'opponent' ? 'red' : 'cyan', 1.6);
    arenaSound.playResult(winner === 'player');
    if (winner === 'player') {
      this.player.state = 'victory';
      this.opponent.state = 'defeat';
      this.spawnBurst(this.player.x, this.player.y - 80, 28, '#FDE047', 'star', 360);
    } else if (winner === 'opponent') {
      this.opponent.state = 'victory';
      this.player.state = 'defeat';
      this.spawnBurst(this.opponent.x, this.opponent.y - 80, 24, '#F87171', 'spark', 320);
    } else {
      this.player.state = 'defeat';
      this.opponent.state = 'defeat';
    }
    this.emitHud();
  }

  private updateAi(dt: number): void {
    const ai = this.opponent;
    const p = this.player;
    const diff = ai.def.difficulty;
    const reaction = { easy: 0.48, medium: 0.32, hard: 0.22, champion: 0.14 }[diff];
    const blockProb = { easy: 0.16, medium: 0.3, hard: 0.45, champion: 0.56 }[diff];
    const dodgeProb = { easy: 0.08, medium: 0.18, hard: 0.28, champion: 0.38 }[diff];
    const specialProb = { easy: 0.28, medium: 0.5, hard: 0.72, champion: 0.88 }[diff];

    ai.controls = emptyClassicControls();
    this.aiThinkTimer -= dt;
    this.aiAttackCooldown = Math.max(0, this.aiAttackCooldown - dt);
    this.aiBlockTimer = Math.max(0, this.aiBlockTimer - dt);

    const dx = p.x - ai.x;
    const dist = Math.abs(dx);

    if (this.aiBlockTimer > 0) {
      ai.controls.block = true;
      return;
    }

    if ((p.state === 'attack' || p.state === 'special') && dist < 175 && this.aiThinkTimer <= 0) {
      this.aiThinkTimer = reaction;
      const roll = Math.random();
      if (roll < dodgeProb && ai.dodgeCooldown <= 0) {
        ai.controls.dodge = true;
        ai.buffer.dodge = 0.15;
        ai.controls.moveLeft = dx > 0;
        ai.controls.moveRight = dx < 0;
        return;
      }
      if (roll < dodgeProb + blockProb) {
        this.aiBlockTimer = 0.45;
        ai.controls.block = true;
        return;
      }
    }

    if (dist > 118) {
      ai.controls.moveRight = dx > 0;
      ai.controls.moveLeft = dx < 0;
    } else if (this.aiAttackCooldown <= 0) {
      if (ai.special >= 100 && Math.random() < specialProb) {
        ai.controls.special = true;
        ai.buffer.special = 0.16;
        this.aiAttackCooldown = 0.85;
      } else {
        ai.controls.attack = true;
        ai.buffer.attack = 0.16;
        this.aiAttackCooldown = reaction * 1.45 + Math.random() * 0.28;
      }
    }

    if (dist > 260 && Math.random() < dt * 0.4 && ai.onGround) {
      ai.controls.jump = true;
      ai.buffer.jump = 0.15;
    }
  }

  private updateFighter(f: ClassicFighterRuntime, foe: ClassicFighterRuntime, dt: number): void {
    f.stateTime += dt;
    f.animPhase += dt * (f.state === 'walk' ? 11 : 4.6);

    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.dodgeCooldown > 0) f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    if (f.comboTimer > 0) {
      f.comboTimer = Math.max(0, f.comboTimer - dt);
      if (f.comboTimer === 0) f.comboCount = 0;
    }
    f.buffer.attack = Math.max(0, f.buffer.attack - dt);
    f.buffer.jump = Math.max(0, f.buffer.jump - dt);
    f.buffer.dodge = Math.max(0, f.buffer.dodge - dt);
    f.buffer.special = Math.max(0, f.buffer.special - dt);

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 4.2;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    const moveDir = (f.controls.moveRight ? 1 : 0) - (f.controls.moveLeft ? 1 : 0);

    if (f.state === 'attack' || f.state === 'special') {
      const isSpecial = f.state === 'special';
      const strikeStart = isSpecial ? 0.14 : 0.08;
      const strikeEnd = isSpecial ? 0.34 : 0.2;
      if (f.stateTime >= strikeStart && f.stateTime <= strikeEnd && !f.attackHitApplied) {
        if (isSpecial) {
          f.vx = f.facing * 430;
          if (Math.random() < dt * 40) {
            f.afterimages.push({
              x: f.x,
              y: f.y,
              facing: f.facing,
              alpha: 0.65,
              tint: f.def.accentColor,
            });
          }
        }
        const range = isSpecial ? 175 : 132;
        const dx = (foe.x - f.x) * f.facing;
        const dy = Math.abs(foe.y - f.y);
        if (dx >= -25 && dx <= range && dy < 115) {
          f.attackHitApplied = true;
          this.applyHit(f, foe, isSpecial);
        }
      } else {
        f.vx *= Math.pow(0.12, dt);
      }

      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateTime = 0;
      }
    } else if (f.state === 'dodge') {
      if (Math.random() < dt * 42) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          alpha: 0.6,
          tint: '#38BDF8',
        });
      }
      f.vx = f.dodgeDir * CLASSIC_DODGE_SPEED;
      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateTime = 0;
        f.vx *= 0.25;
      }
    } else if (f.state === 'hit') {
      f.vx *= Math.pow(0.14, dt);
      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateTime = 0;
      }
    } else {
      // Face opponent automatically in classic 1v1 duel when neutral!
      if (foe.x !== f.x) {
        f.facing = foe.x >= f.x ? 1 : -1;
      }
      if (f.buffer.special > 0 && f.special >= 100) {
        f.buffer.special = 0;
        f.special = 0;
        f.state = 'special';
        f.stateTime = 0;
        f.stateDuration = 0.56;
        f.attackHitApplied = false;
        f.invulnTimer = 0.28;
        this.shockwaves.push({
          x: f.x,
          y: f.y - 54,
          radius: 16,
          maxRadius: 170,
          color: f.def.accentColor,
          life: 0.36,
          maxLife: 0.36,
          theme: f.def.specialTheme,
        });
        this.spawnBurst(f.x, f.y - 60, 18, f.def.accentColor, 'star', 290);
        this.spawnText(f.x, f.y - 138, f.def.specialName, f.def.accentColor, '#0F172A', 25);
        arenaSound.playSpecial();
        if (f.isPlayer) this.specialsUsed += 1;
      } else if (f.buffer.dodge > 0 && f.dodgeCooldown <= 0) {
        f.buffer.dodge = 0;
        f.dodgeDir = moveDir !== 0 ? moveDir : -f.facing;
        f.state = 'dodge';
        f.stateTime = 0;
        f.stateDuration = CLASSIC_DODGE_DURATION;
        f.invulnTimer = CLASSIC_DODGE_DURATION + 0.08;
        f.dodgeCooldown = CLASSIC_DODGE_COOLDOWN;
        arenaSound.playDodge();
      } else if (f.buffer.attack > 0) {
        f.buffer.attack = 0;
        f.state = 'attack';
        f.stateTime = 0;
        f.stateDuration = 0.31;
        f.attackHitApplied = false;
        f.vx = f.facing * 155;
        arenaSound.playWhoosh('unarmed');
      } else if (f.controls.block && f.onGround) {
        f.state = 'block';
        f.vx *= Math.pow(0.05, dt);
      } else {
        if (f.buffer.jump > 0 && f.onGround) {
          f.buffer.jump = 0;
          f.vy = CLASSIC_JUMP_VEL;
          f.onGround = false;
          f.state = 'jump';
          f.stateTime = 0;
          arenaSound.playJump(false);
        }
        f.vx = moveDir * f.def.speed;
        if (f.onGround) {
          f.state = moveDir !== 0 ? 'walk' : 'idle';
        } else {
          f.state = 'jump';
        }
      }
    }

    // Physics integration
    f.vy += CLASSIC_GRAVITY * dt;
    f.x = clamp(f.x + f.vx * dt, CLASSIC_MIN_X, CLASSIC_MAX_X);
    f.y += f.vy * dt;
    if (f.y >= ARENA_FLOOR_Y) {
      f.y = ARENA_FLOOR_Y;
      f.vy = 0;
      f.onGround = true;
    }
  }

  private applyHit(attacker: ClassicFighterRuntime, defender: ClassicFighterRuntime, isSpecial: boolean): void {
    if (defender.invulnTimer > 0) {
      if (defender.state === 'dodge') {
        if (defender.isPlayer) this.dodgesSuccess += 1;
        this.spawnText(defender.x, defender.y - 125, 'התחמקות!', '#38BDF8', '#082F49', 22);
      }
      return;
    }

    const rawDamage = isSpecial ? attacker.def.specialPower * 1.15 : attacker.def.attackPower * 1.15;
    const isBlocking = defender.state === 'block' && defender.onGround;
    const dmg = Math.max(
      1,
      Math.round(rawDamage * defender.def.defenseMult * (isBlocking ? 0.25 : 1)),
    );

    defender.hp = Math.max(0, defender.hp - dmg);
    defender.special = Math.min(100, defender.special + (isBlocking ? 10 : 7));
    attacker.special = Math.min(100, attacker.special + (isSpecial ? 0 : 12));

    if (isBlocking) {
      defender.vx = attacker.facing * (isSpecial ? 220 : 120);
      this.spawnBurst((attacker.x + defender.x) * 0.5, defender.y - 68, 12, '#67E8F9', 'spark', 220);
      this.spawnText(defender.x, defender.y - 128, `נחסם! -${dmg}`, '#67E8F9', '#082F49', 21);
      arenaSound.playBlock();
      if (defender.isPlayer) this.blocksSuccess += 1;
      return;
    }

    defender.state = 'hit';
    defender.stateTime = 0;
    defender.stateDuration = isSpecial ? 0.34 : 0.2;
    defender.hitFlashTimer = 0.16;
    defender.vx = attacker.facing * (isSpecial ? 410 : 210);
    if (isSpecial) defender.vy = -210;

    attacker.comboCount += 1;
    attacker.comboTimer = 2.0;
    if (attacker.isPlayer) {
      this.hitsLanded += 1;
      this.maxCombo = Math.max(this.maxCombo, attacker.comboCount);
    }

    this.hitstopTimer = isSpecial ? 0.075 : 0.035;
    this.triggerShake(isSpecial ? 12 : 5, isSpecial ? 0.25 : 0.1);
    this.spawnBurst(
      (attacker.x + defender.x) * 0.5,
      defender.y - 68,
      isSpecial ? 22 : 12,
      isSpecial ? '#FDE047' : '#FFFFFF',
      isSpecial ? 'star' : 'spark',
      isSpecial ? 360 : 220,
    );
    this.spawnText(
      defender.x,
      defender.y - 126,
      `-${dmg}`,
      isSpecial ? '#FDE047' : '#FFFFFF',
      '#1E1410',
      isSpecial ? 32 : 24,
    );
    arenaSound.playHit(isSpecial, isSpecial ? 100 : 20);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: ClassicParticle['shape'],
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const mag = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * mag,
        vy: Math.sin(ang) * mag - 25,
        size: shape === 'star' ? 6 + Math.random() * 8 : 3 + Math.random() * 5,
        color,
        life: 0.26 + Math.random() * 0.24,
        maxLife: 0.5,
        gravity: 300,
        shape,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, stroke: string, size: number): void {
    this.texts.push({
      x: clamp(x, 120, ARENA_LOGICAL_W - 120),
      y: clamp(y, 90, ARENA_LOGICAL_H - 90),
      vy: -78,
      text,
      color,
      stroke,
      size,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.save();

    const scaleX = cw / ARENA_LOGICAL_W;
    const scaleY = ch / ARENA_LOGICAL_H;
    const scale = Math.max(scaleX, scaleY);
    const offsetX = (cw - ARENA_LOGICAL_W * scale) * 0.5;
    const offsetY = (ch - ARENA_LOGICAL_H * scale) * 0.5;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, cw, ch);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (this.shakeTime > 0 && !this.reduceMotion) {
      const mag = this.shakeStrength * (this.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 1.4);
    }

    // 1. Stadium Background
    if (this.bgImg && this.bgImg.complete && this.bgImg.naturalWidth > 0) {
      ctx.drawImage(this.bgImg, 0, 0, ARENA_LOGICAL_W, ARENA_LOGICAL_H);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, ARENA_LOGICAL_H);
      sky.addColorStop(0, '#38BDF8');
      sky.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_LOGICAL_W, ARENA_LOGICAL_H);
    }

    // Subtle ground highlight ring under classic duel
    const floorGrad = ctx.createRadialGradient(
      ARENA_LOGICAL_W * 0.5,
      ARENA_FLOOR_Y + 6,
      60,
      ARENA_LOGICAL_W * 0.5,
      ARENA_FLOOR_Y + 6,
      480,
    );
    floorGrad.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
    floorGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, ARENA_FLOOR_Y - 30, ARENA_LOGICAL_W, 120);

    // 2. Ambient golden motes
    for (const m of this.dustMotes) {
      ctx.fillStyle = `rgba(254, 240, 138, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 10 * alpha + 2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Fighters
    this.drawFighter(this.opponent);
    this.drawFighter(this.player);

    // 5. Particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Floating damage/combat text
    for (const t of this.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = t.stroke;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawFighter(f: ClassicFighterRuntime): void {
    const ctx = this.ctx;
    const img = this.ensureSprite(f.def.spriteUrl);
    const height = 164 * f.def.heightScale;
    const width = height * f.def.aspectRatio;
    const baseDir = f.def.naturalFacing === 'left' ? -1 : 1;
    const flipX = f.facing * baseDir;

    // Ground shadow
    const heightAboveFloor = Math.max(0, ARENA_FLOOR_Y - f.y);
    const shadowScale = clamp(1 - heightAboveFloor / 360, 0.45, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(f.x, ARENA_FLOOR_Y + 4, 48 * shadowScale, 13 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Afterimages
    if (img && img.complete && img.naturalWidth > 0) {
      for (const ai of f.afterimages) {
        ctx.save();
        ctx.globalAlpha = ai.alpha * 0.45;
        ctx.translate(ai.x, ai.y);
        ctx.scale(ai.facing * baseDir, 1);
        ctx.drawImage(img, -width * 0.5, -height, width, height);
        ctx.restore();
      }
    }

    const bob =
      f.state === 'walk'
        ? -Math.abs(Math.sin(f.animPhase)) * 10
        : f.state === 'idle'
          ? Math.sin(f.animPhase) * 3
          : f.state === 'victory'
            ? -Math.abs(Math.sin(this.worldTime * 8)) * 16
            : 0;
    const tilt =
      f.state === 'attack'
        ? f.facing * 0.14
        : f.state === 'special'
          ? f.facing * 0.22
          : f.state === 'hit'
            ? -f.facing * 0.22
            : f.state === 'walk'
              ? f.facing * 0.06
              : f.state === 'defeat'
                ? -f.facing * 0.55
                : 0;

    ctx.save();
    ctx.translate(f.x, f.y + bob);
    ctx.rotate(tilt);

    if (f.state === 'dodge') {
      ctx.globalAlpha = 0.72;
    }

    ctx.save();
    ctx.scale(flipX, f.state === 'defeat' ? 0.8 : 1);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -width * 0.5, -height, width, height);
    } else {
      ctx.fillStyle = f.def.accentColor;
      ctx.beginPath();
      ctx.roundRect(-36, -120, 72, 120, 20);
      ctx.fill();
    }
    ctx.restore();

    // Attack slash arc
    if (f.state === 'attack' || f.state === 'special') {
      ctx.save();
      ctx.strokeStyle = f.state === 'special' ? f.def.accentColor : '#FEF08A';
      ctx.lineWidth = f.state === 'special' ? 14 : 8;
      ctx.lineCap = 'round';
      ctx.globalAlpha = Math.max(0.15, 1 - f.stateTime / f.stateDuration);
      ctx.beginPath();
      const radius = f.state === 'special' ? 115 : 85;
      if (f.facing === 1) {
        ctx.arc(24, -76, radius, -0.9, 0.85);
      } else {
        ctx.arc(-24, -76, radius, Math.PI - 0.85, Math.PI + 0.9);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Energy shield when blocking
    if (f.state === 'block') {
      ctx.save();
      ctx.strokeStyle = '#67E8F9';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(f.facing * 26, -78, 42, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Hit flash tint
    if (f.hitFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, -height * 0.5, width * 0.4, height * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // Small overhead marker for player clarity
    if (f.isPlayer) {
      ctx.save();
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#1E1410';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y - height - 10);
      ctx.lineTo(f.x - 9, f.y - height - 24);
      ctx.lineTo(f.x + 9, f.y - height - 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
