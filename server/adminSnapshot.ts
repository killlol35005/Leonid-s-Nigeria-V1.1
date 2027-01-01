import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, withTransaction } from './db';
import {
  DEFAULT_PET_FRIENDSHIP_CONFIG,
  type PetFriendshipConfig,
} from '../src/types';
import {
  cloneCatalogLayouts,
  DEFAULT_CATALOG_LAYOUTS,
  normalizeCatalogLayouts,
  pruneIdsFromCatalogLayout,
  type CatalogLayoutsConfig,
} from '../src/lib/catalogLayouts';

export const ADMIN_SNAPSHOT_RELATIVE_PATH = 'src/data/adminCatalogSnapshot.json';
export const ADMIN_SNAPSHOT_FILE_PATH = path.resolve(
  process.cwd(),
  'src',
  'data',
  'adminCatalogSnapshot.json',
);
const SNAPSHOT_HASH_KEY = 'applied_admin_snapshot_hash';
export const SNAPSHOT_SCHEMA_VERSION = 3;
export const STAGED_IMAGES_DIR = path.resolve(process.cwd(), 'data', 'admin_sync', 'staged_images');

export type DeletedCatalogItemType = 'item' | 'card' | 'pack' | 'pet';

export interface SnapshotDeletedItem {
  type: DeletedCatalogItemType;
  id: string;
  deletedAt: number;
}

export interface SnapshotCard {
  id: string;
  name: string;
  rarity: string;
  coinValue: number;
  description: string;
  imageUrl: string;
  element: string;
  power: number;
  active: boolean;
  archivedAt?: number | null;
}

export interface SnapshotPack {
  id: string;
  name: string;
  description: string;
  tier: string;
  price: number;
  cardCount: number;
  accentColor: string;
  oddsCommon: number;
  oddsRare: number;
  oddsEpic: number;
  oddsLegendary: number;
  imageUrl: string;
  tornImageUrl: string;
  cardPool: string[];
  isSpecialOffer: boolean;
  originalPrice: number | null;
  badgeText: string;
  active: boolean;
  archivedAt?: number | null;
}

export interface SnapshotPet {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  rarity: string;
  moveStyle: string;
  allowDuplicates: boolean;
  active: boolean;
  baseStatPower: number;
  baseStatCharm: number;
  baseStatEnergy: number;
  friendshipXpPerLevel: number;
  friendshipMaxLevel: number;
  createdAt: number;
  updatedAt: number;
}

export interface SnapshotCosmeticOverride {
  id: string;
  slot: string;
  categoryId?: string;
  name: string;
  description: string;
  priceCoins: number;
  rarity: string;
  source: string;
  imageSrc: string;
  swatch: string;
  secondary: string;
  layer: string;
  overlayRectJson: string;
  eventId: string;
  freeStarter: boolean;
  isCustom: boolean;
  archived: boolean;
  updatedAt: number;
}

export interface SnapshotClothingTransform {
  itemId: string;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
  layer: string;
  displayOrder: number;
  updatedAt: number;
}

export interface SnapshotMonsterClothingTransform extends SnapshotClothingTransform {
  speciesId: string;
}

export interface SnapshotClothingPermission {
  itemId: string;
  allowPersonalEdit: boolean;
  updatedAt: number;
}

export interface SnapshotUploadedImage {
  filename: string;
  category: string;
  relativePath: string;
  mimeType: string;
  byteSize: number;
  createdAt: number;
}

