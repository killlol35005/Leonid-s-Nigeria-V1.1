import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADMIN_SNAPSHOT_FILE_PATH,
  ADMIN_SNAPSHOT_RELATIVE_PATH,
  buildAdminSnapshotPayload,
  computeCanonicalHash,
  SNAPSHOT_SCHEMA_VERSION,
  STAGED_IMAGES_DIR,
  type AdminCatalogSnapshotFile,
  type AdminCatalogSnapshotPayload,
} from './adminSnapshot';
import { db } from './db';

export const SYNC_STAGING_DIR = path.resolve(process.cwd(), 'data', 'admin_sync');
export const CHANGE_MANIFEST_RELATIVE_PATH = 'data/admin_sync/adminChangeManifest.json';
export const CHANGE_MANIFEST_FILE_PATH = path.join(SYNC_STAGING_DIR, 'adminChangeManifest.json');
export const AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH = 'data/admin_sync/authoritativeSnapshot.json';
export const AUTHORITATIVE_SNAPSHOT_FILE_PATH = path.join(SYNC_STAGING_DIR, 'authoritativeSnapshot.json');
export const SYNC_BACKUPS_DIR = path.join(SYNC_STAGING_DIR, 'backups');
export const LAST_SYNC_REPORT_FILE_PATH = path.join(SYNC_STAGING_DIR, 'lastSyncReport.json');
export const TRACKED_SYNC_STATE_RELATIVE_PATH = 'src/data/adminSyncState.json';
export const TRACKED_SYNC_STATE_FILE_PATH = path.resolve(
  process.cwd(),
  'src',
  'data',
  'adminSyncState.json',
);

export const AI_SYNC_PROMPT = 'Synchronize all Admin Panel changes into the GAMEZONE project files.';

export type AdminChangeOperation =
  | 'add'
  | 'edit'
  | 'archive'
  | 'restore'
  | 'delete'
  | 'permanent_delete'
  | 'upload'
  | 'replace_image'
  | 'move_category'
  | 'reorder'
  | 'config_change';

export type AdminChangeCategory =
  | 'clothing'
  | 'card'
  | 'pack'
  | 'pet'
  | 'pet_friendship'
  | 'clothing_transform'
  | 'monster_clothing_transform'
  | 'clothing_permission'
  | 'catalog_layout'
  | 'item_category'
  | 'image'
  | 'currency'
  | 'other';

export interface AdminChangeEntry {
  id: string;
  batchId: string;
  seq: number;
  timestamp: number;
  adminUid: string | null;
  adminUsername: string | null;
  operation: AdminChangeOperation;
  category: AdminChangeCategory;
  itemId: string;
  itemName: string;
  before: unknown;
  after: unknown;
  imagePaths: string[];
  configChanges: string[];
  source: string;
  synced: boolean;
  syncedAt: number | null;
  syncBatchId: string | null;
}

export interface AdminChangeManifestFile {
  schemaVersion: number;
  updatedAt: string;
  aiSyncCommand: string;
  baseProjectSnapshotPath: string;
  baseProjectSnapshotHash: string | null;
  authoritativeSnapshotPath: string;
  authoritativeSnapshotHash: string;
  inSyncWithProjectFiles: boolean;
  summary: {
    totalRecordedChanges: number;
    pendingChanges: number;
    syncedChanges: number;
    pendingByCategory: Record<string, number>;
    pendingByOperation: Record<string, number>;
    stagedImageCount: number;
  };
  stagedImages: Array<{
    category: string;
    filename: string;
    relativePath: string;
    url: string;
    byteSize: number;
    existsInTrackedPublic: boolean;
  }>;
  entries: AdminChangeEntry[];
}

export interface TrackedSyncStateFile {
  schemaVersion: number;
  lastSyncedAt: string | null;
  syncBatchId: string | null;
  syncedSnapshotHash: string | null;
  previousSnapshotHash: string | null;
  syncedChangeCount: number;
  verifiedCleanBoot: boolean;
  lastSummary: Record<string, unknown> | null;
}

