import { ARENA_FIGHTERS, getFighterById } from './fighters';
import { arenaSound } from './soundEngine';
import {
  ARENA_STAGES,
  drawStagePlatform,
  getStageById,
  preloadArenaPlatformSprites,
} from './stages';
import {
  ARENA_LOGICAL_H,
  ARENA_LOGICAL_W,
  ARENA_ROUND_SECONDS,
  ARENA_TOTAL_STOCKS,
  type ArenaFighterDef,
  type ArenaHudSnapshot,
  type ArenaMatchResult,
  type ArenaPlatform,
  type ArenaStageDef,
  type AttackDirection,
  type FighterAnimState,
  type SpecialVisualTheme,
  type WeaponAttackSpec,
  type WeaponId,
} from './types';
import {
  COLLECTIBLE_WEAPON_IDS,
  drawArenaWeapon,
  getWeaponDef,
  preloadArenaWeaponSprites,
} from './weapons';
import type {
  ArenaMpControlInput,
  ArenaMpEvent,
  ArenaMpFighterSnapshot,
  ArenaMpFramePayload,
  ArenaMpRoomSnapshot,
  ArenaMpSide,
} from './mpTypes';

export type ArenaControlAction =
  | 'moveLeft'
  | 'moveRight'
  | 'up'
  | 'crouch'
  | 'jump'
  | 'attack'
  | 'dodge'
  | 'special'
  | 'pickup';

interface ControlState {
  moveLeft: boolean;
  moveRight: boolean;
  up: boolean;
  crouch: boolean;
  jump: boolean;
  attack: boolean;
  dodge: boolean;
  special: boolean;
  pickup: boolean;
}

interface InputBuffer {
  attack: number;
  jump: number;
  dodge: number;
  special: number;
  pickup: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  tint: string;
  scaleX: number;
  scaleY: number;
  tilt: number;
}

interface WeaponDrop {
  id: number;
  weaponId: WeaponId;
  x: number;
  y: number;
  vy: number;
  landed: boolean;
  life: number;
  bobPhase: number;
  platformId: string | null;
  spawnAnim: number;
}

interface ActiveAttackMeta {
  spec: WeaponAttackSpec;
  direction: AttackDirection;
  weaponId: WeaponId;
  isSpecial: boolean;
  specialKind?: 'slash_dash' | 'meteor_slam' | 'pierce_lunge' | 'uppercut_flurry' | 'hero_sig';
  hitApplied: boolean;
}

interface FighterRuntime {
  def: ArenaFighterDef;
  isPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  /** Platform-fighter Damage % (starts at 0, grows with hits, scales knockback launch!). */
  damagePercent: number;
  stocks: number;
  kos: number;
  special: number; // 0..100 (signature meter — starts full/fast-charge for fun flashy sigs)
  weaponId: WeaponId;
  state: FighterAnimState;
  stateTime: number;
  stateDuration: number;
  onGround: boolean;
  groundPlatformId: string | null;
  dropThroughTimer: number;
  airJumpsLeft: number;
  wallSlideDir: -1 | 0 | 1; // -1 touching wall on left, +1 touching wall on right
  wallJumpLockTimer: number;
  coyoteTimer: number;
  flipAngle: number;
  spinSpeed: number;
  activeAttack: ActiveAttackMeta | null;
  invulnTimer: number;
  respawnTimer: number;
  hitFlashTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirY: number;
  comboCount: number;
  comboResetTimer: number;
  lastHitBy: 'player' | 'opponent' | null;
  lastHitTimer: number;
  animPhase: number;
  afterimages: Afterimage[];
  weaponAngle: number;
  pickupPopTimer: number;
  controls: ControlState;
  buffer: InputBuffer;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'star' | 'ring';
}

interface FloatingText {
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

interface SlashEffect {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  color: string;
  glow: string;
  angleStart: number;
  angleEnd: number;
  life: number;
  maxLife: number;
  heavy: boolean;
  kind: 'arc' | 'heavy_slam' | 'thrust' | 'flurry';
}

interface ShockwaveEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  theme: SpecialVisualTheme;
}

interface BlastPillar {
  edge: 'left' | 'right' | 'top' | 'bottom';
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface AiBrain {
  thinkTimer: number;
  attackCooldown: number;
  mode: 'chase' | 'weapon' | 'recover' | 'retreat';
  dodgeChance: number;
  specialChance: number;
  airAttackChance: number;
  reactionSec: number;
}

export interface ArenaEngineCallbacks {
  onHudUpdate: (hud: ArenaHudSnapshot) => void;
  onMatchEnd: (result: ArenaMatchResult) => void;
}

const GRAVITY = 1980;
const FAST_FALL_MULT = 1.62;
const MAX_FALL_SPEED = 980;
const WALL_SLIDE_MAX_FALL = 165;
const GROUND_JUMP_VEL = -755;
const AIR_JUMP_VEL = -690;
const WALL_JUMP_VX = 495;
const WALL_JUMP_VY = -720;
const DODGE_SPEED = 780;
const DODGE_DURATION = 0.24;
const DODGE_COOLDOWN = 0.68;
const FIGHTER_BASE_HEIGHT = 128;
const FIGHTER_HALF_W = 28;
const FIGHTER_HEIGHT_BOX = 98;
const WEAPON_SPAWN_INTERVAL = 8.5;
const MAX_WEAPON_DROPS = 2;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function emptyControls(): ControlState {
  return {
    moveLeft: false,
    moveRight: false,
    up: false,
    crouch: false,
    jump: false,
    attack: false,
    dodge: false,
    special: false,
    pickup: false,
  };
}

function emptyBuffer(): InputBuffer {
  return { attack: 0, jump: 0, dodge: 0, special: 0, pickup: 0 };
}

function createFighterRuntime(
  def: ArenaFighterDef,
  isPlayer: boolean,
  spawnX: number,
  spawnY: number,
  facing: 1 | -1,
): FighterRuntime {
  return {
    def,
    isPlayer,
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    facing,
    damagePercent: 0,
    stocks: ARENA_TOTAL_STOCKS,
    kos: 0,
    special: 60,
    weaponId: 'unarmed',
    state: 'idle',
    stateTime: 0,
    stateDuration: 0,
    onGround: true,
    groundPlatformId: null,
    dropThroughTimer: 0,
    airJumpsLeft: def.airJumps,
    wallSlideDir: 0,
    wallJumpLockTimer: 0,
    coyoteTimer: 0,
    flipAngle: 0,
    spinSpeed: 0,
    activeAttack: null,
    invulnTimer: 0,
    respawnTimer: 0,
    hitFlashTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,
    comboCount: 0,
    comboResetTimer: 0,
    lastHitBy: null,
    lastHitTimer: 0,
    animPhase: isPlayer ? 0 : Math.PI * 0.6,
    afterimages: [],
    weaponAngle: -0.5,
    pickupPopTimer: 0,
    controls: emptyControls(),
    buffer: emptyBuffer(),
  };
}

function createAiBrain(def: ArenaFighterDef): AiBrain {
  const diff = def.difficulty;
  return {
    thinkTimer: 0.22,
    attackCooldown: 0.35,
    mode: 'chase',
    reactionSec: { easy: 0.42, medium: 0.28, hard: 0.19, champion: 0.13 }[diff],
    dodgeChance: { easy: 0.1, medium: 0.22, hard: 0.34, champion: 0.44 }[diff],
    specialChance: { easy: 0.25, medium: 0.48, hard: 0.68, champion: 0.85 }[diff],
    airAttackChance: { easy: 0.18, medium: 0.36, hard: 0.56, champion: 0.72 }[diff],
  };
}

export class ArenaChampionEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: ArenaEngineCallbacks;

  private rafId: number | null = null;
  private lastTs = 0;
  private running = false;
  private paused = false;
  private ended = false;
  private disposed = false;
  private reduceMotion = false;
  private hudEmitAccum = 0;
  private visibilityPause = false;
  private worldTime = 0;

  // Real-time online multiplayer mirror mode (leaves single-player AI mode untouched)
  private onlineMode = false;
  private onlineMySide: ArenaMpSide = 'a';
  private onlinePlayerName = '';
  private onlineOpponentName = '';
  private onlineTargetSelf: ArenaMpFighterSnapshot | null = null;
  private onlineTargetOpp: ArenaMpFighterSnapshot | null = null;
  private onlineLastTick = -1;
  private onlineInputCallback: ((input: ArenaMpControlInput) => void) | null = null;
  private onlineInputSeq = { jumpSeq: 0, attackSeq: 0, dodgeSeq: 0, specialSeq: 0, pickupSeq: 0 };

  private stage: ArenaStageDef = ARENA_STAGES[0];
  private bgCache = new Map<string, HTMLImageElement>();
  private spriteCache = new Map<string, HTMLImageElement>();

  private player: FighterRuntime;
  private opponent: FighterRuntime;
  private ai: AiBrain;

  private weaponDrops: WeaponDrop[] = [];
  private nextDropId = 1;
  private weaponSpawnTimer = 2.6;
  private initialWeaponsSpawned = false;

  private roundTimeRemaining = ARENA_ROUND_SECONDS;
  private elapsedMatchSec = 0;
  private introTimer = 0;
  private introStage: 'ready' | 'fight' | 'done' = 'done';
  private outroTimer = 0;
  private winner: 'player' | 'opponent' | 'draw' | null = null;

  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeStrength = 0;
  private specialFlashTimer = 0;

  // Dynamic platform-fighter camera (smoothly follows both fighters & zooms out during big launches)
  private camX = ARENA_LOGICAL_W * 0.5;
  private camY = ARENA_LOGICAL_H * 0.5;
  private camZoom = 1.0;

  private bannerText: string | null = null;
  private bannerTone: 'gold' | 'red' | 'cyan' | null = null;
  private bannerTimer = 0;

  // Match telemetry / scoring
  private hitsLanded = 0;
  private blocksSuccess = 0;
  private dodgesSuccess = 0;
  private specialsUsed = 0;
  private weaponsPicked = 0;
  private damageDealt = 0;
  private damageTaken = 0;
  private maxCombo = 0;

