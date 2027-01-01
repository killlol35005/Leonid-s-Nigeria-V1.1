import { db } from './db';
import {
  DEFAULT_PET_FRIENDSHIP_CONFIG,
  PET_FOOD_CATALOG,
  type ActivePetPresence,
  type CatalogPet,
  type PetFoodDefinition,
  type PetFoodItem,
  type PetFriendshipConfig,
  type PetMoodState,
  type PetMoveStyle,
  type PetRarity,
  type UserPet,
} from '../src/types';

export const PET_FEED_COST_COINS = 20;
export const PET_FEED_COOLDOWN_MS = 0;
const HUNGER_DECAY_PER_HOUR = 8; // Gentle decay: ~12.5 hours from 100 to 0; never kills or deletes pets
const FRIENDSHIP_CONFIG_KEY = 'pet_friendship_config';

const VALID_PET_RARITIES = new Set<PetRarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythical',
]);
const VALID_MOVE_STYLES = new Set<PetMoveStyle>(['hop', 'flutter', 'wobble']);

export function normalizePetRarity(raw: unknown): PetRarity {
  return typeof raw === 'string' && VALID_PET_RARITIES.has(raw as PetRarity)
    ? (raw as PetRarity)
    : 'rare';
}

export function normalizePetMoveStyle(raw: unknown): PetMoveStyle {
  return typeof raw === 'string' && VALID_MOVE_STYLES.has(raw as PetMoveStyle)
    ? (raw as PetMoveStyle)
    : 'hop';
}

export function sanitizePetName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 24);
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function getTodayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}

export function getPetFriendshipConfig(): PetFriendshipConfig {
  try {
    const row = db
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(FRIENDSHIP_CONFIG_KEY) as { value?: string } | undefined;
    if (!row?.value) return { ...DEFAULT_PET_FRIENDSHIP_CONFIG };
    const parsed = JSON.parse(row.value) as Partial<PetFriendshipConfig>;
    return {
      feedPoints: clampInt(parsed.feedPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.feedPoints, 1, 200),
      playPoints: clampInt(parsed.playPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.playPoints, 1, 200),
      interactPoints: clampInt(parsed.interactPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.interactPoints, 1, 200),
      walkPoints: clampInt(parsed.walkPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.walkPoints, 1, 100),
      timePoints: clampInt(parsed.timePoints, DEFAULT_PET_FRIENDSHIP_CONFIG.timePoints, 1, 100),
      playCooldownSec: clampInt(parsed.playCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.playCooldownSec, 0, 3600),
      interactCooldownSec: clampInt(parsed.interactCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.interactCooldownSec, 0, 3600),
      walkCooldownSec: clampInt(parsed.walkCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.walkCooldownSec, 15, 1800),
      timeCooldownSec: clampInt(parsed.timeCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.timeCooldownSec, 30, 3600),
      dailyCapPerPet: clampInt(parsed.dailyCapPerPet, DEFAULT_PET_FRIENDSHIP_CONFIG.dailyCapPerPet, 20, 2000),
    };
  } catch {
    return { ...DEFAULT_PET_FRIENDSHIP_CONFIG };
  }
}

export function savePetFriendshipConfig(raw: Partial<PetFriendshipConfig>): PetFriendshipConfig {
  const next: PetFriendshipConfig = {
    feedPoints: clampInt(raw.feedPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.feedPoints, 1, 200),
    playPoints: clampInt(raw.playPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.playPoints, 1, 200),
    interactPoints: clampInt(raw.interactPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.interactPoints, 1, 200),
    walkPoints: clampInt(raw.walkPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.walkPoints, 1, 100),
    timePoints: clampInt(raw.timePoints, DEFAULT_PET_FRIENDSHIP_CONFIG.timePoints, 1, 100),
    playCooldownSec: clampInt(raw.playCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.playCooldownSec, 0, 3600),
    interactCooldownSec: clampInt(raw.interactCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.interactCooldownSec, 0, 3600),
    walkCooldownSec: clampInt(raw.walkCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.walkCooldownSec, 15, 1800),
    timeCooldownSec: clampInt(raw.timeCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.timeCooldownSec, 30, 3600),
    dailyCapPerPet: clampInt(raw.dailyCapPerPet, DEFAULT_PET_FRIENDSHIP_CONFIG.dailyCapPerPet, 20, 2000),
  };
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(FRIENDSHIP_CONFIG_KEY, JSON.stringify(next));
  return next;
}

