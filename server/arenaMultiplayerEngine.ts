import crypto from 'node:crypto';
import { db, withTransaction } from './db';
import { makeId } from './security';
import { ARENA_FIGHTER_MAP, ARENA_FIGHTERS, getFighterById } from '../src/game/arena/fighters';
import { ARENA_STAGE_MAP, ARENA_STAGES, getStageById } from '../src/game/arena/stages';
import {
  ARENA_ROUND_SECONDS,
  ARENA_TOTAL_STOCKS,
  type ArenaFighterDef,
  type ArenaStageDef,
  type AttackDirection,
  type FighterAnimState,
  type WeaponAttackSpec,
  type WeaponId,
} from '../src/game/arena/types';
import { COLLECTIBLE_WEAPON_IDS, getWeaponDef } from '../src/game/arena/weapons';
import type {
  ArenaMpControlInput,
  ArenaMpEvent,
  ArenaMpFighterSnapshot,
  ArenaMpInvitePayload,
  ArenaMpOnlineUser,
  ArenaMpPlayerMeta,
  ArenaMpPlayerStats,
  ArenaMpRoomMode,
  ArenaMpRoomSnapshot,
  ArenaMpRoomStatus,
  ArenaMpSide,
  ArenaMpWeaponDropSnapshot,
} from '../src/game/arena/mpTypes';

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
const FIGHTER_HALF_W = 28;
const FIGHTER_HEIGHT_BOX = 98;
const WEAPON_SPAWN_INTERVAL = 8.5;
const MAX_WEAPON_DROPS = 2;

const SIM_HZ = 60;
const SIM_DT = 1 / SIM_HZ;
const BROADCAST_EVERY_TICKS = 3; // 20 Hz continuous snapshots + immediate pushes on events
const COUNTDOWN_DURATION_SEC = 3;
const DISCONNECT_GRACE_MS = 12_000;
const INVITE_TTL_MS = 60_000;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function generateRoomCode(): string {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

interface ServerInputState {
  moveLeft: boolean;
  moveRight: boolean;
  up: boolean;
  crouch: boolean;
  jump: boolean;
  attack: boolean;
  dodge: boolean;
  special: boolean;
  pickup: boolean;
  jumpSeq: number;
  attackSeq: number;
  dodgeSeq: number;
  specialSeq: number;
  pickupSeq: number;
}

function emptyInput(): ServerInputState {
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
    jumpSeq: 0,
    attackSeq: 0,
    dodgeSeq: 0,
    specialSeq: 0,
    pickupSeq: 0,
  };
}

interface InputBuffer {
  attack: number;
  jump: number;
  dodge: number;
  special: number;
  pickup: number;
}

function emptyBuffer(): InputBuffer {
  return { attack: 0, jump: 0, dodge: 0, special: 0, pickup: 0 };
}

interface ActiveAttackMeta {
  spec: WeaponAttackSpec;
  direction: AttackDirection;
  weaponId: WeaponId;
  isSpecial: boolean;
  specialKind?: 'slash_dash' | 'meteor_slam' | 'pierce_lunge' | 'uppercut_flurry' | 'hero_sig';
  hitApplied: boolean;
}

interface ServerWeaponDrop {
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

interface ServerFighter {
  side: ArenaMpSide;
  uid: string;
  username: string;
  def: ArenaFighterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  damagePercent: number;
  stocks: number;
  kos: number;
  special: number;
  weaponId: WeaponId;
  state: FighterAnimState;
  stateTime: number;
  stateDuration: number;
  onGround: boolean;
  groundPlatformId: string | null;
  dropThroughTimer: number;
  wallSlideDir: -1 | 0 | 1;
  wallJumpLockTimer: number;
  coyoteTimer: number;
  flipAngle: number;
  spinSpeed: number;
  activeAttack: ActiveAttackMeta | null;
  invulnTimer: number;
  respawnTimer: number;
  hitFlashTimer: number;
  pickupPopTimer: number;
  dodgeCooldown: number;
  dodgeDirX: number;
  dodgeDirY: number;
  comboCount: number;
  comboResetTimer: number;
  lastHitBy: ArenaMpSide | null;
  lastHitTimer: number;
  animPhase: number;
  input: ServerInputState;
  buffer: InputBuffer;
  stats: ArenaMpPlayerStats;
}

function emptyStats(): ArenaMpPlayerStats {
  return {
    hitsLanded: 0,
    dodgesSuccess: 0,
    specialsUsed: 0,
    weaponsPicked: 0,
    damageDealt: 0,
    maxCombo: 0,
    kos: 0,
    stocksLeft: ARENA_TOTAL_STOCKS,
    score: 0,
    coinsAwarded: 0,
  };
}

function createServerFighter(
  side: ArenaMpSide,
  meta: ArenaMpPlayerMeta,
  spawnX: number,
  spawnY: number,
  facing: 1 | -1,
): ServerFighter {
  return {
    side,
    uid: meta.uid,
    username: meta.username,
    def: getFighterById(meta.heroId),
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
    wallSlideDir: 0,
    wallJumpLockTimer: 0,
    coyoteTimer: 0,
    flipAngle: 0,
    spinSpeed: 0,
    activeAttack: null,
    invulnTimer: 0,
    respawnTimer: 0,
    hitFlashTimer: 0,
    pickupPopTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,
    comboCount: 0,
    comboResetTimer: 0,
    lastHitBy: null,
    lastHitTimer: 0,
    animPhase: side === 'a' ? 0 : Math.PI * 0.6,
    input: emptyInput(),
    buffer: emptyBuffer(),
    stats: emptyStats(),
  };
}

interface PendingInvite {
  inviteId: string;
  roomId: string;
  code: string;
  fromUid: string;
  fromUsername: string;
  targetUid: string;
  stageId: string;
  heroId: string;
  expiresAt: number;
}

interface ArenaRoom {
  roomId: string;
  code: string;
  mode: ArenaMpRoomMode;
  status: ArenaMpRoomStatus;
  stage: ArenaStageDef;
  hostUid: string;
  playerA: ArenaMpPlayerMeta;
  playerB: ArenaMpPlayerMeta | null;
  fighterA: ServerFighter | null;
  fighterB: ServerFighter | null;
  weaponDrops: ServerWeaponDrop[];
  nextDropId: number;
  weaponSpawnTimer: number;
  initialWeaponsSpawned: boolean;
  countdownRemaining: number;
  lastBroadcastCountdown: number;
  roundTimeRemaining: number;
  elapsedSec: number;
  hitstopTimer: number;
  specialFlashTimer: number;
  bannerText: string | null;
  bannerTone: 'gold' | 'red' | 'cyan' | null;
  bannerTimer: number;
  winnerSide: ArenaMpSide | 'draw' | null;
  winReason: 'ko' | 'timeout' | 'forfeit' | 'disconnect' | null;
  disconnectedUid: string | null;
  disconnectDeadlineMs: number;
  disconnectTimer: NodeJS.Timeout | null;
  pendingEvents: ArenaMpEvent[];
  tick: number;
  createdAt: number;
  settled: boolean;
  cleanupTimer: NodeJS.Timeout | null;
}

type SendToUserFn = (uid: string, event: string, payload: unknown) => void;
type IsOnlineFn = (uid: string) => boolean;
type GetOnlineUsersFn = () => Array<{ uid: string; username: string }>;

function isBlockedEitherWay(uidA: string, uidB: string): boolean {
  try {
    const row = db
      .prepare('SELECT 1 FROM blocks WHERE (blocker_uid = ? AND blocked_uid = ?) OR (blocker_uid = ? AND blocked_uid = ?) LIMIT 1')
      .get(uidA, uidB, uidB, uidA);
    return Boolean(row);
  } catch {
    return false;
  }
}

export class ArenaMultiplayerHub {
  private rooms = new Map<string, ArenaRoom>();
  private codeToRoomId = new Map<string, string>();
  private userToRoomId = new Map<string, string>();
  private queue: Array<{ uid: string; username: string; heroId: string; joinedAt: number }> = [];
  private invites = new Map<string, PendingInvite>();
  private simTimer: NodeJS.Timeout | null = null;
  private rateLimits = new Map<string, number[]>();

  private sendToUser: SendToUserFn = () => {};
  private isOnline: IsOnlineFn = () => false;
  private getOnlineUsers: GetOnlineUsersFn = () => [];

  public bindTransport(
    sendToUser: SendToUserFn,
    isOnline: IsOnlineFn,
    getOnlineUsers: GetOnlineUsersFn,
  ): void {
    this.sendToUser = sendToUser;
    this.isOnline = isOnline;
    this.getOnlineUsers = getOnlineUsers;
  }

  private checkRate(key: string, maxCount: number, windowMs: number): boolean {
    const now = Date.now();
    const list = (this.rateLimits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxCount) {
      this.rateLimits.set(key, list);
      return false;
    }
    list.push(now);
    this.rateLimits.set(key, list);
    return true;
  }

  private validHeroId(raw: unknown): string {
    if (typeof raw === 'string' && ARENA_FIGHTER_MAP[raw]) return raw;
    return ARENA_FIGHTERS[0].id;
  }

  private validStageId(raw: unknown): string {
    if (typeof raw === 'string' && ARENA_STAGE_MAP[raw]) return raw;
    return ARENA_STAGES[0].id;
  }

