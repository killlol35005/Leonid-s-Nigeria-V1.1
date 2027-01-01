import crypto from 'node:crypto';
import { db, withTransaction } from './db';
import { makeId } from './security';
import type { ClothingTransform } from '../src/data/worldCatalog';
import {
  BOMB_IT_MAX_PLAYERS,
  BOMB_IT_MODE_IDS,
  BOMB_IT_SLOT_ACCENTS,
  BOT_PRESETS,
  EMPTY_BOMB_IT_INPUT,
  createBombItAppearanceFromUser,
  getBombItReward,
  type BombItAppearance,
  type BombItBotDifficulty,
  type BombItGameMode,
  type BombItLobbyMember,
  type BombItLobbySnapshot,
  type BombItMapId,
  type BombItPlayerInput,
  type BombItRewardPayload,
  type BombItSimState,
} from '../src/game/bombIt/types';
import {
  computeBotInput,
  computeModePlacements,
  createBombItMatch,
  serializeBombItSnapshot,
  stepBombItSim,
  type CreateFighterSpec,
} from '../src/game/bombIt/simulation';
import { BOMB_IT_MAP_IDS, pickRandomMapId } from '../src/game/bombIt/maps';

const TICK_MS = 50; // 20 Hz server-authoritative simulation tick
const DISCONNECT_GRACE_MS = 8_000;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LEN = 5;

