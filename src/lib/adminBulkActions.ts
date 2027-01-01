import type { AdminDraftSnapshot } from '../components/admin/AdminDraftContext';
import { pruneIdsFromCatalogLayout } from './catalogLayouts';

export type BulkCatalogType = 'item' | 'card' | 'pack' | 'pet';

export interface BulkTargetRef {
  type: BulkCatalogType;
  id: string;
}

export type BulkPriceMode = 'set' | 'add' | 'remove' | 'percent';

/**
 * Pure helper that removes multiple items/cards/packs/pets cleanly from all
 * draft collections, transforms, permissions, pack cardPools, and catalog layouts,
 * and records pending permanent-deletion tombstones without duplicates.
 */
export function applyPermanentDeleteToSnapshot(
  prev: AdminDraftSnapshot,
  targets: BulkTargetRef[],
  now = Date.now(),
): AdminDraftSnapshot {
  const itemIds = new Set<string>();
  const cardIds = new Set<string>();
  const packIds = new Set<string>();
  const petIds = new Set<string>();

  for (const t of targets) {
    const id = t.id.trim();
    if (!id) continue;
    if (t.type === 'item') itemIds.add(id);
    else if (t.type === 'card') cardIds.add(id);
    else if (t.type === 'pack') packIds.add(id);
    else if (t.type === 'pet') petIds.add(id);
  }

  if (itemIds.size === 0 && cardIds.size === 0 && packIds.size === 0 && petIds.size === 0) {
    return prev;
  }

  // Deduplicate tombstones cleanly
  const tombstoneKeysToAdd = new Set<string>();
  for (const id of itemIds) tombstoneKeysToAdd.add(`item:${id}`);
  for (const id of cardIds) tombstoneKeysToAdd.add(`card:${id}`);
  for (const id of packIds) tombstoneKeysToAdd.add(`pack:${id}`);
  for (const id of petIds) tombstoneKeysToAdd.add(`pet:${id}`);

  const nextTombstones = (prev.permanentlyDeletedItems || []).filter(
    (d) => !tombstoneKeysToAdd.has(`${d.type}:${d.id}`),
  );
  for (const id of itemIds) nextTombstones.push({ type: 'item', id, deletedAt: now });
  for (const id of cardIds) nextTombstones.push({ type: 'card', id, deletedAt: now });
  for (const id of packIds) nextTombstones.push({ type: 'pack', id, deletedAt: now });
  for (const id of petIds) nextTombstones.push({ type: 'pet', id, deletedAt: now });

  // Clean transforms & permissions for deleted items
  let nextTransforms = prev.clothingTransforms;
  let nextMonsterTransforms = prev.clothingMonsterTransforms;
  let nextPermissions = prev.clothingPermissions;

  if (itemIds.size > 0) {
    nextTransforms = { ...prev.clothingTransforms };
    nextPermissions = { ...prev.clothingPermissions };
    for (const id of itemIds) {
      delete nextTransforms[id];
      delete nextPermissions[id];
    }

    nextMonsterTransforms = { ...prev.clothingMonsterTransforms };
    for (const key of Object.keys(nextMonsterTransforms)) {
      const sepIdx = key.indexOf('::');
      const keyItemId = sepIdx >= 0 ? key.slice(0, sepIdx) : nextMonsterTransforms[key]?.itemId || '';
      if (itemIds.has(keyItemId)) {
        delete nextMonsterTransforms[key];
      }
    }
  }

  // Clean catalog layouts across all affected catalogs
  let nextLayouts = prev.catalogLayouts;
  if (itemIds.size > 0) {
    nextLayouts = pruneIdsFromCatalogLayout(nextLayouts, 'clothing', itemIds).layouts;
    nextLayouts = pruneIdsFromCatalogLayout(nextLayouts, 'furniture', itemIds).layouts;
  }
  if (cardIds.size > 0) {
    nextLayouts = pruneIdsFromCatalogLayout(nextLayouts, 'cards', cardIds).layouts;
  }
  if (packIds.size > 0) {
    nextLayouts = pruneIdsFromCatalogLayout(nextLayouts, 'packs', packIds).layouts;
  }
  if (petIds.size > 0) {
    nextLayouts = pruneIdsFromCatalogLayout(nextLayouts, 'pets', petIds).layouts;
  }

  return {
    ...prev,
    items: itemIds.size > 0 ? prev.items.filter((i) => !itemIds.has(i.id)) : prev.items,
    cards: cardIds.size > 0 ? prev.cards.filter((c) => !cardIds.has(c.id)) : prev.cards,
    packs:
      packIds.size > 0 || cardIds.size > 0
        ? prev.packs
            .filter((p) => !packIds.has(p.id))
            .map((p) =>
              cardIds.size > 0
                ? { ...p, cardPool: (p.cardPool || []).filter((cid) => !cardIds.has(cid)) }
                : p,
            )
        : prev.packs,
    pets: petIds.size > 0 ? prev.pets.filter((p) => !petIds.has(p.id)) : prev.pets,
    clothingTransforms: nextTransforms,
    clothingMonsterTransforms: nextMonsterTransforms,
    clothingPermissions: nextPermissions,
    catalogLayouts: nextLayouts,
    permanentlyDeletedItems: nextTombstones,
  };
}