  private ensureSimLoop(): void {
    if (this.simTimer) return;
    this.simTimer = setInterval(() => {
      this.tickAllRooms();
    }, 1000 / SIM_HZ);
  }

  private maybeStopSimLoop(): void {
    if (!this.simTimer) return;
    let hasActive = false;
    for (const room of this.rooms.values()) {
      if (room.status === 'countdown' || room.status === 'fighting') {
        hasActive = true;
        break;
      }
    }
    if (!hasActive) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
  }

  public isUserInRoom(uid: string): boolean {
    return this.userToRoomId.has(uid);
  }

  public getOnlinePlayersList(excludeUid: string): ArenaMpOnlineUser[] {
    const users = this.getOnlineUsers();
    const out: ArenaMpOnlineUser[] = [];
    for (const u of users) {
      if (u.uid === excludeUid) continue;
      if (isBlockedEitherWay(excludeUid, u.uid)) continue;
      out.push({
        uid: u.uid,
        username: u.username,
        inMatch: this.userToRoomId.has(u.uid),
      });
    }
    return out.slice(0, 40);
  }

  public broadcastQueueCounts(): void {
    const count = this.queue.length;
    for (const entry of this.queue) {
      this.sendToUser(entry.uid, 'arena:queue_status', { inQueue: true, queueCount: count });
    }
  }

  public leaveQueue(uid: string, notify = true): void {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => q.uid !== uid);
    if (notify && before !== this.queue.length) {
      this.sendToUser(uid, 'arena:queue_status', { inQueue: false, queueCount: this.queue.length });
    }
    if (before !== this.queue.length) {
      this.broadcastQueueCounts();
    }
  }

  public joinQueue(uid: string, username: string, heroIdRaw: unknown): void {
    const heroId = this.validHeroId(heroIdRaw);
    const existingRoomId = this.userToRoomId.get(uid);
    if (existingRoomId) {
      const existing = this.rooms.get(existingRoomId);
      if (existing && existing.status !== 'finished') {
        this.sendToUser(uid, 'arena:room_state', this.buildRoomSnapshot(existing));
        return;
      }
      this.removeUserFromRoom(uid, true);
    }

    this.queue = this.queue.filter((q) => q.uid !== uid && this.isOnline(q.uid) && !this.userToRoomId.has(q.uid));

    // Match with waiting opponent if someone else is already in queue
    const oppIdx = this.queue.findIndex((q) => q.uid !== uid && !isBlockedEitherWay(uid, q.uid));
    if (oppIdx >= 0) {
      const opp = this.queue.splice(oppIdx, 1)[0];
      const randomStage = ARENA_STAGES[Math.floor(Math.random() * ARENA_STAGES.length)];
      const room = this.createRoomInternal(
        opp.uid,
        opp.username,
        opp.heroId,
        randomStage.id,
        'random',
      );
      room.playerB = {
        uid,
        username,
        heroId,
        ready: false,
        connected: true,
        rematch: false,
      };
      this.userToRoomId.set(uid, room.roomId);
      this.sendToUser(opp.uid, 'arena:queue_status', { inQueue: false, queueCount: this.queue.length });
      this.sendToUser(uid, 'arena:queue_status', { inQueue: false, queueCount: this.queue.length });
      this.broadcastQueueCounts();
      this.emitRoomState(room);
      return;
    }

    this.queue.push({ uid, username, heroId, joinedAt: Date.now() });
    this.sendToUser(uid, 'arena:queue_status', { inQueue: true, queueCount: this.queue.length });
    this.broadcastQueueCounts();
  }

  private createRoomInternal(
    hostUid: string,
    hostUsername: string,
    heroId: string,
    stageId: string,
    mode: ArenaMpRoomMode,
  ): ArenaRoom {
    const roomId = makeId('armp');
    let code = generateRoomCode();
    while (this.codeToRoomId.has(code)) {
      code = generateRoomCode();
    }
    const room: ArenaRoom = {
      roomId,
      code,
      mode,
      status: 'lobby',
      stage: getStageById(stageId),
      hostUid,
      playerA: {
        uid: hostUid,
        username: hostUsername,
        heroId,
        ready: false,
        connected: true,
        rematch: false,
      },
      playerB: null,
      fighterA: null,
      fighterB: null,
      weaponDrops: [],
      nextDropId: 1,
      weaponSpawnTimer: 2.2,
      initialWeaponsSpawned: false,
      countdownRemaining: 0,
      lastBroadcastCountdown: 0,
      roundTimeRemaining: ARENA_ROUND_SECONDS,
      elapsedSec: 0,
      hitstopTimer: 0,
      specialFlashTimer: 0,
      bannerText: null,
      bannerTone: null,
      bannerTimer: 0,
      winnerSide: null,
      winReason: null,
      disconnectedUid: null,
      disconnectDeadlineMs: 0,
      disconnectTimer: null,
      pendingEvents: [],
      tick: 0,
      createdAt: Date.now(),
      settled: false,
      cleanupTimer: null,
    };
    this.rooms.set(roomId, room);
    this.codeToRoomId.set(code, roomId);
    this.userToRoomId.set(hostUid, roomId);
    return room;
  }

  public createInviteRoom(uid: string, username: string, heroIdRaw: unknown, stageIdRaw: unknown): ArenaRoom | null {
    if (!this.checkRate(`create:${uid}`, 8, 20_000)) {
      this.sendToUser(uid, 'arena:error', { error: 'יצירת חדרים מהירה מדי. המתן רגע.' });
      return null;
    }
    this.leaveQueue(uid, true);
    const existing = this.userToRoomId.get(uid);
    if (existing) {
      this.removeUserFromRoom(uid, true);
    }
    const room = this.createRoomInternal(
      uid,
      username,
      this.validHeroId(heroIdRaw),
      this.validStageId(stageIdRaw),
      'invite',
    );
    this.emitRoomState(room);
    return room;
  }

  public joinRoomByCodeOrId(
    uid: string,
    username: string,
    heroIdRaw: unknown,
    codeOrIdRaw: unknown,
  ): void {
    const raw = typeof codeOrIdRaw === 'string' ? codeOrIdRaw.trim() : '';
    if (!raw) {
      this.sendToUser(uid, 'arena:error', { error: 'יש להזין קוד חדר תקין.' });
      return;
    }
    const normalizedCode = raw.toUpperCase();
    const roomId = this.codeToRoomId.get(normalizedCode) || (this.rooms.has(raw) ? raw : undefined);
    const room = roomId ? this.rooms.get(roomId) : undefined;
    if (!room) {
      this.sendToUser(uid, 'arena:error', { error: 'החדר לא נמצא או שפג תוקפו.' });
      return;
    }
    if (room.playerA.uid === uid || room.playerB?.uid === uid) {
      this.sendToUser(uid, 'arena:room_state', this.buildRoomSnapshot(room));
      return;
    }
    // Strict max-2-player enforcement!
    if (room.playerB !== null) {
      this.sendToUser(uid, 'arena:error', { error: 'החדר כבר מלא (מקסימום 2 שחקנים).' });
      return;
    }
    if (room.status !== 'lobby') {
      this.sendToUser(uid, 'arena:error', { error: 'הקרב בחדר זה כבר התחיל.' });
      return;
    }
    if (isBlockedEitherWay(uid, room.playerA.uid)) {
      this.sendToUser(uid, 'arena:error', { error: 'לא ניתן להצטרף לחדר זה.' });
      return;
    }

    this.leaveQueue(uid, true);
    const existingOther = this.userToRoomId.get(uid);
    if (existingOther && existingOther !== room.roomId) {
      this.removeUserFromRoom(uid, true);
    }

    room.playerB = {
      uid,
      username,
      heroId: this.validHeroId(heroIdRaw),
      ready: false,
      connected: true,
      rematch: false,
    };
    this.userToRoomId.set(uid, room.roomId);
    this.emitRoomState(room);
  }

  public inviteUser(
    fromUid: string,
    fromUsername: string,
    targetUidRaw: unknown,
    heroIdRaw: unknown,
    stageIdRaw: unknown,
  ): void {
    const targetUid = typeof targetUidRaw === 'string' ? targetUidRaw.trim() : '';
    if (!targetUid || targetUid === fromUid) {
      this.sendToUser(fromUid, 'arena:error', { error: 'שחקן לא תקין להזמנה.' });
      return;
    }
    if (!this.checkRate(`inv:${fromUid}`, 6, 30_000)) {
      this.sendToUser(fromUid, 'arena:error', { error: 'שליחת הזמנות מהירה מדי. המתן רגע.' });
      return;
    }
    if (!this.isOnline(targetUid)) {
      this.sendToUser(fromUid, 'arena:error', { error: 'השחקן לא מחובר כרגע.' });
      return;
    }
    if (isBlockedEitherWay(fromUid, targetUid)) {
      this.sendToUser(fromUid, 'arena:error', { error: 'לא ניתן להזמין שחקן זה.' });
      return;
    }

    // Reuse current open lobby room if caller is already hosting one with open slot
    let room: ArenaRoom | undefined;
    const currentRoomId = this.userToRoomId.get(fromUid);
    if (currentRoomId) {
      const existing = this.rooms.get(currentRoomId);
      if (existing && existing.status === 'lobby' && !existing.playerB && existing.hostUid === fromUid) {
        room = existing;
      }
    }
    if (!room) {
      room = this.createInviteRoom(fromUid, fromUsername, heroIdRaw, stageIdRaw) || undefined;
    }
    if (!room) return;

    const inviteId = makeId('ainv');
    const expiresAt = Date.now() + INVITE_TTL_MS;
    const payload: ArenaMpInvitePayload = {
      inviteId,
      roomId: room.roomId,
      code: room.code,
      fromUid,
      fromUsername,
      stageId: room.stage.id,
      heroId: room.playerA.heroId,
      expiresAt,
    };
    this.invites.set(inviteId, { ...payload, targetUid });
    this.sendToUser(targetUid, 'arena:invite_incoming', payload);
    this.sendToUser(fromUid, 'arena:invite_sent', {
      targetUsername: this.getUsernameByUid(targetUid),
      roomId: room.roomId,
      code: room.code,
    });
  }