function generateRoomCode(): string {
  const bytes = crypto.randomBytes(ROOM_CODE_LEN);
  let out = '';
  for (let i = 0; i < ROOM_CODE_LEN; i += 1) {
    out += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

function loadUserClothingTransforms(uid: string): Record<string, ClothingTransform> {
  const out: Record<string, ClothingTransform> = {};
  try {
    const rows = db
      .prepare(
        `SELECT item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
         FROM user_clothing_transforms
         WHERE user_id = ?`,
      )
      .all(uid) as Array<Record<string, unknown>>;
    for (const r of rows) {
      const itemId = String(r.item_id);
      const layer =
        r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? r.layer : 'front';
      out[itemId] = {
        itemId,
        offsetX: Number(r.offset_x || 0),
        offsetY: Number(r.offset_y || 0),
        width: Number(r.width),
        height: Number(r.height),
        scale: Number(r.scale || 1),
        rotation: Number(r.rotation || 0),
        layer,
        order: Number(r.display_order || 0),
        updatedAt: Number(r.updated_at || 0),
      };
    }
  } catch {
    // Table optional during early boot
  }
  return out;
}

function loadPlayerAppearance(uid: string): { username: string; appearance: BombItAppearance } | null {
  const row = db
    .prepare(
      `SELECT uid, username, level,
              avatar_color, avatar_hat, avatar_outfit, avatar_shirt, avatar_pants,
              avatar_shoes, avatar_glasses, avatar_costume, avatar_accessory,
              avatar_species, avatar_eye_color, avatar_eyes, avatar_expression
       FROM users WHERE uid = ?`,
    )
    .get(uid) as
    | {
        uid: string;
        username: string;
        level: number;
        avatar_color: string;
        avatar_hat: string;
        avatar_outfit: string;
        avatar_shirt?: string;
        avatar_pants?: string;
        avatar_shoes?: string;
        avatar_glasses?: string;
        avatar_costume?: string;
        avatar_accessory: string;
        avatar_species: string;
        avatar_eye_color: string;
        avatar_eyes: string;
        avatar_expression: string;
      }
    | undefined;
  if (!row) return null;

  return {
    username: row.username,
    appearance: createBombItAppearanceFromUser({
      level: Number(row.level || 1),
      avatarSpecies: row.avatar_species,
      avatarColor: row.avatar_color,
      avatarEyeColor: row.avatar_eye_color,
      avatarEyes: row.avatar_eyes,
      avatarExpression: row.avatar_expression,
      avatarHat: row.avatar_hat,
      avatarOutfit: row.avatar_outfit,
      avatarShirt: row.avatar_shirt,
      avatarPants: row.avatar_pants,
      avatarShoes: row.avatar_shoes,
      avatarGlasses: row.avatar_glasses,
      avatarCostume: row.avatar_costume,
      avatarAccessory: row.avatar_accessory,
      personalTransforms: loadUserClothingTransforms(uid),
    }),
  };
}

interface BombItQueuedUser {
  uid: string;
  username: string;
  appearance: BombItAppearance;
  joinedAt: number;
}

interface BombItRoomMember {
  slot: number;
  uid: string;
  username: string;
  isReady: boolean;
  isBot: boolean;
  botDifficulty?: BombItBotDifficulty;
  accent: string;
  appearance: BombItAppearance;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
  input: BombItPlayerInput;
  pendingBomb: boolean;
  pendingPunch: boolean;
  pendingKick: boolean;
}

interface BombItRoom {
  roomId: string;
  code: string;
  isPrivate: boolean;
  hostUid: string;
  fillBots: boolean;
  mode: BombItGameMode;
  selectedMapId?: BombItMapId;
  status: 'waiting' | 'loading' | 'playing' | 'finished';
  members: BombItRoomMember[];
  sim: BombItSimState | null;
  settledMatchId: string | null;
  lastTickAt: number;
  rematchReady: Set<string>;
}

type SendFn = (uid: string, event: string, payload: unknown) => void;
type IsOnlineFn = (uid: string) => boolean;

class BombItMultiplayerHub {
  private sendToUser: SendFn = () => {};
  private isOnline: IsOnlineFn = () => false;

  private queue: BombItQueuedUser[] = [];
  private rooms = new Map<string, BombItRoom>();
  private codeToRoomId = new Map<string, string>();
  private userToRoomId = new Map<string, string>();
  private tickTimer: NodeJS.Timeout | null = null;
  private queueStartTimer: NodeJS.Timeout | null = null;

  public bindTransport(sendToUser: SendFn, isOnline: IsOnlineFn): void {
    this.sendToUser = sendToUser;
    this.isOnline = isOnline;
  }

  public handleSocketConnect(uid: string): void {
    const roomId = this.userToRoomId.get(uid);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) {
      this.userToRoomId.delete(uid);
      return;
    }
    const member = room.members.find((m) => m.uid === uid && !m.isBot);
    if (member) {
      member.connected = true;
      if (member.disconnectTimer) {
        clearTimeout(member.disconnectTimer);
        member.disconnectTimer = null;
      }
      this.sendLobbyToRoom(room);
      if (room.sim) {
        this.sendToUser(uid, 'bombit:state', serializeBombItSnapshot(room.sim));
      }
    }
  }

  public handleSocketDisconnect(uid: string): void {
    const hadQueue = this.queue.some((q) => q.uid === uid);
    if (hadQueue) {
      this.queue = this.queue.filter((q) => q.uid !== uid);
      this.broadcastQueueStatus();
    }

    const roomId = this.userToRoomId.get(uid);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room) {
      this.userToRoomId.delete(uid);
      return;
    }
    const member = room.members.find((m) => m.uid === uid && !m.isBot);
    if (!member) return;

    if (room.status === 'waiting') {
      this.removeMemberFromRoom(room, uid, false);
      return;
    }

    member.connected = false;
    member.input = { ...EMPTY_BOMB_IT_INPUT };
    if (member.disconnectTimer) clearTimeout(member.disconnectTimer);
    member.disconnectTimer = setTimeout(() => {
      member.disconnectTimer = null;
      if (!this.isOnline(uid) && room.sim && room.status !== 'finished') {
        const fighter = room.sim.fighters.find((f) => f.id === uid && f.alive);
        if (fighter) {
          const aliveCountBefore = room.sim.fighters.filter((f) => f.alive).length;
          fighter.alive = false;
          fighter.moving = false;
          fighter.action = 'hit';
          fighter.eliminatedAt = room.sim.elapsedMs;
          fighter.placement = aliveCountBefore;
          this.checkMatchEndFromDisconnect(room);
        }
      }
    }, DISCONNECT_GRACE_MS);
  }

  private checkMatchEndFromDisconnect(room: BombItRoom): void {
    if (!room.sim || room.sim.phase === 'finished') return;
    const alive = room.sim.fighters.filter((f) => f.alive);
    if (alive.length <= 1) {
      room.sim.phase = 'finished';
      room.sim.finishedAt = room.sim.elapsedMs;
      if (alive.length === 1) {
        alive[0].placement = 1;
        alive[0].action = 'win';
        room.sim.winnerSlot = alive[0].slot;
        room.sim.isDraw = false;
      } else {
        room.sim.winnerSlot = null;
        room.sim.isDraw = true;
      }
      this.onMatchFinished(room);
    }
  }

  public handleMessage(uid: string, _username: string, msg: Record<string, unknown>): void {
    const action = typeof msg.action === 'string' ? msg.action : '';

    if (action === 'bombit:queue_join') {
      this.joinQueue(uid);
    } else if (action === 'bombit:queue_leave') {
      this.leaveQueue(uid);
    } else if (action === 'bombit:create_room') {
      const fillBots = msg.fillBots !== false;
      const requestedMode = typeof msg.mode === 'string' && BOMB_IT_MODE_IDS.includes(msg.mode as BombItGameMode)
        ? (msg.mode as BombItGameMode)
        : 'arcade';
      const requestedMap = typeof msg.mapId === 'string' && BOMB_IT_MAP_IDS.includes(msg.mapId as BombItMapId)
        ? (msg.mapId as BombItMapId)
        : undefined;
      this.createRoom(uid, true, fillBots, requestedMode, requestedMap);
    } else if (action === 'bombit:join_room') {
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      this.joinRoomByCode(uid, code);
    } else if (action === 'bombit:leave_room') {
      this.leaveCurrentRoom(uid);
    } else if (action === 'bombit:set_ready') {
      this.setReady(uid, Boolean(msg.ready));
    } else if (action === 'bombit:set_fill_bots') {
      this.setFillBots(uid, Boolean(msg.fillBots));
    } else if (action === 'bombit:set_mode') {
      this.setMode(uid, msg.mode);
    } else if (action === 'bombit:set_map') {
      this.setMap(uid, msg.mapId);
    } else if (action === 'bombit:start_room') {
      this.tryStartRoomByHost(uid);
    } else if (action === 'bombit:input') {
      this.applyInput(uid, msg);
    } else if (action === 'bombit:rematch') {
      this.handleRematch(uid);
    } else if (action === 'bombit:sync') {
      this.syncUser(uid);
    }
  }

  private broadcastQueueStatus(): void {
    const count = this.queue.length;
    for (const q of this.queue) {
      this.sendToUser(q.uid, 'bombit:queue', {
        inQueue: true,
        count,
        target: BOMB_IT_MAX_PLAYERS,
      });
    }
  }

  private joinQueue(uid: string): void {
    const existingRoom = this.userToRoomId.get(uid);
    if (existingRoom) {
      this.leaveCurrentRoom(uid);
    }

    const profile = loadPlayerAppearance(uid);
    if (!profile) {
      this.sendToUser(uid, 'bombit:error', { error: 'לא ניתן לטעון את פרטי השחקן.' });
      return;
    }

    this.queue = this.queue.filter((q) => q.uid !== uid && this.isOnline(q.uid));
    this.queue.push({
      uid,
      username: profile.username,
      appearance: profile.appearance,
      joinedAt: Date.now(),
    });
    this.broadcastQueueStatus();

    // Auto-start immediately when 4 real players are queued
    if (this.queue.length >= BOMB_IT_MAX_PLAYERS) {
      this.flushQueueToRoom(false);
      return;
    }

    // If 2+ real players wait 6 seconds, auto-launch with them (keeping bots toggleable/disabled cleanly)
    if (this.queue.length >= 2 && !this.queueStartTimer) {
      this.queueStartTimer = setTimeout(() => {
        this.queueStartTimer = null;
        this.queue = this.queue.filter((q) => this.isOnline(q.uid));
        if (this.queue.length >= 2) {
          this.flushQueueToRoom(true);
        } else {
          this.broadcastQueueStatus();
        }
      }, 6000);
    }
  }

  private leaveQueue(uid: string): void {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => q.uid !== uid);
    if (this.queue.length < 2 && this.queueStartTimer) {
      clearTimeout(this.queueStartTimer);
      this.queueStartTimer = null;
    }
    this.sendToUser(uid, 'bombit:queue', {
      inQueue: false,
      count: this.queue.length,
      target: BOMB_IT_MAX_PLAYERS,
    });
    if (this.queue.length !== before) {
      this.broadcastQueueStatus();
    }
  }

  private flushQueueToRoom(fillRemainingWithBots: boolean): void {
    if (this.queueStartTimer) {
      clearTimeout(this.queueStartTimer);
      this.queueStartTimer = null;
    }
    this.queue = this.queue.filter((q) => this.isOnline(q.uid));
    const batch = this.queue.splice(0, BOMB_IT_MAX_PLAYERS);
    if (batch.length < 2) {
      // Put back if someone disconnected right before launch
      this.queue.unshift(...batch);
      this.broadcastQueueStatus();
      return;
    }

    const roomId = makeId('brm');
    let code = generateRoomCode();
    while (this.codeToRoomId.has(code)) code = generateRoomCode();

    const members: BombItRoomMember[] = batch.map((q, idx) => ({
      slot: idx,
      uid: q.uid,
      username: q.username,
      isReady: true,
      isBot: false,
      accent: BOMB_IT_SLOT_ACCENTS[idx % BOMB_IT_SLOT_ACCENTS.length],
      appearance: q.appearance,
      connected: true,
      disconnectTimer: null,
      input: { ...EMPTY_BOMB_IT_INPUT },
      pendingBomb: false,
      pendingPunch: false,
      pendingKick: false,
    }));

    const room: BombItRoom = {
      roomId,
      code,
      isPrivate: false,
      hostUid: members[0].uid,
      fillBots: fillRemainingWithBots,
      mode: 'arcade',
      status: 'waiting',
      members,
      sim: null,
      settledMatchId: null,
      lastTickAt: Date.now(),
      rematchReady: new Set(),
    };

    this.rooms.set(roomId, room);
    this.codeToRoomId.set(code, roomId);
    for (const m of members) {
      this.userToRoomId.set(m.uid, roomId);
      this.sendToUser(m.uid, 'bombit:queue', {
        inQueue: false,
        count: this.queue.length,
        target: BOMB_IT_MAX_PLAYERS,
      });
    }

    this.broadcastQueueStatus();
    this.startMatchInRoom(room);
  }

  private createRoom(
    uid: string,
    isPrivate: boolean,
    fillBots: boolean,
    mode: BombItGameMode = 'arcade',
    selectedMapId?: BombItMapId,
  ): void {
    this.leaveQueue(uid);
    if (this.userToRoomId.has(uid)) {
      this.leaveCurrentRoom(uid);
    }

    const profile = loadPlayerAppearance(uid);
    if (!profile) {
      this.sendToUser(uid, 'bombit:error', { error: 'לא ניתן לטעון את פרטי השחקן.' });
      return;
    }

    const roomId = makeId('brm');
    let code = generateRoomCode();
    while (this.codeToRoomId.has(code)) code = generateRoomCode();

    const hostMember: BombItRoomMember = {
      slot: 0,
      uid,
      username: profile.username,
      isReady: true,
      isBot: false,
      accent: BOMB_IT_SLOT_ACCENTS[0],
      appearance: profile.appearance,
      connected: true,
      disconnectTimer: null,
      input: { ...EMPTY_BOMB_IT_INPUT },
      pendingBomb: false,
      pendingPunch: false,
      pendingKick: false,
    };

    const room: BombItRoom = {
      roomId,
      code,
      isPrivate,
      hostUid: uid,
      fillBots,
      mode,
      selectedMapId,
      status: 'waiting',
      members: [hostMember],
      sim: null,
      settledMatchId: null,
      lastTickAt: Date.now(),
      rematchReady: new Set(),
    };

    this.rooms.set(roomId, room);
    this.codeToRoomId.set(code, roomId);
    this.userToRoomId.set(uid, roomId);
    this.sendLobbyToRoom(room);
  }

  private joinRoomByCode(uid: string, rawCode: string): void {
    const code = rawCode.replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (code.length < 4 || code.length > 6) {
      this.sendToUser(uid, 'bombit:error', { error: 'יש להזין קוד חדר תקין.' });
      return;
    }
    const roomId = this.codeToRoomId.get(code);
    if (!roomId) {
      this.sendToUser(uid, 'bombit:error', { error: 'לא נמצא חדר עם הקוד שהוזן.' });
      return;
    }
    const room = this.rooms.get(roomId);
    if (!room) {
      this.codeToRoomId.delete(code);
      this.sendToUser(uid, 'bombit:error', { error: 'החדר כבר לא פעיל.' });
      return;
    }
    if (room.members.some((m) => m.uid === uid)) {
      this.sendLobbyToRoom(room);
      return;
    }
    if (room.status !== 'waiting') {
      this.sendToUser(uid, 'bombit:error', { error: 'הקרב בחדר זה כבר התחיל.' });
      return;
    }
    const humanMembers = room.members.filter((m) => !m.isBot);
    if (humanMembers.length >= BOMB_IT_MAX_PLAYERS) {
      this.sendToUser(uid, 'bombit:error', { error: 'החדר מלא (4/4 שחקנים).' });
      return;
    }

    this.leaveQueue(uid);
    if (this.userToRoomId.has(uid)) {
      this.leaveCurrentRoom(uid);
    }

    const profile = loadPlayerAppearance(uid);
    if (!profile) {
      this.sendToUser(uid, 'bombit:error', { error: 'לא ניתן לטעון את פרטי השחקן.' });
      return;
    }

    const usedSlots = new Set(room.members.filter((m) => !m.isBot).map((m) => m.slot));
    let slot = 0;
    while (usedSlots.has(slot) && slot < BOMB_IT_MAX_PLAYERS) slot += 1;

    room.members.push({
      slot,
      uid,
      username: profile.username,
      isReady: false,
      isBot: false,
      accent: BOMB_IT_SLOT_ACCENTS[slot % BOMB_IT_SLOT_ACCENTS.length],
      appearance: profile.appearance,
      connected: true,
      disconnectTimer: null,
      input: { ...EMPTY_BOMB_IT_INPUT },
      pendingBomb: false,
      pendingPunch: false,
      pendingKick: false,
    });
    room.members.sort((a, b) => a.slot - b.slot);
    this.userToRoomId.set(uid, roomId);
    this.sendLobbyToRoom(room);
  }

  private leaveCurrentRoom(uid: string): void {
    const roomId = this.userToRoomId.get(uid);
    if (!roomId) {
      this.sendToUser(uid, 'bombit:lobby', null);
      this.sendToUser(uid, 'bombit:left', {});
      return;
    }
    const room = this.rooms.get(roomId);
    if (!room) {
      this.userToRoomId.delete(uid);
      this.sendToUser(uid, 'bombit:lobby', null);
      this.sendToUser(uid, 'bombit:left', {});
      return;
    }
    this.removeMemberFromRoom(room, uid, true);
  }

  private removeMemberFromRoom(room: BombItRoom, uid: string, notifySelf: boolean): void {
    const member = room.members.find((m) => m.uid === uid && !m.isBot);
    if (member?.disconnectTimer) {
      clearTimeout(member.disconnectTimer);
      member.disconnectTimer = null;
    }
    this.userToRoomId.delete(uid);
    room.rematchReady.delete(uid);

    if (notifySelf) {
      this.sendToUser(uid, 'bombit:lobby', null);
      this.sendToUser(uid, 'bombit:left', {});
    }

    if (room.status === 'waiting' || room.status === 'finished') {
      room.members = room.members.filter((m) => !(m.uid === uid && !m.isBot));
      const humansLeft = room.members.filter((m) => !m.isBot);
      if (humansLeft.length === 0) {
        this.destroyRoom(room);
        return;
      }
      if (room.hostUid === uid) {
        room.hostUid = humansLeft[0].uid;
        humansLeft[0].isReady = true;
      }
      this.sendLobbyToRoom(room);
    } else if (room.sim) {
      // Mid-match leave: eliminate leaving fighter cleanly and remove from active room members
      const fighter = room.sim.fighters.find((f) => f.id === uid && f.alive);
      if (fighter) {
        const aliveBefore = room.sim.fighters.filter((f) => f.alive).length;
        fighter.alive = false;
        fighter.moving = false;
        fighter.action = 'hit';
        fighter.eliminatedAt = room.sim.elapsedMs;
        fighter.placement = aliveBefore;
      }
      room.members = room.members.filter((m) => !(m.uid === uid && !m.isBot));
      const humansLeft = room.members.filter((m) => !m.isBot && this.userToRoomId.get(m.uid) === room.roomId);
      if (humansLeft.length === 0) {
        this.destroyRoom(room);
        return;
      }
      if (room.hostUid === uid) {
        room.hostUid = humansLeft[0].uid;
        humansLeft[0].isReady = true;
      }
      if (fighter) {
        this.checkMatchEndFromDisconnect(room);
      }
      if (this.rooms.has(room.roomId)) {
        this.sendLobbyToRoom(room);
      }
    }
  }

  private destroyRoom(room: BombItRoom): void {
    for (const m of room.members) {
      if (m.disconnectTimer) {
        clearTimeout(m.disconnectTimer);
        m.disconnectTimer = null;
      }
      if (!m.isBot && this.userToRoomId.get(m.uid) === room.roomId) {
        this.userToRoomId.delete(m.uid);
      }
    }
    this.codeToRoomId.delete(room.code);
    this.rooms.delete(room.roomId);
    this.maybeStopTickLoop();
  }

  private setReady(uid: string, ready: boolean): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'waiting') return;
    const member = room.members.find((m) => m.uid === uid && !m.isBot);
    if (!member) return;
    member.isReady = member.uid === room.hostUid ? true : ready;
    this.sendLobbyToRoom(room);
  }

  private setFillBots(uid: string, fillBots: boolean): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'waiting' || room.hostUid !== uid) return;
    room.fillBots = fillBots;
    this.sendLobbyToRoom(room);
  }

  private setMode(uid: string, rawMode: unknown): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'waiting' || room.hostUid !== uid) return;
    if (typeof rawMode === 'string' && BOMB_IT_MODE_IDS.includes(rawMode as BombItGameMode)) {
      room.mode = rawMode as BombItGameMode;
      this.sendLobbyToRoom(room);
    }
  }

  private setMap(uid: string, rawMap: unknown): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'waiting' || room.hostUid !== uid) return;
    if (!rawMap || rawMap === 'random') {
      room.selectedMapId = undefined;
      this.sendLobbyToRoom(room);
    } else if (typeof rawMap === 'string' && BOMB_IT_MAP_IDS.includes(rawMap as BombItMapId)) {
      room.selectedMapId = rawMap as BombItMapId;
      this.sendLobbyToRoom(room);
    }
  }

  private tryStartRoomByHost(uid: string): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'waiting') return;
    if (room.hostUid !== uid) {
      this.sendToUser(uid, 'bombit:error', { error: 'רק מארח החדר יכול להתחיל את הקרב.' });
      return;
    }
    const humans = room.members.filter((m) => !m.isBot);
    if (humans.length < 2 && !room.fillBots) {
      this.sendToUser(uid, 'bombit:error', { error: 'דרושים לפחות 2 שחקנים או הפעלת מילוי בוטים.' });
      return;
    }
    const unready = humans.some((m) => m.uid !== room.hostUid && !m.isReady);
    if (unready) {
      this.sendToUser(uid, 'bombit:error', { error: 'לא כל השחקנים סימנו שהם מוכנים.' });
      return;
    }
    this.startMatchInRoom(room);
  }

  private startMatchInRoom(room: BombItRoom): void {
    // Strip old bot placeholders, then optionally fill open slots with balanced AI bots
    room.members = room.members.filter((m) => !m.isBot);
    room.rematchReady.clear();

    const fighterSpecs: CreateFighterSpec[] = [];
    const usedSlots = new Set<number>();

    for (const m of room.members) {
      m.input = { ...EMPTY_BOMB_IT_INPUT };
      m.pendingBomb = false;
      m.pendingPunch = false;
      m.pendingKick = false;
      usedSlots.add(m.slot);
      fighterSpecs.push({
        slot: m.slot,
        id: m.uid,
        username: m.username,
        isBot: false,
        appearance: m.appearance,
      });
    }

    if (room.fillBots) {
      let botIdx = 0;
      for (let slot = 0; slot < BOMB_IT_MAX_PLAYERS; slot += 1) {
        if (usedSlots.has(slot)) continue;
        const preset = BOT_PRESETS[botIdx % BOT_PRESETS.length];
        botIdx += 1;
        fighterSpecs.push({
          slot,
          id: `bot_${room.roomId}_${slot}`,
          username: preset.name,
          isBot: true,
          botDifficulty: preset.difficulty,
          appearance: preset.appearance,
        });
      }
    }

    fighterSpecs.sort((a, b) => a.slot - b.slot);

    const matchId = makeId('bm');
    const mapId = room.selectedMapId ?? pickRandomMapId();
    room.sim = createBombItMatch(matchId, fighterSpecs, mapId, false, room.mode);
    room.status = 'loading';
    room.settledMatchId = null;
    room.lastTickAt = Date.now();

    this.sendLobbyToRoom(room);
    this.broadcastStateToRoom(room);
    this.ensureTickLoop();
  }

  private handleRematch(uid: string): void {
    const room = this.getRoomForUser(uid);
    if (!room || room.status !== 'finished') return;
    const humans = room.members.filter((m) => !m.isBot);
    if (humans.length === 1 && room.fillBots) {
      this.startMatchInRoom(room);
      return;
    }
    room.status = 'waiting';
    room.sim = null;
    for (const m of humans) {
      m.isReady = m.uid === room.hostUid;
    }
    this.sendLobbyToRoom(room);
  }

  private applyInput(uid: string, msg: Record<string, unknown>): void {
    const room = this.getRoomForUser(uid);
    if (!room || !room.sim || room.status === 'waiting') return;
    const member = room.members.find((m) => m.uid === uid && !m.isBot);
    if (!member) return;

    member.input.up = Boolean(msg.up);
    member.input.down = Boolean(msg.down);
    member.input.left = Boolean(msg.left);
    member.input.right = Boolean(msg.right);
    if (msg.placeBomb) member.pendingBomb = true;
    if (msg.punch) member.pendingPunch = true;
    if (msg.kick) member.pendingKick = true;
  }

  private syncUser(uid: string): void {
    const room = this.getRoomForUser(uid);
    if (!room) {
      this.sendToUser(uid, 'bombit:queue', {
        inQueue: this.queue.some((q) => q.uid === uid),
        count: this.queue.length,
        target: BOMB_IT_MAX_PLAYERS,
      });
      this.sendToUser(uid, 'bombit:lobby', null);
      return;
    }
    this.sendToUser(uid, 'bombit:lobby', this.serializeLobby(room));
    if (room.sim) {
      this.sendToUser(uid, 'bombit:state', serializeBombItSnapshot(room.sim));
    }
  }

  private getRoomForUser(uid: string): BombItRoom | undefined {
    const roomId = this.userToRoomId.get(uid);
    if (!roomId) return undefined;
    return this.rooms.get(roomId);
  }

  private serializeLobby(room: BombItRoom): BombItLobbySnapshot {
    const members: BombItLobbyMember[] = room.members
      .filter((m) => !m.isBot)
      .map((m) => ({
        slot: m.slot,
        uid: m.uid,
        username: m.username,
        isHost: m.uid === room.hostUid,
        isReady: m.isReady,
        isBot: false,
        accent: m.accent,
        appearance: m.appearance,
      }));
    return {
      roomId: room.roomId,
      code: room.code,
      isPrivate: room.isPrivate,
      hostUid: room.hostUid,
      fillBots: room.fillBots,
      status: room.status,
      members,
      mapId: room.selectedMapId ?? room.sim?.mapId,
      mode: room.mode,
    };
  }

  private sendLobbyToRoom(room: BombItRoom): void {
    const snap = this.serializeLobby(room);
    for (const m of room.members) {
      if (!m.isBot && this.userToRoomId.get(m.uid) === room.roomId) {
        this.sendToUser(m.uid, 'bombit:lobby', snap);
      }
    }
  }

  private broadcastStateToRoom(room: BombItRoom): void {
    if (!room.sim) return;
    const snap = serializeBombItSnapshot(room.sim);
    for (const m of room.members) {
      if (!m.isBot && this.userToRoomId.get(m.uid) === room.roomId) {
        this.sendToUser(m.uid, 'bombit:state', snap);
      }
    }
  }

  private ensureTickLoop(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => this.tickAllRooms(), TICK_MS);
  }

  private maybeStopTickLoop(): void {
    let anyActive = false;
    for (const room of this.rooms.values()) {
      if (room.sim && (room.status === 'loading' || room.status === 'playing')) {
        anyActive = true;
        break;
      }
    }
    if (!anyActive && this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private tickAllRooms(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (!room.sim) continue;
      if (room.status !== 'loading' && room.status !== 'playing') continue;

      const dtMs = Math.min(80, Math.max(10, now - room.lastTickAt));
      room.lastTickAt = now;

      const inputsBySlot: Record<number, BombItPlayerInput> = {};
      for (const fighter of room.sim.fighters) {
        if (fighter.isBot) {
          inputsBySlot[fighter.slot] = computeBotInput(room.sim, fighter, dtMs);
        } else {
          const member = room.members.find((m) => m.uid === fighter.id && !m.isBot);
          if (member) {
            inputsBySlot[fighter.slot] = {
              up: member.input.up,
              down: member.input.down,
              left: member.input.left,
              right: member.input.right,
              placeBomb: member.pendingBomb,
              punch: member.pendingPunch,
              kick: member.pendingKick,
            };
            member.pendingBomb = false;
            member.pendingPunch = false;
            member.pendingKick = false;
          } else {
            inputsBySlot[fighter.slot] = EMPTY_BOMB_IT_INPUT;
          }
        }
      }

      stepBombItSim(room.sim, inputsBySlot, dtMs);
      if (room.sim.phase === 'playing' && room.status === 'loading') {
        room.status = 'playing';
      }

      if (room.sim.phase === 'finished') {
        this.onMatchFinished(room);
      } else {
        this.broadcastStateToRoom(room);
      }
    }
    this.maybeStopTickLoop();
  }

  private onMatchFinished(room: BombItRoom): void {
    if (!room.sim) return;
    room.status = 'finished';
    this.broadcastStateToRoom(room);
    this.sendLobbyToRoom(room);

    if (room.settledMatchId === room.sim.matchId) return;
    room.settledMatchId = room.sim.matchId;

    const now = Date.now();
    const modePlacements = computeModePlacements(room.sim);
    for (const fighter of room.sim.fighters) {
      if (fighter.isBot) continue;
      if (!room.members.some((m) => !m.isBot && m.uid === fighter.id)) continue;
      const placement = modePlacements.get(fighter.slot) ?? (fighter.alive ? 1 : fighter.placement ?? 4);
      const isDraw = room.sim.isDraw;
      const reward = getBombItReward(placement, isDraw);
      const refId = `bombit_${room.sim.matchId}_${fighter.id}`;

      let payload: BombItRewardPayload | null = null;
      try {
        payload = withTransaction(() => {
          const existingTx = db
            .prepare('SELECT tx_id FROM transactions WHERE ref_id = ? AND user_id = ?')
            .get(refId, fighter.id) as { tx_id: string } | undefined;
          const userRow = db
            .prepare('SELECT coins, xp, level FROM users WHERE uid = ?')
            .get(fighter.id) as { coins: number; xp: number; level: number } | undefined;
          if (!userRow) return null;

          if (existingTx) {
            return {
              matchId: room.sim!.matchId,
              placement,
              isDraw,
              coinsAwarded: 0,
              xpAwarded: 0,
              newCoins: Number(userRow.coins),
              newXp: Number(userRow.xp),
              newLevel: Number(userRow.level),
            };
          }

          let nextCoins = Number(userRow.coins) + reward.coins;
          let level = Number(userRow.level || 1);
          let xp = Number(userRow.xp || 0) + reward.xp;
          let levelUpBonus = 0;
          while (xp >= level * 150) {
            xp -= level * 150;
            level += 1;
            levelUpBonus += level * 100;
          }
          nextCoins += levelUpBonus;

          db.prepare(
            'UPDATE users SET coins = ?, total_earned = total_earned + ?, xp = ?, level = ?, updated_at = ? WHERE uid = ?',
          ).run(nextCoins, reward.coins + levelUpBonus, xp, level, now, fighter.id);

          const label = isDraw ? 'תיקו' : placement === 1 ? 'ניצחון' : `מקום ${placement}`;
          db.prepare(
            `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
             VALUES (?, ?, 'mission', ?, ?, ?, ?, ?)`,
          ).run(
            makeId('bitx'),
            fighter.id,
            reward.coins,
            nextCoins - levelUpBonus,
            `פוצץ אותה! אונליין · ${label}`,
            refId,
            now,
          );

          if (levelUpBonus > 0) {
            db.prepare(
              `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
               VALUES (?, ?, 'level_up', ?, ?, ?, ?, ?)`,
            ).run(
              makeId('lvl'),
              fighter.id,
              levelUpBonus,
              nextCoins,
              `עלייה לרמה ${level}! בונוס התקדמות`,
              `level_${level}_${room.sim!.matchId}`,
              now,
            );
          }

          return {
            matchId: room.sim!.matchId,
            placement,
            isDraw,
            coinsAwarded: reward.coins + levelUpBonus,
            xpAwarded: reward.xp,
            newCoins: nextCoins,
            newXp: xp,
            newLevel: level,
          };
        });
      } catch (err) {
        console.error('[BombIt] reward settlement error:', err);
      }

      if (payload) {
        this.sendToUser(fighter.id, 'bombit:reward', payload);
      }
    }
  }
}

export const bombItMultiplayerHub = new BombItMultiplayerHub();
