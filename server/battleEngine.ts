import crypto from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { db, withTransaction } from './db';
import { DAILY_MISSION_TEMPLATES } from './defaultCatalogData';
import { hashToken, makeId, parseCookies, SESSION_COOKIE_NAME } from './security';
import { worldEngine } from './worldEngine';
import { arenaMultiplayerHub } from './arenaMultiplayerEngine';
import { bombItMultiplayerHub } from './bombItMultiplayerEngine';
import {
  buildCardJitsuDeckForUser,
  checkUserDojoDeckEligibility,
  getPublicDojoBadge,
  loadCardJitsuCatalog,
  settleDojoProgressTx,
  shuffleCards,
  verifyUserOwnsActiveCard,
  type BuildDeckResult,
} from './dojoService';
import {
  DOJO_BATTLE_MATS,
  checkCardJitsuWin,
  fallbackCardColor,
  resolveCardJitsuRound,
  type CardJitsuBeltId,
  type CardJitsuColor,
  type CardJitsuMatchMode,
  type CardJitsuWinCondition,
  type CardJitsuWonCard,
  type DojoMatPresence,
  type DojoProgressData,
} from '../src/game/cardJitsu/rules';

export type BattleElement = 'fire' | 'water' | 'snow';

export interface ServerCard {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  coinValue: number;
  description: string;
  imageUrl?: string;
  element: BattleElement;
  power: number;
  active: boolean;
  color: CardJitsuColor;
}

interface DbUserBattleRow {
  uid: string;
  username: string;
  coins: number;
  wins_count: number;
  losses_count: number;
  draws_count: number;
  xp: number;
  level: number;
  rating: number;
  win_streak: number;
  best_win_streak: number;
  avatar_key: string;
  skin_key: string;
  background_key: string;
  decoration_key: string;
  effect_key: string;
  avatar_color?: string;
  avatar_hat?: string;
  avatar_outfit?: string;
  avatar_shirt?: string;
  avatar_pants?: string;
  avatar_shoes?: string;
  avatar_glasses?: string;
  avatar_costume?: string;
  avatar_accessory?: string;
  avatar_species?: string;
  avatar_eye_color?: string;
  avatar_eyes?: string;
  avatar_expression?: string;
}

interface PlayerBattleState {
  uid: string;
  username: string;
  summary: {
    uid: string;
    username: string;
    level: number;
    rating: number;
    winsCount: number;
    lossesCount: number;
    avatarKey: string;
    skinKey: string;
    backgroundKey: string;
    decorationKey: string;
    effectKey: string;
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
    totalCards: number;
    uniqueCards: number;
    beltId: CardJitsuBeltId;
    isNinja: boolean;
  };
  deckPool: ServerCard[];
  discardPile: ServerCard[];
  hand: ServerCard[];
  wonCards: CardJitsuWonCard[];
  selectedCardId: string | null;
  score: number;
  roundsWon: number;
  disconnectTimer: NodeJS.Timeout | null;
  connected: boolean;
}

interface StoredRoundRecord {
  round: number;
  aCard: ServerCard;
  bCard: ServerCard;
  aEffectivePower: number;
  bEffectivePower: number;
  winnerSide: 'a' | 'b' | 'draw';
  reason: string;
  scoreAAfter: number;
  scoreBAfter: number;
  winningCondition?: CardJitsuWinCondition | null;
  winningCards?: CardJitsuWonCard[];
}

interface BattleSettlementView {
  winnerUid: string | null;
  isDraw: boolean;
  didWin: boolean;
  forfeitByUid?: string | null;
  winCondition: CardJitsuWinCondition | null;
  winningCards: CardJitsuWonCard[];
  coinsEarned: number;
  xpEarned: number;
  beltPointsEarned: number;
  ratingDelta: number;
  newRating: number;
  newLevel: number;
  leveledUp: boolean;
  levelUpBonusCoins: number;
  streakBonus: number;
  previousBeltId: CardJitsuBeltId;
  newBeltId: CardJitsuBeltId;
  beltPromoted: boolean;
  ninjaUnlocked: boolean;
  newAchievements: string[];
  dojoProgress?: DojoProgressData;
}

interface ActiveBattle {
  id: string;
  mode: 'ranked' | 'friend' | 'mat';
  status: 'selecting' | 'revealing' | 'finished';
  round: number;
  targetWins: number;
  turnDeadlineMs: number;
  a: PlayerBattleState;
  b: PlayerBattleState;
  winCondition: CardJitsuWinCondition | null;
  winningCards: CardJitsuWonCard[];
  history: StoredRoundRecord[];
  lastRound: StoredRoundRecord | null;
  turnTimer: NodeJS.Timeout | null;
  revealTimer: NodeJS.Timeout | null;
  cleanupTimer: NodeJS.Timeout | null;
  settlementA: BattleSettlementView | null;
  settlementB: BattleSettlementView | null;
  settled: boolean;
  createdAt: number;
}

const TARGET_WINS = 3;
const TURN_DURATION_MS = 22_000;
const REVEAL_PAUSE_MS = 4_200;
const DISCONNECT_GRACE_MS = 20_000;
const HAND_SIZE = 5;

export const ELEMENT_BEATS: Record<BattleElement, BattleElement> = {
  fire: 'snow',
  snow: 'water',
  water: 'fire',
};

const ELEMENT_HE: Record<BattleElement, string> = {
  fire: 'אש',
  water: 'מים',
  snow: 'שלג',
};

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function incrementUserMission(userId: string, missionId: string, delta = 1): void {
  const tpl = DAILY_MISSION_TEMPLATES.find((m) => m.id === missionId);
  if (!tpl) return;
  const dateKey = getTodayDateKey();
  const now = Date.now();
  db.prepare(`
    INSERT INTO user_missions (user_id, date_key, mission_id, progress, claimed, updated_at)
    VALUES (?, ?, ?, ?, 0, ?)
    ON CONFLICT(user_id, date_key, mission_id)
    DO UPDATE SET progress = MIN(?, progress + ?), updated_at = excluded.updated_at
  `).run(userId, dateKey, missionId, Math.min(tpl.target, delta), now, tpl.target, delta);
}

