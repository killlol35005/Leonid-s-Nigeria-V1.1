import { db } from './db';
import { creditActivePetWalkOrTime, getUserActivePetPresence } from './petService';
import type { ActivePetPresence } from '../src/types';
import {
  clampWorldPos,
  EMOTE_META_MAP,
  getDefaultSpawnForRoom,
  isValidRoomId,
  SAFE_CHAT_PRESET_MAP,
  sanitizeChatMessage,
  VALID_EMOTES,
  type ClothingTransform,
} from './worldData';

export interface WorldPlayerPresence {
  uid: string;
  username: string;
  roomId: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  level: number;
  rating: number;
  avatarColor: string;
  avatarHat: string;
  avatarOutfit: string;
  avatarShirt: string;
  avatarPants: string;
  avatarShoes: string;
  avatarGlasses: string;
  avatarCostume: string;
  avatarAccessory: string;
  avatarSpecies: string;
  avatarEyeColor: string;
  avatarEyes: string;
  avatarExpression: string;
  personalClothingTransforms?: Record<string, ClothingTransform>;
  activePet?: ActivePetPresence | null;
  chatText?: string;
  chatAt?: number;
  emote?: string;
  emoteAt?: number;
  emoteSeq?: number;
  emoteDurationMs?: number;
}

type SendUserFn = (uid: string, type: string, payload: unknown) => void;
type BroadcastAllFn = (type: string, payload: unknown) => void;

class WorldEngine {
  private players = new Map<string, WorldPlayerPresence>();
  private rooms = new Map<string, Set<string>>();
  private lastMoveAt = new Map<string, number>();
  private lastChatAt = new Map<string, number>();
  private lastEmoteAt = new Map<string, number>();
  private walkDistance = new Map<string, number>();
  private lastTimeCheckAt = new Map<string, number>();
  private emoteSeqCounter = 1;
  private sendToUser: SendUserFn = () => undefined;
  private broadcastAll: BroadcastAllFn = () => undefined;
  public readonly maxRoomCapacity = 30;

  public bindTransport(sendToUser: SendUserFn, broadcastAll: BroadcastAllFn): void {
    this.sendToUser = sendToUser;
    this.broadcastAll = broadcastAll;
  }

  private loadPlayerAppearance(uid: string): Omit<
    WorldPlayerPresence,
    'roomId' | 'x' | 'y' | 'facing' | 'chatText' | 'chatAt' | 'emote' | 'emoteAt'
  > | null {
    const row = db
      .prepare(
        `SELECT uid, username, level, rating,
                avatar_color, avatar_hat, avatar_outfit,
                avatar_shirt, avatar_pants, avatar_shoes, avatar_glasses, avatar_costume,
                avatar_accessory, avatar_species, avatar_eye_color, avatar_eyes, avatar_expression
         FROM users WHERE uid = ?`,
      )
      .get(uid) as
      | {
          uid: string;
          username: string;
          level: number;
          rating: number;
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
      uid: row.uid,
      username: row.username,
      level: Number(row.level || 1),
      rating: Number(row.rating || 1000),
      avatarColor: row.avatar_color || 'color_sky',
      avatarHat: row.avatar_hat || 'hat_beanie',
      avatarOutfit: row.avatar_outfit || 'outfit_scarf',
      avatarShirt: row.avatar_shirt || 'shirt_none',
      avatarPants: row.avatar_pants || 'pants_none',
      avatarShoes: row.avatar_shoes || 'shoes_none',
      avatarGlasses: row.avatar_glasses || 'glasses_none',
      avatarCostume: row.avatar_costume || 'costume_none',
      avatarAccessory: row.avatar_accessory || 'acc_none',
      avatarSpecies: row.avatar_species || 'species_fluff',
      avatarEyeColor: row.avatar_eye_color || 'eyecolor_ink',
      avatarEyes: row.avatar_eyes || 'eyes_happy',
      avatarExpression: row.avatar_expression || 'expr_smile',
      personalClothingTransforms: this.loadUserClothingTransforms(uid),
      activePet: getUserActivePetPresence(uid),
    };
  }

