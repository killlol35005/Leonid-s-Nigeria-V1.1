import {
  CHEST_TIER_GLOW,
  createArt2DBundle,
  getDrawableAspect,
  isDrawableReady,
  type Art2DBundle,
} from './art2d';
import { eggplantSound } from './soundEngine';
import {
  CHEST_TIER_META,
  KING_ELAD_CHASE_SHOUTS,
  TEMPLE_ZONES,
  type ChestTier,
  type EggplantHudSnapshot,
  type EggplantProgressData,
  type EggplantRunStats,
  type ObstacleKind,
  type PowerUpKind,
  type TempleZoneId,
} from './types';

type EnginePhase = 'showcase' | 'intro' | 'playing' | 'paused' | 'caught' | 'results';

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: number; // -1, 0, 1
  x: number; // world units (-1, 0, 1)
  z: number; // depth ahead of Ofir (0 = Ofir plane, 100 = horizon)
  hit: boolean;
  phase: number;
}

interface ActivePickup {
  kind: 'coin' | 'crystal' | 'relic' | 'powerup' | 'chest';
  powerType?: PowerUpKind;
  chestTier?: ChestTier;
  lane: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  openTimer: number; // >0 shows animated open chest bursting light!
  phase: number;
}

interface Particle2D {
  x: number; // screen-relative or world offset
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'dust' | 'ember' | 'heart' | 'coin';
}

const MAX_LIVES = 3;
const Z_FAR = 105;
const CAM_Z = -8.2; // distance behind Ofir (z = 0)
const GRAVITY = -34;
const JUMP_VEL = 13.8;
const SLIDE_DURATION = 0.68;
const COIN_COMBO_WINDOW_SEC = 4.0;
const COIN_COMBO_DISPLAY_THRESHOLD = 50;
const COIN_COMBO_EXIT_SEC = 0.52;

export interface EngineCallbacks {
  onHudUpdate: (snap: EggplantHudSnapshot) => void;
  onRunFinished: (stats: EggplantRunStats) => void;
  onPhaseChange: (phase: EnginePhase) => void;
}