export function getUserMissionsPayload(userId: string) {
  const dateKey = getTodayDateKey();
  const rows = db
    .prepare('SELECT mission_id, progress, claimed FROM user_missions WHERE user_id = ? AND date_key = ?')
    .all(userId, dateKey) as Array<{ mission_id: string; progress: number; claimed: number }>;
  const map = new Map(rows.map((r) => [r.mission_id, r]));
  return DAILY_MISSION_TEMPLATES.map((tpl) => {
    const row = map.get(tpl.id);
    return {
      id: tpl.id,
      title: tpl.title,
      description: tpl.description,
      target: tpl.target,
      progress: row ? Number(row.progress) : 0,
      rewardCoins: tpl.rewardCoins,
      rewardXp: tpl.rewardXp,
      claimed: row ? Boolean(row.claimed) : false,
      dateKey,
    };
  });
}

function loadCardRowMap(): Map<string, ServerCard> {
  const catalog = loadCardJitsuCatalog();
  const map = new Map<string, ServerCard>();
  for (const [id, card] of catalog.entries()) {
    map.set(id, {
      ...card,
      color: card.color || fallbackCardColor(id),
    });
  }
  return map;
}

function buildPlayerDeck(
  userId: string,
  cardMap: Map<string, ServerCard>,
  username?: string,
): BuildDeckResult {
  return buildCardJitsuDeckForUser(userId, cardMap, { username });
}

function loadPlayerSummary(uid: string) {
  const u = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as unknown as DbUserBattleRow | undefined;
  if (!u) return null;
  const stats = db
    .prepare('SELECT COALESCE(SUM(count), 0) AS total, COUNT(*) AS uniq FROM user_cards WHERE user_id = ? AND count > 0')
    .get(uid) as { total: number; uniq: number };
  const dojoBadge = getPublicDojoBadge(uid);
  return {
    row: u,
    summary: {
      uid: u.uid,
      username: u.username,
      level: Number(u.level || 1),
      rating: Number(u.rating || 1000),
      winsCount: Number(u.wins_count || 0),
      lossesCount: Number(u.losses_count || 0),
      avatarKey: u.avatar_key,
      skinKey: u.skin_key,
      backgroundKey: u.background_key,
      decorationKey: u.decoration_key,
      effectKey: u.effect_key,
      avatarColor: u.avatar_color || 'color_sky',
      avatarHat: u.avatar_hat || 'hat_beanie',
      avatarOutfit: u.avatar_outfit || 'outfit_scarf',
      avatarShirt: u.avatar_shirt || 'shirt_none',
      avatarPants: u.avatar_pants || 'pants_none',
      avatarShoes: u.avatar_shoes || 'shoes_none',
      avatarGlasses: u.avatar_glasses || 'glasses_none',
      avatarCostume: u.avatar_costume || 'costume_none',
      avatarAccessory: u.avatar_accessory || 'acc_none',
      avatarSpecies: u.avatar_species || 'species_fluff',
      avatarEyeColor: u.avatar_eye_color || 'eyecolor_ink',
      avatarEyes: u.avatar_eyes || 'eyes_happy',
      avatarExpression: u.avatar_expression || 'expr_smile',
      totalCards: Number(stats.total),
      uniqueCards: Number(stats.uniq),
      beltId: dojoBadge.beltId,
      isNinja: dojoBadge.isNinja,
    },
  };
}

function applyXpAndLevel(uid: string, xpGain: number, now: number): { newLevel: number; leveledUp: boolean; levelUpBonusCoins: number } {
  const u = db.prepare('SELECT xp, level, coins FROM users WHERE uid = ?').get(uid) as
    | { xp: number; level: number; coins: number }
    | undefined;
  if (!u) return { newLevel: 1, leveledUp: false, levelUpBonusCoins: 0 };

  let level = Number(u.level || 1);
  let xp = Number(u.xp || 0) + xpGain;
  let leveledUp = false;
  let levelUpBonusCoins = 0;

  while (xp >= level * 150) {
    xp -= level * 150;
    level += 1;
    leveledUp = true;
    levelUpBonusCoins += level * 100;
  }

  db.prepare('UPDATE users SET xp = ?, level = ?, updated_at = ? WHERE uid = ?').run(xp, level, now, uid);

  if (levelUpBonusCoins > 0) {
    const cur = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number };
    const nextCoins = Number(cur.coins) + levelUpBonusCoins;
    db.prepare('UPDATE users SET coins = ?, total_earned = total_earned + ?, updated_at = ? WHERE uid = ?').run(
      nextCoins,
      levelUpBonusCoins,
      now,
      uid,
    );
    db.prepare(`
      INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
      VALUES (?, ?, 'level_up', ?, ?, ?, ?, ?)
    `).run(makeId('lvl'), uid, levelUpBonusCoins, nextCoins, `עלייה לרמה ${level}! בונוס התקדמות`, `level_${level}`, now);
  }

  return { newLevel: level, leveledUp, levelUpBonusCoins };
}

function resolveBattleRound(
  roundNum: number,
  cardA: ServerCard,
  cardB: ServerCard,
): Omit<StoredRoundRecord, 'scoreAAfter' | 'scoreBAfter'> {
  const res = resolveCardJitsuRound(cardA, cardB);
  return {
    round: roundNum,
    aCard: cardA,
    bCard: cardB,
    aEffectivePower: cardA.power,
    bEffectivePower: cardB.power,
    winnerSide: res.winnerSide,
    reason: res.reason,
  };
}