  private loadUserClothingTransforms(uid: string): Record<string, ClothingTransform> {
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
      // Ignore if table not initialized yet
    }
    return out;
  }

  private broadcastToRoom(roomId: string, type: string, payload: unknown, exceptUid?: string): void {
    const members = this.rooms.get(roomId);
    if (!members) return;
    for (const uid of members) {
      if (exceptUid && uid === exceptUid) continue;
      this.sendToUser(uid, type, payload);
    }
  }

  public getRoomCounts(): Record<string, number> {
    const counts: Record<string, number> = {
      plaza: 0,
      dojo: 0,
      card_shop: 0,
      clothing_shop: 0,
      island: 0,
      arena: 0,
      ice_kingdom: 0,
      monster_forest: 0,
      volcano_island: 0,
      crystal_island: 0,
      mystery_island: 0,
      mystery_temple: 0,
      mystery_temple_interior: 0,
      mystery_forest: 0,
      mystery_cave: 0,
      mystery_excavation: 0,
      mystery_beach: 0,
    };
    for (const [roomId, members] of this.rooms.entries()) {
      counts[roomId] = members.size;
    }
    return counts;
  }

  public broadcastCounts(): void {
    this.broadcastAll('world:counts', this.getRoomCounts());
  }

  private canVisitHome(viewerUid: string, ownerUid: string): boolean {
    if (viewerUid === ownerUid) return true;
    const row = db
      .prepare('SELECT home_privacy FROM users WHERE uid = ?')
      .get(ownerUid) as { home_privacy?: string } | undefined;
    if (!row) return false;
    const privacy = row.home_privacy || 'everyone';
    if (privacy === 'private') return false;
    if (privacy === 'friends') {
      const [userA, userB] = [viewerUid, ownerUid].sort();
      const friendship = db
        .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
        .get(userA, userB);
      return Boolean(friendship);
    }
    return true;
  }

  private getSafeFriendLocation(uid: string, roomId: string | null): string | null {
    if (!roomId) return null;
    if (roomId.startsWith('home_')) {
      const ownerUid = roomId.slice('home_'.length);
      return ownerUid === uid ? 'home' : 'home_visit';
    }
    return roomId;
  }

  private notifyFriendsOfLocation(uid: string, roomId: string | null): void {
    const safeRoom = this.getSafeFriendLocation(uid, roomId);
    const friendRows = db
      .prepare(
        `SELECT CASE WHEN user_a = ? THEN user_b ELSE user_a END AS friend_uid
         FROM friendships
         WHERE status = 'accepted' AND (user_a = ? OR user_b = ?)`,
      )
      .all(uid, uid, uid) as Array<{ friend_uid: string }>;
    for (const row of friendRows) {
      this.sendToUser(row.friend_uid, 'friend:location', { uid, roomId: safeRoom });
    }
  }

  private isBlockedEitherWay(uidA: string, uidB: string): boolean {
    if (!uidA || !uidB || uidA === uidB) return false;
    const row = db
      .prepare(
        'SELECT 1 AS hit FROM blocked_users WHERE (blocker_uid = ? AND blocked_uid = ?) OR (blocker_uid = ? AND blocked_uid = ?) LIMIT 1',
      )
      .get(uidA, uidB, uidB, uidA);
    return Boolean(row);
  }

  public getRoomSize(roomId: string): number {
    return this.rooms.get(roomId)?.size || 0;
  }

  public canJoinFriend(
    viewerUid: string,
    friendUid: string,
  ): { ok: true; roomId: string; safeRoomId: string } | { ok: false; status: number; error: string } {
    if (!friendUid || friendUid === viewerUid) {
      return { ok: false, status: 400, error: 'לא ניתן להצטרף לעצמך.' };
    }
    if (this.isBlockedEitherWay(viewerUid, friendUid)) {
      return { ok: false, status: 403, error: 'לא ניתן להצטרף לשחקן זה.' };
    }
    const [userA, userB] = [viewerUid, friendUid].sort();
    const friendship = db
      .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
      .get(userA, userB);
    if (!friendship) {
      return { ok: false, status: 403, error: 'ניתן להצטרף רק לחברים מאושרים.' };
    }
    const friend = this.players.get(friendUid);
    if (!friend) {
      return { ok: false, status: 409, error: 'החבר התנתק כרגע ולא ניתן להצטרף אליו.' };
    }
    const targetRoomId = friend.roomId;
    if (targetRoomId.startsWith('home_')) {
      const ownerUid = targetRoomId.slice('home_'.length);
      if (!this.canVisitHome(viewerUid, ownerUid)) {
        return { ok: false, status: 403, error: 'החבר נמצא כרגע במערה פרטית.' };
      }
    }
    const viewer = this.players.get(viewerUid);
    const alreadyThere = viewer && viewer.roomId === targetRoomId;
    if (!alreadyThere && this.getRoomSize(targetRoomId) >= this.maxRoomCapacity) {
      return { ok: false, status: 409, error: 'האזור שבו החבר נמצא מלא כרגע. נסה שוב בעוד רגע.' };
    }
    return {
      ok: true,
      roomId: targetRoomId,
      safeRoomId: this.getSafeFriendLocation(friendUid, targetRoomId) || targetRoomId,
    };
  }

  public notifyFriendsOfPet(uid: string, activePet: ActivePetPresence | null): void {
    const friendRows = db
      .prepare(
        `SELECT CASE WHEN user_a = ? THEN user_b ELSE user_a END AS friend_uid
         FROM friendships
         WHERE status = 'accepted' AND (user_a = ? OR user_b = ?)`,
      )
      .all(uid, uid, uid) as Array<{ friend_uid: string }>;
    for (const row of friendRows) {
      this.sendToUser(row.friend_uid, 'friend:pet_updated', { uid, activePet });
    }
  }

  public getPlayerLocationsFor(uids: string[]): Record<string, string> {
    const out: Record<string, string> = {};
    for (const uid of uids) {
      const p = this.players.get(uid);
      if (p) {
        const safe = this.getSafeFriendLocation(uid, p.roomId);
        if (safe) out[uid] = safe;
      }
    }
    return out;
  }

  public joinRoom(uid: string, requestedRoomId: string): void {
    let roomId = isValidRoomId(requestedRoomId) ? requestedRoomId : 'plaza';
    if (roomId.startsWith('home_')) {
      const ownerUid = roomId.slice('home_'.length);
      if (!this.canVisitHome(uid, ownerUid)) {
        this.sendToUser(uid, 'world:error', { error: 'המערה הזו פרטית או פתוחה לחברים בלבד.' });
        roomId = 'plaza';
      }
    }
    const existing = this.players.get(uid);

    if ((!existing || existing.roomId !== roomId) && this.getRoomSize(roomId) >= this.maxRoomCapacity) {
      this.sendToUser(uid, 'world:error', { error: 'האזור מלא כרגע. נסה שוב בעוד רגע.' });
      if (existing) return;
      roomId = 'plaza';
    }

    if (existing && existing.roomId !== roomId) {
      const oldSet = this.rooms.get(existing.roomId);
      if (oldSet) {
        oldSet.delete(uid);
        if (oldSet.size === 0) this.rooms.delete(existing.roomId);
      }
      this.broadcastToRoom(existing.roomId, 'world:player_left', { uid, roomId: existing.roomId });
    }

    const base = this.loadPlayerAppearance(uid);
    if (!base) return;

    const spawn = getDefaultSpawnForRoom(roomId);
    const keepPos = existing && existing.roomId === roomId;
    const player: WorldPlayerPresence = {
      ...base,
      roomId,
      x: keepPos ? existing.x : spawn.x + (Math.random() * 8 - 4),
      y: keepPos ? existing.y : spawn.y + (Math.random() * 4 - 2),
      facing: keepPos ? existing.facing : 'right',
    };

    const clamped = clampWorldPos(roomId, player.x, player.y);
    player.x = clamped.x;
    player.y = clamped.y;

    this.players.set(uid, player);
    let roomSet = this.rooms.get(roomId);
    if (!roomSet) {
      roomSet = new Set();
      this.rooms.set(roomId, roomSet);
    }
    roomSet.add(uid);

    const now = Date.now();
    // Clear expired emotes so newly joined players never replay stale animations
    const playersInRoom = Array.from(roomSet)
      .map((id) => {
        const p = this.players.get(id);
        if (!p) return null;
        if (p.emote && p.emoteAt) {
          const dur = p.emoteDurationMs || 3400;
          if (now - p.emoteAt >= dur) {
            p.emote = undefined;
            p.emoteAt = undefined;
            p.emoteDurationMs = undefined;
          }
        }
        return p;
      })
      .filter((p): p is WorldPlayerPresence => Boolean(p));

    if (!this.lastTimeCheckAt.has(uid)) {
      this.lastTimeCheckAt.set(uid, now);
    }

    this.sendToUser(uid, 'world:room_state', {
      roomId,
      players: playersInRoom,
      counts: this.getRoomCounts(),
    });

    this.broadcastToRoom(roomId, 'world:player_joined', player, uid);
    this.broadcastCounts();
    this.notifyFriendsOfLocation(uid, roomId);
  }

  public move(uid: string, x: number, y: number, facing: 'left' | 'right'): void {
    const player = this.players.get(uid);
    if (!player) return;

    const now = Date.now();
    const prev = this.lastMoveAt.get(uid) || 0;
    if (now - prev < 35) return; // Anti-spam throttle
    this.lastMoveAt.set(uid, now);

    const clamped = clampWorldPos(player.roomId, Number(x), Number(y));
    const prevX = player.x;
    const prevY = player.y;
    const nextX = Number(clamped.x.toFixed(2));
    const nextY = Number(clamped.y.toFixed(2));
    player.x = nextX;
    player.y = nextY;
    player.facing = facing === 'left' ? 'left' : 'right';

    // Server-authoritative walking & time-together friendship progress for active following pets
    if (player.activePet) {
      const dist = Math.hypot(nextX - prevX, nextY - prevY);
      const prevDist = this.walkDistance.get(uid) || 0;
      const totalDist = prevDist + Math.min(dist, 18); // ignore teleports
      this.walkDistance.set(uid, totalDist);

      const lastTime = this.lastTimeCheckAt.get(uid) || now;
      const elapsedMs = Math.max(0, now - lastTime);

      if (totalDist >= 22) {
        const res = creditActivePetWalkOrTime(uid, 'walk', elapsedMs, now);
        if (res.updated) {
          this.walkDistance.set(uid, 0);
          this.lastTimeCheckAt.set(uid, now);
          if (res.result && res.result.awarded > 0) {
            this.sendToUser(uid, 'world:pet_friendship', {
              instanceId: player.activePet.instanceId,
              petName: player.activePet.name,
              source: 'walk',
              awarded: res.result.awarded,
              leveledUp: res.result.leveledUp,
              newLevel: res.result.newLevel,
            });
            if (res.result.leveledUp) {
              this.refreshPlayerAvatar(uid);
            }
          }
        }
      } else if (elapsedMs >= 60_000) {
        const res = creditActivePetWalkOrTime(uid, 'time', elapsedMs, now);
        if (res.updated) {
          this.lastTimeCheckAt.set(uid, now);
          if (res.result && res.result.awarded > 0) {
            this.sendToUser(uid, 'world:pet_friendship', {
              instanceId: player.activePet.instanceId,
              petName: player.activePet.name,
              source: 'time',
              awarded: res.result.awarded,
              leveledUp: res.result.leveledUp,
              newLevel: res.result.newLevel,
            });
            if (res.result.leveledUp) {
              this.refreshPlayerAvatar(uid);
            }
          }
        }
      }
    }

    this.broadcastToRoom(
      player.roomId,
      'world:player_moved',
      {
        uid,
        roomId: player.roomId,
        x: player.x,
        y: player.y,
        facing: player.facing,
      },
      uid,
    );
  }

  public chat(uid: string, payload: { presetId?: string; text?: string }): void {
    const player = this.players.get(uid);
    if (!player) return;

    const now = Date.now();
    const prev = this.lastChatAt.get(uid) || 0;
    if (now - prev < 900) {
      this.sendToUser(uid, 'world:error', { error: 'המתן רגע לפני שליחת הודעה נוספת.' });
      return;
    }

    let message = '';
    if (typeof payload.presetId === 'string' && SAFE_CHAT_PRESET_MAP.has(payload.presetId)) {
      message = SAFE_CHAT_PRESET_MAP.get(payload.presetId)!;
    } else if (typeof payload.text === 'string') {
      const check = sanitizeChatMessage(payload.text);
      if (!check.ok || !check.text) {
        this.sendToUser(uid, 'world:error', { error: check.error || 'הודעה לא תקינה.' });
        return;
      }
      message = check.text;
    } else {
      return;
    }

    this.lastChatAt.set(uid, now);
    player.chatText = message;
    player.chatAt = now;

    this.broadcastToRoom(player.roomId, 'world:chat', {
      uid,
      username: player.username,
      roomId: player.roomId,
      text: message,
      at: now,
    });
  }

  public emote(uid: string, emoteId: string): void {
    const player = this.players.get(uid);
    if (!player || !VALID_EMOTES.has(emoteId)) return;

    const now = Date.now();
    const prev = this.lastEmoteAt.get(uid) || 0;
    if (now - prev < 550) return;
    this.lastEmoteAt.set(uid, now);

    const def = EMOTE_META_MAP.get(emoteId);
    const durationMs = def?.durationMs || 3200;
    const seq = this.emoteSeqCounter++;

    player.emote = emoteId;
    player.emoteAt = now;
    player.emoteSeq = seq;
    player.emoteDurationMs = durationMs;

    this.broadcastToRoom(player.roomId, 'world:emote', {
      uid,
      roomId: player.roomId,
      emote: emoteId,
      at: now,
      seq,
      durationMs,
    });
  }

  public refreshPlayerAvatar(uid: string): void {
    const player = this.players.get(uid);
    if (!player) return;
    const base = this.loadPlayerAppearance(uid);
    if (!base) return;
    player.avatarColor = base.avatarColor;
    player.avatarHat = base.avatarHat;
    player.avatarOutfit = base.avatarOutfit;
    player.avatarShirt = base.avatarShirt;
    player.avatarPants = base.avatarPants;
    player.avatarShoes = base.avatarShoes;
    player.avatarGlasses = base.avatarGlasses;
    player.avatarCostume = base.avatarCostume;
    player.avatarAccessory = base.avatarAccessory;
    player.avatarSpecies = base.avatarSpecies;
    player.avatarEyeColor = base.avatarEyeColor;
    player.avatarEyes = base.avatarEyes;
    player.avatarExpression = base.avatarExpression;
    player.level = base.level;
    player.rating = base.rating;
    player.activePet = base.activePet ?? null;
    this.broadcastToRoom(player.roomId, 'world:player_updated', player);
    this.notifyFriendsOfPet(uid, player.activePet ?? null);
  }

  public notifyHomeUpdated(ownerUid: string, roomTheme: string, items: unknown[]): void {
    this.broadcastToRoom(`home_${ownerUid}`, 'world:home_updated', {
      ownerUid,
      roomTheme,
      items,
    });
  }

  public notifyHomePetsUpdated(ownerUid: string, homePets: unknown[]): void {
    this.broadcastToRoom(`home_${ownerUid}`, 'world:home_pets_updated', {
      ownerUid,
      homePets,
    });
  }

  public notifyPetFed(ownerUid: string, instanceId: string): void {
    const at = Date.now();
    const player = this.players.get(ownerUid);
    if (player) {
      this.broadcastToRoom(player.roomId, 'world:pet_fed', {
        ownerUid,
        instanceId,
        at,
      });
    }
    if (!player || player.roomId !== `home_${ownerUid}`) {
      this.broadcastToRoom(`home_${ownerUid}`, 'world:pet_fed', {
        ownerUid,
        instanceId,
        at,
      });
    }
  }

  public disconnect(uid: string): void {
    const player = this.players.get(uid);
    if (!player) return;
    this.players.delete(uid);
    this.walkDistance.delete(uid);
    this.lastTimeCheckAt.delete(uid);
    this.lastEmoteAt.delete(uid);
    const roomSet = this.rooms.get(player.roomId);
    if (roomSet) {
      roomSet.delete(uid);
      if (roomSet.size === 0) this.rooms.delete(player.roomId);
    }
    this.broadcastToRoom(player.roomId, 'world:player_left', { uid, roomId: player.roomId });
    this.broadcastCounts();
    this.notifyFriendsOfLocation(uid, null);
  }
}

export const worldEngine = new WorldEngine();