export interface SnapshotItemCategory {
  id: string;
  label: string;
  icon: string;
  parentTab: string;
  defaultSlot: string;
  sortOrder: number;
  isBuiltIn: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminCatalogSnapshotPayload {
  schemaVersion: number;
  catalogCards: SnapshotCard[];
  catalogPacks: SnapshotPack[];
  catalogPets: SnapshotPet[];
  petFriendshipConfig: PetFriendshipConfig;
  cosmeticOverrides: SnapshotCosmeticOverride[];
  clothingTransforms: SnapshotClothingTransform[];
  clothingMonsterTransforms: SnapshotMonsterClothingTransform[];
  clothingPermissions: SnapshotClothingPermission[];
  itemCategories?: SnapshotItemCategory[];
  uploadedImages: SnapshotUploadedImage[];
  permanentlyDeletedItems: SnapshotDeletedItem[];
  catalogLayouts: CatalogLayoutsConfig;
}

export interface AdminCatalogSnapshotFile extends AdminCatalogSnapshotPayload {
  contentHash: string;
  exportedAt: string;
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeJsonParseStringArray(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function normalizeFriendshipConfig(raw: Partial<PetFriendshipConfig> | null | undefined): PetFriendshipConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    feedPoints: clampInt(src.feedPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.feedPoints, 1, 200),
    playPoints: clampInt(src.playPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.playPoints, 1, 200),
    interactPoints: clampInt(src.interactPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.interactPoints, 1, 200),
    walkPoints: clampInt(src.walkPoints, DEFAULT_PET_FRIENDSHIP_CONFIG.walkPoints, 1, 100),
    timePoints: clampInt(src.timePoints, DEFAULT_PET_FRIENDSHIP_CONFIG.timePoints, 1, 100),
    playCooldownSec: clampInt(src.playCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.playCooldownSec, 15, 3600),
    interactCooldownSec: clampInt(src.interactCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.interactCooldownSec, 15, 3600),
    walkCooldownSec: clampInt(src.walkCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.walkCooldownSec, 15, 1800),
    timeCooldownSec: clampInt(src.timeCooldownSec, DEFAULT_PET_FRIENDSHIP_CONFIG.timeCooldownSec, 30, 3600),
    dailyCapPerPet: clampInt(src.dailyCapPerPet, DEFAULT_PET_FRIENDSHIP_CONFIG.dailyCapPerPet, 20, 2000),
  };
}

function isPublicImageFilePresent(
  relativePath: string,
  category: string,
  filename: string,
  includeStaged = false,
): boolean {
  const publicImagesDir = path.resolve(process.cwd(), 'public', 'images');
  const safeRel = relativePath && relativePath.startsWith('public/images/')
    ? relativePath
    : `public/images/${category || 'other'}/${filename}`;
  const abs = path.resolve(process.cwd(), safeRel);
  if (!abs.startsWith(publicImagesDir + path.sep)) return false;
  try {
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return true;
  } catch {
    // Fall through to staged check
  }
  if (includeStaged) {
    const stagedRel = safeRel.replace(/^public\/images\//, '');
    const stagedAbs = path.resolve(STAGED_IMAGES_DIR, stagedRel);
    if (stagedAbs.startsWith(STAGED_IMAGES_DIR + path.sep)) {
      try {
        return fs.existsSync(stagedAbs) && fs.statSync(stagedAbs).isFile();
      } catch {
        return false;
      }
    }
  }
  return false;
}

function pruneDeletedReferencesFromPayload(payload: AdminCatalogSnapshotPayload): AdminCatalogSnapshotPayload {
  const deletedItemIds = new Set(
    payload.permanentlyDeletedItems.filter((d) => d.type === 'item').map((d) => d.id),
  );
  const deletedCardIds = new Set(
    payload.permanentlyDeletedItems.filter((d) => d.type === 'card').map((d) => d.id),
  );
  const deletedPackIds = new Set(
    payload.permanentlyDeletedItems.filter((d) => d.type === 'pack').map((d) => d.id),
  );
  const deletedPetIds = new Set(
    payload.permanentlyDeletedItems.filter((d) => d.type === 'pet').map((d) => d.id),
  );

  let catalogLayouts = payload.catalogLayouts;
  if (deletedItemIds.size > 0) {
    catalogLayouts = pruneIdsFromCatalogLayout(catalogLayouts, 'clothing', deletedItemIds).layouts;
    catalogLayouts = pruneIdsFromCatalogLayout(catalogLayouts, 'furniture', deletedItemIds).layouts;
  }
  if (deletedCardIds.size > 0) {
    catalogLayouts = pruneIdsFromCatalogLayout(catalogLayouts, 'cards', deletedCardIds).layouts;
  }
  if (deletedPackIds.size > 0) {
    catalogLayouts = pruneIdsFromCatalogLayout(catalogLayouts, 'packs', deletedPackIds).layouts;
  }
  if (deletedPetIds.size > 0) {
    catalogLayouts = pruneIdsFromCatalogLayout(catalogLayouts, 'pets', deletedPetIds).layouts;
  }

  return {
    ...payload,
    catalogCards: payload.catalogCards.filter((c) => c?.id && !deletedCardIds.has(String(c.id))),
    catalogPacks: payload.catalogPacks
      .filter((p) => p?.id && !deletedPackIds.has(String(p.id)))
      .map((p) => ({
        ...p,
        cardPool: Array.isArray(p.cardPool)
          ? p.cardPool.filter((cid) => !deletedCardIds.has(String(cid)))
          : [],
      })),
    catalogPets: payload.catalogPets.filter((p) => p?.id && !deletedPetIds.has(String(p.id))),
    cosmeticOverrides: payload.cosmeticOverrides.filter((i) => i?.id && !deletedItemIds.has(String(i.id))),
    clothingTransforms: payload.clothingTransforms.filter((t) => t?.itemId && !deletedItemIds.has(String(t.itemId))),
    clothingMonsterTransforms: payload.clothingMonsterTransforms.filter(
      (t) => t?.itemId && t?.speciesId && !deletedItemIds.has(String(t.itemId)),
    ),
    clothingPermissions: payload.clothingPermissions.filter((p) => p?.itemId && !deletedItemIds.has(String(p.itemId))),
    catalogLayouts,
  };
}

export function computeCanonicalHash(payload: AdminCatalogSnapshotPayload): string {
  // Hash semantic catalog/config state excluding volatile timestamps so identical states produce identical hashes
  const canonical = {
    schemaVersion: payload.schemaVersion,
    catalogCards: payload.catalogCards,
    catalogPacks: payload.catalogPacks,
    catalogPets: payload.catalogPets.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest),
    petFriendshipConfig: payload.petFriendshipConfig,
    cosmeticOverrides: payload.cosmeticOverrides.map(({ updatedAt: _u, ...rest }) => rest),
    clothingTransforms: payload.clothingTransforms.map(({ updatedAt: _u, ...rest }) => rest),
    clothingMonsterTransforms: payload.clothingMonsterTransforms.map(({ updatedAt: _u, ...rest }) => rest),
    clothingPermissions: payload.clothingPermissions.map(({ updatedAt: _u, ...rest }) => rest),
    itemCategories: Array.isArray(payload.itemCategories)
      ? payload.itemCategories
          .map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest)
          .sort((a, b) =>
            `${a.parentTab}:${String(a.sortOrder).padStart(4, '0')}:${a.id}`.localeCompare(
              `${b.parentTab}:${String(b.sortOrder).padStart(4, '0')}:${b.id}`,
            ),
          )
      : [],
    uploadedImages: payload.uploadedImages.map(({ createdAt: _c, ...rest }) => rest),
    permanentlyDeletedItems: payload.permanentlyDeletedItems
      .map(({ type, id }) => ({ type, id }))
      .sort((a, b) => `${a.type}:${a.id}`.localeCompare(`${b.type}:${b.id}`)),
    catalogLayouts: payload.catalogLayouts,
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export function buildAdminSnapshotPayload(options?: { includeStagedImages?: boolean }): AdminCatalogSnapshotPayload {
  const includeStaged = Boolean(options?.includeStagedImages);
  const cards = (
    db.prepare('SELECT * FROM catalog_cards ORDER BY rowid ASC').all() as Array<Record<string, unknown>>
  ).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    rarity: String(c.rarity),
    coinValue: Number(c.coin_value),
    description: String(c.description || ''),
    imageUrl: c.image_url ? String(c.image_url) : '',
    element: ['fire', 'water', 'snow'].includes(String(c.element)) ? String(c.element) : 'water',
    power: clampInt(c.power, 7, 2, 12),
    active: Number(c.active) !== 0,
    archivedAt: c.archived_at !== null && c.archived_at !== undefined ? Number(c.archived_at) : null,
  }));

  const packs = (
    db.prepare('SELECT * FROM catalog_packs ORDER BY id ASC').all() as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    description: String(p.description || ''),
    tier: String(p.tier || 'basic'),
    price: Number(p.price || 0),
    cardCount: Math.max(1, Math.min(10, Number(p.card_count) || 5)),
    accentColor: String(p.accent_color || '#3B82F6'),
    oddsCommon: Number(p.odds_common || 0),
    oddsRare: Number(p.odds_rare || 0),
    oddsEpic: Number(p.odds_epic || 0),
    oddsLegendary: Number(p.odds_legendary || 0),
    imageUrl: p.image_url ? String(p.image_url) : '',
    tornImageUrl: p.torn_image_url ? String(p.torn_image_url) : '',
    cardPool: safeJsonParseStringArray(p.card_pool_json),
    isSpecialOffer: Number(p.is_special_offer) !== 0,
    originalPrice:
      p.original_price !== null && p.original_price !== undefined ? Number(p.original_price) : null,
    badgeText: p.badge_text ? String(p.badge_text) : '',
    active: Number(p.active) !== 0,
    archivedAt: p.archived_at !== null && p.archived_at !== undefined ? Number(p.archived_at) : null,
  }));

  const pets = (
    db.prepare('SELECT * FROM catalog_pets ORDER BY id ASC').all() as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    description: String(p.description || ''),
    imageUrl: String(p.image_url || ''),
    price: Number(p.price || 0),
    rarity: String(p.rarity || 'rare'),
    moveStyle: String(p.move_style || 'hop'),
    allowDuplicates: Number(p.allow_duplicates) !== 0,
    active: Number(p.active) !== 0,
    baseStatPower: Number(p.base_stat_power ?? 50),
    baseStatCharm: Number(p.base_stat_charm ?? 50),
    baseStatEnergy: Number(p.base_stat_energy ?? 50),
    friendshipXpPerLevel: Number(p.friendship_xp_per_level ?? 100),
    friendshipMaxLevel: Number(p.friendship_max_level ?? 10),
    createdAt: Number(p.created_at || 0),
    updatedAt: Number(p.updated_at || 0),
  }));

  let petFriendshipConfig = { ...DEFAULT_PET_FRIENDSHIP_CONFIG };
  const fcRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('pet_friendship_config') as { value?: string } | undefined;
  if (fcRow?.value) {
    try {
      petFriendshipConfig = normalizeFriendshipConfig(JSON.parse(fcRow.value) as Partial<PetFriendshipConfig>);
    } catch {
      petFriendshipConfig = { ...DEFAULT_PET_FRIENDSHIP_CONFIG };
    }
  }

  const cosmeticOverrides = (
    db
      .prepare(
        `SELECT id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
                layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_at
         FROM cosmetic_overrides ORDER BY id ASC`,
      )
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    slot: String(r.slot),
    categoryId: String(r.category_id || ''),
    name: String(r.name),
    description: String(r.description || ''),
    priceCoins: Number(r.price_coins || 0),
    rarity: String(r.rarity || 'common'),
    source: String(r.source || 'shop'),
    imageSrc: String(r.image_src || ''),
    swatch: String(r.swatch || '#7C3AED'),
    secondary: String(r.secondary || '#FFFFFF'),
    layer: r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? String(r.layer) : 'front',
    overlayRectJson: String(r.overlay_rect_json || ''),
    eventId: String(r.event_id || ''),
    freeStarter: Number(r.free_starter) !== 0,
    isCustom: Number(r.is_custom) !== 0,
    archived: Number(r.archived) !== 0,
    updatedAt: Number(r.updated_at || 0),
  }));

  const clothingTransforms = (
    db
      .prepare(
        `SELECT item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
         FROM clothing_transforms ORDER BY item_id ASC`,
      )
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    itemId: String(r.item_id),
    offsetX: Number(r.offset_x || 0),
    offsetY: Number(r.offset_y || 0),
    width: Number(r.width || 60),
    height: Number(r.height || 60),
    scale: Number(r.scale || 1),
    rotation: Number(r.rotation || 0),
    layer: r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? String(r.layer) : 'front',
    displayOrder: Number(r.display_order || 0),
    updatedAt: Number(r.updated_at || 0),
  }));

  const clothingMonsterTransforms = (
    db
      .prepare(
        `SELECT item_id, species_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_at
         FROM clothing_monster_transforms ORDER BY item_id ASC, species_id ASC`,
      )
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    itemId: String(r.item_id),
    speciesId: String(r.species_id),
    offsetX: Number(r.offset_x || 0),
    offsetY: Number(r.offset_y || 0),
    width: Number(r.width || 60),
    height: Number(r.height || 60),
    scale: Number(r.scale || 1),
    rotation: Number(r.rotation || 0),
    layer: r.layer === 'back' || r.layer === 'body' || r.layer === 'front' ? String(r.layer) : 'front',
    displayOrder: Number(r.display_order || 0),
    updatedAt: Number(r.updated_at || 0),
  }));

  const clothingPermissions = (
    db
      .prepare(
        `SELECT item_id, allow_personal_edit, updated_at
         FROM clothing_edit_permissions ORDER BY item_id ASC`,
      )
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    itemId: String(r.item_id),
    allowPersonalEdit: Number(r.allow_personal_edit) !== 0,
    updatedAt: Number(r.updated_at || 0),
  }));

  const uploadedImages = (
    db
      .prepare(
        `SELECT filename, category, relative_path, mime_type, byte_size, created_at
         FROM uploaded_images
         ORDER BY relative_path ASC, filename ASC`,
      )
      .all() as Array<Record<string, unknown>>
  )
    .map((r) => ({
      filename: String(r.filename),
      category: String(r.category || 'other'),
      relativePath: String(r.relative_path || ''),
      mimeType: String(r.mime_type || ''),
      byteSize: Number(r.byte_size || 0),
      createdAt: Number(r.created_at || 0),
    }))
    .filter((img) => isPublicImageFilePresent(img.relativePath, img.category, img.filename, includeStaged));

  const permanentlyDeletedItems: SnapshotDeletedItem[] = (
    db
      .prepare(
        `SELECT item_type, item_id, deleted_at
         FROM deleted_catalog_items
         ORDER BY item_type ASC, item_id ASC`,
      )
      .all() as Array<Record<string, unknown>>
  )
    .filter((r) => ['item', 'card', 'pack', 'pet'].includes(String(r.item_type)))
    .map((r) => ({
      type: String(r.item_type) as DeletedCatalogItemType,
      id: String(r.item_id),
      deletedAt: Number(r.deleted_at || 0),
    }));

  let catalogLayouts: CatalogLayoutsConfig = cloneCatalogLayouts(DEFAULT_CATALOG_LAYOUTS);
  const clRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('catalog_layouts') as { value?: string } | undefined;
  if (clRow?.value) {
    try {
      catalogLayouts = normalizeCatalogLayouts(JSON.parse(clRow.value));
    } catch {
      catalogLayouts = cloneCatalogLayouts(DEFAULT_CATALOG_LAYOUTS);
    }
  }

  let itemCategories: SnapshotItemCategory[] = [];
  try {
    itemCategories = (
      db
        .prepare(
          `SELECT id, label, icon, parent_tab, default_slot, sort_order, is_builtin, created_at, updated_at
           FROM item_categories
           ORDER BY parent_tab ASC, sort_order ASC, created_at ASC`,
        )
        .all() as Array<Record<string, unknown>>
    ).map((r) => ({
      id: String(r.id),
      label: String(r.label || r.id),
      icon: String(r.icon || 'sparkles'),
      parentTab: String(r.parent_tab || 'shirts'),
      defaultSlot: String(r.default_slot || ''),
      sortOrder: Number(r.sort_order || 0),
      isBuiltIn: Number(r.is_builtin) !== 0,
      createdAt: Number(r.created_at || 0),
      updatedAt: Number(r.updated_at || 0),
    }));
  } catch {
    itemCategories = [];
  }

  return pruneDeletedReferencesFromPayload({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    catalogCards: cards,
    catalogPacks: packs,
    catalogPets: pets,
    petFriendshipConfig,
    cosmeticOverrides,
    clothingTransforms,
    clothingMonsterTransforms,
    clothingPermissions,
    itemCategories,
    uploadedImages,
    permanentlyDeletedItems,
    catalogLayouts,
  });
}

