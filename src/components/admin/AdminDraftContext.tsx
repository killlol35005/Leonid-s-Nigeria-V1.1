import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ClothingTransform,
  CosmeticItem,
  CosmeticOverrideRecord,
} from '../../data/worldCatalog';
import { api, type UploadCategory } from '../../lib/api';
import {
  setClothingPermissions,
  setClothingTransforms,
  setMonsterClothingTransforms,
  syncCosmeticOverrides,
} from '../../lib/clothingTransforms';
import type {
  CatalogCard,
  CatalogPack,
  CatalogPet,
  FullGameState,
  PermanentlyDeletedCatalogItem,
  PetFriendshipConfig,
  UserPrivate,
} from '../../types';
import { DEFAULT_PET_FRIENDSHIP_CONFIG } from '../../types';
import {
  normalizeCatalogLayouts,
  type CatalogLayoutsConfig,
} from '../../lib/catalogLayouts';
import {
  clearAdminDraftFromDb,
  loadAdminDraftFromDb,
  saveAdminDraftToDb,
} from '../../lib/adminDraftStorage';
import { setCatalogLayouts } from '../../lib/catalogLayoutsStore';
import { setItemCategories } from '../../lib/itemCategoriesStore';

export const DRAFT_IMAGE_PREFIX = 'draft-img://';
const MAX_HISTORY = 100;
const COALESCE_MS = 650;
const VALID_UPLOAD_CATEGORIES = new Set<UploadCategory>([
  'clothing',
  'cards',
  'packs',
  'items',
  'pets',
  'other',
]);
const VALID_CARD_ELEMENTS = new Set(['fire', 'water', 'snow']);
const VALID_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

export interface StagedDraftImage {
  tempId: string;
  dataUrl: string;
  category: UploadCategory;
  nameHint: string;
  mimeType: string;
  byteSize: number;
  createdAt: number;
}

export interface DraftCurrencyAdjustment {
  id: string;
  targetUid: string;
  targetUsername: string;
  mode: 'add' | 'remove' | 'set';
  amount: number;
  reason: string;
  createdAt: number;
}

export type DraftAdminCard = CatalogCard & { ownerCount?: number };
export type DraftAdminPet = CatalogPet & { ownerCount: number };
export type DraftAdminItem = CosmeticItem & {
  isBuiltIn: boolean;
  ownerCount: number;
  equippedCount: number;
  archivedAt?: number | null;
};

export interface AdminDraftSnapshot {
  cards: DraftAdminCard[];
  packs: CatalogPack[];
  pets: DraftAdminPet[];
  petFriendshipConfig: PetFriendshipConfig;
  items: DraftAdminItem[];
  clothingTransforms: Record<string, ClothingTransform>;
  clothingMonsterTransforms: Record<string, ClothingTransform>;
  clothingPermissions: Record<string, boolean>;
  permanentlyDeletedItems: PermanentlyDeletedCatalogItem[];
  catalogLayouts: CatalogLayoutsConfig;
  currencyAdjustments: DraftCurrencyAdjustment[];
  stagedImages: Record<string, StagedDraftImage>;
  /** Extensible slot for any future Admin Panel sections. */
  customSections: Record<string, unknown>;
}

export interface AdminSectionChangeCounts {
  packs: number;
  cards: number;
  pets: number;
  petFriendship: number;
  items: number;
  clothing: number;
  catalogLayouts: number;
  archive: number;
  users: number;
  images: number;
  total: number;
}

export interface AdminCommitResult {
  committedAt: number;
  summary: Record<string, number | boolean>;
  uploadedCount: number;
  removedImagesCount?: number;
  snapshotSynced?: boolean;
  snapshotPath?: string;
  manifestPath?: string;
  pendingSyncChanges?: number;
  recordedChangeCount?: number;
  inSyncWithProjectFiles?: boolean;
}

export interface AdminDraftContextValue {
  loading: boolean;
  loadError: string;
  committing: boolean;
  commitProgress: string;
  commitError: string;
  clearCommitError: () => void;
  restoredDraftNotice: string;
  clearRestoredDraftNotice: () => void;
  exporting: boolean;
  exportError: string;
  lastSavedAt: number | null;
  baseline: AdminDraftSnapshot | null;
  draft: AdminDraftSnapshot | null;
  users: UserPrivate[];
  canUndo: boolean;
  canRedo: boolean;
  lastUndoLabel: string;
  lastRedoLabel: string;
  historySize: number;
  futureSize: number;
  isDirty: boolean;
  changes: AdminSectionChangeCounts;
  /** Checks whether a specific entity ID was added or modified relative to baseline. */
  isPackDirty: (id: string) => boolean;
  isCardDirty: (id: string) => boolean;
  isPetDirty: (id: string) => boolean;
  isItemDirty: (id: string) => boolean;
  reloadBootstrap: () => Promise<void>;
  applyUpdate: (
    label: string,
    updater: (prev: AdminDraftSnapshot) => AdminDraftSnapshot,
    options?: { coalesceKey?: string },
  ) => void;
  undo: () => void;
  redo: () => void;
  discardAll: () => void;
  stageImage: (params: {
    dataUrl: string;
    category: UploadCategory;
    nameHint: string;
    mimeType: string;
    byteSize: number;
  }) => string;
  resolveImageUrl: (url?: string | null) => string;
  commit: () => Promise<AdminCommitResult>;
  exportProjectPackage: () => Promise<void>;
  exportDraftBackup: () => void;
  importDraftBackup: (file: File) => Promise<{ cardsCount: number; imagesCount: number; totalChanges: number }>;
}

