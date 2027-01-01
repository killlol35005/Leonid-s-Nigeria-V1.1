import { createContext, useContext, useSyncExternalStore } from 'react';
import {
  applyCosmeticOverrides,
  COSMETIC_MAP,
  getDefaultClothingLayer,
  getDefaultClothingOrder,
  getDefaultClothingTransform,
  monsterTransformKey,
  type ClothingRenderLayer,
  type ClothingTransform,
  type CosmeticOverrideRecord,
} from '../data/worldCatalog';

/** Provides the currently rendered monster species ID inside WorldAvatar. */
export const AvatarSpeciesContext = createContext<string | undefined>(undefined);

export function useAvatarSpecies(): string | undefined {
  return useContext(AvatarSpeciesContext);
}

/** Provides the currently rendered player's personal clothing adjustments inside WorldAvatar. */
export const AvatarPersonalTransformsContext = createContext<
  Record<string, ClothingTransform> | undefined
>(undefined);

export function useAvatarPersonalTransforms(): Record<string, ClothingTransform> | undefined {
  return useContext(AvatarPersonalTransformsContext);
}

// ---------- Global per-item clothing transforms ----------
let transformsState: Record<string, ClothingTransform> = {};
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getClothingTransforms(): Record<string, ClothingTransform> {
  return transformsState;
}

export function setClothingTransforms(next: Record<string, ClothingTransform>): void {
  transformsState = { ...next };
  emit();
}

export function upsertClothingTransform(transform: ClothingTransform): void {
  transformsState = {
    ...transformsState,
    [transform.itemId]: transform,
  };
  emit();
}