export function computeFriendshipProgress(
  points: number,
  xpPerLevelRaw: number,
  maxLevelRaw: number,
): { level: number; xpInLevel: number; xpForNext: number } {
  const xpPerLevel = Math.max(20, Math.round(xpPerLevelRaw || 100));
  const maxLevel = Math.max(2, Math.round(maxLevelRaw || 10));
  const safePoints = Math.max(0, Math.floor(points || 0));
  let remaining = safePoints;
  let level = 1;
  while (level < maxLevel) {
    const req = Math.round(xpPerLevel * (1 + (level - 1) * 0.25));
    if (remaining < req) {
      return { level, xpInLevel: remaining, xpForNext: req };
    }
    remaining -= req;
    level += 1;
  }
  const finalReq = Math.round(xpPerLevel * (1 + (maxLevel - 1) * 0.25));
  return { level: maxLevel, xpInLevel: finalReq, xpForNext: finalReq };
}

export function computeLiveHunger(storedHunger: number, lastFedAt: number | null, acquiredAt: number): number {
  const ref = lastFedAt || acquiredAt || Date.now();
  const elapsedHours = Math.max(0, (Date.now() - ref) / (60 * 60 * 1000));
  return Math.max(10, Math.min(100, Math.round(storedHunger - elapsedHours * HUNGER_DECAY_PER_HOUR)));
}

export function computeLiveHappiness(storedHappiness: number, liveHunger: number): number {
  const blended = storedHappiness * 0.65 + liveHunger * 0.35;
  return Math.max(25, Math.min(100, Math.round(blended)));
}

export function computeLiveEnergy(
  storedEnergy: number,
  lastEnergyAt: number | null,
  status: string,
): number {
  const ref = lastEnergyAt || Date.now();
  const elapsedHours = Math.max(0, (Date.now() - ref) / (60 * 60 * 1000));
  // Pets resting at home gently recharge energy; active pets stay energetic with slight slow drift
  const rate = status === 'home' ? 14 : -2;
  return Math.max(15, Math.min(100, Math.round(storedEnergy + elapsedHours * rate)));
}

export function computeLiveHealth(
  storedHealth: number,
  liveHunger: number,
  liveHappiness: number,
  liveEnergy: number,
): number {
  const wellness = liveHunger * 0.4 + liveHappiness * 0.35 + liveEnergy * 0.25;
  const blended = storedHealth * 0.6 + wellness * 0.4;
  return Math.max(30, Math.min(100, Math.round(blended)));
}

export function computeMoodState(
  liveHunger: number,
  liveHappiness: number,
  liveEnergy: number,
): PetMoodState {
  if (liveEnergy <= 30) return 'sleepy';
  if (liveHunger <= 32) return 'hungry';
  if (liveHappiness >= 86 && liveHunger >= 70 && liveEnergy >= 60) return 'ecstatic';
  if (liveHappiness >= 65) return 'happy';
  return 'normal';
}

export function mapCatalogPetRow(row: Record<string, unknown>): CatalogPet {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description || ''),
    imageUrl: String(row.image_url || ''),
    price: Math.max(0, Number(row.price || 0)),
    rarity: normalizePetRarity(row.rarity),
    moveStyle: normalizePetMoveStyle(row.move_style),
    allowDuplicates: Boolean(row.allow_duplicates),
    active: Boolean(row.active),
    baseStatPower: clampInt(row.base_stat_power, 50, 1, 100),
    baseStatCharm: clampInt(row.base_stat_charm, 50, 1, 100),
    baseStatEnergy: clampInt(row.base_stat_energy, 50, 1, 100),
    friendshipXpPerLevel: clampInt(row.friendship_xp_per_level, 100, 20, 2000),
    friendshipMaxLevel: clampInt(row.friendship_max_level, 10, 2, 50),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function getCatalogPets(includeInactive = false): CatalogPet[] {
  const rows = (
    includeInactive
      ? db.prepare('SELECT * FROM catalog_pets ORDER BY price ASC, created_at ASC').all()
      : db.prepare('SELECT * FROM catalog_pets WHERE active = 1 ORDER BY price ASC, created_at ASC').all()
  ) as Array<Record<string, unknown>>;
  return rows.map(mapCatalogPetRow);
}