class MultiplayerHub {
  private sockets = new Map<string, Set<WebSocket>>();
  private queue: Array<{ uid: string; joinedAt: number }> = [];
  private dojoMats = new Map<'mat_1' | 'mat_2' | 'mat_3', { uid: string; joinedAt: number }>();
  private battles = new Map<string, ActiveBattle>();
  private userToBattle = new Map<string, string>();

  public isOnline(uid: string): boolean {
    const set = this.sockets.get(uid);
    return Boolean(set && set.size > 0);
  }

  public getOnlineUids(): string[] {
    return Array.from(this.sockets.keys()).filter((uid) => this.isOnline(uid));
  }

  public getOnlineUsersWithNames(): Array<{ uid: string; username: string }> {
    const uids = this.getOnlineUids();
    if (uids.length === 0) return [];
    const placeholders = uids.map(() => '?').join(',');
    try {
      const rows = db
        .prepare(`SELECT uid, username FROM users WHERE uid IN (${placeholders})`)
        .all(...uids) as Array<{ uid: string; username: string }>;
      return rows.map((r) => ({ uid: String(r.uid), username: String(r.username) }));
    } catch {
      return [];
    }
  }

  public getQueueCount(): number {
    return this.queue.length;
  }

  public getDojoMatPresences(): DojoMatPresence[] {
    return DOJO_BATTLE_MATS.map((def) => {
      const entry = this.dojoMats.get(def.id);
      if (!entry || !this.isOnline(entry.uid) || this.isInBattle(entry.uid)) {
        if (entry) this.dojoMats.delete(def.id);
        return {
          matId: def.id,
          label: def.label,
          waitingUid: null,
          waitingUsername: null,
          waitingBeltId: null,
          waitingSince: null,
        };
      }
      const info = loadPlayerSummary(entry.uid);
      if (!info) {
        this.dojoMats.delete(def.id);
        return {
          matId: def.id,
          label: def.label,
          waitingUid: null,
          waitingUsername: null,
          waitingBeltId: null,
          waitingSince: null,
        };
      }
      return {
        matId: def.id,
        label: def.label,
        waitingUid: info.summary.uid,
        waitingUsername: info.summary.username,
        waitingBeltId: info.summary.beltId,
        waitingAvatarSpecies: info.summary.avatarSpecies,
        waitingAvatarColor: info.summary.avatarColor,
        waitingAvatarHat: info.summary.avatarHat,
        waitingAvatarOutfit: info.summary.avatarOutfit,
        waitingSince: entry.joinedAt,
      };
    });
  }

  public broadcastDojoMats(): void {
    this.broadcastAll('dojo:mats', { mats: this.getDojoMatPresences() });
  }

  public leaveDojoMat(uid: string): boolean {
    let changed = false;
    for (const [matId, entry] of this.dojoMats.entries()) {
      if (entry.uid === uid) {
        this.dojoMats.delete(matId);
        changed = true;
      }
    }
    if (changed) this.broadcastDojoMats();
    return changed;
  }

  public joinDojoMat(uid: string, matIdRaw: string): { ok: boolean; error?: string; matched?: boolean; battleId?: string } {
    if (matIdRaw !== 'mat_1' && matIdRaw !== 'mat_2' && matIdRaw !== 'mat_3') {
      return { ok: false, error: 'מחצלת לא תקינה.' };
    }
    if (this.isInBattle(uid)) {
      return { ok: false, error: 'אתה כבר נמצא בקרב פעיל.' };
    }
    const cardMap = loadCardRowMap();
    if (cardMap.size === 0) {
      return { ok: false, error: 'אין כרגע קלפים פעילים במערכת.' };
    }
    const elig = checkUserDojoDeckEligibility(uid, cardMap);
    if (!elig.ok) {
      return { ok: false, error: elig.error || 'אין לך מספיק קלפים באוסף האישי לקרב.' };
    }

    const existingOnMat = this.dojoMats.get(matIdRaw);
    if (existingOnMat && existingOnMat.uid === uid) {
      this.broadcastDojoMats();
      return { ok: true, matched: false };
    }

    // Leave any other mat first
    this.leaveDojoMat(uid);
    this.leaveQueue(uid);

    if (existingOnMat && this.isOnline(existingOnMat.uid) && !this.isInBattle(existingOnMat.uid)) {
      this.dojoMats.delete(matIdRaw);
      const res = this.createBattleWithError(existingOnMat.uid, uid, 'mat');
      if (!res.battle) {
        if (res.failingUid === existingOnMat.uid) {
          this.dojoMats.set(matIdRaw, { uid, joinedAt: Date.now() });
          this.broadcastDojoMats();
          return { ok: true, matched: false };
        }
        if (res.failingUid === uid) {
          this.dojoMats.set(matIdRaw, existingOnMat);
        }
        this.broadcastDojoMats();
        return { ok: false, error: res.error || 'לא ניתן להתחיל את הקרב כרגע.' };
      }
      this.broadcastDojoMats();
      this.broadcastPresence();
      return { ok: true, matched: true, battleId: res.battle.id };
    }

    this.dojoMats.set(matIdRaw, { uid, joinedAt: Date.now() });
    this.broadcastDojoMats();
    return { ok: true, matched: false };
  }

  public sendToUser(uid: string, event: string, payload: unknown): void {
    const set = this.sockets.get(uid);
    if (!set) return;
    const msg = JSON.stringify({ event, payload });
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }

