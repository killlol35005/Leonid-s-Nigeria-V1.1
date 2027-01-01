import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  attachWebSocketServer,
  getUserMissionsPayload,
  incrementUserMission,
  multiplayerHub,
} from './server/battleEngine';
import {
  adminSetDojoBelt,
  checkUserDojoDeckEligibility,
  completeDojoTutorial,
  forfeitLocalDojoMatch,
  getActiveLocalDojoMatch,
  getDojoProgress,
  getPublicDojoBadge,
  loadCardJitsuCatalog,
  startLocalDojoMatch,
  submitLocalDojoCard,
} from './server/dojoService';
import { BELT_MAP, type CardJitsuBeltId, type CardJitsuDifficulty } from './src/game/cardJitsu/rules';
import { BOMB_IT_MAP_IDS } from './src/game/bombIt/maps';
import { getBombItReward } from './src/game/bombIt/types';
import { DEFAULT_BOMB_IT_CONTROLS, validateBombItControls } from './src/game/bombIt/controls';
import {
  db,
  OREN_BUILDER_UID,
  OREN_BUILDER_USERNAME,
  OREN_BUILDER_USERNAME_LOWER,
  withTransaction,
} from './server/db';
import {
  ADMIN_SNAPSHOT_FILE_PATH,
  ADMIN_SNAPSHOT_RELATIVE_PATH,
  applyAdminSnapshotFileToDb,
  buildAdminSnapshotPayload,
  STAGED_IMAGES_DIR,
} from './server/adminSnapshot';
import {
  AUTHORITATIVE_SNAPSHOT_FILE_PATH,
  AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
  buildManifestObject,
  captureAuthoritativeDbState,
  CHANGE_MANIFEST_FILE_PATH,
  CHANGE_MANIFEST_RELATIVE_PATH,
  ensureAuthoritativeStagingFiles,
  markAllChangesSynced,
  readTrackedSyncState,
  recordAdminSingleChange,
  recordAdminStateTransition,
  type AdminChangeCategory,
  type AdminChangeOperation,
} from './server/adminChangeTracker';
import { buildZipBuffer, type ZipEntry } from './server/zipBuilder';
import { DAILY_MISSION_TEMPLATES, SEED_DAILY_REWARDS, SEED_PACKS } from './server/defaultCatalogData';
import {
  ACHIEVEMENT_DEFS as EGGPLANT_ACHIEVEMENTS,
  COSMETIC_DEFS as EGGPLANT_COSMETICS,
  getDailyMissionsForDay as getEggplantDailyMissions,
  getIsoWeekKey as getEggplantWeekKey,
  getPreviousIsoWeekKey as getEggplantPrevWeekKey,
  getUpgradeCost as getEggplantUpgradeCost,
  getUtcDayKey as getEggplantDayKey,
  STATUE_LEVELS as EGGPLANT_STATUE_LEVELS,
  UPGRADE_DEFS as EGGPLANT_UPGRADES,
} from './server/eggplantEscapeConfig';
import {
  cloneCatalogLayouts,
  DEFAULT_CATALOG_LAYOUTS,
  normalizeCatalogLayouts,
  pruneIdsFromCatalogLayout,
  type CatalogLayoutsConfig,
} from './src/lib/catalogLayouts';
import {
  BUILT_IN_CATEGORY_IDS,
  DEFAULT_ITEM_CATEGORIES,
  generateCategoryId,
  sanitizeCategoryIcon,
  sanitizeCategoryLabel,
  type ItemCategoryDef,
} from './src/lib/itemCategories';
import {
  ADMIN_CATEGORY_TAB_ID_SET,
  WARDROBE_TAB_ID_SET,
  getDefaultSlotForTab,
  inferParentTabForSlot,
  itemEffectiveCategoryId,
  sanitizeAdminCategoryTab,
  type AdminCategoryTabId,
} from './src/lib/wardrobeTabs';
import {
  awardPetFriendship,
  getCatalogPets,
  getPetFriendshipConfig,
  getPetOwnerCount,
  getUserActivePetPresence,
  getUserHomePets,
  getUserPetByInstanceId,
  getUserPetFoodInventory,
  getUserPets,
  mapCatalogPetRow,
  normalizePetMoveStyle,
  normalizePetRarity,
  PET_FEED_COOLDOWN_MS,
  PET_FEED_COST_COINS,
  PET_FOOD_MAP,
  sanitizePetName,
  savePetFriendshipConfig,
} from './server/petService';
import {
  applyCosmeticOverrides,
  canPurchaseCosmeticNow,
  CLOTHING_EDITABLE_SLOTS,
  COSMETIC_ITEMS,
  COSMETIC_MAP,
  DEFAULT_HOME_ITEMS,
  FASHION_EVENTS,
  getActiveFashionRotation,
  getDefaultOverlayRectForSlot,
  HOME_DECOR_MAP,
  HOME_THEME_MAP,
  ISLAND_COLLECTIBLE_MAP,
  ISLAND_SECRET_MAP,
  ISLAND_SECRETS,
  isBuiltInCosmeticId,
  isEditableClothingItem,
  isValidSpeciesId,
  MASTER_EXPLORER_MISSION,
  monsterTransformKey,
  sanitizeChatMessage,
  sanitizeClothingTransform,
  SECRET_RIDDLES,
  SECRET_WORLD_OBJECTS,
  type AvatarSlot,
  type ClothingRenderLayer,
  type ClothingTransform,
  type CosmeticOverrideRecord,
  type CosmeticRarity,
  type CosmeticSource,
  type PlacedHomeItem,
} from './server/worldData';
import { worldEngine } from './server/worldEngine';
import {
  checkRateLimit,
  clearSessionCookie,
  generateRecoveryCode,
  generateSessionToken,
  hashSecret,
  hashToken,
  makeId,
  normalizeRecoveryCode,
  parseCookies,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  setSessionCookie,
  validatePasswordInput,
  validateUsernameInput,
  verifyCsrfRequest,
  verifySecret,
} from './server/security';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set('trust proxy', 1);
const jsonStandard = express.json({ limit: '100kb' });
const jsonUpload = express.json({ limit: '8mb' });
const jsonAdminCommit = express.json({ limit: '25mb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/api/admin/commit') {
    jsonAdminCommit(req, res, next);
    return;
  }
  if (req.path === '/api/admin/uploads') {
    jsonUpload(req, res, next);
    return;
  }
  jsonStandard(req, res, next);
});
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (!err || typeof err !== 'object') {
    next(err);
    return;
  }
  const e = err as { type?: string; status?: number; statusCode?: number };
  if (e.type === 'entity.too.large' || e.status === 413 || e.statusCode === 413) {
    res.status(413).json({
      error: 'גודל הבקשה חורג מהמותר בשרת. כל תמונה מוגבלת ל-4MB ונשלחת בנפרד.',
    });
    return;
  }
  if (e.type === 'entity.parse.failed' || (err instanceof SyntaxError && (e.status === 400 || e.statusCode === 400))) {
    res.status(400).json({ error: 'תוכן הבקשה (JSON) אינו תקין.' });
    return;
  }
  next(err);
});

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
const PUBLIC_IMAGES_DIR = path.resolve(process.cwd(), 'public', 'images');
const CUSTOM_CLOTHES_DIR = path.resolve(process.cwd(), 'public', 'assets', 'custom_clothes');
const UPLOAD_CATEGORIES = ['clothing', 'cards', 'packs', 'items', 'pets', 'other'] as const;
type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];
const UPLOAD_CATEGORY_SET = new Set<string>(UPLOAD_CATEGORIES);
for (const cat of UPLOAD_CATEGORIES) {
  const dir = path.resolve(PUBLIC_IMAGES_DIR, cat);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const stagedDir = path.resolve(STAGED_IMAGES_DIR, cat);
  if (!fs.existsSync(stagedDir)) {
    fs.mkdirSync(stagedDir, { recursive: true });
  }
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const SAFE_UPLOAD_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

function isUploadCategory(value: unknown): value is UploadCategory {
  return typeof value === 'string' && UPLOAD_CATEGORY_SET.has(value);
}

function buildSafeAssetFilename(category: UploadCategory, nameHint: unknown, ext: string): string {
  const rawHint = typeof nameHint === 'string' ? nameHint.trim() : '';
  const slug = rawHint
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const prefix = slug || category;
  const unique = `${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
  return `${prefix}_${unique}.${ext}`;
}

function countImageReferences(urlPath: string): number {
  if (!urlPath) return 0;
  let count = 0;
  const cardRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM catalog_cards WHERE image_url = ?')
    .get(urlPath) as { cnt: number };
  count += Number(cardRow?.cnt || 0);

  const packRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM catalog_packs WHERE image_url = ? OR torn_image_url = ?')
    .get(urlPath, urlPath) as { cnt: number };
  count += Number(packRow?.cnt || 0);

  const cosmeticRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM cosmetic_overrides WHERE image_src = ?')
    .get(urlPath) as { cnt: number };
  count += Number(cosmeticRow?.cnt || 0);

  const petRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM catalog_pets WHERE image_url = ?')
    .get(urlPath) as { cnt: number };
  count += Number(petRow?.cnt || 0);

  for (const item of COSMETIC_ITEMS) {
    if (item.imageSrc === urlPath) {
      count += 1;
    }
  }
  return count;
}

const PUBLIC_IMAGE_URL_RE = /^\/images\/([a-z]+)\/([a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp))$/;
const CUSTOM_CLOTHES_URL_RE = /^\/assets\/custom_clothes\/([a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp))$/;

function collectCandidateImageUrl(set: Set<string>, url: unknown): void {
  if (typeof url === 'string' && (PUBLIC_IMAGE_URL_RE.test(url) || CUSTOM_CLOTHES_URL_RE.test(url))) {
    set.add(url);
  }
}

function cleanupOrphanedPublicImages(candidateUrls: Iterable<string>): number {
  // Runtime cleanup only removes unreferenced STAGED images (data/admin_sync/staged_images/).
  // Tracked project assets in public/images/ and public/assets/custom_clothes/ are ONLY removed
  // safely during the backup-protected AI synchronization workflow.
  let removed = 0;
  for (const url of candidateUrls) {
    const publicMatch = PUBLIC_IMAGE_URL_RE.exec(url);
    if (!publicMatch) continue;
    const category = publicMatch[1];
    const filename = publicMatch[2];
    if (!isUploadCategory(category) || !SAFE_UPLOAD_FILENAME_RE.test(filename)) continue;
    if (countImageReferences(url) > 0) continue;
    const stagedCategoryDir = path.resolve(STAGED_IMAGES_DIR, category);
    const stagedResolved = path.resolve(stagedCategoryDir, filename);
    if (
      stagedCategoryDir.startsWith(STAGED_IMAGES_DIR + path.sep) &&
      stagedResolved.startsWith(stagedCategoryDir + path.sep)
    ) {
      try {
        if (fs.existsSync(stagedResolved)) {
          fs.unlinkSync(stagedResolved);
          removed += 1;
        }
      } catch {
        // Leave intact if filesystem cannot delete
      }
    }
    const trackedPath = path.resolve(PUBLIC_IMAGES_DIR, category, filename);
    if (!fs.existsSync(trackedPath)) {
      try {
        db.prepare('DELETE FROM uploaded_images WHERE filename = ? AND category = ?').run(filename, category);
      } catch {
        // Ignore metadata cleanup errors
      }
    }
  }
  return removed;
}

function tryRecordAdminChange(
  beforeState: ReturnType<typeof captureAuthoritativeDbState> | null,
  req: AuthedRequest,
  source: string,
  extraEntries: Parameters<typeof recordAdminStateTransition>[2] = [],
) {
  return recordAdminStateTransition(
    beforeState,
    {
      adminUid: req.user?.uid ?? null,
      adminUsername: req.user?.username ?? null,
      source,
    },
    extraEntries,
  );
}

function detectImageFormat(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function validateSafeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const val = raw.trim().slice(0, 500);
  if (!val) return '';
  if (
    val.startsWith('/images/') ||
    val.startsWith('/api/uploads/') ||
    val.startsWith('/assets/') ||
    val.startsWith('/src/assets/')
  ) {
    if (val.includes('..') || val.includes('\\') || /[\u0000-\u001f]/.test(val)) return '';
    return val;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function safeJsonParseArray(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  } catch {
    return [];
  }
}

interface DbUserRow {
  uid: string;
  username: string;
  username_lower: string;
  password_hash: string;
  recovery_code_hash: string;
  role: 'user' | 'admin';
  coins: number;
  total_earned: number;
  total_spent: number;
  packs_opened: number;
  wins_count: number;
  losses_count: number;
  draws_count: number;
  xp: number;
  level: number;
  rating: number;
  win_streak: number;
  best_win_streak: number;
  daily_streak: number;
  last_daily_claim_ms: number | null;
  avatar_key: string;
  background_key: string;
  skin_key: string;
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
  seen_cosmetics_json?: string;
  has_selected_character?: number;
  room_theme?: string;
  home_items_json?: string;
  home_privacy?: string;
  allow_friend_requests?: number;
  allow_invites?: number;
  is_system_player?: number;
  last_island_claim_ms?: number | null;
  created_at: number;
  updated_at: number;
}

function isProtectedSystemUser(user: { uid?: string; is_system_player?: number } | null | undefined): boolean {
  if (!user) return false;
  return user.uid === OREN_BUILDER_UID || Number(user.is_system_player) === 1;
}

interface AuthedRequest extends Request {
  user?: DbUserRow;
  sessionTokenHash?: string;
}

function serializeUserPrivate(u: DbUserRow) {
  return {
    uid: u.uid,
    username: u.username,
    usernameLower: u.username_lower,
    role: u.role,
    coins: u.coins,
    totalEarned: u.total_earned,
    totalSpent: u.total_spent,
    packsOpened: u.packs_opened,
    winsCount: u.wins_count || 0,
    lossesCount: u.losses_count || 0,
    drawsCount: u.draws_count || 0,
    xp: u.xp || 0,
    level: u.level || 1,
    rating: u.rating || 1000,
    winStreak: u.win_streak || 0,
    bestWinStreak: u.best_win_streak || 0,
    dailyStreak: u.daily_streak,
    lastDailyClaimAt: u.last_daily_claim_ms,
    lastIslandClaimAt: u.last_island_claim_ms ?? null,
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
    hasSelectedCharacter: Boolean(u.has_selected_character),
    roomTheme: u.room_theme || 'cabin_wood',
    homePrivacy: (u.home_privacy === 'friends' || u.home_privacy === 'private' ? u.home_privacy : 'everyone') as
      | 'everyone'
      | 'friends'
      | 'private',
    allowFriendRequests: u.allow_friend_requests !== 0,
    allowInvites: u.allow_invites !== 0,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

function serializePublicProfile(u: DbUserRow, totalCards: number, uniqueCards: number) {
  return {
    uid: u.uid,
    username: u.username,
    usernameLower: u.username_lower,
    avatarKey: u.avatar_key,
    backgroundKey: u.background_key,
    skinKey: u.skin_key,
    decorationKey: u.decoration_key,
    effectKey: u.effect_key,
    totalCards,
    uniqueCards,
    packsOpened: u.packs_opened,
    winsCount: u.wins_count || 0,
    lossesCount: u.losses_count || 0,
    drawsCount: u.draws_count || 0,
    level: u.level || 1,
    xp: u.xp || 0,
    rating: u.rating || 1000,
    coins: Number(u.coins || 0),
    bestWinStreak: u.best_win_streak || 0,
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
    roomTheme: u.room_theme || 'cabin_wood',
    homePrivacy: (u.home_privacy === 'friends' || u.home_privacy === 'private' ? u.home_privacy : 'everyone') as
      | 'everyone'
      | 'friends'
      | 'private',
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

function parseSeenCosmetics(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

function markCosmeticsSeenInDb(userId: string, idsToMark: string[]): void {
  const cleanIds = idsToMark.filter((id) => typeof id === 'string' && COSMETIC_MAP.has(id));
  if (cleanIds.length === 0) return;
  const row = db.prepare('SELECT seen_cosmetics_json FROM users WHERE uid = ?').get(userId) as
    | { seen_cosmetics_json?: string }
    | undefined;
  const set = new Set(parseSeenCosmetics(row?.seen_cosmetics_json));
  let changed = false;
  for (const id of cleanIds) {
    if (!set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  if (changed) {
    const arr = Array.from(set).slice(-500);
    db.prepare('UPDATE users SET seen_cosmetics_json = ?, updated_at = ? WHERE uid = ?').run(
      JSON.stringify(arr),
      Date.now(),
      userId,
    );
  }
}

const AVATAR_SLOT_CONFIG: Array<{
  slot: AvatarSlot;
  bodyKey: string;
  col: string;
  outfitKey: string;
}> = [
  { slot: 'species', bodyKey: 'avatarSpecies', col: 'avatar_species', outfitKey: 'species' },
  { slot: 'color', bodyKey: 'avatarColor', col: 'avatar_color', outfitKey: 'color' },
  { slot: 'eyeColor', bodyKey: 'avatarEyeColor', col: 'avatar_eye_color', outfitKey: 'eyeColor' },
  { slot: 'eyes', bodyKey: 'avatarEyes', col: 'avatar_eyes', outfitKey: 'eyes' },
  { slot: 'expression', bodyKey: 'avatarExpression', col: 'avatar_expression', outfitKey: 'expression' },
  { slot: 'hat', bodyKey: 'avatarHat', col: 'avatar_hat', outfitKey: 'hat' },
  { slot: 'outfit', bodyKey: 'avatarOutfit', col: 'avatar_outfit', outfitKey: 'outfit' },
  { slot: 'shirt', bodyKey: 'avatarShirt', col: 'avatar_shirt', outfitKey: 'shirt' },
  { slot: 'pants', bodyKey: 'avatarPants', col: 'avatar_pants', outfitKey: 'pants' },
  { slot: 'shoes', bodyKey: 'avatarShoes', col: 'avatar_shoes', outfitKey: 'shoes' },
  { slot: 'glasses', bodyKey: 'avatarGlasses', col: 'avatar_glasses', outfitKey: 'glasses' },
  { slot: 'costume', bodyKey: 'avatarCostume', col: 'avatar_costume', outfitKey: 'costume' },
  { slot: 'accessory', bodyKey: 'avatarAccessory', col: 'avatar_accessory', outfitKey: 'accessory' },
];

function getSavedOutfitsForUser(userId: string) {
  const rows = db
    .prepare(
      'SELECT id, name, data_json, created_at, updated_at FROM saved_outfits WHERE user_id = ? ORDER BY updated_at DESC LIMIT 12',
    )
    .all(userId) as Array<{ id: string; name: string; data_json: string; created_at: number; updated_at: number }>;
  return rows.map((r) => {
    let data: Record<string, string> = {};
    try {
      const parsed = JSON.parse(r.data_json);
      if (parsed && typeof parsed === 'object') data = parsed as Record<string, string>;
    } catch {
      data = {};
    }
    return {
      id: String(r.id),
      name: String(r.name),
      data,
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    };
  });
}

function getOwnedCosmeticsQuantities(userId: string): Record<string, number> {
  const rows = db
    .prepare('SELECT item_id, quantity FROM owned_cosmetics WHERE user_id = ?')
    .all(userId) as Array<{ item_id: string; quantity?: number }>;
  const map: Record<string, number> = {};
  for (const r of rows) {
    const qty = Math.max(0, Math.floor(Number(r.quantity ?? 1)));
    if (qty > 0) map[String(r.item_id)] = qty;
  }
  return map;
}

function getOwnedItemQuantity(userId: string, itemId: string): number {
  const row = db
    .prepare('SELECT quantity FROM owned_cosmetics WHERE user_id = ? AND item_id = ?')
    .get(userId, itemId) as { quantity?: number } | undefined;
  return row ? Math.max(0, Math.floor(Number(row.quantity ?? 1))) : 0;
}

function getOwnedCosmeticsSet(userId: string): Set<string> {
  return new Set(Object.keys(getOwnedCosmeticsQuantities(userId)));
}

function getSecretFashionStatuses(userId: string) {
  const ownedSet = getOwnedCosmeticsSet(userId);
  const ownedFashionCount = Array.from(ownedSet).filter((id) => COSMETIC_MAP.has(id)).length;
  const discoveredSet = new Set(
    (
      db.prepare('SELECT secret_id FROM island_secrets WHERE user_id = ?').all(userId) as Array<{
        secret_id: string;
      }>
    ).map((r) => String(r.secret_id)),
  );
  const islandClaimSet = new Set(
    (
      db.prepare('SELECT island_id FROM island_rewards WHERE user_id = ?').all(userId) as Array<{
        island_id: string;
      }>
    ).map((r) => String(r.island_id)),
  );
  const secretItems = COSMETIC_ITEMS.filter((i) => i.source === 'secret');

  return secretItems.map((item) => {
    const unlocked = ownedSet.has(item.id);
    let canClaim = false;
    let progressCurrent = unlocked ? 1 : 0;
    let progressTarget = 1;
    let progressLabel = unlocked ? 'הושג!' : 'נעול';

    if (!unlocked) {
      if (item.id === 'hat_lost_king_crown') {
        progressLabel = 'פתור את החידה כדי לזכות בכתר';
      } else if (item.id === 'costume_cardboard') {
        progressLabel = 'חפש קופסת קרטון חשודה באורן לה-שיק (חנות בגדים אהובה)';
      } else if (item.id === 'hat_secret_detective') {
        progressLabel = 'חפש רמז קפוא מסתורי בעיירת השלג';
      } else if (item.id === 'acc_ice_wings_secret') {
        const hasAurora = discoveredSet.has('secret_ice_aurora') ? 1 : 0;
        const hasChest = islandClaimSet.has('ice_kingdom') ? 1 : 0;
        progressCurrent = hasAurora + hasChest;
        progressTarget = 2;
        canClaim = progressCurrent >= 2;
        progressLabel = canClaim ? 'מוכן לאיסוף!' : `פנס האורורה + תיבת הקרח (${progressCurrent}/2)`;
      } else if (item.id === 'hat_volcano_horns') {
        const hasDragon = discoveredSet.has('secret_volcano_dragon') ? 1 : 0;
        const hasChest = islandClaimSet.has('volcano_island') ? 1 : 0;
        progressCurrent = hasDragon + hasChest;
        progressTarget = 2;
        canClaim = progressCurrent >= 2;
        progressLabel = canClaim ? 'מוכן לאיסוף!' : `חותם הדרקון + מטמון הלבה (${progressCurrent}/2)`;
      } else if (item.id === 'outfit_crystal_cloak') {
        const hasPrism = discoveredSet.has('secret_crystal_prism') ? 1 : 0;
        const hasFashion = ownedFashionCount >= 5 ? 1 : 0;
        progressCurrent = hasPrism + hasFashion;
        progressTarget = 2;
        canClaim = progressCurrent >= 2;
        progressLabel = canClaim
          ? 'מוכן לאיסוף!'
          : `מנסרת הירח (${hasPrism}/1) · ${Math.min(ownedFashionCount, 5)}/5 פריטים`;
      } else if (item.id === 'acc_explorer_wand') {
        const count = ISLAND_SECRETS.filter((s) => discoveredSet.has(s.id)).length;
        progressCurrent = count;
        progressTarget = ISLAND_SECRETS.length;
        canClaim = count >= ISLAND_SECRETS.length;
        progressLabel = canClaim ? 'מוכן לאיסוף!' : `${count}/${ISLAND_SECRETS.length} סודות איים התגלו`;
      }
    }

    return {
      itemId: item.id,
      unlocked,
      canClaim,
      progressLabel,
      progressCurrent,
      progressTarget,
      method: item.secretMethod || 'quest',
      hint: item.secretHint || item.description || '',
    };
  });
}

function computePlayerAchievements(
  u: DbUserRow,
  ownedFashionCount: number,
  discoveredSecretsCount: number,
  totalCards: number,
) {
  return [
    {
      id: 'ach_fashionista',
      title: 'אספן אופנה',
      description: 'רכוש או פתח 5 פריטי לבוש',
      unlocked: ownedFashionCount >= 5,
      accent: '#7C3AED',
      icon: 'shirt' as const,
    },
    {
      id: 'ach_style_legend',
      title: 'אייקון הסטייל',
      description: 'החזק ב-12 פריטי אופנה בארון',
      unlocked: ownedFashionCount >= 12,
      accent: '#EC4899',
      icon: 'sparkles' as const,
    },
    {
      id: 'ach_secret_hunter',
      title: 'צייד הסודות',
      description: 'גלה לפחות 2 סודות בעולם המשחק',
      unlocked: discoveredSecretsCount >= 2,
      accent: '#F59E0B',
      icon: 'compass' as const,
    },
    {
      id: 'ach_island_master',
      title: 'שליט האיים',
      description: 'גלה את כל 5 סודות האיים',
      unlocked: discoveredSecretsCount >= ISLAND_SECRETS.length,
      accent: '#06B6D4',
      icon: 'crown' as const,
    },
    {
      id: 'ach_battle_champ',
      title: 'אלוף הדוג׳ו',
      description: 'נצח ב-3 קרבות קלפים',
      unlocked: Number(u.wins_count || 0) >= 3,
      accent: '#EA580C',
      icon: 'trophy' as const,
    },
    {
      id: 'ach_card_hoarder',
      title: 'אספן קלפים',
      description: 'אסוף לפחות 15 קלפים',
      unlocked: totalCards >= 15,
      accent: '#0284C7',
      icon: 'layers' as const,
    },
  ];
}

function createSession(req: Request, res: Response, userId: string): void {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_AGE_MS;
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt,
    now,
  );
  setSessionCookie(req, res, token);
}

function loadSessionUser(req: Request): { user: DbUserRow; tokenHash: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.uid = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, Date.now()) as DbUserRow | undefined;
  if (!row || isProtectedSystemUser(row)) return null;
  return { user: row, tokenHash };
}

function requireCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!verifyCsrfRequest(req)) {
      res.status(403).json({ error: 'בקשה נדחתה מטעמי אבטחה.' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = loadSessionUser(req);
  if (!session) {
    res.status(401).json({ error: 'יש להתחבר לחשבון כדי להמשיך.' });
    return;
  }
  req.user = session.user;
  req.sessionTokenHash = session.tokenHash;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'גישה למנהלים בלבד.' });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  return String(req.ip || req.socket.remoteAddress || 'unknown');
}

function getCatalogLayouts(): CatalogLayoutsConfig {
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('catalog_layouts') as { value?: string } | undefined;
  if (!row?.value) return cloneCatalogLayouts(DEFAULT_CATALOG_LAYOUTS);
  try {
    return normalizeCatalogLayouts(JSON.parse(row.value));
  } catch {
    return cloneCatalogLayouts(DEFAULT_CATALOG_LAYOUTS);
  }
}

function saveCatalogLayouts(raw: unknown): CatalogLayoutsConfig {
  const normalized = normalizeCatalogLayouts(raw);
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES ('catalog_layouts', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(JSON.stringify(normalized));
  return normalized;
}

function getItemCategoriesFromDb(includeCounts = false): ItemCategoryDef[] {
  const rows = db
    .prepare(
      `SELECT id, label, icon, parent_tab, default_slot, sort_order, is_builtin, created_at, updated_at
       FROM item_categories
       ORDER BY parent_tab ASC, sort_order ASC, created_at ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  const countMap = new Map<string, number>();
  if (includeCounts) {
    for (const item of COSMETIC_ITEMS) {
      if (item.id.endsWith('_none')) continue;
      // An explicitly empty string categoryId means the item is intentionally uncategorized.
      if (item.categoryId === '') continue;
      const effId = itemEffectiveCategoryId(item);
      countMap.set(effId, (countMap.get(effId) || 0) + 1);
    }
  }

  if (rows.length === 0) {
    return DEFAULT_ITEM_CATEGORIES.map((c) => ({
      ...c,
      itemCount: includeCounts ? countMap.get(c.id) || 0 : undefined,
    }));
  }

  return rows.map((r) => {
    const id = String(r.id);
    const parentTab = sanitizeAdminCategoryTab(r.parent_tab, inferParentTabForSlot(id));
    const defaultSlot =
      typeof r.default_slot === 'string' && r.default_slot.trim()
        ? r.default_slot.trim()
        : BUILT_IN_CATEGORY_IDS.has(id)
          ? id
          : getDefaultSlotForTab(parentTab);
    return {
      id,
      label: String(r.label),
      icon: sanitizeCategoryIcon(r.icon),
      parentTab,
      defaultSlot,
      sortOrder: Number(r.sort_order ?? 0),
      isBuiltIn: Boolean(r.is_builtin) || BUILT_IN_CATEGORY_IDS.has(id),
      itemCount: includeCounts ? countMap.get(id) || 0 : undefined,
      createdAt: Number(r.created_at || 0),
      updatedAt: Number(r.updated_at || 0),
    };
  });
}

function getValidCategoryIdSet(): Set<string> {
  const set = new Set<string>(BUILT_IN_CATEGORY_IDS);
  const rows = db.prepare('SELECT id FROM item_categories').all() as Array<{ id: string }>;
  for (const r of rows) {
    if (r.id) set.add(String(r.id));
  }
  return set;
}

function broadcastItemCategories(): ItemCategoryDef[] {
  const categories = getItemCategoriesFromDb(false);
  multiplayerHub.broadcastAll('catalog:categories_updated', {
    itemCategories: categories,
  });
  return categories;
}

const SEED_PACK_ID_SET = new Set(SEED_PACKS.map((p) => p.id));

function pruneCatalogLayoutsByDeletedIds(deleted: {
  items?: Iterable<string>;
  cards?: Iterable<string>;
  packs?: Iterable<string>;
  pets?: Iterable<string>;
}): void {
  let layouts = getCatalogLayouts();
  let changed = false;

  if (deleted.items) {
    const itemIds = Array.from(deleted.items);
    if (itemIds.length > 0) {
      const r1 = pruneIdsFromCatalogLayout(layouts, 'clothing', itemIds);
      layouts = r1.layouts;
      changed = changed || r1.changed;
      const r2 = pruneIdsFromCatalogLayout(layouts, 'furniture', itemIds);
      layouts = r2.layouts;
      changed = changed || r2.changed;
    }
  }
  if (deleted.cards) {
    const cardIds = Array.from(deleted.cards);
    if (cardIds.length > 0) {
      const r = pruneIdsFromCatalogLayout(layouts, 'cards', cardIds);
      layouts = r.layouts;
      changed = changed || r.changed;
    }
  }
  if (deleted.packs) {
    const packIds = Array.from(deleted.packs);
    if (packIds.length > 0) {
      const r = pruneIdsFromCatalogLayout(layouts, 'packs', packIds);
      layouts = r.layouts;
      changed = changed || r.changed;
    }
  }
  if (deleted.pets) {
    const petIds = Array.from(deleted.pets);
    if (petIds.length > 0) {
      const r = pruneIdsFromCatalogLayout(layouts, 'pets', petIds);
      layouts = r.layouts;
      changed = changed || r.changed;
    }
  }

  if (changed) {
    saveCatalogLayouts(layouts);
  }
}

function getCatalogPayload() {
  const cards = (db.prepare('SELECT * FROM catalog_cards ORDER BY rowid ASC').all() as Array<Record<string, unknown>>).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    rarity: String(c.rarity),
    coinValue: Number(c.coin_value),
    description: String(c.description),
    imageUrl: c.image_url ? String(c.image_url) : undefined,
    element: ['fire', 'water', 'snow'].includes(String(c.element)) ? String(c.element) : 'water',
    power: Math.max(2, Math.min(12, Math.round(Number(c.power) || 7))),
    active: Boolean(c.active),
    archivedAt: c.archived_at !== null && c.archived_at !== undefined ? Number(c.archived_at) : null,
  }));
  const packs = (db.prepare('SELECT * FROM catalog_packs ORDER BY price ASC').all() as Array<Record<string, unknown>>).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    description: String(p.description),
    tier: String(p.tier),
    price: Number(p.price),
    cardCount: Math.max(1, Math.min(10, Number(p.card_count) || 5)),
    accentColor: String(p.accent_color),
    oddsCommon: Number(p.odds_common),
    oddsRare: Number(p.odds_rare),
    oddsEpic: Number(p.odds_epic),
    oddsLegendary: Number(p.odds_legendary),
    imageUrl: p.image_url ? String(p.image_url) : undefined,
    tornImageUrl: p.torn_image_url ? String(p.torn_image_url) : undefined,
    cardPool: safeJsonParseArray(p.card_pool_json),
    isSpecialOffer: Boolean(p.is_special_offer),
    originalPrice: p.original_price !== null && p.original_price !== undefined ? Number(p.original_price) : null,
    badgeText: p.badge_text ? String(p.badge_text) : '',
    active: Boolean(p.active),
    archivedAt: p.archived_at !== null && p.archived_at !== undefined ? Number(p.archived_at) : null,
  }));
  return {
    cards,
    packs,
    pets: getCatalogPets(false),
    clothingTransforms: getClothingTransformsMap(),
    clothingMonsterTransforms: getClothingMonsterTransformsMap(),
    clothingPermissions: getClothingPermissionsMap(),
    cosmeticOverrides: getCosmeticOverridesList(),
    deletedCosmeticIds: getDeletedCosmeticIds(),
    catalogLayouts: getCatalogLayouts(),
    itemCategories: getItemCategoriesFromDb(false),
  };
}

function getCosmeticOverridesList(): CosmeticOverrideRecord[] {
  const rows = db
    .prepare(
      `SELECT id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
              layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_at
       FROM cosmetic_overrides ORDER BY updated_at ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    let overlayRect: { x: number; y: number; w: number; h: number; rotate?: number } | undefined;
    if (typeof r.overlay_rect_json === 'string' && r.overlay_rect_json.trim()) {
      try {
        const parsed = JSON.parse(r.overlay_rect_json) as Record<string, unknown>;
        if (
          parsed &&
          Number.isFinite(Number(parsed.x)) &&
          Number.isFinite(Number(parsed.y)) &&
          Number.isFinite(Number(parsed.w)) &&
          Number.isFinite(Number(parsed.h))
        ) {
          overlayRect = {
            x: Number(parsed.x),
            y: Number(parsed.y),
            w: Number(parsed.w),
            h: Number(parsed.h),
            rotate: Number.isFinite(Number(parsed.rotate)) ? Number(parsed.rotate) : undefined,
          };
        }
      } catch {
        overlayRect = undefined;
      }
    }
    const layer: ClothingRenderLayer | undefined =
      r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? r.layer : undefined;
    return {
      id: String(r.id),
      slot: String(r.slot) as AvatarSlot,
      categoryId: r.category_id !== null && r.category_id !== undefined ? String(r.category_id) : '',
      name: String(r.name),
      description: String(r.description || ''),
      priceCoins: Number(r.price_coins || 0),
      rarity: String(r.rarity || 'common') as CosmeticRarity,
      source: String(r.source || 'shop') as CosmeticSource,
      imageSrc: r.image_src ? String(r.image_src) : '',
      swatch: r.swatch ? String(r.swatch) : '#7C3AED',
      secondary: r.secondary ? String(r.secondary) : '#FFFFFF',
      layer,
      overlayRect,
      eventId: r.event_id ? String(r.event_id) : '',
      freeStarter: Boolean(r.free_starter),
      isCustom: Boolean(r.is_custom),
      archived: Boolean(r.archived),
      updatedAt: Number(r.updated_at || 0),
    };
  });
}

function getDeletedCatalogItemsList(): Array<{ type: 'item' | 'card' | 'pack' | 'pet'; id: string; deletedAt: number }> {
  const rows = db
    .prepare('SELECT item_type, item_id, deleted_at FROM deleted_catalog_items ORDER BY item_type ASC, item_id ASC')
    .all() as Array<{ item_type: string; item_id: string; deleted_at: number }>;
  return rows
    .filter((r) => r.item_type === 'item' || r.item_type === 'card' || r.item_type === 'pack' || r.item_type === 'pet')
    .map((r) => ({
      type: r.item_type as 'item' | 'card' | 'pack' | 'pet',
      id: String(r.item_id),
      deletedAt: Number(r.deleted_at || 0),
    }));
}

function getDeletedCosmeticIds(): string[] {
  const rows = db
    .prepare("SELECT item_id FROM deleted_catalog_items WHERE item_type = 'item' ORDER BY item_id ASC")
    .all() as Array<{ item_id: string }>;
  return rows.map((r) => String(r.item_id));
}

function syncCosmeticsFromDb(): CosmeticOverrideRecord[] {
  const list = getCosmeticOverridesList();
  const deletedIds = getDeletedCosmeticIds();
  applyCosmeticOverrides(list, deletedIds);
  return list;
}

// Apply tracked project-state snapshot (src/data/adminCatalogSnapshot.json) on fresh or updated clones
const startupSnapshotResult = applyAdminSnapshotFileToDb();
if (startupSnapshotResult.applied) {
  console.log(`Applied tracked admin snapshot from ${ADMIN_SNAPSHOT_RELATIVE_PATH}`);
}

// Hydrate persistent admin cosmetic edits & custom items on startup
syncCosmeticsFromDb();

// Ensure runtime change tracking manifest & authoritative snapshot exist (does NOT touch tracked src/data/adminCatalogSnapshot.json)
ensureAuthoritativeStagingFiles();

function getClothingTransformsMap(): Record<string, ClothingTransform> {
  const rows = db
    .prepare(
      `SELECT item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
       FROM clothing_transforms`,
    )
    .all() as Array<Record<string, unknown>>;
  const out: Record<string, ClothingTransform> = {};
  for (const r of rows) {
    const itemId = String(r.item_id);
    const meta = COSMETIC_MAP.get(itemId);
    if (!isEditableClothingItem(meta)) continue;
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
  return out;
}

function getClothingMonsterTransformsMap(): Record<string, ClothingTransform> {
  const rows = db
    .prepare(
      `SELECT item_id, species_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
       FROM clothing_monster_transforms`,
    )
    .all() as Array<Record<string, unknown>>;
  const out: Record<string, ClothingTransform> = {};
  for (const r of rows) {
    const itemId = String(r.item_id);
    const speciesId = String(r.species_id);
    const meta = COSMETIC_MAP.get(itemId);
    if (!isEditableClothingItem(meta) || !isValidSpeciesId(speciesId)) continue;
    const layer =
      r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? r.layer : 'front';
    out[monsterTransformKey(itemId, speciesId)] = {
      itemId,
      speciesId,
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
  return out;
}

function getClothingPermissionsMap(): Record<string, boolean> {
  const rows = db
    .prepare('SELECT item_id, allow_personal_edit FROM clothing_edit_permissions')
    .all() as Array<{ item_id: string; allow_personal_edit: number }>;
  const out: Record<string, boolean> = {};
  for (const r of rows) {
    out[String(r.item_id)] = Number(r.allow_personal_edit) !== 0;
  }
  return out;
}

function isPersonalEditAllowed(itemId: string): boolean {
  const row = db
    .prepare('SELECT allow_personal_edit FROM clothing_edit_permissions WHERE item_id = ?')
    .get(itemId) as { allow_personal_edit: number } | undefined;
  return row ? Number(row.allow_personal_edit) !== 0 : true;
}

function getUserClothingTransformsMap(userId: string): Record<string, ClothingTransform> {
  const rows = db
    .prepare(
      `SELECT item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
       FROM user_clothing_transforms
       WHERE user_id = ?`,
    )
    .all(userId) as Array<Record<string, unknown>>;
  const out: Record<string, ClothingTransform> = {};
  for (const r of rows) {
    const itemId = String(r.item_id);
    const meta = COSMETIC_MAP.get(itemId);
    if (!isEditableClothingItem(meta)) continue;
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
  return out;
}

function getFullUserState(userId: string) {
  const user = db.prepare('SELECT * FROM users WHERE uid = ?').get(userId) as DbUserRow | undefined;
  if (!user) return null;

  const cardRows = db
    .prepare('SELECT card_id, user_id AS owner_id, count, first_acquired_at, updated_at FROM user_cards WHERE user_id = ? AND count > 0')
    .all(userId) as Array<{ card_id: string; owner_id: string; count: number; first_acquired_at: number; updated_at: number }>;

  const userCards: Record<string, { cardId: string; ownerId: string; count: number; firstAcquiredAt: number; updatedAt: number }> = {};
  let totalCards = 0;
  for (const r of cardRows) {
    totalCards += Number(r.count);
    userCards[r.card_id] = {
      cardId: r.card_id,
      ownerId: r.owner_id,
      count: Number(r.count),
      firstAcquiredAt: Number(r.first_acquired_at),
      updatedAt: Number(r.updated_at),
    };
  }

  const transactions = (
    db
      .prepare('SELECT tx_id, user_id, type, amount, balance_after, description, ref_id, created_at FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(userId) as Array<Record<string, unknown>>
  ).map((t) => ({
    txId: String(t.tx_id),
    ownerId: String(t.user_id),
    type: String(t.type),
    amount: Number(t.amount),
    balanceAfter: Number(t.balance_after),
    description: String(t.description),
    refId: t.ref_id ? String(t.ref_id) : undefined,
    createdAt: Number(t.created_at),
  }));

  const friendships = (
    db
      .prepare('SELECT * FROM friendships WHERE user_a = ? OR user_b = ? ORDER BY updated_at DESC LIMIT 60')
      .all(userId, userId) as Array<Record<string, unknown>>
  ).map((f) => ({
    id: String(f.id),
    userIds: [String(f.user_a), String(f.user_b)],
    requesterUid: String(f.requester_uid),
    recipientUid: String(f.recipient_uid),
    requesterUsername: String(f.requester_username),
    recipientUsername: String(f.recipient_username),
    status: String(f.status),
    createdAt: Number(f.created_at),
    updatedAt: Number(f.updated_at),
  }));

  const friendProfiles: Record<
    string,
    ReturnType<typeof serializePublicProfile> & { activePet?: ReturnType<typeof getUserActivePetPresence> }
  > = {};
  const friendUids = Array.from(
    new Set(
      friendships
        .filter((f) => f.status === 'accepted')
        .map((f) => (f.requesterUid === userId ? f.recipientUid : f.requesterUid)),
    ),
  );
  for (const fuid of friendUids) {
    const fRow = db.prepare('SELECT * FROM users WHERE uid = ?').get(fuid) as DbUserRow | undefined;
    if (!fRow) continue;
    const stats = db
      .prepare('SELECT COALESCE(SUM(count), 0) AS total, COUNT(*) AS uniq FROM user_cards WHERE user_id = ? AND count > 0')
      .get(fuid) as { total: number; uniq: number };
    friendProfiles[fuid] = {
      ...serializePublicProfile(fRow, Number(stats.total), Number(stats.uniq)),
      activePet: getUserActivePetPresence(fuid),
    };
  }

  const gifts = (
    db
      .prepare('SELECT * FROM gifts WHERE sender_uid = ? OR recipient_uid = ? ORDER BY created_at DESC LIMIT 60')
      .all(userId, userId) as Array<Record<string, unknown>>
  ).map((g) => ({
    id: String(g.id),
    participantIds: [String(g.sender_uid), String(g.recipient_uid)],
    senderUid: String(g.sender_uid),
    senderUsername: String(g.sender_username),
    recipientUid: String(g.recipient_uid),
    recipientUsername: String(g.recipient_username),
    cardId: String(g.card_id),
    cardName: String(g.card_name),
    itemType: String(g.item_type || 'card') === 'furniture' ? 'furniture' : 'card',
    rarity: String(g.rarity),
    status: String(g.status),
    message: String(g.message || ''),
    isWrapped: Boolean(g.is_wrapped),
    wrapStyle: String(g.wrap_style || 'classic_box'),
    wrapColor: String(g.wrap_color || 'blue'),
    wrapPattern: String(g.wrap_pattern || 'solid'),
    openedAt: g.opened_at !== null && g.opened_at !== undefined ? Number(g.opened_at) : null,
    createdAt: Number(g.created_at),
    updatedAt: Number(g.updated_at),
  }));

  const trades = (
    db
      .prepare('SELECT * FROM trades WHERE sender_uid = ? OR recipient_uid = ? ORDER BY created_at DESC LIMIT 60')
      .all(userId, userId) as Array<Record<string, unknown>>
  ).map((t) => ({
    id: String(t.id),
    participantIds: [String(t.sender_uid), String(t.recipient_uid)],
    senderUid: String(t.sender_uid),
    senderUsername: String(t.sender_username),
    recipientUid: String(t.recipient_uid),
    recipientUsername: String(t.recipient_username),
    offerCardId: String(t.offer_card_id),
    offerCardName: String(t.offer_card_name),
    offerRarity: String(t.offer_rarity),
    requestCardId: String(t.request_card_id),
    requestCardName: String(t.request_card_name),
    requestRarity: String(t.request_rarity),
    status: String(t.status),
    message: String(t.message || ''),
    createdAt: Number(t.created_at),
    updatedAt: Number(t.updated_at),
  }));

  const notifications = (
    db
      .prepare('SELECT * FROM notifications WHERE recipient_uid = ? ORDER BY created_at DESC LIMIT 40')
      .all(userId) as Array<Record<string, unknown>>
  ).map((n) => ({
    id: String(n.id),
    recipientUid: String(n.recipient_uid),
    senderUid: String(n.sender_uid),
    type: String(n.type),
    title: String(n.title),
    body: String(n.body),
    read: Boolean(n.read),
    refId: n.ref_id ? String(n.ref_id) : undefined,
    createdAt: Number(n.created_at),
  }));

  const battleHistory = (
    db
      .prepare(
        `SELECT * FROM battles
         WHERE (player_a = ? OR player_b = ?) AND status = 'finished'
         ORDER BY created_at DESC LIMIT 20`,
      )
      .all(userId, userId) as Array<Record<string, unknown>>
  ).map((b) => {
    const isA = String(b.player_a) === userId;
    const winnerUid = b.winner_uid ? String(b.winner_uid) : null;
    return {
      id: String(b.id),
      mode: String(b.mode) === 'friend' ? 'friend' : 'ranked',
      opponentUid: isA ? String(b.player_b) : String(b.player_a),
      opponentUsername: isA ? String(b.player_b_username) : String(b.player_a_username),
      myScore: isA ? Number(b.score_a) : Number(b.score_b),
      oppScore: isA ? Number(b.score_b) : Number(b.score_a),
      result: winnerUid === null ? 'draw' : winnerUid === userId ? 'win' : 'loss',
      createdAt: Number(b.created_at),
      finishedAt: b.finished_at ? Number(b.finished_at) : null,
    };
  });

  const now = Date.now();
  const challenges = (
    db
      .prepare(
        `SELECT * FROM battle_challenges
         WHERE (challenger_uid = ? OR target_uid = ?) AND status = 'pending' AND expires_at > ?
         ORDER BY created_at DESC LIMIT 20`,
      )
      .all(userId, userId, now) as Array<Record<string, unknown>>
  ).map((ch) => ({
    id: String(ch.id),
    challengerUid: String(ch.challenger_uid),
    challengerUsername: String(ch.challenger_username),
    targetUid: String(ch.target_uid),
    targetUsername: String(ch.target_username),
    status: String(ch.status),
    battleId: ch.battle_id ? String(ch.battle_id) : null,
    createdAt: Number(ch.created_at),
    expiresAt: Number(ch.expires_at),
  }));

  const missions = getUserMissionsPayload(userId);
  const ownedCosmeticQuantities = getOwnedCosmeticsQuantities(userId);
  const ownedCosmetics = Object.keys(ownedCosmeticQuantities);

  let homeItems: PlacedHomeItem[] = DEFAULT_HOME_ITEMS;
  if (user.home_items_json) {
    try {
      const parsed = JSON.parse(user.home_items_json);
      if (Array.isArray(parsed)) homeItems = parsed as PlacedHomeItem[];
    } catch {
      homeItems = DEFAULT_HOME_ITEMS;
    }
  }

  const unreadMessagesRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM direct_messages WHERE recipient_uid = ? AND read = 0')
    .get(userId) as { cnt: number };

  const islandClaimRows = db
    .prepare('SELECT island_id, last_claimed_at FROM island_rewards WHERE user_id = ?')
    .all(userId) as Array<{ island_id: string; last_claimed_at: number }>;
  const islandClaims: Record<string, number> = {};
  for (const r of islandClaimRows) {
    islandClaims[String(r.island_id)] = Number(r.last_claimed_at);
  }
  if (user.last_island_claim_ms && !islandClaims.island) {
    islandClaims.island = Number(user.last_island_claim_ms);
  }

  const discoveredSecrets = (
    db.prepare('SELECT secret_id FROM island_secrets WHERE user_id = ?').all(userId) as Array<{ secret_id: string }>
  ).map((r) => String(r.secret_id));

  const claimedSpecialMissions = (
    db.prepare('SELECT claim_id FROM user_special_claims WHERE user_id = ?').all(userId) as Array<{ claim_id: string }>
  ).map((r) => String(r.claim_id));

  return {
    user: serializeUserPrivate(user),
    profile: serializePublicProfile(user, totalCards, cardRows.length),
    userCards,
    transactions,
    friendships,
    friendProfiles,
    gifts,
    trades,
    notifications,
    missions,
    battleHistory,
    challenges,
    ownedCosmetics,
    ownedCosmeticQuantities,
    seenCosmetics: parseSeenCosmetics(user.seen_cosmetics_json),
    savedOutfits: getSavedOutfitsForUser(userId),
    userPets: getUserPets(userId),
    homeItems,
    unreadMessagesCount: Number(unreadMessagesRow?.cnt || 0),
    islandClaims,
    discoveredSecrets,
    claimedSpecialMissions,
    friendLocations: worldEngine.getPlayerLocationsFor(friendUids),
    blockedUsers: getBlockedUsersFor(userId),
    petFoodInventory: getUserPetFoodInventory(userId),
  };
}

function isBlockedEitherWay(uidA: string, uidB: string): boolean {
  if (!uidA || !uidB || uidA === uidB) return false;
  const row = db
    .prepare(
      'SELECT 1 AS hit FROM blocked_users WHERE (blocker_uid = ? AND blocked_uid = ?) OR (blocker_uid = ? AND blocked_uid = ?) LIMIT 1',
    )
    .get(uidA, uidB, uidB, uidA);
  return Boolean(row);
}

function getBlockedUsersFor(uid: string): Array<{ uid: string; username: string; createdAt: number }> {
  const rows = db
    .prepare(
      'SELECT blocked_uid, blocked_username, created_at FROM blocked_users WHERE blocker_uid = ? ORDER BY created_at DESC',
    )
    .all(uid) as Array<{ blocked_uid: string; blocked_username: string; created_at: number }>;
  return rows.map((r) => ({
    uid: String(r.blocked_uid),
    username: String(r.blocked_username || ''),
    createdAt: Number(r.created_at || 0),
  }));
}

const VALID_WRAP_STYLES = new Set(['classic_box', 'royal_ribbon', 'starlight_bag', 'snow_parcel', 'crystal_chest']);
const VALID_WRAP_COLORS = new Set(['blue', 'red', 'gold', 'purple', 'emerald', 'pink']);
const VALID_WRAP_PATTERNS = new Set(['solid', 'stripes', 'stars', 'hearts', 'snowflakes']);

function normalizeGiftWrapPayload(body: Record<string, unknown> | undefined) {
  const isWrapped = Boolean(body?.isWrapped);
  const rawStyle = typeof body?.wrapStyle === 'string' ? body.wrapStyle : 'classic_box';
  const rawColor = typeof body?.wrapColor === 'string' ? body.wrapColor : 'blue';
  const rawPattern = typeof body?.wrapPattern === 'string' ? body.wrapPattern : 'solid';
  return {
    isWrapped: isWrapped ? 1 : 0,
    wrapStyle: VALID_WRAP_STYLES.has(rawStyle) ? rawStyle : 'classic_box',
    wrapColor: VALID_WRAP_COLORS.has(rawColor) ? rawColor : 'blue',
    wrapPattern: VALID_WRAP_PATTERNS.has(rawPattern) ? rawPattern : 'solid',
  };
}

function getAdminSettingHash(): string | null {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('admin_passcode_hash') as
    | { value: string }
    | undefined;
  return row?.value || null;
}

function isAdminPasscodeConfigured(): boolean {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  return envPass.length > 0 || Boolean(getAdminSettingHash());
}

// Apply CSRF protection to all state-changing API routes
app.use('/api', requireCsrf);

// ---------- AUTH ROUTES ----------
app.get('/api/auth/me', (req: Request, res: Response) => {
  const session = loadSessionUser(req);
  if (!session) {
    res.json({ authenticated: false, state: null });
    return;
  }
  const state = getFullUserState(session.user.uid);
  res.json({ authenticated: true, state });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  if (!checkRateLimit(`reg_${getClientIp(req)}`, 12, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'יותר מדי ניסיונות הרשמה. נסה שוב בעוד מספר דקות.' });
    return;
  }
  const rawRegUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (rawRegUsername === OREN_BUILDER_USERNAME_LOWER || rawRegUsername === OREN_BUILDER_UID) {
    res.status(409).json({ error: 'שם המשתמש כבר תפוס. בחר שם משתמש אחר.' });
    return;
  }
  const uCheck = validateUsernameInput(req.body?.username);
  if (!uCheck.ok) {
    res.status(400).json({ error: uCheck.error });
    return;
  }
  const pCheck = validatePasswordInput(req.body?.password);
  if (!pCheck.ok) {
    res.status(400).json({ error: pCheck.error });
    return;
  }
  if (req.body?.confirmPassword !== pCheck.password) {
    res.status(400).json({ error: 'הסיסמאות אינן תואמות.' });
    return;
  }

  const existing = db.prepare('SELECT uid FROM users WHERE username_lower = ?').get(uCheck.lower);
  if (existing) {
    res.status(409).json({ error: 'שם המשתמש כבר תפוס. בחר שם משתמש אחר.' });
    return;
  }

  const uid = makeId('usr');
  const passwordHash = hashSecret(pCheck.password);
  const recoveryCode = generateRecoveryCode();
  const recoveryHash = hashSecret(normalizeRecoveryCode(recoveryCode));
  const now = Date.now();

  try {
    withTransaction(() => {
      db.prepare(`
        INSERT INTO users (
          uid, username, username_lower, password_hash, recovery_code_hash,
          role, coins, total_earned, total_spent, packs_opened, wins_count, losses_count, draws_count,
          xp, level, rating, win_streak, best_win_streak, daily_streak,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'user', 1000, 1000, 0, 0, 0, 0, 0, 0, 1, 1000, 0, 0, 0, ?, ?)
      `).run(uid, uCheck.username, uCheck.lower, passwordHash, recoveryHash, now, now);

      db.prepare(`
        INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
        VALUES (?, ?, 'starter', 1000, 1000, 'בונוס הצטרפות לשחקן חדש', 'welcome', ?)
      `).run(makeId('tx'), uid, now);

    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      res.status(409).json({ error: 'שם המשתמש כבר תפוס. בחר שם משתמש אחר.' });
      return;
    }
    res.status(500).json({ error: 'שגיאה ביצירת החשבון.' });
    return;
  }

  createSession(req, res, uid);
  const state = getFullUserState(uid);
  res.status(201).json({ state, recoveryCode });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login_${ip}`, 20, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'יותר מדי ניסיונות התחברות. המתן מספר דקות ונסה שוב.' });
    return;
  }

  const rawLoginUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (rawLoginUsername === OREN_BUILDER_USERNAME_LOWER || rawLoginUsername === OREN_BUILDER_UID) {
    res.status(401).json({ error: 'שם משתמש או סיסמה שגויים.' });
    return;
  }
  const uCheck = validateUsernameInput(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!uCheck.ok || !password) {
    res.status(401).json({ error: 'שם משתמש או סיסמה שגויים.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE username_lower = ?').get(uCheck.lower) as
    | DbUserRow
    | undefined;
  if (!user || isProtectedSystemUser(user) || !verifySecret(password, user.password_hash)) {
    res.status(401).json({ error: 'שם משתמש או סיסמה שגויים.' });
    return;
  }

  createSession(req, res, user.uid);
  const state = getFullUserState(user.uid);
  res.json({ state });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const session = loadSessionUser(req);
  if (session) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.tokenHash);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/recover', (req: Request, res: Response) => {
  if (!checkRateLimit(`rec_${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'יותר מדי ניסיונות שחזור. נסה שוב בעוד מספר דקות.' });
    return;
  }

  const rawRecUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (rawRecUsername === OREN_BUILDER_USERNAME_LOWER || rawRecUsername === OREN_BUILDER_UID) {
    res.status(401).json({ error: 'שם משתמש או קוד שחזור שגויים.' });
    return;
  }
  const uCheck = validateUsernameInput(req.body?.username);
  const rawCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode : '';
  const pCheck = validatePasswordInput(req.body?.newPassword);
  if (!uCheck.ok || !rawCode.trim()) {
    res.status(400).json({ error: 'שם משתמש או קוד שחזור לא תקינים.' });
    return;
  }
  if (!pCheck.ok) {
    res.status(400).json({ error: pCheck.error });
    return;
  }
  if (req.body?.confirmPassword !== pCheck.password) {
    res.status(400).json({ error: 'הסיסמאות אינן תואמות.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE username_lower = ?').get(uCheck.lower) as
    | DbUserRow
    | undefined;
  const normalizedCode = normalizeRecoveryCode(rawCode);
  if (!user || isProtectedSystemUser(user) || !verifySecret(normalizedCode, user.recovery_code_hash)) {
    res.status(401).json({ error: 'שם משתמש או קוד שחזור שגויים.' });
    return;
  }

  const newPasswordHash = hashSecret(pCheck.password);
  const newRecoveryCode = generateRecoveryCode();
  const newRecoveryHash = hashSecret(normalizeRecoveryCode(newRecoveryCode));
  const now = Date.now();

  withTransaction(() => {
    db.prepare(
      'UPDATE users SET password_hash = ?, recovery_code_hash = ?, updated_at = ? WHERE uid = ?',
    ).run(newPasswordHash, newRecoveryHash, now, user.uid);
    // Revoke all old sessions after password reset
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.uid);
  });

  createSession(req, res, user.uid);
  const state = getFullUserState(user.uid);
  res.json({ state, recoveryCode: newRecoveryCode });
});

// ---------- PUBLIC CATALOG ----------
app.get('/api/catalog', (_req: Request, res: Response) => {
  res.json(getCatalogPayload());
});

app.get('/images/:category/:filename', (req: Request, res: Response) => {
  const category = String(req.params.category || '');
  const filename = String(req.params.filename || '');
  if (!isUploadCategory(category) || !SAFE_UPLOAD_FILENAME_RE.test(filename)) {
    res.status(404).json({ error: 'קובץ לא נמצא.' });
    return;
  }
  const stagedCategoryDir = path.resolve(STAGED_IMAGES_DIR, category);
  const stagedResolved = path.resolve(stagedCategoryDir, filename);
  let resolved = '';
  if (
    stagedCategoryDir.startsWith(STAGED_IMAGES_DIR + path.sep) &&
    stagedResolved.startsWith(stagedCategoryDir + path.sep) &&
    fs.existsSync(stagedResolved)
  ) {
    resolved = stagedResolved;
  } else {
    const categoryDir = path.resolve(PUBLIC_IMAGES_DIR, category);
    const publicResolved = path.resolve(categoryDir, filename);
    if (
      categoryDir.startsWith(PUBLIC_IMAGES_DIR + path.sep) &&
      publicResolved.startsWith(categoryDir + path.sep) &&
      fs.existsSync(publicResolved)
    ) {
      resolved = publicResolved;
    }
  }
  if (!resolved) {
    res.status(404).json({ error: 'קובץ לא נמצא.' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', resolved.startsWith(STAGED_IMAGES_DIR + path.sep) ? 'no-cache' : 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!SAFE_UPLOAD_FILENAME_RE.test(filename)) {
    res.status(404).json({ error: 'קובץ לא נמצא.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'קובץ לא נמצא.' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

app.get('/api/clothing-transforms', (_req: Request, res: Response) => {
  res.json({
    transforms: getClothingTransformsMap(),
    monsterTransforms: getClothingMonsterTransformsMap(),
    permissions: getClothingPermissionsMap(),
  });
});

// ---------- PLAYER PERSONAL CLOTHING TRANSFORMS ----------
app.get('/api/me/clothing-transforms', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({
    transforms: getUserClothingTransformsMap(req.user!.uid),
    permissions: getClothingPermissionsMap(),
  });
});

app.put('/api/me/clothing-transforms/:itemId', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.uid;
  const itemId = String(req.params.itemId || '').trim();
  const meta = COSMETIC_MAP.get(itemId);
  if (!isEditableClothingItem(meta)) {
    res.status(404).json({ error: 'פריט הלבוש לא נמצא או אינו ניתן לעריכה.' });
    return;
  }
  if (!userOwnsCosmeticOrDecor(userId, itemId)) {
    res.status(403).json({ error: 'ניתן להתאים אישית רק פריטים שבבעלותך.' });
    return;
  }
  if (!isPersonalEditAllowed(itemId)) {
    res.status(403).json({ error: 'ההנהלה נעלה פריט זה לעריכה אישית.' });
    return;
  }
  if (!req.body || typeof req.body !== 'object') {
    res.status(400).json({ error: 'נתוני מיקום לא תקינים.' });
    return;
  }
  const clean = sanitizeClothingTransform(meta, req.body as Record<string, unknown>);
  const now = Date.now();
  db.prepare(`
    INSERT INTO user_clothing_transforms (
      user_id, item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, item_id) DO UPDATE SET
      offset_x = excluded.offset_x,
      offset_y = excluded.offset_y,
      width = excluded.width,
      height = excluded.height,
      scale = excluded.scale,
      rotation = excluded.rotation,
      layer = excluded.layer,
      display_order = excluded.display_order,
      updated_at = excluded.updated_at
  `).run(
    userId,
    clean.itemId,
    clean.offsetX,
    clean.offsetY,
    clean.width,
    clean.height,
    clean.scale,
    clean.rotation,
    clean.layer,
    clean.order,
    now,
  );
  const saved: ClothingTransform = { ...clean, updatedAt: now };
  worldEngine.refreshPlayerAvatar(userId);
  res.json({ transform: saved });
});

app.delete('/api/me/clothing-transforms/:itemId', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.uid;
  const itemId = String(req.params.itemId || '').trim();
  if (!itemId) {
    res.status(400).json({ error: 'מזהה פריט לא תקין.' });
    return;
  }
  db.prepare('DELETE FROM user_clothing_transforms WHERE user_id = ? AND item_id = ?').run(userId, itemId);
  worldEngine.refreshPlayerAvatar(userId);
  res.json({ ok: true, itemId });
});

// ---------- PLAYER STATE ----------
app.get('/api/state', requireAuth, (req: AuthedRequest, res: Response) => {
  const state = getFullUserState(req.user!.uid);
  res.json({ state });
});

// ---------- DAILY REWARD ----------
app.post('/api/daily/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  try {
    const result = withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as unknown as DbUserRow;
      const now = Date.now();
      const twentyHours = 20 * 60 * 60 * 1000;
      const fortyEightHours = 48 * 60 * 60 * 1000;
      if (user.last_daily_claim_ms && now - user.last_daily_claim_ms < twentyHours) {
        throw new Error('DAILY_ALREADY_CLAIMED');
      }
      const nextStreak =
        user.last_daily_claim_ms && now - user.last_daily_claim_ms <= fortyEightHours
          ? user.daily_streak + 1
          : 1;
      const amount = SEED_DAILY_REWARDS[(nextStreak - 1) % SEED_DAILY_REWARDS.length];
      const nextCoins = user.coins + amount;

      db.prepare(
        `UPDATE users SET coins = ?, total_earned = total_earned + ?, daily_streak = ?, last_daily_claim_ms = ?, updated_at = ?
         WHERE uid = ?`,
      ).run(nextCoins, amount, nextStreak, now, now, uid);

      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, 'daily', ?, ?, ?, ?, ?)`,
      ).run(makeId('daily'), uid, amount, nextCoins, `פרס יומי · יום ${nextStreak}`, `streak_${nextStreak}`, now);

      return { amount, streak: nextStreak };
    });
    res.json({ ...result, state: getFullUserState(uid) });
  } catch (err) {
    if (err instanceof Error && err.message === 'DAILY_ALREADY_CLAIMED') {
      res.status(409).json({ error: 'כבר אספת את הפרס היומי שלך. חזור מחר!' });
      return;
    }
    res.status(500).json({ error: 'שגיאה באיסוף הפרס היומי.' });
  }
});

// ---------- LEADERBOARD ----------
app.get('/api/leaderboard', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const onlineSet = new Set(multiplayerHub.getOnlineUids());
  const friendRows = db
    .prepare("SELECT requester_uid, recipient_uid FROM friendships WHERE (user_a = ? OR user_b = ?) AND status = 'accepted'")
    .all(me.uid, me.uid) as Array<{ requester_uid: string; recipient_uid: string }>;
  const friendSet = new Set(friendRows.map((f) => (f.requester_uid === me.uid ? f.recipient_uid : f.requester_uid)));

  const rows = db
    .prepare(
      `SELECT u.uid, u.username, u.avatar_key, u.decoration_key, u.level, u.xp, u.rating,
              u.wins_count, u.losses_count, u.draws_count, u.best_win_streak,
              COALESCE(SUM(CASE WHEN uc.count > 0 THEN uc.count ELSE 0 END), 0) AS total_cards,
              COUNT(CASE WHEN uc.count > 0 THEN 1 END) AS unique_cards
       FROM users u
       LEFT JOIN user_cards uc ON uc.user_id = u.uid
       GROUP BY u.uid
       ORDER BY u.rating DESC, u.wins_count DESC, u.level DESC
       LIMIT 50`,
    )
    .all() as Array<Record<string, unknown>>;

  const entries = rows.map((r, idx) => ({
    rank: idx + 1,
    uid: String(r.uid),
    username: String(r.username),
    avatarKey: String(r.avatar_key),
    decorationKey: String(r.decoration_key),
    level: Number(r.level || 1),
    xp: Number(r.xp || 0),
    rating: Number(r.rating || 1000),
    winsCount: Number(r.wins_count || 0),
    lossesCount: Number(r.losses_count || 0),
    drawsCount: Number(r.draws_count || 0),
    bestWinStreak: Number(r.best_win_streak || 0),
    uniqueCards: Number(r.unique_cards || 0),
    totalCards: Number(r.total_cards || 0),
    isFriend: friendSet.has(String(r.uid)),
    online: onlineSet.has(String(r.uid)),
  }));

  res.json({ entries });
});

// ---------- PUBLIC PLAYER PROFILE & COLLECTION ----------
app.get('/api/players/:uid/collection', requireAuth, (req: AuthedRequest, res: Response) => {
  const targetUid = String(req.params.uid || '').trim();
  const target = db.prepare('SELECT * FROM users WHERE uid = ?').get(targetUid) as unknown as DbUserRow | undefined;
  if (!target) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }
  const rows = db
    .prepare('SELECT card_id, count FROM user_cards WHERE user_id = ? AND count > 0')
    .all(targetUid) as Array<{ card_id: string; count: number }>;
  const totalCards = rows.reduce((sum, r) => sum + Number(r.count), 0);
  const ownedCounts: Record<string, number> = {};
  for (const r of rows) {
    ownedCounts[r.card_id] = Number(r.count);
  }
  const ownedCosmeticsRows = db
    .prepare('SELECT item_id FROM owned_cosmetics WHERE user_id = ?')
    .all(targetUid) as Array<{ item_id: string }>;
  const ownedFashionCount = ownedCosmeticsRows.filter((r) => COSMETIC_MAP.has(String(r.item_id))).length;
  const discoveredSecretsRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM island_secrets WHERE user_id = ?')
    .get(targetUid) as { cnt: number };
  const discoveredSecretsCount = Number(discoveredSecretsRow?.cnt || 0);
  res.json({
    profile: {
      ...serializePublicProfile(target, totalCards, rows.length),
      activePet: getUserActivePetPresence(targetUid),
    },
    ownedCounts,
    online: multiplayerHub.isOnline(targetUid),
    ownedCosmeticsCount: ownedFashionCount,
    discoveredSecretsCount,
    dojoInfo: getPublicDojoBadge(targetUid),
    achievements: computePlayerAchievements(target, ownedFashionCount, discoveredSecretsCount, totalCards),
  });
});

// ---------- DAILY MISSIONS CLAIM ----------
app.post('/api/missions/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const missionId = typeof req.body?.missionId === 'string' ? req.body.missionId : '';
  const tpl = DAILY_MISSION_TEMPLATES.find((m) => m.id === missionId);
  if (!tpl) {
    res.status(404).json({ error: 'המשימה לא נמצאה.' });
    return;
  }
  const dateKey = new Date().toISOString().slice(0, 10);

  try {
    const result = withTransaction(() => {
      const row = db
        .prepare('SELECT progress, claimed FROM user_missions WHERE user_id = ? AND date_key = ? AND mission_id = ?')
        .get(uid, dateKey, missionId) as { progress: number; claimed: number } | undefined;
      if (!row || Number(row.progress) < tpl.target) {
        throw new Error('NOT_COMPLETE');
      }
      if (row.claimed) {
        throw new Error('ALREADY_CLAIMED');
      }
      const now = Date.now();
      db.prepare('UPDATE user_missions SET claimed = 1, updated_at = ? WHERE user_id = ? AND date_key = ? AND mission_id = ?').run(
        now,
        uid,
        dateKey,
        missionId,
      );

      const u = db.prepare('SELECT coins, xp, level FROM users WHERE uid = ?').get(uid) as {
        coins: number;
        xp: number;
        level: number;
      };
      let nextCoins = Number(u.coins) + tpl.rewardCoins;
      let level = Number(u.level || 1);
      let xp = Number(u.xp || 0) + tpl.rewardXp;
      let levelUpBonus = 0;
      while (xp >= level * 150) {
        xp -= level * 150;
        level += 1;
        levelUpBonus += level * 100;
      }
      nextCoins += levelUpBonus;

      db.prepare(
        'UPDATE users SET coins = ?, total_earned = total_earned + ?, xp = ?, level = ?, updated_at = ? WHERE uid = ?',
      ).run(nextCoins, tpl.rewardCoins + levelUpBonus, xp, level, now, uid);

      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, 'mission', ?, ?, ?, ?, ?)`,
      ).run(makeId('msn'), uid, tpl.rewardCoins, nextCoins - levelUpBonus, `משימה יומית: ${tpl.title}`, missionId, now);

      if (levelUpBonus > 0) {
        db.prepare(
          `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
           VALUES (?, ?, 'level_up', ?, ?, ?, ?, ?)`,
        ).run(makeId('lvl'), uid, levelUpBonus, nextCoins, `עלייה לרמה ${level}! בונוס התקדמות`, `level_${level}`, now);
      }

      return { rewardCoins: tpl.rewardCoins, rewardXp: tpl.rewardXp, levelUpBonus, newLevel: level };
    });

    res.json({ ...result, state: getFullUserState(uid) });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'ALREADY_CLAIMED') {
      res.status(409).json({ error: 'כבר אספת את פרס המשימה הזו היום.' });
      return;
    }
    if (code === 'NOT_COMPLETE') {
      res.status(400).json({ error: 'המשימה עדיין לא הושלמה.' });
      return;
    }
    res.status(500).json({ error: 'שגיאה באיסוף פרס המשימה.' });
  }
});

// ---------- FRIEND BATTLE CHALLENGES ----------
app.post('/api/challenges/send', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid : '';
  if (!targetUid || targetUid === me.uid) {
    res.status(400).json({ error: 'שחקן יעד לא תקין.' });
    return;
  }
  const target = db
    .prepare('SELECT uid, username, allow_invites FROM users WHERE uid = ?')
    .get(targetUid) as { uid: string; username: string; allow_invites?: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }
  const [userA, userB] = [me.uid, target.uid].sort();
  const friendship = db
    .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
    .get(userA, userB);
  if (!friendship) {
    res.status(403).json({ error: 'אפשר לאתגר חברים מאושרים בלבד.' });
    return;
  }
  if (target.allow_invites === 0) {
    res.status(403).json({ error: `${target.username} כיבה קבלת הזמנות לקרבות בהגדרות.` });
    return;
  }
  const myDeckElig = checkUserDojoDeckEligibility(me.uid);
  if (!myDeckElig.ok) {
    res.status(400).json({ error: myDeckElig.error || 'אין לך מספיק קלפים באוסף האישי לקרב.' });
    return;
  }
  const targetDeckElig = checkUserDojoDeckEligibility(target.uid, undefined, { username: target.username });
  if (!targetDeckElig.ok) {
    res.status(400).json({ error: targetDeckElig.error || `לשחקן ${target.username} אין מספיק קלפים באוסף האישי לקרב.` });
    return;
  }

  const now = Date.now();
  const expiresAt = now + 5 * 60 * 1000;
  const challengeId = makeId('chl');
  withTransaction(() => {
    db.prepare(
      `UPDATE battle_challenges SET status = 'expired'
       WHERE challenger_uid = ? AND target_uid = ? AND status = 'pending'`,
    ).run(me.uid, target.uid);
    db.prepare(
      `INSERT INTO battle_challenges (id, challenger_uid, challenger_username, target_uid, target_username, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
    ).run(challengeId, me.uid, me.username, target.uid, target.username, now, expiresAt);
    db.prepare(
      `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
       VALUES (?, ?, ?, 'battle_challenge', 'אתגר לקרב קלפים!', ?, 0, ?, ?)`,
    ).run(makeId('ntf'), target.uid, me.uid, `${me.username} מזמין אותך לקרב יסודות בזירה!`, challengeId, now);
  });

  multiplayerHub.sendToUser(target.uid, 'challenge:incoming', {
    id: challengeId,
    challengerUid: me.uid,
    challengerUsername: me.username,
    targetUid: target.uid,
    targetUsername: target.username,
    status: 'pending',
    createdAt: now,
    expiresAt,
  });

  res.json({ challengeId, state: getFullUserState(me.uid) });
});

app.post('/api/challenges/respond', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
  const accept = Boolean(req.body?.accept);

  const ch = db.prepare('SELECT * FROM battle_challenges WHERE id = ?').get(challengeId) as
    | Record<string, unknown>
    | undefined;
  if (!ch || ch.target_uid !== me.uid || ch.status !== 'pending' || Number(ch.expires_at) < Date.now()) {
    res.status(400).json({ error: 'האתגר פג תוקף או אינו תקף.' });
    return;
  }

  if (!accept) {
    db.prepare("UPDATE battle_challenges SET status = 'declined' WHERE id = ?").run(challengeId);
    multiplayerHub.sendToUser(String(ch.challenger_uid), 'challenge:declined', {
      challengeId,
      byUsername: me.username,
    });
    res.json({ accepted: false, state: getFullUserState(me.uid) });
    return;
  }

  const challengerUid = String(ch.challenger_uid);
  const resBattle = multiplayerHub.createBattleWithError(challengerUid, me.uid, 'friend');
  if (!resBattle.battle) {
    const isMyFault = resBattle.failingUid === me.uid;
    res.status(400).json({
      error:
        (isMyFault ? resBattle.error : resBattle.otherUserError || resBattle.error) ||
        'לא ניתן להתחיל את הקרב כרגע.',
    });
    return;
  }
  const battle = resBattle.battle;
  db.prepare("UPDATE battle_challenges SET status = 'accepted', battle_id = ? WHERE id = ?").run(battle.id, challengeId);
  multiplayerHub.sendToUser(challengerUid, 'challenge:accepted', { challengeId, battleId: battle.id });

  res.json({ accepted: true, battleId: battle.id, state: getFullUserState(me.uid) });
});

// ---------- BUY & OPEN PACK (SERVER-AUTHORITATIVE RANDOM CARDS) ----------
const recentPackOpenRequests = new Map<string, number>();

app.post('/api/packs/open', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const packId = typeof req.body?.packId === 'string' ? req.body.packId : '';
  const requestId =
    typeof req.body?.requestId === 'string' ? req.body.requestId.trim().slice(0, 80) : '';
  if (!packId) {
    res.status(400).json({ error: 'חבילה לא תקינה.' });
    return;
  }

  // Prevent duplicate submission / animation replay exploits via requestId
  if (requestId) {
    const nowMs = Date.now();
    for (const [k, exp] of recentPackOpenRequests) {
      if (exp < nowMs) recentPackOpenRequests.delete(k);
    }
    const dedupeKey = `${uid}:${requestId}`;
    if (recentPackOpenRequests.has(dedupeKey)) {
      res.status(409).json({ error: 'החבילה כבר נפתחה.' });
      return;
    }
    recentPackOpenRequests.set(dedupeKey, nowMs + 60_000);
  }

  try {
    const pulled = withTransaction(() => {
      const pack = db.prepare('SELECT * FROM catalog_packs WHERE id = ? AND active = 1').get(packId) as
        | Record<string, unknown>
        | undefined;
      if (!pack) throw new Error('PACK_NOT_FOUND');

      const price = Number(pack.price);
      const user = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as unknown as DbUserRow;
      if (user.coins < price) throw new Error('INSUFFICIENT_COINS');

      const activeCards = db.prepare('SELECT * FROM catalog_cards WHERE active = 1').all() as Array<Record<string, unknown>>;
      if (activeCards.length === 0) throw new Error('NO_CARDS');

      const configuredPool = new Set(safeJsonParseArray(pack.card_pool_json));
      const poolCards =
        configuredPool.size > 0
          ? activeCards.filter((c) => configuredPool.has(String(c.id)))
          : activeCards;
      const effectiveCards = poolCards.length > 0 ? poolCards : activeCards;

      const byRarity: Record<string, Array<Record<string, unknown>>> = {
        common: effectiveCards.filter((c) => c.rarity === 'common'),
        rare: effectiveCards.filter((c) => c.rarity === 'rare'),
        epic: effectiveCards.filter((c) => c.rarity === 'epic'),
        legendary: effectiveCards.filter((c) => c.rarity === 'legendary'),
      };

      const oc = Number(pack.odds_common);
      const or = oc + Number(pack.odds_rare);
      const oe = or + Number(pack.odds_epic);
      const cardCount = Math.max(1, Math.min(10, Number(pack.card_count) || 5));

      const results: Array<Record<string, unknown>> = [];
      for (let i = 0; i < cardCount; i++) {
        const roll = Math.random() * 100;
        const rar = roll < oc ? 'common' : roll < or ? 'rare' : roll < oe ? 'epic' : 'legendary';
        const pool = byRarity[rar].length > 0 ? byRarity[rar] : effectiveCards;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        results.push(chosen);
      }

      const now = Date.now();
      const nextCoins = user.coins - price;

      db.prepare(
        `UPDATE users SET coins = ?, total_spent = total_spent + ?, packs_opened = packs_opened + 1, updated_at = ?
         WHERE uid = ?`,
      ).run(nextCoins, price, now, uid);

      const upsertCard = db.prepare(`
        INSERT INTO user_cards (user_id, card_id, count, first_acquired_at, updated_at)
        VALUES (?, ?, 1, ?, ?)
        ON CONFLICT(user_id, card_id) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
      `);
      for (const c of results) {
        upsertCard.run(uid, String(c.id), now, now);
      }

      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, 'pack', ?, ?, ?, ?, ?)`,
      ).run(makeId('pack'), uid, -price, nextCoins, `רכישת ${String(pack.name)} (${cardCount} קלפים)`, packId, now);

      incrementUserMission(uid, 'open_1_pack', 1);

      return results.map((c) => ({
        id: String(c.id),
        name: String(c.name),
        rarity: String(c.rarity),
        coinValue: Number(c.coin_value),
        description: String(c.description),
        imageUrl: c.image_url ? String(c.image_url) : undefined,
        element: ['fire', 'water', 'snow'].includes(String(c.element)) ? String(c.element) : 'water',
        power: Math.max(2, Math.min(12, Math.round(Number(c.power) || 7))),
        active: Boolean(c.active),
      }));
    });

    res.json({ cards: pulled, state: getFullUserState(uid) });
  } catch (err) {
    if (requestId) {
      recentPackOpenRequests.delete(`${uid}:${requestId}`);
    }
    if (err instanceof Error && err.message === 'INSUFFICIENT_COINS') {
      res.status(400).json({ error: 'אין מספיק מטבעות לרכישת החבילה.' });
      return;
    }
    if (err instanceof Error && err.message === 'PACK_NOT_FOUND') {
      res.status(404).json({ error: 'החבילה לא נמצאה.' });
      return;
    }
    if (err instanceof Error && err.message === 'NO_CARDS') {
      res.status(400).json({ error: 'אין עדיין קלפים פעילים בחנות. הוסף קלפים דרך פאנל הניהול.' });
      return;
    }
    res.status(500).json({ error: 'שגיאה בפתיחת החבילה.' });
  }
});

// ---------- FRIENDS ----------
app.post('/api/friends/settings', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  if (isProtectedSystemUser(me)) {
    res.status(403).json({ error: 'לא ניתן לשנות הגדרות של דמות מערכת.' });
    return;
  }
  const b = req.body || {};
  const updates: Array<[string, string | number]> = [];
  if (typeof b.homePrivacy === 'string') {
    if (!['everyone', 'friends', 'private'].includes(b.homePrivacy)) {
      res.status(400).json({ error: 'הגדרת פרטיות לא תקינה.' });
      return;
    }
    updates.push(['home_privacy', b.homePrivacy]);
  }
  if (typeof b.allowFriendRequests === 'boolean') {
    updates.push(['allow_friend_requests', b.allowFriendRequests ? 1 : 0]);
  }
  if (typeof b.allowInvites === 'boolean') {
    updates.push(['allow_invites', b.allowInvites ? 1 : 0]);
  }
  if (updates.length > 0) {
    const sql = updates.map(([col]) => `${col} = ?`).join(', ');
    db.prepare(`UPDATE users SET ${sql}, updated_at = ? WHERE uid = ?`).run(
      ...updates.map(([, val]) => val),
      Date.now(),
      me.uid,
    );
  }
  res.json({ state: getFullUserState(me.uid) });
});

app.post('/api/friends/invite', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
  const activity = typeof req.body?.activity === 'string' ? req.body.activity.trim() : '';
  const ACTIVITY_LABELS: Record<string, { title: string; roomId: string }> = {
    dojo: { title: 'דוג׳ו הקלפים', roomId: 'dojo' },
    home: { title: `המערה של ${me.username}`, roomId: `home_${me.uid}` },
    island: { title: 'אי ההרפתקאות', roomId: 'island' },
    ice_kingdom: { title: 'ממלכת הקרח', roomId: 'ice_kingdom' },
    monster_forest: { title: 'יער המפלצות', roomId: 'monster_forest' },
    volcano_island: { title: 'אי הר הגעש', roomId: 'volcano_island' },
    crystal_island: { title: 'אי הקריסטל', roomId: 'crystal_island' },
    mystery_island: { title: 'אי המסתורין', roomId: 'mystery_island' },
  };
  const info = ACTIVITY_LABELS[activity];
  if (!info || !targetUid || targetUid === me.uid) {
    res.status(400).json({ error: 'הזמנה לא תקינה.' });
    return;
  }
  if (!checkRateLimit(`invite:${me.uid}`, 10, 60_000)) {
    res.status(429).json({ error: 'שלחת יותר מדי הזמנות. המתן רגע.' });
    return;
  }
  const target = db
    .prepare('SELECT uid, username, allow_invites FROM users WHERE uid = ?')
    .get(targetUid) as { uid: string; username: string; allow_invites?: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'החבר לא נמצא.' });
    return;
  }
  const [userA, userB] = [me.uid, target.uid].sort();
  if (isBlockedEitherWay(me.uid, target.uid)) {
    res.status(403).json({ error: 'לא ניתן להזמין שחקן זה.' });
    return;
  }
  const friendship = db
    .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
    .get(userA, userB);
  if (!friendship) {
    res.status(403).json({ error: 'ניתן להזמין רק חברים מאושרים.' });
    return;
  }
  if (target.allow_invites === 0) {
    res.status(403).json({ error: `${target.username} כיבה קבלת הזמנות בהגדרות.` });
    return;
  }
  const now = Date.now();
  const notifId = makeId('ntf');
  db.prepare(
    `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
     VALUES (?, ?, ?, 'activity_invite', ?, ?, 0, ?, ?)`,
  ).run(notifId, target.uid, me.uid, `הזמנה אל ${info.title}`, `${me.username} מזמין אותך להצטרף אל ${info.title}!`, info.roomId, now);

  multiplayerHub.sendToUser(target.uid, 'invite:incoming', {
    fromUid: me.uid,
    fromUsername: me.username,
    activity,
    roomId: info.roomId,
    label: info.title,
  });
  multiplayerHub.sendToUser(target.uid, 'social:refresh', {
    kind: 'invite',
    fromUsername: me.username,
    message: `${me.username} מזמין אותך אל ${info.title}!`,
  });
  res.json({ ok: true, state: getFullUserState(me.uid) });
});

app.post('/api/friends/join', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const friendUid = typeof req.body?.friendUid === 'string' ? req.body.friendUid.trim() : '';
  const check = worldEngine.canJoinFriend(me.uid, friendUid);
  if (!check.ok) {
    res.status(check.status).json({ error: check.error });
    return;
  }
  res.json({ ok: true, roomId: check.roomId, safeRoomId: check.safeRoomId });
});

app.post('/api/blocks/block', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
  if (!targetUid || targetUid === me.uid) {
    res.status(400).json({ error: 'לא ניתן לחסום שחקן זה.' });
    return;
  }
  const target = db
    .prepare('SELECT uid, username FROM users WHERE uid = ?')
    .get(targetUid) as { uid: string; username: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }
  const now = Date.now();
  const [userA, userB] = [me.uid, target.uid].sort();
  withTransaction(() => {
    db.prepare(
      `INSERT INTO blocked_users (blocker_uid, blocked_uid, blocked_username, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(blocker_uid, blocked_uid) DO UPDATE SET blocked_username = excluded.blocked_username`,
    ).run(me.uid, target.uid, target.username, now);
    db.prepare('DELETE FROM friendships WHERE user_a = ? AND user_b = ?').run(userA, userB);
  });
  multiplayerHub.sendToUser(target.uid, 'social:refresh', { kind: 'friend_removed' });
  res.json({ ok: true, state: getFullUserState(me.uid) });
});

app.post('/api/blocks/unblock', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';
  if (!targetUid) {
    res.status(400).json({ error: 'חסר מזהה שחקן.' });
    return;
  }
  db.prepare('DELETE FROM blocked_users WHERE blocker_uid = ? AND blocked_uid = ?').run(me.uid, targetUid);
  res.json({ ok: true, state: getFullUserState(me.uid) });
});

app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawRecipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim() : '';
  const isOrenLookup =
    rawRecipientUid === OREN_BUILDER_UID ||
    rawUsername === OREN_BUILDER_USERNAME ||
    rawUsername.toLowerCase() === OREN_BUILDER_USERNAME_LOWER;

  let target: { uid: string; username: string; allow_friend_requests?: number } | undefined;
  if (isOrenLookup) {
    target = db
      .prepare('SELECT uid, username, allow_friend_requests FROM users WHERE uid = ?')
      .get(OREN_BUILDER_UID) as { uid: string; username: string; allow_friend_requests?: number } | undefined;
  } else {
    const uCheck = validateUsernameInput(rawUsername);
    if (!uCheck.ok) {
      res.status(404).json({ error: 'לא נמצא שחקן עם שם המשתמש שהוזן.' });
      return;
    }
    target = db
      .prepare('SELECT uid, username, allow_friend_requests FROM users WHERE username_lower = ?')
      .get(uCheck.lower) as { uid: string; username: string; allow_friend_requests?: number } | undefined;
  }
  if (!target) {
    res.status(404).json({ error: 'לא נמצא שחקן עם שם המשתמש שהוזן.' });
    return;
  }
  if (target.uid === me.uid) {
    res.status(400).json({ error: 'אי אפשר להוסיף את עצמך כחבר.' });
    return;
  }
  if (isBlockedEitherWay(me.uid, target.uid)) {
    res.status(403).json({ error: 'לא ניתן לשלוח בקשת חברות לשחקן זה.' });
    return;
  }
  if (target.allow_friend_requests === 0) {
    res.status(403).json({ error: `${target.username} אינו מקבל בקשות חברות כרגע.` });
    return;
  }
  const [userA, userB] = [me.uid, target.uid].sort();
  const fid = `${userA}_${userB}`;
  const exists = db.prepare('SELECT id, status FROM friendships WHERE id = ?').get(fid) as
    | { id: string; status: string }
    | undefined;
  if (exists && exists.status !== 'rejected') {
    res.status(409).json({ error: 'כבר קיימת בקשת חברות או חברות פעילה עם שחקן זה.' });
    return;
  }
  const now = Date.now();
  // Auto-accept ONLY for the permanent Oren Builder character
  if (target.uid === OREN_BUILDER_UID) {
    withTransaction(() => {
      if (exists && exists.status === 'rejected') {
        db.prepare(
          `UPDATE friendships
           SET requester_uid = ?, recipient_uid = ?, requester_username = ?, recipient_username = ?, status = 'accepted', updated_at = ?
           WHERE id = ?`,
        ).run(me.uid, target!.uid, me.username, target!.username, now, fid);
      } else {
        db.prepare(
          `INSERT INTO friendships (id, user_a, user_b, requester_uid, recipient_uid, requester_username, recipient_username, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'accepted', ?, ?)`,
        ).run(fid, userA, userB, me.uid, target!.uid, me.username, target!.username, now, now);
      }
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'friend_accepted', 'בקשת החברות אושרה!', ?, 0, ?, ?)`,
      ).run(makeId('ntf'), me.uid, OREN_BUILDER_UID, `${target!.username} אישר את בקשת החברות שלך!`, fid, now);
    });
    res.json({
      username: target.username,
      autoAccepted: true,
      message: `${target.username} אישר את בקשת החברות שלך!`,
      state: getFullUserState(me.uid),
    });
    return;
  }

  withTransaction(() => {
    if (exists && exists.status === 'rejected') {
      db.prepare(
        `UPDATE friendships
         SET requester_uid = ?, recipient_uid = ?, requester_username = ?, recipient_username = ?, status = 'pending', updated_at = ?
         WHERE id = ?`,
      ).run(me.uid, target!.uid, me.username, target!.username, now, fid);
    } else {
      db.prepare(
        `INSERT INTO friendships (id, user_a, user_b, requester_uid, recipient_uid, requester_username, recipient_username, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      ).run(fid, userA, userB, me.uid, target!.uid, me.username, target!.username, now, now);
    }
    db.prepare(
      `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
       VALUES (?, ?, ?, 'friend_request', 'בקשת חברות חדשה', ?, 0, ?, ?)`,
    ).run(makeId('ntf'), target!.uid, me.uid, `${me.username} שלח לך בקשת חברות.`, fid, now);
  });
  multiplayerHub.sendToUser(target.uid, 'social:refresh', {
    kind: 'friend_request',
    fromUsername: me.username,
    message: `${me.username} שלח לך בקשת חברות חדשה!`,
  });
  res.json({ username: target.username, state: getFullUserState(me.uid) });
});

app.post('/api/friends/respond', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const friendshipId = typeof req.body?.friendshipId === 'string' ? req.body.friendshipId : '';
  const accept = Boolean(req.body?.accept);
  const f = db.prepare('SELECT * FROM friendships WHERE id = ?').get(friendshipId) as Record<string, unknown> | undefined;
  if (!f || f.recipient_uid !== me.uid || f.status !== 'pending') {
    res.status(403).json({ error: 'לא ניתן להגיב לבקשה זו.' });
    return;
  }
  const now = Date.now();
  const requesterUid = String(f.requester_uid);
  withTransaction(() => {
    db.prepare('UPDATE friendships SET status = ?, updated_at = ? WHERE id = ?').run(
      accept ? 'accepted' : 'rejected',
      now,
      friendshipId,
    );
    if (accept) {
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'friend_accepted', 'בקשת החברות אושרה', ?, 0, ?, ?)`,
      ).run(makeId('ntf'), requesterUid, me.uid, `${me.username} אישר את בקשת החברות שלך.`, friendshipId, now);
    }
  });
  multiplayerHub.sendToUser(requesterUid, 'social:refresh', {
    kind: accept ? 'friend_accepted' : 'friend_rejected',
    fromUsername: me.username,
    message: accept ? `${me.username} אישר את בקשת החברות שלך!` : undefined,
  });
  res.json({ state: getFullUserState(me.uid) });
});

app.delete('/api/friends/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const fid = req.params.id;
  const f = db.prepare('SELECT * FROM friendships WHERE id = ?').get(fid) as Record<string, unknown> | undefined;
  if (!f || (f.user_a !== me.uid && f.user_b !== me.uid)) {
    res.status(404).json({ error: 'החברות לא נמצאה.' });
    return;
  }
  const otherUid = String(f.user_a) === me.uid ? String(f.user_b) : String(f.user_a);
  db.prepare('DELETE FROM friendships WHERE id = ?').run(fid);
  multiplayerHub.sendToUser(otherUid, 'social:refresh', { kind: 'friend_removed' });
  res.json({ state: getFullUserState(me.uid) });
});

// ---------- GIFTS (SECURE ATOMIC ESCROW TRANSFERS FOR CARDS & OWNED FURNITURE) ----------
app.post('/api/gifts/send', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  if (!checkRateLimit(`gift:${me.uid}`, 12, 60_000)) {
    res.status(429).json({ error: 'שלחת יותר מדי מתנות ברצף. המתן רגע.' });
    return;
  }
  const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim() : '';
  const cardId = typeof req.body?.cardId === 'string' ? req.body.cardId.trim() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 180) : '';
  const wrap = normalizeGiftWrapPayload(req.body as Record<string, unknown> | undefined);

  try {
    let recipInfo: { uid: string; username: string } | null = null;
    let cardNameSent = '';
    withTransaction(() => {
      const recip = db.prepare('SELECT uid, username FROM users WHERE uid = ?').get(recipientUid) as
        | { uid: string; username: string }
        | undefined;
      if (!recip || recip.uid === me.uid) throw new Error('USER_NOT_FOUND');
      if (isBlockedEitherWay(me.uid, recip.uid)) throw new Error('BLOCKED');

      const [userA, userB] = [me.uid, recip.uid].sort();
      const friendship = db
        .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
        .get(userA, userB);
      if (!friendship) throw new Error('NOT_FRIENDS');

      const card = db.prepare('SELECT id, name, rarity FROM catalog_cards WHERE id = ?').get(cardId) as
        | { id: string; name: string; rarity: string }
        | undefined;
      if (!card) throw new Error('CARD_NOT_FOUND');

      const now = Date.now();
      const dec = db
        .prepare('UPDATE user_cards SET count = count - 1, updated_at = ? WHERE user_id = ? AND card_id = ? AND count >= 1')
        .run(now, me.uid, cardId);
      if (dec.changes !== 1) throw new Error('INSUFFICIENT_CARDS');

      const giftId = makeId('gift');
      db.prepare(
        `INSERT INTO gifts (id, sender_uid, sender_username, recipient_uid, recipient_username, item_type, card_id, card_name, rarity, status, message, is_wrapped, wrap_style, wrap_color, wrap_pattern, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'card', ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        giftId,
        me.uid,
        me.username,
        recip.uid,
        recip.username,
        card.id,
        card.name,
        card.rarity,
        message,
        wrap.isWrapped,
        wrap.wrapStyle,
        wrap.wrapColor,
        wrap.wrapPattern,
        now,
        now,
      );
      const giftLabel = wrap.isWrapped ? 'מתנה ארוזה מחבר!' : 'קיבלת מתנת קלף';
      const giftBody = wrap.isWrapped
        ? `${me.username} שלח לך מתנה ארוזה ומפתיעה!`
        : `${me.username} שלח לך את "${card.name}".`;
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'gift', ?, ?, 0, ?, ?)`,
      ).run(makeId('ntf'), recip.uid, me.uid, giftLabel, giftBody, giftId, now);
      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, 'gift_sent', 0, ?, ?, ?, ?)`,
      ).run(makeId('gtx'), me.uid, me.coins, `שליחת "${card.name}" במתנה ל-${recip.username}`, giftId, now);
      recipInfo = recip;
      cardNameSent = card.name;
    });
    if (recipInfo) {
      multiplayerHub.sendToUser((recipInfo as { uid: string }).uid, 'social:refresh', {
        kind: 'gift',
        fromUsername: me.username,
        message: wrap.isWrapped
          ? `${me.username} שלח לך מתנה ארוזה ומפתיעה!`
          : `${me.username} שלח לך את הקלף "${cardNameSent}" במתנה!`,
      });
    }
    res.json({ state: getFullUserState(me.uid) });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'INSUFFICIENT_CARDS') {
      res.status(400).json({ error: 'אין לך את הקלף הנבחר.' });
      return;
    }
    if (code === 'NOT_FRIENDS') {
      res.status(403).json({ error: 'ניתן לשלוח מתנות רק לחברים מאושרים.' });
      return;
    }
    if (code === 'BLOCKED') {
      res.status(403).json({ error: 'לא ניתן לשלוח מתנה לשחקן זה.' });
      return;
    }
    res.status(400).json({ error: 'שגיאה בשליחת המתנה.' });
  }
});

app.post('/api/gifts/send-furniture', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  if (!checkRateLimit(`gift:${me.uid}`, 12, 60_000)) {
    res.status(429).json({ error: 'שלחת יותר מדי מתנות ברצף. המתן רגע.' });
    return;
  }
  const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim() : '';
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 180) : '';
  const wrap = normalizeGiftWrapPayload(req.body as Record<string, unknown> | undefined);

  const item = HOME_DECOR_MAP.get(itemId);
  if (!item || item.legacy || (item.priceCoins ?? 0) <= 0) {
    res.status(400).json({ error: 'פריט זה אינו ניתן להעברה במתנה.' });
    return;
  }

  try {
    let recipInfo: { uid: string; username: string } | null = null;
    let updatedHome: { roomTheme: string; items: PlacedHomeItem[] } | null = null;
    withTransaction(() => {
      const recip = db.prepare('SELECT uid, username FROM users WHERE uid = ?').get(recipientUid) as
        | { uid: string; username: string }
        | undefined;
      if (!recip || recip.uid === me.uid) throw new Error('USER_NOT_FOUND');
      if (isBlockedEitherWay(me.uid, recip.uid)) throw new Error('BLOCKED');

      const [userA, userB] = [me.uid, recip.uid].sort();
      const friendship = db
        .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
        .get(userA, userB);
      if (!friendship) throw new Error('NOT_FRIENDS');

      // Atomic escrow decrement of 1 copy from sender's owned_cosmetics (prevents duplication!)
      const senderOwnedQty = getOwnedItemQuantity(me.uid, itemId);
      if (senderOwnedQty < 1) throw new Error('NOT_OWNED');
      const remainingQty = senderOwnedQty - 1;
      if (remainingQty <= 0) {
        const removed = db
          .prepare('DELETE FROM owned_cosmetics WHERE user_id = ? AND item_id = ?')
          .run(me.uid, itemId);
        if (removed.changes !== 1) throw new Error('NOT_OWNED');
      } else {
        const dec = db
          .prepare('UPDATE owned_cosmetics SET quantity = quantity - 1 WHERE user_id = ? AND item_id = ? AND quantity >= 1')
          .run(me.uid, itemId);
        if (dec.changes !== 1) throw new Error('NOT_OWNED');
      }

      const now = Date.now();
      // Keep up to remainingQty placed copies in sender's cave layout (trim only excess)
      const senderRow = db
        .prepare('SELECT room_theme, home_items_json FROM users WHERE uid = ?')
        .get(me.uid) as { room_theme?: string; home_items_json?: string } | undefined;
      if (senderRow?.home_items_json) {
        try {
          const parsed = JSON.parse(senderRow.home_items_json);
          if (Array.isArray(parsed)) {
            let keptOfItem = 0;
            const filtered = (parsed as PlacedHomeItem[]).filter((p) => {
              if (!p || p.itemId !== itemId) return Boolean(p);
              if (keptOfItem < remainingQty) {
                keptOfItem += 1;
                return true;
              }
              return false;
            });
            if (filtered.length !== parsed.length) {
              db.prepare('UPDATE users SET home_items_json = ?, updated_at = ? WHERE uid = ?').run(
                JSON.stringify(filtered),
                now,
                me.uid,
              );
              updatedHome = { roomTheme: senderRow.room_theme || 'cabin_wood', items: filtered };
            }
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      const giftId = makeId('fgft');
      db.prepare(
        `INSERT INTO gifts (id, sender_uid, sender_username, recipient_uid, recipient_username, item_type, card_id, card_name, rarity, status, message, is_wrapped, wrap_style, wrap_color, wrap_pattern, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'furniture', ?, ?, 'rare', 'pending', ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        giftId,
        me.uid,
        me.username,
        recip.uid,
        recip.username,
        item.id,
        item.name,
        message,
        wrap.isWrapped,
        wrap.wrapStyle,
        wrap.wrapColor,
        wrap.wrapPattern,
        now,
        now,
      );
      const giftLabel = wrap.isWrapped ? 'מתנה ארוזה מחבר!' : 'קיבלת מתנת רהיט!';
      const giftBody = wrap.isWrapped
        ? `${me.username} שלח לך מתנה ארוזה למערה!`
        : `${me.username} שלח לך את "${item.name}" במתנה למערה!`;
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'gift', ?, ?, 0, ?, ?)`,
      ).run(makeId('ntf'), recip.uid, me.uid, giftLabel, giftBody, giftId, now);
      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, 'gift_sent', 0, ?, ?, ?, ?)`,
      ).run(makeId('ftx'), me.uid, me.coins, `העברת רהיט במתנה ל-${recip.username}: ${item.name}`, giftId, now);

      recipInfo = recip;
    });

    if (updatedHome) {
      worldEngine.notifyHomeUpdated(me.uid, (updatedHome as { roomTheme: string; items: PlacedHomeItem[] }).roomTheme, (updatedHome as { roomTheme: string; items: PlacedHomeItem[] }).items);
    }
    if (recipInfo) {
      multiplayerHub.sendToUser((recipInfo as { uid: string }).uid, 'social:refresh', {
        kind: 'gift',
        fromUsername: me.username,
        message: wrap.isWrapped
          ? `${me.username} שלח לך מתנה ארוזה ומפתיעה!`
          : `${me.username} שלח לך את הרהיט "${item.name}" במתנה למערה!`,
      });
    }
    res.json({ state: getFullUserState(me.uid) });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'NOT_OWNED') {
      res.status(400).json({ error: 'ניתן להעביר במתנה רק רהיט שנמצא בבעלותך.' });
      return;
    }
    if (code === 'NOT_FRIENDS') {
      res.status(403).json({ error: 'ניתן לשלוח מתנות רק לחברים מאושרים.' });
      return;
    }
    if (code === 'BLOCKED') {
      res.status(403).json({ error: 'לא ניתן לשלוח מתנה לשחקן זה.' });
      return;
    }
    if (code === 'ALREADY_OWNED') {
      res.status(400).json({ error: 'החבר כבר מחזיק ברהיט זה במערה שלו.' });
      return;
    }
    if (code === 'PENDING_DUPLICATE') {
      res.status(400).json({ error: 'כבר ממתינה לחבר מתנה של אותו הרהיט.' });
      return;
    }
    res.status(400).json({ error: 'שגיאה בהעברת הרהיט במתנה.' });
  }
});

app.post('/api/gifts/respond', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const giftId = typeof req.body?.giftId === 'string' ? req.body.giftId : '';
  const action = req.body?.action as 'accept' | 'reject' | 'reclaim';

  try {
    let otherUid = '';
    withTransaction(() => {
      const g = db.prepare('SELECT * FROM gifts WHERE id = ?').get(giftId) as Record<string, unknown> | undefined;
      if (!g) throw new Error('INVALID_STATE');
      const now = Date.now();
      const itemType = String(g.item_type || 'card');
      const itemId = String(g.card_id);
      const itemName = String(g.card_name);
      const giveCard = (targetUid: string, cardId: string) => {
        db.prepare(`
          INSERT INTO user_cards (user_id, card_id, count, first_acquired_at, updated_at)
          VALUES (?, ?, 1, ?, ?)
          ON CONFLICT(user_id, card_id) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
        `).run(targetUid, cardId, now, now);
      };
      const giveFurniture = (targetUid: string, furnitureId: string) => {
        db.prepare(`
          INSERT INTO owned_cosmetics (user_id, item_id, quantity, acquired_at)
          VALUES (?, ?, 1, ?)
          ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1
        `).run(targetUid, furnitureId, now);
      };

      if (action === 'accept' && g.status === 'pending' && g.recipient_uid === me.uid) {
        const upd = db
          .prepare("UPDATE gifts SET status = 'accepted', opened_at = ?, updated_at = ? WHERE id = ? AND status = 'pending' AND recipient_uid = ?")
          .run(now, now, giftId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');
        if (itemType === 'furniture') {
          giveFurniture(me.uid, itemId);
        } else {
          giveCard(me.uid, itemId);
        }
        db.prepare(
          `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
           VALUES (?, ?, 'gift_received', 0, ?, ?, ?, ?)`,
        ).run(makeId('grx'), me.uid, me.coins, `קבלת מתנה "${itemName}" מאת ${String(g.sender_username)}`, giftId, now);
        otherUid = String(g.sender_uid);
      } else if (action === 'reject' && g.status === 'pending' && g.recipient_uid === me.uid) {
        const upd = db
          .prepare("UPDATE gifts SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending' AND recipient_uid = ?")
          .run(now, giftId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');
        otherUid = String(g.sender_uid);
      } else if (action === 'reclaim' && (g.status === 'pending' || g.status === 'rejected') && g.sender_uid === me.uid) {
        const upd = db
          .prepare(
            "UPDATE gifts SET status = 'reclaimed', updated_at = ? WHERE id = ? AND status IN ('pending', 'rejected') AND sender_uid = ?",
          )
          .run(now, giftId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');
        if (itemType === 'furniture') {
          giveFurniture(me.uid, itemId);
        } else {
          giveCard(me.uid, itemId);
        }
        otherUid = String(g.recipient_uid);
      } else {
        throw new Error('INVALID_STATE');
      }
    });
    if (otherUid) {
      multiplayerHub.sendToUser(otherUid, 'social:refresh', { kind: 'gift_updated' });
    }
    res.json({ state: getFullUserState(me.uid) });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'ALREADY_OWNED') {
      res.status(400).json({ error: 'הרהיט כבר נמצא בבעלותך.' });
      return;
    }
    res.status(400).json({ error: 'לא ניתן לבצע פעולה זו במצב הנוכחי של המתנה.' });
  }
});

// ---------- TRADES ----------
app.post('/api/trades/send', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid : '';
  const offerCardId = typeof req.body?.offerCardId === 'string' ? req.body.offerCardId : '';
  const requestCardId = typeof req.body?.requestCardId === 'string' ? req.body.requestCardId : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 180) : '';

  try {
    withTransaction(() => {
      const recip = db.prepare('SELECT uid, username FROM users WHERE uid = ?').get(recipientUid) as
        | { uid: string; username: string }
        | undefined;
      if (!recip || recip.uid === me.uid) throw new Error('USER_NOT_FOUND');
      if (isBlockedEitherWay(me.uid, recip.uid)) throw new Error('BLOCKED');

      const offer = db.prepare('SELECT id, name, rarity FROM catalog_cards WHERE id = ?').get(offerCardId) as
        | { id: string; name: string; rarity: string }
        | undefined;
      const reqCard = db.prepare('SELECT id, name, rarity FROM catalog_cards WHERE id = ?').get(requestCardId) as
        | { id: string; name: string; rarity: string }
        | undefined;
      if (!offer || !reqCard) throw new Error('CARD_NOT_FOUND');

      const now = Date.now();
      const tradeId = makeId('trd');
      const dec = db
        .prepare('UPDATE user_cards SET count = count - 1, updated_at = ? WHERE user_id = ? AND card_id = ? AND count >= 1')
        .run(now, me.uid, offerCardId);
      if (dec.changes !== 1) throw new Error('INSUFFICIENT_CARDS');
      db.prepare(
        `INSERT INTO trades (id, sender_uid, sender_username, recipient_uid, recipient_username, offer_card_id, offer_card_name, offer_rarity, request_card_id, request_card_name, request_rarity, status, message, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      ).run(
        tradeId,
        me.uid,
        me.username,
        recip.uid,
        recip.username,
        offer.id,
        offer.name,
        offer.rarity,
        reqCard.id,
        reqCard.name,
        reqCard.rarity,
        message,
        now,
        now,
      );
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'trade', 'הצעת החלפה חדשה', ?, 0, ?, ?)`,
      ).run(makeId('ntf'), recip.uid, me.uid, `${me.username} מציע "${offer.name}" תמורת "${reqCard.name}".`, tradeId, now);
    });
    multiplayerHub.sendToUser(recipientUid, 'social:refresh', {
      kind: 'trade',
      fromUsername: me.username,
      message: `${me.username} שלח לך הצעת החלפה חדשה!`,
    });
    res.json({ state: getFullUserState(me.uid) });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'INSUFFICIENT_CARDS') {
      res.status(400).json({ error: 'אין לך את הקלף שהצעת.' });
      return;
    }
    if (code === 'BLOCKED') {
      res.status(403).json({ error: 'לא ניתן לשלוח הצעת החלפה לשחקן זה.' });
      return;
    }
    res.status(400).json({ error: 'שגיאה בשליחת הצעת ההחלפה.' });
  }
});

app.post('/api/trades/respond', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const tradeId = typeof req.body?.tradeId === 'string' ? req.body.tradeId : '';
  const action = req.body?.action as 'accept' | 'reject' | 'reclaim' | 'complete';

  try {
    let otherUid = '';
    withTransaction(() => {
      const t = db.prepare('SELECT * FROM trades WHERE id = ?').get(tradeId) as Record<string, unknown> | undefined;
      if (!t) throw new Error('INVALID_STATE');
      const now = Date.now();
      const giveCard = (targetUid: string, cardId: string) => {
        db.prepare(`
          INSERT INTO user_cards (user_id, card_id, count, first_acquired_at, updated_at)
          VALUES (?, ?, 1, ?, ?)
          ON CONFLICT(user_id, card_id) DO UPDATE SET count = count + 1, updated_at = excluded.updated_at
        `).run(targetUid, cardId, now, now);
      };

      if (action === 'accept' && t.status === 'pending' && t.recipient_uid === me.uid) {
        const upd = db
          .prepare("UPDATE trades SET status = 'completed', updated_at = ? WHERE id = ? AND status = 'pending' AND recipient_uid = ?")
          .run(now, tradeId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');

        const decReq = db
          .prepare('UPDATE user_cards SET count = count - 1, updated_at = ? WHERE user_id = ? AND card_id = ? AND count >= 1')
          .run(now, me.uid, String(t.request_card_id));
        if (decReq.changes !== 1) throw new Error('INSUFFICIENT_CARDS');

        giveCard(me.uid, String(t.offer_card_id));
        giveCard(String(t.sender_uid), String(t.request_card_id));

        db.prepare(
          `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
           VALUES (?, ?, ?, 'trade_accepted', 'ההחלפה הושלמה!', ?, 0, ?, ?)`,
        ).run(
          makeId('ntf'),
          String(t.sender_uid),
          me.uid,
          `${me.username} אישר את ההחלפה וקיבלת את "${String(t.request_card_name)}" לאוסף!`,
          tradeId,
          now,
        );
        db.prepare(
          `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
           VALUES (?, ?, 'trade_completed', 0, ?, ?, ?, ?)`,
        ).run(makeId('trx'), me.uid, me.coins, `החלפה עם ${String(t.sender_username)}: קיבלת "${String(t.offer_card_name)}"`, tradeId, now);
        otherUid = String(t.sender_uid);
      } else if (action === 'reject' && t.status === 'pending' && t.recipient_uid === me.uid) {
        const upd = db
          .prepare("UPDATE trades SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending' AND recipient_uid = ?")
          .run(now, tradeId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');
        otherUid = String(t.sender_uid);
      } else if (action === 'reclaim' && (t.status === 'pending' || t.status === 'rejected') && t.sender_uid === me.uid) {
        const upd = db
          .prepare(
            "UPDATE trades SET status = 'reclaimed', updated_at = ? WHERE id = ? AND status IN ('pending', 'rejected') AND sender_uid = ?",
          )
          .run(now, tradeId, me.uid);
        if (upd.changes !== 1) throw new Error('INVALID_STATE');
        giveCard(me.uid, String(t.offer_card_id));
        otherUid = String(t.recipient_uid);
      } else {
        throw new Error('INVALID_STATE');
      }
    });
    if (otherUid) {
      multiplayerHub.sendToUser(otherUid, 'social:refresh', { kind: 'trade_updated' });
    }
    res.json({ state: getFullUserState(me.uid) });
  } catch (err) {
    if (err instanceof Error && err.message === 'INSUFFICIENT_CARDS') {
      res.status(400).json({ error: 'אין ברשותך את הקלף המבוקש להחלפה.' });
      return;
    }
    res.status(400).json({ error: 'לא ניתן לבצע פעולה זו במצב הנוכחי.' });
  }
});

// ---------- NOTIFICATIONS ----------
app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  const id = typeof req.body?.id === 'string' ? req.body.id : '';
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND recipient_uid = ?').run(id, me.uid);
  res.json({ state: getFullUserState(me.uid) });
});

app.delete('/api/notifications/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.user!;
  db.prepare('DELETE FROM notifications WHERE id = ? AND recipient_uid = ?').run(req.params.id, me.uid);
  res.json({ state: getFullUserState(me.uid) });
});

// ---------- ADMIN SETUP / UNLOCK / CRUD ----------
app.get('/api/admin/status', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({
    configured: isAdminPasscodeConfigured(),
    isAdmin: req.user!.role === 'admin',
  });
});

app.post('/api/admin/setup', requireAuth, (req: AuthedRequest, res: Response) => {
  if (isAdminPasscodeConfigured()) {
    res.status(409).json({ error: 'סיסמת המנהל כבר הוגדרה במערכת.' });
    return;
  }
  const pCheck = validatePasswordInput(req.body?.passcode);
  if (!pCheck.ok) {
    res.status(400).json({ error: 'קוד המנהל חייב להכיל לפחות 6 תווים.' });
    return;
  }
  const hash = hashSecret(pCheck.password);
  withTransaction(() => {
    db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run('admin_passcode_hash', hash);
    db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE uid = ?").run(Date.now(), req.user!.uid);
  });
  res.json({ isAdmin: true, state: getFullUserState(req.user!.uid) });
});

app.post('/api/admin/unlock', requireAuth, (req: AuthedRequest, res: Response) => {
  if (!checkRateLimit(`adm_${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'יותר מדי ניסיונות. נסה שוב מאוחר יותר.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  const savedHash = getAdminSettingHash();

  let ok = false;
  if (envPass) {
    ok = crypto.timingSafeEqual(
      Buffer.from(hashToken(passcode), 'hex'),
      Buffer.from(hashToken(envPass), 'hex'),
    );
  } else if (savedHash) {
    ok = verifySecret(passcode, savedHash);
  }
  if (!ok) {
    res.status(403).json({ error: 'קוד מנהל שגוי.' });
    return;
  }
  db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE uid = ?").run(Date.now(), req.user!.uid);
  res.json({ isAdmin: true, state: getFullUserState(req.user!.uid) });
});

// ---------- ADMIN: IMAGE UPLOADS (Permanent Project Assets under public/images/) ----------
app.post('/api/admin/uploads', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const rawCategory = req.body?.category;
  const category: UploadCategory =
    rawCategory === undefined || rawCategory === null || rawCategory === ''
      ? 'other'
      : isUploadCategory(rawCategory)
        ? rawCategory
        : 'other';
  if (rawCategory !== undefined && rawCategory !== null && rawCategory !== '' && !isUploadCategory(rawCategory)) {
    res.status(400).json({ error: 'קטגוריית תמונה לא תקינה.' });
    return;
  }

  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'פורמט תמונה לא נתמך. ניתן להעלות רק PNG, JPG או WebP.' });
    return;
  }
  const declaredMime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64Body = match[2].replace(/\s+/g, '');
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Body, 'base64');
  } catch {
    res.status(400).json({ error: 'לא ניתן לפענח את קובץ התמונה.' });
    return;
  }
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: 'גודל התמונה חייב להיות עד 4MB.' });
    return;
  }
  const detected = detectImageFormat(buffer);
  if (!detected || detected.mime !== declaredMime) {
    res.status(400).json({ error: 'תוכן הקובץ אינו תואם לתמונה תקינה (PNG, JPG או WebP).' });
    return;
  }

  const categoryDir = path.resolve(STAGED_IMAGES_DIR, category);
  if (!categoryDir.startsWith(STAGED_IMAGES_DIR + path.sep)) {
    res.status(400).json({ error: 'תיקיית יעד לא תקינה.' });
    return;
  }

  let filename = '';
  let targetPath = '';
  try {
    fs.mkdirSync(categoryDir, { recursive: true });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = buildSafeAssetFilename(category, req.body?.nameHint, detected.ext);
      const candidatePath = path.resolve(categoryDir, candidate);
      if (!candidatePath.startsWith(categoryDir + path.sep)) {
        res.status(400).json({ error: 'נתיב קובץ לא תקין.' });
        return;
      }
      if (!fs.existsSync(candidatePath)) {
        filename = candidate;
        targetPath = candidatePath;
        break;
      }
    }
    if (!filename || !targetPath) {
      res.status(500).json({ error: 'לא ניתן ליצור שם קובץ ייחודי. נסה שוב.' });
      return;
    }
    // Exclusive write prevents accidentally overwriting any existing project asset
    fs.writeFileSync(targetPath, buffer, { flag: 'wx' });
  } catch {
    res.status(500).json({ error: 'השרת לא הצליח לשמור את התמונה בתיקיית הפרויקט.' });
    return;
  }

  const publicUrl = `/images/${category}/${filename}`;
  const relativePath = `public/images/${category}/${filename}`;
  const now = Date.now();
  try {
    db.prepare(
      `INSERT INTO uploaded_images (filename, mime_type, byte_size, uploaded_by, created_at, category, relative_path)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(filename, detected.mime, buffer.length, req.user!.uid, now, category, relativePath);
  } catch {
    // Roll back the file write so disk and database stay consistent
    try {
      if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    } catch {
      // Ignore rollback failure
    }
    res.status(500).json({ error: 'שגיאה ברישום התמונה במסד הנתונים.' });
    return;
  }

  const tracking = recordAdminSingleChange(
    {
      operation: 'upload',
      category: 'image',
      itemId: filename,
      itemName: relativePath,
      before: null,
      after: { filename, category, relativePath, url: publicUrl, mimeType: detected.mime, byteSize: buffer.length },
      imagePaths: [relativePath, publicUrl],
      configChanges: ['image_uploaded'],
    },
    { adminUid: req.user?.uid ?? null, adminUsername: req.user?.username ?? null, source: 'api/admin/uploads' },
  );
  res.json({
    filename,
    category,
    url: publicUrl,
    relativePath,
    mimeType: detected.mime,
    byteSize: buffer.length,
    manifestPath: tracking.manifestPath,
    pendingChanges: tracking.pendingChanges,
  });
});

app.get('/api/admin/uploads', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT filename, mime_type, byte_size, created_at, category, relative_path
       FROM uploaded_images ORDER BY created_at DESC LIMIT 200`,
    )
    .all() as Array<Record<string, unknown>>;
  res.json({
    uploads: rows.map((r) => {
      const filename = String(r.filename);
      const category = String(r.category || 'legacy');
      const isProjectAsset = isUploadCategory(category);
      const url = isProjectAsset ? `/images/${category}/${filename}` : `/api/uploads/${filename}`;
      const relativePath = String(r.relative_path || (isProjectAsset ? `public/images/${category}/${filename}` : `data/uploads/${filename}`));
      return {
        filename,
        category,
        url,
        relativePath,
        refCount: countImageReferences(url),
        mimeType: String(r.mime_type),
        byteSize: Number(r.byte_size),
        createdAt: Number(r.created_at),
      };
    }),
  });
});

// ---------- ADMIN: UNIFIED DRAFT BOOTSTRAP, ATOMIC COMMIT & GITHUB EXPORT PACKAGE ----------
const DRAFT_IMG_PREFIX = 'draft-img://';

function safeResolveDraftImageUrl(
  rawUrl: unknown,
  resolvedStagedMap: Map<string, string>,
): { ok: true; url: string } | { ok: false; error: string } {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    return { ok: true, url: '' };
  }
  if (typeof rawUrl !== 'string') {
    return { ok: false, error: 'כתובת תמונה לא תקינה.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, url: '' };
  if (trimmed.startsWith(DRAFT_IMG_PREFIX)) {
    const stagedId = trimmed.slice(DRAFT_IMG_PREFIX.length);
    const mapped = resolvedStagedMap.get(stagedId);
    if (!mapped) {
      return { ok: false, error: `נמצא קובץ תמונה טיוטתי חסר (${stagedId}). נא להעלות את התמונה מחדש.` };
    }
    return { ok: true, url: mapped };
  }
  const safe = validateSafeImageUrl(trimmed);
  if (!safe) {
    return { ok: false, error: `כתובת תמונה אינה תקינה או שאינה מורשית: ${trimmed.slice(0, 60)}` };
  }
  return { ok: true, url: safe };
}

function collectPublicImageFiles(
  baseDir: string,
  currentDir: string,
  entries: ZipEntry[],
  manifestPaths: string[],
): void {
  if (!fs.existsSync(currentDir)) return;
  const items = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of items) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.resolve(currentDir, entry.name);
    if (!fullPath.startsWith(baseDir + path.sep)) continue;
    if (entry.isDirectory()) {
      collectPublicImageFiles(baseDir, fullPath, entries, manifestPaths);
    } else if (entry.isFile() && SAFE_UPLOAD_FILENAME_RE.test(entry.name)) {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      if (rel.includes('..')) continue;
      const zipPath = `public/images/${rel}`;
      entries.push({ path: zipPath, data: fs.readFileSync(fullPath) });
      manifestPaths.push(zipPath);
    }
  }
}

app.get('/api/admin/draft-bootstrap', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  const catalog = getCatalogPayload();
  const ownedCounts = new Map<string, number>();
  const ownedRows = db
    .prepare('SELECT item_id, COUNT(*) AS cnt FROM owned_cosmetics GROUP BY item_id')
    .all() as Array<{ item_id: string; cnt: number }>;
  for (const r of ownedRows) ownedCounts.set(String(r.item_id), Number(r.cnt));

  const equippedCounts = new Map<string, number>();
  const eqRows = db
    .prepare(
      `SELECT avatar_hat, avatar_outfit, avatar_shirt, avatar_pants, avatar_shoes,
              avatar_glasses, avatar_costume, avatar_accessory, avatar_species,
              avatar_color, avatar_eye_color, avatar_eyes, avatar_expression
       FROM users`,
    )
    .all() as Array<Record<string, unknown>>;
  for (const row of eqRows) {
    for (const val of Object.values(row)) {
      if (typeof val === 'string' && val && !val.endsWith('_none')) {
        equippedCounts.set(val, (equippedCounts.get(val) || 0) + 1);
      }
    }
  }

  const cardOwnerCounts = new Map<string, number>();
  const cardRows = db
    .prepare('SELECT card_id, COUNT(*) AS cnt FROM user_cards WHERE count > 0 GROUP BY card_id')
    .all() as Array<{ card_id: string; cnt: number }>;
  for (const r of cardRows) cardOwnerCounts.set(String(r.card_id), Number(r.cnt));

  const items = COSMETIC_ITEMS.filter((i) => !i.id.endsWith('_none')).map((item) => ({
    ...item,
    isBuiltIn: isBuiltInCosmeticId(item.id),
    ownerCount: ownedCounts.get(item.id) || 0,
    equippedCount: equippedCounts.get(item.id) || 0,
  }));

  const pets = getCatalogPets(true).map((p) => ({
    ...p,
    ownerCount: getPetOwnerCount(p.id),
  }));

  const userRows = db
    .prepare(
      `SELECT uid, username, username_lower, role, coins, total_earned, total_spent, packs_opened,
              wins_count, losses_count, draws_count, xp, level, rating, win_streak, best_win_streak,
              daily_streak, created_at, updated_at
       FROM users ORDER BY rating DESC, created_at DESC LIMIT 200`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({
    loadedAt: Date.now(),
    cards: catalog.cards.map((c) => ({
      ...c,
      ownerCount: cardOwnerCounts.get(c.id) || 0,
    })),
    packs: catalog.packs,
    pets,
    petFriendshipConfig: getPetFriendshipConfig(),
    items,
    cosmeticOverrides: getCosmeticOverridesList(),
    clothingTransforms: getClothingTransformsMap(),
    clothingMonsterTransforms: getClothingMonsterTransformsMap(),
    clothingPermissions: getClothingPermissionsMap(),
    deletedCosmeticIds: getDeletedCosmeticIds(),
    permanentlyDeletedItems: getDeletedCatalogItemsList(),
    catalogLayouts: getCatalogLayouts(),
    itemCategories: getItemCategoriesFromDb(true),
    users: userRows.map((u) => ({
      uid: String(u.uid),
      username: String(u.username),
      usernameLower: String(u.username_lower),
      role: String(u.role),
      coins: Number(u.coins),
      totalEarned: Number(u.total_earned),
      totalSpent: Number(u.total_spent),
      packsOpened: Number(u.packs_opened),
      winsCount: Number(u.wins_count || 0),
      lossesCount: Number(u.losses_count || 0),
      drawsCount: Number(u.draws_count || 0),
      xp: Number(u.xp || 0),
      level: Number(u.level || 1),
      rating: Number(u.rating || 1000),
      winStreak: Number(u.win_streak || 0),
      bestWinStreak: Number(u.best_win_streak || 0),
      dailyStreak: Number(u.daily_streak),
      createdAt: Number(u.created_at),
      updatedAt: Number(u.updated_at),
    })),
  });
});

app.post('/api/admin/commit', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const stagedImagesRaw = Array.isArray(payload.stagedImages) ? payload.stagedImages : [];
  const cardsUpsertRaw = Array.isArray(payload.cardsUpsert) ? payload.cardsUpsert : [];
  const cardsDeleteRaw = Array.isArray(payload.cardsDelete) ? payload.cardsDelete : [];
  const packsUpsertRaw = Array.isArray(payload.packsUpsert) ? payload.packsUpsert : [];
  const packsDeleteRaw = Array.isArray(payload.packsDelete) ? payload.packsDelete : [];
  const petsUpsertRaw = Array.isArray(payload.petsUpsert) ? payload.petsUpsert : [];
  const petsDeleteRaw = Array.isArray(payload.petsDelete) ? payload.petsDelete : [];
  const petFriendshipConfigRaw =
    payload.petFriendshipConfig && typeof payload.petFriendshipConfig === 'object'
      ? (payload.petFriendshipConfig as Record<string, unknown>)
      : null;
  const itemsUpsertRaw = Array.isArray(payload.itemsUpsert) ? payload.itemsUpsert : [];
  const itemsDeleteRaw = Array.isArray(payload.itemsDelete) ? payload.itemsDelete : [];
  const itemsPermanentDeleteRaw = Array.isArray(payload.itemsPermanentDelete) ? payload.itemsPermanentDelete : [];
  const cardsPermanentDeleteRaw = Array.isArray(payload.cardsPermanentDelete) ? payload.cardsPermanentDelete : [];
  const packsPermanentDeleteRaw = Array.isArray(payload.packsPermanentDelete) ? payload.packsPermanentDelete : [];
  const petsPermanentDeleteRaw = Array.isArray(payload.petsPermanentDelete) ? payload.petsPermanentDelete : [];
  const clothingTransformsUpsertRaw = Array.isArray(payload.clothingTransformsUpsert)
    ? payload.clothingTransformsUpsert
    : [];
  const clothingTransformsDeleteRaw = Array.isArray(payload.clothingTransformsDelete)
    ? payload.clothingTransformsDelete
    : [];
  const clothingMonsterTransformsUpsertRaw = Array.isArray(payload.clothingMonsterTransformsUpsert)
    ? payload.clothingMonsterTransformsUpsert
    : [];
  const clothingMonsterTransformsDeleteRaw = Array.isArray(payload.clothingMonsterTransformsDelete)
    ? payload.clothingMonsterTransformsDelete
    : [];
  const clothingPermissionsUpsertRaw = Array.isArray(payload.clothingPermissionsUpsert)
    ? payload.clothingPermissionsUpsert
    : [];
  const currencyAdjustmentsRaw = Array.isArray(payload.currencyAdjustments)
    ? payload.currencyAdjustments
    : [];
  const catalogLayoutsRaw =
    payload.catalogLayouts && typeof payload.catalogLayouts === 'object' && !Array.isArray(payload.catalogLayouts)
      ? payload.catalogLayouts
      : null;

  // Hard bounds to guard against runaway payloads
  if (stagedImagesRaw.length > 40) {
    res.status(400).json({ error: 'ניתן לשמור עד 40 תמונות חדשות בשמירה אחת.' });
    return;
  }

  // ---- PHASE 1: PRE-VALIDATE STAGED IMAGES ----
  interface ValidatedUpload {
    tempId: string;
    category: UploadCategory;
    nameHint: string;
    mime: string;
    ext: string;
    buffer: Buffer;
  }
  const validatedUploads: ValidatedUpload[] = [];
  const seenTempIds = new Set<string>();
  const reservedPublicUrlMap = new Map<string, string>();
  for (const raw of stagedImagesRaw) {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const tempId = typeof obj.tempId === 'string' ? obj.tempId.trim() : '';
    if (!tempId || !/^[a-zA-Z0-9_-]{3,80}$/.test(tempId) || seenTempIds.has(tempId)) {
      res.status(400).json({ error: 'מזהה תמונה טיוטתית לא תקין.' });
      return;
    }
    seenTempIds.add(tempId);

    const rawCategory = obj.category;
    const category: UploadCategory =
      rawCategory === undefined || rawCategory === null || rawCategory === ''
        ? 'other'
        : isUploadCategory(rawCategory)
          ? rawCategory
          : 'other';
    if (rawCategory !== undefined && rawCategory !== null && rawCategory !== '' && !isUploadCategory(rawCategory)) {
      res.status(400).json({ error: 'קטגוריית תמונה לא תקינה.' });
      return;
    }

    const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : '';
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'פורמט תמונה לא נתמך. ניתן להעלות רק PNG, JPG או WebP.' });
      return;
    }
    const declaredMime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    let buffer: Buffer;
    try {
      buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    } catch {
      res.status(400).json({ error: 'לא ניתן לפענח את קובץ התמונה.' });
      return;
    }
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'גודל כל תמונה חייב להיות עד 4MB.' });
      return;
    }
    const detected = detectImageFormat(buffer);
    if (!detected || detected.mime !== declaredMime) {
      res.status(400).json({ error: 'תוכן הקובץ אינו תואם לתמונה תקינה (PNG, JPG או WebP).' });
      return;
    }
    validatedUploads.push({
      tempId,
      category,
      nameHint: typeof obj.nameHint === 'string' ? obj.nameHint.trim().slice(0, 48) : '',
      mime: detected.mime,
      ext: detected.ext,
      buffer,
    });
    // Reserve placeholder valid URL for Phase 2 validation; replaced by real filename in Phase 3
    reservedPublicUrlMap.set(tempId, `/images/${category}/${tempId}.${detected.ext}`);
  }

  // ---- PHASE 2: PRE-VALIDATE ALL DOMAIN CHANGES BEFORE TOUCHING DISK OR DB ----
  const validSlotSet = getValidCategoryIdSet();
  const validCosRarities: CosmeticRarity[] = ['common', 'rare', 'epic', 'legendary', 'special'];
  const validCosSources: CosmeticSource[] = ['starter', 'shop', 'rotating', 'event', 'secret'];

  interface PendingItemUpsert {
    id: string;
    slot: AvatarSlot;
    categoryId: string;
    name: string;
    description: string;
    priceCoins: number;
    rarity: CosmeticRarity;
    source: CosmeticSource;
    eventId: string;
    swatch: string;
    secondary: string;
    layer: ClothingRenderLayer;
    rawImageSrc: unknown;
    freeStarter: boolean;
    archived: boolean;
    isCustom: boolean;
    overlayRect?: { x: number; y: number; w: number; h: number; rotate?: number };
  }
  const pendingItems: PendingItemUpsert[] = [];
  const pendingItemMetaMap = new Map<
    string,
    { id: string; slot: AvatarSlot; overlayRect?: { x: number; y: number; w: number; h: number; rotate?: number }; layer: ClothingRenderLayer }
  >();

  for (const raw of itemsUpsertRaw) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawId = typeof b.id === 'string' ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) : '';
    const id = rawId || makeId('custom_item');
    if (id.endsWith('_none')) {
      res.status(400).json({ error: 'לא ניתן לערוך את פריט הברירת מחדל הריק.' });
      return;
    }
    const existing = COSMETIC_MAP.get(id);
    const requestedSlot = typeof b.slot === 'string' ? b.slot.trim() : '';
    const slot: AvatarSlot = validSlotSet.has(requestedSlot)
      ? (requestedSlot as AvatarSlot)
      : existing?.slot || 'hat';
    const rawCatId =
      b.categoryId === '' || b.categoryId === null
        ? ''
        : typeof b.categoryId === 'string'
          ? b.categoryId.trim()
          : undefined;
    const categoryId =
      rawCatId === undefined
        ? existing?.categoryId !== undefined
          ? existing.categoryId
          : slot
        : rawCatId === '' || validSlotSet.has(rawCatId)
          ? rawCatId
          : slot;
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
    if (!name) {
      res.status(400).json({ error: `חובה להזין שם לפריט (${id}).` });
      return;
    }
    const imgCheck = safeResolveDraftImageUrl(b.imageSrc ?? existing?.imageSrc ?? '', reservedPublicUrlMap);
    if (!imgCheck.ok) {
      res.status(400).json({ error: `שגיאה בתמונת הפריט "${name}": ${imgCheck.error}` });
      return;
    }
    const layer: ClothingRenderLayer =
      b.layer === 'back' || b.layer === 'body' || b.layer === 'front'
        ? b.layer
        : existing?.layer || 'front';

    let overlayRect = existing?.overlayRect;
    if (b.overlayRect && typeof b.overlayRect === 'object') {
      const r = b.overlayRect as Record<string, unknown>;
      if (
        Number.isFinite(Number(r.x)) &&
        Number.isFinite(Number(r.y)) &&
        Number.isFinite(Number(r.w)) &&
        Number.isFinite(Number(r.h))
      ) {
        overlayRect = {
          x: Number(r.x),
          y: Number(r.y),
          w: Math.max(4, Math.min(400, Number(r.w))),
          h: Math.max(4, Math.min(400, Number(r.h))),
          rotate: Number.isFinite(Number(r.rotate)) ? Number(r.rotate) : undefined,
        };
      }
    } else if (!overlayRect && imgCheck.url) {
      overlayRect = getDefaultOverlayRectForSlot(slot);
    }

    const source: CosmeticSource = validCosSources.includes(b.source as CosmeticSource)
      ? (b.source as CosmeticSource)
      : 'shop';
    const itemRec: PendingItemUpsert = {
      id,
      slot,
      categoryId,
      name,
      description: typeof b.description === 'string' ? b.description.trim().slice(0, 260) : '',
      priceCoins: Math.max(0, Math.min(1_000_000, Math.round(Number(b.priceCoins) || 0))),
      rarity: validCosRarities.includes(b.rarity as CosmeticRarity) ? (b.rarity as CosmeticRarity) : 'common',
      source,
      eventId: typeof b.eventId === 'string' ? b.eventId.trim().slice(0, 64) : '',
      swatch: typeof b.swatch === 'string' ? b.swatch.trim().slice(0, 24) : '#7C3AED',
      secondary: typeof b.secondary === 'string' ? b.secondary.trim().slice(0, 24) : '#FFFFFF',
      layer,
      rawImageSrc: b.imageSrc === null || b.imageSrc === '' ? '' : (b.imageSrc ?? existing?.imageSrc ?? ''),
      freeStarter: source === 'starter' || Boolean(b.freeStarter),
      archived: Boolean(b.archived),
      isCustom: !isBuiltInCosmeticId(id),
      overlayRect,
    };
    pendingItems.push(itemRec);
    pendingItemMetaMap.set(id, { id, slot, overlayRect, layer });
  }

  // Cards
  interface PendingCardUpsert {
    id: string;
    name: string;
    rarity: string;
    coinValue: number;
    description: string;
    rawImageUrl: unknown;
    element: string;
    power: number;
    active: number;
  }
  const pendingCards: PendingCardUpsert[] = [];
  for (const raw of cardsUpsertRaw) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const id =
      typeof b.id === 'string' && b.id.trim()
        ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
        : makeId('card');
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
    if (!name) {
      res.status(400).json({ error: `חובה למלא שם לקלף (${id}).` });
      return;
    }
    const elemCheck = parseCardJitsuElement(b.element);
    if (!elemCheck.ok) {
      res.status(400).json({ error: `שגיאה בקלף "${name}": ${elemCheck.error}` });
      return;
    }
    const powerCheck = parseCardJitsuPower(b.power);
    if (!powerCheck.ok) {
      res.status(400).json({ error: `שגיאה בקלף "${name}": ${powerCheck.error}` });
      return;
    }
    const imgCheck = safeResolveDraftImageUrl(b.imageUrl ?? '', reservedPublicUrlMap);
    if (!imgCheck.ok) {
      res.status(400).json({ error: `שגיאה בתמונת הקלף "${name}": ${imgCheck.error}` });
      return;
    }
    pendingCards.push({
      id,
      name,
      rarity: ['common', 'rare', 'epic', 'legendary'].includes(String(b.rarity)) ? String(b.rarity) : 'common',
      coinValue: Math.max(1, Math.min(100000, Math.round(Number(b.coinValue) || 100))),
      description: typeof b.description === 'string' ? b.description.trim().slice(0, 300) : '',
      rawImageUrl: b.imageUrl ?? '',
      element: elemCheck.value,
      power: powerCheck.value,
      active: b.active === false ? 0 : 1,
    });
  }

  // Packs
  interface PendingPackUpsert {
    id: string;
    name: string;
    description: string;
    tier: string;
    price: number;
    cardCount: number;
    accentColor: string;
    oc: number;
    or: number;
    oe: number;
    ol: number;
    rawImageUrl: unknown;
    rawTornImageUrl: unknown;
    cardPool: string[];
    isSpecialOffer: number;
    originalPrice: number | null;
    badgeText: string;
    active: number;
  }
  const pendingPacks: PendingPackUpsert[] = [];
  for (const raw of packsUpsertRaw) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const id =
      typeof b.id === 'string' && b.id.trim()
        ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
        : makeId('pack');
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
    const description = typeof b.description === 'string' ? b.description.trim().slice(0, 240) : '';
    const oc = Math.round(Number(b.oddsCommon) || 0);
    const or = Math.round(Number(b.oddsRare) || 0);
    const oe = Math.round(Number(b.oddsEpic) || 0);
    const ol = Math.round(Number(b.oddsLegendary) || 0);
    if (!name || !description) {
      res.status(400).json({ error: `יש למלא שם ותיאור לחבילה "${name || id}".` });
      return;
    }
    if (oc < 0 || or < 0 || oe < 0 || ol < 0 || oc + or + oe + ol !== 100) {
      res.status(400).json({ error: `סכום הסיכויים של החבילה "${name}" חייב להיות בדיוק 100%.` });
      return;
    }
    const imgCheck = safeResolveDraftImageUrl(b.imageUrl ?? '', reservedPublicUrlMap);
    if (!imgCheck.ok) {
      res.status(400).json({ error: `שגיאה בתמונת החבילה "${name}": ${imgCheck.error}` });
      return;
    }
    const tornCheck = safeResolveDraftImageUrl(b.tornImageUrl ?? '', reservedPublicUrlMap);
    if (!tornCheck.ok) {
      res.status(400).json({ error: `שגיאה בתמונת החבילה הקרועה "${name}": ${tornCheck.error}` });
      return;
    }
    const cardPool = Array.isArray(b.cardPool)
      ? b.cardPool.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 200)
      : [];
    pendingPacks.push({
      id,
      name,
      description,
      tier: ['basic', 'rare', 'epic', 'legendary', 'custom'].includes(String(b.tier)) ? String(b.tier) : 'custom',
      price: Math.max(1, Math.min(1_000_000, Math.round(Number(b.price) || 100))),
      cardCount: Math.max(1, Math.min(10, Math.round(Number(b.cardCount) || 5))),
      accentColor: typeof b.accentColor === 'string' ? b.accentColor.trim().slice(0, 24) : '#22D3EE',
      oc,
      or,
      oe,
      ol,
      rawImageUrl: b.imageUrl ?? '',
      rawTornImageUrl: b.tornImageUrl ?? '',
      cardPool,
      isSpecialOffer: b.isSpecialOffer ? 1 : 0,
      originalPrice:
        b.originalPrice !== undefined && b.originalPrice !== null && b.originalPrice !== ''
          ? Math.max(0, Math.min(1_000_000, Math.round(Number(b.originalPrice))))
          : null,
      badgeText: typeof b.badgeText === 'string' ? b.badgeText.trim().slice(0, 32) : '',
      active: b.active === false ? 0 : 1,
    });
  }

  // Pets
  interface PendingPetUpsert {
    id: string;
    name: string;
    description: string;
    rawImageUrl: unknown;
    price: number;
    rarity: ReturnType<typeof normalizePetRarity>;
    moveStyle: ReturnType<typeof normalizePetMoveStyle>;
    allowDuplicates: number;
    active: number;
    baseStatPower: number;
    baseStatCharm: number;
    baseStatEnergy: number;
    friendshipXpPerLevel: number;
    friendshipMaxLevel: number;
  }
  const pendingPets: PendingPetUpsert[] = [];
  const clampStat = (v: unknown, fb = 50) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(1, Math.min(100, n)) : fb;
  };
  for (const raw of petsUpsertRaw) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawId = typeof b.id === 'string' ? b.id.trim() : '';
    const id = rawId ? rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : `pet_${crypto.randomBytes(4).toString('hex')}`;
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
    if (!id || !name) {
      res.status(400).json({ error: 'חובה להזין שם לכל חיית מחמד.' });
      return;
    }
    const imgCheck = safeResolveDraftImageUrl(b.imageUrl ?? '', reservedPublicUrlMap);
    if (!imgCheck.ok || !imgCheck.url) {
      res.status(400).json({ error: `חובה להעלות או להזין תמונה תקינה לחיית המחמד "${name}".` });
      return;
    }
    pendingPets.push({
      id,
      name,
      description: typeof b.description === 'string' ? b.description.trim().slice(0, 320) : '',
      rawImageUrl: b.imageUrl ?? '',
      price: Math.max(0, Math.min(10_000_000, Math.round(Number(b.price) || 0))),
      rarity: normalizePetRarity(b.rarity),
      moveStyle: normalizePetMoveStyle(b.moveStyle),
      allowDuplicates: b.allowDuplicates ? 1 : 0,
      active: b.active === false ? 0 : 1,
      baseStatPower: clampStat(b.baseStatPower, 50),
      baseStatCharm: clampStat(b.baseStatCharm, 50),
      baseStatEnergy: clampStat(b.baseStatEnergy, 50),
      friendshipXpPerLevel: Math.max(20, Math.min(2000, Math.round(Number(b.friendshipXpPerLevel) || 100))),
      friendshipMaxLevel: Math.max(2, Math.min(50, Math.round(Number(b.friendshipMaxLevel) || 10))),
    });
  }

  // Helper to resolve clothing item metadata considering both existing catalog and pending item upserts
  const getCommitItemMeta = (itemId: string) => {
    const pending = pendingItemMetaMap.get(itemId);
    const existing = COSMETIC_MAP.get(itemId);
    if (pending) {
      return {
        ...(existing || {
          id: pending.id,
          name: pending.id,
          priceCoins: 0,
          rarity: 'common' as CosmeticRarity,
          swatch: '#7C3AED',
          secondary: '#FFFFFF',
        }),
        slot: pending.slot,
        layer: pending.layer,
        overlayRect: pending.overlayRect,
      };
    }
    return existing;
  };
  const isValidCommitSpecies = (speciesId: string) =>
    isValidSpeciesId(speciesId) || pendingItemMetaMap.get(speciesId)?.slot === 'species';

  // Clothing transforms (global)
  const pendingTransforms: ClothingTransform[] = [];
  for (const raw of clothingTransformsUpsertRaw) {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const itemId = typeof obj.itemId === 'string' ? obj.itemId.trim() : '';
    const meta = getCommitItemMeta(itemId);
    if (!isEditableClothingItem(meta)) {
      res.status(400).json({ error: `פריט הלבוש "${itemId}" אינו קיים או אינו ניתן לעריכת מיקום.` });
      return;
    }
    pendingTransforms.push(sanitizeClothingTransform(meta, obj));
  }

  // Clothing monster-specific transforms
  const pendingMonsterTransforms: Array<ClothingTransform & { speciesId: string }> = [];
  for (const raw of clothingMonsterTransformsUpsertRaw) {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const itemId = typeof obj.itemId === 'string' ? obj.itemId.trim() : '';
    const speciesId = typeof obj.speciesId === 'string' ? obj.speciesId.trim() : '';
    const meta = getCommitItemMeta(itemId);
    if (!isEditableClothingItem(meta)) {
      res.status(400).json({ error: `פריט הלבוש "${itemId}" אינו ניתן לעריכה.` });
      return;
    }
    if (!isValidCommitSpecies(speciesId)) {
      res.status(400).json({ error: `המפלצת "${speciesId}" לא נמצאה.` });
      return;
    }
    pendingMonsterTransforms.push({ ...sanitizeClothingTransform(meta, obj), speciesId });
  }

  // Clothing permissions
  const pendingPermissions: Array<{ itemId: string; allowPersonalEdit: boolean }> = [];
  for (const raw of clothingPermissionsUpsertRaw) {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const itemId = typeof obj.itemId === 'string' ? obj.itemId.trim() : '';
    const meta = getCommitItemMeta(itemId);
    if (!isEditableClothingItem(meta)) {
      res.status(400).json({ error: `פריט הלבוש "${itemId}" אינו קיים או אינו ניתן לעריכת הרשאה.` });
      return;
    }
    pendingPermissions.push({ itemId, allowPersonalEdit: Boolean(obj.allowPersonalEdit) });
  }

  // Currency adjustments pre-validation (simulated balances per user)
  interface PendingCurrencyAdj {
    targetUid: string;
    mode: 'add' | 'remove' | 'set';
    amount: number;
    reason: string;
  }
  const pendingCurrencyAdjs: PendingCurrencyAdj[] = [];
  const simulatedBalances = new Map<string, number>();
  for (const raw of currencyAdjustmentsRaw) {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const targetUid = typeof obj.targetUid === 'string' ? obj.targetUid.trim() : '';
    const mode = obj.mode === 'add' || obj.mode === 'remove' || obj.mode === 'set' ? obj.mode : null;
    const rawAmount = Number(obj.amount);
    const reason = typeof obj.reason === 'string' ? obj.reason.trim().slice(0, 200) : '';
    if (!targetUid || !mode) {
      res.status(400).json({ error: 'פעולת מטבעות ממתינה אינה תקינה.' });
      return;
    }
    if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount < 0 || rawAmount > 10_000_000) {
      res.status(400).json({ error: 'סכום המטבעות חייב להיות מספר שלם בין 0 ל-10,000,000.' });
      return;
    }
    if ((mode === 'add' || mode === 'remove') && rawAmount <= 0) {
      res.status(400).json({ error: 'יש להזין סכום מטבעות גדול מ-0.' });
      return;
    }
    if (!simulatedBalances.has(targetUid)) {
      const target = db.prepare('SELECT coins FROM users WHERE uid = ?').get(targetUid) as { coins: number } | undefined;
      if (!target) {
        res.status(400).json({ error: `השחקן (${targetUid}) לא נמצא במערכת.` });
        return;
      }
      simulatedBalances.set(targetUid, Number(target.coins));
    }
    const prev = simulatedBalances.get(targetUid)!;
    const next = mode === 'add' ? prev + rawAmount : mode === 'remove' ? prev - rawAmount : rawAmount;
    if (next < 0) {
      res.status(400).json({ error: 'לא ניתן להוריד יתרת שחקן מתחת ל-0 מטבעות.' });
      return;
    }
    if (next > 100_000_000) {
      res.status(400).json({ error: 'היתרה המרבית המותרת היא 100,000,000 מטבעות.' });
      return;
    }
    simulatedBalances.set(targetUid, next);
    pendingCurrencyAdjs.push({
      targetUid,
      mode,
      amount: rawAmount,
      reason: reason || (mode === 'add' ? 'תוספת מנהל' : mode === 'remove' ? 'הפחתת מנהל' : 'קביעת יתרה על ידי מנהל'),
    });
  }

  // ---- PHASE 3: WRITE STAGED IMAGE FILES (exclusive write + rollback list) ----
  const writtenPaths: string[] = [];
  const resolvedStagedUrlMap = new Map<string, string>();
  const uploadedFilesMeta: Array<{
    filename: string;
    category: UploadCategory;
    url: string;
    relativePath: string;
    mimeType: string;
    byteSize: number;
  }> = [];

  const beforeAdminState = captureAuthoritativeDbState();
  try {
    for (const u of validatedUploads) {
      const categoryDir = path.resolve(STAGED_IMAGES_DIR, u.category);
      if (!categoryDir.startsWith(STAGED_IMAGES_DIR + path.sep)) {
        throw new Error('INVALID_UPLOAD_DIR');
      }
      fs.mkdirSync(categoryDir, { recursive: true });
      let filename = '';
      let targetPath = '';
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = buildSafeAssetFilename(u.category, u.nameHint, u.ext);
        const candidatePath = path.resolve(categoryDir, candidate);
        if (!candidatePath.startsWith(categoryDir + path.sep)) {
          throw new Error('INVALID_UPLOAD_PATH');
        }
        if (!fs.existsSync(candidatePath)) {
          filename = candidate;
          targetPath = candidatePath;
          break;
        }
      }
      if (!filename || !targetPath) {
        throw new Error('UPLOAD_NAME_COLLISION');
      }
      fs.writeFileSync(targetPath, u.buffer, { flag: 'wx' });
      writtenPaths.push(targetPath);

      const publicUrl = `/images/${u.category}/${filename}`;
      const relativePath = `public/images/${u.category}/${filename}`;
      resolvedStagedUrlMap.set(u.tempId, publicUrl);
      uploadedFilesMeta.push({
        filename,
        category: u.category,
        url: publicUrl,
        relativePath,
        mimeType: u.mime,
        byteSize: u.buffer.length,
      });
    }

    // Collect any existing /images/* URLs touched by this commit so replaced/deleted assets are cleaned safely
    const previousImageUrls = new Set<string>();
    for (const item of pendingItems) {
      const prevRow = db.prepare('SELECT image_src FROM cosmetic_overrides WHERE id = ?').get(item.id) as
        | { image_src?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_src);
      collectCandidateImageUrl(previousImageUrls, COSMETIC_MAP.get(item.id)?.imageSrc);
    }
    for (const rawId of itemsDeleteRaw) {
      const itemId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!itemId) continue;
      const prevRow = db.prepare('SELECT image_src FROM cosmetic_overrides WHERE id = ?').get(itemId) as
        | { image_src?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_src);
      collectCandidateImageUrl(previousImageUrls, COSMETIC_MAP.get(itemId)?.imageSrc);
    }
    for (const card of pendingCards) {
      const prevRow = db.prepare('SELECT image_url FROM catalog_cards WHERE id = ?').get(card.id) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }
    for (const rawId of cardsDeleteRaw) {
      const cardId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!cardId) continue;
      const prevRow = db.prepare('SELECT image_url FROM catalog_cards WHERE id = ?').get(cardId) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }
    for (const pack of pendingPacks) {
      const prevRow = db
        .prepare('SELECT image_url, torn_image_url FROM catalog_packs WHERE id = ?')
        .get(pack.id) as { image_url?: string; torn_image_url?: string } | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
      collectCandidateImageUrl(previousImageUrls, prevRow?.torn_image_url);
    }
    for (const rawId of packsDeleteRaw) {
      const packId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!packId) continue;
      const prevRow = db
        .prepare('SELECT image_url, torn_image_url FROM catalog_packs WHERE id = ?')
        .get(packId) as { image_url?: string; torn_image_url?: string } | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
      collectCandidateImageUrl(previousImageUrls, prevRow?.torn_image_url);
    }
    for (const pet of pendingPets) {
      const prevRow = db.prepare('SELECT image_url FROM catalog_pets WHERE id = ?').get(pet.id) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }
    for (const rawId of petsDeleteRaw) {
      const petId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!petId) continue;
      const prevRow = db.prepare('SELECT image_url FROM catalog_pets WHERE id = ?').get(petId) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }

    // Also collect image URLs for permanent deletions so unused images get safely deleted after transaction
    const cleanIdList = (rawArr: unknown[]): string[] => {
      const out: string[] = [];
      const seen = new Set<string>();
      for (const raw of rawArr) {
        const id = typeof raw === 'string' ? raw.trim() : '';
        if (!id || id.length > 100 || seen.has(id)) continue;
        seen.add(id);
        out.push(id);
      }
      return out;
    };
    const itemsPermanentDeleteIds = cleanIdList(itemsPermanentDeleteRaw).filter((id) => !id.endsWith('_none'));
    const cardsPermanentDeleteIds = cleanIdList(cardsPermanentDeleteRaw);
    const packsPermanentDeleteIds = cleanIdList(packsPermanentDeleteRaw);
    const petsPermanentDeleteIds = cleanIdList(petsPermanentDeleteRaw);

    for (const itemId of itemsPermanentDeleteIds) {
      const prevRow = db.prepare('SELECT image_src FROM cosmetic_overrides WHERE id = ?').get(itemId) as
        | { image_src?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_src);
      collectCandidateImageUrl(previousImageUrls, COSMETIC_MAP.get(itemId)?.imageSrc);
    }
    for (const cardId of cardsPermanentDeleteIds) {
      const prevRow = db.prepare('SELECT image_url FROM catalog_cards WHERE id = ?').get(cardId) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }
    for (const packId of packsPermanentDeleteIds) {
      const prevRow = db
        .prepare('SELECT image_url, torn_image_url FROM catalog_packs WHERE id = ?')
        .get(packId) as { image_url?: string; torn_image_url?: string } | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
      collectCandidateImageUrl(previousImageUrls, prevRow?.torn_image_url);
    }
    for (const petId of petsPermanentDeleteIds) {
      const prevRow = db.prepare('SELECT image_url FROM catalog_pets WHERE id = ?').get(petId) as
        | { image_url?: string }
        | undefined;
      collectCandidateImageUrl(previousImageUrls, prevRow?.image_url);
    }

    // ---- PHASE 4: ATOMIC SINGLE TRANSACTION FOR ALL DB WRITES ----
    const now = Date.now();
    const touchedUsers = new Set<string>();
    const summary = withTransaction(() => {
      let cardsDeleted = 0;
      let cardsArchived = 0;
      let packsDeleted = 0;
      let petsDeleted = 0;
      let petsArchived = 0;
      let itemsDeleted = 0;
      let itemsArchived = 0;
      let itemsPermanentlyDeleted = 0;
      let cardsPermanentlyDeleted = 0;
      let packsPermanentlyDeleted = 0;
      let petsPermanentlyDeleted = 0;

      // Record uploaded images
      for (const f of uploadedFilesMeta) {
        db.prepare(
          `INSERT INTO uploaded_images (filename, mime_type, byte_size, uploaded_by, created_at, category, relative_path)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(f.filename, f.mimeType, f.byteSize, req.user!.uid, now, f.category, f.relativePath);
      }

      // Items upsert
      for (const item of pendingItems) {
        const imgRes = safeResolveDraftImageUrl(item.rawImageSrc, resolvedStagedUrlMap);
        if (!imgRes.ok) throw new Error('IMAGE_RESOLVE_FAILED');
        db.prepare(
          `INSERT INTO cosmetic_overrides (
            id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
            layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            slot = excluded.slot,
            category_id = excluded.category_id,
            name = excluded.name,
            description = excluded.description,
            price_coins = excluded.price_coins,
            rarity = excluded.rarity,
            source = excluded.source,
            image_src = excluded.image_src,
            swatch = excluded.swatch,
            secondary = excluded.secondary,
            layer = excluded.layer,
            overlay_rect_json = excluded.overlay_rect_json,
            event_id = excluded.event_id,
            free_starter = excluded.free_starter,
            archived = excluded.archived,
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at`,
        ).run(
          item.id,
          item.slot,
          item.categoryId,
          item.name,
          item.description,
          item.priceCoins,
          item.rarity,
          item.source,
          imgRes.url,
          item.swatch,
          item.secondary,
          item.layer,
          item.overlayRect ? JSON.stringify(item.overlayRect) : '',
          item.eventId,
          item.freeStarter ? 1 : 0,
          item.isCustom ? 1 : 0,
          item.archived ? 1 : 0,
          req.user!.uid,
          now,
        );
      }

      const hardDeletedItemIds: string[] = [];
      const hardDeletedCardIds: string[] = [];
      const hardDeletedPackIds: string[] = [];
      const hardDeletedPetIds: string[] = [];

      // Items delete (archive safely if built-in or player-owned/equipped)
      for (const rawId of itemsDeleteRaw) {
        const itemId = typeof rawId === 'string' ? rawId.trim() : '';
        if (!itemId || itemId.endsWith('_none')) continue;
        const usage = getItemUsageCounts(itemId);
        if (!usage.isBuiltIn && usage.ownerCount === 0 && usage.equippedCount === 0) {
          db.prepare('DELETE FROM cosmetic_overrides WHERE id = ?').run(itemId);
          db.prepare('DELETE FROM clothing_transforms WHERE item_id = ?').run(itemId);
          db.prepare('DELETE FROM clothing_monster_transforms WHERE item_id = ?').run(itemId);
          db.prepare('DELETE FROM clothing_edit_permissions WHERE item_id = ?').run(itemId);
          hardDeletedItemIds.push(itemId);
          itemsDeleted += 1;
        } else {
          const item = COSMETIC_MAP.get(itemId);
          const existingRow = db.prepare('SELECT id FROM cosmetic_overrides WHERE id = ?').get(itemId);
          if (existingRow) {
            db.prepare('UPDATE cosmetic_overrides SET archived = 1, updated_by = ?, updated_at = ? WHERE id = ?').run(
              req.user!.uid,
              now,
              itemId,
            );
          } else if (item) {
            db.prepare(
              `INSERT INTO cosmetic_overrides (
                id, slot, name, description, price_coins, rarity, source, image_src, swatch, secondary,
                layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
            ).run(
              item.id,
              item.slot,
              item.name,
              item.description || '',
              item.priceCoins,
              item.rarity,
              item.source || 'shop',
              item.imageSrc || '',
              item.swatch || '#7C3AED',
              item.secondary || '#FFFFFF',
              item.layer || 'front',
              item.overlayRect ? JSON.stringify(item.overlayRect) : '',
              item.eventId || '',
              item.freeStarter ? 1 : 0,
              usage.isBuiltIn ? 0 : 1,
              req.user!.uid,
              now,
            );
          }
          itemsArchived += 1;
        }
      }

      // Cards upsert
      for (const c of pendingCards) {
        const imgRes = safeResolveDraftImageUrl(c.rawImageUrl, resolvedStagedUrlMap);
        if (!imgRes.ok) throw new Error('IMAGE_RESOLVE_FAILED');
        db.prepare(`
          INSERT INTO catalog_cards (id, name, rarity, coin_value, description, image_url, element, power, active, archived_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            rarity = excluded.rarity,
            coin_value = excluded.coin_value,
            description = excluded.description,
            image_url = excluded.image_url,
            element = excluded.element,
            power = excluded.power,
            active = excluded.active,
            archived_at = CASE
              WHEN excluded.active = 1 THEN NULL
              WHEN catalog_cards.active = 0 AND catalog_cards.archived_at IS NOT NULL THEN catalog_cards.archived_at
              ELSE excluded.archived_at
            END
        `).run(
          c.id,
          c.name,
          c.rarity,
          c.coinValue,
          c.description,
          imgRes.url,
          c.element,
          c.power,
          c.active,
          c.active ? null : now,
        );
      }

      // Cards delete
      for (const rawId of cardsDeleteRaw) {
        const id = typeof rawId === 'string' ? rawId.trim() : '';
        if (!id) continue;
        const owned = db.prepare('SELECT COUNT(*) AS cnt FROM user_cards WHERE card_id = ? AND count > 0').get(id) as {
          cnt: number;
        };
        if (Number(owned?.cnt || 0) > 0) {
          db.prepare('UPDATE catalog_cards SET active = 0, archived_at = ? WHERE id = ?').run(now, id);
          cardsArchived += 1;
        } else {
          db.prepare('DELETE FROM catalog_cards WHERE id = ?').run(id);
          const packRows = db.prepare('SELECT id, card_pool_json FROM catalog_packs').all() as Array<{
            id: string;
            card_pool_json: string;
          }>;
          for (const p of packRows) {
            const pool = safeJsonParseArray(p.card_pool_json);
            if (pool.includes(id)) {
              db.prepare('UPDATE catalog_packs SET card_pool_json = ? WHERE id = ?').run(
                JSON.stringify(pool.filter((cid) => cid !== id)),
                p.id,
              );
            }
          }
          hardDeletedCardIds.push(id);
          cardsDeleted += 1;
        }
      }

      // Packs upsert
      for (const p of pendingPacks) {
        const imgRes = safeResolveDraftImageUrl(p.rawImageUrl, resolvedStagedUrlMap);
        const tornRes = safeResolveDraftImageUrl(p.rawTornImageUrl, resolvedStagedUrlMap);
        if (!imgRes.ok || !tornRes.ok) throw new Error('IMAGE_RESOLVE_FAILED');
        db.prepare(`
          INSERT INTO catalog_packs (
            id, name, description, tier, price, card_count, accent_color, odds_common, odds_rare, odds_epic, odds_legendary,
            image_url, torn_image_url, card_pool_json, is_special_offer, original_price, badge_text, active, archived_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            tier = excluded.tier,
            price = excluded.price,
            card_count = excluded.card_count,
            accent_color = excluded.accent_color,
            odds_common = excluded.odds_common,
            odds_rare = excluded.odds_rare,
            odds_epic = excluded.odds_epic,
            odds_legendary = excluded.odds_legendary,
            image_url = excluded.image_url,
            torn_image_url = excluded.torn_image_url,
            card_pool_json = excluded.card_pool_json,
            is_special_offer = excluded.is_special_offer,
            original_price = excluded.original_price,
            badge_text = excluded.badge_text,
            active = excluded.active,
            archived_at = CASE
              WHEN excluded.active = 1 THEN NULL
              WHEN catalog_packs.active = 0 AND catalog_packs.archived_at IS NOT NULL THEN catalog_packs.archived_at
              ELSE excluded.archived_at
            END
        `).run(
          p.id,
          p.name,
          p.description,
          p.tier,
          p.price,
          p.cardCount,
          p.accentColor,
          p.oc,
          p.or,
          p.oe,
          p.ol,
          imgRes.url,
          tornRes.url,
          JSON.stringify(p.cardPool),
          p.isSpecialOffer,
          p.originalPrice,
          p.badgeText,
          p.active,
          p.active ? null : now,
        );
      }

      // Packs delete
      for (const rawId of packsDeleteRaw) {
        const id = typeof rawId === 'string' ? rawId.trim() : '';
        if (!id) continue;
        db.prepare('DELETE FROM catalog_packs WHERE id = ?').run(id);
        if (SEED_PACK_ID_SET.has(id)) {
          db.prepare(
            'INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at) VALUES (?, ?, ?)',
          ).run('pack', id, now);
        }
        hardDeletedPackIds.push(id);
        packsDeleted += 1;
      }

      // Pets upsert
      for (const pet of pendingPets) {
        const imgRes = safeResolveDraftImageUrl(pet.rawImageUrl, resolvedStagedUrlMap);
        if (!imgRes.ok || !imgRes.url) throw new Error('IMAGE_RESOLVE_FAILED');
        const exists = db.prepare('SELECT id FROM catalog_pets WHERE id = ?').get(pet.id);
        if (exists) {
          db.prepare(
            `UPDATE catalog_pets SET
              name = ?, description = ?, image_url = ?, price = ?, rarity = ?,
              move_style = ?, allow_duplicates = ?, active = ?,
              base_stat_power = ?, base_stat_charm = ?, base_stat_energy = ?,
              friendship_xp_per_level = ?, friendship_max_level = ?,
              updated_at = ?
            WHERE id = ?`,
          ).run(
            pet.name,
            pet.description,
            imgRes.url,
            pet.price,
            pet.rarity,
            pet.moveStyle,
            pet.allowDuplicates,
            pet.active,
            pet.baseStatPower,
            pet.baseStatCharm,
            pet.baseStatEnergy,
            pet.friendshipXpPerLevel,
            pet.friendshipMaxLevel,
            now,
            pet.id,
          );
        } else {
          db.prepare(
            `INSERT INTO catalog_pets (
              id, name, description, image_url, price, rarity, move_style, allow_duplicates, active,
              base_stat_power, base_stat_charm, base_stat_energy,
              friendship_xp_per_level, friendship_max_level,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            pet.id,
            pet.name,
            pet.description,
            imgRes.url,
            pet.price,
            pet.rarity,
            pet.moveStyle,
            pet.allowDuplicates,
            pet.active,
            pet.baseStatPower,
            pet.baseStatCharm,
            pet.baseStatEnergy,
            pet.friendshipXpPerLevel,
            pet.friendshipMaxLevel,
            now,
            now,
          );
        }
      }

      // Pets delete (archive safely if players own it)
      for (const rawId of petsDeleteRaw) {
        const id = typeof rawId === 'string' ? rawId.trim() : '';
        if (!id) continue;
        const ownerCount = getPetOwnerCount(id);
        if (ownerCount > 0) {
          db.prepare('UPDATE catalog_pets SET active = 0, updated_at = ? WHERE id = ?').run(now, id);
          petsArchived += 1;
        } else {
          db.prepare('DELETE FROM catalog_pets WHERE id = ?').run(id);
          db.prepare(
            'INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at) VALUES (?, ?, ?)',
          ).run('pet', id, now);
          hardDeletedPetIds.push(id);
          petsDeleted += 1;
        }
      }

      // Permanent deletions from Archive (persist minimal tombstones only where built-in/seeded resurrection must be blocked)
      const insertTombstone = db.prepare(`
        INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at)
        VALUES (?, ?, ?)
      `);
      for (const itemId of itemsPermanentDeleteIds) {
        db.prepare('DELETE FROM cosmetic_overrides WHERE id = ?').run(itemId);
        db.prepare('DELETE FROM clothing_transforms WHERE item_id = ?').run(itemId);
        db.prepare('DELETE FROM clothing_monster_transforms WHERE item_id = ?').run(itemId);
        db.prepare('DELETE FROM clothing_edit_permissions WHERE item_id = ?').run(itemId);
        if (isBuiltInCosmeticId(itemId)) {
          insertTombstone.run('item', itemId, now);
        } else {
          db.prepare("DELETE FROM deleted_catalog_items WHERE item_type = 'item' AND item_id = ?").run(itemId);
        }
        itemsPermanentlyDeleted += 1;
      }
      for (const cardId of cardsPermanentDeleteIds) {
        db.prepare('DELETE FROM catalog_cards WHERE id = ?').run(cardId);
        const packRows = db.prepare('SELECT id, card_pool_json FROM catalog_packs').all() as Array<{
          id: string;
          card_pool_json: string;
        }>;
        for (const p of packRows) {
          const pool = safeJsonParseArray(p.card_pool_json);
          if (pool.includes(cardId)) {
            db.prepare('UPDATE catalog_packs SET card_pool_json = ? WHERE id = ?').run(
              JSON.stringify(pool.filter((cid) => cid !== cardId)),
              p.id,
            );
          }
        }
        db.prepare("DELETE FROM deleted_catalog_items WHERE item_type = 'card' AND item_id = ?").run(cardId);
        cardsPermanentlyDeleted += 1;
      }
      for (const packId of packsPermanentDeleteIds) {
        db.prepare('DELETE FROM catalog_packs WHERE id = ?').run(packId);
        if (SEED_PACK_ID_SET.has(packId)) {
          insertTombstone.run('pack', packId, now);
        } else {
          db.prepare("DELETE FROM deleted_catalog_items WHERE item_type = 'pack' AND item_id = ?").run(packId);
        }
        packsPermanentlyDeleted += 1;
      }
      for (const petId of petsPermanentDeleteIds) {
        db.prepare('DELETE FROM user_pets WHERE pet_id = ?').run(petId);
        db.prepare('DELETE FROM catalog_pets WHERE id = ?').run(petId);
        insertTombstone.run('pet', petId, now);
        petsPermanentlyDeleted += 1;
      }

      // Global pet friendship config
      if (petFriendshipConfigRaw) {
        savePetFriendshipConfig(petFriendshipConfigRaw);
      }

      // Visual catalog layouts config (always prune any deleted/permanently deleted IDs after saving)
      if (catalogLayoutsRaw) {
        saveCatalogLayouts(catalogLayoutsRaw);
      }
      pruneCatalogLayoutsByDeletedIds({
        items: [...hardDeletedItemIds, ...itemsPermanentDeleteIds],
        cards: [...hardDeletedCardIds, ...cardsPermanentDeleteIds],
        packs: [...hardDeletedPackIds, ...packsPermanentDeleteIds],
        pets: [...hardDeletedPetIds, ...petsPermanentDeleteIds],
      });

      // Clothing transforms (global)
      for (const clean of pendingTransforms) {
        db.prepare(`
          INSERT INTO clothing_transforms (
            item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(item_id) DO UPDATE SET
            offset_x = excluded.offset_x,
            offset_y = excluded.offset_y,
            width = excluded.width,
            height = excluded.height,
            scale = excluded.scale,
            rotation = excluded.rotation,
            layer = excluded.layer,
            display_order = excluded.display_order,
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at
        `).run(
          clean.itemId,
          clean.offsetX,
          clean.offsetY,
          clean.width,
          clean.height,
          clean.scale,
          clean.rotation,
          clean.layer,
          clean.order,
          req.user!.uid,
          now,
        );
      }
      for (const rawId of clothingTransformsDeleteRaw) {
        const itemId = typeof rawId === 'string' ? rawId.trim() : '';
        if (itemId) db.prepare('DELETE FROM clothing_transforms WHERE item_id = ?').run(itemId);
      }

      // Clothing transforms (monster-specific)
      for (const clean of pendingMonsterTransforms) {
        db.prepare(`
          INSERT INTO clothing_monster_transforms (
            item_id, species_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(item_id, species_id) DO UPDATE SET
            offset_x = excluded.offset_x,
            offset_y = excluded.offset_y,
            width = excluded.width,
            height = excluded.height,
            scale = excluded.scale,
            rotation = excluded.rotation,
            layer = excluded.layer,
            display_order = excluded.display_order,
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at
        `).run(
          clean.itemId,
          clean.speciesId,
          clean.offsetX,
          clean.offsetY,
          clean.width,
          clean.height,
          clean.scale,
          clean.rotation,
          clean.layer,
          clean.order,
          req.user!.uid,
          now,
        );
      }
      for (const raw of clothingMonsterTransformsDeleteRaw) {
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const itemId = typeof obj.itemId === 'string' ? obj.itemId.trim() : '';
        const speciesId = typeof obj.speciesId === 'string' ? obj.speciesId.trim() : '';
        if (itemId && speciesId) {
          db.prepare('DELETE FROM clothing_monster_transforms WHERE item_id = ? AND species_id = ?').run(
            itemId,
            speciesId,
          );
        }
      }

      // Clothing edit permissions
      for (const p of pendingPermissions) {
        db.prepare(`
          INSERT INTO clothing_edit_permissions (item_id, allow_personal_edit, updated_by, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(item_id) DO UPDATE SET
            allow_personal_edit = excluded.allow_personal_edit,
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at
        `).run(p.itemId, p.allowPersonalEdit ? 1 : 0, req.user!.uid, now);
      }

      // Currency adjustments
      for (const adj of pendingCurrencyAdjs) {
        const target = db.prepare('SELECT uid, username, coins FROM users WHERE uid = ?').get(adj.targetUid) as {
          uid: string;
          username: string;
          coins: number;
        };
        const previousBalance = Number(target.coins);
        const newBalance =
          adj.mode === 'add'
            ? previousBalance + adj.amount
            : adj.mode === 'remove'
              ? previousBalance - adj.amount
              : adj.amount;
        if (newBalance < 0 || newBalance > 100_000_000) {
          throw new Error('CURRENCY_OUT_OF_RANGE');
        }
        const amountChanged = newBalance - previousBalance;
        const earnDelta = amountChanged > 0 ? amountChanged : 0;
        db.prepare('UPDATE users SET coins = ?, total_earned = total_earned + ?, updated_at = ? WHERE uid = ?').run(
          newBalance,
          earnDelta,
          now,
          adj.targetUid,
        );
        const logId = makeId('curlog');
        db.prepare(
          `INSERT INTO admin_currency_logs (
            id, admin_uid, admin_username, target_uid, target_username, action,
            previous_balance, new_balance, amount_changed, reason, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          logId,
          req.user!.uid,
          req.user!.username,
          target.uid,
          target.username,
          adj.mode,
          previousBalance,
          newBalance,
          amountChanged,
          adj.reason,
          now,
        );
        db.prepare(
          `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          makeId('admtx'),
          target.uid,
          'mission',
          amountChanged,
          newBalance,
          `עדכון מנהל: ${adj.reason}`,
          logId,
          now,
        );
        touchedUsers.add(target.uid);
      }

      return {
        imagesUploaded: uploadedFilesMeta.length,
        cardsUpserted: pendingCards.length,
        cardsDeleted,
        cardsArchived,
        packsUpserted: pendingPacks.length,
        packsDeleted,
        petsUpserted: pendingPets.length,
        petsDeleted,
        petsArchived,
        petFriendshipUpdated: Boolean(petFriendshipConfigRaw),
        catalogLayoutsUpdated: Boolean(catalogLayoutsRaw),
        itemsUpserted: pendingItems.length,
        itemsDeleted,
        itemsArchived,
        itemsPermanentlyDeleted,
        cardsPermanentlyDeleted,
        packsPermanentlyDeleted,
        petsPermanentlyDeleted,
        clothingTransformsUpdated: pendingTransforms.length + clothingTransformsDeleteRaw.length,
        monsterTransformsUpdated: pendingMonsterTransforms.length + clothingMonsterTransformsDeleteRaw.length,
        clothingPermissionsUpdated: pendingPermissions.length,
        currencyAdjustments: pendingCurrencyAdjs.length,
      };
    });

    // ---- PHASE 5: REFRESH IN-MEMORY CACHE, CLEAN ORPHANED STAGED IMAGES, RECORD BEFORE/AFTER MANIFEST & BROADCAST ----
    const overrides = syncCosmeticsFromDb();
    const deletedCosmeticIds = getDeletedCosmeticIds();
    const removedImagesCount = cleanupOrphanedPublicImages(previousImageUrls);
    const tracking = tryRecordAdminChange(beforeAdminState, req, 'api/admin/commit');
    const catalog = getCatalogPayload();
    multiplayerHub.broadcastAll('catalog:cosmetics_updated', { cosmeticOverrides: overrides, deletedCosmeticIds });
    multiplayerHub.broadcastAll('catalog:updated', { catalog });
    for (const uid of touchedUsers) {
      const updatedState = getFullUserState(uid);
      if (updatedState) {
        multiplayerHub.sendToUser(uid, 'user:state_updated', { state: updatedState });
      }
    }

    res.json({
      ok: true,
      committedAt: now,
      summary,
      catalog,
      cosmeticOverrides: overrides,
      uploadedFiles: uploadedFilesMeta,
      removedImagesCount,
      snapshotSynced: !tracking.inSyncWithProjectFiles ? false : true,
      snapshotPath: tracking.authoritativeSnapshotPath,
      snapshotHash: tracking.authoritativeSnapshotHash,
      manifestPath: tracking.manifestPath,
      pendingSyncChanges: tracking.pendingChanges,
      recordedChangeCount: tracking.recordedCount,
      inSyncWithProjectFiles: tracking.inSyncWithProjectFiles,
      selfState: touchedUsers.has(req.user!.uid) ? getFullUserState(req.user!.uid) : undefined,
    });
  } catch (err) {
    // Roll back every written image file so disk and DB remain consistent
    for (const filePath of writtenPaths) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // Ignore rollback unlink error
      }
    }
    const msg = err instanceof Error ? err.message : '';
    console.error('Admin commit failed:', msg);
    res.status(500).json({
      error: 'השמירה נכשלה ולא נשמרו שינויים חלקיים. הטיוטות שלך שמורות — ניתן לנסות שוב.',
    });
  }
});

app.get('/api/admin/export-package', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  try {
    const entries: ZipEntry[] = [];
    const exportedImages: string[] = [];
    collectPublicImageFiles(PUBLIC_IMAGES_DIR, PUBLIC_IMAGES_DIR, entries, exportedImages);

    // Ensure latest staging manifest and authoritative snapshot exist before bundling
    ensureAuthoritativeStagingFiles();

    if (fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) {
      entries.push({
        path: ADMIN_SNAPSHOT_RELATIVE_PATH,
        data: fs.readFileSync(ADMIN_SNAPSHOT_FILE_PATH),
      });
    } else {
      const fallbackSnapshot = buildAdminSnapshotPayload();
      entries.push({
        path: ADMIN_SNAPSHOT_RELATIVE_PATH,
        data: Buffer.from(JSON.stringify(fallbackSnapshot, null, 2) + '\n', 'utf8'),
      });
    }

    const readme = [
      '# GAMEZONE – חבילת ייצוא מלאה של תוכן לוח הניהול ל-GitHub',
      '',
      `תאריך ייצוא: ${new Date().toISOString()}`,
      `מספר קבצי תמונה בחבילה: ${exportedImages.length}`,
      '',
      '## מה כלול בחבילה',
      '- `public/images/...` — כל תמונות הפריטים, הקלפים, החבילות והחיות שנשמרו בתיקיית הנכסים הקבועה.',
      `- \`${ADMIN_SNAPSHOT_RELATIVE_PATH}\` — תמונת מצב מלאה וסמכותית של כל הקלפים, החבילות, חיות המחמד, הגדרות החברות, עריכות/תוספות/מחיקות הפריטים, מיקומי הלבוש (כולל מיקומים ספציפיים לכל מפלצת) והרשאות העריכה.`,
      '',
      '## עבודה דרך Google AI Studio + GitHub (הזרימה הרגילה)',
      '1. בכל לחיצה על **"צא ושמור את השינויים"** בלוח הניהול, השרת מעדכן אוטומטית את `public/images/` ואת `src/data/adminCatalogSnapshot.json` ישירות בתוך קבצי הפרויקט.',
      '2. כשאתה מעדכן את GitHub דרך Google AI Studio כרגיל, הקבצים האלה עולים אוטומטית למאגר.',
      '3. כשחבר פותח עותק חדש מה-GitHub, השרת מזהה את `src/data/adminCatalogSnapshot.json` ומחיל אוטומטית את כל התוכן והמחיקות למסד הנתונים שלו בלי כפילויות.',
      '',
      '## שימוש בגיבוי ה-ZIP (אופציונלי)',
      'אם אי פעם תרצה להחיל את החבילה ידנית על עותק אחר, חלץ את תוכן ה-ZIP לתיקיית השורש של הפרויקט והרץ:',
      '```bash',
      'git status',
      `git add public/images ${ADMIN_SNAPSHOT_RELATIVE_PATH}`,
      'git commit -m "chore(admin): sync catalog snapshot and uploaded images"',
      'git push',
      '```',
      '',
      '## מה אינו כלול (בכוונה מטעמי אבטחה ופרטיות)',
      '- חשבונות שחקנים, סיסמאות, סשנים, יתרות מטבעות, יומני פעולות ובעלויות שחקנים נשארים רק במסד הנתונים המקומי של כל שרת.',
      '',
    ].join('\n');

    entries.push({
      path: 'README-GITHUB.md',
      data: Buffer.from(readme, 'utf8'),
    });

    const zipBuffer = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="gamezone-project-changes.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuffer);
  } catch (err) {
    console.error('Export package failed:', err);
    res.status(500).json({ error: 'שגיאה ביצירת חבילת הייצוא ל-GitHub.' });
  }
});

app.get('/api/admin/change-manifest', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  try {
    const pendingOnly = req.query.pendingOnly === '1' || req.query.pendingOnly === 'true';
    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const rawOperation = typeof req.query.operation === 'string' ? req.query.operation.trim() : '';
    const limit = Math.max(1, Math.min(1000, Number(req.query.limit) || 300));
    const validCategories = new Set<AdminChangeCategory>([
      'clothing',
      'card',
      'pack',
      'pet',
      'pet_friendship',
      'clothing_transform',
      'monster_clothing_transform',
      'clothing_permission',
      'catalog_layout',
      'image',
      'currency',
      'other',
    ]);
    const validOperations = new Set<AdminChangeOperation>([
      'add',
      'edit',
      'archive',
      'restore',
      'delete',
      'permanent_delete',
      'upload',
      'replace_image',
      'move_category',
      'reorder',
      'config_change',
    ]);
    const category = validCategories.has(rawCategory as AdminChangeCategory) ? rawCategory : undefined;
    const operation = validOperations.has(rawOperation as AdminChangeOperation) ? rawOperation : undefined;
    const { manifest } = buildManifestObject({ pendingOnly, category, operation, limit });
    const trackedSyncState = readTrackedSyncState();
    res.json({
      manifest,
      trackedSyncState,
    });
  } catch (err) {
    console.error('Failed to read change manifest:', err);
    res.status(500).json({ error: 'שגיאה בקריאת יומן השינויים.' });
  }
});

app.get('/api/admin/authoritative-snapshot', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  try {
    const { authoritativeSnapshot } = buildManifestObject({ limit: 1 });
    res.json({ snapshot: authoritativeSnapshot });
  } catch (err) {
    console.error('Failed to build authoritative snapshot:', err);
    res.status(500).json({ error: 'שגיאה ביצירת תמונת המצב המלאה.' });
  }
});

app.get('/api/admin/sync-package', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  try {
    ensureAuthoritativeStagingFiles();
    const entries: ZipEntry[] = [];
    const stagedImagesList: string[] = [];
    collectPublicImageFiles(STAGED_IMAGES_DIR, STAGED_IMAGES_DIR, entries, stagedImagesList);
    // Prefix collected staged images properly inside the zip
    for (const entry of entries) {
      if (entry.path.startsWith('public/images/')) {
        entry.path = entry.path.replace(/^public\/images\//, 'data/admin_sync/staged_images/');
      }
    }
    if (fs.existsSync(CHANGE_MANIFEST_FILE_PATH)) {
      entries.push({
        path: CHANGE_MANIFEST_RELATIVE_PATH,
        data: fs.readFileSync(CHANGE_MANIFEST_FILE_PATH),
      });
    }
    if (fs.existsSync(AUTHORITATIVE_SNAPSHOT_FILE_PATH)) {
      entries.push({
        path: AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
        data: fs.readFileSync(AUTHORITATIVE_SNAPSHOT_FILE_PATH),
      });
    }
    if (fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) {
      entries.push({
        path: ADMIN_SNAPSHOT_RELATIVE_PATH,
        data: fs.readFileSync(ADMIN_SNAPSHOT_FILE_PATH),
      });
    }
    const zipBuffer = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="gamezone-admin-sync-package.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuffer);
  } catch (err) {
    console.error('Sync package export failed:', err);
    res.status(500).json({ error: 'שגיאה ביצירת חבילת הסנכרון.' });
  }
});

app.post('/api/admin/sync-state/ack', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const syncBatchId =
    typeof req.body?.syncBatchId === 'string' && req.body.syncBatchId.trim()
      ? req.body.syncBatchId.trim().slice(0, 80)
      : `manual_${Date.now().toString(36)}`;
  const syncedSnapshotHash =
    typeof req.body?.syncedSnapshotHash === 'string' && req.body.syncedSnapshotHash.trim()
      ? req.body.syncedSnapshotHash.trim().slice(0, 128)
      : '';
  if (!syncedSnapshotHash) {
    res.status(400).json({ error: 'חסר מזהה Hash של תמונת המצב שסונכרנה.' });
    return;
  }
  const updatedCount = markAllChangesSynced(syncBatchId, syncedSnapshotHash);
  res.json({ ok: true, updatedCount, syncBatchId, syncedSnapshotHash });
});

app.delete('/api/admin/uploads/:category/:filename', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const category = String(req.params.category || '');
  const filename = String(req.params.filename || '');
  if (!isUploadCategory(category) || !SAFE_UPLOAD_FILENAME_RE.test(filename)) {
    res.status(400).json({ error: 'נתיב קובץ לא תקין.' });
    return;
  }
  const url = `/images/${category}/${filename}`;
  const refCount = countImageReferences(url);
  if (refCount > 0) {
    res.status(409).json({
      error: `לא ניתן למחוק את התמונה כי היא עדיין בשימוש ב-${refCount} פריטים.`,
      refCount,
    });
    return;
  }
  const stagedCategoryDir = path.resolve(STAGED_IMAGES_DIR, category);
  const stagedResolved = path.resolve(stagedCategoryDir, filename);
  let removedFromStaged = false;
  if (
    stagedCategoryDir.startsWith(STAGED_IMAGES_DIR + path.sep) &&
    stagedResolved.startsWith(stagedCategoryDir + path.sep) &&
    fs.existsSync(stagedResolved)
  ) {
    fs.unlinkSync(stagedResolved);
    removedFromStaged = true;
  }
  const trackedResolved = path.resolve(PUBLIC_IMAGES_DIR, category, filename);
  const existsInTracked = fs.existsSync(trackedResolved);
  const prevRow = db
    .prepare('SELECT filename, category, relative_path, mime_type, byte_size FROM uploaded_images WHERE filename = ? AND category = ?')
    .get(filename, category);
  db.prepare('DELETE FROM uploaded_images WHERE filename = ? AND category = ?').run(filename, category);
  recordAdminSingleChange(
    {
      operation: 'delete',
      category: 'image',
      itemId: filename,
      itemName: `public/images/${category}/${filename}`,
      before: prevRow ?? { filename, category, url, existsInTracked },
      after: null,
      imagePaths: [`public/images/${category}/${filename}`, url],
      configChanges: [removedFromStaged ? 'staged_image_removed' : 'image_marked_for_sync_removal'],
    },
    { adminUid: req.user?.uid ?? null, adminUsername: req.user?.username ?? null, source: 'api/admin/uploads:delete' },
  );
  res.json({ ok: true, category, filename });
});

app.delete('/api/admin/uploads/:filename', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!SAFE_UPLOAD_FILENAME_RE.test(filename)) {
    res.status(400).json({ error: 'שם קובץ לא תקין.' });
    return;
  }
  const url = `/api/uploads/${filename}`;
  const refCount = countImageReferences(url);
  if (refCount > 0) {
    res.status(409).json({
      error: `לא ניתן למחוק את התמונה כי היא עדיין בשימוש ב-${refCount} פריטים.`,
      refCount,
    });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'נתיב קובץ לא תקין.' });
    return;
  }
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
  const prevRow = db
    .prepare('SELECT filename, category, relative_path, mime_type, byte_size FROM uploaded_images WHERE filename = ?')
    .get(filename);
  db.prepare('DELETE FROM uploaded_images WHERE filename = ?').run(filename);
  recordAdminSingleChange(
    {
      operation: 'delete',
      category: 'image',
      itemId: filename,
      itemName: filename,
      before: prevRow ?? { filename, url },
      after: null,
      imagePaths: [url],
      configChanges: ['legacy_upload_removed'],
    },
    { adminUid: req.user?.uid ?? null, adminUsername: req.user?.username ?? null, source: 'api/admin/uploads:delete-legacy' },
  );
  res.json({ ok: true, filename });
});

// ---------- ADMIN: PLAYER SEARCH & CURRENCY MANAGEMENT ----------
app.get('/api/admin/users', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase().slice(0, 64) : '';
  const rows = (
    q
      ? db
          .prepare(
            `SELECT uid, username, username_lower, role, coins, total_earned, total_spent, packs_opened,
                    wins_count, losses_count, draws_count, xp, level, rating, win_streak, best_win_streak,
                    daily_streak, created_at, updated_at
             FROM users
             WHERE username_lower LIKE ?
             ORDER BY rating DESC, created_at DESC LIMIT 100`,
          )
          .all(`%${q}%`)
      : db
          .prepare(
            `SELECT uid, username, username_lower, role, coins, total_earned, total_spent, packs_opened,
                    wins_count, losses_count, draws_count, xp, level, rating, win_streak, best_win_streak,
                    daily_streak, created_at, updated_at
             FROM users ORDER BY rating DESC, created_at DESC LIMIT 100`,
          )
          .all()
  ) as Array<Record<string, unknown>>;
  res.json({
    users: rows.map((u) => ({
      uid: String(u.uid),
      username: String(u.username),
      usernameLower: String(u.username_lower),
      role: String(u.role),
      coins: Number(u.coins),
      totalEarned: Number(u.total_earned),
      totalSpent: Number(u.total_spent),
      packsOpened: Number(u.packs_opened),
      winsCount: Number(u.wins_count || 0),
      lossesCount: Number(u.losses_count || 0),
      drawsCount: Number(u.draws_count || 0),
      xp: Number(u.xp || 0),
      level: Number(u.level || 1),
      rating: Number(u.rating || 1000),
      winStreak: Number(u.win_streak || 0),
      bestWinStreak: Number(u.best_win_streak || 0),
      dailyStreak: Number(u.daily_streak),
      createdAt: Number(u.created_at),
      updatedAt: Number(u.updated_at),
    })),
  });
});

// ---------- ADMIN: PLAYER DOJO BELT MANAGEMENT ----------
app.get('/api/admin/users/:uid/dojo-belt', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const targetUid = String(req.params.uid || '').trim();
  if (!targetUid) {
    res.status(400).json({ error: 'מזהה שחקן לא תקין.' });
    return;
  }
  const target = db
    .prepare('SELECT uid, username FROM users WHERE uid = ?')
    .get(targetUid) as { uid: string; username: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }
  const progress = getDojoProgress(target.uid);
  res.json({
    uid: target.uid,
    username: target.username,
    progress,
  });
});

app.post('/api/admin/users/:uid/dojo-belt', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const targetUid = String(req.params.uid || '').trim();
  const rawBeltId = typeof req.body?.beltId === 'string' ? req.body.beltId.trim() : '';

  if (!targetUid) {
    res.status(400).json({ error: 'מזהה שחקן לא תקין.' });
    return;
  }
  if (targetUid === OREN_BUILDER_UID) {
    res.status(403).json({ error: 'לא ניתן לשנות חגורת דוג׳ו של דמות מערכת קבועה.' });
    return;
  }
  if (!rawBeltId || !Object.prototype.hasOwnProperty.call(BELT_MAP, rawBeltId)) {
    res.status(400).json({ error: 'דרגת החגורה שנבחרה אינה תקינה.' });
    return;
  }
  const target = db
    .prepare('SELECT uid, username FROM users WHERE uid = ?')
    .get(targetUid) as { uid: string; username: string } | undefined;
  if (!target) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }

  try {
    const beltId = rawBeltId as CardJitsuBeltId;
    const { previousBeltId, progress } = adminSetDojoBelt(target.uid, beltId);
    res.json({
      ok: true,
      uid: target.uid,
      username: target.username,
      previousBeltId,
      beltId: progress.beltId,
      progress,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'INVALID_BELT') {
      res.status(400).json({ error: 'דרגת החגורה שנבחרה אינה תקינה.' });
      return;
    }
    res.status(500).json({ error: 'שגיאה בשמירת חגורת הדוג׳ו.' });
  }
});

app.post('/api/admin/users/:uid/currency', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const targetUid = String(req.params.uid || '').trim();
  const mode = req.body?.mode === 'add' || req.body?.mode === 'remove' || req.body?.mode === 'set' ? req.body.mode : null;
  const rawAmount = Number(req.body?.amount);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : '';

  if (!targetUid || !mode) {
    res.status(400).json({ error: 'פעולת מטבעות לא תקינה.' });
    return;
  }
  if (targetUid === OREN_BUILDER_UID) {
    res.status(403).json({ error: 'לא ניתן לשנות יתרת מטבעות של דמות מערכת קבועה.' });
    return;
  }
  if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount < 0 || rawAmount > 10_000_000) {
    res.status(400).json({ error: 'סכום המטבעות חייב להיות מספר שלם בין 0 ל-10,000,000.' });
    return;
  }
  if ((mode === 'add' || mode === 'remove') && rawAmount <= 0) {
    res.status(400).json({ error: 'יש להזין סכום גדול מ-0.' });
    return;
  }
  const effectiveReason = reason || (mode === 'add' ? 'תוספת מנהל' : mode === 'remove' ? 'הפחתת מנהל' : 'קביעת יתרה על ידי מנהל');

  try {
    const result = withTransaction(() => {
      const target = db.prepare('SELECT uid, username, coins, total_earned FROM users WHERE uid = ?').get(targetUid) as
        | { uid: string; username: string; coins: number; total_earned: number }
        | undefined;
      if (!target) throw new Error('USER_NOT_FOUND');

      const previousBalance = Number(target.coins);
      const newBalance =
        mode === 'add'
          ? previousBalance + rawAmount
          : mode === 'remove'
            ? previousBalance - rawAmount
            : rawAmount;

      if (newBalance < 0) throw new Error('NEGATIVE_BALANCE');
      if (newBalance > 100_000_000) throw new Error('BALANCE_TOO_HIGH');

      const amountChanged = newBalance - previousBalance;
      const now = Date.now();
      const earnDelta = amountChanged > 0 ? amountChanged : 0;

      db.prepare('UPDATE users SET coins = ?, total_earned = total_earned + ?, updated_at = ? WHERE uid = ?').run(
        newBalance,
        earnDelta,
        now,
        targetUid,
      );

      const logId = makeId('curlog');
      db.prepare(
        `INSERT INTO admin_currency_logs (
          id, admin_uid, admin_username, target_uid, target_username, action,
          previous_balance, new_balance, amount_changed, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        logId,
        req.user!.uid,
        req.user!.username,
        target.uid,
        target.username,
        mode,
        previousBalance,
        newBalance,
        amountChanged,
        effectiveReason,
        now,
      );

      db.prepare(
        `INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        makeId('admtx'),
        target.uid,
        'mission',
        amountChanged,
        newBalance,
        `עדכון מנהל: ${effectiveReason}`,
        logId,
        now,
      );

      return {
        log: {
          id: logId,
          adminUid: req.user!.uid,
          adminUsername: req.user!.username,
          targetUid: target.uid,
          targetUsername: target.username,
          action: mode,
          previousBalance,
          newBalance,
          amountChanged,
          reason: effectiveReason,
          createdAt: now,
        },
        targetUid: target.uid,
        newBalance,
      };
    });

    const updatedTargetState = getFullUserState(result.targetUid);
    if (updatedTargetState) {
      multiplayerHub.sendToUser(result.targetUid, 'user:state_updated', { state: updatedTargetState });
    }
    recordAdminSingleChange(
      {
        operation: 'config_change',
        category: 'currency',
        itemId: result.targetUid,
        itemName: result.log.targetUsername,
        before: { coins: result.log.previousBalance },
        after: { coins: result.log.newBalance, mode: result.log.action, amountChanged: result.log.amountChanged, reason: result.log.reason },
        imagePaths: [],
        configChanges: ['coins', 'runtime_only'],
      },
      { adminUid: req.user?.uid ?? null, adminUsername: req.user?.username ?? null, source: 'api/admin/users/currency' },
    );
    res.json({
      ok: true,
      log: result.log,
      newBalance: result.newBalance,
      selfState: result.targetUid === req.user!.uid ? updatedTargetState : undefined,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'השחקן לא נמצא.' });
      return;
    }
    if (code === 'NEGATIVE_BALANCE') {
      res.status(400).json({ error: 'לא ניתן להוריד את יתרת השחקן מתחת ל-0 מטבעות.' });
      return;
    }
    if (code === 'BALANCE_TOO_HIGH') {
      res.status(400).json({ error: 'היתרה המרבית המותרת היא 100,000,000 מטבעות.' });
      return;
    }
    res.status(500).json({ error: 'שגיאה בעדכון יתרת השחקן.' });
  }
});

app.get('/api/admin/currency-logs', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const targetUid = typeof req.query.targetUid === 'string' ? req.query.targetUid.trim() : '';
  const rows = (
    targetUid
      ? db
          .prepare('SELECT * FROM admin_currency_logs WHERE target_uid = ? ORDER BY created_at DESC LIMIT 100')
          .all(targetUid)
      : db.prepare('SELECT * FROM admin_currency_logs ORDER BY created_at DESC LIMIT 100').all()
  ) as Array<Record<string, unknown>>;

  res.json({
    logs: rows.map((r) => ({
      id: String(r.id),
      adminUid: String(r.admin_uid),
      adminUsername: String(r.admin_username),
      targetUid: String(r.target_uid),
      targetUsername: String(r.target_username),
      action: String(r.action),
      previousBalance: Number(r.previous_balance),
      newBalance: Number(r.new_balance),
      amountChanged: Number(r.amount_changed),
      reason: String(r.reason),
      createdAt: Number(r.created_at),
    })),
  });
});

// ---------- ADMIN: COSMETIC / CLOTHING / MONSTER ITEMS CRUD ----------
function getItemUsageCounts(itemId: string) {
  const ownerRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM owned_cosmetics WHERE item_id = ?')
    .get(itemId) as { cnt: number };
  const equippedRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM users WHERE
        avatar_hat = ? OR avatar_outfit = ? OR avatar_shirt = ? OR avatar_pants = ? OR
        avatar_shoes = ? OR avatar_glasses = ? OR avatar_costume = ? OR avatar_accessory = ? OR
        avatar_species = ? OR avatar_color = ? OR avatar_eye_color = ? OR avatar_eyes = ? OR avatar_expression = ?`,
    )
    .get(
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
      itemId,
    ) as { cnt: number };
  return {
    ownerCount: Number(ownerRow?.cnt || 0),
    equippedCount: Number(equippedRow?.cnt || 0),
    isBuiltIn: isBuiltInCosmeticId(itemId),
  };
}

app.get('/api/admin/items', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  const counts = new Map<string, number>();
  const rows = db
    .prepare('SELECT item_id, COUNT(*) AS cnt FROM owned_cosmetics GROUP BY item_id')
    .all() as Array<{ item_id: string; cnt: number }>;
  for (const r of rows) counts.set(String(r.item_id), Number(r.cnt));

  res.json({
    items: COSMETIC_ITEMS.filter((i) => !i.id.endsWith('_none')).map((item) => ({
      ...item,
      isBuiltIn: isBuiltInCosmeticId(item.id),
      ownerCount: counts.get(item.id) || 0,
    })),
  });
});

app.get('/api/admin/items/:itemId/usage', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const itemId = String(req.params.itemId || '').trim();
  if (!itemId) {
    res.status(400).json({ error: 'מזהה פריט לא תקין.' });
    return;
  }
  res.json(getItemUsageCounts(itemId));
});

app.get('/api/admin/categories', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json({ categories: getItemCategoriesFromDb(true) });
});

app.post('/api/admin/categories', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const label = sanitizeCategoryLabel(b.label);
  if (!label) {
    res.status(400).json({ error: 'יש להזין שם לקטגוריה (1 עד 40 תווים).' });
    return;
  }
  const rawTab = typeof b.parentTab === 'string' ? b.parentTab.trim() : '';
  if (rawTab && !ADMIN_CATEGORY_TAB_ID_SET.has(rawTab)) {
    res.status(400).json({ error: 'לשונית ראשית לא תקינה.' });
    return;
  }
  const parentTab: AdminCategoryTabId = sanitizeAdminCategoryTab(rawTab, 'shirts');
  const existingCategories = getItemCategoriesFromDb(false);
  const sameTabCategories = existingCategories.filter((c) => c.parentTab === parentTab);
  if (sameTabCategories.some((c) => c.label.trim().toLowerCase() === label.toLowerCase())) {
    res.status(409).json({ error: 'כבר קיימת קטגוריה בשם זה בלשונית זו.' });
    return;
  }
  const existingIds = new Set(existingCategories.map((c) => c.id));
  const id = generateCategoryId(label, existingIds);
  const icon = sanitizeCategoryIcon(b.icon);
  const defaultSlot = getDefaultSlotForTab(parentTab);
  const maxOrder = sameTabCategories.reduce((m, c) => Math.max(m, c.sortOrder), -1);
  const now = Date.now();
  const beforeCatState = captureAuthoritativeDbState();

  db.prepare(
    `INSERT INTO item_categories (id, label, icon, parent_tab, default_slot, sort_order, is_builtin, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(id, label, icon, parentTab, defaultSlot, maxOrder + 1, now, now);

  tryRecordAdminChange(beforeCatState, req, 'api/admin/categories:create');
  const categories = getItemCategoriesFromDb(true);
  broadcastItemCategories();
  res.status(201).json({
    category: categories.find((c) => c.id === id),
    categories,
  });
});

app.put('/api/admin/categories/reorder', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.filter((v: unknown): v is string => typeof v === 'string' && v.trim().length > 0)
    : null;
  if (!orderedIds || orderedIds.length === 0) {
    res.status(400).json({ error: 'רשימת סדר קטגוריות לא תקינה.' });
    return;
  }
  const existing = getItemCategoriesFromDb(false);
  const rawParentTab = typeof req.body?.parentTab === 'string' ? req.body.parentTab.trim() : '';
  const targetTab: AdminCategoryTabId | null =
    rawParentTab && ADMIN_CATEGORY_TAB_ID_SET.has(rawParentTab)
      ? (rawParentTab as AdminCategoryTabId)
      : null;

  const now = Date.now();
  const beforeReorderState = captureAuthoritativeDbState();
  const stmt = db.prepare('UPDATE item_categories SET sort_order = ?, updated_at = ? WHERE id = ?');

  if (targetTab) {
    // Reorder strictly within the chosen main tab so other tabs' ordering stays untouched.
    const tabCats = existing.filter((c) => c.parentTab === targetTab);
    const tabIdSet = new Set(tabCats.map((c) => c.id));
    const nextOrder: string[] = [];
    const seen = new Set<string>();
    for (const id of orderedIds) {
      if (tabIdSet.has(id) && !seen.has(id)) {
        nextOrder.push(id);
        seen.add(id);
      }
    }
    for (const c of tabCats) {
      if (!seen.has(c.id)) nextOrder.push(c.id);
    }
    withTransaction(() => {
      for (let i = 0; i < nextOrder.length; i++) {
        stmt.run(i, now, nextOrder[i]);
      }
    });
  } else {
    // Fallback: group by parent_tab and normalize order per tab
    const existingById = new Map(existing.map((c) => [c.id, c]));
    const buckets = new Map<AdminCategoryTabId, string[]>();
    const seen = new Set<string>();
    for (const id of orderedIds) {
      const cat = existingById.get(id);
      if (!cat || seen.has(id)) continue;
      seen.add(id);
      const list = buckets.get(cat.parentTab) || [];
      list.push(id);
      buckets.set(cat.parentTab, list);
    }
    for (const c of existing) {
      if (seen.has(c.id)) continue;
      const list = buckets.get(c.parentTab) || [];
      list.push(c.id);
      buckets.set(c.parentTab, list);
    }
    withTransaction(() => {
      for (const list of buckets.values()) {
        for (let i = 0; i < list.length; i++) {
          stmt.run(i, now, list[i]);
        }
      }
    });
  }

  tryRecordAdminChange(beforeReorderState, req, 'api/admin/categories/reorder');
  const categories = getItemCategoriesFromDb(true);
  broadcastItemCategories();
  res.json({ categories });
});

const AVATAR_SYSTEM_CATEGORY_IDS = new Set(['species', 'color', 'eyeColor', 'eyes', 'expression']);

function moveCategoryBetweenTabs(
  id: string,
  currentTab: AdminCategoryTabId,
  targetTab: AdminCategoryTabId,
  rawPosition: unknown,
  now: number,
): number {
  const sourceRows = db
    .prepare(
      'SELECT id FROM item_categories WHERE parent_tab = ? ORDER BY sort_order ASC, created_at ASC',
    )
    .all(currentTab) as Array<{ id: string }>;
  const sourceIdsAll = sourceRows.map((r) => String(r.id));
  const currentIndex = sourceIdsAll.indexOf(id);
  const remainingSourceIds = sourceIdsAll.filter((cid) => cid !== id);

  const targetRows =
    targetTab === currentTab
      ? sourceRows
      : (db
          .prepare(
            'SELECT id FROM item_categories WHERE parent_tab = ? ORDER BY sort_order ASC, created_at ASC',
          )
          .all(targetTab) as Array<{ id: string }>);
  const targetIds = targetRows.map((r) => String(r.id)).filter((cid) => cid !== id);

  let insertIndex: number;
  if (rawPosition === 'start') {
    insertIndex = 0;
  } else if (rawPosition === 'end') {
    insertIndex = targetIds.length;
  } else if (typeof rawPosition === 'number' && Number.isFinite(rawPosition)) {
    insertIndex = Math.max(0, Math.min(Math.floor(rawPosition), targetIds.length));
  } else {
    // Default ('preserve'): keep relative index clamped to target tab length.
    insertIndex = Math.max(0, Math.min(currentIndex >= 0 ? currentIndex : targetIds.length, targetIds.length));
  }

  targetIds.splice(insertIndex, 0, id);

  const updateOrderStmt = db.prepare('UPDATE item_categories SET sort_order = ?, updated_at = ? WHERE id = ?');
  withTransaction(() => {
    db.prepare('UPDATE item_categories SET parent_tab = ?, updated_at = ? WHERE id = ?').run(
      targetTab,
      now,
      id,
    );
    if (targetTab !== currentTab) {
      for (let i = 0; i < remainingSourceIds.length; i++) {
        updateOrderStmt.run(i, now, remainingSourceIds[i]);
      }
    }
    for (let i = 0; i < targetIds.length; i++) {
      updateOrderStmt.run(i, now, targetIds[i]);
    }
  });

  return insertIndex;
}

app.post('/api/admin/categories/:id/move', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const existing = db
    .prepare('SELECT id, label, icon, parent_tab, default_slot, is_builtin FROM item_categories WHERE id = ?')
    .get(id) as
    | { id: string; label: string; icon: string; parent_tab: string; default_slot: string; is_builtin: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'הקטגוריה לא נמצאה.' });
    return;
  }

  const currentTab = sanitizeAdminCategoryTab(existing.parent_tab, inferParentTabForSlot(id));
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const requestedTab = typeof b.targetTab === 'string' ? b.targetTab.trim() : '';

  if (AVATAR_SYSTEM_CATEGORY_IDS.has(id) || currentTab === 'avatar') {
    res.status(400).json({
      error: 'לא ניתן להעביר קטגוריות עיצוב דמות מובנות ללשוניות כרטיס השחקן.',
    });
    return;
  }
  if (!requestedTab || !WARDROBE_TAB_ID_SET.has(requestedTab)) {
    res.status(400).json({ error: 'לשונית יעד לא תקינה להעברת קטגוריה.' });
    return;
  }

  const targetTab = requestedTab as AdminCategoryTabId;
  if (targetTab !== currentTab) {
    const dup = db
      .prepare(
        'SELECT id FROM item_categories WHERE LOWER(TRIM(label)) = LOWER(TRIM(?)) AND parent_tab = ? AND id != ?',
      )
      .get(existing.label, targetTab, id) as { id: string } | undefined;
    if (dup) {
      res.status(409).json({
        error: `כבר קיימת קטגוריה בשם "${existing.label}" בלשונית היעד. שנה את שמה לפני ההעברה.`,
      });
      return;
    }
  }

  const now = Date.now();
  const beforeMoveState = captureAuthoritativeDbState();
  const newPosition = moveCategoryBetweenTabs(id, currentTab, targetTab, b.position, now);

  const movedItemCount = COSMETIC_ITEMS.filter(
    (i) => !i.id.endsWith('_none') && i.categoryId !== '' && itemEffectiveCategoryId(i) === id,
  ).length;

  tryRecordAdminChange(beforeMoveState, req, 'api/admin/categories/move');
  const categories = getItemCategoriesFromDb(true);
  broadcastItemCategories();
  res.json({
    ok: true,
    category: categories.find((c) => c.id === id),
    categories,
    fromTab: currentTab,
    toTab: targetTab,
    newPosition,
    movedItemCount,
  });
});

app.put('/api/admin/categories/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const existing = db
    .prepare('SELECT id, label, icon, parent_tab, default_slot, is_builtin FROM item_categories WHERE id = ?')
    .get(id) as
    | { id: string; label: string; icon: string; parent_tab: string; default_slot: string; is_builtin: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'הקטגוריה לא נמצאה.' });
    return;
  }
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const label = b.label !== undefined ? sanitizeCategoryLabel(b.label) : existing.label;
  if (!label) {
    res.status(400).json({ error: 'שם הקטגוריה אינו יכול להיות ריק.' });
    return;
  }
  const currentTab = sanitizeAdminCategoryTab(existing.parent_tab, inferParentTabForSlot(id));
  const isBuiltIn = Boolean(existing.is_builtin) || BUILT_IN_CATEGORY_IDS.has(id);
  const isAvatarSystem = AVATAR_SYSTEM_CATEGORY_IDS.has(id) || currentTab === 'avatar';
  const requestedTab = typeof b.parentTab === 'string' ? b.parentTab.trim() : '';
  if (requestedTab && !ADMIN_CATEGORY_TAB_ID_SET.has(requestedTab)) {
    res.status(400).json({ error: 'לשונית ראשית לא תקינה.' });
    return;
  }
  if (requestedTab && requestedTab !== currentTab) {
    if (isAvatarSystem || requestedTab === 'avatar') {
      res.status(400).json({
        error: 'לא ניתן להעביר קטגוריות אל או מתוך לשונית עיצוב הדמות.',
      });
      return;
    }
  }
  const parentTab: AdminCategoryTabId =
    requestedTab && !isAvatarSystem && WARDROBE_TAB_ID_SET.has(requestedTab)
      ? (requestedTab as AdminCategoryTabId)
      : currentTab;
  const dup = db
    .prepare(
      'SELECT id FROM item_categories WHERE LOWER(TRIM(label)) = LOWER(TRIM(?)) AND parent_tab = ? AND id != ?',
    )
    .get(label, parentTab, id) as { id: string } | undefined;
  if (dup) {
    res.status(409).json({ error: 'כבר קיימת קטגוריה אחרת בשם זה בלשונית זו.' });
    return;
  }
  const icon = b.icon !== undefined ? sanitizeCategoryIcon(b.icon) : sanitizeCategoryIcon(existing.icon);
  const defaultSlot = isBuiltIn ? id : existing.default_slot || getDefaultSlotForTab(parentTab);
  const nextDefaultSlot = defaultSlot;
  const now = Date.now();
  const beforeUpdateState = captureAuthoritativeDbState();
  if (parentTab !== currentTab) {
    withTransaction(() => {
      db.prepare(
        'UPDATE item_categories SET label = ?, icon = ?, default_slot = ?, updated_at = ? WHERE id = ?',
      ).run(label, icon, nextDefaultSlot, now, id);
      moveCategoryBetweenTabs(id, currentTab, parentTab, 'preserve', now);
    });
  } else {
    db.prepare(
      'UPDATE item_categories SET label = ?, icon = ?, parent_tab = ?, default_slot = ?, updated_at = ? WHERE id = ?',
    ).run(label, icon, parentTab, nextDefaultSlot, now, id);
  }
  tryRecordAdminChange(beforeUpdateState, req, 'api/admin/categories:update');
  const categories = getItemCategoriesFromDb(true);
  broadcastItemCategories();
  res.json({
    category: categories.find((c) => c.id === id),
    categories,
  });
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const existing = db
    .prepare('SELECT id, label, parent_tab, is_builtin FROM item_categories WHERE id = ?')
    .get(id) as { id: string; label: string; parent_tab: string; is_builtin: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'הקטגוריה לא נמצאה.' });
    return;
  }
  if (Boolean(existing.is_builtin) || BUILT_IN_CATEGORY_IDS.has(id)) {
    res.status(400).json({
      error: 'לא ניתן למחוק קטגוריית מערכת מובנית (שמורה לדמות השחקן). ניתן לשנות את שמה או את האייקון שלה.',
    });
    return;
  }

  const assignedItems = COSMETIC_ITEMS.filter(
    (i) => !i.id.endsWith('_none') && i.categoryId !== '' && itemEffectiveCategoryId(i) === id,
  );
  const moveToCategoryId =
    typeof req.body?.moveToCategoryId === 'string' && req.body.moveToCategoryId.trim()
      ? req.body.moveToCategoryId.trim()
      : typeof req.query.moveTo === 'string' && req.query.moveTo.trim()
        ? req.query.moveTo.trim()
        : '';

  const leaveUncategorized = moveToCategoryId === '__none__';
  let targetCat:
    | { id: string; parent_tab: string; default_slot: string; is_builtin: number }
    | undefined;

  if (assignedItems.length > 0) {
    if (!moveToCategoryId) {
      res.status(409).json({
        error: `בקטגוריה "${existing.label}" קיימים ${assignedItems.length} פריטים. בחר לאיזו קטגוריה להעביר אותם או השאר ללא קטגוריה.`,
        requiresReassign: true,
        itemCount: assignedItems.length,
      });
      return;
    }
    if (!leaveUncategorized) {
      if (moveToCategoryId === id) {
        res.status(400).json({ error: 'יש לבחור קטגוריית יעד שונה מהקטגוריה שנמחקת.' });
        return;
      }
      targetCat = db
        .prepare('SELECT id, parent_tab, default_slot, is_builtin FROM item_categories WHERE id = ?')
        .get(moveToCategoryId) as
        | { id: string; parent_tab: string; default_slot: string; is_builtin: number }
        | undefined;
      if (!targetCat) {
        res.status(400).json({ error: 'קטגוריית היעד שנבחרה לא נמצאה.' });
        return;
      }
    }
  }

  const beforeState = captureAuthoritativeDbState();
  const now = Date.now();
  const deletedTab = sanitizeAdminCategoryTab(existing.parent_tab, inferParentTabForSlot(id));
  let movedCount = 0;

  withTransaction(() => {
    if (assignedItems.length > 0) {
      const targetTab = targetCat
        ? sanitizeAdminCategoryTab(targetCat.parent_tab, inferParentTabForSlot(targetCat.id))
        : deletedTab;
      const targetIsBuiltIn = Boolean(targetCat && (targetCat.is_builtin || BUILT_IN_CATEGORY_IDS.has(targetCat.id)));
      const targetFallbackSlot = targetCat
        ? targetIsBuiltIn
          ? targetCat.id
          : targetCat.default_slot || getDefaultSlotForTab(targetTab)
        : '';

      const upsertOvStmt = db.prepare(
        `INSERT INTO cosmetic_overrides (
          id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
          layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          slot = excluded.slot,
          category_id = excluded.category_id,
          updated_by = excluded.updated_by,
          updated_at = excluded.updated_at`,
      );

      for (const item of assignedItems) {
        // Keep the item's equip slot intact when leaving uncategorized or staying within the same tab.
        let nextSlot: string = item.slot;
        let nextCategoryId = '';
        if (!leaveUncategorized && targetCat) {
          nextCategoryId = targetCat.id;
          if (targetIsBuiltIn) {
            nextSlot = targetCat.id;
          } else if (inferParentTabForSlot(item.slot) !== targetTab && targetFallbackSlot) {
            nextSlot = targetFallbackSlot;
          }
        }
        upsertOvStmt.run(
          item.id,
          nextSlot,
          nextCategoryId,
          item.name,
          item.description || '',
          item.priceCoins,
          item.rarity,
          item.source || 'shop',
          item.imageSrc || '',
          item.swatch || '#7C3AED',
          item.secondary || '#FFFFFF',
          item.layer || 'front',
          item.overlayRect ? JSON.stringify(item.overlayRect) : '',
          item.eventId || '',
          item.freeStarter ? 1 : 0,
          isBuiltInCosmeticId(item.id) ? 0 : 1,
          item.archived ? 1 : 0,
          req.user!.uid,
          now,
        );
      }
      // Catch any orphaned cosmetic_overrides row pointing to the deleted category
      if (leaveUncategorized) {
        db.prepare(
          "UPDATE cosmetic_overrides SET category_id = '', updated_by = ?, updated_at = ? WHERE category_id = ?",
        ).run(req.user!.uid, now, id);
      } else if (targetCat) {
        db.prepare(
          'UPDATE cosmetic_overrides SET category_id = ?, updated_by = ?, updated_at = ? WHERE category_id = ?',
        ).run(targetCat.id, req.user!.uid, now, id);
      }
      movedCount = assignedItems.length;
    }

    db.prepare('DELETE FROM item_categories WHERE id = ?').run(id);

    // Re-normalize sort_order for remaining categories in the deleted category's tab.
    const remaining = db
      .prepare('SELECT id FROM item_categories WHERE parent_tab = ? ORDER BY sort_order ASC, created_at ASC')
      .all(deletedTab) as Array<{ id: string }>;
    const reorderStmt = db.prepare('UPDATE item_categories SET sort_order = ?, updated_at = ? WHERE id = ?');
    for (let i = 0; i < remaining.length; i++) {
      reorderStmt.run(i, now, remaining[i].id);
    }
  });

  const overrides = syncCosmeticsFromDb();
  tryRecordAdminChange(beforeState, req, 'api/admin/categories/delete');
  if (movedCount > 0) {
    multiplayerHub.broadcastAll('catalog:cosmetics_updated', {
      cosmeticOverrides: overrides,
      deletedCosmeticIds: getDeletedCosmeticIds(),
    });
  }
  const categories = getItemCategoriesFromDb(true);
  broadcastItemCategories();
  res.json({
    ok: true,
    deletedId: id,
    movedCount,
    moveToCategoryId: movedCount > 0 ? moveToCategoryId : null,
    categories,
    cosmeticOverrides: overrides,
  });
});

app.post('/api/admin/items', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const b = req.body || {};
  const validSlotSet = getValidCategoryIdSet();
  const requestedSlot = typeof b.slot === 'string' ? b.slot.trim() : '';
  const slot: AvatarSlot = validSlotSet.has(requestedSlot) ? (requestedSlot as AvatarSlot) : 'hat';
  const rawId = typeof b.id === 'string' ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) : '';
  const id = rawId || makeId(`custom_${slot}`);
  if (id.endsWith('_none')) {
    res.status(400).json({ error: 'לא ניתן לערוך את פריט הברירת מחדל הריק.' });
    return;
  }
  const existing = COSMETIC_MAP.get(id);
  const rawCatId =
    b.categoryId === '' || b.categoryId === null
      ? ''
      : typeof b.categoryId === 'string'
        ? b.categoryId.trim()
        : undefined;
  const categoryId =
    rawCatId === undefined
      ? existing?.categoryId !== undefined
        ? existing.categoryId
        : slot
      : rawCatId === '' || validSlotSet.has(rawCatId)
        ? rawCatId
        : slot;
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
  if (!name) {
    res.status(400).json({ error: 'יש למלא שם לפריט.' });
    return;
  }
  const description = typeof b.description === 'string' ? b.description.trim().slice(0, 260) : '';
  const priceCoins = Math.max(0, Math.min(1_000_000, Math.round(Number(b.priceCoins) || 0)));
  const validRarities: CosmeticRarity[] = ['common', 'rare', 'epic', 'legendary', 'special'];
  const rarity: CosmeticRarity = validRarities.includes(b.rarity) ? b.rarity : 'common';
  const validSources: CosmeticSource[] = ['starter', 'shop', 'rotating', 'event', 'secret'];
  const source: CosmeticSource = validSources.includes(b.source) ? b.source : 'shop';
  const eventId = typeof b.eventId === 'string' ? b.eventId.trim().slice(0, 64) : '';
  const swatch = typeof b.swatch === 'string' ? b.swatch.trim().slice(0, 24) : '#7C3AED';
  const secondary = typeof b.secondary === 'string' ? b.secondary.trim().slice(0, 24) : '#FFFFFF';
  const layer: ClothingRenderLayer =
    b.layer === 'back' || b.layer === 'body' || b.layer === 'front'
      ? b.layer
      : existing?.layer || 'front';
  const imageSrc = b.imageSrc === null || b.imageSrc === '' ? '' : validateSafeImageUrl(b.imageSrc ?? existing?.imageSrc ?? '');
  const freeStarter = source === 'starter' || Boolean(b.freeStarter);
  const archived = Boolean(b.archived);
  const isCustom = !isBuiltInCosmeticId(id);

  let overlayRect = existing?.overlayRect;
  if (b.overlayRect && typeof b.overlayRect === 'object') {
    const r = b.overlayRect as Record<string, unknown>;
    if (
      Number.isFinite(Number(r.x)) &&
      Number.isFinite(Number(r.y)) &&
      Number.isFinite(Number(r.w)) &&
      Number.isFinite(Number(r.h))
    ) {
      overlayRect = {
        x: Number(r.x),
        y: Number(r.y),
        w: Math.max(4, Math.min(400, Number(r.w))),
        h: Math.max(4, Math.min(400, Number(r.h))),
        rotate: Number.isFinite(Number(r.rotate)) ? Number(r.rotate) : undefined,
      };
    }
  } else if (!overlayRect && imageSrc) {
    overlayRect = getDefaultOverlayRectForSlot(slot);
  }

  const beforeItemState = captureAuthoritativeDbState();
  const now = Date.now();
  db.prepare(
    `INSERT INTO cosmetic_overrides (
      id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
      layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slot = excluded.slot,
      category_id = excluded.category_id,
      name = excluded.name,
      description = excluded.description,
      price_coins = excluded.price_coins,
      rarity = excluded.rarity,
      source = excluded.source,
      image_src = excluded.image_src,
      swatch = excluded.swatch,
      secondary = excluded.secondary,
      layer = excluded.layer,
      overlay_rect_json = excluded.overlay_rect_json,
      event_id = excluded.event_id,
      free_starter = excluded.free_starter,
      archived = excluded.archived,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at`,
  ).run(
    id,
    slot,
    categoryId,
    name,
    description,
    priceCoins,
    rarity,
    source,
    imageSrc,
    swatch,
    secondary,
    layer,
    overlayRect ? JSON.stringify(overlayRect) : '',
    eventId,
    freeStarter ? 1 : 0,
    isCustom ? 1 : 0,
    archived ? 1 : 0,
    req.user!.uid,
    now,
  );

  const beforeState = beforeItemState;
  const overrides = syncCosmeticsFromDb();
  tryRecordAdminChange(beforeState, req, 'api/admin/items');
  multiplayerHub.broadcastAll('catalog:cosmetics_updated', {
    cosmeticOverrides: overrides,
    deletedCosmeticIds: getDeletedCosmeticIds(),
  });
  res.json({
    item: COSMETIC_MAP.get(id),
    cosmeticOverrides: overrides,
  });
});

app.patch('/api/admin/items/:itemId/archive', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const itemId = String(req.params.itemId || '').trim();
  const item = COSMETIC_MAP.get(itemId);
  if (!item || itemId.endsWith('_none')) {
    res.status(404).json({ error: 'הפריט לא נמצא.' });
    return;
  }
  const archived = Boolean(req.body?.archived);
  const beforeArchiveState = captureAuthoritativeDbState();
  const now = Date.now();
  const existingRow = db.prepare('SELECT id FROM cosmetic_overrides WHERE id = ?').get(itemId);
  if (existingRow) {
    db.prepare('UPDATE cosmetic_overrides SET archived = ?, updated_by = ?, updated_at = ? WHERE id = ?').run(
      archived ? 1 : 0,
      req.user!.uid,
      now,
      itemId,
    );
  } else {
    db.prepare(
      `INSERT INTO cosmetic_overrides (
        id, slot, name, description, price_coins, rarity, source, image_src, swatch, secondary,
        layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      item.id,
      item.slot,
      item.name,
      item.description || '',
      item.priceCoins,
      item.rarity,
      item.source || 'shop',
      item.imageSrc || '',
      item.swatch || '#7C3AED',
      item.secondary || '#FFFFFF',
      item.layer || 'front',
      item.overlayRect ? JSON.stringify(item.overlayRect) : '',
      item.eventId || '',
      item.freeStarter ? 1 : 0,
      isBuiltInCosmeticId(item.id) ? 0 : 1,
      archived ? 1 : 0,
      req.user!.uid,
      now,
    );
  }
  const overrides = syncCosmeticsFromDb();
  tryRecordAdminChange(beforeArchiveState, req, 'api/admin/items/archive');
  multiplayerHub.broadcastAll('catalog:cosmetics_updated', {
    cosmeticOverrides: overrides,
    deletedCosmeticIds: getDeletedCosmeticIds(),
  });
  res.json({ ok: true, itemId, archived, cosmeticOverrides: overrides });
});

app.delete('/api/admin/items/:itemId', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const itemId = String(req.params.itemId || '').trim();
  const item = COSMETIC_MAP.get(itemId);
  if (!item || itemId.endsWith('_none')) {
    res.status(404).json({ error: 'הפריט לא נמצא.' });
    return;
  }
  const usage = getItemUsageCounts(itemId);
  const mode = req.query.mode === 'delete' ? 'delete' : 'archive';
  const beforeDeleteItemState = captureAuthoritativeDbState();

  if (mode === 'delete' && !usage.isBuiltIn && usage.ownerCount === 0 && usage.equippedCount === 0) {
    const candidateUrls = new Set<string>();
    const prevRow = db.prepare('SELECT image_src FROM cosmetic_overrides WHERE id = ?').get(itemId) as
      | { image_src?: string }
      | undefined;
    collectCandidateImageUrl(candidateUrls, prevRow?.image_src);
    collectCandidateImageUrl(candidateUrls, item.imageSrc);
    withTransaction(() => {
      db.prepare('DELETE FROM cosmetic_overrides WHERE id = ?').run(itemId);
      db.prepare('DELETE FROM clothing_transforms WHERE item_id = ?').run(itemId);
      db.prepare('DELETE FROM clothing_monster_transforms WHERE item_id = ?').run(itemId);
      db.prepare('DELETE FROM clothing_edit_permissions WHERE item_id = ?').run(itemId);
      pruneCatalogLayoutsByDeletedIds({ items: [itemId] });
    });
    const overrides = syncCosmeticsFromDb();
    cleanupOrphanedPublicImages(candidateUrls);
    tryRecordAdminChange(beforeDeleteItemState, req, 'api/admin/items:delete');
    multiplayerHub.broadcastAll('catalog:cosmetics_updated', {
      cosmeticOverrides: overrides,
      deletedCosmeticIds: getDeletedCosmeticIds(),
    });
    res.json({ ok: true, action: 'deleted', itemId, cosmeticOverrides: overrides });
    return;
  }

  // Safe archive fallback for built-in or player-owned items
  const now = Date.now();
  const existingRow = db.prepare('SELECT id FROM cosmetic_overrides WHERE id = ?').get(itemId);
  if (existingRow) {
    db.prepare('UPDATE cosmetic_overrides SET archived = 1, updated_by = ?, updated_at = ? WHERE id = ?').run(
      req.user!.uid,
      now,
      itemId,
    );
  } else {
    db.prepare(
      `INSERT INTO cosmetic_overrides (
        id, slot, name, description, price_coins, rarity, source, image_src, swatch, secondary,
        layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(
      item.id,
      item.slot,
      item.name,
      item.description || '',
      item.priceCoins,
      item.rarity,
      item.source || 'shop',
      item.imageSrc || '',
      item.swatch || '#7C3AED',
      item.secondary || '#FFFFFF',
      item.layer || 'front',
      item.overlayRect ? JSON.stringify(item.overlayRect) : '',
      item.eventId || '',
      item.freeStarter ? 1 : 0,
      usage.isBuiltIn ? 0 : 1,
      req.user!.uid,
      now,
    );
  }
  const overrides = syncCosmeticsFromDb();
  tryRecordAdminChange(beforeDeleteItemState, req, 'api/admin/items:archive');
  multiplayerHub.broadcastAll('catalog:cosmetics_updated', {
    cosmeticOverrides: overrides,
    deletedCosmeticIds: getDeletedCosmeticIds(),
  });
  res.json({ ok: true, action: 'archived', itemId, usage, cosmeticOverrides: overrides });
});

// ---------- ADMIN: CARDS / PACKS / PRODUCTS CRUD ----------
const CARD_JITSU_ELEMENTS = ['fire', 'water', 'snow'] as const;
const CARD_JITSU_POWER_MIN = 2;
const CARD_JITSU_POWER_MAX = 12;

function parseCardJitsuElement(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if ((CARD_JITSU_ELEMENTS as readonly string[]).includes(val)) {
    return { ok: true, value: val };
  }
  return { ok: false, error: 'יסוד הקלף חייב להיות אש (fire), מים (water) או שלג (snow).' };
}

function parseCardJitsuPower(raw: unknown): { ok: true; value: number } | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === '') {
    return { ok: false, error: `חוזק הקלף חייב להיות מספר שלם בין ${CARD_JITSU_POWER_MIN} ל-${CARD_JITSU_POWER_MAX}.` };
  }
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < CARD_JITSU_POWER_MIN || n > CARD_JITSU_POWER_MAX) {
    return { ok: false, error: `חוזק הקלף חייב להיות מספר שלם בין ${CARD_JITSU_POWER_MIN} ל-${CARD_JITSU_POWER_MAX}.` };
  }
  return { ok: true, value: n };
}

app.post('/api/admin/cards', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const b = req.body || {};
  const id = typeof b.id === 'string' && b.id.trim() ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) : makeId('card');
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
  const rarity = ['common', 'rare', 'epic', 'legendary'].includes(b.rarity) ? b.rarity : 'common';
  const description = typeof b.description === 'string' ? b.description.trim().slice(0, 300) : '';
  const imageUrl = b.imageUrl === null || b.imageUrl === '' ? '' : validateSafeImageUrl(b.imageUrl);
  const active = b.active === undefined ? 1 : b.active ? 1 : 0;
  if (!name) {
    res.status(400).json({ error: 'יש למלא שם לקלף.' });
    return;
  }
  const elemCheck = parseCardJitsuElement(b.element);
  if (!elemCheck.ok) {
    res.status(400).json({ error: elemCheck.error });
    return;
  }
  const powerCheck = parseCardJitsuPower(b.power);
  if (!powerCheck.ok) {
    res.status(400).json({ error: powerCheck.error });
    return;
  }
  const beforeCardState = captureAuthoritativeDbState();
  db.prepare(`
    INSERT INTO catalog_cards (id, name, rarity, coin_value, description, image_url, element, power, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      rarity = excluded.rarity,
      coin_value = excluded.coin_value,
      description = excluded.description,
      image_url = excluded.image_url,
      element = excluded.element,
      power = excluded.power,
      active = excluded.active
  `).run(
    id,
    name,
    rarity,
    Math.max(1, Math.min(100000, Math.round(Number(b.coinValue) || 100))),
    description,
    imageUrl,
    elemCheck.value,
    powerCheck.value,
    active,
  );
  tryRecordAdminChange(beforeCardState, req, 'api/admin/cards');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  res.json({ catalog });
});

app.delete('/api/admin/cards/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const beforeDeleteCardState = captureAuthoritativeDbState();
  const owned = db.prepare('SELECT COUNT(*) AS cnt FROM user_cards WHERE card_id = ? AND count > 0').get(id) as { cnt: number };
  if (Number(owned?.cnt || 0) > 0) {
    db.prepare('UPDATE catalog_cards SET active = 0 WHERE id = ?').run(id);
    tryRecordAdminChange(beforeDeleteCardState, req, 'api/admin/cards:archive');
    const catalog = getCatalogPayload();
    multiplayerHub.broadcastAll('catalog:updated', { catalog });
    res.json({ ok: true, action: 'archived', ownerCount: Number(owned.cnt), catalog });
    return;
  }
  const candidateUrls = new Set<string>();
  const prevCard = db.prepare('SELECT image_url FROM catalog_cards WHERE id = ?').get(id) as
    | { image_url?: string }
    | undefined;
  collectCandidateImageUrl(candidateUrls, prevCard?.image_url);
  withTransaction(() => {
    db.prepare('DELETE FROM catalog_cards WHERE id = ?').run(id);
    const packRows = db.prepare('SELECT id, card_pool_json FROM catalog_packs').all() as Array<{
      id: string;
      card_pool_json: string;
    }>;
    for (const p of packRows) {
      const pool = safeJsonParseArray(p.card_pool_json);
      if (pool.includes(id)) {
        db.prepare('UPDATE catalog_packs SET card_pool_json = ? WHERE id = ?').run(
          JSON.stringify(pool.filter((cid) => cid !== id)),
          p.id,
        );
      }
    }
    pruneCatalogLayoutsByDeletedIds({ cards: [id] });
  });
  cleanupOrphanedPublicImages(candidateUrls);
  tryRecordAdminChange(beforeDeleteCardState, req, 'api/admin/cards:delete');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  res.json({ ok: true, action: 'deleted', ownerCount: 0, catalog });
});

app.post('/api/admin/packs', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const b = req.body || {};
  const id = typeof b.id === 'string' && b.id.trim() ? b.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) : makeId('pack');
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 64) : '';
  const description = typeof b.description === 'string' ? b.description.trim().slice(0, 240) : '';
  const tier = ['basic', 'rare', 'epic', 'legendary', 'custom'].includes(b.tier) ? b.tier : 'custom';
  const cardCount = Math.max(1, Math.min(10, Math.round(Number(b.cardCount) || 5)));
  const oc = Math.round(Number(b.oddsCommon) || 0);
  const or = Math.round(Number(b.oddsRare) || 0);
  const oe = Math.round(Number(b.oddsEpic) || 0);
  const ol = Math.round(Number(b.oddsLegendary) || 0);
  const existingRow = db
    .prepare('SELECT image_url, torn_image_url FROM catalog_packs WHERE id = ?')
    .get(id) as { image_url?: string; torn_image_url?: string } | undefined;
  const imageUrl =
    b.imageUrl === undefined
      ? String(existingRow?.image_url || '')
      : b.imageUrl === null || b.imageUrl === ''
        ? ''
        : validateSafeImageUrl(b.imageUrl);
  const tornImageUrl =
    b.tornImageUrl === undefined
      ? String(existingRow?.torn_image_url || '')
      : b.tornImageUrl === null || b.tornImageUrl === ''
        ? ''
        : validateSafeImageUrl(b.tornImageUrl);
  const cardPool = Array.isArray(b.cardPool)
    ? b.cardPool.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 200)
    : [];
  const isSpecialOffer = b.isSpecialOffer ? 1 : 0;
  const originalPrice =
    b.originalPrice !== undefined && b.originalPrice !== null && b.originalPrice !== ''
      ? Math.max(0, Math.min(1_000_000, Math.round(Number(b.originalPrice))))
      : null;
  const badgeText = typeof b.badgeText === 'string' ? b.badgeText.trim().slice(0, 32) : '';
  const active = b.active === undefined ? 1 : b.active ? 1 : 0;

  if (!name || !description || oc + or + oe + ol !== 100) {
    res.status(400).json({ error: 'יש למלא שם, תיאור ולוודא שסכום הסיכויים הוא 100%.' });
    return;
  }
  const beforePackState = captureAuthoritativeDbState();
  db.prepare(`
    INSERT INTO catalog_packs (
      id, name, description, tier, price, card_count, accent_color, odds_common, odds_rare, odds_epic, odds_legendary,
      image_url, torn_image_url, card_pool_json, is_special_offer, original_price, badge_text, active
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      tier = excluded.tier,
      price = excluded.price,
      card_count = excluded.card_count,
      accent_color = excluded.accent_color,
      odds_common = excluded.odds_common,
      odds_rare = excluded.odds_rare,
      odds_epic = excluded.odds_epic,
      odds_legendary = excluded.odds_legendary,
      image_url = excluded.image_url,
      torn_image_url = excluded.torn_image_url,
      card_pool_json = excluded.card_pool_json,
      is_special_offer = excluded.is_special_offer,
      original_price = excluded.original_price,
      badge_text = excluded.badge_text,
      active = excluded.active
  `).run(
    id,
    name,
    description,
    tier,
    Math.max(1, Math.min(1000000, Math.round(Number(b.price) || 100))),
    cardCount,
    typeof b.accentColor === 'string' ? b.accentColor.trim().slice(0, 24) : '#22D3EE',
    oc,
    or,
    oe,
    ol,
    imageUrl,
    tornImageUrl,
    JSON.stringify(cardPool),
    isSpecialOffer,
    originalPrice,
    badgeText,
    active,
  );
  tryRecordAdminChange(beforePackState, req, 'api/admin/packs');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  res.json({ catalog });
});

app.delete('/api/admin/packs/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const mode = req.query.mode === 'delete' ? 'delete' : 'archive';
  const beforeDeletePackState = captureAuthoritativeDbState();
  const candidateUrls = new Set<string>();
  if (mode === 'delete') {
    const prevPack = db.prepare('SELECT image_url, torn_image_url FROM catalog_packs WHERE id = ?').get(id) as
      | { image_url?: string; torn_image_url?: string }
      | undefined;
    collectCandidateImageUrl(candidateUrls, prevPack?.image_url);
    collectCandidateImageUrl(candidateUrls, prevPack?.torn_image_url);
    withTransaction(() => {
      db.prepare('DELETE FROM catalog_packs WHERE id = ?').run(id);
      if (SEED_PACK_ID_SET.has(id)) {
        db.prepare(
          'INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at) VALUES (?, ?, ?)',
        ).run('pack', id, Date.now());
      }
      pruneCatalogLayoutsByDeletedIds({ packs: [id] });
    });
    cleanupOrphanedPublicImages(candidateUrls);
  } else {
    db.prepare('UPDATE catalog_packs SET active = 0 WHERE id = ?').run(id);
  }
  tryRecordAdminChange(beforeDeletePackState, req, mode === 'delete' ? 'api/admin/packs:delete' : 'api/admin/packs:archive');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  res.json({ ok: true, action: mode === 'delete' ? 'deleted' : 'archived', catalog });
});

// ---------- ADMIN: CLOTHING TRANSFORMS (GLOBAL + MONSTER-SPECIFIC) ----------
app.put('/api/admin/clothing-transforms/:itemId', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const itemId = String(req.params.itemId || '').trim();
  const meta = COSMETIC_MAP.get(itemId);
  if (!isEditableClothingItem(meta)) {
    res.status(404).json({ error: 'פריט הלבוש לא נמצא או אינו ניתן לעריכה.' });
    return;
  }
  if (!req.body || typeof req.body !== 'object') {
    res.status(400).json({ error: 'נתוני מיקום לא תקינים.' });
    return;
  }
  const clean = sanitizeClothingTransform(meta, req.body as Record<string, unknown>);
  const beforeTransformState = captureAuthoritativeDbState();
  const now = Date.now();
  db.prepare(`
    INSERT INTO clothing_transforms (
      item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(item_id) DO UPDATE SET
      offset_x = excluded.offset_x,
      offset_y = excluded.offset_y,
      width = excluded.width,
      height = excluded.height,
      scale = excluded.scale,
      rotation = excluded.rotation,
      layer = excluded.layer,
      display_order = excluded.display_order,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `).run(
    clean.itemId,
    clean.offsetX,
    clean.offsetY,
    clean.width,
    clean.height,
    clean.scale,
    clean.rotation,
    clean.layer,
    clean.order,
    req.user!.uid,
    now,
  );

  tryRecordAdminChange(beforeTransformState, req, 'api/admin/clothing-transforms');
  const saved: ClothingTransform = { ...clean, updatedAt: now };
  multiplayerHub.broadcastAll('clothing:transform_updated', { transform: saved });
  res.json({ transform: saved });
});

app.delete('/api/admin/clothing-transforms/:itemId', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const itemId = String(req.params.itemId || '').trim();
  const meta = COSMETIC_MAP.get(itemId);
  if (!isEditableClothingItem(meta)) {
    res.status(404).json({ error: 'פריט הלבוש לא נמצא או אינו ניתן לעריכה.' });
    return;
  }
  const beforeResetTransformState = captureAuthoritativeDbState();
  db.prepare('DELETE FROM clothing_transforms WHERE item_id = ?').run(itemId);
  tryRecordAdminChange(beforeResetTransformState, req, 'api/admin/clothing-transforms:reset');
  multiplayerHub.broadcastAll('clothing:transform_reset', { itemId });
  res.json({ ok: true, itemId });
});

app.put(
  '/api/admin/clothing-transforms/:itemId/monsters/:speciesId',
  requireAuth,
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const itemId = String(req.params.itemId || '').trim();
    const speciesId = String(req.params.speciesId || '').trim();
    const meta = COSMETIC_MAP.get(itemId);
    if (!isEditableClothingItem(meta)) {
      res.status(404).json({ error: 'פריט הלבוש לא נמצא או אינו ניתן לעריכה.' });
      return;
    }
    if (!isValidSpeciesId(speciesId)) {
      res.status(404).json({ error: 'המפלצת שנבחרה לא נמצאה.' });
      return;
    }
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'נתוני מיקום לא תקינים.' });
      return;
    }
    const clean = sanitizeClothingTransform(meta, req.body as Record<string, unknown>);
    const beforeMonsterTransformState = captureAuthoritativeDbState();
    const now = Date.now();
    db.prepare(`
      INSERT INTO clothing_monster_transforms (
        item_id, species_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(item_id, species_id) DO UPDATE SET
        offset_x = excluded.offset_x,
        offset_y = excluded.offset_y,
        width = excluded.width,
        height = excluded.height,
        scale = excluded.scale,
        rotation = excluded.rotation,
        layer = excluded.layer,
        display_order = excluded.display_order,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `).run(
      clean.itemId,
      speciesId,
      clean.offsetX,
      clean.offsetY,
      clean.width,
      clean.height,
      clean.scale,
      clean.rotation,
      clean.layer,
      clean.order,
      req.user!.uid,
      now,
    );

    tryRecordAdminChange(beforeMonsterTransformState, req, 'api/admin/clothing-monster-transforms');
    const saved: ClothingTransform = { ...clean, speciesId, updatedAt: now };
    multiplayerHub.broadcastAll('clothing:monster_transform_updated', { transform: saved });
    res.json({ transform: saved });
  },
);

app.delete(
  '/api/admin/clothing-transforms/:itemId/monsters/:speciesId',
  requireAuth,
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const itemId = String(req.params.itemId || '').trim();
    const speciesId = String(req.params.speciesId || '').trim();
    if (!isValidSpeciesId(speciesId)) {
      res.status(404).json({ error: 'המפלצת שנבחרה לא נמצאה.' });
      return;
    }
    const beforeResetMonsterState = captureAuthoritativeDbState();
    db.prepare('DELETE FROM clothing_monster_transforms WHERE item_id = ? AND species_id = ?').run(
      itemId,
      speciesId,
    );
    tryRecordAdminChange(beforeResetMonsterState, req, 'api/admin/clothing-monster-transforms:reset');
    multiplayerHub.broadcastAll('clothing:monster_transform_reset', { itemId, speciesId });
    res.json({ ok: true, itemId, speciesId });
  },
);

app.put(
  '/api/admin/clothing-permissions/:itemId',
  requireAuth,
  requireAdmin,
  (req: AuthedRequest, res: Response) => {
    const itemId = String(req.params.itemId || '').trim();
    const meta = COSMETIC_MAP.get(itemId);
    if (!isEditableClothingItem(meta)) {
      res.status(404).json({ error: 'פריט הלבוש לא נמצא או אינו ניתן לעריכה.' });
      return;
    }
    const allowPersonalEdit = Boolean(req.body?.allowPersonalEdit);
    const beforePermState = captureAuthoritativeDbState();
    const now = Date.now();
    db.prepare(`
      INSERT INTO clothing_edit_permissions (item_id, allow_personal_edit, updated_by, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(item_id) DO UPDATE SET
        allow_personal_edit = excluded.allow_personal_edit,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `).run(itemId, allowPersonalEdit ? 1 : 0, req.user!.uid, now);
    tryRecordAdminChange(beforePermState, req, 'api/admin/clothing-permissions');
    multiplayerHub.broadcastAll('clothing:permission_updated', { itemId, allowPersonalEdit });
    res.json({ ok: true, itemId, allowPersonalEdit });
  },
);

// ---------- VIRTUAL WORLD: AVATAR, COSMETICS, HOMES, ISLAND & DIRECT MESSAGES ----------
function userOwnsCosmeticOrDecor(userId: string, itemId: string): boolean {
  const cos = COSMETIC_MAP.get(itemId);
  if (cos?.freeStarter) return true;
  const decor = HOME_DECOR_MAP.get(itemId);
  if (decor?.freeStarter) return true;
  const theme = HOME_THEME_MAP.get(itemId);
  if (theme?.freeStarter) return true;
  return getOwnedItemQuantity(userId, itemId) > 0;
}

const MAX_FURNITURE_QUANTITY = 999;

app.post('/api/cosmetics/buy', requireAuth, (req: AuthedRequest, res: Response) => {
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  const cos = COSMETIC_MAP.get(itemId);
  const decor = HOME_DECOR_MAP.get(itemId);
  const theme = HOME_THEME_MAP.get(itemId);
  const item = cos || decor || theme;
  if (!item) {
    res.status(404).json({ error: 'הפריט לא נמצא בחנות.' });
    return;
  }
  const uid = req.user!.uid;
  const isFurniture = Boolean(decor && !decor.legacy);
  // Clothing and room themes remain one-time purchases; furniture supports multiple owned copies
  if (!isFurniture && userOwnsCosmeticOrDecor(uid, itemId)) {
    res.json({ state: getFullUserState(uid) });
    return;
  }
  if (decor?.legacy) {
    res.status(403).json({ error: 'רהיט זה אינו זמין לרכישה נוספת.' });
    return;
  }
  if (cos) {
    if (cos.archived) {
      res.status(403).json({ error: 'הפריט הושבת ואינו זמין לרכישה כרגע.' });
      return;
    }
    const eligibility = canPurchaseCosmeticNow(cos);
    if (!eligibility.ok) {
      res.status(403).json({ error: eligibility.reason || 'הפריט אינו זמין לרכישה כרגע.' });
      return;
    }
  }
  const price = Number(item.priceCoins || 0);
  try {
    let newQuantity = 1;
    withTransaction(() => {
      const u = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number };
      if (u.coins < price) {
        throw new Error('אין לך מספיק מטבעות לרכישת פריט זה.');
      }
      if (isFurniture) {
        const currentQty = getOwnedItemQuantity(uid, itemId);
        if (currentQty >= MAX_FURNITURE_QUANTITY) {
          throw new Error(`הגעת למספר המרבי של עותקים לרהיט זה (${MAX_FURNITURE_QUANTITY}).`);
        }
        newQuantity = currentQty + 1;
      }
      const now = Date.now();
      const newCoins = u.coins - price;
      db.prepare('UPDATE users SET coins = ?, total_spent = total_spent + ?, updated_at = ? WHERE uid = ?').run(
        newCoins,
        price,
        now,
        uid,
      );
      if (isFurniture) {
        db.prepare(`
          INSERT INTO owned_cosmetics (user_id, item_id, quantity, acquired_at)
          VALUES (?, ?, 1, ?)
          ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1
        `).run(uid, itemId, now);
      } else {
        db.prepare('INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, quantity, acquired_at) VALUES (?, ?, 1, ?)').run(
          uid,
          itemId,
          now,
        );
      }
      const txDesc = isFurniture ? `רכישת רהיט: ${item.name} (כמות במלאי: ${newQuantity})` : `רכישה: ${item.name}`;
      db.prepare(
        'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(makeId('tx'), uid, 'product', -price, newCoins, txDesc, itemId, now);
    });
    res.json({ state: getFullUserState(uid), quantity: newQuantity });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'שגיאה ברכישת הפריט.' });
  }
});

app.post('/api/furniture/gift', requireAuth, (req: AuthedRequest, res: Response) => {
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim() : '';
  const item = HOME_DECOR_MAP.get(itemId);
  if (!item || item.legacy) {
    res.status(404).json({ error: 'הרהיט המבוקש לא נמצא בקטלוג.' });
    return;
  }
  const senderUid = req.user!.uid;
  if (!recipientUid || recipientUid === senderUid) {
    res.status(400).json({ error: 'בחר חבר תקין לשליחת המתנה.' });
    return;
  }
  const recip = db.prepare('SELECT uid, username FROM users WHERE uid = ?').get(recipientUid) as
    | { uid: string; username: string }
    | undefined;
  if (!recip) {
    res.status(404).json({ error: 'החבר שנבחר לא נמצא.' });
    return;
  }
  const friendship = db
    .prepare(
      `SELECT id FROM friendships
       WHERE status = 'accepted'
         AND ((user_a = ? AND user_b = ?) OR (user_a = ? AND user_b = ?))`,
    )
    .get(senderUid, recip.uid, recip.uid, senderUid);
  if (!friendship) {
    res.status(403).json({ error: 'ניתן לשלוח מתנות רהיטים רק לחברים מאושרים.' });
    return;
  }
  const price = Number(item.priceCoins || 0);
  try {
    withTransaction(() => {
      const sender = db.prepare('SELECT uid, username, coins FROM users WHERE uid = ?').get(senderUid) as {
        uid: string;
        username: string;
        coins: number;
      };
      if (sender.coins < price) {
        throw new Error('אין לך מספיק מטבעות כדי לשלוח את הרהיט הזה במתנה.');
      }
      const now = Date.now();
      const newCoins = sender.coins - price;
      db.prepare('UPDATE users SET coins = ?, total_spent = total_spent + ?, updated_at = ? WHERE uid = ?').run(
        newCoins,
        price,
        now,
        senderUid,
      );
      db.prepare(`
        INSERT INTO owned_cosmetics (user_id, item_id, quantity, acquired_at)
        VALUES (?, ?, 1, ?)
        ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1
      `).run(
        recip.uid,
        itemId,
        now,
      );
      db.prepare(
        'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(makeId('tx'), senderUid, 'gift_sent', -price, newCoins, `מתנת רהיט ל-${recip.username}: ${item.name}`, itemId, now);
      db.prepare(
        `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
         VALUES (?, ?, ?, 'gift', 'קיבלת מתנת רהיט!', ?, 0, ?, ?)`,
      ).run(makeId('ntf'), recip.uid, senderUid, `${sender.username} שלח לך את "${item.name}" במתנה למערה!`, itemId, now);
    });
    const senderRow = db.prepare('SELECT username FROM users WHERE uid = ?').get(senderUid) as { username: string };
    multiplayerHub.sendToUser(recip.uid, 'furniture:gift', {
      itemId,
      itemName: item.name,
      senderUid,
      senderUsername: senderRow.username,
    });
    res.json({ ok: true, state: getFullUserState(senderUid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'שגיאה בשליחת המתנה.' });
  }
});

const LEGACY_REMOVED_AVATAR_DEFAULTS: Record<string, string | null> = {
  eyecolor_ink: null,
  hat_beanie: 'hat_none',
  outfit_scarf: 'outfit_none',
};

function validateAvatarUpdatesFromBody(uid: string, body: Record<string, unknown>) {
  const updates: Array<[string, string]> = [];
  const equippedIds: string[] = [];
  const currentCols = AVATAR_SLOT_CONFIG.map((cfg) => cfg.col).join(', ');
  const currentRow = db
    .prepare(`SELECT ${currentCols} FROM users WHERE uid = ?`)
    .get(uid) as Record<string, unknown> | undefined;

  for (const cfg of AVATAR_SLOT_CONFIG) {
    const val = body[cfg.bodyKey] ?? body[cfg.outfitKey];
    if (typeof val !== 'string' || !val) continue;
    const item = COSMETIC_MAP.get(val);
    if (!item || item.slot !== cfg.slot) {
      // If a catalog item was deleted by an admin (such as removed eye colors or hat_beanie),
      // never block the player from selecting/updating their character.
      const isExistingUserVal = currentRow && String(currentRow[cfg.col] || '') === val;
      const legacyFallback = LEGACY_REMOVED_AVATAR_DEFAULTS[val];
      if (!item && (isExistingUserVal || val in LEGACY_REMOVED_AVATAR_DEFAULTS)) {
        if (legacyFallback && COSMETIC_MAP.get(legacyFallback)?.slot === cfg.slot) {
          updates.push([cfg.col, legacyFallback]);
        }
        continue;
      }
      return { error: 'פריט לא תקין.', updates: [], equippedIds: [] };
    }
    if (!userOwnsCosmeticOrDecor(uid, val)) {
      return { error: 'אינך מחזיק בפריט זה עדיין.', updates: [], equippedIds: [] };
    }
    updates.push([cfg.col, val]);
    equippedIds.push(val);
  }
  return { error: null, updates, equippedIds };
}

app.post('/api/avatar/equip', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  if (isProtectedSystemUser(req.user)) {
    res.status(403).json({ error: 'לא ניתן לשנות דמות מערכת.' });
    return;
  }
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const { error, updates, equippedIds } = validateAvatarUpdatesFromBody(uid, b);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  if (updates.length > 0) {
    const setSql = updates.map(([col]) => `${col} = ?`).join(', ');
    db.prepare(`UPDATE users SET ${setSql}, updated_at = ? WHERE uid = ?`).run(
      ...updates.map(([, val]) => val),
      Date.now(),
      uid,
    );
    markCosmeticsSeenInDb(uid, equippedIds);
    worldEngine.refreshPlayerAvatar(uid);
  }
  res.json({ state: getFullUserState(uid) });
});

app.post('/api/avatar/select', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  if (isProtectedSystemUser(req.user)) {
    res.status(403).json({ error: 'לא ניתן לשנות דמות מערכת.' });
    return;
  }
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const { error, updates, equippedIds } = validateAvatarUpdatesFromBody(uid, b);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  const setParts = [...updates.map(([col]) => `${col} = ?`), 'has_selected_character = 1', 'updated_at = ?'];
  db.prepare(`UPDATE users SET ${setParts.join(', ')} WHERE uid = ?`).run(
    ...updates.map(([, val]) => val),
    Date.now(),
    uid,
  );
  markCosmeticsSeenInDb(uid, equippedIds);
  worldEngine.refreshPlayerAvatar(uid);
  res.json({ state: getFullUserState(uid) });
});

app.post('/api/avatar/seen', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const ids = Array.isArray(req.body?.itemIds) ? req.body.itemIds.slice(0, 80) : [];
  markCosmeticsSeenInDb(uid, ids);
  res.json({ state: getFullUserState(uid) });
});

// ---------- FASHION ROTATION, EVENTS, SAVED OUTFITS & SECRETS ----------
app.get('/api/fashion/catalog', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const ownedSet = getOwnedCosmeticsSet(uid);
  const rotation = getActiveFashionRotation(Date.now());
  const secrets = getSecretFashionStatuses(uid);
  // Public riddles NEVER expose acceptedAnswers
  const riddles = SECRET_RIDDLES.map((r) => ({
    itemId: r.itemId,
    title: r.title,
    clues: r.clues,
    solved: ownedSet.has(r.itemId),
    rewardXp: r.rewardXp,
  }));
  res.json({
    rotation,
    events: FASHION_EVENTS,
    secrets,
    riddles,
  });
});

app.get('/api/outfits', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ outfits: getSavedOutfitsForUser(req.user!.uid) });
});

function sanitizeOutfitData(uid: string, raw: unknown): { ok: true; data: Record<string, string> } | { ok: false; error: string } {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const data: Record<string, string> = {};
  for (const cfg of AVATAR_SLOT_CONFIG) {
    const val = input[cfg.outfitKey] ?? input[cfg.bodyKey];
    if (typeof val !== 'string' || !val) continue;
    const item = COSMETIC_MAP.get(val);
    if (!item || item.slot !== cfg.slot) {
      if (!item && val in LEGACY_REMOVED_AVATAR_DEFAULTS) {
        continue;
      }
      return { ok: false, error: 'התלבושת מכילה פריט לא תקין.' };
    }
    if (!userOwnsCosmeticOrDecor(uid, val)) {
      return { ok: false, error: `אינך מחזיק בפריט "${item.name}" כדי לשמור אותו בתלבושת.` };
    }
    data[cfg.outfitKey] = val;
  }
  if (Object.keys(data).length === 0) {
    return { ok: false, error: 'אין פריטים תקינים לשמירה בתלבושת.' };
  }
  return { ok: true, data };
}

app.post('/api/outfits', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const name = rawName.replace(/[<>]/g, '').slice(0, 32);
  if (!name) {
    res.status(400).json({ error: 'יש להזין שם לתלבושת (עד 32 תווים).' });
    return;
  }
  const existingCnt = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM saved_outfits WHERE user_id = ?').get(uid) as { cnt: number }).cnt,
  );
  if (existingCnt >= 12) {
    res.status(400).json({ error: 'ניתן לשמור עד 12 תלבושות בחשבון. מחק תלבושת ישנה כדי לשמור חדשה.' });
    return;
  }
  const validated = sanitizeOutfitData(uid, req.body?.data);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const now = Date.now();
  const id = makeId('otf');
  db.prepare(
    'INSERT INTO saved_outfits (id, user_id, name, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, uid, name, JSON.stringify(validated.data), now, now);
  res.json({ id, state: getFullUserState(uid) });
});

app.put('/api/outfits/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const id = String(req.params.id || '').trim();
  const existing = db
    .prepare('SELECT id, name, data_json FROM saved_outfits WHERE id = ? AND user_id = ?')
    .get(id, uid) as { id: string; name: string; data_json: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'התלבושת לא נמצאה.' });
    return;
  }
  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
  const name = rawName.replace(/[<>]/g, '').slice(0, 32) || existing.name;
  let dataJson = existing.data_json;
  if (req.body?.data !== undefined) {
    const validated = sanitizeOutfitData(uid, req.body.data);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    dataJson = JSON.stringify(validated.data);
  }
  db.prepare('UPDATE saved_outfits SET name = ?, data_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    name,
    dataJson,
    Date.now(),
    id,
    uid,
  );
  res.json({ state: getFullUserState(uid) });
});

app.delete('/api/outfits/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const id = String(req.params.id || '').trim();
  db.prepare('DELETE FROM saved_outfits WHERE id = ? AND user_id = ?').run(id, uid);
  res.json({ state: getFullUserState(uid) });
});

app.post('/api/outfits/:id/equip', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const id = String(req.params.id || '').trim();
  const row = db
    .prepare('SELECT data_json FROM saved_outfits WHERE id = ? AND user_id = ?')
    .get(id, uid) as { data_json: string } | undefined;
  if (!row) {
    res.status(404).json({ error: 'התלבושת לא נמצאה.' });
    return;
  }
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(row.data_json) as Record<string, unknown>;
  } catch {
    res.status(400).json({ error: 'נתוני התלבושת פגומים.' });
    return;
  }
  const { error, updates, equippedIds } = validateAvatarUpdatesFromBody(uid, parsed);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  if (updates.length > 0) {
    const setSql = updates.map(([col]) => `${col} = ?`).join(', ');
    db.prepare(`UPDATE users SET ${setSql}, updated_at = ? WHERE uid = ?`).run(
      ...updates.map(([, val]) => val),
      Date.now(),
      uid,
    );
    markCosmeticsSeenInDb(uid, equippedIds);
    worldEngine.refreshPlayerAvatar(uid);
  }
  res.json({ state: getFullUserState(uid) });
});

app.post('/api/fashion/secrets/solve-riddle', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  if (!checkRateLimit(`riddle:${uid}`, 15, 60_000)) {
    res.status(429).json({ error: 'יותר מדי ניסיונות. המתן רגע ונסה שוב.' });
    return;
  }
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  const rawAnswer = typeof req.body?.answer === 'string' ? req.body.answer.trim().toLowerCase() : '';
  const riddle = SECRET_RIDDLES.find((r) => r.itemId === itemId);
  if (!riddle) {
    res.status(404).json({ error: 'החידה לא נמצאה.' });
    return;
  }
  const item = COSMETIC_MAP.get(riddle.itemId);
  if (!item) {
    res.status(404).json({ error: 'הפריט הסודי לא נמצא.' });
    return;
  }
  if (userOwnsCosmeticOrDecor(uid, riddle.itemId)) {
    res.json({ alreadyUnlocked: true, itemName: item.name, state: getFullUserState(uid) });
    return;
  }
  const normalized = rawAnswer.replace(/[^\p{L}\p{N}]/gu, '');
  const matched = riddle.acceptedAnswers.some(
    (ans) => ans.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === normalized,
  );
  if (!matched) {
    res.status(400).json({ error: 'זו לא התשובה הנכונה... קרא שוב את הרמזים ונסה שוב!' });
    return;
  }
  const now = Date.now();
  withTransaction(() => {
    db.prepare('INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)').run(
      uid,
      riddle.itemId,
      now,
    );
    db.prepare('INSERT OR IGNORE INTO user_special_claims (user_id, claim_id, claimed_at) VALUES (?, ?, ?)').run(
      uid,
      `secret_item_${riddle.itemId}`,
      now,
    );
    awardCoinsAndXp(uid, 0, riddle.rewardXp, 'mission', `פריט סודי: ${item.name}`, riddle.itemId, now);
    db.prepare(
      `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
       VALUES (?, ?, 'system', 'system', 'מצאת פריט סודי!', ?, 0, ?, ?)`,
    ).run(makeId('ntf'), uid, `פתרת את ${riddle.title} וקיבלת את "${item.name}" לארון הבגדים!`, riddle.itemId, now);
  });
  res.json({ unlocked: true, itemId: item.id, itemName: item.name, xpEarned: riddle.rewardXp, state: getFullUserState(uid) });
});

app.post('/api/fashion/secrets/discover-object', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const objectId = typeof req.body?.objectId === 'string' ? req.body.objectId.trim() : '';
  const def = SECRET_WORLD_OBJECTS.find((o) => o.objectId === objectId);
  if (!def) {
    res.status(404).json({ error: 'האובייקט הסודי לא נמצא.' });
    return;
  }
  const item = COSMETIC_MAP.get(def.itemId);
  if (!item) {
    res.status(404).json({ error: 'הפריט הסודי לא נמצא.' });
    return;
  }
  if (userOwnsCosmeticOrDecor(uid, def.itemId)) {
    res.json({ alreadyUnlocked: true, itemId: item.id, itemName: item.name, state: getFullUserState(uid) });
    return;
  }
  const now = Date.now();
  withTransaction(() => {
    db.prepare('INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)').run(
      uid,
      def.itemId,
      now,
    );
    db.prepare('INSERT OR IGNORE INTO user_special_claims (user_id, claim_id, claimed_at) VALUES (?, ?, ?)').run(
      uid,
      `secret_item_${def.itemId}`,
      now,
    );
    awardCoinsAndXp(uid, 0, def.rewardXp, 'mission', `גילוי סוד: ${item.name}`, def.itemId, now);
    db.prepare(
      `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
       VALUES (?, ?, 'system', 'system', 'גילית פריט סודי בעולם!', ?, 0, ?, ?)`,
    ).run(makeId('ntf'), uid, `מצאת את "${def.name}" וקיבלת את "${item.name}" לצמיתות!`, def.itemId, now);
  });
  res.json({ unlocked: true, itemId: item.id, itemName: item.name, xpEarned: def.rewardXp, state: getFullUserState(uid) });
});

app.post('/api/fashion/secrets/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
  const statuses = getSecretFashionStatuses(uid);
  const st = statuses.find((s) => s.itemId === itemId);
  const item = COSMETIC_MAP.get(itemId);
  if (!st || !item) {
    res.status(404).json({ error: 'הפריט הסודי לא נמצא.' });
    return;
  }
  if (st.unlocked) {
    res.json({ alreadyUnlocked: true, itemId: item.id, itemName: item.name, state: getFullUserState(uid) });
    return;
  }
  if (!st.canClaim) {
    res.status(400).json({ error: `עדיין לא השלמת את הדרישה: ${st.progressLabel}` });
    return;
  }
  const now = Date.now();
  const xpReward = item.rarity === 'special' ? 200 : 140;
  withTransaction(() => {
    db.prepare('INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)').run(
      uid,
      item.id,
      now,
    );
    db.prepare('INSERT OR IGNORE INTO user_special_claims (user_id, claim_id, claimed_at) VALUES (?, ?, ?)').run(
      uid,
      `secret_item_${item.id}`,
      now,
    );
    awardCoinsAndXp(uid, 0, xpReward, 'mission', `השגת פריט סודי: ${item.name}`, item.id, now);
    db.prepare(
      `INSERT INTO notifications (id, recipient_uid, sender_uid, type, title, body, read, ref_id, created_at)
       VALUES (?, ?, 'system', 'system', 'נפתח פריט סודי חדש!', ?, 0, ?, ?)`,
    ).run(makeId('ntf'), uid, `כל הכבוד! "${item.name}" נוסף לארון הבגדים שלך לצמיתות!`, item.id, now);
  });
  res.json({ unlocked: true, itemId: item.id, itemName: item.name, xpEarned: xpReward, state: getFullUserState(uid) });
});

// ---------- CATCH THE WAVES (תופסי הגלים) MINIGAME ----------
const SURF_BOARD_IDS = new Set([
  'classic_teal',
  'sunset_coral',
  'gold_lightning',
  'crystal_prism',
  'aurora_legend',
]);

interface SurfProgressRow {
  user_id: string;
  best_score_practice: number;
  best_score_normal: number;
  best_score_advanced: number;
  total_runs: number;
  total_tricks: number;
  max_combo: number;
  skill_xp: number;
  unlocked_boards_json: string;
  selected_board: string;
  updated_at: number;
}

function formatSurfProgress(row?: SurfProgressRow) {
  let unlocked: string[] = ['classic_teal'];
  if (row?.unlocked_boards_json) {
    try {
      const parsed = JSON.parse(row.unlocked_boards_json);
      if (Array.isArray(parsed)) {
        unlocked = Array.from(
          new Set(['classic_teal', ...parsed.filter((id) => typeof id === 'string' && SURF_BOARD_IDS.has(id))]),
        );
      }
    } catch {
      unlocked = ['classic_teal'];
    }
  }
  const skillXp = row?.skill_xp ?? 0;
  const skillLevel = Math.max(1, Math.floor(Math.sqrt(skillXp / 180)) + 1);
  const selectedBoard =
    row?.selected_board && unlocked.includes(row.selected_board) ? row.selected_board : 'classic_teal';
  return {
    bestScorePractice: row?.best_score_practice ?? 0,
    bestScoreNormal: row?.best_score_normal ?? 0,
    bestScoreAdvanced: row?.best_score_advanced ?? 0,
    totalRuns: row?.total_runs ?? 0,
    totalTricks: row?.total_tricks ?? 0,
    maxCombo: row?.max_combo ?? 0,
    skillXp,
    skillLevel,
    unlockedBoards: unlocked,
    selectedBoard,
  };
}

function getSurfLeaderboard() {
  const rows = db
    .prepare(
      `SELECT sp.user_id, u.username,
              MAX(sp.best_score_normal, sp.best_score_advanced) AS best_score,
              sp.selected_board, sp.skill_xp
       FROM surf_progress sp
       INNER JOIN users u ON u.uid = sp.user_id
       WHERE MAX(sp.best_score_normal, sp.best_score_advanced) > 0
       ORDER BY best_score DESC
       LIMIT 10`,
    )
    .all() as Array<{
    user_id: string;
    username: string;
    best_score: number;
    selected_board: string;
    skill_xp: number;
  }>;
  return rows.map((r) => ({
    uid: r.user_id,
    username: r.username,
    bestScore: r.best_score || 0,
    selectedBoard: SURF_BOARD_IDS.has(r.selected_board) ? r.selected_board : 'classic_teal',
    skillLevel: Math.max(1, Math.floor(Math.sqrt((r.skill_xp || 0) / 180)) + 1),
  }));
}

app.get('/api/minigames/surf/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const row = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as SurfProgressRow | undefined;
  res.json({
    progress: formatSurfProgress(row),
    leaderboard: getSurfLeaderboard(),
  });
});

app.post('/api/minigames/surf/board', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const boardId = typeof req.body?.boardId === 'string' ? req.body.boardId.trim() : '';
  if (!SURF_BOARD_IDS.has(boardId)) {
    res.status(400).json({ error: 'גלשן לא מוכר.' });
    return;
  }
  const now = Date.now();
  const row = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as SurfProgressRow | undefined;
  const current = formatSurfProgress(row);
  if (!current.unlockedBoards.includes(boardId)) {
    res.status(403).json({ error: 'עדיין לא פתחת את הגלשן הזה.' });
    return;
  }
  db.prepare(
    `INSERT INTO surf_progress (user_id, unlocked_boards_json, selected_board, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET selected_board = excluded.selected_board, updated_at = excluded.updated_at`,
  ).run(uid, JSON.stringify(current.unlockedBoards), boardId, now);
  const updated = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as SurfProgressRow | undefined;
  res.json({ progress: formatSurfProgress(updated) });
});

app.post('/api/minigames/surf/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawMode = typeof req.body?.mode === 'string' ? req.body.mode : 'normal';
  const mode: 'practice' | 'normal' | 'advanced' =
    rawMode === 'practice' || rawMode === 'advanced' ? rawMode : 'normal';
  const requestedBoard = typeof req.body?.boardId === 'string' ? req.body.boardId.trim() : 'classic_teal';

  const row = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as SurfProgressRow | undefined;
  const progress = formatSurfProgress(row);
  const boardId =
    SURF_BOARD_IDS.has(requestedBoard) && progress.unlockedBoards.includes(requestedBoard)
      ? requestedBoard
      : 'classic_teal';

  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');

  // Prune stale unfinished sessions older than 24h for this player
  db.prepare(
    "DELETE FROM surf_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO surf_sessions (session_id, user_id, mode, board_id, started_at, status)
     VALUES (?, ?, ?, ?, ?, 'active')`,
  ).run(sessionId, uid, mode, boardId, now);

  res.json({ sessionId, mode, boardId, startedAt: now });
});

app.post('/api/minigames/surf/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה סשן גלישה לא תקין.' });
    return;
  }

  const rawScore = Number(req.body?.score);
  const rawTricks = Number(req.body?.tricksLanded);
  const rawCombo = Number(req.body?.maxCombo);
  const rawElapsed = Number(req.body?.elapsedSec);
  const rawStars = Number(req.body?.starsCollected);

  if (!Number.isFinite(rawScore) || rawScore < 0 || !Number.isFinite(rawElapsed) || rawElapsed < 1) {
    res.status(400).json({ error: 'נתוני הגלישה אינם תקינים.' });
    return;
  }

  const now = Date.now();

  const outcome = withTransaction(() => {
    const sessionRow = db
      .prepare(
        'SELECT session_id, user_id, mode, board_id, started_at, status, awarded_score, awarded_coins FROM surf_sessions WHERE session_id = ? AND user_id = ?',
      )
      .get(sessionId, uid) as
      | {
          session_id: string;
          user_id: string;
          mode: string;
          board_id: string;
          started_at: number;
          status: string;
          awarded_score: number;
          awarded_coins: number;
        }
      | undefined;

    if (!sessionRow) {
      return { notFound: true as const };
    }

    const existing = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as
      | SurfProgressRow
      | undefined;

    // Idempotent duplicate-claim protection: never credit coins or XP twice for the same run
    if (sessionRow.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        newlyUnlockedBoards: [] as string[],
        progress: formatSurfProgress(existing),
      };
    }

    const mode: 'practice' | 'normal' | 'advanced' =
      sessionRow.mode === 'practice' || sessionRow.mode === 'advanced' ? sessionRow.mode : 'normal';

    // Validate elapsed duration against real server wall-clock time (+5s jitter allowance)
    const serverElapsedSec = Math.max(1, Math.floor((now - Number(sessionRow.started_at)) / 1000));
    const elapsedSec = Math.min(600, Math.max(1, Math.min(Math.round(rawElapsed), serverElapsedSec + 5)));

    // Validate score ceiling on server (never trust client-submitted coin amounts)
    const maxPossibleScore = Math.max(600, elapsedSec * 450);
    const score = Math.min(maxPossibleScore, Math.max(0, Math.round(rawScore)));
    const tricksLanded = Math.min(300, Math.max(0, Math.round(Number.isFinite(rawTricks) ? rawTricks : 0)));
    const maxCombo = Math.min(60, Math.max(0, Math.round(Number.isFinite(rawCombo) ? rawCombo : 0)));
    const starsCollected = Math.min(200, Math.max(0, Math.round(Number.isFinite(rawStars) ? rawStars : 0)));

    // Exact 1 surfing point = 1 GAMEZONE coin
    const coinsAwarded = score;
    const modeXpMult = mode === 'practice' ? 0.5 : mode === 'advanced' ? 1.4 : 1.0;
    const xpAwarded = Math.min(
      240,
      Math.max(score > 0 ? 10 : 0, Math.round((score / 55 + tricksLanded * 4 + starsCollected * 1.5) * modeXpMult)),
    );

    // Atomically lock session row FIRST so concurrent duplicate requests cannot double-award
    const lockRes = db
      .prepare(
        `UPDATE surf_sessions
         SET status = 'completed', completed_at = ?, awarded_score = ?, awarded_coins = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, score, coinsAwarded, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        newlyUnlockedBoards: [] as string[],
        progress: formatSurfProgress(existing),
      };
    }

    const prev = formatSurfProgress(existing);
    const nextPractice = mode === 'practice' ? Math.max(prev.bestScorePractice, score) : prev.bestScorePractice;
    const nextNormal = mode === 'normal' ? Math.max(prev.bestScoreNormal, score) : prev.bestScoreNormal;
    const nextAdvanced = mode === 'advanced' ? Math.max(prev.bestScoreAdvanced, score) : prev.bestScoreAdvanced;
    const isNewBest =
      mode === 'practice'
        ? score > prev.bestScorePractice
        : mode === 'normal'
          ? score > prev.bestScoreNormal
          : score > prev.bestScoreAdvanced;

    const totalRuns = prev.totalRuns + 1;
    const totalTricks = prev.totalTricks + tricksLanded;
    const nextMaxCombo = Math.max(prev.maxCombo, maxCombo);
    const nextSkillXp = prev.skillXp + xpAwarded;
    const highestBest = Math.max(nextPractice, nextNormal, nextAdvanced);
    const highestChallengeBest = Math.max(nextNormal, nextAdvanced);

    const unlockedSet = new Set(prev.unlockedBoards);
    const newlyUnlockedBoards: string[] = [];
    const tryUnlock = (boardId: string, cond: boolean) => {
      if (cond && !unlockedSet.has(boardId)) {
        unlockedSet.add(boardId);
        newlyUnlockedBoards.push(boardId);
      }
    };

    tryUnlock('sunset_coral', highestBest >= 800 || totalRuns >= 3);
    tryUnlock('gold_lightning', highestBest >= 2200 || nextMaxCombo >= 4);
    tryUnlock('crystal_prism', highestBest >= 4000 || totalTricks >= 25);
    tryUnlock('aurora_legend', highestChallengeBest >= 6500);

    const unlockedList = Array.from(unlockedSet);
    const selectedBoard = unlockedSet.has(prev.selectedBoard) ? prev.selectedBoard : 'classic_teal';

    db.prepare(
      `INSERT INTO surf_progress (
         user_id, best_score_practice, best_score_normal, best_score_advanced,
         total_runs, total_tricks, max_combo, skill_xp, unlocked_boards_json, selected_board, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         best_score_practice = excluded.best_score_practice,
         best_score_normal = excluded.best_score_normal,
         best_score_advanced = excluded.best_score_advanced,
         total_runs = excluded.total_runs,
         total_tricks = excluded.total_tricks,
         max_combo = excluded.max_combo,
         skill_xp = excluded.skill_xp,
         unlocked_boards_json = excluded.unlocked_boards_json,
         selected_board = excluded.selected_board,
         updated_at = excluded.updated_at`,
    ).run(
      uid,
      nextPractice,
      nextNormal,
      nextAdvanced,
      totalRuns,
      totalTricks,
      nextMaxCombo,
      nextSkillXp,
      JSON.stringify(unlockedList),
      selectedBoard,
      now,
    );

    let levelUpBonus = 0;
    if (coinsAwarded > 0 || xpAwarded > 0) {
      const reward = awardCoinsAndXp(
        uid,
        coinsAwarded,
        xpAwarded,
        'mission',
        `תופסי הגלים (${mode === 'practice' ? 'אימון' : mode === 'advanced' ? 'מתקדם' : 'רגיל'}) · ${score.toLocaleString('he-IL')} נק׳ = ${coinsAwarded.toLocaleString('he-IL')} מטבעות`,
        `surf_session_${sessionId}`,
        now,
      );
      levelUpBonus = reward.levelUpBonus;
    }

    const updatedRow = db.prepare('SELECT * FROM surf_progress WHERE user_id = ?').get(uid) as unknown as SurfProgressRow;
    return {
      notFound: false as const,
      alreadyClaimed: false,
      coinsAwarded,
      levelUpBonus,
      scoreAwarded: score,
      xpAwarded,
      isNewBest,
      newlyUnlockedBoards,
      progress: formatSurfProgress(updatedRow),
    };
  });

  if (outcome.notFound) {
    res.status(404).json({ error: 'סשן הגלישה לא נמצא או שפג תוקפו.' });
    return;
  }

  res.json({
    alreadyClaimed: outcome.alreadyClaimed,
    coinsAwarded: outcome.coinsAwarded,
    levelUpBonus: outcome.levelUpBonus,
    scoreAwarded: outcome.scoreAwarded,
    xpAwarded: outcome.xpAwarded,
    isNewBest: outcome.isNewBest,
    newlyUnlockedBoards: outcome.newlyUnlockedBoards,
    progress: outcome.progress,
    leaderboard: getSurfLeaderboard(),
    state: getFullUserState(uid),
  });
});

// ---------------------------------------------------------------------------
// Volcano Island Arcade Minigame: "בריחה מהלבה" (Lava Escape)
// ---------------------------------------------------------------------------

interface LavaEscapeProgressRow {
  user_id: string;
  best_score: number;
  best_height: number;
  total_runs: number;
  total_gems: number;
  max_combo: number;
  skill_xp: number;
  updated_at: number;
}

function formatLavaEscapeProgress(row?: LavaEscapeProgressRow) {
  const skillXp = Math.max(0, Number(row?.skill_xp || 0));
  return {
    bestScore: Number(row?.best_score || 0),
    bestHeight: Number(row?.best_height || 0),
    totalRuns: Number(row?.total_runs || 0),
    totalGems: Number(row?.total_gems || 0),
    maxCombo: Number(row?.max_combo || 0),
    skillXp,
    skillLevel: Math.max(1, Math.floor(Math.sqrt(skillXp / 180)) + 1),
  };
}

function getLavaEscapeLeaderboard() {
  const rows = db
    .prepare(
      `SELECT lp.user_id, u.username, lp.best_score, lp.best_height, lp.skill_xp,
              u.avatar_species, u.avatar_color
       FROM lava_escape_progress lp
       INNER JOIN users u ON u.uid = lp.user_id
       WHERE lp.best_score > 0
       ORDER BY lp.best_score DESC, lp.best_height DESC
       LIMIT 10`,
    )
    .all() as Array<{
    user_id: string;
    username: string;
    best_score: number;
    best_height: number;
    skill_xp: number;
    avatar_species: string;
    avatar_color: string;
  }>;
  return rows.map((r) => ({
    uid: r.user_id,
    username: r.username,
    bestScore: Number(r.best_score || 0),
    bestHeight: Number(r.best_height || 0),
    skillLevel: Math.max(1, Math.floor(Math.sqrt((r.skill_xp || 0) / 180)) + 1),
    avatarSpecies: String(r.avatar_species || 'species_fluff'),
    avatarColor: String(r.avatar_color || 'color_sky'),
  }));
}

app.get('/api/minigames/lava-escape/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const row = db
    .prepare('SELECT * FROM lava_escape_progress WHERE user_id = ?')
    .get(uid) as unknown as LavaEscapeProgressRow | undefined;
  res.json({
    progress: formatLavaEscapeProgress(row),
    leaderboard: getLavaEscapeLeaderboard(),
  });
});

app.post('/api/minigames/lava-escape/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');

  db.prepare(
    "DELETE FROM lava_escape_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO lava_escape_sessions (session_id, user_id, started_at, status)
     VALUES (?, ?, ?, 'active')`,
  ).run(sessionId, uid, now);

  res.json({ sessionId, startedAt: now });
});

app.post('/api/minigames/lava-escape/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה סשן בריחה מהלבה לא תקין.' });
    return;
  }

  const rawScore = Number(req.body?.score);
  const rawHeight = Number(req.body?.heightM);
  const rawGems = Number(req.body?.gemsCollected);
  const rawMaxCombo = Number(req.body?.maxCombo);
  const rawElapsed = Number(req.body?.elapsedSec);

  if (
    !Number.isFinite(rawScore) ||
    rawScore < 0 ||
    !Number.isFinite(rawElapsed) ||
    rawElapsed < 0.5
  ) {
    res.status(400).json({ error: 'נתוני המשחק אינם תקינים.' });
    return;
  }

  const now = Date.now();

  const outcome = withTransaction(() => {
    const sessionRow = db
      .prepare(
        'SELECT session_id, user_id, started_at, status, awarded_score, awarded_height, awarded_coins FROM lava_escape_sessions WHERE session_id = ? AND user_id = ?',
      )
      .get(sessionId, uid) as
      | {
          session_id: string;
          user_id: string;
          started_at: number;
          status: string;
          awarded_score: number;
          awarded_height: number;
          awarded_coins: number;
        }
      | undefined;

    if (!sessionRow) {
      return { notFound: true as const };
    }

    const existing = db
      .prepare('SELECT * FROM lava_escape_progress WHERE user_id = ?')
      .get(uid) as unknown as LavaEscapeProgressRow | undefined;

    if (sessionRow.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatLavaEscapeProgress(existing),
      };
    }

    // Clamp run duration against real server clock (+small grace for pause/jitter)
    const serverElapsedSec = Math.max(1, (now - Number(sessionRow.started_at || now)) / 1000);
    const elapsedSec = Math.min(Math.max(1, rawElapsed), serverElapsedSec + 8, 900);

    // Server-authoritative caps against impossible scores/rewards
    const heightM = Math.max(0, Math.min(Math.round(rawHeight || 0), Math.round(elapsedSec * 22 + 35)));
    const gemsCollected = Math.max(0, Math.min(Math.round(rawGems || 0), Math.round(elapsedSec * 3.2 + 8)));
    const maxCombo = Math.max(0, Math.min(Math.round(rawMaxCombo || 0), 80));

    const scoreCap = Math.round(heightM * 18 + gemsCollected * 110 + maxCombo * 30 + elapsedSec * 45 + 200);
    const score = Math.max(0, Math.min(Math.round(rawScore), scoreCap));

    const rawCoinsReward = Math.round(
      heightM * 0.28 + gemsCollected * 4 + (score >= 1200 ? 12 : 0) + (maxCombo >= 5 ? 6 : 0),
    );
    const coinsAwarded = Math.max(score >= 30 || heightM >= 6 ? 4 : 0, Math.min(350, rawCoinsReward));
    const xpAwarded = Math.max(
      score >= 30 ? 10 : 0,
      Math.min(260, Math.round(score / 38 + heightM * 0.25 + gemsCollected * 3)),
    );

    const lockRes = db
      .prepare(
        `UPDATE lava_escape_sessions
         SET status = 'completed', completed_at = ?, awarded_score = ?, awarded_height = ?, awarded_coins = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, score, heightM, coinsAwarded, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatLavaEscapeProgress(existing),
      };
    }

    const prev = formatLavaEscapeProgress(existing);
    const nextBestScore = Math.max(prev.bestScore, score);
    const nextBestHeight = Math.max(prev.bestHeight, heightM);
    const isNewBest = score > prev.bestScore;
    const totalRuns = prev.totalRuns + 1;
    const totalGems = prev.totalGems + gemsCollected;
    const nextMaxCombo = Math.max(prev.maxCombo, maxCombo);
    const nextSkillXp = prev.skillXp + xpAwarded;

    db.prepare(
      `INSERT INTO lava_escape_progress (
         user_id, best_score, best_height, total_runs, total_gems, max_combo, skill_xp, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         best_score = excluded.best_score,
         best_height = excluded.best_height,
         total_runs = excluded.total_runs,
         total_gems = excluded.total_gems,
         max_combo = excluded.max_combo,
         skill_xp = excluded.skill_xp,
         updated_at = excluded.updated_at`,
    ).run(
      uid,
      nextBestScore,
      nextBestHeight,
      totalRuns,
      totalGems,
      nextMaxCombo,
      nextSkillXp,
      now,
    );

    let levelUpBonus = 0;
    if (coinsAwarded > 0 || xpAwarded > 0) {
      const reward = awardCoinsAndXp(
        uid,
        coinsAwarded,
        xpAwarded,
        'mission',
        `בריחה מהלבה · ${heightM.toLocaleString('he-IL')} מ׳ · ${score.toLocaleString('he-IL')} נק׳ = ${coinsAwarded.toLocaleString('he-IL')} מטבעות`,
        `lava_escape_session_${sessionId}`,
        now,
      );
      levelUpBonus = reward.levelUpBonus;
    }

    const updatedRow = db
      .prepare('SELECT * FROM lava_escape_progress WHERE user_id = ?')
      .get(uid) as unknown as LavaEscapeProgressRow;
    return {
      notFound: false as const,
      alreadyClaimed: false,
      coinsAwarded,
      levelUpBonus,
      scoreAwarded: score,
      xpAwarded,
      isNewBest,
      progress: formatLavaEscapeProgress(updatedRow),
    };
  });

  if (outcome.notFound) {
    res.status(404).json({ error: 'סשן הבריחה מהלבה לא נמצא או שפג תוקפו.' });
    return;
  }

  res.json({
    alreadyClaimed: outcome.alreadyClaimed,
    coinsAwarded: outcome.coinsAwarded,
    levelUpBonus: outcome.levelUpBonus,
    scoreAwarded: outcome.scoreAwarded,
    xpAwarded: outcome.xpAwarded,
    isNewBest: outcome.isNewBest,
    progress: outcome.progress,
    leaderboard: getLavaEscapeLeaderboard(),
    state: getFullUserState(uid),
  });
});

// ---------------------------------------------------------------------------
// Whispering Forest Arcade Minigame: "מי שם?!" (Who's There?!)
// ---------------------------------------------------------------------------

interface WhosThereProgressRow {
  user_id: string;
  best_score: number;
  total_runs: number;
  total_caught: number;
  total_mistakes: number;
  skill_xp: number;
  updated_at: number;
}

function formatWhosThereProgress(row?: WhosThereProgressRow) {
  const skillXp = Math.max(0, Number(row?.skill_xp || 0));
  return {
    bestScore: Math.max(0, Number(row?.best_score || 0)),
    totalRuns: Math.max(0, Number(row?.total_runs || 0)),
    totalCaught: Math.max(0, Number(row?.total_caught || 0)),
    totalMistakes: Math.max(0, Number(row?.total_mistakes || 0)),
    skillXp,
    skillLevel: Math.max(1, Math.floor(Math.sqrt(skillXp / 160)) + 1),
  };
}

function getWhosThereLeaderboard() {
  const rows = db
    .prepare(
      `SELECT wp.user_id, u.username, wp.best_score, wp.skill_xp
       FROM whos_there_progress wp
       INNER JOIN users u ON u.uid = wp.user_id
       WHERE wp.best_score > 0
       ORDER BY wp.best_score DESC
       LIMIT 10`,
    )
    .all() as Array<{
    user_id: string;
    username: string;
    best_score: number;
    skill_xp: number;
  }>;
  return rows.map((r) => ({
    uid: r.user_id,
    username: r.username,
    bestScore: Number(r.best_score || 0),
    skillLevel: Math.max(1, Math.floor(Math.sqrt(Number(r.skill_xp || 0) / 160)) + 1),
  }));
}

// ---------- DOJO & CARD-JITSU ----------
app.get('/api/dojo/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const progress = getDojoProgress(uid);
  const mats = multiplayerHub.getDojoMatPresences();
  const activeLocal = getActiveLocalDojoMatch(uid);
  const cardColors: Record<string, string> = {};
  for (const [id, c] of loadCardJitsuCatalog().entries()) {
    cardColors[id] = c.color;
  }
  res.json({
    progress,
    mats,
    activeLocalMatch: activeLocal,
    cardColors,
  });
});

app.post('/api/dojo/tutorial/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const progress = completeDojoTutorial(uid);
  res.json({ progress });
});

app.get('/api/dojo/match/active', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  res.json({
    localMatch: getActiveLocalDojoMatch(uid),
    multiplayerMatch: multiplayerHub.getActiveBattleSnapshotForUser(uid),
  });
});

app.post('/api/dojo/match/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode : 'practice';
  const mode = modeRaw === 'sensei' ? 'sensei' : 'practice';
  const diffRaw = typeof req.body?.difficulty === 'string' ? req.body.difficulty : 'medium';
  const difficulty: CardJitsuDifficulty =
    diffRaw === 'easy' || diffRaw === 'hard' || diffRaw === 'medium' ? diffRaw : 'medium';

  const result = startLocalDojoMatch({ userId: uid, mode, difficulty });
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'לא ניתן להתחיל קרב כרגע.' });
    return;
  }
  res.json({ match: result.snapshot });
});

app.post('/api/dojo/match/select', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const cardId = typeof req.body?.cardId === 'string' ? req.body.cardId.trim() : '';
  if (!cardId || cardId.length > 64) {
    res.status(400).json({ error: 'מזהה קלף לא תקין.' });
    return;
  }
  const result = submitLocalDojoCard({ userId: uid, cardId });
  if (!result.ok) {
    res.status(400).json({ error: result.error || 'לא ניתן לשחק קלף כרגע.' });
    return;
  }
  res.json({
    match: result.snapshot,
    state: result.snapshot?.status === 'finished' ? getFullUserState(uid) : undefined,
  });
});

app.post('/api/dojo/match/forfeit', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const result = forfeitLocalDojoMatch(uid);
  if (!result.ok) {
    res.status(400).json({ error: 'אין קרב דוג׳ו פעיל לנטישה.' });
    return;
  }
  res.json({
    match: result.snapshot,
    state: getFullUserState(uid),
  });
});

app.get('/api/minigames/whos-there/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const row = db
    .prepare('SELECT * FROM whos_there_progress WHERE user_id = ?')
    .get(uid) as unknown as WhosThereProgressRow | undefined;
  res.json({
    progress: formatWhosThereProgress(row),
    leaderboard: getWhosThereLeaderboard(),
  });
});

app.post('/api/minigames/whos-there/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');

  // Prune stale unfinished sessions older than 24h for this player
  db.prepare(
    "DELETE FROM whos_there_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO whos_there_sessions (session_id, user_id, started_at, status)
     VALUES (?, ?, ?, 'active')`,
  ).run(sessionId, uid, now);

  res.json({ sessionId, startedAt: now });
});

app.post('/api/minigames/whos-there/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה משחק לא תקין.' });
    return;
  }

  const rawScore = Number(req.body?.score);
  const rawCaught = Number(req.body?.caughtTotal);
  const rawMistakes = Number(req.body?.mistakes);
  const rawElapsed = Number(req.body?.elapsedSec);

  if (!Number.isFinite(rawScore) || !Number.isFinite(rawElapsed) || rawElapsed < 1) {
    res.status(400).json({ error: 'נתוני המשחק אינם תקינים.' });
    return;
  }

  const now = Date.now();

  const outcome = withTransaction(() => {
    const sessionRow = db
      .prepare(
        `SELECT session_id, user_id, started_at, status, awarded_score, awarded_coins
         FROM whos_there_sessions
         WHERE session_id = ? AND user_id = ?`,
      )
      .get(sessionId, uid) as
      | {
          session_id: string;
          user_id: string;
          started_at: number;
          status: string;
          awarded_score: number;
          awarded_coins: number;
        }
      | undefined;

    if (!sessionRow) {
      return { notFound: true as const };
    }

    const existing = db
      .prepare('SELECT * FROM whos_there_progress WHERE user_id = ?')
      .get(uid) as unknown as WhosThereProgressRow | undefined;

    // Idempotent duplicate-claim protection: never award twice for the same session
    if (sessionRow.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatWhosThereProgress(existing),
      };
    }

    // Validate elapsed duration against real server wall-clock time (+6s jitter allowance)
    const serverElapsedSec = Math.max(1, Math.floor((now - Number(sessionRow.started_at)) / 1000));
    const elapsedSec = Math.min(120, Math.max(1, Math.min(Math.round(rawElapsed), serverElapsedSec + 6)));

    // Strictly clamp score against generous server-side ceiling & ignore any client coin fields
    const maxPossibleScore = Math.max(300, elapsedSec * 140);
    const score = Math.min(maxPossibleScore, Math.max(0, Math.round(rawScore)));
    const caughtTotal = Math.min(250, Math.max(0, Math.round(Number.isFinite(rawCaught) ? rawCaught : 0)));
    const mistakes = Math.min(20, Math.max(0, Math.round(Number.isFinite(rawMistakes) ? rawMistakes : 0)));

    // Transparent 1 point = 1 GAMEZONE coin
    const coinsAwarded = score;
    const xpAwarded = Math.min(200, Math.max(score > 0 ? 12 : 0, Math.round(score / 45 + caughtTotal * 2)));

    // Atomically lock session row FIRST so concurrent requests cannot double-award
    const lockRes = db
      .prepare(
        `UPDATE whos_there_sessions
         SET status = 'completed', completed_at = ?, awarded_score = ?, awarded_coins = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, score, coinsAwarded, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatWhosThereProgress(existing),
      };
    }

    const prev = formatWhosThereProgress(existing);
    const nextBest = Math.max(prev.bestScore, score);
    const isNewBest = score > prev.bestScore;
    const totalRuns = prev.totalRuns + 1;
    const totalCaught = prev.totalCaught + caughtTotal;
    const totalMistakes = prev.totalMistakes + mistakes;
    const nextSkillXp = prev.skillXp + xpAwarded;

    db.prepare(
      `INSERT INTO whos_there_progress (
         user_id, best_score, total_runs, total_caught, total_mistakes, skill_xp, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         best_score = excluded.best_score,
         total_runs = excluded.total_runs,
         total_caught = excluded.total_caught,
         total_mistakes = excluded.total_mistakes,
         skill_xp = excluded.skill_xp,
         updated_at = excluded.updated_at`,
    ).run(uid, nextBest, totalRuns, totalCaught, totalMistakes, nextSkillXp, now);

    let levelUpBonus = 0;
    if (coinsAwarded > 0 || xpAwarded > 0) {
      const reward = awardCoinsAndXp(
        uid,
        coinsAwarded,
        xpAwarded,
        'mission',
        `מי שם?! (יער הלחישות) · ${score.toLocaleString('he-IL')} נק׳ = ${coinsAwarded.toLocaleString('he-IL')} מטבעות`,
        `whos_there_session_${sessionId}`,
        now,
      );
      levelUpBonus = reward.levelUpBonus;
    }

    const updatedRow = db
      .prepare('SELECT * FROM whos_there_progress WHERE user_id = ?')
      .get(uid) as unknown as WhosThereProgressRow;

    return {
      notFound: false as const,
      alreadyClaimed: false,
      coinsAwarded,
      levelUpBonus,
      scoreAwarded: score,
      xpAwarded,
      isNewBest,
      progress: formatWhosThereProgress(updatedRow),
    };
  });

  if (outcome.notFound) {
    res.status(404).json({ error: 'סשן המשחק לא נמצא או שפג תוקפו.' });
    return;
  }

  res.json({
    alreadyClaimed: outcome.alreadyClaimed,
    coinsAwarded: outcome.coinsAwarded,
    levelUpBonus: outcome.levelUpBonus,
    scoreAwarded: outcome.scoreAwarded,
    xpAwarded: outcome.xpAwarded,
    isNewBest: outcome.isNewBest,
    progress: outcome.progress,
    leaderboard: getWhosThereLeaderboard(),
    state: getFullUserState(uid),
  });
});

// ==================== ARENA CHAMPION ("אלוף הזירה") ====================
interface ArenaChampionProgressRow {
  user_id: string;
  wins: number;
  losses: number;
  best_score: number;
  total_matches: number;
  skill_xp: number;
  updated_at: number;
}

const VALID_ARENA_FIGHTER_IDS = new Set([
  'fighter_scar_gladiator',
  'fighter_young_gladiator',
  'fighter_crimson_champion',
  'fighter_el_primo',
]);

function formatArenaChampionProgress(row?: ArenaChampionProgressRow) {
  const skillXp = Math.max(0, Number(row?.skill_xp || 0));
  return {
    wins: Math.max(0, Number(row?.wins || 0)),
    losses: Math.max(0, Number(row?.losses || 0)),
    bestScore: Math.max(0, Number(row?.best_score || 0)),
    totalMatches: Math.max(0, Number(row?.total_matches || 0)),
    skillXp,
    skillLevel: Math.max(1, Math.floor(Math.sqrt(skillXp / 180)) + 1),
  };
}

function getArenaChampionLeaderboard() {
  const rows = db
    .prepare(
      `SELECT ap.user_id, u.username, ap.wins, ap.best_score, ap.skill_xp
       FROM arena_champion_progress ap
       INNER JOIN users u ON u.uid = ap.user_id
       WHERE ap.best_score > 0 OR ap.wins > 0
       ORDER BY ap.wins DESC, ap.best_score DESC
       LIMIT 10`,
    )
    .all() as Array<{
    user_id: string;
    username: string;
    wins: number;
    best_score: number;
    skill_xp: number;
  }>;
  return rows.map((r) => ({
    uid: r.user_id,
    username: r.username,
    wins: Number(r.wins || 0),
    bestScore: Number(r.best_score || 0),
    skillLevel: Math.max(1, Math.floor(Math.sqrt(Number(r.skill_xp || 0) / 180)) + 1),
  }));
}

app.get('/api/minigames/arena-champion/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const row = db
    .prepare('SELECT * FROM arena_champion_progress WHERE user_id = ?')
    .get(uid) as unknown as ArenaChampionProgressRow | undefined;
  res.json({
    progress: formatArenaChampionProgress(row),
    leaderboard: getArenaChampionLeaderboard(),
  });
});

app.post('/api/minigames/arena-champion/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const heroId = typeof req.body?.heroId === 'string' ? req.body.heroId.trim() : 'fighter_scar_gladiator';
  const opponentId = typeof req.body?.opponentId === 'string' ? req.body.opponentId.trim() : 'fighter_young_gladiator';

  if (!VALID_ARENA_FIGHTER_IDS.has(heroId) || !VALID_ARENA_FIGHTER_IDS.has(opponentId)) {
    res.status(400).json({ error: 'בחירת הלוחמים אינה תקינה.' });
    return;
  }

  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');

  db.prepare(
    "DELETE FROM arena_champion_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO arena_champion_sessions (session_id, user_id, hero_id, opponent_id, started_at, status)
     VALUES (?, ?, ?, ?, ?, 'active')`,
  ).run(sessionId, uid, heroId, opponentId, now);

  res.json({ sessionId, startedAt: now });
});

app.post('/api/minigames/arena-champion/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה הקרב לא תקין.' });
    return;
  }

  const rawOutcome = req.body?.outcome;
  const matchOutcome: 'win' | 'loss' | 'draw' =
    rawOutcome === 'win' ? 'win' : rawOutcome === 'draw' ? 'draw' : 'loss';
  const rawScore = Number(req.body?.score);
  const rawElapsed = Number(req.body?.elapsedSec);
  const rawHits = Number(req.body?.hitsLanded);
  const rawBlocks = Number(req.body?.blocksSuccess);
  const rawDodges = Number(req.body?.dodgesSuccess);
  const rawSpecials = Number(req.body?.specialsUsed);

  if (!Number.isFinite(rawScore) || !Number.isFinite(rawElapsed) || rawElapsed < 1) {
    res.status(400).json({ error: 'נתוני הקרב אינם תקינים.' });
    return;
  }

  const now = Date.now();

  const txResult = withTransaction(() => {
    const sessionRow = db
      .prepare(
        `SELECT session_id, user_id, hero_id, opponent_id, started_at, status, awarded_score, awarded_coins
         FROM arena_champion_sessions
         WHERE session_id = ? AND user_id = ?`,
      )
      .get(sessionId, uid) as
      | {
          session_id: string;
          user_id: string;
          hero_id: string;
          opponent_id: string;
          started_at: number;
          status: string;
          awarded_score: number;
          awarded_coins: number;
        }
      | undefined;

    if (!sessionRow) {
      return { notFound: true as const };
    }

    const existing = db
      .prepare('SELECT * FROM arena_champion_progress WHERE user_id = ?')
      .get(uid) as unknown as ArenaChampionProgressRow | undefined;

    if (sessionRow.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatArenaChampionProgress(existing),
      };
    }

    const serverElapsedSec = Math.max(1, Math.floor((now - Number(sessionRow.started_at)) / 1000));
    const elapsedSec = Math.min(180, Math.max(1, Math.min(Math.round(rawElapsed), serverElapsedSec + 8)));

    // Strictly cap score and coins server-side
    const maxPossibleScore = Math.min(3500, Math.max(450, 900 + elapsedSec * 28));
    const score = Math.min(maxPossibleScore, Math.max(0, Math.round(rawScore)));
    const hits = Math.min(120, Math.max(0, Math.round(Number.isFinite(rawHits) ? rawHits : 0)));
    const blocks = Math.min(80, Math.max(0, Math.round(Number.isFinite(rawBlocks) ? rawBlocks : 0)));
    const dodges = Math.min(80, Math.max(0, Math.round(Number.isFinite(rawDodges) ? rawDodges : 0)));
    const specials = Math.min(20, Math.max(0, Math.round(Number.isFinite(rawSpecials) ? rawSpecials : 0)));

    // Fair arcade coin reward tied to actual combat performance & match outcome
    const baseCoins =
      matchOutcome === 'win' ? 180 : matchOutcome === 'draw' ? 95 : Math.min(60, Math.round(score * 0.08));
    const bonusCoins = Math.min(260, Math.round(score * 0.14) + blocks * 5 + dodges * 6 + specials * 12);
    const coinsAwarded = Math.min(450, Math.max(0, baseCoins + (hits > 0 || matchOutcome === 'win' ? bonusCoins : 0)));
    const xpAwarded = Math.min(180, Math.max(10, (matchOutcome === 'win' ? 65 : 22) + hits * 2 + specials * 8));

    const lockRes = db
      .prepare(
        `UPDATE arena_champion_sessions
         SET status = 'completed', completed_at = ?, outcome = ?, awarded_score = ?, awarded_coins = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, matchOutcome, score, coinsAwarded, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sessionRow.awarded_coins || 0),
        levelUpBonus: 0,
        scoreAwarded: Number(sessionRow.awarded_score || 0),
        xpAwarded: 0,
        isNewBest: false,
        progress: formatArenaChampionProgress(existing),
      };
    }

    const prev = formatArenaChampionProgress(existing);
    const nextWins = prev.wins + (matchOutcome === 'win' ? 1 : 0);
    const nextLosses = prev.losses + (matchOutcome === 'loss' ? 1 : 0);
    const nextBest = Math.max(prev.bestScore, score);
    const isNewBest = score > prev.bestScore;
    const totalMatches = prev.totalMatches + 1;
    const nextSkillXp = prev.skillXp + xpAwarded;

    db.prepare(
      `INSERT INTO arena_champion_progress (
         user_id, wins, losses, best_score, total_matches, skill_xp, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         wins = excluded.wins,
         losses = excluded.losses,
         best_score = excluded.best_score,
         total_matches = excluded.total_matches,
         skill_xp = excluded.skill_xp,
         updated_at = excluded.updated_at`,
    ).run(uid, nextWins, nextLosses, nextBest, totalMatches, nextSkillXp, now);

    let levelUpBonus = 0;
    if (coinsAwarded > 0 || xpAwarded > 0) {
      const outcomeLabel = matchOutcome === 'win' ? 'ניצחון' : matchOutcome === 'draw' ? 'תיקו' : 'קרב';
      const reward = awardCoinsAndXp(
        uid,
        coinsAwarded,
        xpAwarded,
        'mission',
        `אלוף הזירה · ${outcomeLabel} · ${score.toLocaleString('he-IL')} נק׳ = ${coinsAwarded.toLocaleString('he-IL')} מטבעות`,
        `arena_champion_session_${sessionId}`,
        now,
      );
      levelUpBonus = reward.levelUpBonus;
    }

    const updatedRow = db
      .prepare('SELECT * FROM arena_champion_progress WHERE user_id = ?')
      .get(uid) as unknown as ArenaChampionProgressRow;

    return {
      notFound: false as const,
      alreadyClaimed: false,
      coinsAwarded,
      levelUpBonus,
      scoreAwarded: score,
      xpAwarded,
      isNewBest,
      progress: formatArenaChampionProgress(updatedRow),
    };
  });

  if (txResult.notFound) {
    res.status(404).json({ error: 'סשן הקרב לא נמצא או שפג תוקפו.' });
    return;
  }

  res.json({
    alreadyClaimed: txResult.alreadyClaimed,
    coinsAwarded: txResult.coinsAwarded,
    levelUpBonus: txResult.levelUpBonus,
    scoreAwarded: txResult.scoreAwarded,
    xpAwarded: txResult.xpAwarded,
    isNewBest: txResult.isNewBest,
    progress: txResult.progress,
    leaderboard: getArenaChampionLeaderboard(),
    state: getFullUserState(uid),
  });
});

// ---------------------------------------------------------------------------
// Bomb It ("פוצץ אותה!") — Excavation Site Minigame (offline vs-bots rewards)
// ---------------------------------------------------------------------------

const VALID_BOMB_IT_MAPS = new Set<string>(BOMB_IT_MAP_IDS);

app.post('/api/minigames/bombit/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const rawMapId = typeof req.body?.mapId === 'string' ? req.body.mapId.trim() : '';
  const mapId = VALID_BOMB_IT_MAPS.has(rawMapId) ? rawMapId : BOMB_IT_MAP_IDS[0];
  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');

  db.prepare(
    "DELETE FROM bombit_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);

  db.prepare(
    `INSERT INTO bombit_sessions (session_id, user_id, map_id, started_at, status)
     VALUES (?, ?, ?, ?, 'active')`,
  ).run(sessionId, uid, mapId, now);

  res.json({ sessionId, startedAt: now });
});

app.post('/api/minigames/bombit/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה המשחק אינו תקין.' });
    return;
  }

  const rawPlacement = Number(req.body?.placement);
  const placement = Number.isInteger(rawPlacement) && rawPlacement >= 1 && rawPlacement <= 4 ? rawPlacement : 4;
  const isDraw = Boolean(req.body?.isDraw);
  const now = Date.now();

  const txResult = withTransaction(() => {
    const sessionRow = db
      .prepare(
        `SELECT session_id, user_id, started_at, status, coins_awarded, xp_awarded, placement, is_draw
         FROM bombit_sessions
         WHERE session_id = ? AND user_id = ?`,
      )
      .get(sessionId, uid) as
      | {
          session_id: string;
          user_id: string;
          started_at: number;
          status: string;
          coins_awarded: number;
          xp_awarded: number;
          placement: number | null;
          is_draw: number;
        }
      | undefined;

    if (!sessionRow) {
      return { notFound: true as const };
    }

    if (sessionRow.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        tooShort: false,
        coinsAwarded: Number(sessionRow.coins_awarded || 0),
        xpAwarded: Number(sessionRow.xp_awarded || 0),
        levelUpBonus: 0,
      };
    }

    // Prevent instant forged claims while still allowing quick matches (~3s+)
    const elapsedMs = now - Number(sessionRow.started_at);
    if (elapsedMs < 2500) {
      return {
        notFound: false as const,
        alreadyClaimed: false,
        tooShort: true,
        coinsAwarded: 0,
        xpAwarded: 0,
        levelUpBonus: 0,
      };
    }

    const reward = getBombItReward(placement, isDraw);
    const lockRes = db
      .prepare(
        `UPDATE bombit_sessions
         SET status = 'completed', completed_at = ?, placement = ?, is_draw = ?, coins_awarded = ?, xp_awarded = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, placement, isDraw ? 1 : 0, reward.coins, reward.xp, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        tooShort: false,
        coinsAwarded: Number(sessionRow.coins_awarded || 0),
        xpAwarded: Number(sessionRow.xp_awarded || 0),
        levelUpBonus: 0,
      };
    }

    const refId = `bombit_bots_${sessionId}`;
    const label = isDraw ? 'תיקו' : placement === 1 ? 'ניצחון' : `מקום ${placement}`;
    const credited = awardCoinsAndXp(
      uid,
      reward.coins,
      reward.xp,
      'mission',
      `פוצץ אותה! נגד המחשב · ${label}`,
      refId,
      now,
    );

    return {
      notFound: false as const,
      alreadyClaimed: false,
      tooShort: false,
      coinsAwarded: reward.coins + credited.levelUpBonus,
      xpAwarded: reward.xp,
      levelUpBonus: credited.levelUpBonus,
    };
  });

  if (txResult.notFound) {
    res.status(404).json({ error: 'סשן המשחק לא נמצא או שפג תוקפו.' });
    return;
  }
  if (txResult.tooShort) {
    res.status(400).json({ error: 'הקרב הסתיים מוקדם מדי כדי לקבל פרס.' });
    return;
  }

  res.json({
    alreadyClaimed: txResult.alreadyClaimed,
    coinsAwarded: txResult.coinsAwarded,
    xpAwarded: txResult.xpAwarded,
    levelUpBonus: txResult.levelUpBonus,
    state: getFullUserState(uid),
  });
});

app.get('/api/minigames/bombit/controls', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const row = db
    .prepare('SELECT controls_json FROM bombit_user_settings WHERE user_id = ?')
    .get(uid) as { controls_json: string } | undefined;

  if (!row) {
    res.json({ controls: DEFAULT_BOMB_IT_CONTROLS });
    return;
  }
  try {
    const parsed = JSON.parse(row.controls_json);
    const validated = validateBombItControls(parsed);
    res.json({ controls: validated.ok ? validated.controls : DEFAULT_BOMB_IT_CONTROLS });
  } catch {
    res.json({ controls: DEFAULT_BOMB_IT_CONTROLS });
  }
});

app.put('/api/minigames/bombit/controls', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const validated = validateBombItControls(req.body?.controls);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const now = Date.now();
  db.prepare(
    `INSERT INTO bombit_user_settings (user_id, controls_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       controls_json = excluded.controls_json,
       updated_at = excluded.updated_at`,
  ).run(uid, JSON.stringify(validated.controls), now);

  res.json({ controls: validated.controls });
});

// ---------------------------------------------------------------------------
// 3D Endless Runner: "אינדיאנה אופיר ג'ונסון והבריחה ממקדש החצילים"
// ---------------------------------------------------------------------------

interface EggplantProgressRow {
  user_id: string;
  crystals: number;
  relics: number;
  statue_level: number;
  best_distance: number;
  best_score: number;
  total_runs: number;
  total_coins: number;
  total_crystals_earned: number;
  total_chests_opened: number;
  total_caught: number;
  upgrades_json: string;
  unlocked_cosmetics_json: string;
  selected_character: string;
  selected_hat: string;
  selected_glasses: string;
  selected_trail: string;
  achievements_json: string;
  daily_day_key: string;
  daily_progress_json: string;
  daily_claimed_json: string;
  claimed_week_key: string;
  skill_xp: number;
  updated_at: number;
}

const DEFAULT_EGGPLANT_COSMETICS = ['ofir', 'fedora', 'none_hat', 'none_glasses', 'none_trail'];
const EGGPLANT_COSMETIC_MAP = new Map(EGGPLANT_COSMETICS.map((c) => [c.id, c]));
const EGGPLANT_UPGRADE_MAP = new Map(EGGPLANT_UPGRADES.map((u) => [u.id, u]));
const WEEKLY_REWARD_TABLE: Record<number, { coins: number; crystals: number }> = {
  1: { coins: 600, crystals: 10 },
  2: { coins: 350, crystals: 6 },
  3: { coins: 200, crystals: 4 },
};

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getEggplantAllTimeLeaderboard() {
  const rows = db
    .prepare(
      `SELECT ep.user_id, u.username, ep.best_score, ep.best_distance, ep.statue_level, ep.skill_xp
       FROM eggplant_escape_progress ep
       JOIN users u ON u.uid = ep.user_id
       WHERE ep.best_score > 0 OR ep.best_distance > 0
       ORDER BY ep.best_score DESC, ep.best_distance DESC
       LIMIT 15`,
    )
    .all() as Array<{
    user_id: string;
    username: string;
    best_score: number;
    best_distance: number;
    statue_level: number;
    skill_xp: number;
  }>;
  return rows.map((r, i) => ({
    rank: i + 1,
    uid: r.user_id,
    username: r.username,
    bestScore: Number(r.best_score || 0),
    bestDistance: Number(r.best_distance || 0),
    statueLevel: Number(r.statue_level || 1),
    skillLevel: Math.max(1, Math.floor(Math.sqrt(Number(r.skill_xp || 0) / 160)) + 1),
  }));
}

function getEggplantWeeklyLeaderboard(weekKey: string) {
  const rows = db
    .prepare(
      `SELECT ew.user_id, u.username, ew.best_score, ew.best_distance,
              COALESCE(ep.statue_level, 1) AS statue_level,
              COALESCE(ep.skill_xp, 0) AS skill_xp
       FROM eggplant_escape_weekly ew
       JOIN users u ON u.uid = ew.user_id
       LEFT JOIN eggplant_escape_progress ep ON ep.user_id = ew.user_id
       WHERE ew.week_key = ? AND (ew.best_score > 0 OR ew.best_distance > 0)
       ORDER BY ew.best_score DESC, ew.best_distance DESC
       LIMIT 15`,
    )
    .all(weekKey) as Array<{
    user_id: string;
    username: string;
    best_score: number;
    best_distance: number;
    statue_level: number;
    skill_xp: number;
  }>;
  return rows.map((r, i) => ({
    rank: i + 1,
    uid: r.user_id,
    username: r.username,
    bestScore: Number(r.best_score || 0),
    bestDistance: Number(r.best_distance || 0),
    statueLevel: Number(r.statue_level || 1),
    skillLevel: Math.max(1, Math.floor(Math.sqrt(Number(r.skill_xp || 0) / 160)) + 1),
  }));
}

function getPrevWeekRewardEligibility(uid: string, claimedWeekKey: string, now = Date.now()) {
  const prevWeek = getEggplantPrevWeekKey(now);
  if (claimedWeekKey === prevWeek) return { canClaim: false, rank: null as number | null, prevWeek };
  const board = getEggplantWeeklyLeaderboard(prevWeek);
  const mine = board.find((r) => r.uid === uid);
  if (!mine || mine.rank > 3) return { canClaim: false, rank: null as number | null, prevWeek };
  return { canClaim: true, rank: mine.rank, prevWeek };
}

function formatEggplantProgressAndMissions(uid: string, row?: EggplantProgressRow, now = Date.now()) {
  const dayKey = getEggplantDayKey(now);
  const weekKey = getEggplantWeekKey(now);
  const upgradesRaw = safeJsonParse<Record<string, number>>(row?.upgrades_json, {});
  const upgrades = {
    magnet: Math.max(1, Math.min(5, Number(upgradesRaw.magnet || 1))),
    shield: Math.max(1, Math.min(5, Number(upgradesRaw.shield || 1))),
    wings: Math.max(1, Math.min(5, Number(upgradesRaw.wings || 1))),
    coinBonus: Math.max(1, Math.min(5, Number(upgradesRaw.coinBonus || 1))),
    crystalBonus: Math.max(1, Math.min(5, Number(upgradesRaw.crystalBonus || 1))),
  };
  const unlockedCosmeticsSet = new Set<string>([
    ...DEFAULT_EGGPLANT_COSMETICS,
    ...safeJsonParse<string[]>(row?.unlocked_cosmetics_json, []),
  ]);
  const unlockedAchievements = safeJsonParse<string[]>(row?.achievements_json, []);

  const sameDay = row?.daily_day_key === dayKey;
  const dailyProgressMap = sameDay ? safeJsonParse<Record<string, number>>(row?.daily_progress_json, {}) : {};
  const dailyClaimedSet = new Set<string>(sameDay ? safeJsonParse<string[]>(row?.daily_claimed_json, []) : []);

  const dailyDefs = getEggplantDailyMissions(dayKey);
  const dailyMissions = dailyDefs.map((def) => {
    const prog = Math.min(def.target, Math.max(0, Number(dailyProgressMap[def.metric] || 0)));
    return {
      id: def.id,
      title: def.title,
      metric: def.metric,
      target: def.target,
      progress: prog,
      rewardCoins: def.rewardCoins,
      rewardCrystals: def.rewardCrystals,
      completed: prog >= def.target,
      claimed: dailyClaimedSet.has(def.id),
    };
  });

  const weeklyMine = db
    .prepare('SELECT best_score, best_distance FROM eggplant_escape_weekly WHERE week_key = ? AND user_id = ?')
    .get(weekKey, uid) as { best_score: number; best_distance: number } | undefined;
  const eligibility = getPrevWeekRewardEligibility(uid, row?.claimed_week_key || '', now);
  const skillXp = Number(row?.skill_xp || 0);

  return {
    progress: {
      crystals: Number(row?.crystals || 0),
      relics: Number(row?.relics || 0),
      statueLevel: Math.max(1, Math.min(5, Number(row?.statue_level || 1))),
      bestDistance: Number(row?.best_distance || 0),
      bestScore: Number(row?.best_score || 0),
      totalRuns: Number(row?.total_runs || 0),
      totalCoins: Number(row?.total_coins || 0),
      totalCrystalsEarned: Number(row?.total_crystals_earned || 0),
      totalChestsOpened: Number(row?.total_chests_opened || 0),
      totalCaught: Number(row?.total_caught || 0),
      upgrades,
      unlockedCosmetics: Array.from(unlockedCosmeticsSet),
      selectedCharacter: unlockedCosmeticsSet.has(row?.selected_character || '') ? row!.selected_character : 'ofir',
      selectedHat: unlockedCosmeticsSet.has(row?.selected_hat || '') ? row!.selected_hat : 'fedora',
      selectedGlasses: unlockedCosmeticsSet.has(row?.selected_glasses || '') ? row!.selected_glasses : 'none_glasses',
      selectedTrail: unlockedCosmeticsSet.has(row?.selected_trail || '') ? row!.selected_trail : 'none_trail',
      unlockedAchievements,
      skillXp,
      skillLevel: Math.max(1, Math.floor(Math.sqrt(skillXp / 160)) + 1),
      weeklyBestScore: Number(weeklyMine?.best_score || 0),
      weeklyBestDistance: Number(weeklyMine?.best_distance || 0),
      canClaimWeeklyReward: eligibility.canClaim,
      weeklyRewardRank: eligibility.rank,
    },
    dailyMissions,
    dailyProgressMap,
    dailyClaimedSet,
    dayKey,
    weekKey,
  };
}

function ensureEggplantProgressRow(uid: string, now = Date.now()): EggplantProgressRow {
  const existing = db
    .prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?')
    .get(uid) as unknown as EggplantProgressRow | undefined;
  if (existing) return existing;
  db.prepare(
    `INSERT INTO eggplant_escape_progress (user_id, updated_at) VALUES (?, ?)
     ON CONFLICT(user_id) DO NOTHING`,
  ).run(uid, now);
  return db
    .prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?')
    .get(uid) as unknown as EggplantProgressRow;
}

app.get('/api/minigames/eggplant-escape/progress', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  const row = db
    .prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?')
    .get(uid) as unknown as EggplantProgressRow | undefined;
  const formatted = formatEggplantProgressAndMissions(uid, row, now);
  res.json({
    progress: formatted.progress,
    dailyMissions: formatted.dailyMissions,
    allTimeLeaderboard: getEggplantAllTimeLeaderboard(),
    weeklyLeaderboard: getEggplantWeeklyLeaderboard(formatted.weekKey),
  });
});

app.post('/api/minigames/eggplant-escape/start', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  const sessionId = crypto.randomBytes(16).toString('hex');
  db.prepare(
    "DELETE FROM eggplant_escape_sessions WHERE user_id = ? AND status = 'active' AND started_at < ?",
  ).run(uid, now - 24 * 60 * 60 * 1000);
  db.prepare(
    `INSERT INTO eggplant_escape_sessions (session_id, user_id, started_at, status)
     VALUES (?, ?, ?, 'active')`,
  ).run(sessionId, uid, now);
  res.json({ sessionId, startedAt: now });
});

app.post('/api/minigames/eggplant-escape/complete', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^[a-f0-9]{24,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'מזהה ריצה לא תקין.' });
    return;
  }

  const rawDistance = Number(req.body?.distance);
  const rawScore = Number(req.body?.score);
  const rawCoins = Number(req.body?.coins);
  const rawCrystals = Number(req.body?.crystals);
  const rawRelics = Number(req.body?.relics);
  const rawChests = Number(req.body?.chests);
  const rawElapsed = Number(req.body?.elapsedSec);
  const endReason = req.body?.endReason === 'quit' ? 'quit' : 'caught';

  if (!Number.isFinite(rawDistance) || rawDistance < 0 || !Number.isFinite(rawScore) || rawScore < 0) {
    res.status(400).json({ error: 'נתוני ריצה אינם תקינים.' });
    return;
  }

  const now = Date.now();
  const dayKey = getEggplantDayKey(now);
  const weekKey = getEggplantWeekKey(now);

  const txResult = withTransaction(() => {
    const sess = db
      .prepare('SELECT * FROM eggplant_escape_sessions WHERE session_id = ? AND user_id = ?')
      .get(sessionId, uid) as
      | {
          session_id: string;
          started_at: number;
          status: string;
          awarded_distance: number;
          awarded_score: number;
          awarded_coins: number;
          awarded_crystals: number;
          awarded_relics: number;
        }
      | undefined;

    if (!sess) return { notFound: true as const };

    const row = ensureEggplantProgressRow(uid, now);
    const prevFmt = formatEggplantProgressAndMissions(uid, row, now);

    // Idempotent duplicate claim protection
    if (sess.status !== 'active') {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sess.awarded_coins || 0),
        crystalsAwarded: Number(sess.awarded_crystals || 0),
        relicsAwarded: Number(sess.awarded_relics || 0),
        xpAwarded: 0,
        levelUpBonus: 0,
        scoreAwarded: Number(sess.awarded_score || 0),
        distanceAwarded: Number(sess.awarded_distance || 0),
        isNewBestScore: false,
        isNewBestDistance: false,
        newAchievements: [] as string[],
      };
    }

    // Validate against real server wall-clock elapsed duration (+6s grace)
    const serverElapsedSec = Math.max(1, Math.floor((now - Number(sess.started_at)) / 1000));
    const safeElapsed = Math.min(900, Math.max(1, Math.min(Number.isFinite(rawElapsed) ? Math.round(rawElapsed) : 1, serverElapsedSec + 6)));

    const statueMeta = EGGPLANT_STATUE_LEVELS[Math.max(0, Math.min(4, prevFmt.progress.statueLevel - 1))];
    const coinUpgradeMult = 1 + (prevFmt.progress.upgrades.coinBonus - 1) * 0.14;
    const crystalCap = Math.min(45, Math.max(0, Math.round(safeElapsed * 0.45 + 6)));
    const distance = Math.min(Math.round(safeElapsed * 55 + 40), Math.max(0, Math.round(rawDistance)));
    const maxScore = Math.round((distance * 10 + safeElapsed * 140 + 600) * statueMeta.scoreMult * 1.6);
    const score = Math.min(maxScore, Math.max(0, Math.round(rawScore)));
    const rawSafeCoins = Math.min(Math.round((safeElapsed * 18 + 260) * coinUpgradeMult * statueMeta.coinMult), Math.max(0, Math.round(Number.isFinite(rawCoins) ? rawCoins : 0)));
    const crystalsEarned = Math.min(crystalCap, Math.max(0, Math.round(Number.isFinite(rawCrystals) ? rawCrystals : 0)));
    const relicsEarned = Math.min(4, Math.max(0, Math.round(Number.isFinite(rawRelics) ? rawRelics : 0)));
    const chestsOpened = Math.min(Math.max(0, Math.round(safeElapsed * 0.5 + 3)), Math.max(0, Math.round(Number.isFinite(rawChests) ? rawChests : 0)));

    // Lock session row FIRST
    const lockRes = db
      .prepare(
        `UPDATE eggplant_escape_sessions
         SET status = 'completed', completed_at = ?, awarded_distance = ?, awarded_score = ?,
             awarded_coins = ?, awarded_crystals = ?, awarded_relics = ?
         WHERE session_id = ? AND user_id = ? AND status = 'active'`,
      )
      .run(now, distance, score, rawSafeCoins, crystalsEarned, relicsEarned, sessionId, uid);

    if (Number(lockRes.changes) !== 1) {
      return {
        notFound: false as const,
        alreadyClaimed: true,
        coinsAwarded: Number(sess.awarded_coins || 0),
        crystalsAwarded: Number(sess.awarded_crystals || 0),
        relicsAwarded: Number(sess.awarded_relics || 0),
        xpAwarded: 0,
        levelUpBonus: 0,
        scoreAwarded: Number(sess.awarded_score || 0),
        distanceAwarded: Number(sess.awarded_distance || 0),
        isNewBestScore: false,
        isNewBestDistance: false,
        newAchievements: [] as string[],
      };
    }

    const isNewBestScore = score > prevFmt.progress.bestScore;
    const isNewBestDistance = distance > prevFmt.progress.bestDistance;
    const nextBestScore = Math.max(prevFmt.progress.bestScore, score);
    const nextBestDistance = Math.max(prevFmt.progress.bestDistance, distance);
    const nextTotalRuns = prevFmt.progress.totalRuns + 1;
    const nextTotalCoins = prevFmt.progress.totalCoins + rawSafeCoins;
    const nextTotalCrystalsEarned = prevFmt.progress.totalCrystalsEarned + crystalsEarned;
    const nextTotalChests = prevFmt.progress.totalChestsOpened + chestsOpened;
    const nextTotalCaught = prevFmt.progress.totalCaught + (endReason === 'caught' ? 1 : 0);
    let nextCrystals = prevFmt.progress.crystals + crystalsEarned;
    const nextRelics = prevFmt.progress.relics + relicsEarned;

    const xpAwarded = Math.min(280, Math.max(12, Math.round(distance * 0.08 + score * 0.015 + chestsOpened * 10 + relicsEarned * 18)));
    let bonusCoins = 0;

    // Achievement evaluation
    const achSet = new Set(prevFmt.progress.unlockedAchievements);
    const newAchievements: string[] = [];
    const checkAch = (id: string, cond: boolean) => {
      if (cond && !achSet.has(id)) {
        const def = EGGPLANT_ACHIEVEMENTS.find((a) => a.id === id);
        if (def) {
          achSet.add(id);
          newAchievements.push(id);
          bonusCoins += def.rewardCoins;
          nextCrystals += def.rewardCrystals;
        }
      }
    };
    checkAch('first_escape', nextTotalRuns >= 1);
    checkAch('runner_500', nextBestDistance >= 500);
    checkAch('runner_1500', nextBestDistance >= 1500);
    checkAch('score_5000', nextBestScore >= 5000);
    checkAch('coins_1000', nextTotalCoins >= 1000);
    checkAch('chests_10', nextTotalChests >= 10);
    checkAch('relic_3', nextRelics >= 3);
    checkAch('statue_3', prevFmt.progress.statueLevel >= 3);
    checkAch('runs_15', nextTotalRuns >= 15);
    checkAch('crystals_25', nextTotalCrystalsEarned >= 25);

    const nextDailyProg = {
      distance: Number(prevFmt.dailyProgressMap.distance || 0) + distance,
      coins: Number(prevFmt.dailyProgressMap.coins || 0) + rawSafeCoins,
      chests: Number(prevFmt.dailyProgressMap.chests || 0) + chestsOpened,
      crystals: Number(prevFmt.dailyProgressMap.crystals || 0) + crystalsEarned,
      runs: Number(prevFmt.dailyProgressMap.runs || 0) + 1,
    };

    db.prepare(
      `UPDATE eggplant_escape_progress SET
         crystals = ?, relics = ?, best_distance = ?, best_score = ?,
         total_runs = ?, total_coins = ?, total_crystals_earned = ?,
         total_chests_opened = ?, total_caught = ?,
         achievements_json = ?, daily_day_key = ?, daily_progress_json = ?, daily_claimed_json = ?,
         skill_xp = skill_xp + ?, updated_at = ?
       WHERE user_id = ?`,
    ).run(
      nextCrystals,
      nextRelics,
      nextBestDistance,
      nextBestScore,
      nextTotalRuns,
      nextTotalCoins,
      nextTotalCrystalsEarned,
      nextTotalChests,
      nextTotalCaught,
      JSON.stringify(Array.from(achSet)),
      dayKey,
      JSON.stringify(nextDailyProg),
      JSON.stringify(Array.from(prevFmt.dailyClaimedSet)),
      xpAwarded,
      now,
      uid,
    );

    db.prepare(
      `INSERT INTO eggplant_escape_weekly (week_key, user_id, best_score, best_distance, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(week_key, user_id) DO UPDATE SET
         best_score = MAX(eggplant_escape_weekly.best_score, excluded.best_score),
         best_distance = MAX(eggplant_escape_weekly.best_distance, excluded.best_distance),
         updated_at = excluded.updated_at`,
    ).run(weekKey, uid, score, distance, now);

    const totalCoinsToAward = rawSafeCoins + bonusCoins;
    let levelUpBonus = 0;
    if (totalCoinsToAward > 0 || xpAwarded > 0) {
      const reward = awardCoinsAndXp(
        uid,
        totalCoinsToAward,
        xpAwarded,
        'mission',
        `הבריחה ממקדש החצילים · ${distance} מ׳ · ${score.toLocaleString('he-IL')} נק׳`,
        `eggplant_escape_session_${sessionId}`,
        now,
      );
      levelUpBonus = reward.levelUpBonus;
    }

    return {
      notFound: false as const,
      alreadyClaimed: false,
      coinsAwarded: totalCoinsToAward,
      crystalsAwarded: crystalsEarned,
      relicsAwarded: relicsEarned,
      xpAwarded,
      levelUpBonus,
      scoreAwarded: score,
      distanceAwarded: distance,
      isNewBestScore,
      isNewBestDistance,
      newAchievements,
    };
  });

  if (txResult.notFound) {
    res.status(404).json({ error: 'סשן הריצה לא נמצא או שפג תוקפו.' });
    return;
  }

  const updatedRow = db
    .prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?')
    .get(uid) as unknown as EggplantProgressRow;
  const formatted = formatEggplantProgressAndMissions(uid, updatedRow, now);
  res.json({
    ...txResult,
    progress: formatted.progress,
    dailyMissions: formatted.dailyMissions,
    allTimeLeaderboard: getEggplantAllTimeLeaderboard(),
    weeklyLeaderboard: getEggplantWeeklyLeaderboard(formatted.weekKey),
    state: getFullUserState(uid),
  });
});

app.post('/api/minigames/eggplant-escape/upgrade', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const upgradeType = typeof req.body?.upgradeType === 'string' ? req.body.upgradeType.trim() : '';
  const now = Date.now();

  const txRes = withTransaction(() => {
    const row = ensureEggplantProgressRow(uid, now);
    const fmt = formatEggplantProgressAndMissions(uid, row, now);
    const userRow = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number };
    const coins = Number(userRow?.coins || 0);

    if (upgradeType === 'statue') {
      const nextLv = fmt.progress.statueLevel + 1;
      if (nextLv > 5) return { error: 'הפסל כבר ברמה המקסימלית!', status: 400 as const };
      const def = EGGPLANT_STATUE_LEVELS[nextLv - 1];
      if (fmt.progress.relics < def.requiredRelics) {
        return { error: `נדרשים ${def.requiredRelics} חלקי פסל נדירים לשדרוג זה.`, status: 400 as const };
      }
      if (coins < def.costCoins || fmt.progress.crystals < def.costCrystals) {
        return { error: 'אין מספיק מטבעות או קריסטלים לשדרוג הפסל.', status: 400 as const };
      }
      const nextCoins = coins - def.costCoins;
      db.prepare('UPDATE users SET coins = ?, updated_at = ? WHERE uid = ?').run(nextCoins, now, uid);
      db.prepare(
        'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(makeId('tx'), uid, 'shop', -def.costCoins, nextCoins, `שדרוג פסל החציל לרמה ${nextLv}`, `eggplant_statue_${nextLv}`, now);

      const achSet = new Set(fmt.progress.unlockedAchievements);
      let bonusCrystals = 0;
      if (nextLv >= 3 && !achSet.has('statue_3')) {
        achSet.add('statue_3');
        bonusCrystals = 8;
      }
      db.prepare(
        'UPDATE eggplant_escape_progress SET statue_level = ?, crystals = ?, achievements_json = ?, updated_at = ? WHERE user_id = ?',
      ).run(nextLv, fmt.progress.crystals - def.costCrystals + bonusCrystals, JSON.stringify(Array.from(achSet)), now, uid);
      return { ok: true as const };
    }

    const def = EGGPLANT_UPGRADE_MAP.get(upgradeType as any);
    if (!def) return { error: 'סוג שדרוג לא מוכר.', status: 400 as const };
    const currentLv = fmt.progress.upgrades[def.id];
    if (currentLv >= def.maxLevel) return { error: 'שדרוג זה כבר ברמה המקסימלית!', status: 400 as const };
    const cost = getEggplantUpgradeCost(def, currentLv);
    if (coins < cost.coins || fmt.progress.crystals < cost.crystals) {
      return { error: 'אין מספיק מטבעות או קריסטלים לשדרוג זה.', status: 400 as const };
    }
    const nextCoins = coins - cost.coins;
    db.prepare('UPDATE users SET coins = ?, updated_at = ? WHERE uid = ?').run(nextCoins, now, uid);
    db.prepare(
      'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(makeId('tx'), uid, 'shop', -cost.coins, nextCoins, `שדרוג ${def.name} לרמה ${currentLv + 1}`, `eggplant_upg_${def.id}_${currentLv + 1}`, now);

    const nextUpgrades = { ...fmt.progress.upgrades, [def.id]: currentLv + 1 };
    db.prepare(
      'UPDATE eggplant_escape_progress SET upgrades_json = ?, crystals = ?, updated_at = ? WHERE user_id = ?',
    ).run(JSON.stringify(nextUpgrades), fmt.progress.crystals - cost.crystals, now, uid);
    return { ok: true as const };
  });

  if ('error' in txRes) {
    res.status(txRes.status ?? 400).json({ error: txRes.error });
    return;
  }
  const updatedRow = db.prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?').get(uid) as unknown as EggplantProgressRow;
  const formatted = formatEggplantProgressAndMissions(uid, updatedRow, now);
  res.json({ progress: formatted.progress, dailyMissions: formatted.dailyMissions, state: getFullUserState(uid) });
});

app.post('/api/minigames/eggplant-escape/cosmetic', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const cosmeticId = typeof req.body?.cosmeticId === 'string' ? req.body.cosmeticId.trim() : '';
  const def = EGGPLANT_COSMETIC_MAP.get(cosmeticId);
  if (!def) {
    res.status(400).json({ error: 'פריט קוסמטי לא מוכר.' });
    return;
  }
  const now = Date.now();
  const txRes = withTransaction(() => {
    const row = ensureEggplantProgressRow(uid, now);
    const fmt = formatEggplantProgressAndMissions(uid, row, now);
    const unlockedSet = new Set(fmt.progress.unlockedCosmetics);
    if (!unlockedSet.has(def.id)) {
      const userRow = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number };
      const coins = Number(userRow?.coins || 0);
      if (coins < def.costCoins || fmt.progress.crystals < def.costCrystals) {
        return { error: 'אין מספיק מטבעות או קריסטלים לפתיחת הפריט.', status: 400 as const };
      }
      if (def.costCoins > 0) {
        const nextCoins = coins - def.costCoins;
        db.prepare('UPDATE users SET coins = ?, updated_at = ? WHERE uid = ?').run(nextCoins, now, uid);
        db.prepare(
          'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(makeId('tx'), uid, 'shop', -def.costCoins, nextCoins, `פתיחת פריט במקדש החצילים: ${def.name}`, `eggplant_cos_${def.id}`, now);
      }
      unlockedSet.add(def.id);
      db.prepare(
        'UPDATE eggplant_escape_progress SET unlocked_cosmetics_json = ?, crystals = ?, updated_at = ? WHERE user_id = ?',
      ).run(JSON.stringify(Array.from(unlockedSet)), fmt.progress.crystals - def.costCrystals, now, uid);
    }
    const colMap: Record<string, string> = {
      character: 'selected_character',
      hat: 'selected_hat',
      glasses: 'selected_glasses',
      trail: 'selected_trail',
    };
    const col = colMap[def.slot];
    db.prepare(`UPDATE eggplant_escape_progress SET ${col} = ?, updated_at = ? WHERE user_id = ?`).run(def.id, now, uid);
    return { ok: true as const };
  });

  if ('error' in txRes) {
    res.status(txRes.status ?? 400).json({ error: txRes.error });
    return;
  }
  const updatedRow = db.prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?').get(uid) as unknown as EggplantProgressRow;
  const formatted = formatEggplantProgressAndMissions(uid, updatedRow, now);
  res.json({ progress: formatted.progress, state: getFullUserState(uid) });
});

app.post('/api/minigames/eggplant-escape/claim-mission', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const missionId = typeof req.body?.missionId === 'string' ? req.body.missionId.trim() : '';
  const now = Date.now();
  const txRes = withTransaction(() => {
    const row = ensureEggplantProgressRow(uid, now);
    const fmt = formatEggplantProgressAndMissions(uid, row, now);
    const mission = fmt.dailyMissions.find((m) => m.id === missionId);
    if (!mission) return { error: 'משימה יומית לא נמצאה.', status: 404 as const };
    if (!mission.completed) return { error: 'עדיין לא השלמת את המשימה.', status: 400 as const };
    if (mission.claimed) return { error: 'כבר אספת את פרס המשימה.', status: 409 as const };
    fmt.dailyClaimedSet.add(missionId);
    db.prepare(
      'UPDATE eggplant_escape_progress SET crystals = crystals + ?, daily_day_key = ?, daily_claimed_json = ?, updated_at = ? WHERE user_id = ?',
    ).run(mission.rewardCrystals, fmt.dayKey, JSON.stringify(Array.from(fmt.dailyClaimedSet)), now, uid);
    awardCoinsAndXp(
      uid,
      mission.rewardCoins,
      45,
      'mission',
      `משימה יומית במקדש החצילים: ${mission.title}`,
      `eggplant_dm_${fmt.dayKey}_${missionId}`,
      now,
    );
    return { ok: true as const, coins: mission.rewardCoins, crystals: mission.rewardCrystals };
  });
  if ('error' in txRes) {
    res.status(txRes.status ?? 400).json({ error: txRes.error });
    return;
  }
  const updatedRow = db.prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?').get(uid) as unknown as EggplantProgressRow;
  const formatted = formatEggplantProgressAndMissions(uid, updatedRow, now);
  res.json({ progress: formatted.progress, dailyMissions: formatted.dailyMissions, state: getFullUserState(uid) });
});

app.post('/api/minigames/eggplant-escape/claim-weekly', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  const txRes = withTransaction(() => {
    const row = ensureEggplantProgressRow(uid, now);
    const elig = getPrevWeekRewardEligibility(uid, row.claimed_week_key || '', now);
    if (!elig.canClaim || !elig.rank) {
      return { error: 'אין פרס שבועי זמין לאיסוף.', status: 400 as const };
    }
    const reward = WEEKLY_REWARD_TABLE[elig.rank];
    db.prepare(
      'UPDATE eggplant_escape_progress SET claimed_week_key = ?, crystals = crystals + ?, updated_at = ? WHERE user_id = ?',
    ).run(elig.prevWeek, reward.crystals, now, uid);
    awardCoinsAndXp(
      uid,
      reward.coins,
      100,
      'mission',
      `פרס שבועי מקום #${elig.rank} במקדש החצילים (${elig.prevWeek})`,
      `eggplant_weekly_${elig.prevWeek}`,
      now,
    );
    return { ok: true as const, rank: elig.rank, coins: reward.coins, crystals: reward.crystals };
  });
  if ('error' in txRes) {
    res.status(txRes.status ?? 400).json({ error: txRes.error });
    return;
  }
  const updatedRow = db.prepare('SELECT * FROM eggplant_escape_progress WHERE user_id = ?').get(uid) as unknown as EggplantProgressRow;
  const formatted = formatEggplantProgressAndMissions(uid, updatedRow, now);
  res.json({ progress: formatted.progress, state: getFullUserState(uid) });
});

app.get('/api/home/:uid', requireAuth, (req: AuthedRequest, res: Response) => {
  const viewerUid = req.user!.uid;
  const ownerUid = String(req.params.uid || '').trim();
  const row = db
    .prepare('SELECT uid, username, room_theme, home_items_json, home_privacy FROM users WHERE uid = ?')
    .get(ownerUid) as
    | { uid: string; username: string; room_theme?: string; home_items_json?: string; home_privacy?: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'הבית המבוקש לא נמצא.' });
    return;
  }
  const isOwner = row.uid === viewerUid;
  if (!isOwner) {
    const privacy = row.home_privacy || 'everyone';
    if (privacy === 'private') {
      res.status(403).json({ error: `המערה של ${row.username} סגורה למבקרים כרגע (פרטית).` });
      return;
    }
    if (privacy === 'friends') {
      const [userA, userB] = [viewerUid, ownerUid].sort();
      const friendship = db
        .prepare("SELECT id FROM friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
        .get(userA, userB);
      if (!friendship) {
        res.status(403).json({ error: `המערה של ${row.username} פתוחה לחברים מאושרים בלבד.` });
        return;
      }
    }
  }
  let items: PlacedHomeItem[] = DEFAULT_HOME_ITEMS;
  if (row.home_items_json) {
    try {
      const parsed = JSON.parse(row.home_items_json);
      if (Array.isArray(parsed)) items = parsed as PlacedHomeItem[];
    } catch {
      items = DEFAULT_HOME_ITEMS;
    }
  }
  res.json({
    ownerUid: row.uid,
    ownerUsername: row.username,
    roomTheme: row.room_theme || 'cabin_wood',
    items,
    ownerPets: getUserHomePets(ownerUid),
    isOwner,
  });
});

app.post('/api/home/save', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  if (isProtectedSystemUser(req.user)) {
    res.status(403).json({ error: 'לא ניתן לשנות מערה של דמות מערכת.' });
    return;
  }
  const roomTheme = typeof req.body?.roomTheme === 'string' ? req.body.roomTheme : 'cabin_wood';
  if (!HOME_THEME_MAP.has(roomTheme) || !userOwnsCosmeticOrDecor(uid, roomTheme)) {
    res.status(400).json({ error: 'עיצוב החדר שנבחר אינו בבעלותך.' });
    return;
  }
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length > 30) {
    res.status(400).json({ error: 'ניתן להציב עד 30 רהיטים במערה.' });
    return;
  }
  try {
    let sanitized: PlacedHomeItem[] = [];
    withTransaction(() => {
      const ownedQuantities = getOwnedCosmeticsQuantities(uid);
      const usedCounts = new Map<string, number>();
      const seenUids = new Set<string>();
      const nextItems: PlacedHomeItem[] = [];
      for (const it of rawItems) {
        if (!it || typeof it.itemId !== 'string') continue;
        const decor = HOME_DECOR_MAP.get(it.itemId);
        if (!decor) {
          throw new Error('אחד הרהיטים שנבחרו אינו קיים בקטלוג.');
        }
        const ownedQty = decor.freeStarter
          ? Math.max(1, ownedQuantities[it.itemId] || 0)
          : (ownedQuantities[it.itemId] || 0);
        if (ownedQty <= 0) {
          throw new Error(`הרהיט "${decor.name}" אינו נמצא במלאי שלך.`);
        }
        const nextCount = (usedCounts.get(it.itemId) || 0) + 1;
        if (nextCount > ownedQty) {
          throw new Error(
            `אין לך מספיק עותקים של "${decor.name}" במלאי (בבעלותך ${ownedQty}).`,
          );
        }
        usedCounts.set(it.itemId, nextCount);
        const x = Math.max(6, Math.min(94, Number(it.x) || 50));
        const y = Math.max(24, Math.min(94, Number(it.y) || 74));
        const rawUid = typeof it.uid === 'string' && it.uid.length > 0 && it.uid.length < 40 ? it.uid : '';
        const finalUid = rawUid && !seenUids.has(rawUid) ? rawUid : makeId('hm');
        seenUids.add(finalUid);
        nextItems.push({
          uid: finalUid,
          itemId: it.itemId,
          x: Number(x.toFixed(1)),
          y: Number(y.toFixed(1)),
        });
      }
      sanitized = nextItems;
      db.prepare('UPDATE users SET room_theme = ?, home_items_json = ?, updated_at = ? WHERE uid = ?').run(
        roomTheme,
        JSON.stringify(sanitized),
        Date.now(),
        uid,
      );
    });
    worldEngine.notifyHomeUpdated(uid, roomTheme, sanitized);
    res.json({ roomTheme, items: sanitized, state: getFullUserState(uid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'שגיאה בשמירת המערה.' });
  }
});

/* ==================== PET SYSTEM ==================== */

app.get('/api/pets/catalog', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({ pets: getCatalogPets(false) });
});

app.post('/api/pets/buy', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const petId = typeof req.body?.petId === 'string' ? req.body.petId.trim() : '';
  const activateNow = Boolean(req.body?.activateNow);
  if (!petId) {
    res.status(400).json({ error: 'חסר מזהה חיית מחמד.' });
    return;
  }

  const catalogRow = db.prepare('SELECT * FROM catalog_pets WHERE id = ? AND active = 1').get(petId) as Record<string, unknown> | undefined;
  if (!catalogRow) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה או שאינה זמינה לרכישה.' });
    return;
  }
  const catalogPet = mapCatalogPetRow(catalogRow);

  if (!catalogPet.allowDuplicates) {
    const existing = db.prepare('SELECT id FROM user_pets WHERE user_id = ? AND pet_id = ? LIMIT 1').get(uid, petId);
    if (existing) {
      res.status(409).json({ error: 'כבר יש לך את חיית המחמד הזו באוסף.' });
      return;
    }
  }

  const customName = sanitizePetName(req.body?.customName) || catalogPet.name;
  const now = Date.now();
  let instanceId = '';
  let status: 'following' | 'home' = 'home';

  try {
    db.exec('BEGIN IMMEDIATE');
    const userRow = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number } | undefined;
    if (!userRow) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'החשבון לא נמצא.' });
      return;
    }
    const currentCoins = Number(userRow.coins || 0);
    if (currentCoins < catalogPet.price) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: `אין מספיק מטבעות. נדרשים ${catalogPet.price} מטבעות.` });
      return;
    }
    const nextCoins = currentCoins - catalogPet.price;
    db.prepare('UPDATE users SET coins = ?, total_spent = total_spent + ?, updated_at = ? WHERE uid = ?').run(
      nextCoins,
      catalogPet.price,
      now,
      uid,
    );

    const hasActive = Boolean(
      db.prepare("SELECT id FROM user_pets WHERE user_id = ? AND status = 'following' LIMIT 1").get(uid),
    );
    if (activateNow || !hasActive) {
      db.prepare("UPDATE user_pets SET status = 'home', updated_at = ? WHERE user_id = ? AND status = 'following'").run(now, uid);
      status = 'following';
    } else {
      status = 'home';
    }

    instanceId = makeId('upet');
    db.prepare(
      `INSERT INTO user_pets (
        id, user_id, pet_id, custom_name, status, hunger, happiness, feed_count, last_fed_at, home_x, home_y, acquired_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 100, 100, 0, NULL, ?, ?, ?, ?)`,
    ).run(
      instanceId,
      uid,
      catalogPet.id,
      customName,
      status,
      Number((32 + Math.random() * 36).toFixed(1)),
      Number((62 + Math.random() * 12).toFixed(1)),
      now,
      now,
    );

    db.prepare(
      'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(makeId('tx'), uid, 'pet', -catalogPet.price, nextCoins, `רכישת חיית מחמד: ${catalogPet.name}`, catalogPet.id, now);

    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    console.error('[pet/buy] failed', err);
    res.status(500).json({ error: 'שגיאה ברכישת חיית המחמד.' });
    return;
  }

  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  const pet = getUserPetByInstanceId(uid, instanceId);
  res.json({ pet, state: getFullUserState(uid) });
});

app.post('/api/pets/:instanceId/activate', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const now = Date.now();
  try {
    db.exec('BEGIN IMMEDIATE');
    db.prepare("UPDATE user_pets SET status = 'home', updated_at = ? WHERE user_id = ? AND status = 'following' AND id != ?").run(
      now,
      uid,
      instanceId,
    );
    db.prepare("UPDATE user_pets SET status = 'following', updated_at = ? WHERE id = ? AND user_id = ?").run(
      now,
      instanceId,
      uid,
    );
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    console.error('[pet/activate] failed', err);
    res.status(500).json({ error: 'שגיאה בהפעלת חיית המחמד.' });
    return;
  }

  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  res.json({ pet: getUserPetByInstanceId(uid, instanceId), state: getFullUserState(uid) });
});

app.post('/api/pets/:instanceId/send-home', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const now = Date.now();
  db.prepare("UPDATE user_pets SET status = 'home', updated_at = ? WHERE id = ? AND user_id = ?").run(now, instanceId, uid);
  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  res.json({ pet: getUserPetByInstanceId(uid, instanceId), state: getFullUserState(uid) });
});

app.post('/api/pets/:instanceId/rename', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const customName = sanitizePetName(req.body?.customName);
  if (customName.length < 1) {
    res.status(400).json({ error: 'יש להזין שם תקין לחיית המחמד.' });
    return;
  }
  db.prepare('UPDATE user_pets SET custom_name = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    customName,
    Date.now(),
    instanceId,
    uid,
  );
  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  res.json({ pet: getUserPetByInstanceId(uid, instanceId), state: getFullUserState(uid) });
});

app.post('/api/pets/food/buy', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const foodId = typeof req.body?.foodId === 'string' ? req.body.foodId.trim() : '';
  const qty = Math.max(1, Math.min(20, Math.floor(Number(req.body?.quantity || 1))));
  const def = PET_FOOD_MAP.get(foodId);
  if (!def) {
    res.status(404).json({ error: 'המזון המבוקש לא נמצא.' });
    return;
  }
  const totalCost = def.price * qty;
  const now = Date.now();
  try {
    db.exec('BEGIN IMMEDIATE');
    const uRow = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number } | undefined;
    const currentCoins = Number(uRow?.coins || 0);
    if (currentCoins < totalCost) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: `אין מספיק מטבעות. נדרשים ${totalCost} מטבעות.` });
      return;
    }
    const nextCoins = currentCoins - totalCost;
    db.prepare('UPDATE users SET coins = ?, total_spent = total_spent + ?, updated_at = ? WHERE uid = ?').run(
      nextCoins,
      totalCost,
      now,
      uid,
    );
    db.prepare(
      `INSERT INTO user_pet_food (user_id, food_id, quantity, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, food_id) DO UPDATE SET quantity = quantity + excluded.quantity, updated_at = excluded.updated_at`,
    ).run(uid, def.id, qty, now);
    db.prepare(
      'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(makeId('tx'), uid, 'pet_feed', -totalCost, nextCoins, `קניית מזון לחיות: ${def.name} ×${qty}`, def.id, now);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    console.error('[pet/food/buy] failed', err);
    res.status(500).json({ error: 'שגיאה בקניית המזון.' });
    return;
  }
  res.json({ ok: true, foodId: def.id, quantity: qty, totalCost, state: getFullUserState(uid) });
});

app.post('/api/pets/:instanceId/feed', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const foodId = typeof req.body?.foodId === 'string' ? req.body.foodId.trim() : '';
  const now = Date.now();

  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }

  // Inventory food path (atomic decrement AFTER verification)
  if (foodId) {
    const foodDef = PET_FOOD_MAP.get(foodId);
    if (!foodDef) {
      res.status(404).json({ error: 'פריט המזון לא נמצא במלאי.' });
      return;
    }
    try {
      db.exec('BEGIN IMMEDIATE');
      const dec = db
        .prepare(
          'UPDATE user_pet_food SET quantity = quantity - 1, updated_at = ? WHERE user_id = ? AND food_id = ? AND quantity >= 1',
        )
        .run(now, uid, foodDef.id);
      if (dec.changes !== 1) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: `אין מספיק "${foodDef.name}" במלאי שלך.`, outOfFood: true, foodId: foodDef.id });
        return;
      }
      const nextHunger = Math.min(100, Math.round(existing.hunger + foodDef.hungerRestore));
      const nextHappiness = Math.min(100, Math.round(existing.happiness + foodDef.happinessBoost));
      const nextEnergy = Math.min(100, Math.round((existing.energy ?? 90) + foodDef.energyRestore));
      const nextHealth = Math.min(100, Math.round((existing.health ?? 100) + foodDef.healthBoost));
      db.prepare(
        `UPDATE user_pets
         SET hunger = ?, happiness = ?, energy = ?, health = ?, last_energy_at = ?, feed_count = feed_count + 1, last_fed_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      ).run(nextHunger, nextHappiness, nextEnergy, nextHealth, now, now, now, instanceId, uid);
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* ignore */ }
      console.error('[pet/feed-item] failed', err);
      res.status(500).json({ error: 'שגיאה בהאכלת חיית המחמד.' });
      return;
    }
    const friendshipResult = awardPetFriendship(uid, instanceId, foodDef.friendshipPoints, undefined, now);
    worldEngine.refreshPlayerAvatar(uid);
    worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
    worldEngine.notifyPetFed(uid, instanceId);
    res.json({
      pet: getUserPetByInstanceId(uid, instanceId),
      cost: 0,
      foodUsed: foodDef,
      friendship: friendshipResult,
      state: getFullUserState(uid),
    });
    return;
  }

  // Legacy coin-feed fallback (preserved for backwards compatibility)
  try {
    db.exec('BEGIN IMMEDIATE');
    const uRow = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number } | undefined;
    const currentCoins = Number(uRow?.coins || 0);
    if (currentCoins < PET_FEED_COST_COINS) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: `אין מספיק מטבעות להאכלה (עלות: ${PET_FEED_COST_COINS} מטבעות).` });
      return;
    }
    const nextCoins = currentCoins - PET_FEED_COST_COINS;
    db.prepare('UPDATE users SET coins = ?, total_spent = total_spent + ?, updated_at = ? WHERE uid = ?').run(
      nextCoins,
      PET_FEED_COST_COINS,
      now,
      uid,
    );
    const nextHappiness = Math.min(100, Math.round(existing.happiness + 20));
    const nextEnergy = Math.min(100, Math.round((existing.energy ?? 90) + 18));
    const nextHealth = Math.min(100, Math.round((existing.health ?? 100) + 10));
    db.prepare(
      `UPDATE user_pets
       SET hunger = 100, happiness = ?, energy = ?, health = ?, last_energy_at = ?, feed_count = feed_count + 1, last_fed_at = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
    ).run(nextHappiness, nextEnergy, nextHealth, now, now, now, instanceId, uid);
    db.prepare(
      'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(makeId('tx'), uid, 'pet_feed', -PET_FEED_COST_COINS, nextCoins, `האכלת חיית מחמד: ${existing.customName}`, instanceId, now);
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    console.error('[pet/feed] failed', err);
    res.status(500).json({ error: 'שגיאה בהאכלת חיית המחמד.' });
    return;
  }

  const cfg = getPetFriendshipConfig();
  const friendshipResult = awardPetFriendship(uid, instanceId, cfg.feedPoints, undefined, now);

  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  worldEngine.notifyPetFed(uid, instanceId);
  res.json({
    pet: getUserPetByInstanceId(uid, instanceId),
    cost: PET_FEED_COST_COINS,
    friendship: friendshipResult,
    state: getFullUserState(uid),
  });
});

const VALID_PET_TOYS = new Set(['ball', 'feather', 'rope', 'frisbee']);

app.post('/api/pets/:instanceId/play', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const rawToy = typeof req.body?.toyId === 'string' ? req.body.toyId.trim() : 'ball';
  const toyId = VALID_PET_TOYS.has(rawToy) ? rawToy : 'ball';
  const rawScore = Number(req.body?.score);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(5, Math.round(rawScore))) : 3;
  const now = Date.now();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const cfg = getPetFriendshipConfig();

  const bonusPoints = Math.min(15, score * 3);
  const happinessBoost = Math.min(24, 10 + score * 2);
  const energyCost = -Math.max(5, Math.min(12, 6 + Math.floor(score / 2)));
  const friendshipResult = awardPetFriendship(
    uid,
    instanceId,
    cfg.playPoints + bonusPoints,
    {
      happinessBoost,
      energyDelta: energyCost,
      healthDelta: 2,
      touchColumn: 'last_play_at',
      incrementColumn: 'play_count',
    },
    now,
  );
  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  worldEngine.notifyPetFed(uid, instanceId);
  res.json({
    pet: getUserPetByInstanceId(uid, instanceId),
    toyId,
    bonusPoints,
    friendship: friendshipResult,
    cooldownSec: 0,
    state: getFullUserState(uid),
  });
});

app.post('/api/pets/:instanceId/interact', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const now = Date.now();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const cfg = getPetFriendshipConfig();

  const friendshipResult = awardPetFriendship(
    uid,
    instanceId,
    cfg.interactPoints,
    {
      happinessBoost: 10,
      energyDelta: 4,
      healthDelta: 3,
      touchColumn: 'last_interact_at',
      incrementColumn: 'interact_count',
    },
    now,
  );
  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  worldEngine.notifyPetFed(uid, instanceId);
  res.json({
    pet: getUserPetByInstanceId(uid, instanceId),
    friendship: friendshipResult,
    cooldownSec: 0,
    state: getFullUserState(uid),
  });
});

const PET_REST_COOLDOWN_MS = 25 * 1000;

app.post('/api/pets/:instanceId/rest', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const instanceId = String(req.params.instanceId || '').trim();
  const now = Date.now();
  const existing = getUserPetByInstanceId(uid, instanceId);
  if (!existing) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה בבעלותך.' });
    return;
  }
  const lastRestAt = existing.lastRestAt ?? 0;
  if (lastRestAt > 0 && now - lastRestAt < PET_REST_COOLDOWN_MS) {
    const remainingSec = Math.ceil((PET_REST_COOLDOWN_MS - (now - lastRestAt)) / 1000);
    res.status(429).json({
      error: `החיה נחה ממש עכשיו! אפשר לנוח שוב בעוד ${remainingSec} שניות.`,
      cooldownMs: PET_REST_COOLDOWN_MS - (now - lastRestAt),
    });
    return;
  }
  const prevEnergy = existing.energy ?? 85;
  const prevHealth = existing.health ?? 95;
  const nextEnergy = Math.min(100, prevEnergy + 36);
  const nextHealth = Math.min(100, prevHealth + 12);
  db.prepare(
    `UPDATE user_pets
     SET energy = ?, health = ?, last_energy_at = ?, last_rest_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(nextEnergy, nextHealth, now, now, now, instanceId, uid);

  worldEngine.refreshPlayerAvatar(uid);
  worldEngine.notifyHomePetsUpdated(uid, getUserHomePets(uid));
  res.json({
    pet: getUserPetByInstanceId(uid, instanceId),
    energyRestored: nextEnergy - prevEnergy,
    healthRestored: nextHealth - prevHealth,
    state: getFullUserState(uid),
  });
});

/* ==================== ADMIN PET MANAGEMENT ==================== */

app.get('/api/admin/pets', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  const pets = getCatalogPets(true).map((p) => ({
    ...p,
    ownerCount: getPetOwnerCount(p.id),
  }));
  res.json({ pets });
});

app.get('/api/admin/pet-assets', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  const allowedExt = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
  const petsByUrl = new Map<string, string[]>();
  for (const p of getCatalogPets(true)) {
    const list = petsByUrl.get(p.imageUrl) || [];
    list.push(p.name);
    petsByUrl.set(p.imageUrl, list);
  }

  const dirs: Array<{ source: 'pets' | 'aistudio'; dir: string; urlPrefix: string }> = [
    {
      source: 'pets',
      dir: path.resolve(process.cwd(), 'public', 'images', 'pets'),
      urlPrefix: '/images/pets/',
    },
    {
      source: 'aistudio',
      dir: path.resolve(process.cwd(), 'public', 'assets', 'aistudio'),
      urlPrefix: '/assets/aistudio/',
    },
  ];

  const assets: Array<{
    url: string;
    filename: string;
    source: 'pets' | 'aistudio';
    usedByPetNames: string[];
  }> = [];

  for (const entry of dirs) {
    if (!fs.existsSync(entry.dir)) continue;
    let names: string[] = [];
    try {
      names = fs.readdirSync(entry.dir);
    } catch {
      continue;
    }
    for (const filename of names) {
      if (filename.startsWith('.')) continue;
      const ext = path.extname(filename).toLowerCase();
      if (!allowedExt.has(ext)) continue;
      const url = `${entry.urlPrefix}${filename}`;
      assets.push({
        url,
        filename,
        source: entry.source,
        usedByPetNames: petsByUrl.get(url) || [],
      });
    }
  }

  // Sort assets currently used by pets first, then pets/ folder, then filename
  assets.sort((a, b) => {
    const aUsed = a.usedByPetNames.length > 0 ? 0 : 1;
    const bUsed = b.usedByPetNames.length > 0 ? 0 : 1;
    if (aUsed !== bUsed) return aUsed - bUsed;
    if (a.source !== b.source) return a.source === 'pets' ? -1 : 1;
    return a.filename.localeCompare(b.filename);
  });

  res.json({ assets });
});

app.post('/api/admin/pets', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const body = req.body || {};
  const rawId = typeof body.id === 'string' ? body.id.trim() : '';
  const id = rawId
    ? rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : `pet_${crypto.randomBytes(4).toString('hex')}`;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 320) : '';
  const price = Math.max(0, Math.round(Number(body.price) || 0));
  const rarity = normalizePetRarity(body.rarity);
  const moveStyle = normalizePetMoveStyle(body.moveStyle);
  const allowDuplicates = body.allowDuplicates ? 1 : 0;
  const active = body.active === false ? 0 : 1;
  const imageUrlRaw = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

  if (!id || !name) {
    res.status(400).json({ error: 'חובה להזין שם לחיית המחמד.' });
    return;
  }
  const safeImageUrl = validateSafeImageUrl(imageUrlRaw);
  if (!safeImageUrl) {
    res.status(400).json({ error: 'חובה להעלות או להזין כתובת תמונה תקינה לחיית המחמד.' });
    return;
  }

  const clampStat = (v: unknown, fb = 50) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(1, Math.min(100, n)) : fb;
  };
  const baseStatPower = clampStat(body.baseStatPower, 50);
  const baseStatCharm = clampStat(body.baseStatCharm, 50);
  const baseStatEnergy = clampStat(body.baseStatEnergy, 50);
  const friendshipXpPerLevel = Math.max(20, Math.min(2000, Math.round(Number(body.friendshipXpPerLevel) || 100)));
  const friendshipMaxLevel = Math.max(2, Math.min(50, Math.round(Number(body.friendshipMaxLevel) || 10)));

  const beforePetState = captureAuthoritativeDbState();
  const now = Date.now();
  const exists = db.prepare('SELECT id FROM catalog_pets WHERE id = ?').get(id);
  if (exists) {
    db.prepare(
      `UPDATE catalog_pets SET
        name = ?, description = ?, image_url = ?, price = ?, rarity = ?,
        move_style = ?, allow_duplicates = ?, active = ?,
        base_stat_power = ?, base_stat_charm = ?, base_stat_energy = ?,
        friendship_xp_per_level = ?, friendship_max_level = ?,
        updated_at = ?
      WHERE id = ?`,
    ).run(
      name,
      description,
      safeImageUrl,
      price,
      rarity,
      moveStyle,
      allowDuplicates,
      active,
      baseStatPower,
      baseStatCharm,
      baseStatEnergy,
      friendshipXpPerLevel,
      friendshipMaxLevel,
      now,
      id,
    );
  } else {
    db.prepare(
      `INSERT INTO catalog_pets (
        id, name, description, image_url, price, rarity, move_style, allow_duplicates, active,
        base_stat_power, base_stat_charm, base_stat_energy,
        friendship_xp_per_level, friendship_max_level,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      description,
      safeImageUrl,
      price,
      rarity,
      moveStyle,
      allowDuplicates,
      active,
      baseStatPower,
      baseStatCharm,
      baseStatEnergy,
      friendshipXpPerLevel,
      friendshipMaxLevel,
      now,
      now,
    );
  }

  tryRecordAdminChange(beforePetState, req, 'api/admin/pets');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  const pets = getCatalogPets(true).map((p) => ({ ...p, ownerCount: getPetOwnerCount(p.id) }));
  const savedPet = pets.find((p) => p.id === id) || pets[0];
  res.json({ pet: savedPet, pets, catalog });
});

app.get('/api/admin/pet-friendship-config', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json({ config: getPetFriendshipConfig() });
});

app.put('/api/admin/pet-friendship-config', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const beforeFcState = captureAuthoritativeDbState();
  const saved = savePetFriendshipConfig(req.body || {});
  tryRecordAdminChange(beforeFcState, req, 'api/admin/pet-friendship-config');
  res.json({ config: saved });
});

app.patch('/api/admin/pets/:id/active', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const active = req.body?.active ? 1 : 0;
  const exists = db.prepare('SELECT id FROM catalog_pets WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה.' });
    return;
  }
  const beforePetActiveState = captureAuthoritativeDbState();
  db.prepare('UPDATE catalog_pets SET active = ?, updated_at = ? WHERE id = ?').run(active, Date.now(), id);
  tryRecordAdminChange(beforePetActiveState, req, 'api/admin/pets:active');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  const pets = getCatalogPets(true).map((p) => ({ ...p, ownerCount: getPetOwnerCount(p.id) }));
  res.json({ ok: true, id, active: Boolean(active), pets, catalog });
});

app.delete('/api/admin/pets/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id || '').trim();
  const exists = db.prepare('SELECT id FROM catalog_pets WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: 'חיית המחמד לא נמצאה.' });
    return;
  }
  const beforeDeletePetState = captureAuthoritativeDbState();
  const ownerCount = getPetOwnerCount(id);
  let action: 'archived' | 'deleted' = 'deleted';
  const candidateUrls = new Set<string>();
  if (ownerCount > 0) {
    db.prepare('UPDATE catalog_pets SET active = 0, updated_at = ? WHERE id = ?').run(Date.now(), id);
    action = 'archived';
  } else {
    const prevPet = db.prepare('SELECT image_url FROM catalog_pets WHERE id = ?').get(id) as
      | { image_url?: string }
      | undefined;
    collectCandidateImageUrl(candidateUrls, prevPet?.image_url);
    withTransaction(() => {
      db.prepare('DELETE FROM catalog_pets WHERE id = ?').run(id);
      db.prepare(
        'INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at) VALUES (?, ?, ?)',
      ).run('pet', id, Date.now());
      pruneCatalogLayoutsByDeletedIds({ pets: [id] });
    });
    cleanupOrphanedPublicImages(candidateUrls);
  }
  tryRecordAdminChange(beforeDeletePetState, req, action === 'archived' ? 'api/admin/pets:archive' : 'api/admin/pets:delete');
  const catalog = getCatalogPayload();
  multiplayerHub.broadcastAll('catalog:updated', { catalog });
  const pets = getCatalogPets(true).map((p) => ({ ...p, ownerCount: getPetOwnerCount(p.id) }));
  res.json({ ok: true, action, id, ownerCount, pets, catalog });
});

function awardCoinsAndXp(
  uid: string,
  coinsGain: number,
  xpGain: number,
  txType: string,
  description: string,
  refId: string,
  now: number,
): { coinsEarned: number; xpEarned: number; levelUpBonus: number; newLevel: number } {
  const u = db.prepare('SELECT coins, xp, level FROM users WHERE uid = ?').get(uid) as {
    coins: number;
    xp: number;
    level: number;
  };
  let nextCoins = Number(u.coins) + coinsGain;
  let level = Number(u.level || 1);
  let xp = Number(u.xp || 0) + xpGain;
  let levelUpBonus = 0;
  while (xp >= level * 150) {
    xp -= level * 150;
    level += 1;
    levelUpBonus += level * 100;
  }
  nextCoins += levelUpBonus;

  db.prepare(
    'UPDATE users SET coins = ?, total_earned = total_earned + ?, xp = ?, level = ?, updated_at = ? WHERE uid = ?',
  ).run(nextCoins, coinsGain + levelUpBonus, xp, level, now, uid);

  db.prepare(
    'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(makeId('tx'), uid, txType, coinsGain, nextCoins - levelUpBonus, description, refId, now);

  if (levelUpBonus > 0) {
    db.prepare(
      'INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(makeId('lvl'), uid, 'level_up', levelUpBonus, nextCoins, `עלייה לרמה ${level}! בונוס התקדמות`, `level_${level}`, now);
  }
  return { coinsEarned: coinsGain, xpEarned: xpGain, levelUpBonus, newLevel: level };
}

function claimIslandCollectible(uid: string, islandId: string) {
  const def = ISLAND_COLLECTIBLE_MAP.get(islandId);
  if (!def) {
    throw new Error('אי לא תקין לאיסוף אוצר.');
  }
  const now = Date.now();
  return withTransaction(() => {
    const existing = db
      .prepare('SELECT last_claimed_at FROM island_rewards WHERE user_id = ? AND island_id = ?')
      .get(uid, islandId) as { last_claimed_at: number } | undefined;
    let lastMs = existing ? Number(existing.last_claimed_at) : 0;
    if (islandId === 'island' && !lastMs) {
      const uRow = db.prepare('SELECT last_island_claim_ms FROM users WHERE uid = ?').get(uid) as {
        last_island_claim_ms: number | null;
      };
      if (uRow?.last_island_claim_ms) lastMs = Number(uRow.last_island_claim_ms);
    }
    if (lastMs && now - lastMs < def.cooldownMs) {
      const mins = Math.ceil((def.cooldownMs - (now - lastMs)) / 60000);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      throw new Error(`האוצר ב${def.name} יתחדש בעוד ${h > 0 ? `${h} שעות ו-` : ''}${m} דקות.`);
    }
    const reward = def.minCoins + crypto.randomInt(0, def.maxCoins - def.minCoins + 1);
    db.prepare(`
      INSERT INTO island_rewards (user_id, island_id, last_claimed_at)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, island_id) DO UPDATE SET last_claimed_at = excluded.last_claimed_at
    `).run(uid, islandId, now);
    if (islandId === 'island') {
      db.prepare('UPDATE users SET last_island_claim_ms = ? WHERE uid = ?').run(now, uid);
    }
    const awarded = awardCoinsAndXp(uid, reward, def.xp, 'daily', def.name, `island_${islandId}`, now);
    return { amount: reward, xp: def.xp, islandName: def.name, ...awarded };
  });
}

app.post('/api/island/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  try {
    const result = claimIslandCollectible(req.user!.uid, 'island');
    res.json({ ...result, state: getFullUserState(req.user!.uid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'לא ניתן לאסוף את האוצר כרגע.' });
  }
});

app.post('/api/islands/claim', requireAuth, (req: AuthedRequest, res: Response) => {
  const islandId = typeof req.body?.islandId === 'string' ? req.body.islandId.trim() : '';
  try {
    const result = claimIslandCollectible(req.user!.uid, islandId);
    res.json({ ...result, state: getFullUserState(req.user!.uid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'לא ניתן לאסוף את האוצר כרגע.' });
  }
});

app.post('/api/islands/discover', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const secretId = typeof req.body?.secretId === 'string' ? req.body.secretId.trim() : '';
  const def = ISLAND_SECRET_MAP.get(secretId);
  if (!def) {
    res.status(404).json({ error: 'הסוד לא נמצא.' });
    return;
  }
  const now = Date.now();
  try {
    const result = withTransaction(() => {
      const exists = db
        .prepare('SELECT secret_id FROM island_secrets WHERE user_id = ? AND secret_id = ?')
        .get(uid, secretId);
      if (exists) {
        return { alreadyDiscovered: true, secretName: def.name, coinsEarned: 0, xpEarned: 0, levelUpBonus: 0 };
      }
      db.prepare('INSERT INTO island_secrets (user_id, secret_id, discovered_at) VALUES (?, ?, ?)').run(
        uid,
        secretId,
        now,
      );
      const awarded = awardCoinsAndXp(
        uid,
        def.rewardCoins,
        def.rewardXp,
        'mission',
        `גילוי סוד: ${def.name}`,
        secretId,
        now,
      );
      return { alreadyDiscovered: false, secretName: def.name, ...awarded };
    });
    res.json({ ...result, state: getFullUserState(uid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'שגיאה ברישום הסוד.' });
  }
});

app.post('/api/islands/claim-master', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const now = Date.now();
  try {
    const result = withTransaction(() => {
      const claimed = db
        .prepare('SELECT claim_id FROM user_special_claims WHERE user_id = ? AND claim_id = ?')
        .get(uid, MASTER_EXPLORER_MISSION.id);
      if (claimed) {
        throw new Error('כבר קיבלת את פרס שליט חמשת האיים הנסתרים!');
      }
      const rows = db
        .prepare('SELECT secret_id FROM island_secrets WHERE user_id = ?')
        .all(uid) as Array<{ secret_id: string }>;
      const found = new Set(rows.map((r) => String(r.secret_id)));
      const missing = ISLAND_SECRETS.filter((s) => !found.has(s.id));
      if (missing.length > 0) {
        throw new Error(`חסרים עוד ${missing.length} סודות חבויים באיים כדי להשלים את המשימה.`);
      }
      db.prepare('INSERT INTO user_special_claims (user_id, claim_id, claimed_at) VALUES (?, ?, ?)').run(
        uid,
        MASTER_EXPLORER_MISSION.id,
        now,
      );
      const awarded = awardCoinsAndXp(
        uid,
        MASTER_EXPLORER_MISSION.rewardCoins,
        MASTER_EXPLORER_MISSION.rewardXp,
        'mission',
        `משימה מיוחדת: ${MASTER_EXPLORER_MISSION.title}`,
        MASTER_EXPLORER_MISSION.id,
        now,
      );
      return { title: MASTER_EXPLORER_MISSION.title, ...awarded };
    });
    res.json({ ...result, state: getFullUserState(uid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'לא ניתן לממש את המשימה כרגע.' });
  }
});

app.get('/api/messages/:friendUid', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const friendUid = String(req.params.friendUid || '').trim();
  if (!friendUid || friendUid === uid) {
    res.json({ messages: [] });
    return;
  }
  const rows = db
    .prepare(
      `SELECT id, sender_uid, recipient_uid, body, read, created_at
       FROM direct_messages
       WHERE (sender_uid = ? AND recipient_uid = ?) OR (sender_uid = ? AND recipient_uid = ?)
       ORDER BY created_at ASC LIMIT 80`,
    )
    .all(uid, friendUid, friendUid, uid) as Array<Record<string, unknown>>;
  db.prepare('UPDATE direct_messages SET read = 1 WHERE recipient_uid = ? AND sender_uid = ? AND read = 0').run(
    uid,
    friendUid,
  );
  res.json({
    messages: rows.map((r) => ({
      id: String(r.id),
      senderUid: String(r.sender_uid),
      recipientUid: String(r.recipient_uid),
      body: String(r.body),
      read: Boolean(r.read),
      createdAt: Number(r.created_at),
    })),
  });
});

app.post('/api/messages/send', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.user!.uid;
  const recipientUid = typeof req.body?.recipientUid === 'string' ? req.body.recipientUid.trim() : '';
  if (!recipientUid || recipientUid === uid) {
    res.status(400).json({ error: 'נמען לא תקין.' });
    return;
  }
  if (!checkRateLimit(`dm:${uid}`, 20, 60_000)) {
    res.status(429).json({ error: 'שולח הודעות מהר מדי. המתן רגע.' });
    return;
  }
  const check = sanitizeChatMessage(req.body?.body);
  if (!check.ok || !check.text) {
    res.status(400).json({ error: check.error || 'הודעה לא תקינה.' });
    return;
  }
  const recipient = db.prepare('SELECT uid FROM users WHERE uid = ?').get(recipientUid);
  if (!recipient) {
    res.status(404).json({ error: 'השחקן לא נמצא.' });
    return;
  }
  if (isBlockedEitherWay(uid, recipientUid)) {
    res.status(403).json({ error: 'לא ניתן לשלוח הודעה לשחקן זה.' });
    return;
  }
  const id = makeId('dm');
  const now = Date.now();
  db.prepare(
    'INSERT INTO direct_messages (id, sender_uid, recipient_uid, body, read, created_at) VALUES (?, ?, ?, ?, 0, ?)',
  ).run(id, uid, recipientUid, check.text, now);
  const message = { id, senderUid: uid, recipientUid, body: check.text, read: false, createdAt: now };
  multiplayerHub.sendToUser(recipientUid, 'dm:incoming', {
    message,
    senderUsername: req.user!.username,
  });
  res.json({ message });
});

// ---------- VITE / STATIC HOSTING ----------
async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const httpServer = http.createServer(app);
  attachWebSocketServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GAMEZONE server + WebSocket running on http://localhost:${PORT}`);
  });
}

void start();