interface HistoryEntry {
  label: string;
  snapshot: AdminDraftSnapshot;
  timestamp: number;
  coalesceKey?: string;
}

const AdminDraftContext = createContext<AdminDraftContextValue | null>(null);

function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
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

function normalizeCardForCompare(c: DraftAdminCard) {
  const { ownerCount: _oc, archivedAt: _aa, ...rest } = c;
  void _oc;
  void _aa;
  return rest;
}

function normalizePackForCompare(p: CatalogPack) {
  const { archivedAt: _aa, ...rest } = p;
  void _aa;
  return rest;
}

function normalizePetForCompare(p: DraftAdminPet) {
  const { ownerCount: _oc, updatedAt: _ua, createdAt: _ca, ...rest } = p;
  void _oc;
  void _ua;
  void _ca;
  return rest;
}

function normalizeItemForCompare(i: DraftAdminItem) {
  const { ownerCount: _oc, equippedCount: _ec, isBuiltIn: _bi, archivedAt: _aa, ...rest } = i;
  void _oc;
  void _ec;
  void _bi;
  void _aa;
  return rest;
}

function normalizeTransformForCompare(t: ClothingTransform | undefined) {
  if (!t) return null;
  const { updatedAt: _ua, ...rest } = t;
  void _ua;
  return rest;
}

function collectReferencedDraftImageIds(obj: unknown, out: Set<string>): void {
  if (!obj) return;
  if (typeof obj === 'string') {
    if (obj.startsWith(DRAFT_IMAGE_PREFIX)) {
      out.add(obj.slice(DRAFT_IMAGE_PREFIX.length));
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (const v of obj) collectReferencedDraftImageIds(v, out);
    return;
  }
  if (typeof obj === 'object') {
    for (const v of Object.values(obj as Record<string, unknown>)) {
      collectReferencedDraftImageIds(v, out);
    }
  }
}

function replaceDraftImageRefs<T>(value: T, urlMap: Map<string, string>): T {
  if (typeof value === 'string') {
    if (value.startsWith(DRAFT_IMAGE_PREFIX)) {
      const tempId = value.slice(DRAFT_IMAGE_PREFIX.length);
      const mapped = urlMap.get(tempId);
      if (mapped) return mapped as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceDraftImageRefs(item, urlMap)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = replaceDraftImageRefs(v, urlMap);
    }
    return out as T;
  }
  return value;
}

function sanitizeStagedImagesMap(raw: unknown): Record<string, StagedDraftImage> {
  const out: Record<string, StagedDraftImage> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const tempId = typeof obj.tempId === 'string' && SAFE_ID_RE.test(obj.tempId) ? obj.tempId : '';
    const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : '';
    if (!tempId || key !== tempId || !VALID_IMAGE_DATA_URL_RE.test(dataUrl) || dataUrl.length > 6_200_000) {
      continue;
    }
    const category: UploadCategory = VALID_UPLOAD_CATEGORIES.has(obj.category as UploadCategory)
      ? (obj.category as UploadCategory)
      : 'other';
    out[tempId] = {
      tempId,
      dataUrl,
      category,
      nameHint: typeof obj.nameHint === 'string' ? obj.nameHint.trim().slice(0, 48) : '',
      mimeType: typeof obj.mimeType === 'string' ? obj.mimeType.slice(0, 32) : 'image/png',
      byteSize: Number.isFinite(Number(obj.byteSize)) ? Math.max(0, Math.round(Number(obj.byteSize))) : 0,
      createdAt: Number.isFinite(Number(obj.createdAt)) ? Number(obj.createdAt) : Date.now(),
    };
  }
  return out;
}