export interface ChangeMeta {
  adminUid?: string | null;
  adminUsername?: string | null;
  source: string;
  batchId?: string;
  timestamp?: number;
}

const MANIFEST_SCHEMA_VERSION = 1;
const BASE_PROJECT_HASH_KEY = 'admin_sync_base_project_hash';

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  ensureDir(dir);
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return String(value);
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

function listChangedFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
  ignoreKeys: Set<string> = new Set(['updatedAt', 'createdAt', 'archivedAt']),
): string[] {
  if (!before && !after) return [];
  if (!before) return Object.keys(after || {}).filter((k) => !ignoreKeys.has(k));
  if (!after) return Object.keys(before).filter((k) => !ignoreKeys.has(k));
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];
  for (const key of keys) {
    if (ignoreKeys.has(key)) continue;
    if (stableStringify(before[key]) !== stableStringify(after[key])) {
      changed.push(key);
    }
  }
  return changed.sort();
}

function collectImagePaths(obj: unknown, out: Set<string>): void {
  if (!obj) return;
  if (typeof obj === 'string') {
    const val = obj.trim();
    if (
      val.startsWith('/images/') ||
      val.startsWith('/assets/') ||
      val.startsWith('/src/assets/') ||
      val.startsWith('public/images/')
    ) {
      out.add(val);
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (const v of obj) collectImagePaths(v, out);
    return;
  }
  if (typeof obj === 'object') {
    for (const v of Object.values(obj as Record<string, unknown>)) {
      collectImagePaths(v, out);
    }
  }
}

function uniqueImagePaths(before: unknown, after: unknown): string[] {
  const set = new Set<string>();
  collectImagePaths(before, set);
  collectImagePaths(after, set);
  return Array.from(set).sort();
}

export function readTrackedProjectSnapshotHash(): string | null {
  if (!fs.existsSync(ADMIN_SNAPSHOT_FILE_PATH)) return null;
  try {
    const parsed = JSON.parse(
      fs.readFileSync(ADMIN_SNAPSHOT_FILE_PATH, 'utf8'),
    ) as Partial<AdminCatalogSnapshotFile>;
    if (typeof parsed.contentHash === 'string' && parsed.contentHash.trim()) {
      return parsed.contentHash.trim();
    }
    if (Array.isArray(parsed.catalogCards)) {
      return computeCanonicalHash(parsed as AdminCatalogSnapshotPayload);
    }
    return null;
  } catch {
    return null;
  }
}

export function recordBaseProjectSnapshotHashIfMissing(): string | null {
  const existing = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(BASE_PROJECT_HASH_KEY) as { value?: string } | undefined;
  if (existing?.value) return existing.value;
  const projectHash = readTrackedProjectSnapshotHash();
  if (projectHash) {
    db.prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(BASE_PROJECT_HASH_KEY, projectHash);
  }
  return projectHash;
}

export function listStagedRuntimeImages(): AdminChangeManifestFile['stagedImages'] {
  const out: AdminChangeManifestFile['stagedImages'] = [];
  if (!fs.existsSync(STAGED_IMAGES_DIR)) return out;
  const publicImagesDir = path.resolve(process.cwd(), 'public', 'images');
  const walk = (dir: string, relPrefix: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else if (entry.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(entry.name)) {
        const parts = rel.split('/');
        const category = parts.length > 1 ? parts[0] : 'other';
        const filename = parts[parts.length - 1];
        const stat = fs.statSync(full);
        const trackedPath = path.resolve(publicImagesDir, rel);
        out.push({
          category,
          filename,
          relativePath: `public/images/${rel}`,
          url: `/images/${rel}`,
          byteSize: stat.size,
          existsInTrackedPublic: fs.existsSync(trackedPath),
        });
      }
    }
  };
  walk(STAGED_IMAGES_DIR, '');
  return out.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

export function captureAuthoritativeDbState(): AdminCatalogSnapshotPayload {
  return buildAdminSnapshotPayload({ includeStagedImages: true });
}

interface PendingChangeDraft {
  operation: AdminChangeOperation;
  category: AdminChangeCategory;
  itemId: string;
  itemName: string;
  before: unknown;
  after: unknown;
  imagePaths: string[];
  configChanges: string[];
}

export function diffAuthoritativeStates(
  before: AdminCatalogSnapshotPayload,
  after: AdminCatalogSnapshotPayload,
): PendingChangeDraft[] {
  const changes: PendingChangeDraft[] = [];

  const baseDeletedKeys = new Set(before.permanentlyDeletedItems.map((d) => `${d.type}:${d.id}`));
  const nextDeletedKeys = new Set(after.permanentlyDeletedItems.map((d) => `${d.type}:${d.id}`));

  const makeEntityDiff = <T extends { id: string }>(params: {
    beforeList: T[];
    afterList: T[];
    deletedType: 'item' | 'card' | 'pack' | 'pet';
    category: AdminChangeCategory;
    getName: (row: T) => string;
    isArchived: (row: T) => boolean;
    imageKeys: string[];
    slotKey?: string;
  }) => {
    const bMap = new Map(params.beforeList.map((r) => [r.id, r]));
    const aMap = new Map(params.afterList.map((r) => [r.id, r]));
    const allIds = new Set([...bMap.keys(), ...aMap.keys()]);

    for (const id of allIds) {
      const b = bMap.get(id) ?? null;
      const a = aMap.get(id) ?? null;
      const tombKey = `${params.deletedType}:${id}`;
      const newlyPermDeleted = !baseDeletedKeys.has(tombKey) && nextDeletedKeys.has(tombKey);

      if (b && !a) {
        changes.push({
          operation: newlyPermDeleted ? 'permanent_delete' : 'delete',
          category: params.category,
          itemId: id,
          itemName: params.getName(b),
          before: b,
          after: null,
          imagePaths: uniqueImagePaths(b, null),
          configChanges: newlyPermDeleted ? ['permanently_deleted'] : ['deleted'],
        });
        continue;
      }

      if (!b && a) {
        changes.push({
          operation: params.isArchived(a) ? 'archive' : 'add',
          category: params.category,
          itemId: id,
          itemName: params.getName(a),
          before: null,
          after: a,
          imagePaths: uniqueImagePaths(null, a),
          configChanges: ['created'],
        });
        continue;
      }

      if (!b || !a) continue;
      const changedFields = listChangedFields(
        b as unknown as Record<string, unknown>,
        a as unknown as Record<string, unknown>,
      );
      if (changedFields.length === 0) continue;

      const wasArchived = params.isArchived(b);
      const nowArchived = params.isArchived(a);
      const imageChanged = params.imageKeys.some((k) => changedFields.includes(k));
      const slotChanged = Boolean(params.slotKey && changedFields.includes(params.slotKey));

      let op: AdminChangeOperation = 'edit';
      if (!wasArchived && nowArchived) op = 'archive';
      else if (wasArchived && !nowArchived) op = 'restore';
      else if (slotChanged) op = 'move_category';
      else if (imageChanged && changedFields.every((f) => params.imageKeys.includes(f))) {
        op = 'replace_image';
      }

      changes.push({
        operation: op,
        category: params.category,
        itemId: id,
        itemName: params.getName(a),
        before: b,
        after: a,
        imagePaths: uniqueImagePaths(b, a),
        configChanges: changedFields,
      });
    }
  };

  makeEntityDiff({
    beforeList: before.cosmeticOverrides,
    afterList: after.cosmeticOverrides,
    deletedType: 'item',
    category: 'clothing',
    getName: (r) => r.name || r.id,
    isArchived: (r) => Boolean(r.archived),
    imageKeys: ['imageSrc'],
    slotKey: 'slot',
  });

  makeEntityDiff({
    beforeList: before.catalogCards,
    afterList: after.catalogCards,
    deletedType: 'card',
    category: 'card',
    getName: (r) => r.name || r.id,
    isArchived: (r) => !r.active,
    imageKeys: ['imageUrl'],
  });

  makeEntityDiff({
    beforeList: before.catalogPacks,
    afterList: after.catalogPacks,
    deletedType: 'pack',
    category: 'pack',
    getName: (r) => r.name || r.id,
    isArchived: (r) => !r.active,
    imageKeys: ['imageUrl', 'tornImageUrl'],
  });

  makeEntityDiff({
    beforeList: before.catalogPets,
    afterList: after.catalogPets,
    deletedType: 'pet',
    category: 'pet',
    getName: (r) => r.name || r.id,
    isArchived: (r) => !r.active,
    imageKeys: ['imageUrl'],
  });

  // Also record permanent deletions of items that were not in before.cosmeticOverrides (e.g., built-in items)
  for (const d of after.permanentlyDeletedItems) {
    const key = `${d.type}:${d.id}`;
    if (baseDeletedKeys.has(key)) continue;
    const alreadyLogged = changes.some(
      (c) => c.operation === 'permanent_delete' && c.itemId === d.id,
    );
    if (!alreadyLogged) {
      const cat: AdminChangeCategory =
        d.type === 'item'
          ? 'clothing'
          : d.type === 'card'
            ? 'card'
            : d.type === 'pack'
              ? 'pack'
              : 'pet';
      changes.push({
        operation: 'permanent_delete',
        category: cat,
        itemId: d.id,
        itemName: d.id,
        before: { id: d.id, type: d.type, deleted: false },
        after: null,
        imagePaths: [],
        configChanges: ['permanently_deleted'],
      });
    }
  }

  // Pet friendship config
  const friendshipChanged = listChangedFields(
    before.petFriendshipConfig as unknown as Record<string, unknown>,
    after.petFriendshipConfig as unknown as Record<string, unknown>,
  );
  if (friendshipChanged.length > 0) {
    changes.push({
      operation: 'config_change',
      category: 'pet_friendship',
      itemId: 'pet_friendship_config',
      itemName: 'הגדרות חברות חיות מחמד',
      before: before.petFriendshipConfig,
      after: after.petFriendshipConfig,
      imagePaths: [],
      configChanges: friendshipChanged,
    });
  }

  // Global clothing transforms
  const btMap = new Map(before.clothingTransforms.map((t) => [t.itemId, t]));
  const atMap = new Map(after.clothingTransforms.map((t) => [t.itemId, t]));
  for (const itemId of new Set([...btMap.keys(), ...atMap.keys()])) {
    const b = btMap.get(itemId) ?? null;
    const a = atMap.get(itemId) ?? null;
    const fields = listChangedFields(
      b as unknown as Record<string, unknown> | null,
      a as unknown as Record<string, unknown> | null,
    );
    if (fields.length === 0) continue;
    changes.push({
      operation: !b ? 'add' : !a ? 'delete' : 'config_change',
      category: 'clothing_transform',
      itemId,
      itemName: `מיקום לבוש (${itemId})`,
      before: b,
      after: a,
      imagePaths: [],
      configChanges: fields,
    });
  }

  // Monster-specific clothing transforms
  const bmMap = new Map(
    before.clothingMonsterTransforms.map((t) => [`${t.itemId}::${t.speciesId}`, t]),
  );
  const amMap = new Map(
    after.clothingMonsterTransforms.map((t) => [`${t.itemId}::${t.speciesId}`, t]),
  );
  for (const key of new Set([...bmMap.keys(), ...amMap.keys()])) {
    const b = bmMap.get(key) ?? null;
    const a = amMap.get(key) ?? null;
    const fields = listChangedFields(
      b as unknown as Record<string, unknown> | null,
      a as unknown as Record<string, unknown> | null,
    );
    if (fields.length === 0) continue;
    changes.push({
      operation: !b ? 'add' : !a ? 'delete' : 'config_change',
      category: 'monster_clothing_transform',
      itemId: key,
      itemName: `מיקום לבוש למפלצת (${key})`,
      before: b,
      after: a,
      imagePaths: [],
      configChanges: fields,
    });
  }

  // Clothing edit permissions
  const bpMap = new Map(before.clothingPermissions.map((p) => [p.itemId, p]));
  const apMap = new Map(after.clothingPermissions.map((p) => [p.itemId, p]));
  for (const itemId of new Set([...bpMap.keys(), ...apMap.keys()])) {
    const b = bpMap.get(itemId) ?? null;
    const a = apMap.get(itemId) ?? null;
    const bVal = b ? b.allowPersonalEdit : true;
    const aVal = a ? a.allowPersonalEdit : true;
    if (bVal === aVal && Boolean(b) === Boolean(a)) continue;
    changes.push({
      operation: 'config_change',
      category: 'clothing_permission',
      itemId,
      itemName: `הרשאת עריכה אישית (${itemId})`,
      before: b,
      after: a,
      imagePaths: [],
      configChanges: ['allowPersonalEdit'],
    });
  }

  // Catalog layouts (per catalog ID)
  const layoutIds: Array<keyof AdminCatalogSnapshotPayload['catalogLayouts']> = [
    'clothing',
    'furniture',
    'pets',
    'cards',
    'packs',
  ];
  for (const catalogId of layoutIds) {
    const b = before.catalogLayouts[catalogId];
    const a = after.catalogLayouts[catalogId];
    const fields = listChangedFields(
      b as unknown as Record<string, unknown>,
      a as unknown as Record<string, unknown>,
    );
    if (fields.length === 0) continue;
    const op: AdminChangeOperation = fields.includes('itemCategoryOverrides')
      ? 'move_category'
      : 'reorder';
    changes.push({
      operation: op,
      category: 'catalog_layout',
      itemId: catalogId,
      itemName: `סידור קטלוג (${catalogId})`,
      before: b,
      after: a,
      imagePaths: [],
      configChanges: fields,
    });
  }

  // Uploaded images metadata
  const biMap = new Map(before.uploadedImages.map((u) => [u.relativePath || u.filename, u]));
  const aiMap = new Map(after.uploadedImages.map((u) => [u.relativePath || u.filename, u]));
  for (const key of new Set([...biMap.keys(), ...aiMap.keys()])) {
    const b = biMap.get(key) ?? null;
    const a = aiMap.get(key) ?? null;
    if (b && !a) {
      changes.push({
        operation: 'delete',
        category: 'image',
        itemId: b.filename,
        itemName: b.relativePath || b.filename,
        before: b,
        after: null,
        imagePaths: [b.relativePath || `public/images/${b.category}/${b.filename}`],
        configChanges: ['image_removed'],
      });
    } else if (!b && a) {
      changes.push({
        operation: 'upload',
        category: 'image',
        itemId: a.filename,
        itemName: a.relativePath || a.filename,
        before: null,
        after: a,
        imagePaths: [a.relativePath || `public/images/${a.category}/${a.filename}`],
        configChanges: ['image_uploaded'],
      });
    }
  }

  // Item categories (add, rename/icon edit, reorder, move between main tabs, delete)
  const beforeCats = new Map((before.itemCategories || []).map((c) => [c.id, c]));
  const afterCats = new Map((after.itemCategories || []).map((c) => [c.id, c]));
  for (const id of new Set([...beforeCats.keys(), ...afterCats.keys()])) {
    const b = beforeCats.get(id);
    const a = afterCats.get(id);
    if (!b && a) {
      changes.push({
        operation: 'add',
        category: 'item_category',
        itemId: id,
        itemName: a.label,
        before: null,
        after: a,
        imagePaths: [],
        configChanges: ['created', `tab:${a.parentTab}`],
      });
    } else if (b && !a) {
      changes.push({
        operation: 'delete',
        category: 'item_category',
        itemId: id,
        itemName: b.label,
        before: b,
        after: null,
        imagePaths: [],
        configChanges: ['deleted'],
      });
    } else if (b && a) {
      const fields: string[] = [];
      if (b.label !== a.label) fields.push('label');
      if (b.icon !== a.icon) fields.push('icon');
      if (b.parentTab !== a.parentTab) fields.push('parentTab');
      if (b.sortOrder !== a.sortOrder) fields.push('sortOrder');
      if (b.defaultSlot !== a.defaultSlot) fields.push('defaultSlot');
      if (fields.length > 0) {
        const op: AdminChangeOperation =
          b.parentTab !== a.parentTab
            ? 'move_category'
            : fields.length === 1 && fields[0] === 'sortOrder'
              ? 'reorder'
              : 'edit';
        changes.push({
          operation: op,
          category: 'item_category',
          itemId: id,
          itemName: a.label,
          before: b,
          after: a,
          imagePaths: [],
          configChanges: fields,
        });
      }
    }
  }

  return changes;
}

function insertChangeEntries(entries: PendingChangeDraft[], meta: ChangeMeta): AdminChangeEntry[] {
  if (entries.length === 0) return [];
  const now = meta.timestamp ?? Date.now();
  const batchId = meta.batchId || `chg_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const seqRow = db
    .prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM admin_change_log')
    .get() as { max_seq?: number } | undefined;
  let seq = Number(seqRow?.max_seq || 0);

  const stmt = db.prepare(`
    INSERT INTO admin_change_log (
      id, batch_id, seq, timestamp, admin_uid, admin_username,
      operation, category, item_id, item_name,
      before_json, after_json, image_paths_json, config_changes_json,
      source, synced, synced_at, sync_batch_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL)
  `);

  const inserted: AdminChangeEntry[] = [];
  for (const e of entries) {
    seq += 1;
    const id = `log_${now.toString(36)}_${seq}_${crypto.randomBytes(3).toString('hex')}`;
    stmt.run(
      id,
      batchId,
      seq,
      now,
      meta.adminUid ?? null,
      meta.adminUsername ?? null,
      e.operation,
      e.category,
      e.itemId,
      e.itemName,
      e.before !== undefined ? JSON.stringify(e.before) : null,
      e.after !== undefined ? JSON.stringify(e.after) : null,
      JSON.stringify(e.imagePaths),
      JSON.stringify(e.configChanges),
      meta.source,
    );
    inserted.push({
      id,
      batchId,
      seq,
      timestamp: now,
      adminUid: meta.adminUid ?? null,
      adminUsername: meta.adminUsername ?? null,
      operation: e.operation,
      category: e.category,
      itemId: e.itemId,
      itemName: e.itemName,
      before: e.before ?? null,
      after: e.after ?? null,
      imagePaths: e.imagePaths,
      configChanges: e.configChanges,
      source: meta.source,
      synced: false,
      syncedAt: null,
      syncBatchId: null,
    });
  }
  return inserted;
}

export function queryChangeLogEntries(options?: {
  pendingOnly?: boolean;
  category?: string;
  operation?: string;
  limit?: number;
}): AdminChangeEntry[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  if (options?.pendingOnly) {
    clauses.push('synced = 0');
  }
  if (options?.category && options.category !== 'all') {
    clauses.push('category = ?');
    params.push(options.category);
  }
  if (options?.operation && options.operation !== 'all') {
    clauses.push('operation = ?');
    params.push(options.operation);
  }
  const limit = Math.max(1, Math.min(1000, Math.round(Number(options?.limit) || 300)));
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT id, batch_id, seq, timestamp, admin_uid, admin_username,
              operation, category, item_id, item_name,
              before_json, after_json, image_paths_json, config_changes_json,
              source, synced, synced_at, sync_batch_id
       FROM admin_change_log
       ${where}
       ORDER BY seq DESC
       LIMIT ?`,
    )
    .all(...params, limit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    batchId: String(r.batch_id),
    seq: Number(r.seq || 0),
    timestamp: Number(r.timestamp || 0),
    adminUid: r.admin_uid ? String(r.admin_uid) : null,
    adminUsername: r.admin_username ? String(r.admin_username) : null,
    operation: String(r.operation) as AdminChangeOperation,
    category: String(r.category) as AdminChangeCategory,
    itemId: String(r.item_id),
    itemName: String(r.item_name || ''),
    before: safeJsonParse<unknown>(r.before_json, null),
    after: safeJsonParse<unknown>(r.after_json, null),
    imagePaths: safeJsonParse<string[]>(r.image_paths_json, []),
    configChanges: safeJsonParse<string[]>(r.config_changes_json, []),
    source: String(r.source || 'admin'),
    synced: Number(r.synced) !== 0,
    syncedAt: r.synced_at !== null && r.synced_at !== undefined ? Number(r.synced_at) : null,
    syncBatchId: r.sync_batch_id ? String(r.sync_batch_id) : null,
  }));
}