export function mapUserPetRow(row: Record<string, unknown>): UserPet {
  const acquiredAt = Number(row.acquired_at || Date.now());
  const lastFedAt = row.last_fed_at !== null && row.last_fed_at !== undefined ? Number(row.last_fed_at) : null;
  const lastPlayAt = row.last_play_at !== null && row.last_play_at !== undefined ? Number(row.last_play_at) : null;
  const lastInteractAt =
    row.last_interact_at !== null && row.last_interact_at !== undefined ? Number(row.last_interact_at) : null;
  const lastWalkCreditAt =
    row.last_walk_credit_at !== null && row.last_walk_credit_at !== undefined
      ? Number(row.last_walk_credit_at)
      : null;
  const lastEnergyAt =
    row.last_energy_at !== null && row.last_energy_at !== undefined ? Number(row.last_energy_at) : null;
  const lastRestAt =
    row.last_rest_at !== null && row.last_rest_at !== undefined ? Number(row.last_rest_at) : null;
  const petStatus = row.status === 'following' ? 'following' : 'home';
  const liveHunger = computeLiveHunger(Number(row.hunger ?? 100), lastFedAt, acquiredAt);
  const liveHappiness = computeLiveHappiness(Number(row.happiness ?? 100), liveHunger);
  const liveEnergy = computeLiveEnergy(Number(row.energy ?? 92), lastEnergyAt, petStatus);
  const liveHealth = computeLiveHealth(Number(row.health ?? 100), liveHunger, liveHappiness, liveEnergy);
  const moodState = computeMoodState(liveHunger, liveHappiness, liveEnergy);
  const xpPerLevel = clampInt(row.species_friendship_xp_per_level, 100, 20, 2000);
  const maxLevel = clampInt(row.species_friendship_max_level, 10, 2, 50);
  const friendshipPoints = Math.max(0, Number(row.friendship_points || 0));
  const progress = computeFriendshipProgress(friendshipPoints, xpPerLevel, maxLevel);
  const todayKey = getTodayKey();
  const dailyFriendshipPoints =
    String(row.daily_friendship_key || '') === todayKey ? Number(row.daily_friendship_points || 0) : 0;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    petId: String(row.pet_id),
    speciesName: String(row.species_name || row.custom_name || ''),
    description: String(row.species_description || ''),
    imageUrl: String(row.species_image_url || ''),
    rarity: normalizePetRarity(row.species_rarity),
    moveStyle: normalizePetMoveStyle(row.species_move_style),
    customName: String(row.custom_name || row.species_name || ''),
    status: petStatus,
    hunger: liveHunger,
    happiness: liveHappiness,
    energy: liveEnergy,
    health: liveHealth,
    moodState,
    lastFedAt,
    lastEnergyAt,
    lastRestAt,
    feedCount: Number(row.feed_count || 0),
    friendshipPoints,
    friendshipLevel: progress.level,
    friendshipXpPerLevel: xpPerLevel,
    friendshipMaxLevel: maxLevel,
    friendshipXpInLevel: progress.xpInLevel,
    friendshipXpForNext: progress.xpForNext,
    lastPlayAt,
    lastInteractAt,
    lastWalkCreditAt,
    playCount: Number(row.play_count || 0),
    interactCount: Number(row.interact_count || 0),
    timeTogetherMs: Number(row.time_together_ms || 0),
    dailyFriendshipPoints,
    homeX: Number(row.home_x ?? 50),
    homeY: Number(row.home_y ?? 68),
    acquiredAt,
    updatedAt: Number(row.updated_at || acquiredAt),
  };
}

const USER_PET_JOIN_SQL = `
  SELECT up.*,
         cp.name AS species_name,
         cp.description AS species_description,
         cp.image_url AS species_image_url,
         cp.rarity AS species_rarity,
         cp.move_style AS species_move_style,
         cp.friendship_xp_per_level AS species_friendship_xp_per_level,
         cp.friendship_max_level AS species_friendship_max_level
  FROM user_pets up
  JOIN catalog_pets cp ON cp.id = up.pet_id
`;