function sanitizeImportedDraftSnapshot(
  raw: unknown,
  fallbackBaseline: AdminDraftSnapshot,
): AdminDraftSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('קובץ הטיוטה אינו תקין.');
  }
  const obj = raw as Record<string, unknown>;
  const stagedImages = sanitizeStagedImagesMap(obj.stagedImages);

  const cards: DraftAdminCard[] = Array.isArray(obj.cards)
    ? obj.cards.map((rawCard, idx) => {
        if (!rawCard || typeof rawCard !== 'object') {
          throw new Error(`קלף מספר ${idx + 1} בקובץ אינו תקין.`);
        }
        const c = rawCard as Record<string, unknown>;
        const elem = typeof c.element === 'string' ? c.element : '';
        const power = Number(c.power);
        if (!VALID_CARD_ELEMENTS.has(elem)) {
          throw new Error(`לקלף "${String(c.name || c.id || idx + 1)}" חסר יסוד Card-Jitsu תקין (fire / water / snow).`);
        }
        if (!Number.isInteger(power) || power < 2 || power > 12) {
          throw new Error(`לקלף "${String(c.name || c.id || idx + 1)}" חסר חוזק שלם בין 2 ל-12.`);
        }
        return deepClone(rawCard as DraftAdminCard);
      })
    : deepClone(fallbackBaseline.cards);

  return {
    cards,
    packs: Array.isArray(obj.packs) ? deepClone(obj.packs as CatalogPack[]) : deepClone(fallbackBaseline.packs),
    pets: Array.isArray(obj.pets) ? deepClone(obj.pets as DraftAdminPet[]) : deepClone(fallbackBaseline.pets),
    petFriendshipConfig:
      obj.petFriendshipConfig && typeof obj.petFriendshipConfig === 'object'
        ? deepClone(obj.petFriendshipConfig as PetFriendshipConfig)
        : deepClone(fallbackBaseline.petFriendshipConfig),
    items: Array.isArray(obj.items) ? deepClone(obj.items as DraftAdminItem[]) : deepClone(fallbackBaseline.items),
    clothingTransforms:
      obj.clothingTransforms && typeof obj.clothingTransforms === 'object' && !Array.isArray(obj.clothingTransforms)
        ? deepClone(obj.clothingTransforms as Record<string, ClothingTransform>)
        : deepClone(fallbackBaseline.clothingTransforms),
    clothingMonsterTransforms:
      obj.clothingMonsterTransforms &&
      typeof obj.clothingMonsterTransforms === 'object' &&
      !Array.isArray(obj.clothingMonsterTransforms)
        ? deepClone(obj.clothingMonsterTransforms as Record<string, ClothingTransform>)
        : deepClone(fallbackBaseline.clothingMonsterTransforms),
    clothingPermissions:
      obj.clothingPermissions && typeof obj.clothingPermissions === 'object' && !Array.isArray(obj.clothingPermissions)
        ? deepClone(obj.clothingPermissions as Record<string, boolean>)
        : deepClone(fallbackBaseline.clothingPermissions),
    permanentlyDeletedItems: Array.isArray(obj.permanentlyDeletedItems)
      ? deepClone(obj.permanentlyDeletedItems as PermanentlyDeletedCatalogItem[])
      : deepClone(fallbackBaseline.permanentlyDeletedItems),
    catalogLayouts: obj.catalogLayouts
      ? normalizeCatalogLayouts(obj.catalogLayouts as CatalogLayoutsConfig)
      : deepClone(fallbackBaseline.catalogLayouts),
    currencyAdjustments: Array.isArray(obj.currencyAdjustments)
      ? deepClone(obj.currencyAdjustments as DraftCurrencyAdjustment[])
      : [],
    stagedImages,
    customSections:
      obj.customSections && typeof obj.customSections === 'object' && !Array.isArray(obj.customSections)
        ? deepClone(obj.customSections as Record<string, unknown>)
        : {},
  };
}