export function buildManifestObject(options?: {
  pendingOnly?: boolean;
  category?: string;
  operation?: string;
  limit?: number;
}): {
  manifest: AdminChangeManifestFile;
  authoritativeSnapshot: AdminCatalogSnapshotFile;
} {
  const payload = captureAuthoritativeDbState();
  const authoritativeSnapshotHash = computeCanonicalHash(payload);
  const authoritativeSnapshot: AdminCatalogSnapshotFile = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    contentHash: authoritativeSnapshotHash,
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

  const baseProjectSnapshotHash =
    readTrackedProjectSnapshotHash() ?? recordBaseProjectSnapshotHashIfMissing();
  const stagedImages = listStagedRuntimeImages();
  const allCounts = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN synced = 0 THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN synced != 0 THEN 1 ELSE 0 END) AS synced
       FROM admin_change_log`,
    )
    .get() as { total?: number; pending?: number; synced?: number } | undefined;

  const pendingCatRows = db
    .prepare(
      'SELECT category, COUNT(*) AS cnt FROM admin_change_log WHERE synced = 0 GROUP BY category',
    )
    .all() as Array<{ category: string; cnt: number }>;
  const pendingOpRows = db
    .prepare(
      'SELECT operation, COUNT(*) AS cnt FROM admin_change_log WHERE synced = 0 GROUP BY operation',
    )
    .all() as Array<{ operation: string; cnt: number }>;

  const pendingByCategory: Record<string, number> = {};
  for (const r of pendingCatRows) pendingByCategory[String(r.category)] = Number(r.cnt || 0);
  const pendingByOperation: Record<string, number> = {};
  for (const r of pendingOpRows) pendingByOperation[String(r.operation)] = Number(r.cnt || 0);

  const hasNewStagedFiles = stagedImages.some((img) => !img.existsInTrackedPublic);
  const inSyncWithProjectFiles =
    Boolean(baseProjectSnapshotHash) &&
    baseProjectSnapshotHash === authoritativeSnapshotHash &&
    !hasNewStagedFiles;

  const entries = queryChangeLogEntries(options);

  const manifest: AdminChangeManifestFile = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    aiSyncCommand: AI_SYNC_PROMPT,
    baseProjectSnapshotPath: ADMIN_SNAPSHOT_RELATIVE_PATH,
    baseProjectSnapshotHash,
    authoritativeSnapshotPath: AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
    authoritativeSnapshotHash,
    inSyncWithProjectFiles,
    summary: {
      totalRecordedChanges: Number(allCounts?.total || 0),
      pendingChanges: Number(allCounts?.pending || 0),
      syncedChanges: Number(allCounts?.synced || 0),
      pendingByCategory,
      pendingByOperation,
      stagedImageCount: stagedImages.length,
    },
    stagedImages,
    entries,
  };

  return { manifest, authoritativeSnapshot };
}

export function writeStagingManifestAndSnapshot(): {
  manifestPath: string;
  authoritativeSnapshotPath: string;
  authoritativeSnapshotHash: string;
  baseProjectSnapshotHash: string | null;
  inSyncWithProjectFiles: boolean;
  pendingChanges: number;
} {
  ensureDir(SYNC_STAGING_DIR);
  ensureDir(STAGED_IMAGES_DIR);
  recordBaseProjectSnapshotHashIfMissing();

  const { manifest, authoritativeSnapshot } = buildManifestObject({ limit: 500 });
  writeJsonAtomic(AUTHORITATIVE_SNAPSHOT_FILE_PATH, authoritativeSnapshot);
  writeJsonAtomic(CHANGE_MANIFEST_FILE_PATH, manifest);

  return {
    manifestPath: CHANGE_MANIFEST_RELATIVE_PATH,
    authoritativeSnapshotPath: AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
    authoritativeSnapshotHash: manifest.authoritativeSnapshotHash,
    baseProjectSnapshotHash: manifest.baseProjectSnapshotHash,
    inSyncWithProjectFiles: manifest.inSyncWithProjectFiles,
    pendingChanges: manifest.summary.pendingChanges,
  };
}

export function recordAdminStateTransition(
  beforeState: AdminCatalogSnapshotPayload | null,
  meta: ChangeMeta,
  extraEntries: PendingChangeDraft[] = [],
): {
  recordedCount: number;
  manifestPath: string;
  authoritativeSnapshotPath: string;
  authoritativeSnapshotHash: string;
  inSyncWithProjectFiles: boolean;
  pendingChanges: number;
} {
  try {
    const afterState = captureAuthoritativeDbState();
    const diffEntries = beforeState ? diffAuthoritativeStates(beforeState, afterState) : [];
    const combined = [...diffEntries, ...extraEntries];
    const inserted = insertChangeEntries(combined, meta);
    const written = writeStagingManifestAndSnapshot();
    return {
      recordedCount: inserted.length,
      ...written,
    };
  } catch (err) {
    console.error('Failed to record admin change tracking state:', err);
    return {
      recordedCount: 0,
      manifestPath: CHANGE_MANIFEST_RELATIVE_PATH,
      authoritativeSnapshotPath: AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
      authoritativeSnapshotHash: '',
      inSyncWithProjectFiles: false,
      pendingChanges: 0,
    };
  }
}

export function recordAdminSingleChange(
  entry: PendingChangeDraft,
  meta: ChangeMeta,
): {
  recordedCount: number;
  manifestPath: string;
  authoritativeSnapshotPath: string;
  authoritativeSnapshotHash: string;
  inSyncWithProjectFiles: boolean;
  pendingChanges: number;
} {
  try {
    insertChangeEntries([entry], meta);
    const written = writeStagingManifestAndSnapshot();
    return { recordedCount: 1, ...written };
  } catch (err) {
    console.error('Failed to record single admin change:', err);
    return {
      recordedCount: 0,
      manifestPath: CHANGE_MANIFEST_RELATIVE_PATH,
      authoritativeSnapshotPath: AUTHORITATIVE_SNAPSHOT_RELATIVE_PATH,
      authoritativeSnapshotHash: '',
      inSyncWithProjectFiles: false,
      pendingChanges: 0,
    };
  }
}

export function markAllChangesSynced(syncBatchId: string, syncedSnapshotHash: string): number {
  const now = Date.now();
  const res = db
    .prepare(
      `UPDATE admin_change_log
       SET synced = 1, synced_at = ?, sync_batch_id = ?
       WHERE synced = 0`,
    )
    .run(now, syncBatchId);
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(BASE_PROJECT_HASH_KEY, syncedSnapshotHash);
  writeStagingManifestAndSnapshot();
  return Number(res.changes || 0);
}

export function readTrackedSyncState(): TrackedSyncStateFile | null {
  if (!fs.existsSync(TRACKED_SYNC_STATE_FILE_PATH)) return null;
  try {
    return JSON.parse(
      fs.readFileSync(TRACKED_SYNC_STATE_FILE_PATH, 'utf8'),
    ) as TrackedSyncStateFile;
  } catch {
    return null;
  }
}

export function ensureAuthoritativeStagingFiles(): void {
  try {
    recordBaseProjectSnapshotHashIfMissing();
    writeStagingManifestAndSnapshot();
  } catch (err) {
    console.error('Failed to initialize admin change tracking staging files:', err);
  }
}