  public declineInvite(uid: string, username: string, inviteIdRaw: unknown): void {
    const inviteId = typeof inviteIdRaw === 'string' ? inviteIdRaw.trim() : '';
    const inv = this.invites.get(inviteId);
    if (!inv || inv.targetUid !== uid) return;
    this.invites.delete(inviteId);
    this.sendToUser(inv.fromUid, 'arena:invite_declined', { inviteId, byUsername: username });
  }

  private getUsernameByUid(uid: string): string {
    const found = this.getOnlineUsers().find((u) => u.uid === uid);
    return found ? found.username : 'שחקן';
  }

  public selectHero(uid: string, heroIdRaw: unknown): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'lobby') return;
    const heroId = this.validHeroId(heroIdRaw);
    const meta = room.playerA.uid === uid ? room.playerA : room.playerB?.uid === uid ? room.playerB : null;
    if (!meta) return;
    meta.heroId = heroId;
    this.emitRoomState(room);
  }

  public selectStage(uid: string, stageIdRaw: unknown): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'lobby') return;
    if (room.hostUid !== uid) return;
    room.stage = getStageById(this.validStageId(stageIdRaw));
    this.emitRoomState(room);
  }

  public setReady(uid: string, ready: boolean): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'lobby') return;
    const meta = room.playerA.uid === uid ? room.playerA : room.playerB?.uid === uid ? room.playerB : null;
    if (!meta) return;
    meta.ready = Boolean(ready);
    this.emitRoomState(room);

    if (room.playerB && room.playerA.ready && room.playerB.ready) {
      this.startCountdown(room);
    }
  }

  private startCountdown(room: ArenaRoom): void {
    if (!room.playerB) return;
    room.status = 'countdown';
    room.settled = false;
    room.winnerSide = null;
    room.winReason = null;
    room.countdownRemaining = COUNTDOWN_DURATION_SEC;
    room.lastBroadcastCountdown = COUNTDOWN_DURATION_SEC;
    room.roundTimeRemaining = ARENA_ROUND_SECONDS;
    room.elapsedSec = 0;
    room.hitstopTimer = 0;
    room.specialFlashTimer = 0;
    room.bannerText = 'מוכנים...';
    room.bannerTone = 'gold';
    room.bannerTimer = COUNTDOWN_DURATION_SEC;
    room.weaponDrops = [];
    room.weaponSpawnTimer = 2.0;
    room.initialWeaponsSpawned = false;
    room.pendingEvents = [];

    room.fighterA = createServerFighter(
      'a',
      room.playerA,
      room.stage.playerSpawn.x,
      room.stage.playerSpawn.y,
      1,
    );
    room.fighterB = createServerFighter(
      'b',
      room.playerB,
      room.stage.opponentSpawn.x,
      room.stage.opponentSpawn.y,
      -1,
    );

    this.ensureSimLoop();
    this.emitRoomState(room);
  }

  public requestRematch(uid: string): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'finished' || !room.playerB) return;
    const meta = room.playerA.uid === uid ? room.playerA : room.playerB.uid === uid ? room.playerB : null;
    if (!meta) return;
    meta.rematch = true;

    if (room.playerA.rematch && room.playerB.rematch) {
      room.playerA.rematch = false;
      room.playerB.rematch = false;
      room.playerA.ready = true;
      room.playerB.ready = true;
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      this.startCountdown(room);
      return;
    }
    this.emitRoomState(room);
  }

  public applyInput(uid: string, rawInput: Partial<ArenaMpControlInput>): void {
    const room = this.getRoomForUser(uid);
    if (!room || (room.status !== 'fighting' && room.status !== 'countdown')) return;
    const fighter =
      room.fighterA?.uid === uid ? room.fighterA : room.fighterB?.uid === uid ? room.fighterB : null;
    if (!fighter) return;

    const prev = fighter.input;
    fighter.input.moveLeft = Boolean(rawInput.moveLeft);
    fighter.input.moveRight = Boolean(rawInput.moveRight);
    fighter.input.up = Boolean(rawInput.up);
    fighter.input.crouch = Boolean(rawInput.crouch);
    fighter.input.jump = Boolean(rawInput.jump);
    fighter.input.attack = Boolean(rawInput.attack);
    fighter.input.dodge = Boolean(rawInput.dodge);
    fighter.input.special = Boolean(rawInput.special);
    fighter.input.pickup = Boolean(rawInput.pickup);

    // Sequence counters guarantee every discrete tap registers even between network packets
    const jumpSeq = typeof rawInput.jumpSeq === 'number' && Number.isFinite(rawInput.jumpSeq) ? rawInput.jumpSeq : prev.jumpSeq;
    const attackSeq = typeof rawInput.attackSeq === 'number' && Number.isFinite(rawInput.attackSeq) ? rawInput.attackSeq : prev.attackSeq;
    const dodgeSeq = typeof rawInput.dodgeSeq === 'number' && Number.isFinite(rawInput.dodgeSeq) ? rawInput.dodgeSeq : prev.dodgeSeq;
    const specialSeq = typeof rawInput.specialSeq === 'number' && Number.isFinite(rawInput.specialSeq) ? rawInput.specialSeq : prev.specialSeq;
    const pickupSeq = typeof rawInput.pickupSeq === 'number' && Number.isFinite(rawInput.pickupSeq) ? rawInput.pickupSeq : prev.pickupSeq;

    if (jumpSeq > prev.jumpSeq || (fighter.input.jump && !prev.jump)) {
      fighter.buffer.jump = 0.22;
    }
    if (attackSeq > prev.attackSeq || (fighter.input.attack && !prev.attack)) {
      fighter.buffer.attack = 0.22;
    }
    if (dodgeSeq > prev.dodgeSeq || (fighter.input.dodge && !prev.dodge)) {
      fighter.buffer.dodge = 0.2;
    }
    if (specialSeq > prev.specialSeq || (fighter.input.special && !prev.special)) {
      fighter.buffer.special = 0.22;
    }
    if (pickupSeq > prev.pickupSeq || (fighter.input.pickup && !prev.pickup)) {
      fighter.buffer.pickup = 0.22;
    }

    fighter.input.jumpSeq = Math.max(prev.jumpSeq, jumpSeq);
    fighter.input.attackSeq = Math.max(prev.attackSeq, attackSeq);
    fighter.input.dodgeSeq = Math.max(prev.dodgeSeq, dodgeSeq);
    fighter.input.specialSeq = Math.max(prev.specialSeq, specialSeq);
    fighter.input.pickupSeq = Math.max(prev.pickupSeq, pickupSeq);
  }

  public handleSocketConnect(uid: string): void {
    const room = this.getRoomForUser(uid);
    if (!room) return;
    const meta = room.playerA.uid === uid ? room.playerA : room.playerB?.uid === uid ? room.playerB : null;
    if (!meta) return;
    meta.connected = true;
    if (room.disconnectedUid === uid) {
      room.disconnectedUid = null;
      room.disconnectDeadlineMs = 0;
      if (room.disconnectTimer) {
        clearTimeout(room.disconnectTimer);
        room.disconnectTimer = null;
      }
      this.emitRoomState(room);
    }
  }

  public handleSocketDisconnect(uid: string): void {
    this.leaveQueue(uid, false);
    const room = this.getRoomForUser(uid);
    if (!room) return;

    if (room.status === 'lobby') {
      this.removeUserFromRoom(uid, false);
      return;
    }

    if (room.status === 'finished') {
      this.removeUserFromRoom(uid, false);
      return;
    }

    // Active countdown or fighting -> start reconnect grace countdown
    const meta = room.playerA.uid === uid ? room.playerA : room.playerB?.uid === uid ? room.playerB : null;
    if (!meta) return;
    meta.connected = false;
    room.disconnectedUid = uid;
    room.disconnectDeadlineMs = Date.now() + DISCONNECT_GRACE_MS;
    if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
    room.disconnectTimer = setTimeout(() => {
      if (!this.isOnline(uid) && !room.settled) {
        const winnerSide: ArenaMpSide = room.playerA.uid === uid ? 'b' : 'a';
        this.finishRoom(room, winnerSide, 'disconnect', 'היריב התנתק! ניצחון טכני!');
      }
    }, DISCONNECT_GRACE_MS);
    this.emitRoomState(room);
  }

  public removeUserFromRoom(uid: string, notifySelf: boolean): void {
    this.leaveQueue(uid, false);
    const roomId = this.userToRoomId.get(uid);
    if (!roomId) {
      if (notifySelf) this.sendToUser(uid, 'arena:room_state', null);
      return;
    }
    const room = this.rooms.get(roomId);
    this.userToRoomId.delete(uid);
    if (notifySelf) this.sendToUser(uid, 'arena:room_state', null);
    if (!room) return;

    if (room.status === 'fighting' || room.status === 'countdown') {
      if (!room.settled && room.playerB) {
        const winnerSide: ArenaMpSide = room.playerA.uid === uid ? 'b' : 'a';
        const loserMeta = winnerSide === 'a' ? room.playerB : room.playerA;
        loserMeta.connected = false;
        this.finishRoom(room, winnerSide, 'forfeit', `${loserMeta.username} עזב את הקרב`);
        this.userToRoomId.delete(room.playerA.uid);
        if (room.playerB) this.userToRoomId.delete(room.playerB.uid);
        this.destroyRoomSoon(room, 15_000);
        return;
      }
    }

    if (room.status === 'lobby') {
      if (room.playerA.uid === uid && room.playerB) {
        // Promote player B to host cleanly
        room.playerA = { ...room.playerB, ready: false };
        room.playerB = null;
        room.hostUid = room.playerA.uid;
        this.emitRoomState(room);
        return;
      }
      if (room.playerB?.uid === uid) {
        room.playerB = null;
        room.playerA.ready = false;
        this.emitRoomState(room);
        return;
      }
      // Last player left -> close room immediately
      this.destroyRoom(room);
      return;
    }

    if (room.status === 'finished') {
      const other = room.playerA.uid === uid ? room.playerB : room.playerA;
      if (other && this.userToRoomId.get(other.uid) === room.roomId) {
        other.connected = false;
        other.rematch = false;
        this.emitRoomState(room);
      } else {
        this.destroyRoom(room);
      }
    }
  }

  private destroyRoomSoon(room: ArenaRoom, delayMs: number): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => this.destroyRoom(room), delayMs);
  }

  private destroyRoom(room: ArenaRoom): void {
    if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    this.codeToRoomId.delete(room.code);
    this.rooms.delete(room.roomId);
    if (this.userToRoomId.get(room.playerA.uid) === room.roomId) {
      this.userToRoomId.delete(room.playerA.uid);
    }
    if (room.playerB && this.userToRoomId.get(room.playerB.uid) === room.roomId) {
      this.userToRoomId.delete(room.playerB.uid);
    }
    this.maybeStopSimLoop();
  }

  private getRoomForUser(uid: string): ArenaRoom | undefined {
    const rid = this.userToRoomId.get(uid);
    return rid ? this.rooms.get(rid) : undefined;
  }

  public syncUser(uid: string): void {
    const room = this.getRoomForUser(uid);
    this.sendToUser(uid, 'arena:room_state', room ? this.buildRoomSnapshot(room) : null);
    this.sendToUser(uid, 'arena:queue_status', {
      inQueue: this.queue.some((q) => q.uid === uid),
      queueCount: this.queue.length,
    });
  }

  public handleMessage(uid: string, username: string, msg: Record<string, unknown>): boolean {
    const action = typeof msg.action === 'string' ? msg.action : '';
    if (!action.startsWith('arena:')) return false;

    switch (action) {
      case 'arena:queue_join':
        this.joinQueue(uid, username, msg.heroId);
        return true;
      case 'arena:queue_leave':
        this.leaveQueue(uid, true);
        return true;
      case 'arena:create_room':
        this.createInviteRoom(uid, username, msg.heroId, msg.stageId);
        return true;
      case 'arena:join_room':
        this.joinRoomByCodeOrId(uid, username, msg.heroId, msg.code || msg.roomId);
        return true;
      case 'arena:leave_room':
        this.removeUserFromRoom(uid, true);
        return true;
      case 'arena:invite_user':
        this.inviteUser(uid, username, msg.targetUid, msg.heroId, msg.stageId);
        return true;
      case 'arena:invite_decline':
        this.declineInvite(uid, username, msg.inviteId);
        return true;
      case 'arena:online_players':
        this.sendToUser(uid, 'arena:online_players', {
          players: this.getOnlinePlayersList(uid),
        });
        return true;
      case 'arena:select_hero':
        this.selectHero(uid, msg.heroId);
        return true;
      case 'arena:select_stage':
        this.selectStage(uid, msg.stageId);
        return true;
      case 'arena:set_ready':
        this.setReady(uid, Boolean(msg.ready));
        return true;
      case 'arena:input':
        if (msg.input && typeof msg.input === 'object') {
          this.applyInput(uid, msg.input as Partial<ArenaMpControlInput>);
        }
        return true;
      case 'arena:rematch':
        this.requestRematch(uid);
        return true;
      case 'arena:sync':
        this.syncUser(uid);
        return true;
      default:
        return false;
    }
  }

  // ==================== AUTHORITATIVE SIMULATION ====================

  private tickAllRooms(): void {
    for (const room of this.rooms.values()) {
      if (room.status === 'countdown') {
        this.tickCountdown(room, SIM_DT);
      } else if (room.status === 'fighting') {
        this.tickFighting(room, SIM_DT);
      }
    }
    this.maybeStopSimLoop();
  }

  private tickCountdown(room: ArenaRoom, dt: number): void {
    room.countdownRemaining -= dt;
    if (room.fighterA) room.fighterA.animPhase += dt * 4.5;
    if (room.fighterB) room.fighterB.animPhase += dt * 4.5;

    const whole = Math.max(0, Math.ceil(room.countdownRemaining));
    if (whole !== room.lastBroadcastCountdown) {
      room.lastBroadcastCountdown = whole;
      room.bannerText = whole > 0 ? String(whole) : 'קרב!';
      room.bannerTone = whole > 0 ? 'gold' : 'cyan';
      this.emitRoomState(room);
    }

    if (room.countdownRemaining <= 0) {
      room.status = 'fighting';
      room.bannerText = 'קרב!';
      room.bannerTone = 'cyan';
      room.bannerTimer = 0.85;
      this.emitRoomState(room);
    }
  }

  private tickFighting(room: ArenaRoom, dt: number): void {
    const a = room.fighterA;
    const b = room.fighterB;
    if (!a || !b) return;

    room.tick += 1;
    room.elapsedSec += dt;

    if (room.bannerTimer > 0) {
      room.bannerTimer = Math.max(0, room.bannerTimer - dt);
      if (room.bannerTimer === 0) {
        room.bannerText = null;
        room.bannerTone = null;
      }
    }
    if (room.specialFlashTimer > 0) {
      room.specialFlashTimer = Math.max(0, room.specialFlashTimer - dt);
    }

    let forceBroadcast = false;

    if (room.hitstopTimer > 0) {
      room.hitstopTimer = Math.max(0, room.hitstopTimer - dt);
      if (room.pendingEvents.length > 0) {
        this.broadcastFrame(room);
      }
      return;
    }

    room.roundTimeRemaining = Math.max(0, room.roundTimeRemaining - dt);

    // Weapon drops
    this.updateWeaponDrops(room, dt);

    // Fighters physics & combat
    this.updateFighter(room, a, b, dt);
    this.updateFighter(room, b, a, dt);

    this.resolvePushboxes(a, b);

    // Blast zones KO checks
    if (this.checkBlastZone(room, a, b)) forceBroadcast = true;
    if (this.checkBlastZone(room, b, a)) forceBroadcast = true;

    if (room.settled) return;

    // Match end checks
    if (a.stocks <= 0 && b.stocks <= 0) {
      this.finishRoom(room, 'draw', 'ko', 'נוקאאוט כפול!');
      return;
    }
    if (b.stocks <= 0) {
      this.finishRoom(room, 'a', 'ko', `${a.username} ניצח!`);
      return;
    }
    if (a.stocks <= 0) {
      this.finishRoom(room, 'b', 'ko', `${b.username} ניצח!`);
      return;
    }

    if (room.roundTimeRemaining <= 0) {
      if (a.stocks > b.stocks) this.finishRoom(room, 'a', 'timeout', `${a.username} ניצח!`);
      else if (b.stocks > a.stocks) this.finishRoom(room, 'b', 'timeout', `${b.username} ניצח!`);
      else if (a.damagePercent < b.damagePercent) this.finishRoom(room, 'a', 'timeout', `${a.username} ניצח!`);
      else if (b.damagePercent < a.damagePercent) this.finishRoom(room, 'b', 'timeout', `${b.username} ניצח!`);
      else this.finishRoom(room, 'draw', 'timeout', 'תיקו מותח!');
      return;
    }

    if (forceBroadcast || room.tick % BROADCAST_EVERY_TICKS === 0 || room.pendingEvents.length > 0) {
      this.broadcastFrame(room);
    }
  }

  private updateWeaponDrops(room: ArenaRoom, dt: number): void {
    room.weaponSpawnTimer -= dt;
    if (room.weaponSpawnTimer <= 0) {
      if (!room.initialWeaponsSpawned) {
        room.initialWeaponsSpawned = true;
        this.spawnInitialWeaponPair(room);
        room.weaponSpawnTimer = WEAPON_SPAWN_INTERVAL + Math.random() * 2.5;
      } else if (room.weaponDrops.length < MAX_WEAPON_DROPS) {
        this.spawnRandomWeaponDrop(room);
        room.weaponSpawnTimer = WEAPON_SPAWN_INTERVAL + Math.random() * 2.5;
      }
    }

    for (let i = room.weaponDrops.length - 1; i >= 0; i--) {
      const d = room.weaponDrops[i];
      d.bobPhase += dt * 4.2;
      d.spawnAnim = Math.min(1, d.spawnAnim + dt * 4.5);
      d.life -= dt;
      if (d.life <= 0) {
        room.weaponDrops.splice(i, 1);
        continue;
      }
      if (!d.landed) {
        const prevY = d.y;
        d.vy = Math.min(280, d.vy + 420 * dt);
        d.y += d.vy * dt;
        for (const p of room.stage.platforms) {
          if (d.x >= p.x + 24 && d.x <= p.x + p.width - 24 && prevY <= p.y - 20 && d.y >= p.y - 22) {
            d.y = p.y - 24;
            d.vy = 0;
            d.landed = true;
            d.platformId = p.id;
            const dropColor = getWeaponDef(d.weaponId).accentColor;
            room.pendingEvents.push(
              { kind: 'burst', x: d.x, y: p.y - 8, count: 10, color: dropColor, shape: 'spark', speed: 190 },
              { kind: 'ring', x: d.x, y: p.y - 2, size: 36, color: dropColor },
            );
            break;
          }
        }
        if (d.y > room.stage.blastBottom) {
          room.weaponDrops.splice(i, 1);
        }
      }
    }
  }

  private spawnInitialWeaponPair(room: ArenaRoom): void {
    const dropXs = room.stage.weaponDropXs;
    const leftX = dropXs[0] ?? 380;
    const rightX = dropXs.length > 1 ? dropXs[dropXs.length - 1] : leftX + 420;
    const pool = [...COLLECTIBLE_WEAPON_IDS];
    const first = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const second = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : first;

    for (const item of [
      { x: leftX, weaponId: first },
      { x: rightX, weaponId: second },
    ]) {
      room.weaponDrops.push({
        id: room.nextDropId++,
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

  private spawnRandomWeaponDrop(room: ArenaRoom): void {
    const dropXs = room.stage.weaponDropXs;
    const farSpots = dropXs.filter((sx) => room.weaponDrops.every((d) => Math.abs(d.x - sx) > 130));
    const candidates = farSpots.length > 0 ? farSpots : dropXs;
    const x = candidates[Math.floor(Math.random() * candidates.length)] + (Math.random() - 0.5) * 44;

    const existingTypes = new Set(room.weaponDrops.map((d) => d.weaponId));
    const uniqueWeapons = COLLECTIBLE_WEAPON_IDS.filter((w) => !existingTypes.has(w));
    const pool = uniqueWeapons.length > 0 ? uniqueWeapons : COLLECTIBLE_WEAPON_IDS;
    const weaponId = pool[Math.floor(Math.random() * pool.length)];

    room.weaponDrops.push({
      id: room.nextDropId++,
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

  private tryPickupWeapon(room: ArenaRoom, f: ServerFighter, forceSwap: boolean): boolean {
    if (f.state === 'respawn' || f.state === 'tumble') return false;
    for (let i = room.weaponDrops.length - 1; i >= 0; i--) {
      const d = room.weaponDrops[i];
      if (Math.abs(f.x - d.x) < 66 && Math.abs(f.y - 44 - d.y) < 76) {
        if (f.weaponId === 'unarmed' || forceSwap) {
          const pickedDef = getWeaponDef(d.weaponId);
          f.weaponId = d.weaponId;
          f.pickupPopTimer = 0.42;
          room.weaponDrops.splice(i, 1);
          f.stats.weaponsPicked += 1;
          room.pendingEvents.push(
            { kind: 'ring', x: f.x, y: f.y - 52, size: 48, color: pickedDef.accentColor },
            { kind: 'burst', x: f.x, y: f.y - 56, count: 16, color: pickedDef.accentColor, shape: 'star', speed: 250 },
            { kind: 'text', x: f.x, y: f.y - 122, text: `${pickedDef.name}!`, color: pickedDef.accentColor, stroke: '#0F172A', size: 22 },
            { kind: 'sfx', sound: 'pickup', weaponId: d.weaponId },
          );
          return true;
        }
      }
    }
    return false;
  }

  private computeAirJumpVel(f: ServerFighter): number {
    const headroom = clamp((f.y - 95) / 140, 0, 1);
    const blended = clamp(headroom + 0.32, 0, 1);
    return -190 + (AIR_JUMP_VEL - -190) * blended;
  }

  private updateFighter(room: ArenaRoom, f: ServerFighter, foe: ServerFighter, dt: number): void {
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

    if (f.weaponId === 'unarmed' || f.buffer.pickup > 0) {
      const picked = this.tryPickupWeapon(room, f, f.buffer.pickup > 0);
      if (picked) f.buffer.pickup = 0;
    }

    const moveDir = (f.input.moveRight ? 1 : 0) - (f.input.moveLeft ? 1 : 0);

    if (f.state === 'respawn') {
      f.respawnTimer -= dt;
      f.vx = 0;
      f.vy = 0;
      if (f.respawnTimer <= 0 || (f.stateTime > 0.25 && (moveDir !== 0 || f.buffer.jump > 0 || f.buffer.attack > 0))) {
        f.state = 'fall';
        f.stateTime = 0;
      }
      return;
    }

    if (f.state === 'special' || f.state === 'attack' || f.state === 'air_attack') {
      this.updateAttackState(room, f, foe, dt);
    } else if (f.state === 'dodge') {
      f.vx *= Math.pow(0.18, dt);
      if (f.stateTime >= f.stateDuration) {
        f.state = f.onGround ? 'idle' : 'fall';
        f.stateTime = 0;
      }
    } else if (f.state === 'tumble') {
      f.flipAngle += f.spinSpeed * dt;
      f.vx *= Math.pow(0.46, dt);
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
      let enteredAction = false;
      if (f.buffer.special > 0 && f.special >= 100) {
        this.beginSpecial(room, f, moveDir);
        enteredAction = true;
      } else if (f.buffer.dodge > 0 && f.dodgeCooldown <= 0) {
        this.beginDodge(room, f, moveDir);
        enteredAction = true;
      } else if (f.buffer.attack > 0) {
        this.beginLightAttack(room, f, moveDir);
        enteredAction = true;
      } else if (f.buffer.jump > 0) {
        if (f.wallSlideDir !== 0 && !f.onGround) {
          this.performWallJump(room, f);
        } else if (f.onGround || f.coyoteTimer > 0) {
          this.performJump(room, f, false);
        } else {
          // Unlimited smooth air jumps for real players!
          this.performJump(room, f, true);
        }
      }

      if (!enteredAction && f.wallJumpLockTimer <= 0) {
        const accel = f.onGround ? 3100 : 1850;
        const maxSpeed = f.def.speed * (f.onGround ? 1.0 : 0.96);
        const targetVx = moveDir * maxSpeed;
        if (Math.abs(targetVx - f.vx) <= accel * dt) f.vx = targetVx;
        else f.vx += Math.sign(targetVx - f.vx) * accel * dt;
        if (moveDir !== 0) f.facing = moveDir > 0 ? 1 : -1;
      }

      if (!enteredAction && f.input.crouch && f.onGround && f.groundPlatformId) {
        const onPlat = room.stage.platforms.find((p) => p.id === f.groundPlatformId);
        if (onPlat && !onPlat.solid) {
          f.dropThroughTimer = 0.24;
          f.onGround = false;
          f.groundPlatformId = null;
          f.y += 6;
          f.vy = Math.max(f.vy, 160);
        }
      }

      if (!enteredAction) {
        if (f.onGround) {
          f.flipAngle = 0;
          if (Math.abs(moveDir) > 0) {
            f.state = Math.abs(f.vx) > f.def.speed * 0.7 ? 'run' : 'walk';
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

    const gravMult =
      f.state === 'dodge'
        ? 0.08
        : f.state === 'special' && f.activeAttack?.specialKind === 'meteor_slam'
          ? 0.75
          : !f.onGround && f.input.crouch && f.vy > 0
            ? FAST_FALL_MULT
            : 1.0;

    f.vy += GRAVITY * gravMult * dt;
    if (f.wallSlideDir !== 0 && f.vy > WALL_SLIDE_MAX_FALL && f.state !== 'tumble') {
      f.vy = WALL_SLIDE_MAX_FALL;
    } else if (f.vy > MAX_FALL_SPEED && f.state !== 'tumble') {
      f.vy = MAX_FALL_SPEED;
    }

    const prevX = f.x;
    const prevY = f.y;
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Soft top ceiling for voluntary jumps so unlimited jumps never self-KO out top blast zone
    if (f.state !== 'tumble' && f.state !== 'hit' && f.y < 95 && f.vy < 0) {
      f.y = 95;
      f.vy = 0;
    }

    this.resolveStageCollisions(room, f, prevX, prevY);
  }

  private resolveStageCollisions(room: ArenaRoom, f: ServerFighter, prevX: number, prevY: number): void {
    const wasOnGround = f.onGround;
    f.onGround = false;
    f.groundPlatformId = null;
    f.wallSlideDir = 0;

    for (const p of room.stage.platforms) {
      const withinX = f.x + FIGHTER_HALF_W * 0.7 > p.x && f.x - FIGHTER_HALF_W * 0.7 < p.x + p.width;
      const canLandOnSemi = p.solid || f.dropThroughTimer <= 0;

      if (withinX && canLandOnSemi && f.vy >= 0 && prevY <= p.y + 14 && f.y >= p.y) {
        f.y = p.y;
        const hardLand = !wasOnGround && f.vy > 260;
        f.vy = 0;
        f.onGround = true;
        f.groundPlatformId = p.id;
        f.coyoteTimer = 0.09;
        f.flipAngle = 0;
        f.spinSpeed = 0;
        if (hardLand) {
          room.pendingEvents.push({ kind: 'dust', x: f.x, y: p.y, count: 6 });
          if (f.state === 'jump' || f.state === 'double_jump' || f.state === 'fall') {
            f.state = 'land';
            f.stateTime = 0;
          }
        }
        continue;
      }

      if (!p.solid) continue;

      const overlapsY = f.y > p.y + 14 && f.y - FIGHTER_HEIGHT_BOX < p.y + p.height;
      if (overlapsY) {
        if (prevX + FIGHTER_HALF_W <= p.x + 8 && f.x + FIGHTER_HALF_W > p.x) {
          f.x = p.x - FIGHTER_HALF_W;
          if (f.vx > 0) f.vx = 0;
          f.wallSlideDir = 1;
        } else if (prevX - FIGHTER_HALF_W >= p.x + p.width - 8 && f.x - FIGHTER_HALF_W < p.x + p.width) {
          f.x = p.x + p.width + FIGHTER_HALF_W;
          if (f.vx < 0) f.vx = 0;
          f.wallSlideDir = -1;
        }
      }

      if (withinX && f.vy < 0 && prevY - FIGHTER_HEIGHT_BOX >= p.y + p.height - 10 && f.y - FIGHTER_HEIGHT_BOX < p.y + p.height) {
        f.y = p.y + p.height + FIGHTER_HEIGHT_BOX;
        f.vy = Math.max(80, -f.vy * 0.25);
      }
    }

    if (wasOnGround && !f.onGround && f.vy >= 0) {
      f.coyoteTimer = 0.09;
    }
  }

  private performJump(room: ArenaRoom, f: ServerFighter, isAir: boolean): void {
    f.buffer.jump = 0;
    f.onGround = false;
    f.groundPlatformId = null;
    f.coyoteTimer = 0;
    if (isAir) {
      f.vy = this.computeAirJumpVel(f);
      const wasFlipping = f.state === 'double_jump';
      f.state = 'double_jump';
      if (!wasFlipping) f.flipAngle = 0;
      room.pendingEvents.push(
        { kind: 'ring', x: f.x, y: f.y - 8, size: 36, color: '#E0F2FE' },
        { kind: 'dust', x: f.x, y: f.y, count: 6 },
        { kind: 'burst', x: f.x, y: f.y - 6, count: 4, color: '#BAE6FD', shape: 'spark', speed: 155 },
        { kind: 'sfx', sound: 'air_jump' },
      );
    } else {
      f.vy = GROUND_JUMP_VEL;
      f.y -= 3;
      f.state = 'jump';
      room.pendingEvents.push(
        { kind: 'dust', x: f.x, y: f.y, count: 6 },
        { kind: 'sfx', sound: 'jump' },
      );
    }
    f.stateTime = 0;
  }

  private performWallJump(room: ArenaRoom, f: ServerFighter): void {
    f.buffer.jump = 0;
    const kickDir = (-f.wallSlideDir) as 1 | -1;
    f.facing = kickDir;
    f.vx = kickDir * WALL_JUMP_VX;
    f.vy = WALL_JUMP_VY;
    f.wallJumpLockTimer = 0.14;
    f.wallSlideDir = 0;
    f.state = 'double_jump';
    f.stateTime = 0;
    f.flipAngle = 0;
    room.pendingEvents.push(
      { kind: 'burst', x: f.x - kickDir * 22, y: f.y - 45, count: 9, color: room.stage.theme.trimColor, shape: 'spark', speed: 220 },
      { kind: 'sfx', sound: 'air_jump' },
    );
  }

  private beginDodge(room: ArenaRoom, f: ServerFighter, moveDir: number): void {
    f.buffer.dodge = 0;
    const dx = moveDir !== 0 ? moveDir : f.facing;
    const dy = f.input.up ? -0.45 : f.input.crouch && !f.onGround ? 0.55 : 0;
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
    room.pendingEvents.push(
      { kind: 'ring', x: f.x, y: f.y - 45, size: 38, color: '#67E8F9' },
      { kind: 'sfx', sound: 'dodge' },
    );
  }

  private beginLightAttack(room: ArenaRoom, f: ServerFighter, moveDir: number): void {
    f.buffer.attack = 0;
    if (moveDir !== 0) f.facing = moveDir > 0 ? 1 : -1;

    const wep = getWeaponDef(f.weaponId);
    let direction: AttackDirection = 'neutral';
    let spec: WeaponAttackSpec = wep.light;
    if (!f.onGround) {
      if (f.input.crouch) {
        direction = 'dair';
        spec = wep.downAir;
      } else {
        direction = 'air';
        spec = wep.airLight;
      }
      f.state = 'air_attack';
    } else if (f.input.crouch) {
      direction = 'down';
      spec = wep.downLight;
      f.state = 'attack';
    } else if (moveDir !== 0) {
      direction = 'side';
      spec = wep.sideLight;
      f.state = 'attack';
    } else {
      f.state = 'attack';
    }

    f.stateTime = 0;
    f.stateDuration = spec.startup + spec.active + spec.recovery;
    f.activeAttack = { spec, direction, weaponId: f.weaponId, isSpecial: false, hitApplied: false };
    const lungeVx = f.facing * spec.lungeX * 0.72;
    if (!f.onGround && moveDir !== 0 && Math.sign(f.vx) === moveDir && Math.abs(f.vx) > Math.abs(lungeVx)) {
      f.vx = moveDir * Math.abs(f.vx);
    } else {
      f.vx = lungeVx;
    }
    if (spec.lungeY !== 0) f.vy = spec.lungeY;
    room.pendingEvents.push({ kind: 'sfx', sound: 'whoosh', weaponId: f.weaponId });
  }

  private beginSpecial(room: ArenaRoom, f: ServerFighter, moveDir: number): void {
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
      direction: f.input.up ? 'up' : 'side',
      weaponId: f.weaponId,
      isSpecial: true,
      specialKind: spec.kind,
      hitApplied: false,
    };
    f.invulnTimer = 0.28;
    f.vx = 0;
    f.vy = f.input.up ? -140 : 0;
    f.stats.specialsUsed += 1;

    room.specialFlashTimer = 0.34;
    room.pendingEvents.push(
      { kind: 'burst', x: f.x, y: f.y - 54, count: 18, color: wep.accentColor, shape: 'star', speed: 300 },
      { kind: 'text', x: f.x, y: f.y - 126, text: f.weaponId === 'unarmed' ? f.def.specialName : `${wep.name}!`, color: wep.accentColor, stroke: '#0F172A', size: 26 },
      { kind: 'sfx', sound: 'special', weaponId: f.weaponId },
    );
  }

  private updateAttackState(room: ArenaRoom, f: ServerFighter, foe: ServerFighter, dt: number): void {
    const atk = f.activeAttack;
    if (!atk) {
      f.state = f.onGround ? 'idle' : 'fall';
      return;
    }
    const { spec, isSpecial } = atk;
    const wep = getWeaponDef(atk.weaponId);

    // Mid-attack unlimited air jump!
    if (!isSpecial && f.buffer.jump > 0 && f.stateTime >= spec.startup * 0.5 && f.stateTime <= spec.startup + spec.active) {
      f.buffer.jump = 0;
      f.onGround = false;
      f.groundPlatformId = null;
      f.coyoteTimer = 0;
      f.vy = this.computeAirJumpVel(f);
      room.pendingEvents.push(
        { kind: 'ring', x: f.x, y: f.y - 8, size: 34, color: '#E0F2FE' },
        { kind: 'dust', x: f.x, y: f.y, count: 5 },
        { kind: 'sfx', sound: 'air_jump' },
      );
    }

    if (f.stateTime < spec.startup) {
      if (f.onGround || isSpecial) {
        f.vx *= Math.pow(0.08, dt);
      } else {
        const moveDir = (f.input.moveRight ? 1 : 0) - (f.input.moveLeft ? 1 : 0);
        if (moveDir !== 0) f.vx += (moveDir * f.def.speed * 0.85 - f.vx) * Math.min(1, dt * 6);
        else f.vx *= Math.pow(0.45, dt);
      }
      if (isSpecial) f.vy *= Math.pow(0.1, dt);
      return;
    }

    if (f.stateTime <= spec.startup + spec.active) {
      if (isSpecial && f.stateTime - dt < spec.startup) {
        f.vx = f.facing * spec.lungeX;
        f.vy = atk.direction === 'up' ? -660 : spec.lungeY;
      } else if (!f.onGround && !isSpecial) {
        const moveDir = (f.input.moveRight ? 1 : 0) - (f.input.moveLeft ? 1 : 0);
        if (moveDir !== 0) f.vx += (moveDir * f.def.speed * 0.85 - f.vx) * Math.min(1, dt * 5);
        else f.vx *= Math.pow(0.6, dt);
      } else {
        f.vx *= Math.pow(0.28, dt);
      }

      if (!atk.hitApplied) {
        const hitX = f.x + f.facing * spec.offsetX;
        const hitY = f.y + spec.offsetY;
        if (f.stateTime - dt < spec.startup) {
          room.pendingEvents.push({
            kind: 'slash',
            x: f.x + f.facing * 26,
            y: f.y - 54,
            facing: f.facing,
            radius: Math.max(58, spec.reachX * 0.85),
            color: wep.accentColor,
            glow: wep.glowColor,
            angleStart: atk.direction === 'dair' ? 0.5 : isSpecial ? -1.65 : -1.15,
            angleEnd: atk.direction === 'dair' ? 2.5 : isSpecial ? 1.45 : 0.95,
            life: isSpecial ? 0.28 : 0.17,
            heavy: isSpecial || atk.weaponId === 'hammer' || atk.direction === 'dair',
            style: wep.slashStyle,
          });
          if (isSpecial) {
            room.pendingEvents.push({
              kind: 'shockwave',
              x: hitX,
              y: f.y - 16,
              maxRadius: 175,
              color: wep.accentColor,
              life: 0.36,
              theme: f.def.specialTheme,
            });
          }
        }
        if (this.checkStrikeHit(room, f, foe, hitX, hitY, spec, isSpecial)) {
          atk.hitApplied = true;
        }
      }
      return;
    }

    if (!f.onGround && !isSpecial) {
      const moveDir = (f.input.moveRight ? 1 : 0) - (f.input.moveLeft ? 1 : 0);
      if (moveDir !== 0) f.vx += (moveDir * f.def.speed * 0.9 - f.vx) * Math.min(1, dt * 8);
      else f.vx *= Math.pow(0.45, dt);
    } else {
      f.vx *= Math.pow(0.08, dt);
    }

    if (f.buffer.jump > 0 && f.stateTime >= spec.startup + spec.active) {
      f.activeAttack = null;
      if (f.wallSlideDir !== 0 && !f.onGround) this.performWallJump(room, f);
      else this.performJump(room, f, !f.onGround && f.coyoteTimer <= 0);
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
    room: ArenaRoom,
    attacker: ServerFighter,
    defender: ServerFighter,
    hitX: number,
    hitY: number,
    spec: WeaponAttackSpec,
    isSpecial: boolean,
  ): boolean {
    if (defender.state === 'respawn') return false;
    const dx = Math.abs(hitX - defender.x);
    const dy = Math.abs(hitY - (defender.y - 52));
    if (dx > spec.reachX * 0.65 + FIGHTER_HALF_W || dy > spec.reachY * 0.65 + 42) return false;

    if (defender.invulnTimer > 0) {
      if (defender.state === 'dodge') {
        defender.stats.dodgesSuccess += 1;
        room.pendingEvents.push({
          kind: 'text',
          x: defender.x,
          y: defender.y - 115,
          text: 'התחמקות!',
          color: '#38BDF8',
          stroke: '#082F49',
          size: 22,
        });
      }
      return false;
    }

    const dmgAdded = Math.round(spec.damage * (attacker.def.attackPower / 14));
    defender.damagePercent = Math.min(350, defender.damagePercent + dmgAdded);

    const launchAngleRad = (spec.launchAngleDeg * Math.PI) / 180;
    const rawForce = (spec.baseKnockback + defender.damagePercent * spec.knockbackScaling * 1.45) / defender.def.weight;
    const launchSpeed = clamp(rawForce, 210, 1340);

    defender.vx = Math.cos(launchAngleRad) * launchSpeed * attacker.facing;
    defender.vy = -Math.sin(launchAngleRad) * launchSpeed;
    defender.onGround = false;
    defender.groundPlatformId = null;
    defender.activeAttack = null;
    defender.hitFlashTimer = 0.16;
    defender.lastHitBy = attacker.side;
    defender.lastHitTimer = 4.0;

    if (isSpecial || launchSpeed >= 540) {
      defender.state = 'tumble';
      defender.stateTime = 0;
      defender.stateDuration = clamp(0.28 + launchSpeed / 1950, 0.3, 0.72);
      defender.spinSpeed = attacker.facing * clamp(launchSpeed / 58, 9, 20);
    } else {
      defender.state = 'hit';
      defender.stateTime = 0;
      defender.stateDuration = clamp(0.16 + defender.damagePercent / 900, 0.16, 0.34);
    }

    attacker.comboCount += 1;
    attacker.comboResetTimer = 1.85;
    attacker.special = Math.min(100, attacker.special + (isSpecial ? 0 : 12));
    defender.special = Math.min(100, defender.special + 8);

    attacker.stats.hitsLanded += 1;
    attacker.stats.damageDealt += dmgAdded;
    attacker.stats.maxCombo = Math.max(attacker.stats.maxCombo, attacker.comboCount);

    const heavy = isSpecial || launchSpeed >= 640;
    room.hitstopTimer = heavy ? 0.075 : 0.038;
    room.pendingEvents.push(
      { kind: 'shake', strength: heavy ? 13 : 5.5, duration: heavy ? 0.28 : 0.12 },
      {
        kind: 'burst',
        x: (attacker.x + defender.x) * 0.5,
        y: defender.y - 58,
        count: heavy ? 20 : 11,
        color: heavy ? '#FDE047' : '#FFFFFF',
        shape: heavy ? 'star' : 'spark',
        speed: heavy ? 420 : 250,
      },
      {
        kind: 'text',
        x: defender.x,
        y: defender.y - 110,
        text: `+${dmgAdded}%`,
        color: defender.damagePercent >= 120 ? '#F87171' : defender.damagePercent >= 70 ? '#FDBA74' : '#FFFFFF',
        stroke: '#1C130C',
        size: heavy ? 30 : 22,
      },
      { kind: 'sfx', sound: heavy ? 'heavy_hit' : 'hit', damagePercent: defender.damagePercent },
    );
    if (attacker.comboCount >= 3) {
      room.pendingEvents.push({
        kind: 'text',
        x: attacker.x,
        y: attacker.y - 135,
        text: `קומבו x${attacker.comboCount}!`,
        color: '#FDE047',
        stroke: '#451A03',
        size: 25,
      });
    }
    return true;
  }

  private resolvePushboxes(a: ServerFighter, b: ServerFighter): void {
    if (a.state === 'respawn' || b.state === 'respawn') return;
    if (a.state === 'dodge' || b.state === 'dodge') return;
    if (a.state === 'tumble' || b.state === 'tumble') return;
    const dx = b.x - a.x;
    const dy = Math.abs(b.y - a.y);
    const minDist = 42;
    if (dy < 72 && Math.abs(dx) < minDist) {
      const push = (minDist - Math.abs(dx)) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
    }
  }

  private checkBlastZone(room: ArenaRoom, f: ServerFighter, other: ServerFighter): boolean {
    const s = room.stage;
    let edge: 'left' | 'right' | 'top' | 'bottom' | null = null;
    if (f.x < s.blastLeft) edge = 'left';
    else if (f.x > s.blastRight) edge = 'right';
    else if (f.y < s.blastTop) edge = 'top';
    else if (f.y > s.blastBottom) edge = 'bottom';
    if (!edge) return false;

    const px = clamp(f.x, 40, 1240);
    const py = clamp(f.y, 40, 680);
    f.stocks = Math.max(0, f.stocks - 1);
    f.stats.stocksLeft = f.stocks;
    other.kos += 1;
    other.stats.kos = other.kos;

    room.bannerText = `העפה! (${other.username})`;
    room.bannerTone = other.side === 'a' ? 'gold' : 'red';
    room.bannerTimer = 1.2;

    room.pendingEvents.push(
      { kind: 'blast', edge, x: px, y: py, color: other.def.accentColor },
      { kind: 'burst', x: px, y: py, count: 28, color: '#FDE047', shape: 'star', speed: 460 },
      { kind: 'shake', strength: 16, duration: 0.42 },
      { kind: 'text', x: px, y: py - 30, text: 'KO!', color: '#FDE047', stroke: '#451A03', size: 42 },
      { kind: 'sfx', sound: 'ko' },
    );

    if (f.stocks > 0) {
      f.damagePercent = 0;
      f.weaponId = 'unarmed';
      f.vx = 0;
      f.vy = 0;
      f.x = f.side === 'a' ? room.stage.playerSpawn.x : room.stage.opponentSpawn.x;
      f.y = 190;
      f.state = 'respawn';
      f.stateTime = 0;
      f.respawnTimer = 1.45;
      f.invulnTimer = 2.6;
      f.flipAngle = 0;
      f.spinSpeed = 0;
      f.activeAttack = null;
      f.comboCount = 0;
    } else {
      f.state = 'defeat';
      f.vx = 0;
      f.vy = 0;
    }
    return true;
  }

  private computeScore(stats: ArenaMpPlayerStats, won: boolean, draw: boolean): number {
    const winBonus = won ? 450 : draw ? 180 : 0;
    const stockBonus = stats.stocksLeft * 180;
    const koBonus = stats.kos * 220;
    const combatScore =
      Math.round(stats.damageDealt * 2.0) +
      stats.dodgesSuccess * 45 +
      stats.specialsUsed * 75 +
      stats.weaponsPicked * 35 +
      stats.maxCombo * 55;
    return Math.max(0, combatScore + winBonus + stockBonus + koBonus);
  }

  private finishRoom(
    room: ArenaRoom,
    winnerSide: ArenaMpSide | 'draw',
    reason: 'ko' | 'timeout' | 'forfeit' | 'disconnect',
    banner: string,
  ): void {
    if (room.settled) return;
    room.settled = true;
    room.status = 'finished';
    room.winnerSide = winnerSide;
    room.winReason = reason;
    room.bannerText = banner;
    room.bannerTone = winnerSide === 'draw' ? 'cyan' : 'gold';
    room.disconnectedUid = null;
    if (room.disconnectTimer) {
      clearTimeout(room.disconnectTimer);
      room.disconnectTimer = null;
    }

    if (room.fighterA && room.fighterB) {
      room.fighterA.stats.stocksLeft = room.fighterA.stocks;
      room.fighterA.stats.kos = room.fighterA.kos;
      room.fighterB.stats.stocksLeft = room.fighterB.stocks;
      room.fighterB.stats.kos = room.fighterB.kos;

      room.fighterA.stats.score = this.computeScore(room.fighterA.stats, winnerSide === 'a', winnerSide === 'draw');
      room.fighterB.stats.score = this.computeScore(room.fighterB.stats, winnerSide === 'b', winnerSide === 'draw');

      room.fighterA.state = winnerSide === 'a' ? 'victory' : 'defeat';
      room.fighterB.state = winnerSide === 'b' ? 'victory' : 'defeat';

      // Settle persistent rewards in SQLite for both real players
      this.settleOnlineRewards(room, room.fighterA, winnerSide === 'a' ? 'win' : winnerSide === 'draw' ? 'draw' : 'loss');
      this.settleOnlineRewards(room, room.fighterB, winnerSide === 'b' ? 'win' : winnerSide === 'draw' ? 'draw' : 'loss');
    }

    room.playerA.ready = false;
    room.playerA.rematch = false;
    if (room.playerB) {
      room.playerB.ready = false;
      room.playerB.rematch = false;
    }

    this.emitRoomState(room);
    this.destroyRoomSoon(room, 120_000);
    this.maybeStopSimLoop();
  }

  private settleOnlineRewards(room: ArenaRoom, fighter: ServerFighter, outcome: 'win' | 'loss' | 'draw'): void {
    const coinsEarned = outcome === 'win' ? 140 : outcome === 'draw' ? 70 : 40;
    const xpEarned = outcome === 'win' ? 85 : outcome === 'draw' ? 50 : 30;
    fighter.stats.coinsAwarded = coinsEarned;
    const now = Date.now();
    try {
      withTransaction(() => {
        const userRow = db.prepare('SELECT coins, xp, level FROM users WHERE uid = ?').get(fighter.uid) as
          | { coins: number; xp: number; level: number }
          | undefined;
        if (!userRow) return;
        const nextCoins = Number(userRow.coins) + coinsEarned;
        db.prepare('UPDATE users SET coins = ?, total_earned = total_earned + ?, xp = xp + ?, updated_at = ? WHERE uid = ?').run(
          nextCoins,
          coinsEarned,
          xpEarned,
          now,
          fighter.uid,
        );
        db.prepare(
          'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(
          makeId('atx'),
          fighter.uid,
          'mission',
          coinsEarned,
          nextCoins,
          `אלוף הזירה אונליין · ${outcome === 'win' ? 'ניצחון' : outcome === 'draw' ? 'תיקו' : 'השתתפות'}`,
          `arena_mp_${room.roomId}_${fighter.side}`,
          now,
        );

        const prev = db.prepare('SELECT wins, losses, best_score, total_matches, skill_xp FROM arena_champion_progress WHERE user_id = ?').get(fighter.uid) as
          | { wins: number; losses: number; best_score: number; total_matches: number; skill_xp: number }
          | undefined;
        const wins = Number(prev?.wins || 0) + (outcome === 'win' ? 1 : 0);
        const losses = Number(prev?.losses || 0) + (outcome === 'loss' ? 1 : 0);
        const bestScore = Math.max(Number(prev?.best_score || 0), fighter.stats.score);
        const totalMatches = Number(prev?.total_matches || 0) + 1;
        const skillXp = Number(prev?.skill_xp || 0) + xpEarned;
        db.prepare(
          `INSERT INTO arena_champion_progress (user_id, wins, losses, best_score, total_matches, skill_xp, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             wins = excluded.wins,
             losses = excluded.losses,
             best_score = excluded.best_score,
             total_matches = excluded.total_matches,
             skill_xp = excluded.skill_xp,
             updated_at = excluded.updated_at`,
        ).run(fighter.uid, wins, losses, bestScore, totalMatches, skillXp, now);
      });
    } catch (err) {
      console.error('[ArenaMP] Failed settling rewards:', err);
    }
  }

  private serializeFighter(f: ServerFighter): ArenaMpFighterSnapshot {
    return {
      side: f.side,
      uid: f.uid,
      username: f.username,
      heroId: f.def.id,
      x: Math.round(f.x * 10) / 10,
      y: Math.round(f.y * 10) / 10,
      vx: Math.round(f.vx * 10) / 10,
      vy: Math.round(f.vy * 10) / 10,
      facing: f.facing,
      damagePercent: Math.round(f.damagePercent),
      stocks: f.stocks,
      kos: f.kos,
      special: Math.round(clamp(f.special, 0, 100)),
      weaponId: f.weaponId,
      state: f.state,
      stateTime: Math.round(f.stateTime * 1000) / 1000,
      stateDuration: Math.round(f.stateDuration * 1000) / 1000,
      onGround: f.onGround,
      wallSlideDir: f.wallSlideDir,
      flipAngle: Math.round(f.flipAngle * 100) / 100,
      invulnTimer: Math.round(f.invulnTimer * 100) / 100,
      hitFlashTimer: Math.round(f.hitFlashTimer * 100) / 100,
      pickupPopTimer: Math.round(f.pickupPopTimer * 100) / 100,
      comboCount: f.comboCount,
      activeAttack: f.activeAttack
        ? {
            weaponId: f.activeAttack.weaponId,
            direction: f.activeAttack.direction,
            isSpecial: f.activeAttack.isSpecial,
            startup: f.activeAttack.spec.startup,
            active: f.activeAttack.spec.active,
          }
        : null,
    };
  }

  private serializeDrops(drops: ServerWeaponDrop[]): ArenaMpWeaponDropSnapshot[] {
    return drops.map((d) => ({
      id: d.id,
      weaponId: d.weaponId,
      x: Math.round(d.x * 10) / 10,
      y: Math.round(d.y * 10) / 10,
      landed: d.landed,
      bobPhase: Math.round(d.bobPhase * 100) / 100,
      spawnAnim: Math.round(d.spawnAnim * 100) / 100,
    }));
  }

  private buildRoomSnapshot(room: ArenaRoom): ArenaMpRoomSnapshot {
    const fighters: ArenaMpFighterSnapshot[] = [];
    if (room.fighterA) fighters.push(this.serializeFighter(room.fighterA));
    if (room.fighterB) fighters.push(this.serializeFighter(room.fighterB));
    const graceSec =
      room.disconnectedUid && room.disconnectDeadlineMs > 0
        ? Math.max(0, Math.ceil((room.disconnectDeadlineMs - Date.now()) / 1000))
        : 0;
    return {
      roomId: room.roomId,
      code: room.code,
      mode: room.mode,
      status: room.status,
      stageId: room.stage.id,
      hostUid: room.hostUid,
      playerA: { ...room.playerA },
      playerB: room.playerB ? { ...room.playerB } : null,
      countdownSec: Math.max(0, Math.ceil(room.countdownRemaining)),
      roundTimeSec: Math.max(0, Math.ceil(room.roundTimeRemaining)),
      maxRoundTimeSec: ARENA_ROUND_SECONDS,
      bannerText: room.bannerText,
      bannerTone: room.bannerTone,
      winnerSide: room.winnerSide,
      winReason: room.winReason,
      disconnectedUid: room.disconnectedUid,
      disconnectGraceSec: graceSec,
      elapsedSec: Math.round(room.elapsedSec),
      statsA: room.fighterA ? { ...room.fighterA.stats } : emptyStats(),
      statsB: room.fighterB ? { ...room.fighterB.stats } : emptyStats(),
      tick: room.tick,
      fighters,
      drops: this.serializeDrops(room.weaponDrops),
      hitstopTimer: room.hitstopTimer,
      specialFlashTimer: room.specialFlashTimer,
    };
  }

  private emitRoomState(room: ArenaRoom): void {
    const snap = this.buildRoomSnapshot(room);
    this.sendToUser(room.playerA.uid, 'arena:room_state', snap);
    if (room.playerB) {
      this.sendToUser(room.playerB.uid, 'arena:room_state', snap);
    }
  }

  private broadcastFrame(room: ArenaRoom): void {
    if (!room.playerB || !room.fighterA || !room.fighterB) return;
    const events = room.pendingEvents.splice(0, room.pendingEvents.length);
    const payload = {
      roomId: room.roomId,
      tick: room.tick,
      roundTimeSec: Math.max(0, Math.ceil(room.roundTimeRemaining)),
      bannerText: room.bannerText,
      bannerTone: room.bannerTone,
      hitstopTimer: room.hitstopTimer,
      specialFlashTimer: room.specialFlashTimer,
      fighters: [this.serializeFighter(room.fighterA), this.serializeFighter(room.fighterB)],
      drops: this.serializeDrops(room.weaponDrops),
      events,
    };
    this.sendToUser(room.playerA.uid, 'arena:frame', payload);
    this.sendToUser(room.playerB.uid, 'arena:frame', payload);
  }
}

export const arenaMultiplayerHub = new ArenaMultiplayerHub();