function buildDiff(baseline: AdminDraftSnapshot, draft: AdminDraftSnapshot) {
  // Permanent deletions staged from Archive tab (relative to baseline tombstones)
  const baseDeletedKeys = new Set(
    (baseline.permanentlyDeletedItems || []).map((d) => `${d.type}:${d.id}`),
  );
  const itemsPermanentDelete: string[] = [];
  const cardsPermanentDelete: string[] = [];
  const packsPermanentDelete: string[] = [];
  const petsPermanentDelete: string[] = [];
  for (const d of draft.permanentlyDeletedItems || []) {
    const key = `${d.type}:${d.id}`;
    if (baseDeletedKeys.has(key)) continue;
    if (d.type === 'item') itemsPermanentDelete.push(d.id);
    else if (d.type === 'card') cardsPermanentDelete.push(d.id);
    else if (d.type === 'pack') packsPermanentDelete.push(d.id);
    else if (d.type === 'pet') petsPermanentDelete.push(d.id);
  }
  const itemsPermDelSet = new Set(itemsPermanentDelete);
  const cardsPermDelSet = new Set(cardsPermanentDelete);
  const packsPermDelSet = new Set(packsPermanentDelete);
  const petsPermDelSet = new Set(petsPermanentDelete);

  // Cards diff
  const baseCards = new Map(baseline.cards.map((c) => [c.id, c]));
  const draftCards = new Map(draft.cards.map((c) => [c.id, c]));
  const cardsUpsert: DraftAdminCard[] = [];
  const cardsDelete: string[] = [];
  for (const [id, card] of draftCards) {
    if (cardsPermDelSet.has(id)) continue;
    const prev = baseCards.get(id);
    if (!prev || stableJson(normalizeCardForCompare(prev)) !== stableJson(normalizeCardForCompare(card))) {
      cardsUpsert.push(card);
    }
  }
  for (const id of baseCards.keys()) {
    if (!draftCards.has(id) && !cardsPermDelSet.has(id)) cardsDelete.push(id);
  }

  // Packs diff
  const basePacks = new Map(baseline.packs.map((p) => [p.id, p]));
  const draftPacks = new Map(draft.packs.map((p) => [p.id, p]));
  const packsUpsert: CatalogPack[] = [];
  const packsDelete: string[] = [];
  for (const [id, pack] of draftPacks) {
    if (packsPermDelSet.has(id)) continue;
    const prev = basePacks.get(id);
    if (!prev || stableJson(normalizePackForCompare(prev)) !== stableJson(normalizePackForCompare(pack))) {
      packsUpsert.push(pack);
    }
  }
  for (const id of basePacks.keys()) {
    if (!draftPacks.has(id) && !packsPermDelSet.has(id)) packsDelete.push(id);
  }

  // Pets diff
  const basePets = new Map(baseline.pets.map((p) => [p.id, p]));
  const draftPets = new Map(draft.pets.map((p) => [p.id, p]));
  const petsUpsert: DraftAdminPet[] = [];
  const petsDelete: string[] = [];
  for (const [id, pet] of draftPets) {
    if (petsPermDelSet.has(id)) continue;
    const prev = basePets.get(id);
    if (!prev || stableJson(normalizePetForCompare(prev)) !== stableJson(normalizePetForCompare(pet))) {
      petsUpsert.push(pet);
    }
  }
  for (const id of basePets.keys()) {
    if (!draftPets.has(id) && !petsPermDelSet.has(id)) petsDelete.push(id);
  }

  // Pet friendship config diff
  const petFriendshipChanged =
    stableJson(baseline.petFriendshipConfig) !== stableJson(draft.petFriendshipConfig);

  // Visual catalog layouts diff
  const catalogLayoutsChanged =
    stableJson(baseline.catalogLayouts) !== stableJson(draft.catalogLayouts);

  // Items diff
  const baseItems = new Map(baseline.items.map((i) => [i.id, i]));
  const draftItems = new Map(draft.items.map((i) => [i.id, i]));
  const itemsUpsert: DraftAdminItem[] = [];
  const itemsDelete: string[] = [];
  for (const [id, item] of draftItems) {
    if (itemsPermDelSet.has(id)) continue;
    const prev = baseItems.get(id);
    if (!prev || stableJson(normalizeItemForCompare(prev)) !== stableJson(normalizeItemForCompare(item))) {
      itemsUpsert.push(item);
    }
  }
  for (const id of baseItems.keys()) {
    if (!draftItems.has(id) && !itemsPermDelSet.has(id)) itemsDelete.push(id);
  }

  // Clothing global transforms diff
  const clothingTransformsUpsert: ClothingTransform[] = [];
  const clothingTransformsDelete: string[] = [];
  for (const [itemId, t] of Object.entries(draft.clothingTransforms)) {
    if (itemsPermDelSet.has(itemId)) continue;
    const prev = baseline.clothingTransforms[itemId];
    if (stableJson(normalizeTransformForCompare(prev)) !== stableJson(normalizeTransformForCompare(t))) {
      clothingTransformsUpsert.push(t);
    }
  }
  for (const itemId of Object.keys(baseline.clothingTransforms)) {
    if (itemsPermDelSet.has(itemId)) continue;
    if (!(itemId in draft.clothingTransforms)) {
      clothingTransformsDelete.push(itemId);
    }
  }

  // Clothing monster-specific transforms diff
  const clothingMonsterTransformsUpsert: ClothingTransform[] = [];
  const clothingMonsterTransformsDelete: Array<{ itemId: string; speciesId: string }> = [];
  for (const [key, t] of Object.entries(draft.clothingMonsterTransforms)) {
    const itemId = t.itemId || key.split('::')[0] || '';
    if (itemsPermDelSet.has(itemId)) continue;
    const prev = baseline.clothingMonsterTransforms[key];
    if (stableJson(normalizeTransformForCompare(prev)) !== stableJson(normalizeTransformForCompare(t))) {
      clothingMonsterTransformsUpsert.push(t);
    }
  }
  for (const [key, prevT] of Object.entries(baseline.clothingMonsterTransforms)) {
    const itemId = prevT.itemId || key.split('::')[0] || '';
    if (itemsPermDelSet.has(itemId)) continue;
    if (!(key in draft.clothingMonsterTransforms)) {
      const speciesId = prevT.speciesId || key.split('::')[1] || '';
      if (itemId && speciesId) {
        clothingMonsterTransformsDelete.push({ itemId, speciesId });
      }
    }
  }

  // Clothing permissions diff
  const clothingPermissionsUpsert: Array<{ itemId: string; allowPersonalEdit: boolean }> = [];
  const allPermKeys = new Set([
    ...Object.keys(baseline.clothingPermissions),
    ...Object.keys(draft.clothingPermissions),
  ]);
  for (const itemId of allPermKeys) {
    if (itemsPermDelSet.has(itemId)) continue;
    const prev = Boolean(baseline.clothingPermissions[itemId]);
    const next = Boolean(draft.clothingPermissions[itemId]);
    if (prev !== next) {
      clothingPermissionsUpsert.push({ itemId, allowPersonalEdit: next });
    }
  }

  // Currency adjustments (always queued deltas)
  const currencyAdjustments = draft.currencyAdjustments.map((adj) => ({
    targetUid: adj.targetUid,
    mode: adj.mode,
    amount: adj.amount,
    reason: adj.reason,
  }));

  // Only upload staged images actually referenced by pending upserts
  const referencedIds = new Set<string>();
  collectReferencedDraftImageIds(cardsUpsert, referencedIds);
  collectReferencedDraftImageIds(packsUpsert, referencedIds);
  collectReferencedDraftImageIds(petsUpsert, referencedIds);
  collectReferencedDraftImageIds(itemsUpsert, referencedIds);

  const stagedImages = Array.from(referencedIds)
    .map((id) => draft.stagedImages[id])
    .filter((img): img is StagedDraftImage => Boolean(img))
    .map((img) => ({
      tempId: img.tempId,
      dataUrl: img.dataUrl,
      category: img.category,
      nameHint: img.nameHint,
    }));

  const permanentDeletionsCount =
    itemsPermanentDelete.length +
    cardsPermanentDelete.length +
    packsPermanentDelete.length +
    petsPermanentDelete.length;

  const counts: AdminSectionChangeCounts = {
    packs: packsUpsert.length + packsDelete.length,
    cards: cardsUpsert.length + cardsDelete.length,
    pets: petsUpsert.length + petsDelete.length,
    petFriendship: petFriendshipChanged ? 1 : 0,
    items: itemsUpsert.length + itemsDelete.length,
    clothing:
      clothingTransformsUpsert.length +
      clothingTransformsDelete.length +
      clothingMonsterTransformsUpsert.length +
      clothingMonsterTransformsDelete.length +
      clothingPermissionsUpsert.length,
    catalogLayouts: catalogLayoutsChanged ? 1 : 0,
    archive: permanentDeletionsCount,
    users: currencyAdjustments.length,
    images: stagedImages.length,
    total:
      packsUpsert.length +
      packsDelete.length +
      cardsUpsert.length +
      cardsDelete.length +
      petsUpsert.length +
      petsDelete.length +
      (petFriendshipChanged ? 1 : 0) +
      (catalogLayoutsChanged ? 1 : 0) +
      itemsUpsert.length +
      itemsDelete.length +
      clothingTransformsUpsert.length +
      clothingTransformsDelete.length +
      clothingMonsterTransformsUpsert.length +
      clothingMonsterTransformsDelete.length +
      clothingPermissionsUpsert.length +
      permanentDeletionsCount +
      currencyAdjustments.length,
  };

  return {
    counts,
    payload: {
      stagedImages,
      cardsUpsert,
      cardsDelete,
      cardsPermanentDelete,
      packsUpsert,
      packsDelete,
      packsPermanentDelete,
      petsUpsert,
      petsDelete,
      petsPermanentDelete,
      petFriendshipConfig: petFriendshipChanged ? draft.petFriendshipConfig : undefined,
      catalogLayouts: catalogLayoutsChanged ? draft.catalogLayouts : undefined,
      itemsUpsert,
      itemsDelete,
      itemsPermanentDelete,
      clothingTransformsUpsert,
      clothingTransformsDelete,
      clothingMonsterTransformsUpsert,
      clothingMonsterTransformsDelete,
      clothingPermissionsUpsert,
      currencyAdjustments,
    },
    dirtySets: {
      packs: new Set(packsUpsert.map((p) => p.id)),
      cards: new Set(cardsUpsert.map((c) => c.id)),
      pets: new Set(petsUpsert.map((p) => p.id)),
      items: new Set(itemsUpsert.map((i) => i.id)),
    },
  };
}

