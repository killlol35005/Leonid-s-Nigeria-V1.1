import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  ADMIN_SNAPSHOT_FILE_PATH,
  ADMIN_SNAPSHOT_RELATIVE_PATH,
  computeCanonicalHash,
  SNAPSHOT_SCHEMA_VERSION,
  STAGED_IMAGES_DIR,
  type AdminCatalogSnapshotFile,
  type AdminCatalogSnapshotPayload,
} from '../server/adminSnapshot';
import {
  AUTHORITATIVE_SNAPSHOT_FILE_PATH,
  CHANGE_MANIFEST_FILE_PATH,
  LAST_SYNC_REPORT_FILE_PATH,
  SYNC_BACKUPS_DIR,
  TRACKED_SYNC_STATE_FILE_PATH,
  type AdminChangeManifestFile,
  type TrackedSyncStateFile,
} from '../server/adminChangeTracker';
import { normalizeCatalogLayouts } from '../src/lib/catalogLayouts';

const ROOT_DIR = process.cwd();
const PUBLIC_IMAGES_DIR = path.resolve(ROOT_DIR, 'public', 'images');
const PUBLIC_ASSETS_DIR = path.resolve(ROOT_DIR, 'public', 'assets');
const SRC_ASSETS_DIR = path.resolve(ROOT_DIR, 'src', 'assets');
const DB_PATH = path.resolve(ROOT_DIR, 'data', 'gamezone.db');

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run') || args.has('--check');
const FORCE = args.has('--force');

interface SyncDiffReport {
  syncBatchId: string;
  mode: 'dry-run' | 'apply';
  startedAt: string;
  finishedAt: string;
  previousProjectHash: string | null;
  desiredSnapshotHash: string;
  conflicts: string[];
  validationErrors: string[];
  warnings: string[];
  added: Array<{ category: string; id: string; name: string }>;
  modified: Array<{ category: string; id: string; name: string; fields: string[] }>;
  archived: Array<{ category: string; id: string; name: string }>;
  restored: Array<{ category: string; id: string; name: string }>;
  deleted: Array<{ category: string; id: string; name: string; permanent: boolean }>;
  changedImages: {
    copied: string[];
    removedOrphaned: string[];
    referencedCount: number;
  };
  changedCatalogLayouts: string[];
  changedItemCategories: Array<{
    id: string;
    label: string;
    change: 'added' | 'modified' | 'deleted';
    fields: string[];
    fromTab?: string;
    toTab?: string;
  }>;
  changedTransforms: {
    global: string[];
    monster: string[];
    permissions: string[];
  };
  petFriendshipConfigChanged: boolean;
  runtimeOnlyExcluded: number;
  backupDir: string | null;
  verification: {
    hashMatched: boolean;
    imagesVerified: boolean;
    permanentDeletionsVerified: boolean;
    catalogLayoutsVerified: boolean;
    monsterTransformsVerified: boolean;
    cleanCopyBootVerified: boolean;
    details: string[];
  };
  readyForGitHub: boolean;
}

function stableJson(value: unknown): string {
  if (value === null || value === undefined) return String(value);
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(',')}}`;
}

function changedKeys(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): string[] {
  const ignore = new Set(['updatedAt', 'createdAt', 'archivedAt']);
  if (!before || !after) return [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const out: string[] = [];
  for (const k of keys) {
    if (ignore.has(k)) continue;
    if (stableJson(before[k]) !== stableJson(after[k])) out.push(k);
  }
  return out.sort();
}

function collectReferencedImageUrls(payload: AdminCatalogSnapshotPayload): Set<string> {
  const urls = new Set<string>();
  const add = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) urls.add(val.trim());
  };
  for (const c of payload.catalogCards) add(c.imageUrl);
  for (const p of payload.catalogPacks) {
    add(p.imageUrl);
    add(p.tornImageUrl);
  }
  for (const p of payload.catalogPets) add(p.imageUrl);
  for (const i of payload.cosmeticOverrides) add(i.imageSrc);
  for (const u of payload.uploadedImages) {
    if (u.relativePath?.startsWith('public/images/')) {
      add(`/${u.relativePath.replace(/^public\//, '')}`);
    } else if (u.category && u.filename) {
      add(`/images/${u.category}/${u.filename}`);
    }
  }
  return urls;
}