  // FX pools
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private slashes: SlashEffect[] = [];
  private shockwaves: ShockwaveEffect[] = [];
  private blastPillars: BlastPillar[] = [];
  private ambientMotes: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    a: number;
    color: string;
  }> = [];

  private handleVisibilityBound = () => {
    if (document.hidden && this.running && !this.ended) {
      this.visibilityPause = true;
    } else if (!document.hidden && this.visibilityPause) {
      this.visibilityPause = false;
      this.lastTs = performance.now();
    }
  };

  constructor(canvas: HTMLCanvasElement, callbacks: ArenaEngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.stage = ARENA_STAGES[0];
    const defaultHero = ARENA_FIGHTERS[0];
    const defaultOpp = ARENA_FIGHTERS[1];
    // Player on LEFT facing RIGHT (+1), Opponent on RIGHT facing LEFT (-1)
    this.player = createFighterRuntime(
      defaultHero,
      true,
      this.stage.playerSpawn.x,
      this.stage.playerSpawn.y,
      1,
    );
    this.opponent = createFighterRuntime(
      defaultOpp,
      false,
      this.stage.opponentSpawn.x,
      this.stage.opponentSpawn.y,
      -1,
    );
    this.ai = createAiBrain(defaultOpp);

    this.initAmbientMotes();
    this.preloadAssets();
    this.resize();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityBound);
    }

    this.render();
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    const type = this.stage.ambientType;
    const count = type === 'snow' ? 36 : 24;
    for (let i = 0; i < count; i++) {
      this.ambientMotes.push({
        x: Math.random() * ARENA_LOGICAL_W,
        y: Math.random() * ARENA_LOGICAL_H,
        vx: type === 'snow' ? -22 - Math.random() * 24 : (Math.random() - 0.5) * 28,
        vy: type === 'snow' ? 42 + Math.random() * 44 : -16 - Math.random() * 28,
        r: type === 'snow' ? 2.2 + Math.random() * 2.8 : 1.8 + Math.random() * 2.6,
        a: 0.3 + Math.random() * 0.45,
        color:
          type === 'embers'
            ? i % 2 === 0
              ? '#FDE047'
              : '#FB923C'
            : type === 'snow'
              ? '#E0F2FE'
              : type === 'gold'
                ? '#FDE68A'
                : '#FFFFFF',
      });
    }
  }

  private preloadAssets(): void {
    if (typeof Image === 'undefined') return;
    for (const s of ARENA_STAGES) {
      this.ensureBgLoaded(s.bgUrl);
    }
    for (const fighter of ARENA_FIGHTERS) {
      this.ensureSpriteLoaded(fighter.spriteUrl);
    }
    preloadArenaPlatformSprites();
    preloadArenaWeaponSprites();
  }

  private ensureBgLoaded(url: string): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    const cached = this.bgCache.get(url);
    if (cached) return cached;
    const img = new Image();
    img.src = url;
    img.onload = () => {
      if (!this.disposed && !this.running) this.render();
    };
    this.bgCache.set(url, img);
    return img;
  }

  private ensureSpriteLoaded(url: string): HTMLImageElement | null {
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

  public previewFighters(heroId: string, opponentId: string, stageId?: string): void {
    if (this.running) return;
    if (stageId) {
      this.stage = getStageById(stageId);
      this.ensureBgLoaded(this.stage.bgUrl);
      this.initAmbientMotes();
    }
    const hero = getFighterById(heroId);
    const opp = getFighterById(opponentId);
    this.ensureSpriteLoaded(hero.spriteUrl);
    this.ensureSpriteLoaded(opp.spriteUrl);
    this.player = createFighterRuntime(hero, true, this.stage.playerSpawn.x, this.stage.playerSpawn.y, 1);
    this.opponent = createFighterRuntime(opp, false, this.stage.opponentSpawn.x, this.stage.opponentSpawn.y, -1);
    this.camX = ARENA_LOGICAL_W * 0.5;
    this.camY = ARENA_LOGICAL_H * 0.48;
    this.camZoom = 1.0;
    this.render();
  }

  public startMatch(heroId: string, opponentId: string, stageId?: string): void {
    arenaSound.unlock();
    if (stageId) {
      this.stage = getStageById(stageId);
    }
    this.ensureBgLoaded(this.stage.bgUrl);
    const hero = getFighterById(heroId);
    const opp = getFighterById(opponentId);
    this.ensureSpriteLoaded(hero.spriteUrl);
    this.ensureSpriteLoaded(opp.spriteUrl);

    // Player starts on LEFT facing RIGHT (+1), Opponent starts on RIGHT facing LEFT (-1)
    this.player = createFighterRuntime(hero, true, this.stage.playerSpawn.x, this.stage.playerSpawn.y, 1);
    this.opponent = createFighterRuntime(opp, false, this.stage.opponentSpawn.x, this.stage.opponentSpawn.y, -1);
    this.ai = createAiBrain(opp);

    this.weaponDrops = [];
    this.weaponSpawnTimer = 2.4;
    this.initialWeaponsSpawned = false;

    this.roundTimeRemaining = ARENA_ROUND_SECONDS;
    this.elapsedMatchSec = 0;
    this.introTimer = 1.25;
    this.introStage = 'ready';
    this.outroTimer = 0;
    this.winner = null;
    this.ended = false;
    this.paused = false;
    this.visibilityPause = false;
    this.hitstopTimer = 0;
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.specialFlashTimer = 0;
    this.camX = ARENA_LOGICAL_W * 0.5;
    this.camY = ARENA_LOGICAL_H * 0.48;
    this.camZoom = 1.02;

    this.hitsLanded = 0;
    this.blocksSuccess = 0;
    this.dodgesSuccess = 0;
    this.specialsUsed = 0;
    this.weaponsPicked = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.maxCombo = 0;

    this.particles = [];
    this.floatingTexts = [];
    this.slashes = [];
    this.shockwaves = [];
    this.blastPillars = [];
    this.initAmbientMotes();

    this.setBanner('העיפו את היריב מהזירה!', 'gold', 0.8);
    arenaSound.playBell();

    this.running = true;
    this.hudEmitAccum = 0;
    this.emitHud();
    this.lastTs = performance.now();
    this.scheduleLoop();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.player.controls = emptyControls();
      this.lastTs = performance.now();
    }
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.player.controls = emptyControls();
    this.opponent.controls = emptyControls();
  }

  public setOnlineInputCallback(cb: ((input: ArenaMpControlInput) => void) | null): void {
    this.onlineInputCallback = cb;
  }

  public exitOnlineMode(): void {
    this.onlineMode = false;
    this.onlineTargetSelf = null;
    this.onlineTargetOpp = null;
    this.onlineLastTick = -1;
    this.onlinePlayerName = '';
    this.onlineOpponentName = '';
    this.onlineInputSeq = { jumpSeq: 0, attackSeq: 0, dodgeSeq: 0, specialSeq: 0, pickupSeq: 0 };
  }

  public startOnlineMatch(snap: ArenaMpRoomSnapshot, myUid: string): void {
    arenaSound.unlock();
    this.onlineMode = true;
    this.onlineLastTick = -1;
    this.onlineInputSeq = { jumpSeq: 0, attackSeq: 0, dodgeSeq: 0, specialSeq: 0, pickupSeq: 0 };
    this.paused = false;
    this.ended = false;
    this.visibilityPause = false;
    this.winner = null;
    this.hitstopTimer = 0;
    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.specialFlashTimer = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.slashes = [];
    this.shockwaves = [];
    this.blastPillars = [];
    this.weaponDrops = [];

    this.stage = getStageById(snap.stageId);
    this.ensureBgLoaded(this.stage.bgUrl);
    this.initAmbientMotes();

    this.onlineMySide = snap.playerA.uid === myUid ? 'a' : 'b';
    const myMeta = this.onlineMySide === 'a' ? snap.playerA : snap.playerB || snap.playerA;
    const oppMeta = this.onlineMySide === 'a' ? snap.playerB || snap.playerA : snap.playerA;
    this.onlinePlayerName = myMeta.username;
    this.onlineOpponentName = oppMeta.username;

    const myDef = getFighterById(myMeta.heroId);
    const oppDef = getFighterById(oppMeta.heroId);
    this.ensureSpriteLoaded(myDef.spriteUrl);
    this.ensureSpriteLoaded(oppDef.spriteUrl);

    const mySpawn = this.onlineMySide === 'a' ? this.stage.playerSpawn : this.stage.opponentSpawn;
    const oppSpawn = this.onlineMySide === 'a' ? this.stage.opponentSpawn : this.stage.playerSpawn;
    this.player = createFighterRuntime(myDef, true, mySpawn.x, mySpawn.y, this.onlineMySide === 'a' ? 1 : -1);
    this.opponent = createFighterRuntime(oppDef, false, oppSpawn.x, oppSpawn.y, this.onlineMySide === 'a' ? -1 : 1);

    this.camX = ARENA_LOGICAL_W * 0.5;
    this.camY = ARENA_LOGICAL_H * 0.48;
    this.camZoom = 1.02;

    this.applyOnlineRoomSnapshot(snap, myUid, true);
    this.running = true;
    this.lastTs = performance.now();
    this.scheduleLoop();
  }

  public applyOnlineRoomSnapshot(snap: ArenaMpRoomSnapshot, myUid: string, snapImmediate = false): void {
    if (!this.onlineMode) return;
    if (snap.stageId !== this.stage.id) {
      this.stage = getStageById(snap.stageId);
      this.ensureBgLoaded(this.stage.bgUrl);
      this.initAmbientMotes();
    }
    this.onlineMySide = snap.playerA.uid === myUid ? 'a' : 'b';
    const myMeta = this.onlineMySide === 'a' ? snap.playerA : snap.playerB || snap.playerA;
    const oppMeta = this.onlineMySide === 'a' ? snap.playerB || snap.playerA : snap.playerA;
    this.onlinePlayerName = myMeta.username;
    this.onlineOpponentName = oppMeta.username;
    this.roundTimeRemaining = snap.roundTimeSec;
    this.bannerText = snap.bannerText;
    this.bannerTone = snap.bannerTone;
    this.hitstopTimer = snap.hitstopTimer;
    this.specialFlashTimer = snap.specialFlashTimer;

    if (snap.status === 'finished') {
      this.ended = true;
      this.winner =
        snap.winnerSide === 'draw'
          ? 'draw'
          : snap.winnerSide === this.onlineMySide
            ? 'player'
            : snap.winnerSide
              ? 'opponent'
              : null;
    }

    const selfSnap = snap.fighters.find((f) => f.side === this.onlineMySide) || null;
    const oppSnap = snap.fighters.find((f) => f.side !== this.onlineMySide) || null;
    if (selfSnap) {
      this.onlineTargetSelf = selfSnap;
      if (snapImmediate) this.copyFighterSnap(this.player, selfSnap, true);
    }
    if (oppSnap) {
      this.onlineTargetOpp = oppSnap;
      if (snapImmediate) this.copyFighterSnap(this.opponent, oppSnap, true);
    }
    this.weaponDrops = snap.drops.map((d) => ({
      id: d.id,
      weaponId: d.weaponId,
      x: d.x,
      y: d.y,
      vy: 0,
      landed: d.landed,
      life: 10,
      bobPhase: d.bobPhase,
      platformId: null,
      spawnAnim: d.spawnAnim,
    }));
    this.emitHud();
  }

  public applyOnlineFrame(frame: ArenaMpFramePayload, myUid: string): void {
    if (!this.onlineMode) return;
    if (frame.tick < this.onlineLastTick) return;
    this.onlineLastTick = frame.tick;
    this.roundTimeRemaining = frame.roundTimeSec;
    this.bannerText = frame.bannerText;
    this.bannerTone = frame.bannerTone;
    this.hitstopTimer = frame.hitstopTimer;
    this.specialFlashTimer = frame.specialFlashTimer;

    const mySide: ArenaMpSide = this.onlineMySide || (frame.fighters[0]?.uid === myUid ? 'a' : 'b');
    const selfSnap = frame.fighters.find((f) => f.side === mySide);
    const oppSnap = frame.fighters.find((f) => f.side !== mySide);
    if (selfSnap) this.onlineTargetSelf = selfSnap;
    if (oppSnap) this.onlineTargetOpp = oppSnap;

    this.weaponDrops = frame.drops.map((d) => ({
      id: d.id,
      weaponId: d.weaponId,
      x: d.x,
      y: d.y,
      vy: 0,
      landed: d.landed,
      life: 10,
      bobPhase: d.bobPhase,
      platformId: null,
      spawnAnim: d.spawnAnim,
    }));

    for (const ev of frame.events) {
      this.applyOnlineEvent(ev);
    }
    this.emitHud();
  }

  private copyFighterSnap(target: FighterRuntime, s: ArenaMpFighterSnapshot, immediate: boolean): void {
    const def = getFighterById(s.heroId);
    if (target.def.id !== def.id) {
      target.def = def;
      this.ensureSpriteLoaded(def.spriteUrl);
    }
    const dist = Math.hypot(s.x - target.x, s.y - target.y);
    if (immediate || dist > 220) {
      target.x = s.x;
      target.y = s.y;
    }
    target.vx = s.vx;
    target.vy = s.vy;
    target.facing = s.facing;
    target.damagePercent = s.damagePercent;
    target.stocks = s.stocks;
    target.kos = s.kos;
    target.special = s.special;
    target.weaponId = s.weaponId;
    target.state = s.state;
    target.stateTime = s.stateTime;
    target.stateDuration = s.stateDuration;
    target.onGround = s.onGround;
    target.wallSlideDir = s.wallSlideDir;
    target.flipAngle = s.flipAngle;
    target.invulnTimer = s.invulnTimer;
    target.hitFlashTimer = s.hitFlashTimer;
    target.pickupPopTimer = s.pickupPopTimer;
    target.comboCount = s.comboCount;
    if (s.activeAttack) {
      const wep = getWeaponDef(s.activeAttack.weaponId);
      const spec = s.activeAttack.isSpecial ? wep.special : wep.light;
      target.activeAttack = {
        spec: { ...spec, startup: s.activeAttack.startup, active: s.activeAttack.active },
        direction: s.activeAttack.direction,
        weaponId: s.activeAttack.weaponId,
        isSpecial: s.activeAttack.isSpecial,
        hitApplied: false,
      };
    } else {
      target.activeAttack = null;
    }
  }

  private applyOnlineEvent(ev: ArenaMpEvent): void {
    switch (ev.kind) {
      case 'slash':
        this.slashes.push({
          x: ev.x,
          y: ev.y,
          facing: ev.facing,
          radius: ev.radius,
          color: ev.color,
          glow: ev.glow,
          angleStart: ev.angleStart,
          angleEnd: ev.angleEnd,
          life: ev.life,
          maxLife: ev.life,
          heavy: ev.heavy,
          kind: ev.style,
        });
        break;
      case 'shockwave':
        this.shockwaves.push({
          x: ev.x,
          y: ev.y,
          radius: 20,
          maxRadius: ev.maxRadius,
          color: ev.color,
          life: ev.life,
          maxLife: ev.life,
          theme: ev.theme,
        });
        break;
      case 'burst':
        this.spawnBurst(ev.x, ev.y, ev.count, ev.color, ev.shape, ev.speed);
        break;
      case 'ring':
        this.spawnRing(ev.x, ev.y, ev.size, ev.color);
        break;
      case 'dust':
        this.spawnDust(ev.x, ev.y, ev.count);
        break;
      case 'text':
        this.spawnText(ev.x, ev.y, ev.text, ev.color, ev.stroke, ev.size);
        break;
      case 'blast':
        this.blastPillars.push({
          edge: ev.edge,
          x: ev.x,
          y: ev.y,
          color: ev.color,
          life: 0.56,
          maxLife: 0.56,
        });
        break;
      case 'shake':
        this.triggerShake(ev.strength, ev.duration);
        break;
      case 'sfx':
        if (ev.sound === 'jump') arenaSound.playJump(false);
        else if (ev.sound === 'air_jump') arenaSound.playJump(true);
        else if (ev.sound === 'dodge') arenaSound.playDodge();
        else if (ev.sound === 'whoosh' && ev.weaponId) arenaSound.playWhoosh(ev.weaponId);
        else if (ev.sound === 'hit') arenaSound.playHit(false, ev.damagePercent || 0);
        else if (ev.sound === 'heavy_hit') arenaSound.playHit(true, ev.damagePercent || 0);
        else if (ev.sound === 'special') arenaSound.playSpecial();
        else if (ev.sound === 'pickup') arenaSound.playPickup();
        else if (ev.sound === 'ko') arenaSound.playRingOut();
        else if (ev.sound === 'win') arenaSound.playResult(true);
        else if (ev.sound === 'loss') arenaSound.playResult(false);
        break;
    }
  }

  private emitOnlineInput(): void {
    if (!this.onlineMode || !this.onlineInputCallback) return;
    const c = this.player.controls;
    this.onlineInputCallback({
      moveLeft: c.moveLeft,
      moveRight: c.moveRight,
      up: c.up,
      crouch: c.crouch,
      jump: c.jump,
      attack: c.attack,
      dodge: c.dodge,
      special: c.special,
      pickup: c.pickup,
      jumpSeq: this.onlineInputSeq.jumpSeq,
      attackSeq: this.onlineInputSeq.attackSeq,
      dodgeSeq: this.onlineInputSeq.dodgeSeq,
      specialSeq: this.onlineInputSeq.specialSeq,
      pickupSeq: this.onlineInputSeq.pickupSeq,
    });
  }

  public setControl(action: ArenaControlAction, pressed: boolean, forceTrigger = false): void {
    if (!this.running || this.paused || this.ended) return;
    const prev = this.player.controls[action];
    this.player.controls[action] = pressed;

    if (pressed && (!prev || forceTrigger)) {
      if (action === 'attack') {
        this.player.buffer.attack = 0.2;
        this.onlineInputSeq.attackSeq += 1;
      }
      if (action === 'jump') {
        this.player.buffer.jump = 0.2;
        this.onlineInputSeq.jumpSeq += 1;
      }
      if (action === 'dodge') {
        this.player.buffer.dodge = 0.18;
        this.onlineInputSeq.dodgeSeq += 1;
      }
      if (action === 'special') {
        this.player.buffer.special = 0.2;
        this.onlineInputSeq.specialSeq += 1;
      }
      if (action === 'pickup') {
        this.player.buffer.pickup = 0.2;
        this.onlineInputSeq.pickupSeq += 1;
      }
    }

    if (this.onlineMode && (pressed !== prev || (pressed && forceTrigger))) {
      this.emitOnlineInput();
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
      // Safe guard to keep the match alive
    }

    if (this.running && !this.disposed) {
      this.scheduleLoop();
    }
  };

  public stepSimulation(dt: number): void {
    this.update(clamp(dt, 0, 0.05));
  }

  public getHudSnapshot(): ArenaHudSnapshot {
    const pWep = getWeaponDef(this.player.weaponId);
    const oWep = getWeaponDef(this.opponent.weaponId);
    return {
      stageId: this.stage.id,
      stageName: this.stage.name,
      player: {
        id: this.player.def.id,
        name: this.onlineMode && this.onlinePlayerName ? this.onlinePlayerName : this.player.def.name,
        spriteUrl: this.player.def.spriteUrl,
        damagePercent: Math.round(this.player.damagePercent),
        stocks: this.player.stocks,
        maxStocks: ARENA_TOTAL_STOCKS,
        kos: this.player.kos,
        weaponId: this.player.weaponId,
        weaponName: pWep.name,
        weaponAccent: pWep.accentColor,
        special: Math.round(clamp(this.player.special, 0, 100)),
        animState: this.player.state,
        comboCount: this.player.comboCount,
        jumpsRemaining: 999,
        accentColor: this.player.def.accentColor,
        facing: this.player.facing,
      },
      opponent: {
        id: this.opponent.def.id,
        name: this.onlineMode && this.onlineOpponentName ? this.onlineOpponentName : this.opponent.def.name,
        spriteUrl: this.opponent.def.spriteUrl,
        damagePercent: Math.round(this.opponent.damagePercent),
        stocks: this.opponent.stocks,
        maxStocks: ARENA_TOTAL_STOCKS,
        kos: this.opponent.kos,
        weaponId: this.opponent.weaponId,
        weaponName: oWep.name,
        weaponAccent: oWep.accentColor,
        special: Math.round(clamp(this.opponent.special, 0, 100)),
        animState: this.opponent.state,
        comboCount: this.opponent.comboCount,
        jumpsRemaining: this.opponent.airJumpsLeft,
        accentColor: this.opponent.def.accentColor,
        facing: this.opponent.facing,
      },
      roundTimeSec: Math.max(0, Math.ceil(this.roundTimeRemaining)),
      maxRoundTimeSec: ARENA_ROUND_SECONDS,
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      hitsLanded: this.hitsLanded,
      blocksSuccess: this.blocksSuccess,
      dodgesSuccess: this.dodgesSuccess,
      specialsUsed: this.specialsUsed,
      weaponsPicked: this.weaponsPicked,
      damageDealt: Math.round(this.damageDealt),
      damageTaken: Math.round(this.damageTaken),
      maxCombo: this.maxCombo,
      score: this.computeScore(),
      winner: this.winner,
    };
  }

  private computeScore(): number {
    const winBonus = this.winner === 'player' ? 450 : this.winner === 'draw' ? 180 : 0;
    const stockBonus = this.player.stocks * 180;
    const koBonus = this.player.kos * 220;
    const combatScore =
      Math.round(this.damageDealt * 2.0) +
      this.dodgesSuccess * 45 +
      this.specialsUsed * 75 +
      this.weaponsPicked * 35 +
      this.maxCombo * 55;
    return Math.max(0, combatScore + winBonus + stockBonus + koBonus);
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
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
    this.updateAmbientMotes(dt);
    this.updateEffects(dt);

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

    if (this.specialFlashTimer > 0) {
      this.specialFlashTimer = Math.max(0, this.specialFlashTimer - dt);
    }

    // Online multiplayer mirror update: server is authoritative, client smoothly interpolates!
    if (this.onlineMode) {
      const lerp = Math.min(1, dt * 18);
      if (this.onlineTargetSelf) {
        this.copyFighterSnap(this.player, this.onlineTargetSelf, false);
        this.player.x += (this.onlineTargetSelf.x - this.player.x) * lerp;
        this.player.y += (this.onlineTargetSelf.y - this.player.y) * lerp;
        this.player.animPhase += dt * (this.player.state === 'run' ? 15 : this.player.state === 'walk' ? 10 : 4.6);
      }
      if (this.onlineTargetOpp) {
        this.copyFighterSnap(this.opponent, this.onlineTargetOpp, false);
        this.opponent.x += (this.onlineTargetOpp.x - this.opponent.x) * lerp;
        this.opponent.y += (this.onlineTargetOpp.y - this.opponent.y) * lerp;
        this.opponent.animPhase += dt * (this.opponent.state === 'run' ? 15 : this.opponent.state === 'walk' ? 10 : 4.6);
      }
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Crisp hitstop freeze-frame on heavy blows
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Dynamic platform-fighter camera tracking both fighters
    this.updateCamera(dt);

    // Intro beat
    if (this.introStage !== 'done') {
      this.introTimer -= dt;
      this.player.animPhase += dt * 4.5;
      this.opponent.animPhase += dt * 4.5;
      if (this.introStage === 'ready' && this.introTimer <= 0.45) {
        this.introStage = 'fight';
        this.setBanner('קרב!', 'cyan', 0.62);
      }
      if (this.introTimer <= 0) {
        this.introStage = 'done';
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Outro animation before results screen
    if (this.winner !== null) {
      this.outroTimer -= dt;
      this.player.animPhase += dt * 7;
      this.opponent.animPhase += dt * 7;
      if (this.outroTimer <= 0 && !this.ended) {
        this.ended = true;
        this.running = false;
        this.emitHud();
        this.callbacks.onMatchEnd({
          outcome: this.winner === 'player' ? 'win' : this.winner === 'opponent' ? 'loss' : 'draw',
          opponentId: this.opponent.def.id,
          heroId: this.player.def.id,
          stageId: this.stage.id,
          elapsedSec: Math.max(1, Math.round(this.elapsedMatchSec)),
          score: this.computeScore(),
          hitsLanded: this.hitsLanded,
          blocksSuccess: this.blocksSuccess,
          dodgesSuccess: this.dodgesSuccess,
          specialsUsed: this.specialsUsed,
          weaponsPicked: this.weaponsPicked,
          playerKos: this.player.kos,
          opponentKos: this.opponent.kos,
          playerStocksLeft: this.player.stocks,
          maxCombo: this.maxCombo,
          damageDealt: Math.round(this.damageDealt),
          playerHpRemaining: Math.max(0, Math.round((this.player.stocks / ARENA_TOTAL_STOCKS) * 100)),
        });
      }
      return;
    }

    // Active combat timer
    this.elapsedMatchSec += dt;
    this.roundTimeRemaining = Math.max(0, this.roundTimeRemaining - dt);

    // Steady special meter charge (players can unleash signature attacks often!)
    this.player.special = Math.min(100, this.player.special + dt * 9.5);
    this.opponent.special = Math.min(100, this.opponent.special + dt * 7.8);

    // Weapon spawn & drop updates
    this.updateWeaponDrops(dt);

    // AI brain decision step
    this.updateAi(dt);

    // Update fighters
    this.updateFighter(this.player, this.opponent, dt);
    this.updateFighter(this.opponent, this.player, dt);

    // Light pushbox separation only on neutral ground
    this.resolvePushboxes();

    // Check blast-zone ring-outs!
    this.checkBlastZones(this.player, this.opponent);
    this.checkBlastZones(this.opponent, this.player);

    // Check victory by stocks OR timeout
    if (this.player.stocks <= 0 || this.opponent.stocks <= 0) {
      if (this.opponent.stocks <= 0 && this.player.stocks > 0) {
        this.finishMatch('player', 'ניצחון! אלוף הזירה!');
      } else if (this.player.stocks <= 0 && this.opponent.stocks > 0) {
        this.finishMatch('opponent', 'הוכרעת מחוץ לזירה');
      } else {
        this.finishMatch('draw', 'נוקאאוט כפול!');
      }
      return;
    }

    if (this.roundTimeRemaining <= 0) {
      if (this.player.stocks > this.opponent.stocks) {
        this.finishMatch('player', 'תם הזמן! ניצחון!');
      } else if (this.opponent.stocks > this.player.stocks) {
        this.finishMatch('opponent', 'תם הזמן! הפסד');
      } else if (this.player.damagePercent < this.opponent.damagePercent) {
        this.finishMatch('player', 'תם הזמן! ניצחון!');
      } else if (this.opponent.damagePercent < this.player.damagePercent) {
        this.finishMatch('opponent', 'תם הזמן! הפסד');
      } else {
        this.finishMatch('draw', 'תיקו מותח!');
      }
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCamera(dt: number): void {
    const px = clamp(this.player.x, -80, ARENA_LOGICAL_W + 80);
    const py = clamp(this.player.y - 60, -40, ARENA_LOGICAL_H - 40);
    const ox = clamp(this.opponent.x, -80, ARENA_LOGICAL_W + 80);
    const oy = clamp(this.opponent.y - 60, -40, ARENA_LOGICAL_H - 40);

    const midX = (px + ox) * 0.5;
    const midY = (py + oy) * 0.5;
    const spreadX = Math.abs(px - ox);
    const spreadY = Math.abs(py - oy);

    const targetZoom = clamp(1.06 - Math.max(spreadX / 2100, spreadY / 1150), 0.78, 1.04);
    const targetCamX = clamp(midX, ARENA_LOGICAL_W * 0.36, ARENA_LOGICAL_W * 0.64);
    const targetCamY = clamp(midY, ARENA_LOGICAL_H * 0.34, ARENA_LOGICAL_H * 0.55);

    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 4.8);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 4.5);
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 3.8);
  }

  private finishMatch(winner: 'player' | 'opponent' | 'draw', banner: string): void {
    this.winner = winner;
    this.outroTimer = 1.65;
    this.hitstopTimer = 0.09;
    this.triggerShake(14, 0.42);
    this.setBanner(banner, winner === 'player' ? 'gold' : winner === 'opponent' ? 'red' : 'cyan', 1.7);
    arenaSound.playResult(winner === 'player');

    if (winner === 'player') {
      this.player.state = 'victory';
      this.player.stateTime = 0;
      this.opponent.state = 'defeat';
      this.opponent.stateTime = 0;
      this.spawnBurst(this.player.x, this.player.y - 80, 32, '#FDE047', 'star', 420);
    } else if (winner === 'opponent') {
      this.opponent.state = 'victory';
      this.opponent.stateTime = 0;
      this.player.state = 'defeat';
      this.player.stateTime = 0;
      this.spawnBurst(this.opponent.x, this.opponent.y - 80, 24, '#F87171', 'spark', 360);
    } else {
      this.player.state = 'defeat';
      this.opponent.state = 'defeat';
    }
    this.emitHud();
  }

  // ==================== WEAPON DROPS & PICKUPS ====================

  private updateWeaponDrops(dt: number): void {
    this.weaponSpawnTimer -= dt;
    if (this.weaponSpawnTimer <= 0) {
      if (!this.initialWeaponsSpawned) {
        this.initialWeaponsSpawned = true;
        this.spawnInitialWeaponPair();
        this.weaponSpawnTimer = WEAPON_SPAWN_INTERVAL + Math.random() * 2.5;
      } else if (this.weaponDrops.length < MAX_WEAPON_DROPS) {
        this.spawnRandomWeaponDrop();
        this.weaponSpawnTimer = WEAPON_SPAWN_INTERVAL + Math.random() * 2.5;
      }
    }

    for (let i = this.weaponDrops.length - 1; i >= 0; i--) {
      const d = this.weaponDrops[i];
      d.bobPhase += dt * 4.2;
      d.spawnAnim = Math.min(1, d.spawnAnim + dt * 4.5);
      d.life -= dt;
      if (d.life <= 0) {
        this.weaponDrops.splice(i, 1);
        continue;
      }

      if (!d.landed) {
        const prevY = d.y;
        d.vy = Math.min(280, d.vy + 420 * dt);
        d.y += d.vy * dt;
        // Land gently on the first platform beneath
        for (const p of this.stage.platforms) {
          if (d.x >= p.x + 24 && d.x <= p.x + p.width - 24 && prevY <= p.y - 20 && d.y >= p.y - 22) {
            d.y = p.y - 24;
            d.vy = 0;
            d.landed = true;
            d.platformId = p.id;
            const dropColor = getWeaponDef(d.weaponId).accentColor;
            this.spawnBurst(d.x, p.y - 8, 12, dropColor, 'spark', 200);
            this.spawnRing(d.x, p.y - 2, 36, dropColor);
            break;
          }
        }
        if (d.y > this.stage.blastBottom) {
          this.weaponDrops.splice(i, 1);
        }
      } else if (Math.random() < dt * 2.4) {
        const dropColor = getWeaponDef(d.weaponId).accentColor;
        this.particles.push({
          x: d.x + (Math.random() - 0.5) * 44,
          y: d.y + 8,
          vx: (Math.random() - 0.5) * 18,
          vy: -36 - Math.random() * 34,
          size: 3 + Math.random() * 2.5,
          color: dropColor,
          alpha: 0.85,
          life: 0.45,
          maxLife: 0.45,
          gravity: -18,
          shape: 'star',
        });
      }
    }
  }

  private spawnInitialWeaponPair(): void {
    const dropXs = this.stage.weaponDropXs;
    const leftX = dropXs[0] ?? 380;
    const rightX = dropXs.length > 1 ? dropXs[dropXs.length - 1] : leftX + 420;
    const pool = [...COLLECTIBLE_WEAPON_IDS];
    const firstIdx = Math.floor(Math.random() * pool.length);
    const firstWeapon = pool.splice(firstIdx, 1)[0];
    const secondWeapon =
      pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : firstWeapon;

    const pair: Array<{ x: number; weaponId: WeaponId }> = [
      { x: leftX + (Math.random() - 0.5) * 32, weaponId: firstWeapon },
      { x: rightX + (Math.random() - 0.5) * 32, weaponId: secondWeapon },
    ];

    for (const item of pair) {
      this.weaponDrops.push({
        id: this.nextDropId++,
        weaponId: item.weaponId,
        x: item.x,
        y: -60,
        vy: 140,
        landed: false,
        life: 19,
        bobPhase: Math.random() * Math.PI * 2,
        platformId: null,
        spawnAnim: 0,
      });
    }
  }

  private spawnRandomWeaponDrop(): void {
    const dropXs = this.stage.weaponDropXs;
    const farSpots = dropXs.filter((sx) =>
      this.weaponDrops.every((d) => Math.abs(d.x - sx) > 130),
    );
    const candidates = farSpots.length > 0 ? farSpots : dropXs;
    const x = candidates[Math.floor(Math.random() * candidates.length)] + (Math.random() - 0.5) * 52;

    const existingTypes = new Set(this.weaponDrops.map((d) => d.weaponId));
    const uniqueWeapons = COLLECTIBLE_WEAPON_IDS.filter((w) => !existingTypes.has(w));
    const weaponPool = uniqueWeapons.length > 0 ? uniqueWeapons : COLLECTIBLE_WEAPON_IDS;
    const weaponId = weaponPool[Math.floor(Math.random() * weaponPool.length)];
    this.weaponDrops.push({
      id: this.nextDropId++,
      weaponId,
      x,
      y: -60,
      vy: 140,
      landed: false,
      life: 19,
      bobPhase: Math.random() * Math.PI * 2,
      platformId: null,
      spawnAnim: 0,
    });
  }

  private tryPickupWeapon(f: FighterRuntime, forceSwap: boolean): boolean {
    if (f.state === 'respawn' || f.state === 'tumble') return false;
    for (let i = this.weaponDrops.length - 1; i >= 0; i--) {
      const d = this.weaponDrops[i];
      const dx = Math.abs(f.x - d.x);
      const dy = Math.abs(f.y - 44 - d.y);
      if (dx < 66 && dy < 76) {
        if (f.weaponId === 'unarmed' || forceSwap) {
          const pickedDef = getWeaponDef(d.weaponId);
          f.weaponId = d.weaponId;
          f.pickupPopTimer = 0.42;
          this.weaponDrops.splice(i, 1);
          this.spawnRing(f.x, f.y - 52, 48, pickedDef.accentColor);
          this.spawnBurst(f.x, f.y - 56, 18, pickedDef.accentColor, 'star', 260);
          this.spawnText(f.x, f.y - 122, `${pickedDef.name}!`, pickedDef.accentColor, '#0F172A', 22);
          arenaSound.playPickup();
          if (f.isPlayer) this.weaponsPicked += 1;
          return true;
        }
      }
    }
    return false;
  }

  // ==================== BLAST ZONES & RESPAWN ====================

  private checkBlastZones(f: FighterRuntime, other: FighterRuntime): void {
    const s = this.stage;
    let edge: 'left' | 'right' | 'top' | 'bottom' | null = null;
    if (f.x < s.blastLeft) edge = 'left';
    else if (f.x > s.blastRight) edge = 'right';
    else if (f.y < s.blastTop) edge = 'top';
    else if (f.y > s.blastBottom) edge = 'bottom';

    if (!edge) return;

    // Dramatic Ring-Out Blast Explosion!
    const px = clamp(f.x, 40, ARENA_LOGICAL_W - 40);
    const py = clamp(f.y, 40, ARENA_LOGICAL_H - 40);
    this.blastPillars.push({
      edge,
      x: px,
      y: py,
      color: f.def.accentColor,
      life: 0.72,
      maxLife: 0.72,
    });
    this.spawnBurst(px, py, 36, f.def.accentColor, 'star', 560);
    this.spawnBurst(px, py, 26, '#FFFFFF', 'spark', 460);
    this.triggerShake(18, 0.45);
    this.hitstopTimer = 0.08;
    arenaSound.playRingOut();

    f.stocks = Math.max(0, f.stocks - 1);
    other.kos += 1;
    if (other.isPlayer) {
      this.setBanner('KO! עף מהזירה!', 'gold', 1.15);
      this.spawnText(ARENA_LOGICAL_W * 0.5, 220, 'נוקאאוט!', '#FDE047', '#451A03', 44);
    } else {
      this.setBanner('נפלת מהזירה!', 'red', 1.05);
    }

    // Respawn on sky halo platform if stocks remain
    if (f.stocks > 0) {
      const mainPlat = this.stage.platforms.find((p) => p.solid) || this.stage.platforms[0];
      f.x = mainPlat.x + mainPlat.width * 0.5 + (f.isPlayer ? -85 : 85);
      f.y = mainPlat.y - 230;
      f.vx = 0;
      f.vy = 0;
      f.damagePercent = 0;
      f.weaponId = 'unarmed';
      f.airJumpsLeft = f.def.airJumps;
      f.activeAttack = null;
      f.state = 'respawn';
      f.stateTime = 0;
      f.respawnTimer = 1.65;
      f.invulnTimer = 2.0;
      f.comboCount = 0;
      f.lastHitBy = null;
      f.flipAngle = 0;
      f.spinSpeed = 0;
    }
    this.emitHud();
  }

  // ==================== PLATFORM-FIGHTER AI ====================

  private updateAi(dt: number): void {
    const aiF = this.opponent;
    const target = this.player;
    const brain = this.ai;
    aiF.controls = emptyControls();

    if (aiF.state === 'respawn') {
      aiF.controls.attack = false;
      return;
    }

    const mainPlat = this.stage.platforms.find((p) => p.solid) || this.stage.platforms[0];
    const stageCenterX = ARENA_LOGICAL_W * 0.5;
    const offStageLeft = aiF.x < mainPlat.x - 10 && !aiF.onGround;
    const offStageRight = aiF.x > mainPlat.x + mainPlat.width + 10 && !aiF.onGround;
    const deepBelow = aiF.y > mainPlat.y + 45;

    // 1. PRIORITY: Recover back onto the floating stage when knocked off!
    if (offStageLeft || offStageRight || deepBelow) {
      const moveDirRight = aiF.x < stageCenterX;
      aiF.controls.moveRight = moveDirRight;
      aiF.controls.moveLeft = !moveDirRight;

      if (aiF.wallSlideDir !== 0 && aiF.vy > -10) {
        aiF.controls.jump = true;
        aiF.buffer.jump = 0.14;
      } else if (aiF.vy > 120 && aiF.y > mainPlat.y - 30 && aiF.airJumpsLeft > 0) {
        aiF.controls.jump = true;
        aiF.buffer.jump = 0.15;
      } else if (aiF.vy > 220 && aiF.y > mainPlat.y + 60 && aiF.special >= 100) {
        aiF.controls.up = true;
        aiF.controls.special = true;
        aiF.buffer.special = 0.15;
      }
      return;
    }

    const dx = target.x - aiF.x;
    const dy = target.y - aiF.y;
    const dist = Math.hypot(dx, dy);
    const dirToTarget: 1 | -1 = dx >= 0 ? 1 : -1;

    brain.thinkTimer -= dt;
    brain.attackCooldown = Math.max(0, brain.attackCooldown - dt);

    // Dodge incoming player attacks
    if (
      (target.state === 'attack' || target.state === 'air_attack' || target.state === 'special') &&
      dist < 185 &&
      aiF.dodgeCooldown <= 0 &&
      Math.random() < brain.dodgeChance * dt * 7
    ) {
      aiF.controls.dodge = true;
      aiF.buffer.dodge = 0.14;
      aiF.controls.moveLeft = dirToTarget > 0;
      aiF.controls.moveRight = dirToTarget < 0;
      return;
    }

    // Grab nearby weapon if unarmed
    if (aiF.weaponId === 'unarmed' && this.weaponDrops.length > 0 && dist > 150) {
      const drop = this.weaponDrops[0];
      if (Math.abs(drop.x - aiF.x) > 18) {
        aiF.controls.moveRight = drop.x > aiF.x;
        aiF.controls.moveLeft = drop.x < aiF.x;
      }
      if (drop.y < aiF.y - 55 && aiF.onGround) {
        aiF.controls.jump = true;
        aiF.buffer.jump = 0.14;
      }
      if (Math.abs(drop.x - aiF.x) < 55 && Math.abs(drop.y - (aiF.y - 40)) < 65) {
        aiF.controls.pickup = true;
        aiF.buffer.pickup = 0.14;
      }
      return;
    }

    // Chase & fight target
    if (Math.abs(dx) > 68) {
      aiF.controls.moveRight = dx > 0;
      aiF.controls.moveLeft = dx < 0;
    }

    if (dy < -85 && (aiF.onGround || (aiF.airJumpsLeft > 0 && aiF.vy > 60))) {
      if (brain.thinkTimer <= 0) {
        aiF.controls.jump = true;
        aiF.buffer.jump = 0.14;
        brain.thinkTimer = brain.reactionSec * 1.1;
      }
    } else if (dy > 95 && aiF.onGround && aiF.groundPlatformId) {
      const onPlat = this.stage.platforms.find((p) => p.id === aiF.groundPlatformId);
      if (onPlat && !onPlat.solid) {
        aiF.controls.crouch = true;
      }
    }

    // Launch Signature Special when opponent is at KO percent or close range
    const wep = getWeaponDef(aiF.weaponId);
    if (
      brain.attackCooldown <= 0 &&
      aiF.special >= 100 &&
      dist < wep.special.reachX + 55 &&
      Math.abs(dy) < 95 &&
      Math.random() < brain.specialChance
    ) {
      aiF.facing = dirToTarget;
      aiF.controls.special = true;
      aiF.buffer.special = 0.15;
      brain.attackCooldown = 0.72;
      return;
    }

    // Execute crisp directional light/air attacks
    if (brain.attackCooldown <= 0 && dist < wep.light.reachX + 52 && Math.abs(dy) < 88) {
      aiF.facing = dirToTarget;
      if (!aiF.onGround && dy > 25 && Math.random() < brain.airAttackChance) {
        aiF.controls.crouch = true;
      } else if (aiF.onGround && Math.random() < 0.3) {
        aiF.controls.crouch = true;
      }
      aiF.controls.attack = true;
      aiF.buffer.attack = 0.14;
      brain.attackCooldown = brain.reactionSec * 1.35 + Math.random() * 0.25;
    }
  }

  // ==================== FIGHTER PHYSICS & COMBAT ====================

  private updateFighter(f: FighterRuntime, foe: FighterRuntime, dt: number): void {
    f.stateTime += dt;
    f.animPhase += dt * (f.state === 'run' ? 15 : f.state === 'walk' ? 10 : 4.6);

    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.pickupPopTimer > 0) f.pickupPopTimer = Math.max(0, f.pickupPopTimer - dt);
    if (f.dodgeCooldown > 0) f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    if (f.dropThroughTimer > 0) f.dropThroughTimer = Math.max(0, f.dropThroughTimer - dt);
    if (f.wallJumpLockTimer > 0) f.wallJumpLockTimer = Math.max(0, f.wallJumpLockTimer - dt);
    if (f.coyoteTimer > 0) f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
    if (f.comboResetTimer > 0) {
      f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);
      if (f.comboResetTimer === 0) f.comboCount = 0;
    }
    if (f.lastHitTimer > 0) {
      f.lastHitTimer = Math.max(0, f.lastHitTimer - dt);
      if (f.lastHitTimer === 0) f.lastHitBy = null;
    }

    f.buffer.attack = Math.max(0, f.buffer.attack - dt);
    f.buffer.jump = Math.max(0, f.buffer.jump - dt);
    f.buffer.dodge = Math.max(0, f.buffer.dodge - dt);
    f.buffer.special = Math.max(0, f.buffer.special - dt);
    f.buffer.pickup = Math.max(0, f.buffer.pickup - dt);

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 4.5;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Automatic pickup when touching a weapon while unarmed (or explicit E/Q swap!)
    if (f.weaponId === 'unarmed' || f.buffer.pickup > 0) {
      const picked = this.tryPickupWeapon(f, f.buffer.pickup > 0);
      if (picked) f.buffer.pickup = 0;
    }

    const moveDir = (f.controls.moveRight ? 1 : 0) - (f.controls.moveLeft ? 1 : 0);

    // Respawn halo state
    if (f.state === 'respawn') {
      f.respawnTimer -= dt;
      f.vx = 0;
      f.vy = 0;
      // Player can break off respawn platform immediately by moving/jumping/attacking
      if (
        f.respawnTimer <= 0 ||
        (f.stateTime > 0.25 && (moveDir !== 0 || f.buffer.jump > 0 || f.buffer.attack > 0))
      ) {
        f.state = 'fall';
        f.stateTime = 0;
      }
      return;
    }

    // State machine updates
    if (f.state === 'special' || f.state === 'attack' || f.state === 'air_attack') {
      this.updateAttackState(f, foe, dt);
    } else if (f.state === 'dodge') {
      this.updateDodgeState(f, dt);
    } else if (f.state === 'tumble') {
      f.flipAngle += f.spinSpeed * dt;
      f.vx *= Math.pow(0.46, dt);
      if (Math.random() < dt * 28) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 20,
          y: f.y - 46 + (Math.random() - 0.5) * 20,
          vx: -f.vx * 0.08,
          vy: -f.vy * 0.08,
          size: 8 + Math.random() * 10,
          color: f.damagePercent >= 100 ? '#FED7AA' : '#F1F5F9',
          alpha: 0.72,
          life: 0.28,
          maxLife: 0.28,
          gravity: -20,
          shape: 'circle',
        });
      }
      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'land' : 'fall';
        f.stateTime = 0;
        f.flipAngle = 0;
        f.spinSpeed = 0;
      }
    } else if (f.state === 'hit') {
      f.vx *= Math.pow(0.18, dt);
      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'idle' : 'fall';
        f.stateTime = 0;
      }
    } else if (f.state === 'land') {
      f.vx *= Math.pow(0.06, dt);
      if (f.stateTime >= 0.09 || f.buffer.attack > 0 || f.buffer.jump > 0 || f.buffer.dodge > 0) {
        f.state = 'idle';
        f.stateTime = 0;
      }
    } else {
      // Neutral controllable states
      let enteredAction = false;
      if (f.buffer.special > 0 && f.special >= 100) {
        this.beginSpecial(f, moveDir);
        enteredAction = true;
      } else if (f.buffer.dodge > 0 && f.dodgeCooldown <= 0) {
        this.beginDodge(f, moveDir);
        enteredAction = true;
      } else if (f.buffer.attack > 0) {
        this.beginLightAttack(f, moveDir);
        enteredAction = true;
      } else if (f.buffer.jump > 0) {
        if (f.wallSlideDir !== 0 && !f.onGround) {
          this.performWallJump(f);
        } else if (f.onGround || f.coyoteTimer > 0) {
          this.performJump(f, false);
        } else if (f.isPlayer || f.airJumpsLeft > 0) {
          this.performJump(f, true);
        }
      }

      // Horizontal movement acceleration
      if (!enteredAction && f.wallJumpLockTimer <= 0) {
        const accel = f.onGround ? 3100 : 1850;
        const maxSpeed = f.def.speed * (f.onGround ? 1.0 : 0.96);
        const targetVx = moveDir * maxSpeed;
        if (Math.abs(targetVx - f.vx) <= accel * dt) f.vx = targetVx;
        else f.vx += Math.sign(targetVx - f.vx) * accel * dt;

        if (moveDir !== 0) {
          f.facing = moveDir > 0 ? 1 : -1;
        }
      }

      // Drop through semi-solid platform
      if (!enteredAction && f.controls.crouch && f.onGround && f.groundPlatformId) {
        const onPlat = this.stage.platforms.find((p) => p.id === f.groundPlatformId);
        if (onPlat && !onPlat.solid) {
          f.dropThroughTimer = 0.24;
          f.onGround = false;
          f.groundPlatformId = null;
          f.y += 6;
          f.vy = Math.max(f.vy, 160);
        }
      }

      // Visual locomotion state
      if (!enteredAction) {
        if (f.onGround) {
          f.flipAngle = 0;
          if (Math.abs(moveDir) > 0) {
            f.state = Math.abs(f.vx) > f.def.speed * 0.7 ? 'run' : 'walk';
            if (Math.random() < dt * 8) {
              this.spawnDust(f.x - f.facing * 16, f.y, 1);
            }
          } else {
            f.state = 'idle';
          }
        } else if (f.wallSlideDir !== 0) {
          f.state = 'wallslide';
          f.flipAngle = 0;
        } else if (f.state === 'double_jump') {
          f.flipAngle += f.facing * 13 * dt;
          if (f.vy > 80) {
            f.state = 'fall';
            f.flipAngle = 0;
          }
        } else if (f.vy < 0) {
          f.state = 'jump';
        } else {
          f.state = 'fall';
        }
      }
    }

    // Gravity integration (skip while dodging flatly)
    const gravMult =
      f.state === 'dodge'
        ? 0.08
        : f.state === 'special' && f.activeAttack?.specialKind === 'meteor_slam'
          ? 0.75
          : !f.onGround && f.controls.crouch && f.vy > 0
            ? FAST_FALL_MULT
            : 1.0;

    f.vy += GRAVITY * gravMult * dt;
    if (f.wallSlideDir !== 0 && f.vy > WALL_SLIDE_MAX_FALL && f.state !== 'tumble') {
      f.vy = WALL_SLIDE_MAX_FALL;
      if (Math.random() < dt * 16) {
        this.spawnDust(f.x + f.wallSlideDir * FIGHTER_HALF_W, f.y - 36, 1);
      }
    } else if (f.vy > MAX_FALL_SPEED && f.state !== 'tumble') {
      f.vy = MAX_FALL_SPEED;
    }

    const prevX = f.x;
    const prevY = f.y;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Soft top ceiling strictly for voluntary player movement/jumps so unlimited
    // air jumps never leave the viewport or trigger a self-KO above blastTop.
    // Enemy knockback ('tumble'/'hit') still flies freely through the top blast zone.
    if (f.isPlayer && f.state !== 'tumble' && f.state !== 'hit' && f.y < 95 && f.vy < 0) {
      f.y = 95;
      f.vy = 0;
    }

    // Platform collisions (solid islands + semi-solid platforms + wall-slide detection)
    this.resolveStageCollisions(f, prevX, prevY);
  }

  private resolveStageCollisions(f: FighterRuntime, prevX: number, prevY: number): void {
    const wasOnGround = f.onGround;
    f.onGround = false;
    f.groundPlatformId = null;
    f.wallSlideDir = 0;

    for (const p of this.stage.platforms) {
      // Top landing check (solid & semi-solid)
      const withinX = f.x + FIGHTER_HALF_W * 0.7 > p.x && f.x - FIGHTER_HALF_W * 0.7 < p.x + p.width;
      const canLandOnSemi = p.solid || f.dropThroughTimer <= 0;

      if (withinX && canLandOnSemi && f.vy >= 0 && prevY <= p.y + 14 && f.y >= p.y) {
        f.y = p.y;
        const hardLand = !wasOnGround && f.vy > 260;
        f.vy = 0;
        f.onGround = true;
        f.groundPlatformId = p.id;
        f.airJumpsLeft = f.def.airJumps;
        f.coyoteTimer = 0.09;
        f.flipAngle = 0;
        f.spinSpeed = 0;
        if (hardLand) {
          this.spawnDust(f.x, p.y, 6);
          if (f.state === 'jump' || f.state === 'double_jump' || f.state === 'fall') {
            f.state = 'land';
            f.stateTime = 0;
          }
        }
        continue;
      }

      if (!p.solid) continue;

      // Bottom & side wall collisions for solid floating islands
      const overlapsY = f.y > p.y + 14 && f.y - FIGHTER_HEIGHT_BOX < p.y + p.height;
      if (overlapsY) {
        // Left side of island
        if (prevX + FIGHTER_HALF_W <= p.x + 8 && f.x + FIGHTER_HALF_W > p.x) {
          f.x = p.x - FIGHTER_HALF_W;
          if (f.vx > 0) f.vx = 0;
          f.wallSlideDir = 1;
          f.airJumpsLeft = Math.max(f.airJumpsLeft, 1);
        }
        // Right side of island
        else if (prevX - FIGHTER_HALF_W >= p.x + p.width - 8 && f.x - FIGHTER_HALF_W < p.x + p.width) {
          f.x = p.x + p.width + FIGHTER_HALF_W;
          if (f.vx < 0) f.vx = 0;
          f.wallSlideDir = -1;
          f.airJumpsLeft = Math.max(f.airJumpsLeft, 1);
        }
      }

      // Ceiling bonk under solid island
      if (withinX && f.vy < 0 && prevY - FIGHTER_HEIGHT_BOX >= p.y + p.height - 10 && f.y - FIGHTER_HEIGHT_BOX < p.y + p.height) {
        f.y = p.y + p.height + FIGHTER_HEIGHT_BOX;
        f.vy = Math.max(80, -f.vy * 0.25);
      }
    }

    if (wasOnGround && !f.onGround && f.vy >= 0) {
      f.coyoteTimer = 0.09;
    }
  }

  private computePlayerAirJumpVel(f: FighterRuntime): number {
    if (!f.isPlayer) return AIR_JUMP_VEL;
    const headroom = clamp((f.y - 95) / 140, 0, 1);
    const blended = clamp(headroom + 0.32, 0, 1);
    return -190 + (AIR_JUMP_VEL - -190) * blended;
  }

  private performJump(f: FighterRuntime, isAir: boolean): void {
    f.buffer.jump = 0;
    f.onGround = false;
    f.groundPlatformId = null;
    f.coyoteTimer = 0;
    if (isAir) {
      if (!f.isPlayer) {
        f.airJumpsLeft = Math.max(0, f.airJumpsLeft - 1);
      }
      f.vy = this.computePlayerAirJumpVel(f);
      const wasFlipping = f.state === 'double_jump';
      f.state = 'double_jump';
      if (!wasFlipping) {
        f.flipAngle = 0;
      }
      this.spawnRing(f.x, f.y - 8, 36, f.isPlayer ? '#E0F2FE' : '#F1F5F9');
      this.spawnDust(f.x, f.y, 7);
      if (f.isPlayer) {
        this.spawnBurst(f.x, f.y - 6, 4, '#BAE6FD', 'spark', 155);
      }
    } else {
      f.vy = GROUND_JUMP_VEL;
      f.y -= 3;
      f.state = 'jump';
      this.spawnDust(f.x, f.y, 7);
    }
    f.stateTime = 0;
    arenaSound.playJump(isAir);
  }

  private performWallJump(f: FighterRuntime): void {
    f.buffer.jump = 0;
    const kickDir = -f.wallSlideDir as 1 | -1;
    f.facing = kickDir;
    f.vx = kickDir * WALL_JUMP_VX;
    f.vy = WALL_JUMP_VY;
    f.wallJumpLockTimer = 0.14;
    f.wallSlideDir = 0;
    f.airJumpsLeft = f.def.airJumps;
    f.state = 'double_jump';
    f.stateTime = 0;
    f.flipAngle = 0;
    this.spawnBurst(f.x - kickDir * 22, f.y - 45, 9, this.stage.theme.trimColor, 'spark', 220);
    arenaSound.playJump(true);
  }

  private beginDodge(f: FighterRuntime, moveDir: number): void {
    f.buffer.dodge = 0;
    const dx = moveDir !== 0 ? moveDir : f.facing;
    const dy = f.controls.up ? -0.45 : f.controls.crouch && !f.onGround ? 0.55 : 0;
    const norm = Math.hypot(dx, dy) || 1;
    f.dodgeDirX = dx / norm;
    f.dodgeDirY = dy / norm;
    f.state = 'dodge';
    f.stateTime = 0;
    f.stateDuration = DODGE_DURATION;
    f.invulnTimer = DODGE_DURATION + 0.08;
    f.dodgeCooldown = DODGE_COOLDOWN;
    f.vx = f.dodgeDirX * DODGE_SPEED;
    f.vy = f.dodgeDirY * DODGE_SPEED * 0.72;
    this.spawnRing(f.x, f.y - 45, 38, '#67E8F9');
    arenaSound.playDodge();
  }

  private updateDodgeState(f: FighterRuntime, dt: number): void {
    if (Math.random() < dt * 48) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        facing: f.facing,
        alpha: 0.62,
        tint: '#38BDF8',
        scaleX: 1.08,
        scaleY: 0.9,
        tilt: Math.sign(f.vx || f.facing) * 0.25,
      });
    }
    f.vx *= Math.pow(0.18, dt);
    if (f.stateTime >= f.stateDuration) {
      f.state = f.onGround ? 'idle' : 'fall';
      f.stateTime = 0;
    }
  }

  private beginLightAttack(f: FighterRuntime, moveDir: number): void {
    f.buffer.attack = 0;
    if (moveDir !== 0) f.facing = moveDir > 0 ? 1 : -1;

    const wep = getWeaponDef(f.weaponId);
    let direction: AttackDirection = 'neutral';
    let spec: WeaponAttackSpec = wep.light;

    if (!f.onGround) {
      if (f.controls.crouch) {
        direction = 'dair';
        spec = wep.downAir;
      } else {
        direction = 'air';
        spec = wep.airLight;
      }
      f.state = 'air_attack';
    } else {
      if (f.controls.crouch) {
        direction = 'down';
        spec = wep.downLight;
      } else if (moveDir !== 0) {
        direction = 'side';
        spec = wep.sideLight;
      } else {
        direction = 'neutral';
        spec = wep.light;
      }
      f.state = 'attack';
    }

    f.stateTime = 0;
    f.stateDuration = spec.startup + spec.active + spec.recovery;
    f.activeAttack = {
      spec,
      direction,
      weaponId: f.weaponId,
      isSpecial: false,
      hitApplied: false,
    };
    const lungeVx = f.facing * spec.lungeX * 0.72;
    if (!f.onGround && moveDir !== 0 && Math.sign(f.vx) === moveDir && Math.abs(f.vx) > Math.abs(lungeVx)) {
      // Preserve running air momentum so jumping + attacking while moving flows smoothly
      f.vx = moveDir * Math.abs(f.vx);
    } else {
      f.vx = lungeVx;
    }
    if (spec.lungeY !== 0) f.vy = spec.lungeY;
    arenaSound.playWhoosh(f.weaponId);
  }

  private beginSpecial(f: FighterRuntime, moveDir: number): void {
    f.buffer.special = 0;
    f.special = 0;
    if (moveDir !== 0) f.facing = moveDir > 0 ? 1 : -1;

    const wep = getWeaponDef(f.weaponId);
    const spec = wep.special;
    f.state = 'special';
    f.stateTime = 0;
    f.stateDuration = spec.startup + spec.active + spec.recovery;
    f.activeAttack = {
      spec,
      direction: f.controls.up ? 'up' : 'side',
      weaponId: f.weaponId,
      isSpecial: true,
      specialKind: spec.kind,
      hitApplied: false,
    };
    f.invulnTimer = 0.28;
    f.vx = 0;
    f.vy = f.controls.up ? -140 : 0;

    this.specialFlashTimer = 0.34;
    this.spawnBurst(f.x, f.y - 54, 20, wep.accentColor, 'star', 310);
    this.spawnText(f.x, f.y - 126, f.weaponId === 'unarmed' ? f.def.specialName : `${wep.name}!`, wep.accentColor, '#0F172A', 26);
    arenaSound.playSpecial();

    if (f.isPlayer) {
      this.specialsUsed += 1;
    }
  }

  private updateAttackState(f: FighterRuntime, foe: FighterRuntime, dt: number): void {
    const atk = f.activeAttack;
    if (!atk) {
      f.state = f.onGround ? 'idle' : 'fall';
      return;
    }
    const { spec, isSpecial } = atk;
    const wep = getWeaponDef(atk.weaponId);

    // Allow player to chain unlimited air jumps smoothly mid-attack without cutting off active slash visuals
    if (
      !isSpecial &&
      f.isPlayer &&
      f.buffer.jump > 0 &&
      f.stateTime >= spec.startup * 0.5 &&
      f.stateTime <= spec.startup + spec.active
    ) {
      f.buffer.jump = 0;
      f.onGround = false;
      f.groundPlatformId = null;
      f.coyoteTimer = 0;
      f.vy = this.computePlayerAirJumpVel(f);
      this.spawnRing(f.x, f.y - 8, 34, '#E0F2FE');
      this.spawnDust(f.x, f.y, 6);
      this.spawnBurst(f.x, f.y - 6, 4, '#BAE6FD', 'spark', 150);
      arenaSound.playJump(true);
    }

    // During startup charge
    if (f.stateTime < spec.startup) {
      if (f.onGround || isSpecial) {
        f.vx *= Math.pow(0.08, dt);
      } else {
        const moveDir = (f.controls.moveRight ? 1 : 0) - (f.controls.moveLeft ? 1 : 0);
        if (moveDir !== 0) {
          f.vx += (moveDir * f.def.speed * 0.85 - f.vx) * Math.min(1, dt * 6);
        } else {
          f.vx *= Math.pow(0.45, dt);
        }
      }
      if (isSpecial) {
        f.vy *= Math.pow(0.1, dt);
      }
      return;
    }

    // Active strike window
    if (f.stateTime <= spec.startup + spec.active) {
      if (isSpecial && f.stateTime - dt < spec.startup) {
        f.vx = f.facing * spec.lungeX;
        f.vy = atk.direction === 'up' ? -660 : spec.lungeY;
      } else if (!f.onGround && !isSpecial) {
        const moveDir = (f.controls.moveRight ? 1 : 0) - (f.controls.moveLeft ? 1 : 0);
        if (moveDir !== 0) {
          f.vx += (moveDir * f.def.speed * 0.85 - f.vx) * Math.min(1, dt * 5);
        } else {
          f.vx *= Math.pow(0.6, dt);
        }
      } else {
        f.vx *= Math.pow(0.28, dt);
      }

      if (isSpecial && Math.random() < dt * 42) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          alpha: 0.62,
          tint: wep.accentColor,
          scaleX: 1.12,
          scaleY: 0.92,
          tilt: f.facing * 0.2,
        });
      }

      if (!atk.hitApplied) {
        const hitX = f.x + f.facing * spec.offsetX;
        const hitY = f.y + spec.offsetY;

        // Visual slash arc only once at start of active window
        if (f.stateTime - dt < spec.startup) {
          this.slashes.push({
            x: f.x + f.facing * 26,
            y: f.y - 54,
            facing: f.facing,
            radius: Math.max(58, spec.reachX * 0.85),
            color: wep.accentColor,
            glow: wep.glowColor,
            angleStart: atk.direction === 'dair' ? 0.5 : isSpecial ? -1.65 : -1.15,
            angleEnd: atk.direction === 'dair' ? 2.5 : isSpecial ? 1.45 : 0.95,
            life: isSpecial ? 0.28 : 0.17,
            maxLife: isSpecial ? 0.28 : 0.17,
            heavy: isSpecial || atk.weaponId === 'hammer' || atk.direction === 'dair',
            kind: wep.slashStyle,
          });
          if (isSpecial) {
            this.shockwaves.push({
              x: hitX,
              y: f.y - 16,
              radius: 20,
              maxRadius: 175,
              color: wep.accentColor,
              life: 0.36,
              maxLife: 0.36,
              theme: f.def.specialTheme,
            });
          }
        }

        const hitConnected = this.checkStrikeHit(f, foe, hitX, hitY, spec, isSpecial);
        if (hitConnected) atk.hitApplied = true;
      }
      return;
    }

    // Recovery phase (with responsive late-recovery action cancel for chaining jump/dodge/combos)
    if (!f.onGround && !isSpecial) {
      const moveDir = (f.controls.moveRight ? 1 : 0) - (f.controls.moveLeft ? 1 : 0);
      if (moveDir !== 0) {
        f.vx += (moveDir * f.def.speed * 0.9 - f.vx) * Math.min(1, dt * 8);
      } else {
        f.vx *= Math.pow(0.45, dt);
      }
    } else {
      f.vx *= Math.pow(0.08, dt);
    }

    // Immediate jump cancel for player during recovery (including special recovery!)
    if (f.isPlayer && f.buffer.jump > 0 && f.stateTime >= spec.startup + spec.active) {
      f.activeAttack = null;
      if (f.wallSlideDir !== 0 && !f.onGround) {
        this.performWallJump(f);
      } else {
        this.performJump(f, !f.onGround && f.coyoteTimer <= 0);
      }
      return;
    }

    const canChainCancel =
      !isSpecial &&
      f.stateTime >= spec.startup + spec.active + spec.recovery * 0.45 &&
      (f.buffer.jump > 0 || f.buffer.dodge > 0 || f.buffer.special > 0 || f.buffer.attack > 0);

    if (f.stateTime >= f.stateDuration || canChainCancel) {
      f.activeAttack = null;
      f.state = f.onGround ? 'idle' : 'fall';
      f.stateTime = 0;
    }
  }

  private checkStrikeHit(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    hitX: number,
    hitY: number,
    spec: WeaponAttackSpec,
    isSpecial: boolean,
  ): boolean {
    if (defender.state === 'respawn') return false;

    const defCenterX = defender.x;
    const defCenterY = defender.y - 52;
    const dx = Math.abs(hitX - defCenterX);
    const dy = Math.abs(hitY - defCenterY);

    if (dx > spec.reachX * 0.65 + FIGHTER_HALF_W || dy > spec.reachY * 0.65 + 42) {
      return false;
    }

    // Invulnerability (dodge / respawn grace)
    if (defender.invulnTimer > 0) {
      if (defender.state === 'dodge') {
        if (defender.isPlayer) this.dodgesSuccess += 1;
        this.spawnText(defender.x, defender.y - 115, 'התחמקות!', '#38BDF8', '#082F49', 22);
      }
      return false;
    }

    // Compute Platform-Fighter Damage % + Scaling Knockback!
    const dmgAdded = Math.round(spec.damage * (attacker.def.attackPower / 14));
    defender.damagePercent = Math.min(350, defender.damagePercent + dmgAdded);

    const launchAngleRad = (spec.launchAngleDeg * Math.PI) / 180;
    const rawForce =
      (spec.baseKnockback + defender.damagePercent * spec.knockbackScaling * 1.45) / defender.def.weight;
    const launchSpeed = clamp(rawForce, 210, 1340);

    defender.vx = Math.cos(launchAngleRad) * launchSpeed * attacker.facing;
    defender.vy = -Math.sin(launchAngleRad) * launchSpeed;
    defender.onGround = false;
    defender.groundPlatformId = null;
    defender.activeAttack = null;
    defender.hitFlashTimer = 0.16;
    defender.lastHitBy = attacker.isPlayer ? 'player' : 'opponent';
    defender.lastHitTimer = 4.0;

    // At high force/damage, send defender flying in dramatic spinning tumble!
    if (isSpecial || launchSpeed >= 540) {
      defender.state = 'tumble';
      defender.stateTime = 0;
      defender.stateDuration = clamp(0.28 + launchSpeed / 1950, 0.3, 0.72);
      defender.spinSpeed = attacker.facing * clamp(launchSpeed / 58, 9, 20);
      defender.airJumpsLeft = Math.max(defender.airJumpsLeft, 1);
    } else {
      defender.state = 'hit';
      defender.stateTime = 0;
      defender.stateDuration = clamp(0.16 + defender.damagePercent / 900, 0.16, 0.34);
    }

    attacker.comboCount += 1;
    attacker.comboResetTimer = 1.85;
    attacker.special = Math.min(100, attacker.special + (isSpecial ? 0 : 12));
    defender.special = Math.min(100, defender.special + 8);

    if (attacker.isPlayer) {
      this.hitsLanded += 1;
      this.damageDealt += dmgAdded;
      this.maxCombo = Math.max(this.maxCombo, attacker.comboCount);
      if (attacker.comboCount >= 3) {
        this.spawnText(attacker.x, attacker.y - 135, `קומבו x${attacker.comboCount}!`, '#FDE047', '#451A03', 25);
      }
    } else {
      this.damageTaken += dmgAdded;
    }

    const heavy = isSpecial || launchSpeed >= 640;
    this.hitstopTimer = heavy ? 0.075 : 0.038;
    this.triggerShake(heavy ? 13 : 5.5, heavy ? 0.28 : 0.12);
    this.spawnBurst(
      (attacker.x + defender.x) * 0.5,
      defender.y - 58,
      heavy ? 22 : 12,
      heavy ? '#FDE047' : '#FFFFFF',
      heavy ? 'star' : 'spark',
      heavy ? 440 : 250,
    );
    this.spawnText(
      defender.x,
      defender.y - 110,
      `+${dmgAdded}%`,
      defender.damagePercent >= 120 ? '#F87171' : defender.damagePercent >= 70 ? '#FDBA74' : '#FFFFFF',
      '#1C130C',
      heavy ? 30 : 22,
    );
    arenaSound.playHit(heavy, defender.damagePercent);
    return true;
  }

  private resolvePushboxes(): void {
    if (this.player.state === 'respawn' || this.opponent.state === 'respawn') return;
    if (this.player.state === 'dodge' || this.opponent.state === 'dodge') return;
    if (this.player.state === 'tumble' || this.opponent.state === 'tumble') return;
    const dx = this.opponent.x - this.player.x;
    const dy = Math.abs(this.opponent.y - this.player.y);
    const minDist = FIGHTER_HALF_W * 1.8;
    if (dy < 68 && Math.abs(dx) < minDist) {
      const push = (minDist - Math.abs(dx)) * 0.45;
      const sign = dx === 0 ? 1 : Math.sign(dx);
      this.player.x -= sign * push;
      this.opponent.x += sign * push;
    }
  }

  // ==================== VFX HELPERS ====================

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - Math.random() * 8,
        vx: (Math.random() - 0.5) * 120,
        vy: -25 - Math.random() * 80,
        size: 5 + Math.random() * 8,
        color: '#F1F5F9',
        alpha: 0.65,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        gravity: 60,
        shape: 'circle',
      });
    }
  }

  private spawnRing(x: number, y: number, size: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      color,
      alpha: 0.85,
      life: 0.24,
      maxLife: 0.24,
      gravity: 0,
      shape: 'ring',
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: Particle['shape'],
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 25,
        size: shape === 'star' ? 6 + Math.random() * 8 : 3 + Math.random() * 5,
        color,
        alpha: 1,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.53,
        gravity: shape === 'star' ? 240 : 380,
        shape,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, stroke: string, size: number): void {
    this.floatingTexts.push({
      x: clamp(x, 120, ARENA_LOGICAL_W - 120),
      y: clamp(y, 90, ARENA_LOGICAL_H - 90),
      vy: -82,
      text,
      color,
      stroke,
      size,
      life: 0.76,
      maxLife: 0.76,
    });
  }

  private updateAmbientMotes(dt: number): void {
    for (const m of this.ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -15) {
        m.y = ARENA_LOGICAL_H + 10;
        m.x = Math.random() * ARENA_LOGICAL_W;
      } else if (m.y > ARENA_LOGICAL_H + 15) {
        m.y = -10;
        m.x = Math.random() * ARENA_LOGICAL_W;
      }
      if (m.x < -15) m.x = ARENA_LOGICAL_W + 10;
      if (m.x > ARENA_LOGICAL_W + 15) m.x = -10;
    }
  }

  private updateEffects(dt: number): void {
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
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.16, dt);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.radius = 20 + (sw.maxRadius - 20) * (1 - Math.pow(1 - prog, 2.2));
    }

    for (let i = this.blastPillars.length - 1; i >= 0; i--) {
      this.blastPillars[i].life -= dt;
      if (this.blastPillars[i].life <= 0) this.blastPillars.splice(i, 1);
    }
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const sx = cw / ARENA_LOGICAL_W;
    const sy = ch / ARENA_LOGICAL_H;

    ctx.save();
    ctx.scale(sx, sy);

    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeStrength : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * 1.6 * this.shakeStrength : 0;

    // 1. Illustrated Arena Sky Backdrop (subtle parallax pan)
    this.renderStageBackground(ctx, shakeX, shakeY);

    // 2. Ambient particles (clouds / snow / volcano embers / golden dust)
    for (const m of this.ambientMotes) {
      ctx.save();
      ctx.globalAlpha = m.a;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Special attack dramatic contrast dim
    if (this.specialFlashTimer > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(12, 8, 28, ${clamp(this.specialFlashTimer * 1.1, 0, 0.36)})`;
      ctx.fillRect(0, 0, ARENA_LOGICAL_W, ARENA_LOGICAL_H);
      ctx.restore();
    }

    // 4. Camera Transform (World Space)
    ctx.save();
    ctx.translate(ARENA_LOGICAL_W * 0.5 + shakeX, ARENA_LOGICAL_H * 0.5 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 5. Render handcrafted floating platforms & main island
    for (const plat of this.stage.platforms) {
      drawStagePlatform(ctx, this.stage, plat, this.worldTime);
    }

    // 6. Shockwaves
    this.renderShockwaves(ctx);

    // 7. Weapon drops glowing on platforms
    this.renderWeaponDrops(ctx);

    // 8. Fighters (active attacker rendered cleanly in front)
    const renderOrder =
      this.player.state === 'special' || this.player.state === 'attack' || this.player.state === 'air_attack'
        ? [this.opponent, this.player]
        : [this.player, this.opponent];
    for (const f of renderOrder) {
      this.renderFighter(ctx, f);
    }

    // 9. Weapon & Energy Slash Arcs
    this.renderSlashes(ctx);

    // 10. Particles & Floating Damage Text
    this.renderParticles(ctx);
    this.renderFloatingTexts(ctx);

    ctx.restore(); // Exit World Camera

    // 11. Screen-space Ring-Out Blast Pillars
    this.renderBlastPillars(ctx);

    // 12. Off-screen Recovery Magnifier Bubbles (classic Brawlhalla/Smash UX!)
    if (this.running && this.winner === null) {
      this.renderOffscreenIndicator(ctx, this.player, '#FBBF24');
      this.renderOffscreenIndicator(ctx, this.opponent, '#F87171');
    }

    ctx.restore();
  }

  private renderStageBackground(ctx: CanvasRenderingContext2D, shakeX: number, shakeY: number): void {
    const img = this.ensureBgLoaded(this.stage.bgUrl);
    if (!img || !img.complete || img.naturalWidth === 0) {
      const grad = ctx.createLinearGradient(0, 0, 0, ARENA_LOGICAL_H);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(0.55, '#1E293B');
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, ARENA_LOGICAL_W, ARENA_LOGICAL_H);
      return;
    }

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const viewRatio = ARENA_LOGICAL_W / ARENA_LOGICAL_H;
    const drawW = imgRatio > viewRatio ? ARENA_LOGICAL_H * imgRatio : ARENA_LOGICAL_W;
    const drawH = imgRatio > viewRatio ? ARENA_LOGICAL_H : ARENA_LOGICAL_W / imgRatio;
    const zoom = 1.09;
    const zw = drawW * zoom;
    const zh = drawH * zoom;
    const panX = (this.camX - ARENA_LOGICAL_W * 0.5) * 0.14;
    const panY = (this.camY - ARENA_LOGICAL_H * 0.5) * 0.1;

    ctx.drawImage(
      img,
      (ARENA_LOGICAL_W - zw) * 0.5 - panX + shakeX * 0.35,
      (ARENA_LOGICAL_H - zh) * 0.5 - panY + shakeY * 0.3,
      zw,
      zh,
    );
  }

  private renderWeaponDrops(ctx: CanvasRenderingContext2D): void {
    for (const d of this.weaponDrops) {
      const wep = getWeaponDef(d.weaponId);
      const bobY = d.landed ? Math.sin(d.bobPhase) * 6 : 0;
      const drawY = d.y + bobY;

      ctx.save();
      // Sky light shaft when falling
      if (!d.landed) {
        const beam = ctx.createLinearGradient(d.x, drawY - 260, d.x, drawY + 20);
        beam.addColorStop(0, 'transparent');
        beam.addColorStop(1, `${wep.accentColor}66`);
        ctx.fillStyle = beam;
        ctx.fillRect(d.x - 18, drawY - 260, 36, 280);
      }

      // Ground pedestal glow beneath landed weapons
      if (d.landed) {
        const pedestalPulse = 0.68 + Math.sin(d.bobPhase * 1.1) * 0.22;
        const pGrad = ctx.createRadialGradient(d.x, d.y + 24, 4, d.x, d.y + 24, 44);
        pGrad.addColorStop(0, `${wep.accentColor}75`);
        pGrad.addColorStop(0.55, `${wep.accentColor}28`);
        pGrad.addColorStop(1, 'transparent');
        ctx.save();
        ctx.globalAlpha = pedestalPulse;
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y + 24, 44, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Soft pulsing beacon ring
      const pulse = 0.72 + Math.sin(d.bobPhase * 1.4) * 0.28;
      ctx.fillStyle = `${wep.accentColor}24`;
      ctx.strokeStyle = wep.accentColor;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(d.x, drawY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Floating illustrated weapon with spring spawn-in & idle breathing animation
      const t = clamp(d.spawnAnim, 0, 1);
      const springPop = t < 1 ? 1 + Math.sin(t * Math.PI) * 0.26 : 1;
      const idleBreath = 1 + Math.sin(d.bobPhase * 0.9) * 0.04;
      const dropScale = (0.35 + 0.65 * t) * springPop * idleBreath * 0.78;
      ctx.translate(d.x, drawY);
      ctx.rotate(-0.42 + Math.sin(d.bobPhase * 0.8) * 0.13);
      drawArenaWeapon(ctx, d.weaponId, dropScale, this.worldTime, { centered: true });
      ctx.restore();

      // Tiny "E" pickup hint on ground when player is close
      const distP = Math.hypot(this.player.x - d.x, this.player.y - 45 - d.y);
      if (this.player.weaponId !== 'unarmed' && distP < 120) {
        ctx.save();
        ctx.font = '900 13px "Heebo", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(d.x - 28, drawY - 56, 56, 20, 6);
        ctx.fill();
        ctx.strokeStyle = wep.accentColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.fillText('E החלף', d.x, drawY - 41);
        ctx.restore();
      }
    }
  }

  private renderFighter(ctx: CanvasRenderingContext2D, f: FighterRuntime): void {
    const img = this.ensureSpriteLoaded(f.def.spriteUrl);
    const height = FIGHTER_BASE_HEIGHT * f.def.heightScale;
    const width = height * f.def.aspectRatio;
    const baseDir = f.def.naturalFacing === 'left' ? -1 : 1;

    // 1. Dodge / special afterimages
    for (const ghost of f.afterimages) {
      if (!img || !img.complete || img.naturalWidth === 0) continue;
      ctx.save();
      ctx.globalAlpha = clamp(ghost.alpha * 0.55, 0, 0.55);
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.tilt);
      ctx.scale(ghost.facing * baseDir * ghost.scaleX, ghost.scaleY);
      ctx.filter = `drop-shadow(0 0 10px ${ghost.tint})`;
      ctx.drawImage(img, -width * 0.5, -height, width, height);
      ctx.restore();
    }

    // 2. Dynamic ground contact shadow directly on the platform underneath
    let shadowY: number | null = null;
    for (const p of this.stage.platforms) {
      if (f.x >= p.x && f.x <= p.x + p.width && p.y >= f.y - 6) {
        if (shadowY === null || p.y < shadowY) shadowY = p.y;
      }
    }
    if (shadowY !== null) {
      const airDist = Math.max(0, shadowY - f.y);
      const sScale = clamp(1 - airDist / 340, 0.35, 1);
      ctx.save();
      ctx.fillStyle = `rgba(15, 23, 42, ${0.42 * sScale})`;
      ctx.beginPath();
      ctx.ellipse(f.x, shadowY + 3, 38 * sScale, 9 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Golden winged respawn halo platform
    if (f.state === 'respawn') {
      ctx.save();
      const pulse = 0.78 + Math.sin(this.worldTime * 8) * 0.22;
      ctx.fillStyle = `rgba(253, 224, 71, ${0.28 * pulse})`;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 4, 52, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Special-ready soft ring beneath feet
    if (f.special >= 100 && f.onGround && f.state !== 'respawn') {
      const pulse = 0.65 + Math.sin(this.worldTime * 6) * 0.35;
      ctx.save();
      ctx.strokeStyle = f.isPlayer ? '#FBBF24' : '#F87171';
      ctx.globalAlpha = 0.55 * pulse;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 2, 46, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Procedural expressive animation transforms around feet pivot
    let scaleX = 1;
    let scaleY = 1;
    let tilt = 0;
    let offsetY = 0;
    let offsetX = 0;
    let weaponAngle = -0.55;
    let weaponOffX = 20;
    let weaponOffY = -52;

    switch (f.state) {
      case 'idle': {
        const b = Math.sin(f.animPhase);
        scaleX = 1 + b * 0.025;
        scaleY = 1 - b * 0.025;
        tilt = f.facing * (0.025 + Math.sin(f.animPhase * 0.5) * 0.015);
        weaponAngle = -0.58 + b * 0.08;
        break;
      }
      case 'walk': {
        const s = Math.sin(f.animPhase);
        offsetY = -Math.abs(s) * 8;
        tilt = f.facing * 0.08 + s * 0.04;
        weaponAngle = -0.45 + s * 0.22;
        break;
      }
      case 'run': {
        const s = Math.sin(f.animPhase);
        offsetY = -Math.abs(s) * 12;
        tilt = f.facing * 0.17 + s * 0.06;
        scaleX = 1.05;
        scaleY = 0.95;
        weaponAngle = -0.95 + s * 0.28;
        break;
      }
      case 'jump': {
        const stretch = clamp(Math.abs(f.vy) / 1450, 0, 0.16);
        scaleX = 1 - stretch * 0.55;
        scaleY = 1 + stretch;
        tilt = f.facing * 0.1;
        weaponAngle = -0.9;
        break;
      }
      case 'double_jump': {
        tilt = f.flipAngle;
        scaleX = 0.94;
        scaleY = 1.06;
        weaponAngle = -1.2;
        break;
      }
      case 'fall': {
        scaleX = 0.94;
        scaleY = 1.07;
        tilt = f.facing * -0.08;
        weaponAngle = -0.25;
        break;
      }
      case 'wallslide': {
        tilt = f.wallSlideDir * 0.14;
        weaponAngle = -1.35;
        break;
      }
      case 'land': {
        scaleX = 1.16;
        scaleY = 0.84;
        weaponAngle = -0.35;
        break;
      }
      case 'dodge': {
        scaleX = 1.14;
        scaleY = 0.86;
        tilt = Math.sign(f.vx || f.facing) * 0.34;
        weaponAngle = -1.4;
        break;
      }
      case 'attack':
      case 'air_attack':
      case 'special': {
        const atk = f.activeAttack;
        const p = f.stateTime / Math.max(0.01, f.stateDuration);
        const startFrac = atk ? atk.spec.startup / Math.max(0.01, f.stateDuration) : 0.28;
        if (p < startFrac) {
          // Dramatic anticipation pullback
          scaleX = 0.92;
          scaleY = 1.07;
          tilt = -f.facing * (atk?.isSpecial ? 0.24 : 0.15);
          offsetX = -f.facing * 10;
          weaponAngle = -2.25;
          weaponOffX = -8;
          weaponOffY = -68;
        } else if (p < startFrac + 0.34) {
          // Explosive follow-through swing!
          scaleX = atk?.isSpecial ? 1.18 : 1.12;
          scaleY = atk?.isSpecial ? 0.88 : 0.92;
          tilt = f.facing * (atk?.isSpecial ? 0.28 : 0.2);
          offsetX = f.facing * (atk?.isSpecial ? 20 : 12);
          weaponAngle = atk?.direction === 'dair' ? 1.45 : atk?.weaponId === 'spear' ? 0.05 : 0.65;
          weaponOffX = atk?.direction === 'dair' ? 10 : 34;
          weaponOffY = atk?.direction === 'dair' ? -26 : -54;
        } else {
          // Recovery back to stance
          const rec = 1 - (p - (startFrac + 0.34)) / Math.max(0.01, 1 - (startFrac + 0.34));
          tilt = f.facing * 0.14 * rec;
          weaponAngle = -0.55 + 1.05 * rec;
        }
        break;
      }
      case 'hit': {
        scaleX = 0.9;
        scaleY = 1.08;
        tilt = -f.facing * 0.26;
        offsetX = -f.facing * 8;
        weaponAngle = -1.7;
        break;
      }
      case 'tumble': {
        tilt = f.flipAngle;
        scaleX = 1.04;
        scaleY = 0.96;
        weaponAngle = 1.8;
        break;
      }
      case 'victory': {
        const bounce = Math.abs(Math.sin(f.animPhase * 1.1));
        offsetY = -bounce * 22;
        scaleX = 1 + (1 - bounce) * 0.06;
        scaleY = 1 + bounce * 0.08;
        tilt = Math.sin(f.animPhase * 0.6) * 0.09;
        weaponAngle = -1.25 + bounce * 0.35;
        break;
      }
      case 'defeat': {
        tilt = -f.facing * 1.25;
        offsetY = 22;
        break;
      }
    }

    ctx.save();
    ctx.translate(f.x + offsetX, f.y + offsetY);

    // Subtle invulnerability blink during respawn grace
    if (f.invulnTimer > 0 && f.state !== 'dodge' && Math.floor(f.invulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.62;
    }

    // Center pivot when tumbling/flipping so somersaults rotate around torso cleanly
    const isFlipping = f.state === 'tumble' || f.state === 'double_jump';
    if (isFlipping) {
      ctx.translate(0, -height * 0.45);
      ctx.rotate(tilt);
      ctx.translate(0, height * 0.45);
    } else {
      ctx.rotate(tilt);
    }

    ctx.save();
    ctx.scale(f.facing * baseDir * scaleX, scaleY);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.shadowColor = f.state === 'special' ? f.def.accentColor : 'rgba(15, 23, 42, 0.48)';
      ctx.shadowBlur = f.state === 'special' ? 22 : 9;
      ctx.drawImage(img, -width * 0.5, -height, width, height);
      ctx.shadowBlur = 0;

      if (f.hitFlashTimer > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(f.hitFlashTimer * 4.5, 0, 0.65);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, -height * 0.5, width * 0.38, height * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = f.def.accentColor;
      ctx.beginPath();
      ctx.roundRect(-26, -height, 52, height, 18);
      ctx.fill();
    }
    ctx.restore();

    // 6. Equipped illustrated weapon anchored cleanly to fighter hand pivot!
    if (f.weaponId !== 'unarmed' && f.state !== 'defeat') {
      const pickupBoost = clamp(f.pickupPopTimer / 0.42, 0, 1);
      const wepScale = 0.94 + pickupBoost * 0.22;
      ctx.save();
      ctx.translate(f.facing * weaponOffX, weaponOffY);
      ctx.scale(f.facing, 1);
      ctx.rotate(weaponAngle);
      drawArenaWeapon(ctx, f.weaponId, wepScale, this.worldTime, { pickupBoost });
      ctx.restore();
    }

    ctx.restore();

    // 7. Overhead compact player arrow marker (plus real username pill in online mode!)
    if (this.running && f.state !== 'defeat') {
      const markerY = f.y - height - 18;
      ctx.save();
      ctx.fillStyle = f.isPlayer ? '#FBBF24' : '#F87171';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x - 8, markerY - 9);
      ctx.lineTo(f.x + 8, markerY - 9);
      ctx.lineTo(f.x, markerY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (this.onlineMode) {
        const tag = f.isPlayer ? this.onlinePlayerName : this.onlineOpponentName;
        if (tag) {
          ctx.font = '800 12px "Heebo", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tw = Math.min(132, Math.max(46, ctx.measureText(tag).width + 14));
          const py = markerY - 24;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
          ctx.beginPath();
          ctx.roundRect(f.x - tw * 0.5, py - 9, tw, 18, 6);
          ctx.fill();
          ctx.strokeStyle = f.isPlayer ? '#FBBF24' : '#FB7185';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = f.isPlayer ? '#FEF08A' : '#FECDD3';
          ctx.fillText(tag, f.x, py + 0.5, tw - 8);
        }
      }
      ctx.restore();
    }
  }

  private renderSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      const alpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.shadowColor = s.glow;
      ctx.shadowBlur = s.heavy ? 24 : 14;
      ctx.lineCap = 'round';

      if (s.kind === 'thrust') {
        ctx.lineWidth = (s.heavy ? 18 : 11) * alpha;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(s.radius * 1.45, 0);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(s.radius * 1.38, 0);
        ctx.stroke();
      } else {
        ctx.lineWidth = (s.heavy ? 24 : 15) * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, s.angleStart, s.angleEnd);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = (s.heavy ? 8 : 5) * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius - 3, s.angleStart + 0.12, s.angleEnd - 0.08);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderShockwaves(ctx: CanvasRenderingContext2D): void {
    for (const sw of this.shockwaves) {
      const alpha = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 9 * alpha;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(sw.x, sw.y, sw.radius, sw.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5 * alpha;
      ctx.beginPath();
      ctx.ellipse(sw.x, sw.y, sw.radius * 0.72, sw.radius * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBlastPillars(ctx: CanvasRenderingContext2D): void {
    for (const b of this.blastPillars) {
      const alpha = clamp(b.life / b.maxLife, 0, 1);
      const len = 360 * (1 - (1 - alpha) * 0.35);
      const width = 120 * alpha;

      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.translate(b.x, b.y);
      if (b.edge === 'left') ctx.rotate(0);
      else if (b.edge === 'right') ctx.rotate(Math.PI);
      else if (b.edge === 'top') ctx.rotate(Math.PI * 0.5);
      else ctx.rotate(-Math.PI * 0.5);

      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, b.color);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-20, -width);
      ctx.lineTo(len, -width * 0.16);
      ctx.lineTo(len, width * 0.16);
      ctx.lineTo(-20, width);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private renderOffscreenIndicator(
    ctx: CanvasRenderingContext2D,
    f: FighterRuntime,
    ringColor: string,
  ): void {
    const screenX = (f.x - this.camX) * this.camZoom + ARENA_LOGICAL_W * 0.5;
    const screenY = (f.y - 52 - this.camY) * this.camZoom + ARENA_LOGICAL_H * 0.5;
    if (
      screenX >= 28 &&
      screenX <= ARENA_LOGICAL_W - 28 &&
      screenY >= 28 &&
      screenY <= ARENA_LOGICAL_H - 28
    ) {
      return;
    }

    const bx = clamp(screenX, 52, ARENA_LOGICAL_W - 52);
    const by = clamp(screenY, 108, ARENA_LOGICAL_H - 96);
    const img = this.ensureSpriteLoaded(f.def.spriteUrl);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(bx, by, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, 26, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, bx - 24, by - 22, 48, 52);
      ctx.restore();
    }

    ctx.font = '900 13px "Heebo", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    const pctText = `${Math.round(f.damagePercent)}%`;
    ctx.strokeText(pctText, bx, by + 44);
    ctx.fillText(pctText, bx, by + 44);
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.shape === 'star') {
        this.drawStar(ctx, p.x, p.y, p.size, p.color);
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * p.alpha;
        const r = p.size * (1 + (1 - p.alpha) * 0.85);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.42;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const t of this.floatingTexts) {
      const alpha = clamp(t.life / t.maxLife, 0, 1);
      const pop = t.life > t.maxLife * 0.82 ? 1.2 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(t.x, t.y);
      ctx.scale(pop, pop);
      ctx.font = `900 ${t.size}px "Heebo", "Rubik", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = t.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }
}