export const AdminDraftProvider: React.FC<{
  onCatalogUpdated: (catalog: {
    cards: CatalogCard[];
    packs: CatalogPack[];
    pets?: CatalogPet[];
    clothingTransforms?: Record<string, ClothingTransform>;
    clothingMonsterTransforms?: Record<string, ClothingTransform>;
    clothingPermissions?: Record<string, boolean>;
    cosmeticOverrides?: CosmeticOverrideRecord[];
    deletedCosmeticIds?: string[];
    catalogLayouts?: CatalogLayoutsConfig;
  }) => void;
  onStateUpdated?: (state: FullGameState) => void;
  onDirtyChange?: (dirty: boolean) => void;
  children: React.ReactNode;
}> = ({ onCatalogUpdated, onStateUpdated, onDirtyChange, children }) => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [committing, setCommitting] = useState(false);
  const [commitProgress, setCommitProgress] = useState('');
  const [commitError, setCommitError] = useState('');
  const [restoredDraftNotice, setRestoredDraftNotice] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [baseline, setBaseline] = useState<AdminDraftSnapshot | null>(null);
  const [draft, setDraft] = useState<AdminDraftSnapshot | null>(null);
  const [users, setUsers] = useState<UserPrivate[]>([]);
  const [past, setPast] = useState<HistoryEntry[]>([]);
  const [future, setFuture] = useState<HistoryEntry[]>([]);
  const draftRef = useRef<AdminDraftSnapshot | null>(null);
  draftRef.current = draft;
  const lastCoalesceRef = useRef<{ key: string; timestamp: number } | null>(null);
  const uploadedUrlCacheRef = useRef<Map<string, string>>(new Map());
  const hydratedFromStorageRef = useRef(false);

  const reloadBootstrap = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.adminDraftBootstrap();
      if (Array.isArray(data.itemCategories)) {
        setItemCategories(data.itemCategories);
      }
      const overrideUpdatedMap = new Map<string, number>();
      for (const ov of data.cosmeticOverrides || []) {
        if (ov.id && ov.updatedAt) overrideUpdatedMap.set(ov.id, ov.updatedAt);
      }
      const snapshot: AdminDraftSnapshot = {
        cards: deepClone(data.cards || []),
        packs: deepClone(data.packs || []),
        pets: deepClone(data.pets || []),
        petFriendshipConfig: deepClone(data.petFriendshipConfig || DEFAULT_PET_FRIENDSHIP_CONFIG),
        items: deepClone(
          (data.items || []).map((item) => ({
            ...item,
            archivedAt: item.archived ? overrideUpdatedMap.get(item.id) ?? null : null,
          })),
        ),
        clothingTransforms: deepClone(data.clothingTransforms || {}),
        clothingMonsterTransforms: deepClone(data.clothingMonsterTransforms || {}),
        clothingPermissions: deepClone(data.clothingPermissions || {}),
        permanentlyDeletedItems: deepClone(data.permanentlyDeletedItems || []),
        catalogLayouts: normalizeCatalogLayouts(data.catalogLayouts),
        currencyAdjustments: [],
        stagedImages: {},
        customSections: {},
      };

      let initialDraft = snapshot;
      let notice = '';
      const nextCache = new Map<string, string>();
      const stored = await loadAdminDraftFromDb();
      if (stored?.draft) {
        try {
          const restored = sanitizeImportedDraftSnapshot(stored.draft, snapshot);
          const restoredDiff = buildDiff(snapshot, restored);
          if (restoredDiff.counts.total > 0) {
            initialDraft = restored;
            for (const [k, v] of Object.entries(stored.uploadedUrlCache || {})) {
              if (SAFE_ID_RE.test(k) && typeof v === 'string' && v.startsWith('/images/')) {
                nextCache.set(k, v);
              }
            }
            notice = `שוחזרה טיוטה מקומית שלא נשמרה (${restoredDiff.counts.total} שינויים${restoredDiff.counts.images > 0 ? `, כולל ${restoredDiff.counts.images} תמונות` : ''}). ניתן להמשיך לערוך ולשמור בבטחה.`;
          } else {
            void clearAdminDraftFromDb();
          }
        } catch {
          void clearAdminDraftFromDb();
        }
      }

      uploadedUrlCacheRef.current = nextCache;
      hydratedFromStorageRef.current = true;
      setBaseline(deepClone(snapshot));
      setDraft(initialDraft);
      setRestoredDraftNotice(notice);
      setUsers(data.users || []);
      setPast([]);
      setFuture([]);
      lastCoalesceRef.current = null;
      setCommitError('');
      setCommitProgress('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'שגיאה בטעינת נתוני לוח הניהול.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadBootstrap();
  }, [reloadBootstrap]);

  const applyUpdate = useCallback(
    (
      label: string,
      updater: (prev: AdminDraftSnapshot) => AdminDraftSnapshot,
      options?: { coalesceKey?: string },
    ) => {
      const current = draftRef.current;
      if (!current) return;
      const next = updater(deepClone(current));
      const now = Date.now();
      const coalesceKey = options?.coalesceKey;
      const shouldCoalesce =
        Boolean(coalesceKey) &&
        lastCoalesceRef.current !== null &&
        lastCoalesceRef.current.key === coalesceKey &&
        now - lastCoalesceRef.current.timestamp < COALESCE_MS;

      if (!shouldCoalesce) {
        const snapshotToSave = deepClone(current);
        setPast((prev) => {
          const nextPast = [...prev, { label, snapshot: snapshotToSave, timestamp: now, coalesceKey }];
          return nextPast.length > MAX_HISTORY ? nextPast.slice(nextPast.length - MAX_HISTORY) : nextPast;
        });
      }
      lastCoalesceRef.current = coalesceKey ? { key: coalesceKey, timestamp: now } : null;
      setFuture([]);
      setCommitError('');
      setDraft(next);
    },
    [],
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0 || !draftRef.current) return prevPast;
      const entry = prevPast[prevPast.length - 1];
      const currentSnap = deepClone(draftRef.current);
      setFuture((prevFuture) => [{ label: entry.label, snapshot: currentSnap, timestamp: Date.now() }, ...prevFuture].slice(0, MAX_HISTORY));
      setDraft(deepClone(entry.snapshot));
      lastCoalesceRef.current = null;
      setCommitError('');
      return prevPast.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0 || !draftRef.current) return prevFuture;
      const [entry, ...rest] = prevFuture;
      const currentSnap = deepClone(draftRef.current);
      setPast((prevPast) => [...prevPast, { label: entry.label, snapshot: currentSnap, timestamp: Date.now() }].slice(-MAX_HISTORY));
      setDraft(deepClone(entry.snapshot));
      lastCoalesceRef.current = null;
      setCommitError('');
      return rest;
    });
  }, []);

  const discardAll = useCallback(() => {
    if (!baseline) return;
    setDraft(deepClone(baseline));
    setPast([]);
    setFuture([]);
    lastCoalesceRef.current = null;
    uploadedUrlCacheRef.current.clear();
    setCommitError('');
    setCommitProgress('');
    setRestoredDraftNotice('');
    void clearAdminDraftFromDb();
  }, [baseline]);

  const stageImage = useCallback(
    (params: {
      dataUrl: string;
      category: UploadCategory;
      nameHint: string;
      mimeType: string;
      byteSize: number;
    }): string => {
      const tempId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const entry: StagedDraftImage = {
        tempId,
        dataUrl: params.dataUrl,
        category: params.category,
        nameHint: params.nameHint,
        mimeType: params.mimeType,
        byteSize: params.byteSize,
        createdAt: Date.now(),
      };
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          stagedImages: {
            ...prev.stagedImages,
            [tempId]: entry,
          },
        };
      });
      return `${DRAFT_IMAGE_PREFIX}${tempId}`;
    },
    [],
  );

  const resolveImageUrl = useCallback(
    (url?: string | null): string => {
      if (!url) return '';
      if (url.startsWith(DRAFT_IMAGE_PREFIX)) {
        const tempId = url.slice(DRAFT_IMAGE_PREFIX.length);
        return draftRef.current?.stagedImages[tempId]?.dataUrl || draft?.stagedImages[tempId]?.dataUrl || '';
      }
      return url;
    },
    [draft?.stagedImages],
  );

  const diff = useMemo(() => {
    if (!baseline || !draft) {
      return {
        counts: {
          packs: 0,
          cards: 0,
          pets: 0,
          petFriendship: 0,
          items: 0,
          clothing: 0,
          catalogLayouts: 0,
          archive: 0,
          users: 0,
          images: 0,
          total: 0,
        },
        payload: null,
        dirtySets: {
          packs: new Set<string>(),
          cards: new Set<string>(),
          pets: new Set<string>(),
          items: new Set<string>(),
        },
      };
    }
    return buildDiff(baseline, draft);
  }, [baseline, draft]);

  const isDirty = diff.counts.total > 0;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Persist unsaved drafts automatically in IndexedDB so large image batches survive refreshes/crashes
  useEffect(() => {
    if (!hydratedFromStorageRef.current || !draft || !baseline) return;
    if (!isDirty) {
      const timer = window.setTimeout(() => {
        void clearAdminDraftFromDb();
      }, 250);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      void saveAdminDraftToDb({
        version: 1,
        savedAt: Date.now(),
        draft,
        uploadedUrlCache: Object.fromEntries(uploadedUrlCacheRef.current.entries()),
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, baseline, isDirty]);

  // Warn before accidentally closing/refreshing when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const commit = useCallback(async (): Promise<AdminCommitResult> => {
    if (!baseline || !draft) {
      throw new Error('נתוני הטיוטה עדיין לא נטענו.');
    }
    const { payload, counts } = buildDiff(baseline, draft);
    if (counts.total === 0) {
      return { committedAt: Date.now(), summary: {}, uploadedCount: 0 };
    }
    setCommitting(true);
    setCommitError('');
    setCommitProgress('');
    try {
      // Upload staged images ONE BY ONE via /api/admin/uploads so large batches (20+ PNGs)
      // never exceed Express (25MB) or Cloud Run (32MB) HTTP request body limits.
      const stagedImagesList = payload.stagedImages || [];
      const resolvedUrlMap = new Map<string, string>();
      const totalImages = stagedImagesList.length;

      for (let i = 0; i < totalImages; i += 1) {
        const img = stagedImagesList[i];
        const cachedUrl = uploadedUrlCacheRef.current.get(img.tempId);
        if (cachedUrl && cachedUrl.startsWith('/images/')) {
          resolvedUrlMap.set(img.tempId, cachedUrl);
          continue;
        }
        setCommitProgress(`מעלה תמונות (${i + 1}/${totalImages})...`);
        let uploaded: Awaited<ReturnType<typeof api.adminUploadImage>>;
        try {
          uploaded = await api.adminUploadImage(img.dataUrl, img.category, img.nameHint);
        } catch (uploadErr) {
          const reason =
            uploadErr instanceof Error ? uploadErr.message : 'שגיאה בהעלאת התמונה.';
          throw new Error(
            `העלאת התמונה ${i + 1} מתוך ${totalImages} (${img.nameHint || img.category}) נכשלה: ${reason} הטיוטה שלך שמורה — ניתן לנסות שוב בלי להעלות מחדש תמונות שכבר הצליחו.`,
          );
        }
        if (!uploaded?.url || !uploaded.url.startsWith('/images/')) {
          throw new Error(`השרת החזיר נתיב תמונה לא תקין עבור "${img.nameHint || img.category}".`);
        }
        uploadedUrlCacheRef.current.set(img.tempId, uploaded.url);
        resolvedUrlMap.set(img.tempId, uploaded.url);
        // Save updated cache in IndexedDB immediately so retries skip completed uploads
        void saveAdminDraftToDb({
          version: 1,
          savedAt: Date.now(),
          draft,
          uploadedUrlCache: Object.fromEntries(uploadedUrlCacheRef.current.entries()),
        });
      }

      setCommitProgress('שומר את כל השינויים בשרת...');
      const lightweightPayload = {
        ...payload,
        stagedImages: [],
        cardsUpsert: replaceDraftImageRefs(payload.cardsUpsert, resolvedUrlMap),
        packsUpsert: replaceDraftImageRefs(payload.packsUpsert, resolvedUrlMap),
        petsUpsert: replaceDraftImageRefs(payload.petsUpsert, resolvedUrlMap),
        itemsUpsert: replaceDraftImageRefs(payload.itemsUpsert, resolvedUrlMap),
      };

      const res = await api.adminCommitDraft(lightweightPayload);
      // ONLY after atomic server commit succeeded, update live global client stores!
      if (res.cosmeticOverrides) {
        syncCosmeticOverrides(res.cosmeticOverrides, res.catalog?.deletedCosmeticIds);
      }
      if (res.catalog?.clothingTransforms) {
        setClothingTransforms(res.catalog.clothingTransforms);
      }
      if (res.catalog?.clothingMonsterTransforms) {
        setMonsterClothingTransforms(res.catalog.clothingMonsterTransforms);
      }
      if (res.catalog?.clothingPermissions) {
        setClothingPermissions(res.catalog.clothingPermissions);
      }
      if (res.catalog?.catalogLayouts) {
        setCatalogLayouts(res.catalog.catalogLayouts);
      }
      if (Array.isArray(res.catalog?.itemCategories)) {
        setItemCategories(res.catalog.itemCategories);
      }
      if (res.catalog) {
        onCatalogUpdated(res.catalog);
      }
      if (res.selfState && onStateUpdated) {
        onStateUpdated(res.selfState);
      }
      setLastSavedAt(res.committedAt);
      uploadedUrlCacheRef.current.clear();
      setRestoredDraftNotice('');
      await clearAdminDraftFromDb();

      // Refresh baseline cleanly so draft is clean and matches persisted server state
      const fresh = await api.adminDraftBootstrap();
      const freshOverrideUpdatedMap = new Map<string, number>();
      for (const ov of fresh.cosmeticOverrides || []) {
        if (ov.id && ov.updatedAt) freshOverrideUpdatedMap.set(ov.id, ov.updatedAt);
      }
      const freshSnap: AdminDraftSnapshot = {
        cards: deepClone(fresh.cards || []),
        packs: deepClone(fresh.packs || []),
        pets: deepClone(fresh.pets || []),
        petFriendshipConfig: deepClone(fresh.petFriendshipConfig || DEFAULT_PET_FRIENDSHIP_CONFIG),
        items: deepClone(
          (fresh.items || []).map((item) => ({
            ...item,
            archivedAt: item.archived ? freshOverrideUpdatedMap.get(item.id) ?? null : null,
          })),
        ),
        clothingTransforms: deepClone(fresh.clothingTransforms || {}),
        clothingMonsterTransforms: deepClone(fresh.clothingMonsterTransforms || {}),
        clothingPermissions: deepClone(fresh.clothingPermissions || {}),
        permanentlyDeletedItems: deepClone(fresh.permanentlyDeletedItems || []),
        catalogLayouts: normalizeCatalogLayouts(fresh.catalogLayouts),
        currencyAdjustments: [],
        stagedImages: {},
        customSections: {},
      };
      setBaseline(deepClone(freshSnap));
      setDraft(freshSnap);
      setUsers(fresh.users || []);
      setPast([]);
      setFuture([]);
      lastCoalesceRef.current = null;
      return {
        committedAt: res.committedAt,
        summary: res.summary || {},
        uploadedCount: Math.max(totalImages, res.uploadedFiles?.length || 0),
        removedImagesCount: res.removedImagesCount || 0,
        snapshotSynced: res.snapshotSynced,
        snapshotPath: res.snapshotPath,
        manifestPath: res.manifestPath,
        pendingSyncChanges: res.pendingSyncChanges,
        recordedChangeCount: res.recordedChangeCount,
        inSyncWithProjectFiles: res.inSyncWithProjectFiles,
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'השמירה נכשלה ולא נשמרו שינויים חלקיים. הטיוטות שלך שמורות — ניתן לנסות שוב.';
      setCommitError(message);
      throw new Error(message);
    } finally {
      setCommitProgress('');
      setCommitting(false);
    }
  }, [baseline, draft, onCatalogUpdated, onStateUpdated]);

  const exportProjectPackage = useCallback(async () => {
    setExporting(true);
    setExportError('');
    try {
      await api.adminDownloadExportPackage();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'שגיאה ביצירת חבילת הייצוא.');
    } finally {
      setExporting(false);
    }
  }, []);

  const exportDraftBackup = useCallback(() => {
    if (!draft) return;
    const backup = {
      format: 'gamezone-admin-draft-backup',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      draft,
    };
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gamezone-admin-draft-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [draft]);

  const importDraftBackup = useCallback(
    async (file: File): Promise<{ cardsCount: number; imagesCount: number; totalChanges: number }> => {
      if (!baseline || !draftRef.current) {
        throw new Error('לוח הניהול עדיין נטען. נסה שוב בעוד רגע.');
      }
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('קובץ הגיבוי אינו קובץ JSON תקין.');
      }
      const rawDraft =
        parsed && typeof parsed === 'object' && 'draft' in (parsed as Record<string, unknown>)
          ? (parsed as Record<string, unknown>).draft
          : parsed;
      const sanitized = sanitizeImportedDraftSnapshot(rawDraft, baseline);
      const importedDiff = buildDiff(baseline, sanitized);
      const prevSnap = deepClone(draftRef.current);
      setPast((prev) => [...prev, { label: 'ייבוא גיבוי טיוטה', snapshot: prevSnap, timestamp: Date.now() }].slice(-MAX_HISTORY));
      setFuture([]);
      uploadedUrlCacheRef.current.clear();
      setDraft(sanitized);
      setCommitError('');
      setRestoredDraftNotice('');
      await saveAdminDraftToDb({
        version: 1,
        savedAt: Date.now(),
        draft: sanitized,
        uploadedUrlCache: {},
      });
      return {
        cardsCount: sanitized.cards.length,
        imagesCount: Object.keys(sanitized.stagedImages).length,
        totalChanges: importedDiff.counts.total,
      };
    },
    [baseline],
  );

  const value = useMemo<AdminDraftContextValue>(
    () => ({
      loading,
      loadError,
      committing,
      commitProgress,
      commitError,
      clearCommitError: () => setCommitError(''),
      restoredDraftNotice,
      clearRestoredDraftNotice: () => setRestoredDraftNotice(''),
      exporting,
      exportError,
      lastSavedAt,
      baseline,
      draft,
      users,
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      lastUndoLabel: past.length > 0 ? past[past.length - 1].label : '',
      lastRedoLabel: future.length > 0 ? future[0].label : '',
      historySize: past.length,
      futureSize: future.length,
      isDirty,
      changes: diff.counts,
      isPackDirty: (id: string) => diff.dirtySets.packs.has(id),
      isCardDirty: (id: string) => diff.dirtySets.cards.has(id),
      isPetDirty: (id: string) => diff.dirtySets.pets.has(id),
      isItemDirty: (id: string) => diff.dirtySets.items.has(id),
      reloadBootstrap,
      applyUpdate,
      undo,
      redo,
      discardAll,
      stageImage,
      resolveImageUrl,
      commit,
      exportProjectPackage,
      exportDraftBackup,
      importDraftBackup,
    }),
    [
      loading,
      loadError,
      committing,
      commitProgress,
      commitError,
      restoredDraftNotice,
      exporting,
      exportError,
      lastSavedAt,
      baseline,
      draft,
      users,
      past,
      future,
      isDirty,
      diff,
      reloadBootstrap,
      applyUpdate,
      undo,
      redo,
      discardAll,
      stageImage,
      resolveImageUrl,
      commit,
      exportProjectPackage,
      exportDraftBackup,
      importDraftBackup,
    ],
  );

  return <AdminDraftContext.Provider value={value}>{children}</AdminDraftContext.Provider>;
};

export function useAdminDraft(): AdminDraftContextValue {
  const ctx = useContext(AdminDraftContext);
  if (!ctx) {
    throw new Error('useAdminDraft must be used inside AdminDraftProvider');
  }
  return ctx;
}

export function useAdminDraftOptional(): AdminDraftContextValue | null {
  return useContext(AdminDraftContext);
}