export function getUserPets(userId: string): UserPet[] {
  const rows = db
    .prepare(`${USER_PET_JOIN_SQL} WHERE up.user_id = ? ORDER BY CASE WHEN up.status = 'following' THEN 0 ELSE 1 END, up.acquired_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map(mapUserPetRow);
}

export function getUserHomePets(ownerUid: string): UserPet[] {
  const rows = db
    .prepare(`${USER_PET_JOIN_SQL} WHERE up.user_id = ? AND up.status = 'home' ORDER BY up.acquired_at ASC`)
    .all(ownerUid) as Array<Record<string, unknown>>;
  return rows.map(mapUserPetRow);
}

export function getUserActivePetPresence(userId: string): ActivePetPresence | null {
  const row = db
    .prepare(`${USER_PET_JOIN_SQL} WHERE up.user_id = ? AND up.status = 'following' LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const p = mapUserPetRow(row);
  return {
    instanceId: p.id,
    petId: p.petId,
    name: p.customName,
    speciesName: p.speciesName,
    imageUrl: p.imageUrl,
    rarity: p.rarity,
    moveStyle: p.moveStyle,
    happiness: p.happiness,
    hunger: p.hunger,
    energy: p.energy,
    health: p.health,
    moodState: p.moodState,
    lastFedAt: p.lastFedAt,
    friendshipLevel: p.friendshipLevel,
  };
}

export function getUserPetByInstanceId(userId: string, instanceId: string): UserPet | null {
  const row = db
    .prepare(`${USER_PET_JOIN_SQL} WHERE up.id = ? AND up.user_id = ? LIMIT 1`)
    .get(instanceId, userId) as Record<string, unknown> | undefined;
  return row ? mapUserPetRow(row) : null;
}

export function getPetOwnerCount(petId: string): number {
  const row = db
    .prepare('SELECT COUNT(DISTINCT user_id) AS cnt FROM user_pets WHERE pet_id = ?')
    .get(petId) as { cnt: number } | undefined;
  return Number(row?.cnt || 0);
}

export interface AwardFriendshipResult {
  awarded: number;
  dailyCapped: boolean;
  leveledUp: boolean;
  newLevel: number;
  totalPoints: number;
}

export function awardPetFriendship(
  userId: string,
  instanceId: string,
  requestedPoints: number,
  extraSet?: {
    happinessBoost?: number;
    energyDelta?: number;
    healthDelta?: number;
    timeTogetherAddMs?: number;
    touchColumn?: 'last_play_at' | 'last_interact_at' | 'last_walk_credit_at' | 'last_time_credit_at';
    incrementColumn?: 'play_count' | 'interact_count';
  },
  now = Date.now(),
): AwardFriendshipResult | null {
  const row = db
    .prepare(`${USER_PET_JOIN_SQL} WHERE up.id = ? AND up.user_id = ? LIMIT 1`)
    .get(instanceId, userId) as Record<string, unknown> | undefined;
  if (!row) return null;

  const cfg = getPetFriendshipConfig();
  const todayKey = getTodayKey(now);
  const storedKey = String(row.daily_friendship_key || '');
  const usedToday = storedKey === todayKey ? Number(row.daily_friendship_points || 0) : 0;
  const remainingToday = Math.max(0, cfg.dailyCapPerPet - usedToday);
  const awarded = Math.max(0, Math.min(Math.round(requestedPoints), remainingToday));
  const dailyCapped = requestedPoints > 0 && awarded === 0;

  const prevPoints = Math.max(0, Number(row.friendship_points || 0));
  const nextPoints = prevPoints + awarded;
  const xpPerLevel = clampInt(row.species_friendship_xp_per_level, 100, 20, 2000);
  const maxLevel = clampInt(row.species_friendship_max_level, 10, 2, 50);
  const prevProg = computeFriendshipProgress(prevPoints, xpPerLevel, maxLevel);
  const nextProg = computeFriendshipProgress(nextPoints, xpPerLevel, maxLevel);
  const leveledUp = nextProg.level > prevProg.level;

  const nextDaily = usedToday + awarded;
  const happinessBoost = extraSet?.happinessBoost ? Math.round(extraSet.happinessBoost) : 0;
  const nextHappiness = Math.max(25, Math.min(100, Math.round(Number(row.happiness ?? 100) + happinessBoost)));
  const energyDelta = extraSet?.energyDelta ? Math.round(extraSet.energyDelta) : 0;
  const petStatus = row.status === 'following' ? 'following' : 'home';
  const currentLiveEnergy = computeLiveEnergy(
    Number(row.energy ?? 92),
    row.last_energy_at !== null && row.last_energy_at !== undefined ? Number(row.last_energy_at) : null,
    petStatus,
  );
  const nextEnergy = Math.max(15, Math.min(100, currentLiveEnergy + energyDelta));
  const healthDelta = extraSet?.healthDelta ? Math.round(extraSet.healthDelta) : 0;
  const nextHealth = Math.max(30, Math.min(100, Math.round(Number(row.health ?? 100) + healthDelta)));
  const nextTimeMs = Number(row.time_together_ms || 0) + Math.max(0, Math.round(extraSet?.timeTogetherAddMs || 0));

  const setParts = [
    'friendship_points = ?',
    'friendship_level = ?',
    'daily_friendship_key = ?',
    'daily_friendship_points = ?',
    'happiness = ?',
    'time_together_ms = ?',
    'updated_at = ?',
  ];
  const params: Array<string | number> = [
    nextPoints,
    nextProg.level,
    todayKey,
    nextDaily,
    nextHappiness,
    nextTimeMs,
    now,
  ];
  if (extraSet?.energyDelta !== undefined) {
    setParts.push('energy = ?', 'last_energy_at = ?');
    params.push(nextEnergy, now);
  }
  if (extraSet?.healthDelta !== undefined) {
    setParts.push('health = ?');
    params.push(nextHealth);
  }
  if (extraSet?.touchColumn) {
    setParts.push(`${extraSet.touchColumn} = ?`);
    params.push(now);
  }
  if (extraSet?.incrementColumn) {
    setParts.push(`${extraSet.incrementColumn} = ${extraSet.incrementColumn} + 1`);
  }
  params.push(instanceId, userId);

  db.prepare(`UPDATE user_pets SET ${setParts.join(', ')} WHERE id = ? AND user_id = ?`).run(...params);

  return {
    awarded,
    dailyCapped,
    leveledUp,
    newLevel: nextProg.level,
    totalPoints: nextPoints,
  };
}

export function creditActivePetWalkOrTime(
  userId: string,
  kind: 'walk' | 'time',
  elapsedMs: number,
  now = Date.now(),
): { updated: boolean; result?: AwardFriendshipResult } {
  const row = db
    .prepare(
      `SELECT id, last_walk_credit_at, last_time_credit_at
       FROM user_pets WHERE user_id = ? AND status = 'following' LIMIT 1`,
    )
    .get(userId) as
    | { id: string; last_walk_credit_at?: number | null; last_time_credit_at?: number | null }
    | undefined;
  if (!row) return { updated: false };

  const cfg = getPetFriendshipConfig();
  if (kind === 'walk') {
    const last = Number(row.last_walk_credit_at || 0);
    if (last > 0 && now - last < cfg.walkCooldownSec * 1000) {
      return { updated: false };
    }
    const res = awardPetFriendship(
      userId,
      row.id,
      cfg.walkPoints,
      {
        happinessBoost: 2,
        timeTogetherAddMs: Math.min(elapsedMs, cfg.walkCooldownSec * 1000),
        touchColumn: 'last_walk_credit_at',
      },
      now,
    );
    return { updated: Boolean(res), result: res || undefined };
  }

  const last = Number(row.last_time_credit_at || 0);
  if (last > 0 && now - last < cfg.timeCooldownSec * 1000) {
    return { updated: false };
  }
  const res = awardPetFriendship(
    userId,
    row.id,
    cfg.timePoints,
    {
      timeTogetherAddMs: Math.min(elapsedMs, cfg.timeCooldownSec * 1000),
      touchColumn: 'last_time_credit_at',
    },
    now,
  );
  return { updated: Boolean(res), result: res || undefined };
}

export const PET_FOOD_MAP = new Map<string, PetFoodDefinition>(
  PET_FOOD_CATALOG.map((f) => [f.id, f]),
);

export function ensureStarterPetFood(userId: string): void {
  const row = db
    .prepare('SELECT starter_food_granted FROM users WHERE uid = ?')
    .get(userId) as { starter_food_granted?: number } | undefined;
  if (!row || Number(row.starter_food_granted || 0) === 1) return;
  const now = Date.now();
  const upsert = db.prepare(`
    INSERT INTO user_pet_food (user_id, food_id, quantity, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, food_id) DO NOTHING
  `);
  for (const food of PET_FOOD_CATALOG) {
    if (food.starterQty > 0) {
      upsert.run(userId, food.id, food.starterQty, now);
    }
  }
  db.prepare('UPDATE users SET starter_food_granted = 1 WHERE uid = ?').run(userId);
}

export function getUserPetFoodInventory(userId: string): PetFoodItem[] {
  ensureStarterPetFood(userId);
  const rows = db
    .prepare('SELECT food_id, quantity FROM user_pet_food WHERE user_id = ?')
    .all(userId) as Array<{ food_id: string; quantity: number }>;
  const qtyMap = new Map<string, number>();
  for (const r of rows) {
    qtyMap.set(String(r.food_id), Math.max(0, Number(r.quantity || 0)));
  }
  return PET_FOOD_CATALOG.map((def) => ({
    ...def,
    quantity: qtyMap.get(def.id) || 0,
  }));
}