  public broadcastAll(event: string, payload: unknown): void {
    const msg = JSON.stringify({ event, payload });
    for (const set of this.sockets.values()) {
      for (const ws of set) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(msg);
        }
      }
    }
  }

  public broadcastPresence(): void {
    const onlineUids = this.getOnlineUids();
    const payload = {
      onlineCount: onlineUids.length,
      queueCount: this.queue.length,
      onlineUids,
    };
    this.broadcastAll('presence:update', payload);
  }

  private isInBattle(uid: string): boolean {
    const bid = this.userToBattle.get(uid);
    if (!bid) return false;
    const b = this.battles.get(bid);
    return Boolean(b && b.status !== 'finished');
  }

  public getActiveBattleSnapshotForUser(uid: string) {
    const bid = this.userToBattle.get(uid);
    if (!bid) return null;
    const b = this.battles.get(bid);
    if (!b) return null;
    return this.buildSnapshotFor(b, uid);
  }

  private buildSnapshotFor(battle: ActiveBattle, uid: string) {
    const isA = battle.a.uid === uid;
    const self = isA ? battle.a : battle.b;
    const opp = isA ? battle.b : battle.a;
    const mapRound = (r: StoredRoundRecord) => ({
      round: r.round,
      myCard: isA ? r.aCard : r.bCard,
      oppCard: isA ? r.bCard : r.aCard,
      myEffectivePower: isA ? r.aEffectivePower : r.bEffectivePower,
      oppEffectivePower: isA ? r.bEffectivePower : r.aEffectivePower,
      winner:
        r.winnerSide === 'draw' ? 'draw' : (isA && r.winnerSide === 'a') || (!isA && r.winnerSide === 'b') ? 'me' : 'opp',
      reason: r.reason,
      myScoreAfter: isA ? r.scoreAAfter : r.scoreBAfter,
      oppScoreAfter: isA ? r.scoreBAfter : r.scoreAAfter,
      winningCondition: r.winningCondition ?? null,
      winningCards: r.winningCards ?? [],
    });

    return {
      battleId: battle.id,
      mode: battle.mode,
      status: battle.status,
      round: battle.round,
      targetWins: battle.targetWins,
      myScore: self.score,
      oppScore: opp.score,
      myWonCards: self.wonCards,
      oppWonCards: opp.wonCards,
      isBotOpponent: false,
      isSenseiOpponent: false,
      turnDeadlineMs: battle.turnDeadlineMs,
      myHand: self.hand,
      deckRemaining: self.deckPool.length,
      mySelectedCardId: self.selectedCardId,
      oppLockedIn: Boolean(opp.selectedCardId),
      me: self.summary,
      opponent: opp.summary,
      opponentConnected: opp.connected,
      lastRound: battle.lastRound ? mapRound(battle.lastRound) : null,
      history: battle.history.map(mapRound),
      settlement: isA ? battle.settlementA : battle.settlementB,
    };
  }

  private emitBattleState(battle: ActiveBattle): void {
    this.sendToUser(battle.a.uid, 'battle:state', this.buildSnapshotFor(battle, battle.a.uid));
    this.sendToUser(battle.b.uid, 'battle:state', this.buildSnapshotFor(battle, battle.b.uid));
  }

  public joinQueue(uid: string): { ok: boolean; error?: string; matched?: boolean; battleId?: string } {
    if (this.isInBattle(uid)) {
      return { ok: false, error: 'אתה כבר נמצא בקרב פעיל.' };
    }
    if (this.queue.some((q) => q.uid === uid)) {
      return { ok: true, matched: false };
    }
    const cardMap = loadCardRowMap();
    if (cardMap.size === 0) {
      return { ok: false, error: 'אין עדיין קלפים פעילים במערכת. הוסף קלפים דרך פאנל הניהול לפני התחלת קרב.' };
    }
    const elig = checkUserDojoDeckEligibility(uid, cardMap);
    if (!elig.ok) {
      return { ok: false, error: elig.error || 'אין לך מספיק קלפים באוסף האישי לקרב.' };
    }
    // Clean disconnected entries before matching
    this.queue = this.queue.filter((q) => this.isOnline(q.uid) && !this.isInBattle(q.uid));

    while (this.queue.length > 0) {
      const opponent = this.queue.shift()!;
      if (opponent.uid === uid) {
        this.queue.push({ uid, joinedAt: Date.now() });
        this.broadcastPresence();
        return { ok: true, matched: false };
      }
      const res = this.createBattleWithError(opponent.uid, uid, 'ranked');
      if (res.battle) {
        this.broadcastPresence();
        return { ok: true, matched: true, battleId: res.battle.id };
      }
      if (res.failingUid === uid) {
        // Put opponent back in queue and reject joining player
        this.queue.unshift(opponent);
        this.broadcastPresence();
        return { ok: false, error: res.error || 'אין לך מספיק קלפים באוסף האישי לקרב.' };
      }
      // Otherwise opponent lost eligibility while waiting; try next player in queue
    }

    this.queue.push({ uid, joinedAt: Date.now() });
    this.sendToUser(uid, 'queue:status', { inQueue: true, queueCount: this.queue.length });
    this.broadcastPresence();
    return { ok: true, matched: false };
  }

  public leaveQueue(uid: string): void {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => q.uid !== uid);
    this.sendToUser(uid, 'queue:status', { inQueue: false, queueCount: this.queue.length });
    if (this.queue.length !== before) {
      this.broadcastPresence();
    }
  }

  public isQueued(uid: string): boolean {
    return this.queue.some((q) => q.uid === uid);
  }

  public createBattleWithError(
    uidA: string,
    uidB: string,
    mode: 'ranked' | 'friend' | 'mat',
  ): { battle: ActiveBattle | null; error?: string; otherUserError?: string; failingUid?: string } {
    const infoA = loadPlayerSummary(uidA);
    const infoB = loadPlayerSummary(uidB);
    if (!infoA || !infoB) {
      return { battle: null, error: 'אחד השחקנים לא נמצא.' };
    }

    const cardMap = loadCardRowMap();
    if (cardMap.size === 0) {
      return { battle: null, error: 'אין כרגע קלפים פעילים במערכת.' };
    }

    const deckResA = buildPlayerDeck(uidA, cardMap);
    if (!deckResA.ok) {
      const otherMsg = buildPlayerDeck(uidA, cardMap, infoA.row.username);
      this.sendToUser(uidA, 'battle:error', { error: deckResA.error });
      return {
        battle: null,
        error: deckResA.error,
        otherUserError: !otherMsg.ok ? otherMsg.error : deckResA.error,
        failingUid: uidA,
      };
    }

    const deckResB = buildPlayerDeck(uidB, cardMap);
    if (!deckResB.ok) {
      const otherMsg = buildPlayerDeck(uidB, cardMap, infoB.row.username);
      this.sendToUser(uidB, 'battle:error', { error: deckResB.error });
      return {
        battle: null,
        error: deckResB.error,
        otherUserError: !otherMsg.ok ? otherMsg.error : deckResB.error,
        failingUid: uidB,
      };
    }

    // Remove both from matchmaking queue & any dojo mats only after both decks pass validation
    this.queue = this.queue.filter((q) => q.uid !== uidA && q.uid !== uidB);
    this.leaveDojoMat(uidA);
    this.leaveDojoMat(uidB);

    const deckA = deckResA.deck;
    const deckB = deckResB.deck;
    const drawOpening = (pool: ServerCard[]) => pool.splice(0, Math.min(HAND_SIZE, pool.length));
    const now = Date.now();
    const id = makeId('btl');

    const battle: ActiveBattle = {
      id,
      mode,
      status: 'selecting',
      round: 1,
      targetWins: TARGET_WINS,
      turnDeadlineMs: now + TURN_DURATION_MS,
      a: {
        uid: uidA,
        username: infoA.row.username,
        summary: infoA.summary,
        deckPool: deckA,
        discardPile: [],
        hand: drawOpening(deckA),
        wonCards: [],
        selectedCardId: null,
        score: 0,
        roundsWon: 0,
        disconnectTimer: null,
        connected: this.isOnline(uidA),
      },
      b: {
        uid: uidB,
        username: infoB.row.username,
        summary: infoB.summary,
        deckPool: deckB,
        discardPile: [],
        hand: drawOpening(deckB),
        wonCards: [],
        selectedCardId: null,
        score: 0,
        roundsWon: 0,
        disconnectTimer: null,
        connected: this.isOnline(uidB),
      },
      winCondition: null,
      winningCards: [],
      history: [],
      lastRound: null,
      turnTimer: null,
      revealTimer: null,
      cleanupTimer: null,
      settlementA: null,
      settlementB: null,
      settled: false,
      createdAt: now,
    };

    db.prepare(`
      INSERT INTO battles (id, mode, player_a, player_a_username, player_b, player_b_username, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(id, mode, uidA, infoA.row.username, uidB, infoB.row.username, now);

    this.battles.set(id, battle);
    this.userToBattle.set(uidA, id);
    this.userToBattle.set(uidB, id);

    this.startTurnTimer(battle);
    this.emitBattleState(battle);
    this.sendToUser(uidA, 'queue:status', { inQueue: false, queueCount: this.queue.length });
    this.sendToUser(uidB, 'queue:status', { inQueue: false, queueCount: this.queue.length });
    this.broadcastPresence();
    return { battle };
  }

  public createBattle(uidA: string, uidB: string, mode: 'ranked' | 'friend' | 'mat'): ActiveBattle | null {
    return this.createBattleWithError(uidA, uidB, mode).battle;
  }

  private startTurnTimer(battle: ActiveBattle): void {
    if (battle.turnTimer) clearTimeout(battle.turnTimer);
    battle.turnDeadlineMs = Date.now() + TURN_DURATION_MS;
    battle.turnTimer = setTimeout(() => {
      if (battle.status !== 'selecting') return;
      if (!battle.a.selectedCardId && battle.a.hand.length > 0) {
        battle.a.selectedCardId = battle.a.hand[crypto.randomInt(0, battle.a.hand.length)].id;
      }
      if (!battle.b.selectedCardId && battle.b.hand.length > 0) {
        battle.b.selectedCardId = battle.b.hand[crypto.randomInt(0, battle.b.hand.length)].id;
      }
      if (battle.a.selectedCardId && battle.b.selectedCardId) {
        this.resolveTurn(battle);
      }
    }, TURN_DURATION_MS);
  }

  public submitCard(uid: string, cardId: string): { ok: boolean; error?: string } {
    const bid = this.userToBattle.get(uid);
    if (!bid) return { ok: false, error: 'אין קרב פעיל.' };
    const battle = this.battles.get(bid);
    if (!battle || battle.status !== 'selecting') {
      return { ok: false, error: 'לא ניתן לשחק קלף כרגע.' };
    }
    const self = battle.a.uid === uid ? battle.a : battle.b;
    if (self.selectedCardId) {
      return { ok: false, error: 'כבר בחרת קלף לסיבוב זה.' };
    }
    const cardIdx = self.hand.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) {
      return { ok: false, error: 'הקלף אינו נמצא ביד שלך.' };
    }
    if (!verifyUserOwnsActiveCard(uid, cardId)) {
      return { ok: false, error: 'הקלף שנבחר אינו נמצא יותר בבעלותך באוסף האישי.' };
    }

    self.selectedCardId = cardId;
    this.emitBattleState(battle);

    if (battle.a.selectedCardId && battle.b.selectedCardId) {
      this.resolveTurn(battle);
    }
    return { ok: true };
  }

  private drawReplacement(player: PlayerBattleState, playedCardId: string): void {
    const idx = player.hand.findIndex((c) => c.id === playedCardId);
    if (idx !== -1) {
      const [playedCard] = player.hand.splice(idx, 1);
      player.discardPile.push(playedCard);
    }
    if (player.deckPool.length === 0 && player.discardPile.length > 0) {
      player.deckPool = shuffleCards(player.discardPile);
      player.discardPile = [];
    }
    if (player.deckPool.length > 0) {
      player.hand.push(player.deckPool.shift()!);
    }
  }

  private resolveTurn(battle: ActiveBattle): void {
    if (battle.turnTimer) {
      clearTimeout(battle.turnTimer);
      battle.turnTimer = null;
    }
    const cardA = battle.a.hand.find((c) => c.id === battle.a.selectedCardId) || battle.a.hand[0];
    const cardB = battle.b.hand.find((c) => c.id === battle.b.selectedCardId) || battle.b.hand[0];
    if (!cardA || !cardB) return;

    const roundRes = resolveBattleRound(battle.round, cardA, cardB);

    let winnerUidAfter: string | null = null;
    let roundWinCondition: CardJitsuWinCondition | null = null;
    let roundWinningCards: CardJitsuWonCard[] = [];

    if (roundRes.winnerSide === 'a') {
      battle.a.score += 1;
      battle.a.roundsWon += 1;
      battle.a.wonCards.push({
        round: battle.round,
        cardId: cardA.id,
        name: cardA.name,
        element: cardA.element,
        color: cardA.color,
        power: cardA.power,
        imageUrl: cardA.imageUrl,
        rarity: cardA.rarity,
      });
      const winCheck = checkCardJitsuWin(battle.a.wonCards);
      if (winCheck.won) {
        winnerUidAfter = battle.a.uid;
        roundWinCondition = winCheck.condition;
        roundWinningCards = winCheck.winningCards;
        battle.winCondition = winCheck.condition;
        battle.winningCards = winCheck.winningCards;
      }
    } else if (roundRes.winnerSide === 'b') {
      battle.b.score += 1;
      battle.b.roundsWon += 1;
      battle.b.wonCards.push({
        round: battle.round,
        cardId: cardB.id,
        name: cardB.name,
        element: cardB.element,
        color: cardB.color,
        power: cardB.power,
        imageUrl: cardB.imageUrl,
        rarity: cardB.rarity,
      });
      const winCheck = checkCardJitsuWin(battle.b.wonCards);
      if (winCheck.won) {
        winnerUidAfter = battle.b.uid;
        roundWinCondition = winCheck.condition;
        roundWinningCards = winCheck.winningCards;
        battle.winCondition = winCheck.condition;
        battle.winningCards = winCheck.winningCards;
      }
    }

    const stored: StoredRoundRecord = {
      ...roundRes,
      scoreAAfter: battle.a.score,
      scoreBAfter: battle.b.score,
      winningCondition: roundWinCondition,
      winningCards: roundWinningCards,
    };

    battle.lastRound = stored;
    battle.history.push(stored);
    battle.status = 'revealing';

    // Remove played cards and draw replacements
    this.drawReplacement(battle.a, cardA.id);
    this.drawReplacement(battle.b, cardB.id);
    battle.a.selectedCardId = null;
    battle.b.selectedCardId = null;

    this.emitBattleState(battle);

    if (battle.revealTimer) clearTimeout(battle.revealTimer);
    battle.revealTimer = setTimeout(() => {
      if (battle.settled) return;
      if (winnerUidAfter) {
        this.finishBattle(battle, winnerUidAfter, null);
      } else if (battle.round >= 25) {
        const tieWinner =
          battle.a.wonCards.length > battle.b.wonCards.length
            ? battle.a.uid
            : battle.b.wonCards.length > battle.a.wonCards.length
              ? battle.b.uid
              : null;
        this.finishBattle(battle, tieWinner, null);
      } else {
        battle.round += 1;
        battle.status = 'selecting';
        this.startTurnTimer(battle);
        this.emitBattleState(battle);
      }
    }, REVEAL_PAUSE_MS);
  }

  public forfeit(uid: string): void {
    const bid = this.userToBattle.get(uid);
    if (!bid) return;
    const battle = this.battles.get(bid);
    if (!battle || battle.settled) return;
    const winnerUid = battle.a.uid === uid ? battle.b.uid : battle.a.uid;
    this.finishBattle(battle, winnerUid, uid);
  }

  private finishBattle(battle: ActiveBattle, winnerUid: string | null, forfeitByUid: string | null): void {
    if (battle.settled) return;
    battle.settled = true;
    battle.status = 'finished';

    if (battle.turnTimer) clearTimeout(battle.turnTimer);
    if (battle.revealTimer) clearTimeout(battle.revealTimer);
    if (battle.a.disconnectTimer) clearTimeout(battle.a.disconnectTimer);
    if (battle.b.disconnectTimer) clearTimeout(battle.b.disconnectTimer);

    const now = Date.now();
    const isDraw = winnerUid === null;
    const isRanked = battle.mode === 'ranked' || battle.mode === 'mat';

    const settlePlayer = (player: PlayerBattleState, opp: PlayerBattleState): BattleSettlementView => {
      const didWin = !isDraw && winnerUid === player.uid;
      const uRow = db.prepare('SELECT * FROM users WHERE uid = ?').get(player.uid) as unknown as DbUserBattleRow;

      let coinsEarned = 0;
      let streakBonus = 0;
      let xpEarned = 0;
      let ratingDelta = 0;
      let nextStreak = Number(uRow.win_streak || 0);
      let bestStreak = Number(uRow.best_win_streak || 0);

      if (didWin) {
        nextStreak += 1;
        if (nextStreak > bestStreak) bestStreak = nextStreak;
        streakBonus = isRanked ? Math.min(45, Math.max(0, (nextStreak - 1) * 15)) : 0;
        coinsEarned += (isRanked ? 120 : 60) + streakBonus;
        xpEarned = isRanked ? 100 : 60;
        if (isRanked) {
          const expected = 1 / (1 + Math.pow(10, (opp.summary.rating - Number(uRow.rating || 1000)) / 400));
          ratingDelta = Math.max(12, Math.round(32 * (1 - expected)));
        }
      } else if (isDraw) {
        coinsEarned += 40;
        xpEarned = 50;
      } else {
        nextStreak = 0;
        coinsEarned += 25;
        xpEarned = 30;
        if (isRanked) {
          const expected = 1 / (1 + Math.pow(10, (opp.summary.rating - Number(uRow.rating || 1000)) / 400));
          ratingDelta = -Math.min(24, Math.max(8, Math.round(32 * expected)));
        }
      }

      const newRating = Math.max(100, Number(uRow.rating || 1000) + ratingDelta);
      const nextCoins = Number(uRow.coins) + coinsEarned;

      db.prepare(`
        UPDATE users SET
          coins = ?,
          total_earned = total_earned + ?,
          wins_count = wins_count + ?,
          losses_count = losses_count + ?,
          draws_count = draws_count + ?,
          rating = ?,
          win_streak = ?,
          best_win_streak = ?,
          updated_at = ?
        WHERE uid = ?
      `).run(
        nextCoins,
        coinsEarned,
        didWin ? 1 : 0,
        !didWin && !isDraw ? 1 : 0,
        isDraw ? 1 : 0,
        newRating,
        nextStreak,
        bestStreak,
        now,
        player.uid,
      );

      const txType = didWin ? 'battle_win' : isDraw ? 'battle_draw' : 'battle_loss';
      const txDesc = didWin
        ? `ניצחון ב-Card-Jitsu מול ${opp.username}`
        : isDraw
          ? `תיקו ב-Card-Jitsu מול ${opp.username}`
          : `השתתפות ב-Card-Jitsu מול ${opp.username}`;
      db.prepare(`
        INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(makeId('btx'), player.uid, txType, coinsEarned, nextCoins, txDesc, battle.id, now);

      const lvl = applyXpAndLevel(player.uid, xpEarned, now);

      // Persist Dojo belt points, stats, win condition achievements & streak
      const dojoSettle = settleDojoProgressTx({
        userId: player.uid,
        mode: battle.mode as CardJitsuMatchMode,
        outcome: didWin ? 'win' : isDraw ? 'draw' : 'loss',
        winCondition: didWin ? battle.winCondition : null,
        now,
      });

      // Update daily battle missions
      incrementUserMission(player.uid, 'play_2_battles', 1);
      if (didWin) incrementUserMission(player.uid, 'win_1_battle', 1);
      if (player.roundsWon > 0) incrementUserMission(player.uid, 'win_3_rounds', player.roundsWon);

      return {
        winnerUid,
        isDraw,
        didWin,
        forfeitByUid,
        winCondition: didWin || (!isDraw && battle.winCondition) ? battle.winCondition : null,
        winningCards: battle.winningCards,
        coinsEarned,
        xpEarned,
        beltPointsEarned: dojoSettle.beltPointsEarned,
        ratingDelta,
        newRating,
        newLevel: lvl.newLevel,
        leveledUp: lvl.leveledUp,
        levelUpBonusCoins: lvl.levelUpBonusCoins,
        streakBonus,
        previousBeltId: dojoSettle.previousBeltId,
        newBeltId: dojoSettle.newBeltId,
        beltPromoted: dojoSettle.beltPromoted,
        ninjaUnlocked: dojoSettle.ninjaUnlocked,
        newAchievements: dojoSettle.newAchievements,
        dojoProgress: dojoSettle.dojoProgress,
      };
    };

    withTransaction(() => {
      battle.settlementA = settlePlayer(battle.a, battle.b);
      battle.settlementB = settlePlayer(battle.b, battle.a);

      db.prepare(`
        UPDATE battles
        SET winner_uid = ?, score_a = ?, score_b = ?, rounds_json = ?, status = 'finished', finished_at = ?
        WHERE id = ?
      `).run(
        winnerUid,
        battle.a.score,
        battle.b.score,
        JSON.stringify(
          battle.history.map((r) => ({
            round: r.round,
            aCardId: r.aCard.id,
            bCardId: r.bCard.id,
            aElement: r.aCard.element,
            bElement: r.bCard.element,
            winnerSide: r.winnerSide,
            reason: r.reason,
          })),
        ),
        now,
        battle.id,
      );
    });

    this.emitBattleState(battle);
    this.sendToUser(battle.a.uid, 'battle:finished', { battleId: battle.id });
    this.sendToUser(battle.b.uid, 'battle:finished', { battleId: battle.id });

    // Keep finished battle snapshot briefly so clients can read victory screen, then clear mappings
    if (battle.cleanupTimer) clearTimeout(battle.cleanupTimer);
    battle.cleanupTimer = setTimeout(() => {
      if (this.userToBattle.get(battle.a.uid) === battle.id) this.userToBattle.delete(battle.a.uid);
      if (this.userToBattle.get(battle.b.uid) === battle.id) this.userToBattle.delete(battle.b.uid);
      this.battles.delete(battle.id);
    }, 60_000);
  }

  public leaveFinishedBattle(uid: string): void {
    const bid = this.userToBattle.get(uid);
    if (!bid) return;
    const battle = this.battles.get(bid);
    if (!battle || battle.status === 'finished') {
      this.userToBattle.delete(uid);
    }
  }

  public attachSocket(uid: string, ws: WebSocket, username = 'שחקן'): void {
    let set = this.sockets.get(uid);
    if (!set) {
      set = new Set();
      this.sockets.set(uid, set);
    }
    set.add(ws);

    // If returning to an active battle, cancel disconnect forfeit timer
    const bid = this.userToBattle.get(uid);
    if (bid) {
      const battle = this.battles.get(bid);
      if (battle) {
        const self = battle.a.uid === uid ? battle.a : battle.b;
        self.connected = true;
        if (self.disconnectTimer) {
          clearTimeout(self.disconnectTimer);
          self.disconnectTimer = null;
        }
        this.emitBattleState(battle);
      }
    }

    arenaMultiplayerHub.handleSocketConnect(uid);
    bombItMultiplayerHub.handleSocketConnect(uid);
    this.sendToUser(uid, 'queue:status', { inQueue: this.isQueued(uid), queueCount: this.queue.length });
    this.sendToUser(uid, 'dojo:mats', { mats: this.getDojoMatPresences() });
    this.broadcastPresence();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { action?: string; cardId?: string; matId?: string };
        if (msg.action === 'queue:join') {
          const res = this.joinQueue(uid);
          if (!res.ok) this.sendToUser(uid, 'battle:error', { error: res.error });
        } else if (msg.action === 'queue:leave') {
          this.leaveQueue(uid);
        } else if (msg.action === 'dojo:mat_join' && typeof msg.matId === 'string') {
          const res = this.joinDojoMat(uid, msg.matId);
          if (!res.ok) this.sendToUser(uid, 'battle:error', { error: res.error });
        } else if (msg.action === 'dojo:mat_leave') {
          this.leaveDojoMat(uid);
        } else if (msg.action === 'dojo:mats_sync') {
          this.sendToUser(uid, 'dojo:mats', { mats: this.getDojoMatPresences() });
        } else if (msg.action === 'battle:select' && typeof msg.cardId === 'string') {
          const res = this.submitCard(uid, msg.cardId);
          if (!res.ok) this.sendToUser(uid, 'battle:error', { error: res.error });
        } else if (msg.action === 'battle:forfeit') {
          this.forfeit(uid);
        } else if (msg.action === 'battle:leave_summary') {
          this.leaveFinishedBattle(uid);
        } else if (msg.action === 'battle:sync') {
          const snap = this.getActiveBattleSnapshotForUser(uid);
          this.sendToUser(uid, 'battle:state', snap);
        } else if (msg.action === 'world:join_room') {
          const m = msg as { roomId?: string };
          worldEngine.joinRoom(uid, typeof m.roomId === 'string' ? m.roomId : 'plaza');
        } else if (msg.action === 'world:move') {
          const m = msg as { x?: number; y?: number; facing?: 'left' | 'right' };
          if (typeof m.x === 'number' && typeof m.y === 'number') {
            worldEngine.move(uid, m.x, m.y, m.facing === 'left' ? 'left' : 'right');
          }
        } else if (msg.action === 'world:chat') {
          const m = msg as { presetId?: string; text?: string };
          worldEngine.chat(uid, { presetId: m.presetId, text: m.text });
        } else if (msg.action === 'world:emote') {
          const m = msg as { emote?: string };
          if (typeof m.emote === 'string') {
            worldEngine.emote(uid, m.emote);
          }
        } else if (typeof msg.action === 'string' && msg.action.startsWith('arena:')) {
          arenaMultiplayerHub.handleMessage(uid, username, msg as Record<string, unknown>);
        } else if (typeof msg.action === 'string' && msg.action.startsWith('bombit:')) {
          bombItMultiplayerHub.handleMessage(uid, username, msg as Record<string, unknown>);
        }
      } catch {
        this.sendToUser(uid, 'battle:error', { error: 'הודעה לא תקינה.' });
      }
    });

    ws.on('close', () => {
      const current = this.sockets.get(uid);
      if (current) {
        current.delete(ws);
        if (current.size === 0) {
          this.sockets.delete(uid);
          worldEngine.disconnect(uid);
          arenaMultiplayerHub.handleSocketDisconnect(uid);
          bombItMultiplayerHub.handleSocketDisconnect(uid);
          this.leaveDojoMat(uid);
          this.queue = this.queue.filter((q) => q.uid !== uid);
          const activeBid = this.userToBattle.get(uid);
          if (activeBid) {
            const battle = this.battles.get(activeBid);
            if (battle && battle.status !== 'finished') {
              const self = battle.a.uid === uid ? battle.a : battle.b;
              self.connected = false;
              this.emitBattleState(battle);
              if (self.disconnectTimer) clearTimeout(self.disconnectTimer);
              self.disconnectTimer = setTimeout(() => {
                if (!this.isOnline(uid) && !battle.settled) {
                  const winnerUid = battle.a.uid === uid ? battle.b.uid : battle.a.uid;
                  this.finishBattle(battle, winnerUid, uid);
                }
              }, DISCONNECT_GRACE_MS);
            }
          }
        }
      }
      this.broadcastPresence();
    });
  }
}