export function writeAdminCatalogSnapshotFile(): {
  snapshotSynced: boolean;
  snapshotPath: string;
  contentHash: string;
  written: boolean;
} {
  const payload = buildAdminSnapshotPayload();
  const contentHash = computeCanonicalHash(payload);

  // Skip rewriting disk if canonical content is unchanged (prevents noisy git diffs)
  if (fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(ADMIN_SNAPSHOT_FILE_PATH, 'utf8')) as Partial<AdminCatalogSnapshotFile>;
      if (existing.schemaVersion === SNAPSHOT_SCHEMA_VERSION && existing.contentHash === contentHash) {
        db.prepare(
          `INSERT INTO app_settings (key, value) VALUES (?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        ).run(SNAPSHOT_HASH_KEY, contentHash);
        return {
          snapshotSynced: true,
          snapshotPath: ADMIN_SNAPSHOT_RELATIVE_PATH,
          contentHash,
          written: false,
        };
      }
    } catch {
      // Rewrite corrupt file cleanly
    }
  }

  const fileObj: AdminCatalogSnapshotFile = {
    schemaVersion: payload.schemaVersion,
    exportedAt: new Date().toISOString(),
    contentHash,
    catalogCards: payload.catalogCards,
    catalogPacks: payload.catalogPacks,
    catalogPets: payload.catalogPets,
    petFriendshipConfig: payload.petFriendshipConfig,
    cosmeticOverrides: payload.cosmeticOverrides,
    clothingTransforms: payload.clothingTransforms,
    clothingMonsterTransforms: payload.clothingMonsterTransforms,
    clothingPermissions: payload.clothingPermissions,
    itemCategories: payload.itemCategories || [],
    uploadedImages: payload.uploadedImages,
    permanentlyDeletedItems: payload.permanentlyDeletedItems,
    catalogLayouts: payload.catalogLayouts,
  };

  const dir = path.dirname(ADMIN_SNAPSHOT_FILE_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `.adminCatalogSnapshot.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(fileObj, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, ADMIN_SNAPSHOT_FILE_PATH);

  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(SNAPSHOT_HASH_KEY, contentHash);

  return {
    snapshotSynced: true,
    snapshotPath: ADMIN_SNAPSHOT_RELATIVE_PATH,
    contentHash,
    written: true,
  };
}

export function applyAdminSnapshotFileToDb(): {
  applied: boolean;
  reason?: string;
  contentHash?: string;
} {
  if (!fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) {
    return { applied: false, reason: 'snapshot_missing' };
  }

  let parsed: Partial<AdminCatalogSnapshotFile>;
  try {
    parsed = JSON.parse(fs.readFileSync(ADMIN_SNAPSHOT_FILE_PATH, 'utf8')) as Partial<AdminCatalogSnapshotFile>;
  } catch (err) {
    console.error('Failed to parse adminCatalogSnapshot.json:', err);
    return { applied: false, reason: 'snapshot_parse_error' };
  }

  if (parsed.schemaVersion !== SNAPSHOT_SCHEMA_VERSION && parsed.schemaVersion !== 2) {
    return { applied: false, reason: 'unsupported_schema_version' };
  }

  if (
    !Array.isArray(parsed.catalogCards) ||
    !Array.isArray(parsed.catalogPacks) ||
    !Array.isArray(parsed.catalogPets) ||
    !Array.isArray(parsed.cosmeticOverrides) ||
    !Array.isArray(parsed.clothingTransforms) ||
    !Array.isArray(parsed.clothingMonsterTransforms) ||
    !Array.isArray(parsed.clothingPermissions) ||
    !Array.isArray(parsed.uploadedImages)
  ) {
    return { applied: false, reason: 'invalid_snapshot_shape' };
  }

  const normalizedDeletedItems: SnapshotDeletedItem[] = Array.isArray(parsed.permanentlyDeletedItems)
    ? parsed.permanentlyDeletedItems
        .filter(
          (d): d is SnapshotDeletedItem =>
            Boolean(d) &&
            typeof d.id === 'string' &&
            d.id.trim().length > 0 &&
            ['item', 'card', 'pack', 'pet'].includes(String(d.type)),
        )
        .map((d) => ({
          type: d.type,
          id: d.id.trim(),
          deletedAt: Number(d.deletedAt) || Date.now(),
        }))
    : [];

  const normalizedCards: SnapshotCard[] = parsed.catalogCards
    .filter((c): c is SnapshotCard => Boolean(c && typeof c.id === 'string' && c.id.trim()))
    .map((c) => ({
      id: String(c.id),
      name: String(c.name || ''),
      rarity: String(c.rarity || 'common'),
      coinValue: Number(c.coinValue || 0),
      description: String(c.description || ''),
      imageUrl: String(c.imageUrl || ''),
      element: ['fire', 'water', 'snow'].includes(String(c.element)) ? String(c.element) : 'water',
      power: clampInt(c.power, 7, 2, 12),
      active: Boolean(c.active),
      archivedAt: c.archivedAt !== null && c.archivedAt !== undefined ? Number(c.archivedAt) : null,
    }));

  const normalizedItemCategories: SnapshotItemCategory[] = Array.isArray(parsed.itemCategories)
    ? parsed.itemCategories
        .filter((c): c is SnapshotItemCategory => Boolean(c && typeof c.id === 'string' && c.id.trim()))
        .map((c) => ({
          id: String(c.id).trim(),
          label: String(c.label || c.id),
          icon: String(c.icon || 'sparkles'),
          parentTab: String(c.parentTab || 'shirts'),
          defaultSlot: String(c.defaultSlot || ''),
          sortOrder: Number(c.sortOrder || 0),
          isBuiltIn: Boolean(c.isBuiltIn),
          createdAt: Number(c.createdAt || 0),
          updatedAt: Number(c.updatedAt || 0),
        }))
    : [];

  const normalizedPayload: AdminCatalogSnapshotPayload = pruneDeletedReferencesFromPayload({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    catalogCards: normalizedCards,
    catalogPacks: parsed.catalogPacks,
    catalogPets: parsed.catalogPets,
    petFriendshipConfig: normalizeFriendshipConfig(parsed.petFriendshipConfig),
    cosmeticOverrides: parsed.cosmeticOverrides,
    clothingTransforms: parsed.clothingTransforms,
    clothingMonsterTransforms: parsed.clothingMonsterTransforms,
    clothingPermissions: parsed.clothingPermissions,
    itemCategories: normalizedItemCategories,
    uploadedImages: parsed.uploadedImages.filter((u) =>
      Boolean(u?.filename) && isPublicImageFilePresent(String(u.relativePath || ''), String(u.category || 'other'), String(u.filename)),
    ),
    permanentlyDeletedItems: normalizedDeletedItems,
    catalogLayouts: normalizeCatalogLayouts(parsed.catalogLayouts),
  });

  const contentHash = computeCanonicalHash(normalizedPayload);
  const currentRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(SNAPSHOT_HASH_KEY) as { value?: string } | undefined;
  const baseHashRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get('admin_sync_base_project_hash') as { value?: string } | undefined;

  let unsyncedChangeCount = 0;
  try {
    const cntRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM admin_change_log WHERE synced = 0 AND category != 'currency'")
      .get() as { cnt?: number } | undefined;
    unsyncedChangeCount = Number(cntRow?.cnt || 0);
  } catch {
    unsyncedChangeCount = 0;
  }

  // Never overwrite live runtime Admin Panel edits that haven't been synchronized into project files yet.
  if (unsyncedChangeCount > 0) {
    console.warn(
      `Skipping startup snapshot apply: database has ${unsyncedChangeCount} unsynced Admin Panel change(s) pending synchronization.`,
    );
    return { applied: false, reason: 'unsynced_admin_changes', contentHash };
  }

  const needsSchemaUpgrade = parsed.schemaVersion !== SNAPSHOT_SCHEMA_VERSION;
  if (currentRow?.value === contentHash && !needsSchemaUpgrade) {
    return { applied: false, reason: 'up_to_date', contentHash };
  }

  // If the tracked project snapshot hasn't changed since this DB's sync base, do not clobber live DB state on schema upgrade.
  if (needsSchemaUpgrade && baseHashRow?.value && baseHashRow.value === contentHash) {
    return { applied: false, reason: 'base_matches_snapshot', contentHash };
  }

  const now = Date.now();
  const publicImagesDir = path.resolve(process.cwd(), 'public', 'images');

  withTransaction(() => {
    const deletedItemIdSet = new Set(
      normalizedPayload.permanentlyDeletedItems.filter((d) => d.type === 'item').map((d) => d.id),
    );
    const deletedCardIdSet = new Set(
      normalizedPayload.permanentlyDeletedItems.filter((d) => d.type === 'card').map((d) => d.id),
    );
    const deletedPackIdSet = new Set(
      normalizedPayload.permanentlyDeletedItems.filter((d) => d.type === 'pack').map((d) => d.id),
    );
    const deletedPetIdSet = new Set(
      normalizedPayload.permanentlyDeletedItems.filter((d) => d.type === 'pet').map((d) => d.id),
    );

    // 0. Sync permanent deletion tombstones
    db.prepare('DELETE FROM deleted_catalog_items').run();
    const insertDeleted = db.prepare(`
      INSERT OR REPLACE INTO deleted_catalog_items (item_type, item_id, deleted_at)
      VALUES (?, ?, ?)
    `);
    for (const d of normalizedPayload.permanentlyDeletedItems) {
      insertDeleted.run(d.type, d.id, Number(d.deletedAt || now));
    }

    // 1. Catalog Cards (full authoritative state; preserves user_cards)
    const keepCardIds = new Set(
      normalizedPayload.catalogCards.map((c) => c.id).filter((id) => !deletedCardIdSet.has(id)),
    );
    const existingCardRows = db.prepare('SELECT id FROM catalog_cards').all() as Array<{ id: string }>;
    for (const row of existingCardRows) {
      if (!keepCardIds.has(String(row.id))) {
        db.prepare('DELETE FROM catalog_cards WHERE id = ?').run(String(row.id));
      }
    }
    const upsertCard = db.prepare(`
      INSERT INTO catalog_cards
        (id, name, rarity, coin_value, description, image_url, element, power, active, archived_at)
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
        archived_at = excluded.archived_at
    `);
    for (const c of normalizedPayload.catalogCards) {
      if (!c?.id || deletedCardIdSet.has(String(c.id))) continue;
      upsertCard.run(
        String(c.id),
        String(c.name || ''),
        String(c.rarity || 'common'),
        Number(c.coinValue || 0),
        String(c.description || ''),
        String(c.imageUrl || ''),
        ['fire', 'water', 'snow'].includes(String(c.element)) ? String(c.element) : 'water',
        clampInt(c.power, 7, 2, 12),
        c.active ? 1 : 0,
        c.active ? null : c.archivedAt !== null && c.archivedAt !== undefined ? Number(c.archivedAt) : now,
      );
    }

    // 2. Catalog Packs (full authoritative state)
    const keepPackIds = new Set(
      normalizedPayload.catalogPacks.map((p) => p.id).filter((id) => !deletedPackIdSet.has(id)),
    );
    const existingPackRows = db.prepare('SELECT id FROM catalog_packs').all() as Array<{ id: string }>;
    for (const row of existingPackRows) {
      if (!keepPackIds.has(String(row.id))) {
        db.prepare('DELETE FROM catalog_packs WHERE id = ?').run(String(row.id));
      }
    }
    const upsertPack = db.prepare(`
      INSERT INTO catalog_packs (
        id, name, description, tier, price, card_count, accent_color,
        odds_common, odds_rare, odds_epic, odds_legendary,
        image_url, torn_image_url, card_pool_json,
        is_special_offer, original_price, badge_text, active, archived_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        archived_at = excluded.archived_at
    `);
    for (const p of normalizedPayload.catalogPacks) {
      if (!p?.id || deletedPackIdSet.has(String(p.id))) continue;
      const filteredPool = Array.isArray(p.cardPool)
        ? p.cardPool.filter((cid) => !deletedCardIdSet.has(String(cid)))
        : [];
      upsertPack.run(
        String(p.id),
        String(p.name || ''),
        String(p.description || ''),
        String(p.tier || 'basic'),
        Number(p.price || 0),
        Math.max(1, Math.min(10, Number(p.cardCount) || 5)),
        String(p.accentColor || '#3B82F6'),
        Number(p.oddsCommon || 0),
        Number(p.oddsRare || 0),
        Number(p.oddsEpic || 0),
        Number(p.oddsLegendary || 0),
        String(p.imageUrl || ''),
        String(p.tornImageUrl || ''),
        JSON.stringify(filteredPool),
        p.isSpecialOffer ? 1 : 0,
        p.originalPrice !== null && p.originalPrice !== undefined ? Number(p.originalPrice) : null,
        String(p.badgeText || ''),
        p.active ? 1 : 0,
        p.active ? null : p.archivedAt !== null && p.archivedAt !== undefined ? Number(p.archivedAt) : now,
      );
    }

    // 3. Catalog Pets (permanently deleted pets clear user_pets FK first; other missing owned pets are archived)
    const keepPetIds = new Set(
      normalizedPayload.catalogPets.map((p) => p.id).filter((id) => !deletedPetIdSet.has(id)),
    );
    const existingPetRows = db.prepare('SELECT id FROM catalog_pets').all() as Array<{ id: string }>;
    for (const row of existingPetRows) {
      const id = String(row.id);
      if (deletedPetIdSet.has(id)) {
        db.prepare('DELETE FROM user_pets WHERE pet_id = ?').run(id);
        db.prepare('DELETE FROM catalog_pets WHERE id = ?').run(id);
        continue;
      }
      if (!keepPetIds.has(id)) {
        const ownerCnt = (
          db.prepare('SELECT COUNT(*) AS cnt FROM user_pets WHERE pet_id = ?').get(id) as { cnt: number }
        ).cnt;
        if (ownerCnt > 0) {
          db.prepare('UPDATE catalog_pets SET active = 0, updated_at = ? WHERE id = ?').run(now, id);
        } else {
          db.prepare('DELETE FROM catalog_pets WHERE id = ?').run(id);
        }
      }
    }
    const upsertPet = db.prepare(`
      INSERT INTO catalog_pets (
        id, name, description, image_url, price, rarity, move_style, allow_duplicates, active,
        base_stat_power, base_stat_charm, base_stat_energy,
        friendship_xp_per_level, friendship_max_level, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        image_url = excluded.image_url,
        price = excluded.price,
        rarity = excluded.rarity,
        move_style = excluded.move_style,
        allow_duplicates = excluded.allow_duplicates,
        active = excluded.active,
        base_stat_power = excluded.base_stat_power,
        base_stat_charm = excluded.base_stat_charm,
        base_stat_energy = excluded.base_stat_energy,
        friendship_xp_per_level = excluded.friendship_xp_per_level,
        friendship_max_level = excluded.friendship_max_level,
        updated_at = excluded.updated_at
    `);
    for (const pet of normalizedPayload.catalogPets) {
      if (!pet?.id || deletedPetIdSet.has(String(pet.id))) continue;
      upsertPet.run(
        String(pet.id),
        String(pet.name || ''),
        String(pet.description || ''),
        String(pet.imageUrl || ''),
        Number(pet.price || 0),
        String(pet.rarity || 'rare'),
        String(pet.moveStyle || 'hop'),
        pet.allowDuplicates ? 1 : 0,
        pet.active ? 1 : 0,
        Number(pet.baseStatPower ?? 50),
        Number(pet.baseStatCharm ?? 50),
        Number(pet.baseStatEnergy ?? 50),
        Number(pet.friendshipXpPerLevel ?? 100),
        Number(pet.friendshipMaxLevel ?? 10),
        Number(pet.createdAt || now),
        Number(pet.updatedAt || now),
      );
    }

    // 4. Pet Friendship Config
    db.prepare(
      `INSERT INTO app_settings (key, value) VALUES ('pet_friendship_config', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(JSON.stringify(normalizedPayload.petFriendshipConfig));

    // 4b. Visual Catalog Layouts Config
    db.prepare(
      `INSERT INTO app_settings (key, value) VALUES ('catalog_layouts', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(JSON.stringify(normalizedPayload.catalogLayouts));

    // 5. Cosmetic Overrides (edits, custom items, and archived deletions)
    db.prepare('DELETE FROM cosmetic_overrides').run();
    const insertOverride = db.prepare(`
      INSERT INTO cosmetic_overrides (
        id, slot, category_id, name, description, price_coins, rarity, source, image_src, swatch, secondary,
        layer, overlay_rect_json, event_id, free_starter, is_custom, archived, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `);
    for (const item of normalizedPayload.cosmeticOverrides) {
      if (!item?.id || deletedItemIdSet.has(String(item.id))) continue;
      insertOverride.run(
        String(item.id),
        String(item.slot),
        String(item.categoryId || ''),
        String(item.name || ''),
        String(item.description || ''),
        Number(item.priceCoins || 0),
        String(item.rarity || 'common'),
        String(item.source || 'shop'),
        String(item.imageSrc || ''),
        String(item.swatch || '#7C3AED'),
        String(item.secondary || '#FFFFFF'),
        item.layer === 'back' || item.layer === 'body' || item.layer === 'front' ? item.layer : 'front',
        String(item.overlayRectJson || ''),
        String(item.eventId || ''),
        item.freeStarter ? 1 : 0,
        item.isCustom ? 1 : 0,
        item.archived ? 1 : 0,
        Number(item.updatedAt || now),
      );
    }

    // 6. Global Clothing Transforms
    db.prepare('DELETE FROM clothing_transforms').run();
    const insertTransform = db.prepare(`
      INSERT INTO clothing_transforms (
        item_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `);
    for (const t of normalizedPayload.clothingTransforms) {
      if (!t?.itemId || deletedItemIdSet.has(String(t.itemId))) continue;
      insertTransform.run(
        String(t.itemId),
        Number(t.offsetX || 0),
        Number(t.offsetY || 0),
        Number(t.width || 60),
        Number(t.height || 60),
        Number(t.scale || 1),
        Number(t.rotation || 0),
        t.layer === 'back' || t.layer === 'body' || t.layer === 'front' ? t.layer : 'front',
        Number(t.displayOrder || 0),
        Number(t.updatedAt || now),
      );
    }

    // 7. Monster-specific Clothing Transforms
    db.prepare('DELETE FROM clothing_monster_transforms').run();
    const insertMonsterTransform = db.prepare(`
      INSERT INTO clothing_monster_transforms (
        item_id, species_id, offset_x, offset_y, width, height, scale, rotation, layer, display_order, updated_by, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `);
    for (const t of normalizedPayload.clothingMonsterTransforms) {
      if (!t?.itemId || !t?.speciesId || deletedItemIdSet.has(String(t.itemId))) continue;
      insertMonsterTransform.run(
        String(t.itemId),
        String(t.speciesId),
        Number(t.offsetX || 0),
        Number(t.offsetY || 0),
        Number(t.width || 60),
        Number(t.height || 60),
        Number(t.scale || 1),
        Number(t.rotation || 0),
        t.layer === 'back' || t.layer === 'body' || t.layer === 'front' ? t.layer : 'front',
        Number(t.displayOrder || 0),
        Number(t.updatedAt || now),
      );
    }

    // 8. Clothing Edit Permissions
    db.prepare('DELETE FROM clothing_edit_permissions').run();
    const insertPerm = db.prepare(`
      INSERT INTO clothing_edit_permissions (item_id, allow_personal_edit, updated_by, updated_at)
      VALUES (?, ?, NULL, ?)
    `);
    for (const p of normalizedPayload.clothingPermissions) {
      if (!p?.itemId || deletedItemIdSet.has(String(p.itemId))) continue;
      insertPerm.run(String(p.itemId), p.allowPersonalEdit ? 1 : 0, Number(p.updatedAt || now));
    }

    // 8b. Item Categories (preserves custom categories, renames, icons, tab moves, and per-tab ordering)
    if (Array.isArray(normalizedPayload.itemCategories) && normalizedPayload.itemCategories.length > 0) {
      const keepCatIds = new Set(normalizedPayload.itemCategories.map((c) => String(c.id)));
      const existingCats = db
        .prepare('SELECT id, is_builtin FROM item_categories')
        .all() as Array<{ id: string; is_builtin: number }>;
      for (const row of existingCats) {
        if (!keepCatIds.has(String(row.id)) && !Number(row.is_builtin)) {
          db.prepare('DELETE FROM item_categories WHERE id = ?').run(String(row.id));
        }
      }
      const upsertCat = db.prepare(`
        INSERT INTO item_categories (id, label, icon, parent_tab, default_slot, sort_order, is_builtin, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          label = excluded.label,
          icon = excluded.icon,
          parent_tab = excluded.parent_tab,
          default_slot = excluded.default_slot,
          sort_order = excluded.sort_order,
          is_builtin = excluded.is_builtin,
          updated_at = excluded.updated_at
      `);
      for (const c of normalizedPayload.itemCategories) {
        upsertCat.run(
          String(c.id),
          String(c.label || c.id),
          String(c.icon || 'sparkles'),
          String(c.parentTab || 'shirts'),
          String(c.defaultSlot || ''),
          Number(c.sortOrder || 0),
          c.isBuiltIn ? 1 : 0,
          Number(c.createdAt || now),
          Number(c.updatedAt || now),
        );
      }
    }

    // 9. Uploaded Images metadata (project assets under public/images/)
    const keepFilenames = new Set(normalizedPayload.uploadedImages.map((u) => String(u.filename)));
    const existingUploads = db
      .prepare('SELECT filename, relative_path, category FROM uploaded_images')
      .all() as Array<{ filename: string; relative_path: string; category: string }>;
    for (const row of existingUploads) {
      const rel = String(row.relative_path || '');
      const cat = String(row.category || 'other');
      const fname = String(row.filename || '');
      const fileExists = isPublicImageFilePresent(rel, cat, fname);
      if (!keepFilenames.has(fname) && !fileExists) {
        if (rel.startsWith('public/images/')) {
          const abs = path.resolve(process.cwd(), rel);
          if (abs.startsWith(publicImagesDir + path.sep)) {
            db.prepare('DELETE FROM uploaded_images WHERE filename = ?').run(fname);
          }
        } else {
          db.prepare('DELETE FROM uploaded_images WHERE filename = ?').run(fname);
        }
      }
    }
    const upsertUpload = db.prepare(`
      INSERT INTO uploaded_images (filename, mime_type, byte_size, uploaded_by, created_at, category, relative_path)
      VALUES (?, ?, ?, NULL, ?, ?, ?)
      ON CONFLICT(filename) DO UPDATE SET
        mime_type = excluded.mime_type,
        byte_size = excluded.byte_size,
        category = excluded.category,
        relative_path = excluded.relative_path
    `);
    for (const u of normalizedPayload.uploadedImages) {
      if (!u?.filename) continue;
      if (!isPublicImageFilePresent(String(u.relativePath || ''), String(u.category || 'other'), String(u.filename))) {
        continue;
      }
      upsertUpload.run(
        String(u.filename),
        String(u.mimeType || 'image/png'),
        Number(u.byteSize || 0),
        Number(u.createdAt || now),
        String(u.category || 'other'),
        String(u.relativePath || `public/images/${u.category || 'other'}/${u.filename}`),
      );
    }

    // Record applied hash so subsequent restarts with the same snapshot are instant no-ops
    db.prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(SNAPSHOT_HASH_KEY, contentHash);
  });

  if (needsSchemaUpgrade) {
    try {
      writeAdminCatalogSnapshotFile();
    } catch (err) {
      console.error('Failed to upgrade adminCatalogSnapshot.json schema:', err);
    }
  }

  return { applied: true, contentHash };
}