export class EggplantEscapeEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private art: Art2DBundle;
  private callbacks: EngineCallbacks;

  private width = 960;
  private height = 540;
  private dpr = 1;

  private phase: EnginePhase = 'showcase';
  private frameId = 0;
  private lastTime = 0;
  private hudEmitAcc = 0;
  private disposed = false;

  // Player state (Ofir ALWAYS with back to camera during run!)
  private lane = 0; // -1 | 0 | 1
  private playerX = 0; // smooth world lane X (-1..1)
  private playerY = 0; // height above floor
  private playerVy = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private stumbleTimer = 0;
  private invulnTimer = 0;
  private runAnimPhase = 0;

  // Strict 3-lives system
  private lives = MAX_LIVES;
  private livesLost = 0;
  private hitFlash = 0;

  // Progression & Zone
  private progress: EggplantProgressData;
  private zoneIndex = 0;

  // Run telemetry
  private speed = 22; // world z units/sec
  private scrollDist = 0;
  private distance = 0;
  private score = 0;
  private coins = 0;
  private crystals = 0;
  private relics = 0;
  private chests = 0;
  private powerUpsUsed = 0;
  private combo = 0;
  private maxCombo = 0;
  private coinCombo = 0;
  private coinComboTimer = 0;
  private coinComboExitTimer = 0;
  private coinComboExitValue = 0;
  private elapsedSec = 0;
  private nextSpawnZ = 34;
  private spawnCounter = 0;
  private chestsByTier: Record<ChestTier, number> = { common: 0, magic: 0, legendary: 0, secret: 0 };

  // Dynamic King Elad chase state (never deducts lives independently!)
  private chaseGap = 64;
  private eladShout: string | null = null;
  private eladShoutTimer = 0;
  private eladShoutCooldown = 5.5;
  private shakeIntensity = 0;

  // Active Power-Ups
  private shieldActive = false;
  private magnetTime = 0;
  private wingsTime = 0;
  private doubleTime = 0;

  // Cutscene timers
  private introTime = 0;
  private caughtTime = 0;
  private trailAcc = 0;
  private dustAcc = 0;

  // Toasts
  private chestToast: EggplantHudSnapshot['chestToast'] = null;
  private chestToastTimer = 0;
  private zoneToast: string | null = null;
  private zoneToastTimer = 0;
  private forkWarning: string | null = null;
  private forkWarningTimer = 0;

  // Entities
  private obstacles: ActiveObstacle[] = [];
  private pickups: ActivePickup[] = [];
  private particles: Particle2D[] = [];

  // Touch handling
  private touchStartX = 0;
  private touchStartY = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialProgress: EggplantProgressData, callbacks: EngineCallbacks) {
    this.container = container;
    this.progress = initialProgress;
    this.callbacks = callbacks;

    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('לא ניתן להפעיל קנבס דו־ממדי בדפדפן זה');
    }
    this.ctx = ctx;

    this.art = createArt2DBundle();
    this.handleResize();
    this.bindTouch();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.startLoop();
    this.emitHud();
  }

  private bindTouch() {
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1) {
          this.touchStartX = e.touches[0].clientX;
          this.touchStartY = e.touches[0].clientY;
        }
      },
      { passive: true },
    );
    this.canvas.addEventListener(
      'touchend',
      (e) => {
        if (this.phase !== 'playing' || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - this.touchStartX;
        const dy = e.changedTouches[0].clientY - this.touchStartY;
        if (Math.hypot(dx, dy) < 26) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0) this.inputRight();
          else this.inputLeft();
        } else {
          if (dy < 0) this.inputJump();
          else this.inputSlide();
        }
      },
      { passive: true },
    );
  }

  private handleResize() {
    if (this.disposed) return;
    this.width = Math.max(320, this.container.clientWidth);
    this.height = Math.max(240, this.container.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public updateProgress(next: EggplantProgressData) {
    this.progress = next;
  }

  public startRun(skipIntro = false) {
    eggplantSound.unlock();
    this.obstacles = [];
    this.pickups = [];
    this.particles = [];
    this.lane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 0;
    this.runAnimPhase = 0;

    // Strictly reset to 3 lives!
    this.lives = MAX_LIVES;
    this.livesLost = 0;
    this.hitFlash = 0;

    this.zoneIndex = 0;
    this.speed = 23;
    this.scrollDist = 0;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.crystals = 0;
    this.relics = 0;
    this.chests = 0;
    this.powerUpsUsed = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.coinComboExitTimer = 0;
    this.coinComboExitValue = 0;
    this.elapsedSec = 0;
    this.chaseGap = 64;
    this.eladShout = null;
    this.eladShoutTimer = 0;
    this.eladShoutCooldown = 5.5;
    this.shakeIntensity = 0;
    this.shieldActive = false;
    this.magnetTime = 0;
    this.wingsTime = 0;
    this.doubleTime = 0;
    this.chestToast = null;
    this.chestToastTimer = 0;
    this.zoneToast = TEMPLE_ZONES[0].name;
    this.zoneToastTimer = 2.6;
    this.forkWarning = null;
    this.forkWarningTimer = 0;
    this.chestsByTier = { common: 0, magic: 0, legendary: 0, secret: 0 };
    this.nextSpawnZ = 34;
    this.spawnCounter = 0;

    for (let i = 0; i < 6; i++) this.spawnPatternRow();

    if (skipIntro) {
      this.enterPlayingPhase();
    } else {
      this.phase = 'intro';
      this.introTime = 0;
      this.callbacks.onPhaseChange('intro');
    }
    this.emitHud();
  }

  public skipIntro() {
    if (this.phase === 'intro') this.enterPlayingPhase();
  }

  private enterPlayingPhase() {
    this.phase = 'playing';
    eggplantSound.playAlarm();
    eggplantSound.startMusic();
    this.callbacks.onPhaseChange('playing');
    this.emitHud();
  }

  public pause() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    eggplantSound.stopMusic();
    this.callbacks.onPhaseChange('paused');
    this.emitHud();
  }

  public resume() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTime = performance.now();
    eggplantSound.startMusic();
    this.callbacks.onPhaseChange('playing');
    this.emitHud();
  }

  public quitToShowcase() {
    eggplantSound.stopMusic();
    this.obstacles = [];
    this.pickups = [];
    this.particles = [];
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.coinComboExitTimer = 0;
    this.coinComboExitValue = 0;
    this.phase = 'showcase';
    this.callbacks.onPhaseChange('showcase');
  }

  public finishEarlyAndReport() {
    eggplantSound.stopMusic();
    const stats = this.buildRunStats('quit');
    this.phase = 'results';
    this.callbacks.onPhaseChange('results');
    this.callbacks.onRunFinished(stats);
  }

  public inputLeft() {
    if (this.phase !== 'playing') return;
    if (this.lane > -1) {
      this.lane -= 1;
      eggplantSound.playSwipe();
      this.spawnBurst(this.playerX, 0.2, 0.2, '#E9D5FF', 4, 'dust');
    }
  }

  public inputRight() {
    if (this.phase !== 'playing') return;
    if (this.lane < 1) {
      this.lane += 1;
      eggplantSound.playSwipe();
      this.spawnBurst(this.playerX, 0.2, 0.2, '#E9D5FF', 4, 'dust');
    }
  }

  public inputJump() {
    if (this.phase !== 'playing') return;
    if (this.isGrounded) {
      this.playerVy = JUMP_VEL;
      this.isGrounded = false;
      this.slideTimer = 0;
      eggplantSound.playJump();
      this.spawnBurst(this.playerX, 0.15, 0.2, '#FEF3C7', 7, 'dust');
    }
  }

  public inputSlide() {
    if (this.phase !== 'playing') return;
    if (!this.isGrounded) {
      this.playerVy = -26;
    }
    this.slideTimer = SLIDE_DURATION;
    eggplantSound.playSlide();
    this.spawnBurst(this.playerX, 0.15, 0.2, '#D8B4FE', 6, 'dust');
  }

  public setMuted(m: boolean) {
    eggplantSound.setMuted(m);
    if (!m && this.phase === 'playing') eggplantSound.startMusic();
    this.emitHud();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    color: string,
    count: number,
    kind: Particle2D['kind'] = 'spark',
  ) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = kind === 'heart' ? 1.4 : kind === 'dust' ? 1.1 : 1.8;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd * (0.4 + Math.random() * 0.8),
        vy: (kind === 'heart' ? 3.2 : kind === 'ember' ? 2.8 : 1.8) + Math.random() * 2.8,
        vz: Math.sin(a) * spd * 0.6,
        life: 0,
        maxLife: kind === 'heart' ? 0.95 : kind === 'dust' ? 0.45 : 0.55 + Math.random() * 0.25,
        size: kind === 'heart' ? 34 : kind === 'dust' ? 20 + Math.random() * 14 : 9 + Math.random() * 8,
        color,
        kind,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Guaranteed-Passable Procedural Row Generator
  // ---------------------------------------------------------------------------
  private spawnPatternRow() {
    const z = this.nextSpawnZ;
    this.spawnCounter += 1;
    const difficulty = Math.min(1, this.distance / 1500);
    const zone = TEMPLE_ZONES[this.zoneIndex];

    const safeLane = [-1, 0, 1][Math.floor(Math.random() * 3)];
    const otherLanes = [-1, 0, 1].filter((l) => l !== safeLane);

    const isFork = this.spawnCounter % 7 === 0 && this.spawnCounter > 2;
    if (isFork) {
      this.forkWarning = 'נתיב כפול! סכנה עם אוצרות!';
      this.forkWarningTimer = 2.0;
    }

    const pool: ObstacleKind[] =
      zone.id === 'lava'
        ? ['pit', 'flame', 'boulder', 'low_gate', 'moving_block']
        : zone.id === 'crystal'
          ? ['pendulum', 'spikes', 'low_gate', 'pillar', 'moving_block']
          : ['boulder', 'spikes', 'low_gate', 'pendulum', 'pillar', 'flame', 'pit', 'moving_block'];

    const blockCount = isFork ? 1 : Math.random() < 0.36 + difficulty * 0.38 ? 2 : 1;
    for (let i = 0; i < blockCount; i++) {
      const lane = otherLanes[i];
      const kind = pool[Math.floor(Math.random() * pool.length)];
      this.obstacles.push({
        kind,
        lane,
        x: lane,
        z,
        hit: false,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Gold coin ribbon on safe lane
    for (let c = 0; c < 4; c++) {
      this.pickups.push({
        kind: 'coin',
        lane: safeLane,
        x: safeLane,
        y: 0.72,
        z: z + c * 2.8 - 2,
        collected: false,
        openTimer: 0,
        phase: c * 0.75,
      });
    }

    // Crystal
    const crystalChance = 0.24 + (this.progress.upgrades.crystalBonus - 1) * 0.06;
    if (isFork || Math.random() < crystalChance) {
      const cl = isFork ? otherLanes[0] : safeLane;
      this.pickups.push({
        kind: 'crystal',
        lane: cl,
        x: cl,
        y: 1.05,
        z: z + 5.2,
        collected: false,
        openTimer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Power-up orb
    if (this.spawnCounter % 6 === 3) {
      const kinds: PowerUpKind[] = ['shield', 'magnet', 'wings', 'double'];
      const pType = kinds[Math.floor(Math.random() * kinds.length)];
      this.pickups.push({
        kind: 'powerup',
        powerType: pType,
        lane: safeLane,
        x: safeLane,
        y: 1.15,
        z: z + 8.0,
        collected: false,
        openTimer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Treasure chest (animates open when grabbed!)
    if (isFork || Math.random() < 0.15 + (this.progress.upgrades.crystalBonus - 1) * 0.025) {
      const r = Math.random();
      const tier: ChestTier = r > 0.94 ? 'secret' : r > 0.78 ? 'legendary' : r > 0.45 ? 'magic' : 'common';
      const cl = isFork ? otherLanes[0] : otherLanes[1] ?? safeLane;
      this.pickups.push({
        kind: 'chest',
        chestTier: tier,
        lane: cl,
        x: cl,
        y: 0,
        z: z + 10.5,
        collected: false,
        openTimer: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Rare golden relic
    if (this.distance > 180 && this.relics < 3 && Math.random() < 0.045) {
      this.pickups.push({
        kind: 'relic',
        lane: safeLane,
        x: safeLane,
        y: 0.95,
        z: z + 9.2,
        collected: false,
        openTimer: 0,
        phase: 0,
      });
    }

    const gap = Math.max(17, 23 - difficulty * 4.5);
    this.nextSpawnZ += gap;
  }

  // ---------------------------------------------------------------------------
  // Main 60 FPS 2D Animation Loop
  // ---------------------------------------------------------------------------
  private startLoop() {
    this.stopLoop();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt, now / 1000);
      this.render(now / 1000);
      this.frameId = window.requestAnimationFrame(tick);
    };
    this.frameId = window.requestAnimationFrame(tick);
  }

  private stopLoop() {
    window.cancelAnimationFrame(this.frameId);
  }

  private update(dt: number, elapsed: number) {
    // Update particles in all animated phases
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= (p.kind === 'dust' || p.kind === 'ember' ? 1.5 : 8.5) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    if (this.phase === 'showcase') {
      this.scrollDist += dt * 4;
      return;
    }

    if (this.phase === 'intro') {
      this.introTime += dt;
      if (this.introTime >= 6.6) this.enterPlayingPhase();
      this.hudEmitAcc += dt;
      if (this.hudEmitAcc >= 0.12) {
        this.hudEmitAcc = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'paused' || this.phase === 'results') {
      return;
    }

    if (this.phase === 'caught') {
      this.caughtTime += dt;
      if (this.caughtTime >= 2.5) {
        const stats = this.buildRunStats('caught');
        this.phase = 'results';
        this.callbacks.onPhaseChange('results');
        this.callbacks.onRunFinished(stats);
      }
      return;
    }

    // -----------------------------
    // LIVE PLAYING SIMULATION
    // -----------------------------
    this.elapsedSec += dt;
    const targetSpeed = Math.min(44, 23 + this.distance * 0.015);
    const activeSpeed = this.wingsTime > 0 ? targetSpeed * 1.48 : this.stumbleTimer > 0 ? targetSpeed * 0.62 : targetSpeed;
    this.speed += (activeSpeed - this.speed) * Math.min(1, dt * 4.5);

    const dz = this.speed * dt;
    this.scrollDist += dz;
    this.distance += dz * 0.78;
    const statueMult = [1, 1.15, 1.3, 1.5, 1.75][Math.max(0, Math.min(4, this.progress.statueLevel - 1))];
    const doubleMult = this.doubleTime > 0 ? 2 : 1;
    this.score += dz * 1.75 * statueMult * doubleMult;

    // Cycle Temple Zones smoothly every ~260m
    const nextZone = Math.floor(this.distance / 260) % TEMPLE_ZONES.length;
    if (nextZone !== this.zoneIndex) {
      this.zoneIndex = nextZone;
      this.zoneToast = `אזור חדש: ${TEMPLE_ZONES[this.zoneIndex].name}`;
      this.zoneToastTimer = 2.8;
      eggplantSound.playCrystal();
    }

    // Smooth lane transition & physics jump/slide
    this.playerX += (this.lane - this.playerX) * Math.min(1, dt * 13);
    if (!this.isGrounded) {
      this.playerVy += GRAVITY * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.isGrounded = true;
        this.spawnBurst(this.playerX, 0.08, 0.2, '#F3E8FF', 7, 'dust');
      }
    }
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.magnetTime > 0) this.magnetTime = Math.max(0, this.magnetTime - dt);
    if (this.wingsTime > 0) this.wingsTime = Math.max(0, this.wingsTime - dt);
    if (this.doubleTime > 0) this.doubleTime = Math.max(0, this.doubleTime - dt);
    if (this.shakeIntensity > 0) this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.2);

    this.runAnimPhase += dt * (this.speed * 0.56);

    // Running dust & trail particles
    if (this.isGrounded) {
      this.dustAcc += dt;
      if (this.dustAcc >= 0.13) {
        this.dustAcc = 0;
        this.spawnBurst(
          this.playerX + (Math.sin(this.runAnimPhase) > 0 ? 0.18 : -0.18),
          0.08,
          0.1,
          TEMPLE_ZONES[this.zoneIndex].id === 'lava' ? '#FDBA74' : '#E9D5FF',
          1,
          'dust',
        );
      }
    }
    if (this.progress.selectedTrail !== 'none_trail') {
      this.trailAcc += dt;
      if (this.trailAcc >= 0.05) {
        this.trailAcc = 0;
        const color =
          this.progress.selectedTrail === 'gold_dust'
            ? '#FDE047'
            : this.progress.selectedTrail === 'violet_sparks'
              ? '#C084FC'
              : this.progress.selectedTrail === 'lava_embers'
                ? '#FB923C'
                : ['#F472B6', '#38BDF8', '#FACC15', '#4ADE80'][Math.floor(elapsed * 8) % 4];
        this.spawnBurst(this.playerX, this.playerY + 0.5, 0.1, color, 1, 'spark');
      }
    }

    // Dynamic King Elad chase gap (visual pressure only — never subtracts lives on its own!)
    const recovery = this.wingsTime > 0 ? 11.5 : 3.2;
    this.chaseGap = Math.min(100, this.chaseGap + recovery * dt);
    const urgency = Math.max(0, 1 - this.chaseGap / 70);
    eggplantSound.setUrgency(urgency);

    this.eladShoutCooldown -= dt;
    if (this.eladShoutCooldown <= 0 && urgency > 0.22) {
      this.eladShout = KING_ELAD_CHASE_SHOUTS[Math.floor(Math.random() * KING_ELAD_CHASE_SHOUTS.length)];
      this.eladShoutTimer = 2.9;
      this.eladShoutCooldown = urgency > 0.65 ? 5.2 : 9.5;
      eggplantSound.playEladWarn();
    }
    if (this.eladShoutTimer > 0) {
      this.eladShoutTimer -= dt;
      if (this.eladShoutTimer <= 0) this.eladShout = null;
    }

    // Spawn ahead
    this.nextSpawnZ -= dz;
    while (this.nextSpawnZ < Z_FAR) {
      this.spawnPatternRow();
    }

    // Update obstacles & check collisions
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z -= dz;
      let hitX = o.x;
      if (o.kind === 'moving_block') {
        hitX = o.x + Math.sin(elapsed * 2.5 + o.phase) * 0.52;
      }

      if (!o.hit && o.z > -1.4 && o.z < 1.5 && this.wingsTime <= 0 && this.invulnTimer <= 0) {
        if (Math.abs(this.playerX - hitX) < 0.56) {
          let collided = true;
          if (o.kind === 'low_gate') collided = this.slideTimer <= 0.05;
          else if (o.kind === 'pit' || o.kind === 'spikes' || o.kind === 'flame') collided = this.playerY < 0.85;
          else if (o.kind === 'boulder') collided = this.playerY < 1.25;
          if (collided) {
            o.hit = true;
            this.handleCollision(o);
          }
        }
      }

      if (o.z < -8) this.obstacles.splice(i, 1);
    }

    // Update & collect pickups
    const magnetRange = this.magnetTime > 0 ? 12 + (this.progress.upgrades.magnet - 1) * 3 : 0;
    const coinMult =
      (1 + (this.progress.upgrades.coinBonus - 1) * 0.14) *
      [1, 1.1, 1.2, 1.3, 1.5][Math.max(0, Math.min(4, this.progress.statueLevel - 1))] *
      doubleMult;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.z -= dz;
      if (p.openTimer > 0) {
        p.openTimer -= dt;
        if (p.openTimer <= 0) {
          this.pickups.splice(i, 1);
          continue;
        }
      }

      if (!p.collected && this.magnetTime > 0 && (p.kind === 'coin' || p.kind === 'crystal')) {
        if (p.z > -1 && p.z < magnetRange && Math.abs(p.x - this.playerX) < 2.8) {
          p.x += (this.playerX - p.x) * Math.min(1, dt * 11);
          p.y += (this.playerY + 0.8 - p.y) * Math.min(1, dt * 11);
          p.z *= Math.max(0, 1 - dt * 6);
        }
      }

      if (!p.collected && p.z > -1.5 && p.z < 1.9 && Math.abs(p.x - this.playerX) < 0.65) {
        p.collected = true;
        this.collectPickup(p, coinMult);
        if (p.kind === 'chest') {
          p.openTimer = 0.65;
          p.z = 0.4;
        } else {
          this.pickups.splice(i, 1);
          continue;
        }
      }

      if (p.z < -8) this.pickups.splice(i, 1);
    }

    // Coin Combo rolling 4-second window timer (frozen automatically when paused)
    let forceHudEmit = false;
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) {
        if (this.coinCombo >= COIN_COMBO_DISPLAY_THRESHOLD) {
          this.coinComboExitValue = this.coinCombo;
          this.coinComboExitTimer = COIN_COMBO_EXIT_SEC;
          forceHudEmit = true;
        }
        this.coinCombo = 0;
        this.coinComboTimer = 0;
      }
    }
    if (this.coinComboExitTimer > 0) {
      this.coinComboExitTimer -= dt;
      if (this.coinComboExitTimer <= 0) {
        this.coinComboExitTimer = 0;
        this.coinComboExitValue = 0;
        forceHudEmit = true;
      }
    }

    // Toast timers
    if (this.chestToastTimer > 0) {
      this.chestToastTimer -= dt;
      if (this.chestToastTimer <= 0) this.chestToast = null;
    }
    if (this.zoneToastTimer > 0) {
      this.zoneToastTimer -= dt;
      if (this.zoneToastTimer <= 0) this.zoneToast = null;
    }
    if (this.forkWarningTimer > 0) {
      this.forkWarningTimer -= dt;
      if (this.forkWarningTimer <= 0) this.forkWarning = null;
    }

    this.hudEmitAcc += dt;
    if (forceHudEmit || this.hudEmitAcc >= 0.075) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }
  }

  private handleCollision(o: ActiveObstacle) {
    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 1.05;
      this.shakeIntensity = 0.55;
      eggplantSound.playShieldBreak();
      this.spawnBurst(this.playerX, this.playerY + 0.9, 0.2, '#C084FC', 18, 'spark');
      return;
    }

    // Strictly subtract 1 life per collision (o.hit + invulnTimer prevent double-deduction!)
    this.lives = Math.max(0, this.lives - 1);
    this.livesLost += 1;
    this.hitFlash = 1.0;

    this.combo = 0;
    this.stumbleTimer = 0.65;
    this.invulnTimer = 1.15;
    this.shakeIntensity = 1.25;

    const penalty = o.kind === 'pit' ? 32 : 24;
    this.chaseGap = Math.max(10, this.chaseGap - penalty);

    eggplantSound.playStumble();
    this.spawnBurst(this.playerX, this.playerY + 1.15, 0.2, '#EF4444', 3, 'heart');
    this.spawnBurst(this.playerX, this.playerY + 0.85, 0.1, '#FB923C', 14, 'spark');

    if (this.lives <= 0) {
      this.chaseGap = 0;
      this.phase = 'caught';
      this.caughtTime = 0;
      this.eladShout = 'תפסתי אותך, אופיר!';
      eggplantSound.playCaught();
      this.callbacks.onPhaseChange('caught');
    } else {
      this.eladShout = KING_ELAD_CHASE_SHOUTS[Math.floor(Math.random() * KING_ELAD_CHASE_SHOUTS.length)];
      this.eladShoutTimer = 2.4;
    }
    this.emitHud();
  }

  private collectPickup(p: ActivePickup, coinMult: number) {
    if (p.kind === 'coin') {
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.coinCombo = this.coinComboTimer > 0 ? this.coinCombo + 1 : 1;
      this.coinComboTimer = COIN_COMBO_WINDOW_SEC;
      if (this.coinCombo >= COIN_COMBO_DISPLAY_THRESHOLD) {
        this.coinComboExitTimer = 0;
        this.coinComboExitValue = 0;
        this.hudEmitAcc = 1; // Ensure immediate HUD emit at end of this tick
      }
      const val = Math.max(1, Math.round(coinMult));
      this.coins += val;
      this.score += 18 * val;
      eggplantSound.playCoin();
      this.spawnBurst(p.x, p.y, Math.max(0, p.z), '#FDE047', 6, 'spark');
    } else if (p.kind === 'crystal') {
      this.crystals += 1;
      this.score += 120;
      eggplantSound.playCrystal();
      this.spawnBurst(p.x, p.y, Math.max(0, p.z), '#E879F9', 14, 'spark');
    } else if (p.kind === 'relic') {
      this.relics += 1;
      this.score += 450;
      eggplantSound.playChest();
      this.spawnBurst(p.x, p.y, Math.max(0, p.z), '#FEF08A', 22, 'spark');
    } else if (p.kind === 'powerup' && p.powerType) {
      this.powerUpsUsed += 1;
      eggplantSound.playPowerUp();
      const upg = this.progress.upgrades;
      if (p.powerType === 'shield') this.shieldActive = true;
      else if (p.powerType === 'magnet') this.magnetTime = 8 + (upg.magnet - 1) * 2.2;
      else if (p.powerType === 'wings') {
        this.wingsTime = 4.5 + (upg.wings - 1) * 1.1;
        this.chaseGap = Math.min(100, this.chaseGap + 24);
      } else if (p.powerType === 'double') this.doubleTime = 8 + (upg.coinBonus - 1) * 1.4;
      this.spawnBurst(p.x, p.y, Math.max(0, p.z), '#38BDF8', 14, 'spark');
    } else if (p.kind === 'chest' && p.chestTier) {
      const meta = CHEST_TIER_META[p.chestTier];
      const rewardCoins = Math.round(meta.coinMin + Math.random() * (meta.coinMax - meta.coinMin));
      const gotRelic = Math.random() < meta.relicChance;
      this.chests += 1;
      this.chestsByTier[p.chestTier] += 1;
      this.coins += rewardCoins;
      this.crystals += meta.crystals;
      if (gotRelic) this.relics += 1;
      this.score += 220 + meta.crystals * 80;
      this.chestToast = { tier: p.chestTier, coins: rewardCoins, crystals: meta.crystals, relic: gotRelic };
      this.chestToastTimer = 2.6;
      eggplantSound.playChest();
      this.spawnBurst(p.x, 0.85, 0.4, '#FEF08A', 24, 'spark');
      this.spawnBurst(p.x, 0.9, 0.4, '#FACC15', 8, 'coin');
    }
  }

  // ---------------------------------------------------------------------------
  // Pure 2D Vanishing-Point Perspective Projection
  // ---------------------------------------------------------------------------
  private project(wx: number, wy: number, wz: number, camX: number, camY: number) {
    const relZ = wz - CAM_Z;
    const scale = 7.4 / Math.max(1.2, relZ);
    const horizonY = this.height * 0.36 + (camY - 2.3) * 18;
    const roadHalfAtCam = this.width * 0.34;
    const sx = this.width / 2 + (wx - camX * 0.35) * roadHalfAtCam * scale * 0.95;
    const floorDrop = this.height * 0.54;
    const sy = horizonY + floorDrop * scale - wy * this.height * 0.22 * scale;
    return { sx, sy, scale, horizonY };
  }

  // ---------------------------------------------------------------------------
  // Full Painterly 2D Frame Renderer
  // ---------------------------------------------------------------------------
  private render(elapsed: number) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const zone = TEMPLE_ZONES[this.zoneIndex];

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 18;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 14;
    const camX = this.playerX * 0.14;
    const camY = 2.35 + this.playerY * 0.35;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Floor-Free Open-Air Temple Walls Backdrop (locked proportionally to the real floor cone on all landscape viewports)
    const bgImg = this.art.zoneBackdrops[zone.id];
    const horizonY = h * 0.36 + (camY - 2.3) * 18;
    const pxFar = -camX * (w * 0.015);
    if (isDrawableReady(bgImg)) {
      if (w / h >= 1.15) {
        const bleedX = w * 0.025;
        const bleedY = h * 0.025;
        const drawW = w + bleedX * 2;
        const drawH = h + bleedY * 2;
        const bx = -bleedX + pxFar;
        const jumpOffset = (horizonY - h * 0.36) * 0.85;
        const by = Math.min(0, Math.max(h - drawH, -bleedY + jumpOffset));
        ctx.drawImage(bgImg, bx, by, drawW, drawH);
      } else {
        const bgAsp = getDrawableAspect(bgImg, 16 / 9);
        const targetW = w + 48;
        const targetH = h + 27;
        let drawW = targetW;
        let drawH = targetW / bgAsp;
        if (drawH < targetH) {
          drawH = targetH;
          drawW = targetH * bgAsp;
        }
        const bx = (w - drawW) / 2 + pxFar;
        const desiredBy = horizonY - drawH * 0.36;
        const by = Math.min(0, Math.max(h - drawH, desiredBy));
        ctx.drawImage(bgImg, bx, by, drawW, drawH);
      }
    } else {
      ctx.fillStyle = '#1B082B';
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle zone atmosphere tint so all 5 zones feel distinct using real paintings
    if (zone.id === 'corridor') {
      ctx.fillStyle = 'rgba(107, 33, 168, 0.24)';
      ctx.fillRect(0, 0, w, h);
    } else if (zone.id === 'exit') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fillRect(0, 0, w, h);
    }

    // Soft pulsing vanishing-point temple glow & light shafts
    const vg = ctx.createRadialGradient(w / 2, horizonY, 12, w / 2, horizonY, w * 0.28);
    vg.addColorStop(0, zone.id === 'exit' ? 'rgba(254,249,195,0.58)' : `${zone.accent}3a`);
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h * 0.6);

    // (Clunky procedural flat top banners removed so the real painted vaulted temple ceiling shines cleanly!)

    // Drifting ambient dust motes / volcanic embers / crystal sparkles
    const moteCol =
      zone.id === 'lava' ? '#FDBA74' : zone.id === 'crystal' ? '#67E8F9' : '#FEF08A';
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const mx = ((i * 137.5 + elapsed * (zone.id === 'lava' ? 18 : 9) * (i % 2 === 0 ? 1 : -1)) % w + w) % w;
      const my = ((i * 89.3 - elapsed * (zone.id === 'lava' ? 32 : 10)) % h + h) % h;
      const mr = 1.4 + (i % 3) * 1.1;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(elapsed * 2.2 + i));
      ctx.fillStyle = moteCol;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.phase === 'showcase') {
      this.renderTrack(ctx, elapsed, camX * 0.2, 2.3, zone.id);
      this.renderShowcase(ctx, elapsed);
      ctx.restore();
      return;
    }

    if (this.phase === 'intro') {
      this.renderTrack(ctx, elapsed, 0, 2.3, zone.id);
      this.renderIntro(ctx, elapsed);
      ctx.restore();
      return;
    }

    // 3. 2D Perspective Illustrated Temple Corridor & Road
    this.renderTrack(ctx, elapsed, camX, camY, zone.id);

    // 4. Depth-Sorted 2D Entities (far → near for flawless occlusion!)
    type DrawItem = { z: number; draw: () => void };
    const queue: DrawItem[] = [];

    // Pit floor decals drawn early (right on road surface)
    for (const o of this.obstacles) {
      if (o.kind === 'pit' && o.z > -3 && o.z < Z_FAR) {
        queue.push({
          z: o.z + 20, // behind standing sprites at same z
          draw: () => this.drawPit(ctx, o, camX, camY),
        });
      }
    }

    // Standing Obstacles
    for (const o of this.obstacles) {
      if (o.kind !== 'pit' && o.z > -2.5 && o.z < Z_FAR) {
        queue.push({
          z: o.z,
          draw: () => this.drawObstacle(ctx, o, elapsed, camX, camY),
        });
      }
    }

    // Pickups & animated opening chests
    for (const p of this.pickups) {
      if (p.z > -2.5 && p.z < Z_FAR) {
        queue.push({
          z: p.z,
          draw: () => this.drawPickup(ctx, p, elapsed, camX, camY),
        });
      }
    }

    // Ofir (ALWAYS back to camera during run, at z = 0!)
    if (this.phase !== 'caught') {
      queue.push({
        z: 0,
        draw: () => this.drawOfirBack(ctx, elapsed, camX, camY),
      });

      // King Elad chasing looming behind Ofir (recedes behind camera bottom when gap is large)
      const eladZ = -1.35 - (this.chaseGap / 100) * 1.45;
      queue.push({
        z: eladZ,
        draw: () => this.drawEladChase(ctx, elapsed, camX, camY, eladZ),
      });
    }

    queue.sort((a, b) => b.z - a.z);
    for (const item of queue) item.draw();

    if (this.phase === 'caught') {
      this.renderCaughtTableau(ctx, elapsed, camX, camY);
    }

    // 5. Foreground 2D Particles & Speed Lines
    this.renderParticles(ctx, camX, camY);
    if (this.speed > 28 || this.wingsTime > 0) {
      this.renderSpeedLines(ctx, elapsed, this.wingsTime > 0 ? '#FEF08A' : 'rgba(255,255,255,0.45)');
    }

    ctx.restore();
  }

  private renderTrack(
    ctx: CanvasRenderingContext2D,
    _elapsed: number,
    camX: number,
    camY: number,
    zoneId: TempleZoneId,
  ) {
    const floorImg = this.art.zoneFloors[zoneId];
    const horizonY = this.height * 0.36 + (camY - 2.3) * 18;
    const floorDrop = this.height * 0.54;
    const yStart = Math.max(0, Math.floor(horizonY + 20));
    const yEnd = Math.ceil(this.height);
    const roadHalfW = 1.78;
    const zFarMist = 135;

    // 1. UNMODIFIED Central Illustrated Stone Floor (exact tiles, purple path, gold trim & perspective!)
    if (isDrawableReady(floorImg)) {
      const texW = floorImg.naturalWidth || 1024;
      const texH = floorImg.naturalHeight || 1024;
      const worldUnitsPerTile = 12.5;
      const step = 2;

      for (let sy = yStart; sy < yEnd; sy += step) {
        const scale = Math.max(0.03, (sy - horizonY) / floorDrop);
        const wz = CAM_Z + 7.4 / scale;
        const nextScale = Math.max(0.03, (sy + step - horizonY) / floorDrop);
        const wzNext = CAM_Z + 7.4 / nextScale;

        const L = this.project(-roadHalfW, 0, wz, camX, camY);
        const R = this.project(roadHalfW, 0, wz, camX, camY);
        const dw = R.sx - L.sx;
        if (dw < 4) continue;

        const texPerUnit = texH / worldUnitsPerTile;
        const rawY = (((wz + this.scrollDist) * texPerUnit) % texH + texH) % texH;
        const srcH = Math.max(1, Math.min(texH - rawY, Math.max(1, Math.abs(wz - wzNext) * texPerUnit)));

        ctx.drawImage(floorImg, 0, rawY, texW, srcH, L.sx, sy, dw, step + 1.0);
      }

      // 2. Soft Feathered Atmospheric Mist strictly over the far end of the floor path
      //    so the scrolling tiles melt seamlessly into the painted sanctuary archway!
      const mistH = Math.min(92, (yEnd - yStart) * 0.24);
      const scaleAtMistBot = Math.max(0.03, (yStart + mistH - horizonY) / floorDrop);
      const wzMistBot = CAM_Z + 7.4 / scaleAtMistBot;
      const fTopL = this.project(-roadHalfW, 0, zFarMist, camX, camY);
      const fTopR = this.project(roadHalfW, 0, zFarMist, camX, camY);
      const fBotL = this.project(-roadHalfW, 0, wzMistBot, camX, camY);
      const fBotR = this.project(roadHalfW, 0, wzMistBot, camX, camY);

      const mistRgb =
        zoneId === 'lava'
          ? '253,186,116'
          : zoneId === 'crystal'
            ? '207,250,254'
            : '255,243,205';

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fTopL.sx - 2, yStart - 1);
      ctx.lineTo(fTopR.sx + 2, yStart - 1);
      ctx.lineTo(fBotR.sx + 2, yStart + mistH);
      ctx.lineTo(fBotL.sx - 2, yStart + mistH);
      ctx.closePath();
      ctx.clip();
      const mg = ctx.createLinearGradient(0, yStart, 0, yStart + mistH);
      mg.addColorStop(0, `rgba(${mistRgb},0.85)`);
      mg.addColorStop(0.35, `rgba(${mistRgb},0.34)`);
      mg.addColorStop(1, `rgba(${mistRgb},0)`);
      ctx.fillStyle = mg;
      ctx.fillRect(0, yStart - 1, this.width, mistH + 2);
      ctx.restore();
    }

    // Soft biome tint strictly over floor surface
    if (zoneId === 'exit') {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.1)';
      ctx.fillRect(0, yStart, this.width, yEnd - yStart);
    }
  }

  private drawPit(ctx: CanvasRenderingContext2D, o: ActiveObstacle, camX: number, camY: number) {
    const pt = this.project(o.x, 0, o.z, camX, camY);
    const sc = pt.scale;
    const pitImg = this.art.pitHole;

    if (isDrawableReady(pitImg)) {
      const w = 285 * sc;
      // Flatten vertically to lie naturally on the perspective floor plane!
      const h = (w / getDrawableAspect(pitImg, 1.0)) * 0.62;
      ctx.save();
      // Subtle ambient scorched rim shadow blending the chasm directly into the stone tiles
      ctx.fillStyle = 'rgba(15, 6, 18, 0.42)';
      ctx.beginPath();
      ctx.ellipse(pt.sx, pt.sy, w * 0.52, h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(pitImg, pt.sx - w / 2, pt.sy - h * 0.54, w, h);
      ctx.restore();
    }
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    o: ActiveObstacle,
    elapsed: number,
    camX: number,
    camY: number,
  ) {
    let wx = o.x;
    if (o.kind === 'moving_block') wx = o.x + Math.sin(elapsed * 2.5 + o.phase) * 0.52;
    const p = this.project(wx, 0, o.z, camX, camY);
    const sc = p.scale;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, 115 * sc, 28 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    if (o.kind === 'boulder' && isDrawableReady(this.art.boulder)) {
      const s = 232 * sc;
      ctx.save();
      ctx.translate(p.sx, p.sy - s * 0.48);
      ctx.rotate((elapsed * 5.6 + o.phase) * (o.lane >= 0 ? 1 : -1));
      ctx.drawImage(this.art.boulder, -s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (o.kind === 'spikes' && isDrawableReady(this.art.spikes)) {
      const w = 265 * sc;
      const h = w / getDrawableAspect(this.art.spikes, 1.45);
      // Rhythmic rising & retracting metallic trap pop animation
      const pop = 0.72 + Math.max(0, Math.sin(elapsed * 4.5 + o.phase)) * 0.32;
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.scale(1, pop);
      ctx.drawImage(this.art.spikes, -w / 2, -h * 0.94, w, h);
      ctx.restore();
    } else if (o.kind === 'flame' && isDrawableReady(this.art.flame)) {
      const h = 278 * sc;
      const w = h * getDrawableAspect(this.art.flame, 0.74);
      const flick = 1 + Math.sin(elapsed * 18 + o.phase) * 0.08;
      const sway = Math.cos(elapsed * 13 + o.phase) * 0.05;
      // Warm roaring fire glow on stone floor
      const fg = ctx.createRadialGradient(p.sx, p.sy - h * 0.42, 8, p.sx, p.sy - h * 0.42, h * 0.8);
      fg.addColorStop(0, 'rgba(255,190,60,0.52)');
      fg.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(p.sx - h * 0.8, p.sy - h * 1.2, h * 1.6, h * 1.4);
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(sway);
      ctx.scale(1 / Math.sqrt(flick), flick);
      ctx.drawImage(this.art.flame, -w / 2, -h * 0.96, w, h);
      ctx.restore();
    } else if (o.kind === 'pendulum' && isDrawableReady(this.art.pendulumBlade)) {
      const piv = this.project(o.x, 3.45, o.z, camX, camY);
      const h = 395 * sc;
      const w = h * getDrawableAspect(this.art.pendulumBlade, 0.42);
      ctx.save();
      ctx.translate(piv.sx, piv.sy);
      ctx.rotate(Math.sin(elapsed * 2.9 + o.phase) * 0.58);
      ctx.drawImage(this.art.pendulumBlade, -w / 2, 0, w, h);
      ctx.restore();
    } else if (o.kind === 'pillar' && isDrawableReady(this.art.pillar)) {
      const h = 365 * sc;
      const w = h * getDrawableAspect(this.art.pillar, 0.4);
      const tilt = o.z < 26 ? Math.min(0.42, (26 - o.z) * 0.025) : 0;
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.rotate(tilt);
      ctx.drawImage(this.art.pillar, -w / 2, -h, w, h);
      ctx.restore();
    } else if (o.kind === 'low_gate' && isDrawableReady(this.art.lowGate)) {
      const h = 315 * sc;
      const w = h * getDrawableAspect(this.art.lowGate, 0.95);
      ctx.drawImage(this.art.lowGate, p.sx - w / 2, p.sy - h * 0.98, w, h);
    } else if (o.kind === 'moving_block' && isDrawableReady(this.art.movingBlock)) {
      const w = 228 * sc;
      const h = w / getDrawableAspect(this.art.movingBlock, 0.95);
      const pulse = 1 + Math.sin(elapsed * 7 + o.phase) * 0.03;
      ctx.save();
      ctx.translate(p.sx, p.sy);
      ctx.scale(pulse, pulse);
      ctx.drawImage(this.art.movingBlock, -w / 2, -h * 0.96, w, h);
      ctx.restore();
    }
  }

  private drawPickup(
    ctx: CanvasRenderingContext2D,
    p: ActivePickup,
    elapsed: number,
    camX: number,
    camY: number,
  ) {
    const bob = p.kind === 'chest' ? 0 : Math.sin(elapsed * 4.5 + p.phase) * 0.14;
    const gPt = this.project(p.x, 0, p.z, camX, camY);
    const pt = this.project(p.x, p.y + bob, p.z, camX, camY);
    const sc = pt.scale;

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(gPt.sx, gPt.sy, (p.kind === 'chest' ? 98 : 44) * sc, (p.kind === 'chest' ? 24 : 12) * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.kind === 'coin') {
      const idx = Math.floor(elapsed * 11 + p.phase) % this.art.coinFrames.length;
      const s = 96 * sc;
      ctx.drawImage(this.art.coinFrames[idx], pt.sx - s / 2, pt.sy - s / 2, s, s);
    } else if (p.kind === 'crystal' && isDrawableReady(this.art.crystal)) {
      const h = 152 * sc;
      const w = h * getDrawableAspect(this.art.crystal, 0.78);
      // Pulsing magical amethyst-cyan halo
      const pulse = 1 + Math.sin(elapsed * 5 + p.phase) * 0.12;
      const cg = ctx.createRadialGradient(pt.sx, pt.sy, 4, pt.sx, pt.sy, h * 0.72 * pulse);
      cg.addColorStop(0, 'rgba(103,232,249,0.72)');
      cg.addColorStop(0.55, 'rgba(192,132,252,0.34)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(pt.sx - h, pt.sy - h, h * 2, h * 2);
      ctx.drawImage(this.art.crystal, pt.sx - w / 2, pt.sy - h / 2, w, h);
    } else if (p.kind === 'relic' && isDrawableReady(this.art.relic)) {
      const h = 156 * sc;
      const w = h * getDrawableAspect(this.art.relic, 0.65);
      const rg = ctx.createRadialGradient(pt.sx, pt.sy, 6, pt.sx, pt.sy, h * 0.78);
      rg.addColorStop(0, 'rgba(254,240,138,0.85)');
      rg.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(pt.sx - h, pt.sy - h, h * 2, h * 2);
      ctx.drawImage(this.art.relic, pt.sx - w / 2, pt.sy - h / 2, w, h);
    } else if (p.kind === 'powerup' && p.powerType) {
      const s = 136 * sc;
      ctx.drawImage(this.art.powerUps[p.powerType], pt.sx - s / 2, pt.sy - s / 2, s, s);
    } else if (p.kind === 'chest' && p.chestTier) {
      const isOpen = p.openTimer > 0;
      const img = isOpen ? this.art.chestOpen : this.art.chestClosed;
      if (isDrawableReady(img)) {
        const h = (isOpen ? 205 : 176) * sc;
        const w = h * getDrawableAspect(img, 1.02);
        // Radiant tier-colored chest aura
        const tg = ctx.createRadialGradient(pt.sx, pt.sy - h * 0.5, 8, pt.sx, pt.sy - h * 0.5, h * (isOpen ? 1.05 : 0.76));
        tg.addColorStop(0, isOpen ? 'rgba(254,249,195,0.92)' : CHEST_TIER_GLOW[p.chestTier]);
        tg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = tg;
        ctx.fillRect(pt.sx - h * 1.1, pt.sy - h * 1.6, h * 2.2, h * 2.2);
        ctx.drawImage(img, pt.sx - w / 2, pt.sy - h * 0.94, w, h);
        // Animated rising golden light beams when chest bursts open!
        if (isOpen) {
          ctx.save();
          ctx.fillStyle = 'rgba(254,240,138,0.45)';
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(pt.sx, pt.sy - h * 0.55);
            ctx.lineTo(pt.sx + (i * 42 - 14) * sc, pt.sy - h * 1.85);
            ctx.lineTo(pt.sx + (i * 42 + 14) * sc, pt.sy - h * 1.85);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }
  }

  // Exact back-view Ofir (image_53b64b24.png) with swinging Golden Eggplant Statue on his back!
  private drawOfirBack(ctx: CanvasRenderingContext2D, elapsed: number, camX: number, camY: number) {
    const gPt = this.project(this.playerX, 0, 0, camX, camY);
    const pt = this.project(this.playerX, this.playerY, 0, camX, camY);
    const sc = pt.scale;

    // Ground shadow shrinks as Ofir jumps higher!
    const shScale = Math.max(0.38, 1 - this.playerY * 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(gPt.sx, gPt.sy, 86 * sc * shScale, 22 * sc * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animation state transforms (run, jump, slide, stumble!)
    const hop = this.isGrounded && this.slideTimer <= 0 ? Math.abs(Math.sin(this.runAnimPhase)) * 18 * sc : 0;
    const tilt =
      this.stumbleTimer > 0
        ? Math.sin(elapsed * 30) * 0.22
        : this.slideTimer > 0
          ? 0.22
          : (this.lane - this.playerX) * -0.16 + (this.isGrounded ? Math.sin(this.runAnimPhase) * 0.06 : 0);
    const scaleX = this.slideTimer > 0 ? 1.24 : this.isGrounded ? 1 + Math.sin(this.runAnimPhase * 2) * 0.035 : 0.94;
    const scaleY = this.slideTimer > 0 ? 0.56 : this.isGrounded ? 1 - Math.sin(this.runAnimPhase * 2) * 0.035 : 1.1;

    const img = this.art.ofirBack;
    const aspect = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 0.85;
    const drawH = 228 * sc;
    const drawW = drawH * aspect;

    ctx.save();
    ctx.translate(pt.sx, pt.sy - hop);
    ctx.rotate(tilt);
    ctx.scale(scaleX, scaleY);

    // Optional golden speed wings behind jacket
    if (this.wingsTime > 0) {
      const flap = Math.sin(elapsed * 22) * 0.25;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(s * drawW * 0.36, -drawH * 0.56);
        ctx.rotate(s * (-0.35 + flap));
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * 68 * sc, -48 * sc, s * 105 * sc, -14 * sc);
        ctx.quadraticCurveTo(s * 76 * sc, 24 * sc, 0, 26 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Blink alpha briefly during post-hit invulnerability
    if (this.invulnTimer > 0 && Math.floor(elapsed * 18) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }

    // EXACT unmodified back-view Ofir artwork!
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    }

    // Red flash tint when losing a life
    if (this.hitFlash > 0.1) {
      ctx.save();
      ctx.globalAlpha = this.hitFlash * 0.45;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(0, -drawH * 0.5, drawW * 0.42, drawH * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Leather harness straps & ornate 2D Golden Eggplant Statue strapped to Ofir's back!
    const stLvl = Math.max(1, Math.min(5, this.progress.statueLevel));
    const stImg = this.art.statues[stLvl] || this.art.statues[1];
    const stSway = Math.sin(this.runAnimPhase * 1.3) * 0.08 + (this.stumbleTimer > 0 ? Math.sin(elapsed * 26) * 0.2 : 0);
    const stH = drawH * 0.56;
    const stW = stH * getDrawableAspect(stImg, 0.72);
    ctx.save();
    // Cross-back leather straps anchoring the statue to Ofir's jacket
    ctx.strokeStyle = '#3B1F11';
    ctx.lineWidth = Math.max(2, 6 * sc);
    ctx.beginPath();
    ctx.moveTo(-drawW * 0.22, -drawH * 0.62);
    ctx.lineTo(-drawW * 0.14, -drawH * 0.28);
    ctx.moveTo(drawW * 0.22, -drawH * 0.62);
    ctx.lineTo(drawW * 0.14, -drawH * 0.28);
    ctx.stroke();
    ctx.translate(0, -drawH * 0.42);
    ctx.rotate(stSway);
    // Warm golden radiance behind upgraded statues (Lv 2+)
    if (stLvl >= 2) {
      const auraR = stH * (stLvl >= 5 ? 0.92 : 0.7);
      const ag = ctx.createRadialGradient(0, -stH * 0.08, 6, 0, -stH * 0.08, auraR);
      ag.addColorStop(0, stLvl >= 5 ? 'rgba(254,240,138,0.68)' : 'rgba(250,204,21,0.42)');
      ag.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(-auraR, -stH * 0.08 - auraR, auraR * 2, auraR * 2);
    }
    if (isDrawableReady(stImg)) {
      ctx.drawImage(stImg, -stW / 2, -stH * 0.55, stW, stH);
    }
    // Spinning sparkle glints on the statue
    const glintA = elapsed * 3.2;
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(Math.cos(glintA) * stW * 0.34, Math.sin(glintA) * stH * 0.24 - stH * 0.12, 4.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Royal Shield Energy Dome
    if (this.shieldActive) {
      ctx.save();
      const sg = ctx.createRadialGradient(0, -drawH * 0.5, drawH * 0.25, 0, -drawH * 0.5, drawH * 0.68);
      sg.addColorStop(0, 'rgba(168,85,247,0.06)');
      sg.addColorStop(0.78, 'rgba(192,132,252,0.38)');
      sg.addColorStop(1, 'rgba(245,208,254,0.85)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, -drawH * 0.5, drawH * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // Exact GAMEZONE King Elad artwork (image_c5c93de0.png) looming in pursuit!
  private drawEladChase(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    camX: number,
    camY: number,
    eladZ: number,
  ) {
    const urgency = Math.max(0, 1 - this.chaseGap / 80);
    const sideShift = this.playerX > 0.25 ? -0.92 : 0.92;
    const ex = this.playerX * 0.48 + sideShift * (0.48 + (1 - urgency) * 0.34);
    const pt = this.project(ex, 0, eladZ, camX, camY);
    const sc = pt.scale;
    // Sink Elad gently toward the bottom edge when far behind so he never blocks Ofir's center lane
    const farDrop = (1 - urgency) * this.height * 0.16;

    const img = this.art.elad;
    const aspect = img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 0.85;
    const drawH = (128 + urgency * 82) * sc;
    const drawW = drawH * aspect;
    const hop = Math.abs(Math.sin(this.runAnimPhase * 0.85)) * (14 + urgency * 10) * sc;

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.58 + urgency * 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(pt.sx, pt.sy + farDrop, 68 * sc * (0.75 + urgency * 0.25), 18 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(pt.sx, pt.sy + farDrop - hop);
    ctx.rotate(Math.sin(this.runAnimPhase * 0.85) * (0.06 + urgency * 0.06));
    if (urgency > 0.55) {
      // Menacing angry comic aura behind King Elad when close!
      const ag = ctx.createRadialGradient(0, -drawH * 0.52, 12, 0, -drawH * 0.52, drawH * 0.72);
      ag.addColorStop(0, 'rgba(168,85,247,0.45)');
      ag.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(-drawH, -drawH * 1.3, drawH * 2, drawH * 1.5);
    }
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    }
    ctx.restore();
  }

  private renderShowcase(ctx: CanvasRenderingContext2D, elapsed: number) {
    const pedPt = this.project(0, 0, 14, 0, 2.3);
    const stImg = this.art.statues[this.progress.statueLevel] || this.art.statues[1];

    // Radiant spotlight behind the royal Golden Eggplant Statue altar
    const spot = ctx.createRadialGradient(pedPt.sx, pedPt.sy - 260 * pedPt.scale, 18, pedPt.sx, pedPt.sy - 240 * pedPt.scale, 360 * pedPt.scale);
    spot.addColorStop(0, 'rgba(254,240,138,0.56)');
    spot.addColorStop(0.5, 'rgba(168,85,247,0.22)');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, this.width, this.height);

    // Carved ancient stone altar pedestal
    if (isDrawableReady(this.art.pedestal)) {
      const ph = 205 * pedPt.scale;
      const pw = ph * getDrawableAspect(this.art.pedestal, 1.02);
      ctx.drawImage(this.art.pedestal, pedPt.sx - pw / 2, pedPt.sy - ph, pw, ph);

      // Orbiting glittering gold coins around the floating statue!
      const bob = Math.sin(elapsed * 2.6) * 14 * pedPt.scale;
      const sh = 205 * pedPt.scale;
      const sw = sh * getDrawableAspect(stImg, 0.72);
      const stCenterY = pedPt.sy - ph - sh * 0.4 + bob;
      for (let i = 0; i < 6; i++) {
        const a = elapsed * 1.4 + (i * Math.PI * 2) / 6;
        if (Math.sin(a) < 0) {
          const cx = pedPt.sx + Math.cos(a) * 135 * pedPt.scale;
          const cy = stCenterY + Math.sin(a) * 32 * pedPt.scale;
          const cs = 52 * pedPt.scale;
          ctx.drawImage(this.art.coinFrames[Math.floor(elapsed * 10 + i) % 8], cx - cs / 2, cy - cs / 2, cs, cs);
        }
      }
      if (isDrawableReady(stImg)) {
        ctx.drawImage(stImg, pedPt.sx - sw / 2, pedPt.sy - ph - sh * 0.88 + bob, sw, sh);
      }
      for (let i = 0; i < 6; i++) {
        const a = elapsed * 1.4 + (i * Math.PI * 2) / 6;
        if (Math.sin(a) >= 0) {
          const cx = pedPt.sx + Math.cos(a) * 135 * pedPt.scale;
          const cy = stCenterY + Math.sin(a) * 32 * pedPt.scale;
          const cs = 52 * pedPt.scale;
          ctx.drawImage(this.art.coinFrames[Math.floor(elapsed * 10 + i) % 8], cx - cs / 2, cy - cs / 2, cs, cs);
        }
      }
    }

    // Treasure chest gleam on far right edge of temple hall
    if (isDrawableReady(this.art.chestOpen)) {
      const chPt = this.project(1.42, 0, 11.5, 0, 2.3);
      const chH = 148 * chPt.scale;
      const chW = chH * getDrawableAspect(this.art.chestOpen, 1.0);
      ctx.drawImage(this.art.chestOpen, chPt.sx - chW / 2, chPt.sy - chH, chW, chH);
    }

    // Ofir (EXACT UNMODIFIED back view on left!)
    const oPt = this.project(-0.92, 0, 4.5, 0, 2.3);
    const oImg = this.art.ofirBack;
    const oH = 215 * oPt.scale;
    const oW = oH * (oImg.naturalWidth > 0 ? oImg.naturalWidth / oImg.naturalHeight : 0.85);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(oPt.sx, oPt.sy, oW * 0.42, 18 * oPt.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (oImg.complete && oImg.naturalWidth > 0) {
      ctx.drawImage(oImg, oPt.sx - oW / 2, oPt.sy - oH + Math.sin(elapsed * 2.4) * 5, oW, oH);
    }

    // King Elad (right side)
    const ePt = this.project(0.95, 0, 5.2, 0, 2.3);
    const eImg = this.art.elad;
    const eH = 235 * ePt.scale;
    const eW = eH * (eImg.naturalWidth > 0 ? eImg.naturalWidth / eImg.naturalHeight : 0.85);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(ePt.sx, ePt.sy, eW * 0.42, 18 * ePt.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (eImg.complete && eImg.naturalWidth > 0) {
      ctx.drawImage(eImg, ePt.sx - eW / 2, ePt.sy - eH + Math.sin(elapsed * 2.0 + 1) * 6, eW, eH);
    }
  }

  private renderIntro(ctx: CanvasRenderingContext2D, elapsed: number) {
    const t = this.introTime;
    const pedPt = this.project(0, 0, 12, 0, 2.3);
    const ph = 200 * pedPt.scale;
    const pw = ph * getDrawableAspect(this.art.pedestal, 1.02);
    if (isDrawableReady(this.art.pedestal)) {
      ctx.drawImage(this.art.pedestal, pedPt.sx - pw / 2, pedPt.sy - ph, pw, ph);
    }

    const stImg = this.art.statues[this.progress.statueLevel] || this.art.statues[1];
    if (t < 2.4 && isDrawableReady(stImg)) {
      const sh = 195 * pedPt.scale;
      const sw = sh * getDrawableAspect(stImg, 0.72);
      ctx.drawImage(stImg, pedPt.sx - sw / 2, pedPt.sy - ph - sh * 0.86, sw, sh);
    }

    const oz = t < 2.4 ? 2 + t * 3.2 : t < 4.4 ? 9.5 : Math.max(0, 9.5 - (t - 4.4) * 4.5);
    const oPt = this.project(0, 0, oz, 0, 2.3);
    const oImg = this.art.ofirBack;
    const oH = 225 * oPt.scale;
    const oW = oH * (oImg.naturalWidth > 0 ? oImg.naturalWidth / oImg.naturalHeight : 0.85);
    const hop = Math.abs(Math.sin(elapsed * 9)) * 14 * oPt.scale;
    if (oImg.complete && oImg.naturalWidth > 0) {
      ctx.drawImage(oImg, oPt.sx - oW / 2, oPt.sy - oH - hop, oW, oH);
    }
    if (t >= 2.4 && isDrawableReady(stImg)) {
      const sh = oH * 0.56;
      const sw = sh * getDrawableAspect(stImg, 0.72);
      ctx.drawImage(stImg, oPt.sx - sw / 2, oPt.sy - oH * (t < 3.6 ? 1.35 : 0.72) - hop, sw, sh);
    }

    if (t >= 3.2) {
      // Flashing ancient temple alarm glow!
      ctx.fillStyle = `rgba(239,68,68,${0.14 + Math.sin(elapsed * 18) * 0.1})`;
      ctx.fillRect(0, 0, this.width, this.height);
      const ePt = this.project(0.85, 0, -2.5, 0, 2.3);
      const eImg = this.art.elad;
      const eH = 230 * ePt.scale;
      const eW = eH * (eImg.naturalWidth > 0 ? eImg.naturalWidth / eImg.naturalHeight : 0.85);
      if (eImg.complete && eImg.naturalWidth > 0) {
        ctx.drawImage(eImg, ePt.sx - eW / 2, ePt.sy - eH - Math.abs(Math.sin(elapsed * 11)) * 16, eW, eH);
      }
    }
  }

  private renderCaughtTableau(ctx: CanvasRenderingContext2D, elapsed: number, camX: number, camY: number) {
    const t = this.caughtTime;
    const oPt = this.project(-0.45, 0, 1.5, camX * 0.2, camY);
    const ePt = this.project(0.45, 0, 0.5, camX * 0.2, camY);

    // Funny dizzy Ofir (front portrait wobbling with orbiting stars!)
    const oImg = this.art.ofirFront;
    const oH = 225 * oPt.scale;
    const oW = oH * (oImg.naturalWidth > 0 ? oImg.naturalWidth / oImg.naturalHeight : 0.85);
    ctx.save();
    ctx.translate(oPt.sx, oPt.sy);
    ctx.rotate(Math.sin(t * 14) * 0.16);
    ctx.scale(1.06, 0.9);
    if (oImg.complete && oImg.naturalWidth > 0) {
      ctx.drawImage(oImg, -oW / 2, -oH, oW, oH);
    }
    ctx.restore();
    // Orbiting dizzy stars
    for (let i = 0; i < 3; i++) {
      const a = elapsed * 6 + (i * Math.PI * 2) / 3;
      const sx = oPt.sx + Math.cos(a) * 58 * oPt.scale;
      const sy = oPt.sy - oH - 12 + Math.sin(a) * 16 * oPt.scale;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(sx, sy, 8 * oPt.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Triumphant King Elad bouncing and hoisting the stolen Golden Eggplant Statue!
    const eImg = this.art.elad;
    const eH = 260 * ePt.scale;
    const eW = eH * (eImg.naturalWidth > 0 ? eImg.naturalWidth / eImg.naturalHeight : 0.85);
    const hop = Math.abs(Math.sin(t * 7)) * 32 * ePt.scale;
    if (eImg.complete && eImg.naturalWidth > 0) {
      ctx.drawImage(eImg, ePt.sx - eW / 2, ePt.sy - eH - hop, eW, eH);
    }
    const stImg = this.art.statues[this.progress.statueLevel] || this.art.statues[1];
    if (isDrawableReady(stImg)) {
      const sh = 158 * ePt.scale;
      const sw = sh * getDrawableAspect(stImg, 0.72);
      ctx.drawImage(stImg, ePt.sx - sw / 2, ePt.sy - eH - sh * 0.92 - hop, sw, sh);
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D, camX: number, camY: number) {
    for (const p of this.particles) {
      const pt = this.project(p.x, p.y, Math.max(-2, p.z), camX, camY);
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'heart') {
        const s = p.size * pt.scale * (0.9 + (1 - alpha) * 0.4);
        ctx.drawImage(this.art.brokenHeart, pt.sx - s / 2, pt.sy - s / 2, s, s);
      } else if (p.kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, p.size * pt.scale * (0.8 + (1 - alpha) * 0.9), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'coin') {
        const s = 34 * pt.scale;
        ctx.drawImage(this.art.coinFrames[Math.floor(p.life * 16) % 8], pt.sx - s / 2, pt.sy - s / 2, s, s);
      } else {
        ctx.fillStyle = p.color;
        const s = p.size * pt.scale;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, s * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderSpeedLines(ctx: CanvasRenderingContext2D, elapsed: number, color: string) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.sin(elapsed * 4 + i) * 0.08;
      const r0 = Math.min(this.width, this.height) * 0.34;
      const r1 = Math.max(this.width, this.height) * 0.72;
      ctx.beginPath();
      ctx.moveTo(this.width / 2 + Math.cos(a) * r0, this.height * 0.4 + Math.sin(a) * r0);
      ctx.lineTo(this.width / 2 + Math.cos(a) * r1, this.height * 0.4 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private buildRunStats(endReason: 'caught' | 'quit'): EggplantRunStats {
    return {
      distance: Math.round(this.distance),
      score: Math.round(this.score),
      coins: Math.round(this.coins),
      crystals: this.crystals,
      relics: this.relics,
      chests: this.chests,
      powerUps: this.powerUpsUsed,
      maxCombo: this.maxCombo,
      elapsedSec: Math.max(1, Math.round(this.elapsedSec)),
      zoneReached: TEMPLE_ZONES[this.zoneIndex].id as TempleZoneId,
      chestsByTier: { ...this.chestsByTier },
      endReason,
      livesLost: this.livesLost,
      maxLives: MAX_LIVES,
    };
  }

  private emitHud() {
    let introStep = 0;
    let introCaption: string | null = null;
    if (this.phase === 'intro') {
      if (this.introTime < 2.4) {
        introStep = 1;
        introCaption = 'אופיר חודר למקדש החצילים העתיק...';
      } else if (this.introTime < 3.6) {
        introStep = 2;
        introCaption = 'פסל החציל המוזהב נגנב! האזעקה הופעלה!';
      } else if (this.introTime < 5.2) {
        introStep = 3;
        introCaption = 'מלך החצילים אלעד מגלה את הגניבה!';
      } else {
        introStep = 4;
        introCaption = 'רוץ אופיר, רוץ!';
      }
    }

    this.callbacks.onHudUpdate({
      distance: Math.round(this.distance),
      score: Math.round(this.score),
      coins: Math.round(this.coins),
      crystals: this.crystals,
      relics: this.relics,
      chests: this.chests,
      combo: this.combo,
      coinCombo: this.coinCombo,
      coinComboTimeLeft: Number(Math.max(0, this.coinComboTimer).toFixed(2)),
      coinComboExiting: this.coinComboExitTimer > 0 && this.coinComboExitValue >= COIN_COMBO_DISPLAY_THRESHOLD,
      coinComboExitValue: this.coinComboExitValue,
      speed: Math.round(this.speed),
      zone: TEMPLE_ZONES[this.zoneIndex].id,
      zoneName: TEMPLE_ZONES[this.zoneIndex].name,
      chaseGap: Math.round(this.chaseGap),
      shieldActive: this.shieldActive,
      magnetTime: Number(this.magnetTime.toFixed(1)),
      wingsTime: Number(this.wingsTime.toFixed(1)),
      doubleTime: Number(this.doubleTime.toFixed(1)),
      eladShout: this.eladShout,
      chestToast: this.chestToast,
      zoneToast: this.zoneToast,
      forkWarning: this.forkWarning,
      muted: eggplantSound.isMuted(),
      introStep,
      introCaption,
      lives: this.lives,
      maxLives: MAX_LIVES,
      livesLost: this.livesLost,
      hitFlash: Number(this.hitFlash.toFixed(2)),
    });
  }

  public dispose() {
    this.disposed = true;
    this.stopLoop();
    eggplantSound.stopMusic();
    this.resizeObserver?.disconnect();
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