export const multiplayerHub = new MultiplayerHub();

function authenticateWsRequest(req: IncomingMessage): { uid: string; username: string } | null {
  // CSWSH protection: verify Origin matches Host/X-Forwarded-Host when Origin is sent
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host.split(',')[0].trim()) {
        return null;
      }
    } catch {
      return null;
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.uid, u.username FROM sessions s
       JOIN users u ON u.uid = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, Date.now()) as { uid: string; username: string } | undefined;
  return row || null;
}

export function attachWebSocketServer(httpServer: HttpServer): WebSocketServer {
  worldEngine.bindTransport(
    (uid, type, payload) => multiplayerHub.sendToUser(uid, type, payload),
    (type, payload) => multiplayerHub.broadcastAll(type, payload),
  );
  arenaMultiplayerHub.bindTransport(
    (uid, event, payload) => multiplayerHub.sendToUser(uid, event, payload),
    (uid) => multiplayerHub.isOnline(uid),
    () => multiplayerHub.getOnlineUsersWithNames(),
  );
  bombItMultiplayerHub.bindTransport(
    (uid, event, payload) => multiplayerHub.sendToUser(uid, event, payload),
    (uid) => multiplayerHub.isOnline(uid),
  );
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    verifyClient: (info, done) => {
      const auth = authenticateWsRequest(info.req);
      if (!auth) {
        done(false, 401, 'Unauthorized');
        return;
      }
      done(true);
    },
  });

  wss.on('connection', (ws, req) => {
    const auth = authenticateWsRequest(req);
    if (!auth) {
      ws.close(4001, 'Unauthorized');
      return;
    }
    multiplayerHub.attachSocket(auth.uid, ws, auth.username);
  });

  // Periodic ping to detect stale tabs
  const interval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }
  }, 25_000);
  wss.on('close', () => clearInterval(interval));

  return wss;
}