/**
 * Pure helper that restores multiple archived entries while preserving their
 * original IDs, images, settings, categories, and configurations.
 */
export function applyRestoreToSnapshot(
  prev: AdminDraftSnapshot,
  targets: BulkTargetRef[],
  now = Date.now(),
): AdminDraftSnapshot {
  const itemIds = new Set<string>();
  const cardIds = new Set<string>();
  const packIds = new Set<string>();
  const petIds = new Set<string>();

  for (const t of targets) {
    const id = t.id.trim();
    if (!id) continue;
    if (t.type === 'item') itemIds.add(id);
    else if (t.type === 'card') cardIds.add(id);
    else if (t.type === 'pack') packIds.add(id);
    else if (t.type === 'pet') petIds.add(id);
  }

  if (itemIds.size === 0 && cardIds.size === 0 && packIds.size === 0 && petIds.size === 0) {
    return prev;
  }

  const restoreKeys = new Set<string>();
  for (const id of itemIds) restoreKeys.add(`item:${id}`);
  for (const id of cardIds) restoreKeys.add(`card:${id}`);
  for (const id of packIds) restoreKeys.add(`pack:${id}`);
  for (const id of petIds) restoreKeys.add(`pet:${id}`);

  return {
    ...prev,
    items:
      itemIds.size > 0
        ? prev.items.map((i) => (itemIds.has(i.id) ? { ...i, archived: false, archivedAt: null } : i))
        : prev.items,
    cards:
      cardIds.size > 0
        ? prev.cards.map((c) => (cardIds.has(c.id) ? { ...c, active: true, archivedAt: null } : c))
        : prev.cards,
    packs:
      packIds.size > 0
        ? prev.packs.map((p) => (packIds.has(p.id) ? { ...p, active: true, archivedAt: null } : p))
        : prev.packs,
    pets:
      petIds.size > 0
        ? prev.pets.map((p) => (petIds.has(p.id) ? { ...p, active: true, updatedAt: now } : p))
        : prev.pets,
    permanentlyDeletedItems: (prev.permanentlyDeletedItems || []).filter(
      (d) => !restoreKeys.has(`${d.type}:${d.id}`),
    ),
  };
}

export function computeBulkPrice(
  current: number,
  mode: BulkPriceMode,
  value: number,
  minPrice = 0,
  maxPrice = 1_000_000,
): number {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safeValue = Number.isFinite(value) ? value : 0;
  let next = safeCurrent;
  if (mode === 'set') next = safeValue;
  else if (mode === 'add') next = safeCurrent + safeValue;
  else if (mode === 'remove') next = safeCurrent - safeValue;
  else if (mode === 'percent') next = safeCurrent * (1 + safeValue / 100);
  return Math.max(minPrice, Math.min(maxPrice, Math.round(next)));
}