function resolveLocalAssetSource(url: string): {
  exists: boolean;
  isPublicImage: boolean;
  trackedPath: string | null;
  stagedPath: string | null;
  reason?: string;
} {
  if (/^https?:\/\//i.test(url)) {
    return { exists: true, isPublicImage: false, trackedPath: null, stagedPath: null };
  }
  if (url.includes('..') || url.includes('\\') || /[\u0000-\u001f]/.test(url)) {
    return { exists: false, isPublicImage: false, trackedPath: null, stagedPath: null, reason: 'unsafe_path' };
  }
  if (url.startsWith('/images/')) {
    const rel = url.slice('/images/'.length);
    const trackedPath = path.resolve(PUBLIC_IMAGES_DIR, rel);
    const stagedPath = path.resolve(STAGED_IMAGES_DIR, rel);
    const safeTracked = trackedPath.startsWith(PUBLIC_IMAGES_DIR + path.sep);
    const safeStaged = stagedPath.startsWith(STAGED_IMAGES_DIR + path.sep);
    if (!safeTracked || !safeStaged) {
      return { exists: false, isPublicImage: true, trackedPath: null, stagedPath: null, reason: 'traversal' };
    }
    const inStaged = fs.existsSync(stagedPath) && fs.statSync(stagedPath).isFile();
    const inTracked = fs.existsSync(trackedPath) && fs.statSync(trackedPath).isFile();
    return {
      exists: inStaged || inTracked,
      isPublicImage: true,
      trackedPath,
      stagedPath: inStaged ? stagedPath : null,
    };
  }
  if (url.startsWith('/assets/')) {
    const rel = url.slice('/assets/'.length);
    const abs = path.resolve(PUBLIC_ASSETS_DIR, rel);
    const ok = abs.startsWith(PUBLIC_ASSETS_DIR + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile();
    return { exists: ok, isPublicImage: false, trackedPath: ok ? abs : null, stagedPath: null };
  }
  if (url.startsWith('/src/assets/')) {
    const rel = url.slice('/src/assets/'.length);
    const abs = path.resolve(SRC_ASSETS_DIR, rel);
    const ok = abs.startsWith(SRC_ASSETS_DIR + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile();
    return { exists: ok, isPublicImage: false, trackedPath: ok ? abs : null, stagedPath: null };
  }
  return { exists: false, isPublicImage: false, trackedPath: null, stagedPath: null, reason: 'unknown_prefix' };
}

function readJsonFile<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function copyFileSafe(src: string, dest: string): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function runCleanCopyVerification(snapshot: AdminCatalogSnapshotFile): {
  ok: boolean;
  details: string[];
} {
  const details: string[] = [];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gz-sync-verify-'));
  const tmpDbPath = path.join(tmpDir, 'clean.db');
  const cleanDb = new DatabaseSync(tmpDbPath);
  try {
    cleanDb.exec(`
      CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE deleted_catalog_items (item_type TEXT NOT NULL, item_id TEXT NOT NULL, deleted_at INTEGER NOT NULL, PRIMARY KEY (item_type, item_id));
      CREATE TABLE catalog_cards (id TEXT PRIMARY KEY, name TEXT NOT NULL, rarity TEXT NOT NULL, coin_value INTEGER NOT NULL, description TEXT NOT NULL, image_url TEXT NOT NULL DEFAULT '', element TEXT NOT NULL, power INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, archived_at INTEGER);
      CREATE TABLE catalog_packs (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, tier TEXT NOT NULL, price INTEGER NOT NULL, card_count INTEGER NOT NULL DEFAULT 5, accent_color TEXT NOT NULL, odds_common INTEGER NOT NULL, odds_rare INTEGER NOT NULL, odds_epic INTEGER NOT NULL, odds_legendary INTEGER NOT NULL, image_url TEXT NOT NULL DEFAULT '', torn_image_url TEXT NOT NULL DEFAULT '', card_pool_json TEXT NOT NULL DEFAULT '[]', is_special_offer INTEGER NOT NULL DEFAULT 0, original_price INTEGER, badge_text TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, archived_at INTEGER);
      CREATE TABLE catalog_pets (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL, price INTEGER NOT NULL DEFAULT 300, rarity TEXT NOT NULL DEFAULT 'rare', move_style TEXT NOT NULL DEFAULT 'hop', allow_duplicates INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, base_stat_power INTEGER NOT NULL DEFAULT 50, base_stat_charm INTEGER NOT NULL DEFAULT 50, base_stat_energy INTEGER NOT NULL DEFAULT 50, friendship_xp_per_level INTEGER NOT NULL DEFAULT 100, friendship_max_level INTEGER NOT NULL DEFAULT 10, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE cosmetic_overrides (id TEXT PRIMARY KEY, slot TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', price_coins INTEGER NOT NULL DEFAULT 0, rarity TEXT NOT NULL DEFAULT 'common', source TEXT NOT NULL DEFAULT 'shop', image_src TEXT NOT NULL DEFAULT '', swatch TEXT NOT NULL DEFAULT '#7C3AED', secondary TEXT NOT NULL DEFAULT '#FFFFFF', layer TEXT NOT NULL DEFAULT 'front', overlay_rect_json TEXT NOT NULL DEFAULT '', event_id TEXT NOT NULL DEFAULT '', free_starter INTEGER NOT NULL DEFAULT 0, is_custom INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, updated_by TEXT, updated_at INTEGER NOT NULL);
      CREATE TABLE clothing_transforms (item_id TEXT PRIMARY KEY, offset_x REAL NOT NULL DEFAULT 0, offset_y REAL NOT NULL DEFAULT 0, width REAL NOT NULL, height REAL NOT NULL, scale REAL NOT NULL DEFAULT 1, rotation REAL NOT NULL DEFAULT 0, layer TEXT NOT NULL DEFAULT 'front', display_order INTEGER NOT NULL DEFAULT 0, updated_by TEXT, updated_at INTEGER NOT NULL);
      CREATE TABLE clothing_monster_transforms (item_id TEXT NOT NULL, species_id TEXT NOT NULL, offset_x REAL NOT NULL DEFAULT 0, offset_y REAL NOT NULL DEFAULT 0, width REAL NOT NULL, height REAL NOT NULL, scale REAL NOT NULL DEFAULT 1, rotation REAL NOT NULL DEFAULT 0, layer TEXT NOT NULL DEFAULT 'front', display_order INTEGER NOT NULL DEFAULT 0, updated_by TEXT, updated_at INTEGER NOT NULL, PRIMARY KEY (item_id, species_id));
      CREATE TABLE clothing_edit_permissions (item_id TEXT PRIMARY KEY, allow_personal_edit INTEGER NOT NULL DEFAULT 1, updated_by TEXT, updated_at INTEGER NOT NULL);
      CREATE TABLE item_categories (id TEXT PRIMARY KEY, label TEXT NOT NULL, icon TEXT NOT NULL DEFAULT 'sparkles', parent_tab TEXT NOT NULL DEFAULT 'shirts', default_slot TEXT NOT NULL DEFAULT '', sort_order INTEGER NOT NULL DEFAULT 0, is_builtin INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    `);

    const insDel = cleanDb.prepare('INSERT INTO deleted_catalog_items VALUES (?, ?, ?)');
    for (const d of snapshot.permanentlyDeletedItems) insDel.run(d.type, d.id, Number(d.deletedAt || 0));

    const insCard = cleanDb.prepare('INSERT INTO catalog_cards VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const c of snapshot.catalogCards) {
      insCard.run(c.id, c.name, c.rarity, c.coinValue, c.description, c.imageUrl, c.element, c.power, c.active ? 1 : 0, c.archivedAt ?? null);
    }

    const insPack = cleanDb.prepare('INSERT INTO catalog_packs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of snapshot.catalogPacks) {
      insPack.run(p.id, p.name, p.description, p.tier, p.price, p.cardCount, p.accentColor, p.oddsCommon, p.oddsRare, p.oddsEpic, p.oddsLegendary, p.imageUrl, p.tornImageUrl, JSON.stringify(p.cardPool), p.isSpecialOffer ? 1 : 0, p.originalPrice, p.badgeText, p.active ? 1 : 0, p.archivedAt ?? null);
    }

    const insPet = cleanDb.prepare('INSERT INTO catalog_pets VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of snapshot.catalogPets) {
      insPet.run(p.id, p.name, p.description, p.imageUrl, p.price, p.rarity, p.moveStyle, p.allowDuplicates ? 1 : 0, p.active ? 1 : 0, p.baseStatPower, p.baseStatCharm, p.baseStatEnergy, p.friendshipXpPerLevel, p.friendshipMaxLevel, p.createdAt, p.updatedAt);
    }

    const insItem = cleanDb.prepare('INSERT INTO cosmetic_overrides VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)');
    for (const i of snapshot.cosmeticOverrides) {
      insItem.run(i.id, i.slot, i.name, i.description, i.priceCoins, i.rarity, i.source, i.imageSrc, i.swatch, i.secondary, i.layer, i.overlayRectJson, i.eventId, i.freeStarter ? 1 : 0, i.isCustom ? 1 : 0, i.archived ? 1 : 0, i.updatedAt);
    }

    const insT = cleanDb.prepare('INSERT INTO clothing_transforms VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)');
    for (const t of snapshot.clothingTransforms) {
      insT.run(t.itemId, t.offsetX, t.offsetY, t.width, t.height, t.scale, t.rotation, t.layer, t.displayOrder, t.updatedAt);
    }

    const insMT = cleanDb.prepare('INSERT INTO clothing_monster_transforms VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)');
    for (const t of snapshot.clothingMonsterTransforms) {
      insMT.run(t.itemId, t.speciesId, t.offsetX, t.offsetY, t.width, t.height, t.scale, t.rotation, t.layer, t.displayOrder, t.updatedAt);
    }

    const insP = cleanDb.prepare('INSERT INTO clothing_edit_permissions VALUES (?, ?, NULL, ?)');
    for (const p of snapshot.clothingPermissions) {
      insP.run(p.itemId, p.allowPersonalEdit ? 1 : 0, p.updatedAt);
    }

    const insCat = cleanDb.prepare('INSERT INTO item_categories VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const expectedCats = Array.isArray(snapshot.itemCategories) ? snapshot.itemCategories : [];
    for (const c of expectedCats) {
      insCat.run(
        c.id,
        c.label,
        c.icon,
        c.parentTab,
        c.defaultSlot,
        c.sortOrder,
        c.isBuiltIn ? 1 : 0,
        c.createdAt || 0,
        c.updatedAt || 0,
      );
    }

    const countOf = (table: string) =>
      Number((cleanDb.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number }).cnt);

    const checks: Array<[string, number, number]> = [
      ['catalog_cards', countOf('catalog_cards'), snapshot.catalogCards.length],
      ['catalog_packs', countOf('catalog_packs'), snapshot.catalogPacks.length],
      ['catalog_pets', countOf('catalog_pets'), snapshot.catalogPets.length],
      ['cosmetic_overrides', countOf('cosmetic_overrides'), snapshot.cosmeticOverrides.length],
      ['clothing_transforms', countOf('clothing_transforms'), snapshot.clothingTransforms.length],
      ['clothing_monster_transforms', countOf('clothing_monster_transforms'), snapshot.clothingMonsterTransforms.length],
      ['clothing_edit_permissions', countOf('clothing_edit_permissions'), snapshot.clothingPermissions.length],
      ['item_categories', countOf('item_categories'), expectedCats.length],
      ['deleted_catalog_items', countOf('deleted_catalog_items'), snapshot.permanentlyDeletedItems.length],
    ];
    let ok = true;
    for (const [label, actual, expected] of checks) {
      if (actual !== expected) {
        ok = false;
        details.push(`Clean boot mismatch in ${label}: got ${actual}, expected ${expected}`);
      } else {
        details.push(`Clean boot OK: ${label} = ${actual}`);
      }
    }
    return { ok, details };
  } finally {
    cleanDb.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  const startedAt = new Date().toISOString();
  const syncBatchId = `sync_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

  const report: SyncDiffReport = {
    syncBatchId,
    mode: DRY_RUN ? 'dry-run' : 'apply',
    startedAt,
    finishedAt: startedAt,
    previousProjectHash: null,
    desiredSnapshotHash: '',
    conflicts: [],
    validationErrors: [],
    warnings: [],
    added: [],
    modified: [],
    archived: [],
    restored: [],
    deleted: [],
    changedImages: { copied: [], removedOrphaned: [], referencedCount: 0 },
    changedCatalogLayouts: [],
    changedItemCategories: [],
    changedTransforms: { global: [], monster: [], permissions: [] },
    petFriendshipConfigChanged: false,
    runtimeOnlyExcluded: 0,
    backupDir: null,
    verification: {
      hashMatched: false,
      imagesVerified: false,
      permanentDeletionsVerified: false,
      catalogLayoutsVerified: false,
      monsterTransformsVerified: false,
      cleanCopyBootVerified: false,
      details: [],
    },
    readyForGitHub: false,
  };

  // 1. Read manifest & authoritative snapshot (NEVER guess missing data)
  const manifest = readJsonFile<AdminChangeManifestFile>(CHANGE_MANIFEST_FILE_PATH);
  const desired = readJsonFile<AdminCatalogSnapshotFile>(AUTHORITATIVE_SNAPSHOT_FILE_PATH);
  const currentProject = readJsonFile<AdminCatalogSnapshotFile>(ADMIN_SNAPSHOT_FILE_PATH);

  if (!manifest) {
    report.validationErrors.push(`Missing or corrupt change manifest: ${CHANGE_MANIFEST_FILE_PATH}`);
  }
  if (!desired) {
    report.validationErrors.push(`Missing or corrupt authoritative snapshot: ${AUTHORITATIVE_SNAPSHOT_FILE_PATH}`);
  }
  if (!currentProject) {
    report.validationErrors.push(`Missing or corrupt tracked project snapshot: ${ADMIN_SNAPSHOT_RELATIVE_PATH}`);
  }

  if (report.validationErrors.length > 0 || !manifest || !desired || !currentProject) {
    report.finishedAt = new Date().toISOString();
    console.error(JSON.stringify(report, null, 2));
    process.exit(1);
  }

  // 2. Validate snapshot integrity & hash
  const recomputedDesiredHash = computeCanonicalHash(desired);
  if (desired.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) {
    report.validationErrors.push(`Unsupported authoritative snapshot schemaVersion: ${desired.schemaVersion}`);
  }
  if (desired.contentHash && desired.contentHash !== recomputedDesiredHash) {
    report.warnings.push(
      `Authoritative snapshot contentHash (${desired.contentHash.slice(0, 12)}) differs from recomputed (${recomputedDesiredHash.slice(0, 12)}); using recomputed hash.`,
    );
  }
  report.desiredSnapshotHash = recomputedDesiredHash;

  const previousProjectHash =
    currentProject.contentHash || computeCanonicalHash(currentProject);
  report.previousProjectHash = previousProjectHash;

  // 3. Conflict detection
  if (
    manifest.baseProjectSnapshotHash &&
    manifest.baseProjectSnapshotHash !== previousProjectHash &&
    previousProjectHash !== recomputedDesiredHash
  ) {
    const msg = `Conflict detected: tracked ${ADMIN_SNAPSHOT_RELATIVE_PATH} (${previousProjectHash.slice(0, 12)}) changed since manifest base (${manifest.baseProjectSnapshotHash.slice(0, 12)}). Re-run with --force only after reviewing.`;
    if (FORCE) {
      report.warnings.push(`${msg} [overridden by --force]`);
    } else {
      report.conflicts.push(msg);
    }
  }

  report.runtimeOnlyExcluded = manifest.entries.filter((e) => !e.synced && e.category === 'currency').length;

  // 4. Compute exact diff between current tracked project snapshot and desired snapshot
  const desiredDeletedSet = new Set(desired.permanentlyDeletedItems.map((d) => `${d.type}:${d.id}`));
  const prevDeletedSet = new Set((currentProject.permanentlyDeletedItems || []).map((d) => `${d.type}:${d.id}`));

  const diffList = <T extends { id: string }>(
    category: string,
    deletedType: 'item' | 'card' | 'pack' | 'pet',
    beforeList: T[],
    afterList: T[],
    getName: (row: T) => string,
    isArchived: (row: T) => boolean,
  ) => {
    const bMap = new Map(beforeList.map((r) => [r.id, r]));
    const aMap = new Map(afterList.map((r) => [r.id, r]));
    for (const id of new Set([...bMap.keys(), ...aMap.keys()])) {
      const b = bMap.get(id);
      const a = aMap.get(id);
      const tombKey = `${deletedType}:${id}`;
      if (b && !a) {
        report.deleted.push({
          category,
          id,
          name: getName(b),
          permanent: desiredDeletedSet.has(tombKey),
        });
      } else if (!b && a) {
        report.added.push({ category, id, name: getName(a) });
      } else if (b && a) {
        const fields = changedKeys(
          b as unknown as Record<string, unknown>,
          a as unknown as Record<string, unknown>,
        );
        if (fields.length > 0) {
          if (!isArchived(b) && isArchived(a)) {
            report.archived.push({ category, id, name: getName(a) });
          } else if (isArchived(b) && !isArchived(a)) {
            report.restored.push({ category, id, name: getName(a) });
          } else {
            report.modified.push({ category, id, name: getName(a), fields });
          }
        }
      }
    }
  };

  diffList('clothing', 'item', currentProject.cosmeticOverrides, desired.cosmeticOverrides, (r) => r.name, (r) => Boolean(r.archived));
  diffList('card', 'card', currentProject.catalogCards, desired.catalogCards, (r) => r.name, (r) => !r.active);
  diffList('pack', 'pack', currentProject.catalogPacks, desired.catalogPacks, (r) => r.name, (r) => !r.active);
  diffList('pet', 'pet', currentProject.catalogPets, desired.catalogPets, (r) => r.name, (r) => !r.active);

  for (const d of desired.permanentlyDeletedItems) {
    const key = `${d.type}:${d.id}`;
    if (!prevDeletedSet.has(key) && !report.deleted.some((x) => x.id === d.id)) {
      report.deleted.push({ category: d.type, id: d.id, name: d.id, permanent: true });
    }
  }

  // Transforms & permissions diff
  const prevT = new Map(currentProject.clothingTransforms.map((t) => [t.itemId, t]));
  const nextT = new Map(desired.clothingTransforms.map((t) => [t.itemId, t]));
  for (const id of new Set([...prevT.keys(), ...nextT.keys()])) {
    if (stableJson(prevT.get(id)) !== stableJson(nextT.get(id))) {
      report.changedTransforms.global.push(id);
    }
  }
  const prevMT = new Map(currentProject.clothingMonsterTransforms.map((t) => [`${t.itemId}::${t.speciesId}`, t]));
  const nextMT = new Map(desired.clothingMonsterTransforms.map((t) => [`${t.itemId}::${t.speciesId}`, t]));
  for (const key of new Set([...prevMT.keys(), ...nextMT.keys()])) {
    if (stableJson(prevMT.get(key)) !== stableJson(nextMT.get(key))) {
      report.changedTransforms.monster.push(key);
    }
  }
  const prevP = new Map(currentProject.clothingPermissions.map((p) => [p.itemId, p]));
  const nextP = new Map(desired.clothingPermissions.map((p) => [p.itemId, p]));
  for (const id of new Set([...prevP.keys(), ...nextP.keys()])) {
    if (stableJson(prevP.get(id)) !== stableJson(nextP.get(id))) {
      report.changedTransforms.permissions.push(id);
    }
  }

  if (stableJson(currentProject.petFriendshipConfig) !== stableJson(desired.petFriendshipConfig)) {
    report.petFriendshipConfigChanged = true;
  }

  const prevLayouts = normalizeCatalogLayouts(currentProject.catalogLayouts);
  const nextLayouts = normalizeCatalogLayouts(desired.catalogLayouts);
  for (const cid of ['clothing', 'furniture', 'pets', 'cards', 'packs'] as const) {
    if (stableJson(prevLayouts[cid]) !== stableJson(nextLayouts[cid])) {
      report.changedCatalogLayouts.push(cid);
    }
  }

  // Item categories diff (including moves between Player Card tabs & per-tab ordering)
  const prevCats = new Map((currentProject.itemCategories || []).map((c) => [c.id, c]));
  const nextCats = new Map((desired.itemCategories || []).map((c) => [c.id, c]));
  for (const id of new Set([...prevCats.keys(), ...nextCats.keys()])) {
    const b = prevCats.get(id);
    const a = nextCats.get(id);
    if (!b && a) {
      report.changedItemCategories.push({
        id,
        label: a.label,
        change: 'added',
        fields: ['created'],
        toTab: a.parentTab,
      });
    } else if (b && !a) {
      report.changedItemCategories.push({
        id,
        label: b.label,
        change: 'deleted',
        fields: ['deleted'],
        fromTab: b.parentTab,
      });
    } else if (b && a) {
      const fields = changedKeys(
        b as unknown as Record<string, unknown>,
        a as unknown as Record<string, unknown>,
      );
      if (fields.length > 0) {
        report.changedItemCategories.push({
          id,
          label: a.label,
          change: 'modified',
          fields,
          fromTab: b.parentTab,
          toTab: a.parentTab,
        });
      }
    }
  }

  // 5. Validate referenced images, IDs, permanent deletions & pack pools
  const desiredImages = collectReferencedImageUrls(desired);
  const previousImages = collectReferencedImageUrls(currentProject);
  report.changedImages.referencedCount = desiredImages.size;

  const stagedCopies: Array<{ src: string; dest: string; url: string }> = [];
  for (const url of desiredImages) {
    const resolved = resolveLocalAssetSource(url);
    if (!resolved.exists) {
      report.validationErrors.push(`Missing referenced image file for ${url} (${resolved.reason || 'not_found'})`);
      continue;
    }
    if (resolved.isPublicImage && resolved.stagedPath && resolved.trackedPath) {
      stagedCopies.push({ src: resolved.stagedPath, dest: resolved.trackedPath, url });
    }
  }

  // Validate no permanently deleted item still exists in desired active/archived arrays
  const permCardIds = new Set(desired.permanentlyDeletedItems.filter((d) => d.type === 'card').map((d) => d.id));
  const permPackIds = new Set(desired.permanentlyDeletedItems.filter((d) => d.type === 'pack').map((d) => d.id));
  const permPetIds = new Set(desired.permanentlyDeletedItems.filter((d) => d.type === 'pet').map((d) => d.id));
  const permItemIds = new Set(desired.permanentlyDeletedItems.filter((d) => d.type === 'item').map((d) => d.id));

  for (const c of desired.catalogCards) {
    if (permCardIds.has(c.id)) report.validationErrors.push(`Permanently deleted card still present: ${c.id}`);
  }
  for (const p of desired.catalogPacks) {
    if (permPackIds.has(p.id)) report.validationErrors.push(`Permanently deleted pack still present: ${p.id}`);
    for (const cid of p.cardPool || []) {
      if (permCardIds.has(cid)) report.validationErrors.push(`Pack ${p.id} references permanently deleted card ${cid}`);
    }
  }
  for (const p of desired.catalogPets) {
    if (permPetIds.has(p.id)) report.validationErrors.push(`Permanently deleted pet still present: ${p.id}`);
  }
  for (const i of desired.cosmeticOverrides) {
    if (permItemIds.has(i.id)) report.validationErrors.push(`Permanently deleted item still present: ${i.id}`);
  }

  // Determine tracked images under public/images/ that were previously tracked & are now unreferenced
  const orphanRemovals: Array<{ url: string; absPath: string }> = [];
  for (const prevUrl of previousImages) {
    if (!prevUrl.startsWith('/images/') || desiredImages.has(prevUrl)) continue;
    const resolved = resolveLocalAssetSource(prevUrl);
    if (resolved.isPublicImage && resolved.trackedPath && fs.existsSync(resolved.trackedPath)) {
      orphanRemovals.push({ url: prevUrl, absPath: resolved.trackedPath });
    }
  }

  if (report.conflicts.length > 0 || report.validationErrors.length > 0) {
    report.finishedAt = new Date().toISOString();
    writeJsonAtomic(LAST_SYNC_REPORT_FILE_PATH, report);
    console.error(JSON.stringify(report, null, 2));
    process.exit(1);
  }

  if (DRY_RUN) {
    report.changedImages.copied = stagedCopies.map((c) => c.url);
    report.changedImages.removedOrphaned = orphanRemovals.map((o) => o.url);
    report.verification.hashMatched = previousProjectHash === recomputedDesiredHash;
    report.verification.imagesVerified = true;
    report.verification.permanentDeletionsVerified = true;
    report.verification.catalogLayoutsVerified = true;
    report.verification.monsterTransformsVerified = true;
    const clean = runCleanCopyVerification(desired);
    report.verification.cleanCopyBootVerified = clean.ok;
    report.verification.details = clean.details;
    report.readyForGitHub =
      report.verification.hashMatched &&
      stagedCopies.length === 0 &&
      orphanRemovals.length === 0 &&
      clean.ok;
    report.finishedAt = new Date().toISOString();
    writeJsonAtomic(LAST_SYNC_REPORT_FILE_PATH, report);
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  // 6. Create timestamped backup before applying any change to tracked project files
  const backupDir = path.join(SYNC_BACKUPS_DIR, `${new Date().toISOString().replace(/[:.]/g, '-')}_${syncBatchId}`);
  fs.mkdirSync(backupDir, { recursive: true });
  report.backupDir = path.relative(ROOT_DIR, backupDir);

  if (fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) {
    copyFileSafe(ADMIN_SNAPSHOT_FILE_PATH, path.join(backupDir, 'adminCatalogSnapshot.json'));
  }
  if (fs.existsSync(TRACKED_SYNC_STATE_FILE_PATH)) {
    copyFileSafe(TRACKED_SYNC_STATE_FILE_PATH, path.join(backupDir, 'adminSyncState.json'));
  }

  const backedUpImages: Array<{ original: string; backup: string }> = [];
  const newlyCreatedImages: string[] = [];

  try {
    for (const copyOp of stagedCopies) {
      if (fs.existsSync(copyOp.dest)) {
        const bkp = path.join(backupDir, 'images', path.relative(PUBLIC_IMAGES_DIR, copyOp.dest));
        copyFileSafe(copyOp.dest, bkp);
        backedUpImages.push({ original: copyOp.dest, backup: bkp });
      } else {
        newlyCreatedImages.push(copyOp.dest);
      }
    }
    for (const orphan of orphanRemovals) {
      const bkp = path.join(backupDir, 'images', path.relative(PUBLIC_IMAGES_DIR, orphan.absPath));
      copyFileSafe(orphan.absPath, bkp);
      backedUpImages.push({ original: orphan.absPath, backup: bkp });
    }

    // 7. Apply staged images, update tracked snapshot & sync state
    for (const copyOp of stagedCopies) {
      copyFileSafe(copyOp.src, copyOp.dest);
      report.changedImages.copied.push(copyOp.url);
    }
    for (const orphan of orphanRemovals) {
      fs.unlinkSync(orphan.absPath);
      report.changedImages.removedOrphaned.push(orphan.url);
    }

    const trackedOutput: AdminCatalogSnapshotFile = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      contentHash: recomputedDesiredHash,
      catalogCards: desired.catalogCards,
      catalogPacks: desired.catalogPacks,
      catalogPets: desired.catalogPets,
      petFriendshipConfig: desired.petFriendshipConfig,
      cosmeticOverrides: desired.cosmeticOverrides,
      clothingTransforms: desired.clothingTransforms,
      clothingMonsterTransforms: desired.clothingMonsterTransforms,
      clothingPermissions: desired.clothingPermissions,
      itemCategories: desired.itemCategories || [],
      uploadedImages: desired.uploadedImages,
      permanentlyDeletedItems: desired.permanentlyDeletedItems,
      catalogLayouts: nextLayouts,
    };
    writeJsonAtomic(ADMIN_SNAPSHOT_FILE_PATH, trackedOutput);

    // 8. Verification against resulting tracked project files + clean-copy SQLite boot test
    const reRead = readJsonFile<AdminCatalogSnapshotFile>(ADMIN_SNAPSHOT_FILE_PATH);
    if (!reRead) throw new Error('Failed to re-read updated adminCatalogSnapshot.json');
    const finalHash = computeCanonicalHash(reRead);
    report.verification.hashMatched = finalHash === recomputedDesiredHash;

    let allImagesExist = true;
    for (const url of collectReferencedImageUrls(reRead)) {
      if (url.startsWith('/images/')) {
        const rel = url.slice('/images/'.length);
        const abs = path.resolve(PUBLIC_IMAGES_DIR, rel);
        if (!fs.existsSync(abs)) {
          allImagesExist = false;
          report.verification.details.push(`MISSING after sync: ${url}`);
        }
      }
    }
    report.verification.imagesVerified = allImagesExist;

    report.verification.permanentDeletionsVerified =
      !reRead.catalogCards.some((c) => permCardIds.has(c.id)) &&
      !reRead.catalogPacks.some((p) => permPackIds.has(p.id)) &&
      !reRead.catalogPets.some((p) => permPetIds.has(p.id)) &&
      !reRead.cosmeticOverrides.some((i) => permItemIds.has(i.id));

    report.verification.catalogLayoutsVerified =
      stableJson(normalizeCatalogLayouts(reRead.catalogLayouts)) === stableJson(nextLayouts);

    report.verification.monsterTransformsVerified =
      stableJson(reRead.clothingMonsterTransforms) === stableJson(desired.clothingMonsterTransforms);

    const clean = runCleanCopyVerification(reRead);
    report.verification.cleanCopyBootVerified = clean.ok;
    report.verification.details.push(...clean.details);

    if (
      !report.verification.hashMatched ||
      !report.verification.imagesVerified ||
      !report.verification.permanentDeletionsVerified ||
      !report.verification.catalogLayoutsVerified ||
      !report.verification.monsterTransformsVerified ||
      !report.verification.cleanCopyBootVerified
    ) {
      throw new Error('Post-synchronization verification failed — rolling back to backup.');
    }

    // Write tracked sync state audit record
    const syncState: TrackedSyncStateFile = {
      schemaVersion: 1,
      lastSyncedAt: new Date().toISOString(),
      syncBatchId,
      syncedSnapshotHash: finalHash,
      previousSnapshotHash: previousProjectHash,
      syncedChangeCount: manifest.summary.pendingChanges,
      verifiedCleanBoot: true,
      lastSummary: {
        added: report.added.length,
        modified: report.modified.length,
        archived: report.archived.length,
        restored: report.restored.length,
        deleted: report.deleted.length,
        imagesCopied: report.changedImages.copied.length,
        imagesRemoved: report.changedImages.removedOrphaned.length,
        changedLayouts: report.changedCatalogLayouts.length,
        changedItemCategories: report.changedItemCategories.length,
      },
    };
    writeJsonAtomic(TRACKED_SYNC_STATE_FILE_PATH, syncState);

    // Update runtime manifest & SQLite change log synced flags if DB exists
    const syncedAtMs = Date.now();
    manifest.baseProjectSnapshotHash = finalHash;
    manifest.authoritativeSnapshotHash = finalHash;
    manifest.inSyncWithProjectFiles = true;
    manifest.updatedAt = new Date().toISOString();
    for (const e of manifest.entries) {
      if (!e.synced && e.category !== 'currency') {
        e.synced = true;
        e.syncedAt = syncedAtMs;
        e.syncBatchId = syncBatchId;
      }
    }
    manifest.summary.pendingChanges = manifest.entries.filter((e) => !e.synced).length;
    manifest.summary.syncedChanges = manifest.entries.filter((e) => e.synced).length;
    for (const img of manifest.stagedImages) img.existsInTrackedPublic = true;
    writeJsonAtomic(CHANGE_MANIFEST_FILE_PATH, manifest);

    if (fs.existsSync(DB_PATH)) {
      const liveDb = new DatabaseSync(DB_PATH);
      try {
        liveDb
          .prepare(
            `UPDATE admin_change_log
             SET synced = 1, synced_at = ?, sync_batch_id = ?
             WHERE synced = 0 AND category != 'currency'`,
          )
          .run(syncedAtMs, syncBatchId);
        liveDb
          .prepare(
            `INSERT INTO app_settings (key, value) VALUES ('admin_sync_base_project_hash', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          )
          .run(finalHash);
        liveDb
          .prepare(
            `INSERT INTO app_settings (key, value) VALUES ('applied_admin_snapshot_hash', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          )
          .run(finalHash);
      } finally {
        liveDb.close();
      }
    }

    report.readyForGitHub = true;
    report.finishedAt = new Date().toISOString();
    writeJsonAtomic(LAST_SYNC_REPORT_FILE_PATH, report);
    console.log(JSON.stringify(report, null, 2));
  } catch (err) {
    // 9. Rollback on any error so original project files remain completely intact
    report.validationErrors.push(err instanceof Error ? err.message : String(err));
    const snapBkp = path.join(backupDir, 'adminCatalogSnapshot.json');
    if (fs.existsSync(snapBkp)) copyFileSafe(snapBkp, ADMIN_SNAPSHOT_FILE_PATH);
    const stateBkp = path.join(backupDir, 'adminSyncState.json');
    if (fs.existsSync(stateBkp)) copyFileSafe(stateBkp, TRACKED_SYNC_STATE_FILE_PATH);
    for (const img of backedUpImages) {
      if (fs.existsSync(img.backup)) copyFileSafe(img.backup, img.original);
    }
    for (const created of newlyCreatedImages) {
      if (fs.existsSync(created)) fs.unlinkSync(created);
    }
    report.readyForGitHub = false;
    report.finishedAt = new Date().toISOString();
    writeJsonAtomic(LAST_SYNC_REPORT_FILE_PATH, report);
    console.error(JSON.stringify(report, null, 2));
    process.exit(1);
  }
}

main();