export function removeClothingTransform(itemId: string): void {
  if (!(itemId in transformsState)) return;
  const copy = { ...transformsState };
  delete copy[itemId];
  transformsState = copy;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useClothingTransforms(): Record<string, ClothingTransform> {
  return useSyncExternalStore(subscribe, getClothingTransforms, getClothingTransforms);
}

// ---------- Monster-specific clothing transforms (keyed by itemId::speciesId) ----------
let monsterTransformsState: Record<string, ClothingTransform> = {};
const monsterListeners = new Set<() => void>();

function emitMonster(): void {
  for (const listener of monsterListeners) {
    listener();
  }
}

export function getMonsterClothingTransforms(): Record<string, ClothingTransform> {
  return monsterTransformsState;
}

export function setMonsterClothingTransforms(next: Record<string, ClothingTransform>): void {
  monsterTransformsState = { ...next };
  emitMonster();
}

export function upsertMonsterClothingTransform(transform: ClothingTransform): void {
  if (!transform.speciesId) return;
  const key = monsterTransformKey(transform.itemId, transform.speciesId);
  monsterTransformsState = {
    ...monsterTransformsState,
    [key]: transform,
  };
  emitMonster();
}

export function removeMonsterClothingTransform(itemId: string, speciesId: string): void {
  const key = monsterTransformKey(itemId, speciesId);
  if (!(key in monsterTransformsState)) return;
  const copy = { ...monsterTransformsState };
  delete copy[key];
  monsterTransformsState = copy;
  emitMonster();
}

function subscribeMonster(listener: () => void): () => void {
  monsterListeners.add(listener);
  return () => monsterListeners.delete(listener);
}

export function useClothingMonsterTransforms(): Record<string, ClothingTransform> {
  return useSyncExternalStore(
    subscribeMonster,
    getMonsterClothingTransforms,
    getMonsterClothingTransforms,
  );
}

// ---------- Per-item Admin permission: allow personal player editing ----------
let permissionsState: Record<string, boolean> = {};
const permListeners = new Set<() => void>();

function emitPerm(): void {
  for (const listener of permListeners) {
    listener();
  }
}

export function getClothingPermissions(): Record<string, boolean> {
  return permissionsState;
}

export function setClothingPermissions(next: Record<string, boolean>): void {
  permissionsState = { ...next };
  emitPerm();
}

export function upsertClothingPermission(itemId: string, allowPersonalEdit: boolean): void {
  permissionsState = {
    ...permissionsState,
    [itemId]: allowPersonalEdit,
  };
  emitPerm();
}

export function isPersonalEditAllowedLocal(
  itemId: string,
  permissions?: Record<string, boolean>,
): boolean {
  const map = permissions ?? permissionsState;
  return map[itemId] !== false;
}

function subscribePerm(listener: () => void): () => void {
  permListeners.add(listener);
  return () => permListeners.delete(listener);
}

export function useClothingPermissions(): Record<string, boolean> {
  return useSyncExternalStore(subscribePerm, getClothingPermissions, getClothingPermissions);
}

// ---------- Authenticated player's OWN personal clothing transforms ----------
let myPersonalState: Record<string, ClothingTransform> = {};
const myPersonalListeners = new Set<() => void>();

function emitMyPersonal(): void {
  for (const listener of myPersonalListeners) {
    listener();
  }
}

export function getMyPersonalTransforms(): Record<string, ClothingTransform> {
  return myPersonalState;
}

export function setMyPersonalTransforms(next: Record<string, ClothingTransform>): void {
  myPersonalState = { ...next };
  emitMyPersonal();
}

export function upsertMyPersonalTransform(transform: ClothingTransform): void {
  myPersonalState = {
    ...myPersonalState,
    [transform.itemId]: transform,
  };
  emitMyPersonal();
}

export function removeMyPersonalTransform(itemId: string): void {
  if (!(itemId in myPersonalState)) return;
  const copy = { ...myPersonalState };
  delete copy[itemId];
  myPersonalState = copy;
  emitMyPersonal();
}

function subscribeMyPersonal(listener: () => void): () => void {
  myPersonalListeners.add(listener);
  return () => myPersonalListeners.delete(listener);
}

export function useMyPersonalTransforms(): Record<string, ClothingTransform> {
  return useSyncExternalStore(
    subscribeMyPersonal,
    getMyPersonalTransforms,
    getMyPersonalTransforms,
  );
}

// ---------- Dynamic cosmetic catalog version store ----------
let cosmeticCatalogVersion = 0;
const catalogListeners = new Set<() => void>();

function emitCatalog(): void {
  cosmeticCatalogVersion += 1;
  for (const listener of catalogListeners) {
    listener();
  }
}

let deletedCosmeticIdsState: string[] = [];

export function syncCosmeticOverrides(
  overrides: CosmeticOverrideRecord[],
  deletedItemIds?: string[],
): void {
  if (Array.isArray(deletedItemIds)) {
    deletedCosmeticIdsState = [...deletedItemIds];
  }
  applyCosmeticOverrides(overrides, deletedCosmeticIdsState);
  emitCatalog();
}

export function getCosmeticCatalogVersion(): number {
  return cosmeticCatalogVersion;
}

function subscribeCatalog(listener: () => void): () => void {
  catalogListeners.add(listener);
  return () => catalogListeners.delete(listener);
}

export function useCosmeticCatalogVersion(): number {
  return useSyncExternalStore(
    subscribeCatalog,
    getCosmeticCatalogVersion,
    getCosmeticCatalogVersion,
  );
}

// ---------- Resolution helpers ----------
/**
 * Exact priority order:
 * 1. Editor live preview override (when actively previewing in Admin/Player editor)
 * 2. Character-specific admin configuration (monsterTransforms[itemId::speciesId])
 * 3. Player's personal adjustment (personalTransforms[itemId], only if admin allows editing)
 * 4. Default admin clothing item configuration (transforms[itemId])
 * 5. Built-in default catalog geometry (returns undefined)
 */
export function resolveItemTransform(
  itemId: string | undefined,
  transforms: Record<string, ClothingTransform>,
  previewOverride?: ClothingTransform | null,
  monsterTransforms?: Record<string, ClothingTransform>,
  speciesId?: string,
  personalTransforms?: Record<string, ClothingTransform>,
  permissions?: Record<string, boolean>,
): ClothingTransform | undefined {
  if (!itemId || itemId.endsWith('_none')) return undefined;
  if (
    previewOverride &&
    previewOverride.itemId === itemId &&
    (!previewOverride.speciesId || !speciesId || previewOverride.speciesId === speciesId)
  ) {
    return previewOverride;
  }
  // Priority 1: Character-specific admin config
  if (speciesId && monsterTransforms) {
    const mKey = monsterTransformKey(itemId, speciesId);
    if (monsterTransforms[mKey]) {
      return monsterTransforms[mKey];
    }
  }
  // Priority 2: Player personal adjustment (only if item allows personal editing)
  if (personalTransforms && personalTransforms[itemId] && isPersonalEditAllowedLocal(itemId, permissions)) {
    return personalTransforms[itemId];
  }
  // Priority 3: Default clothing item admin config
  return transforms[itemId];
}

export function resolveItemLayer(
  itemId: string | undefined,
  transforms: Record<string, ClothingTransform>,
  previewOverride?: ClothingTransform | null,
  monsterTransforms?: Record<string, ClothingTransform>,
  speciesId?: string,
  personalTransforms?: Record<string, ClothingTransform>,
  permissions?: Record<string, boolean>,
): ClothingRenderLayer | null {
  if (!itemId || itemId.endsWith('_none')) return null;
  const meta = COSMETIC_MAP.get(itemId);
  if (!meta) return null;
  const override = resolveItemTransform(
    itemId,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );
  if (override) return override.layer;
  return getDefaultClothingLayer(meta);
}

export function resolveItemOrder(
  itemId: string | undefined,
  transforms: Record<string, ClothingTransform>,
  previewOverride?: ClothingTransform | null,
  monsterTransforms?: Record<string, ClothingTransform>,
  speciesId?: string,
  personalTransforms?: Record<string, ClothingTransform>,
  permissions?: Record<string, boolean>,
): number {
  if (!itemId || itemId.endsWith('_none')) return 0;
  const meta = COSMETIC_MAP.get(itemId);
  if (!meta) return 0;
  const override = resolveItemTransform(
    itemId,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );
  if (override) return override.order;
  return getDefaultClothingOrder(meta);
}

/**
 * Returns an SVG transform attribute string for built-in SVG clothing items
 * only when a custom override exists. Returns undefined when untouched so
 * original artwork stays 100% unaltered.
 */
export function getSvgItemTransformAttr(
  itemId: string | undefined,
  transforms: Record<string, ClothingTransform>,
  previewOverride?: ClothingTransform | null,
  monsterTransforms?: Record<string, ClothingTransform>,
  speciesId?: string,
  personalTransforms?: Record<string, ClothingTransform>,
  permissions?: Record<string, boolean>,
): string | undefined {
  const override = resolveItemTransform(
    itemId,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );
  if (!override || !itemId) return undefined;
  const meta = COSMETIC_MAP.get(itemId);
  if (!meta) return undefined;
  const def = getDefaultClothingTransform(meta);
  const sx = (override.width / def.width) * override.scale;
  const sy = (override.height / def.height) * override.scale;
  const isIdentity =
    override.offsetX === 0 &&
    override.offsetY === 0 &&
    override.rotation === 0 &&
    Math.abs(sx - 1) < 0.0001 &&
    Math.abs(sy - 1) < 0.0001;
  if (isIdentity) return undefined;
  const cx = 60;
  const cy = 67;
  return `translate(${cx + override.offsetX} ${cy + override.offsetY}) rotate(${override.rotation}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
}

/**
 * Computes image geometry for a custom PNG clothing item inside the 120x134 SVG space.
 * When no override exists, returns exact original overlayRect values.
 */
export function computeCustomImageGeometry(
  itemId: string,
  dy: number,
  transforms: Record<string, ClothingTransform>,
  previewOverride?: ClothingTransform | null,
  monsterTransforms?: Record<string, ClothingTransform>,
  speciesId?: string,
  personalTransforms?: Record<string, ClothingTransform>,
  permissions?: Record<string, boolean>,
): { x: number; y: number; width: number; height: number; transform?: string } | null {
  const meta = COSMETIC_MAP.get(itemId);
  if (!meta?.imageSrc || !meta.overlayRect) return null;
  const base = meta.overlayRect;
  const override = resolveItemTransform(
    itemId,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );

  if (!override) {
    const ry = base.y + dy;
    const transform = base.rotate
      ? `rotate(${base.rotate} ${base.x + base.w / 2} ${ry + base.h / 2})`
      : undefined;
    return { x: base.x, y: ry, width: base.w, height: base.h, transform };
  }

  const baseCx = base.x + base.w / 2;
  const baseCy = base.y + dy + base.h / 2;
  const cx = baseCx + override.offsetX;
  const cy = baseCy + override.offsetY;
  const w = override.width;
  const h = override.height;
  const x = cx - w / 2;
  const y = cy - h / 2;

  const hasRot = Math.abs(override.rotation) > 0.001;
  const hasScale = Math.abs(override.scale - 1) > 0.0005;
  const transform =
    hasRot || hasScale
      ? `translate(${cx} ${cy}) rotate(${override.rotation}) scale(${override.scale}) translate(${-cx} ${-cy})`
      : undefined;

  return { x, y, width: w, height: h, transform };
}
