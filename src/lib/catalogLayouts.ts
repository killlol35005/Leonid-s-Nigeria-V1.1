export type CatalogLayoutId = 'clothing' | 'furniture' | 'pets' | 'cards' | 'packs';

export type ClothingSectionId =
  | 'shirts'
  | 'hats'
  | 'glasses'
  | 'bags'
  | 'special'
  | 'rotating'
  | 'events'
  | 'secrets';

export const DEFAULT_CLOTHING_SECTION_ORDER: ClothingSectionId[] = [
  'shirts',
  'hats',
  'glasses',
  'bags',
  'special',
  'rotating',
  'events',
  'secrets',
];

export const DEFAULT_FURNITURE_CATEGORY_ORDER: string[] = [
  'all',
  'beds',
  'seating',
  'tables',
  'storage',
  'kitchen',
  'bath',
  'lighting',
  'rugs',
  'plants',
  'wall',
  'pets',
  'decor',
];

export const DEFAULT_CARD_CATEGORY_ORDER: string[] = [
  'all',
  'legendary',
  'epic',
  'rare',
  'common',
];

export const DEFAULT_PACK_CATEGORY_ORDER: string[] = [
  'all',
  'basic',
  'rare',
  'epic',
  'legendary',
  'custom',
];

export const CLOTHING_ITEMS_PER_PAGE = 6;
export const FURNITURE_ITEMS_PER_PAGE = 12;

export interface CatalogLayoutEntry {
  /** Ordered category / tab IDs for this catalog. */
  categoryOrder: string[];
  /** Explicit itemId -> categoryId placement override (does NOT alter item ID, ownership, or price). */
  itemCategoryMap: Record<string, string>;
  /** Ordered item IDs inside each category (or 'all'). */
  itemOrderByCategory: Record<string, string[]>;
  /** Explicit page assignments per category: categoryId -> { itemId -> 0-based page index }. */
  pageAssignments: Record<string, Record<string, number>>;
  /** Optional explicit minimum page count per category (so admins can add/remove pages). */
  pageCountByCategory: Record<string, number>;
  /** Items displayed per page when paginated. */
  itemsPerPage: number;
}

export interface CatalogLayoutsConfig {
  clothing: CatalogLayoutEntry;
  furniture: CatalogLayoutEntry;
  pets: CatalogLayoutEntry;
  cards: CatalogLayoutEntry;
  packs: CatalogLayoutEntry;
}

export const CATALOG_LAYOUT_IDS: readonly CatalogLayoutId[] = [
  'clothing',
  'furniture',
  'pets',
  'cards',
  'packs',
] as const;

export function createEmptyCatalogLayout(
  defaultCategoryOrder: string[],
  itemsPerPage: number,
): CatalogLayoutEntry {
  return {
    categoryOrder: [...defaultCategoryOrder],
    itemCategoryMap: {},
    itemOrderByCategory: {},
    pageAssignments: {},
    pageCountByCategory: {},
    itemsPerPage,
  };
}

export const DEFAULT_CATALOG_LAYOUTS: CatalogLayoutsConfig = {
  clothing: createEmptyCatalogLayout(DEFAULT_CLOTHING_SECTION_ORDER, CLOTHING_ITEMS_PER_PAGE),
  furniture: createEmptyCatalogLayout(DEFAULT_FURNITURE_CATEGORY_ORDER, FURNITURE_ITEMS_PER_PAGE),
  pets: createEmptyCatalogLayout(['all'], 24),
  cards: createEmptyCatalogLayout(DEFAULT_CARD_CATEGORY_ORDER, 20),
  packs: createEmptyCatalogLayout(DEFAULT_PACK_CATEGORY_ORDER, 12),
};

export function cloneCatalogLayouts(src: CatalogLayoutsConfig): CatalogLayoutsConfig {
  return JSON.parse(JSON.stringify(src)) as CatalogLayoutsConfig;
}

function sanitizeStringArray(raw: unknown, maxLen = 400): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const clean = v.trim().slice(0, 80);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeStringMap(raw: unknown, maxEntries = 1000): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= maxEntries) break;
    const key = String(k || '').trim().slice(0, 80);
    const val = typeof v === 'string' ? v.trim().slice(0, 80) : '';
    if (!key || !val) continue;
    out[key] = val;
    count += 1;
  }
  return out;
}

function sanitizeOrderByCategory(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string[]> = {};
  for (const [catId, list] of Object.entries(raw as Record<string, unknown>)) {
    const cleanCat = String(catId || '').trim().slice(0, 80);
    if (!cleanCat) continue;
    const cleanList = sanitizeStringArray(list, 600);
    if (cleanList.length > 0) {
      out[cleanCat] = cleanList;
    }
  }
  return out;
}

function sanitizePageAssignments(raw: unknown): Record<string, Record<string, number>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, Record<string, number>> = {};
  for (const [catId, mapObj] of Object.entries(raw as Record<string, unknown>)) {
    const cleanCat = String(catId || '').trim().slice(0, 80);
    if (!cleanCat || !mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) continue;
    const inner: Record<string, number> = {};
    for (const [itemId, pageVal] of Object.entries(mapObj as Record<string, unknown>)) {
      const cleanId = String(itemId || '').trim().slice(0, 80);
      const pageNum = Math.floor(Number(pageVal));
      if (!cleanId || !Number.isFinite(pageNum) || pageNum < 0 || pageNum > 50) continue;
      inner[cleanId] = pageNum;
    }
    if (Object.keys(inner).length > 0) {
      out[cleanCat] = inner;
    }
  }
  return out;
}

function sanitizePageCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [catId, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanCat = String(catId || '').trim().slice(0, 80);
    const n = Math.floor(Number(val));
    if (!cleanCat || !Number.isFinite(n) || n < 1 || n > 50) continue;
    out[cleanCat] = n;
  }
  return out;
}

function normalizeEntry(
  raw: unknown,
  defaultOrder: string[],
  defaultItemsPerPage: number,
): CatalogLayoutEntry {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  const rawCatOrder = sanitizeStringArray(src.categoryOrder, 60);
  const categoryOrder = rawCatOrder.length > 0
    ? [...rawCatOrder, ...defaultOrder.filter((id) => !rawCatOrder.includes(id))]
    : [...defaultOrder];
  const rawPerPage = Math.floor(Number(src.itemsPerPage));
  const itemsPerPage =
    Number.isFinite(rawPerPage) && rawPerPage >= 1 && rawPerPage <= 60
      ? rawPerPage
      : defaultItemsPerPage;

  return {
    categoryOrder,
    itemCategoryMap: sanitizeStringMap(src.itemCategoryMap),
    itemOrderByCategory: sanitizeOrderByCategory(src.itemOrderByCategory),
    pageAssignments: sanitizePageAssignments(src.pageAssignments),
    pageCountByCategory: sanitizePageCounts(src.pageCountByCategory),
    itemsPerPage,
  };
}

export function normalizeCatalogLayouts(raw: unknown): CatalogLayoutsConfig {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  return {
    clothing: normalizeEntry(src.clothing, DEFAULT_CLOTHING_SECTION_ORDER, CLOTHING_ITEMS_PER_PAGE),
    furniture: normalizeEntry(src.furniture, DEFAULT_FURNITURE_CATEGORY_ORDER, FURNITURE_ITEMS_PER_PAGE),
    pets: normalizeEntry(src.pets, ['all'], 24),
    cards: normalizeEntry(src.cards, DEFAULT_CARD_CATEGORY_ORDER, 20),
    packs: normalizeEntry(src.packs, DEFAULT_PACK_CATEGORY_ORDER, 12),
  };
}

/** Reorders a list of category definitions using a saved categoryOrder, appending any unlisted defaults at the end. */
export function orderCategories<T extends { id: string }>(
  defaults: readonly T[],
  categoryOrder: readonly string[] | undefined,
): T[] {
  if (!categoryOrder || categoryOrder.length === 0) return [...defaults];
  const byId = new Map(defaults.map((c) => [c.id, c]));
  const ordered: T[] = [];
  const used = new Set<string>();
  for (const id of categoryOrder) {
    const found = byId.get(id);
    if (found && !used.has(id)) {
      ordered.push(found);
      used.add(id);
    }
  }
  for (const c of defaults) {
    if (!used.has(c.id)) {
      ordered.push(c);
    }
  }
  return ordered;
}

/** Orders items by an explicit ID list, preserving any new/unlisted items at the end in their existing relative order. */
export function orderItemsByIds<T extends { id: string }>(
  items: readonly T[],
  orderedIds: readonly string[] | undefined,
): T[] {
  if (!orderedIds || orderedIds.length === 0) return [...items];
  const rank = new Map<string, number>();
  orderedIds.forEach((id, idx) => {
    if (!rank.has(id)) rank.set(id, idx);
  });
  return [...items]
    .map((item, idx) => ({ item, idx, r: rank.has(item.id) ? rank.get(item.id)! : 100000 + idx }))
    .sort((a, b) => a.r - b.r || a.idx - b.idx)
    .map((entry) => entry.item);
}

/** Resolves effective category for an item given optional catalog override map. */
export function resolveItemCategory(
  itemId: string,
  defaultCategory: string,
  layout?: CatalogLayoutEntry | null,
): string {
  const override = layout?.itemCategoryMap?.[itemId];
  return override || defaultCategory;
}

/**
 * Splits ordered items into explicit pages using `pageAssignments` and `pageCountByCategory`.
 * Items without an explicit page assignment flow sequentially into the remaining open slots.
 */
export function buildCatalogPages<T extends { id: string }>(
  items: readonly T[],
  layout: CatalogLayoutEntry | undefined,
  categoryId: string,
  itemsPerPage: number,
  options?: { keepEmptyTrailingPages?: boolean },
): T[][] {
  const perPage = Math.max(1, itemsPerPage);
  const assignments = layout?.pageAssignments?.[categoryId] || {};
  const explicitCount = layout?.pageCountByCategory?.[categoryId] || 1;
  const hasAssignments = Object.keys(assignments).length > 0;

  if (!hasAssignments && !options?.keepEmptyTrailingPages && explicitCount <= 1) {
    const pages: T[][] = [];
    for (let i = 0; i < items.length; i += perPage) {
      pages.push(items.slice(i, i + perPage));
    }
    return pages.length > 0 ? pages : [[]];
  }

  let maxPageIdx = Math.max(0, explicitCount - 1);
  for (const item of items) {
    const assigned = assignments[item.id];
    if (typeof assigned === 'number' && assigned > maxPageIdx) {
      maxPageIdx = assigned;
    }
  }

  const buckets: T[][] = Array.from({ length: maxPageIdx + 1 }, () => []);
  const unassigned: T[] = [];

  for (const item of items) {
    const assigned = assignments[item.id];
    if (typeof assigned === 'number' && assigned >= 0 && assigned < buckets.length) {
      buckets[assigned].push(item);
    } else {
      unassigned.push(item);
    }
  }

  // Place unassigned items into the first page with room, creating new pages if needed
  let cursor = 0;
  for (const item of unassigned) {
    while (cursor < buckets.length && buckets[cursor].length >= perPage) {
      cursor += 1;
    }
    if (cursor >= buckets.length) {
      buckets.push([]);
    }
    buckets[cursor].push(item);
  }

  if (!options?.keepEmptyTrailingPages) {
    // Trim trailing empty pages ONLY when viewing the live game catalog, while preserving at least 1 page
    while (buckets.length > Math.max(1, explicitCount) && buckets[buckets.length - 1].length === 0) {
      buckets.pop();
    }
    // Also trim completely empty trailing pages beyond assigned content in player view
    while (buckets.length > 1 && buckets[buckets.length - 1].length === 0) {
      buckets.pop();
    }
  }

  return buckets.length > 0 ? buckets : [[]];
}

/**
 * Helper to move an item ID within a page-aware catalog list (handles reordering within a page,
 * moving to a different page, and cross-category transfers) immutably.
 */
export function moveItemInLayout(params: {
  entry: CatalogLayoutEntry;
  itemId: string;
  fromCategory: string;
  toCategory: string;
  /** Full list of item IDs currently in the destination category (before the move). */
  currentToCategoryIds: string[];
  /** Full list of item IDs currently in the source category (before the move). */
  currentFromCategoryIds: string[];
  /** Optional target item ID to insert before; if omitted, appends to target page. */
  targetItemId?: string | null;
  /** Optional explicit destination page index (0-based). */
  targetPage?: number;
  /** True when the destination category should record itemCategoryMap override (for non-'all' categories). */
  updateCategoryMembership?: boolean;
}): CatalogLayoutEntry {
  const {
    entry,
    itemId,
    fromCategory,
    toCategory,
    currentToCategoryIds,
    currentFromCategoryIds,
    targetItemId,
    targetPage,
    updateCategoryMembership = true,
  } = params;

  const nextItemCategoryMap = { ...entry.itemCategoryMap };
  const nextOrderByCategory: Record<string, string[]> = { ...entry.itemOrderByCategory };
  const nextPageAssignments: Record<string, Record<string, number>> = { ...entry.pageAssignments };
  const nextPageCountByCategory: Record<string, number> = { ...entry.pageCountByCategory };

  const sameCat = fromCategory === toCategory;

  // 1. Update category membership if moving across real categories
  if (!sameCat && updateCategoryMembership && toCategory !== 'all') {
    nextItemCategoryMap[itemId] = toCategory;
  }

  // 2. Remove from source category ordering & page assignment when crossing categories
  if (!sameCat) {
    const cleanedFrom = currentFromCategoryIds.filter((id) => id !== itemId);
    nextOrderByCategory[fromCategory] = cleanedFrom;
    if (nextPageAssignments[fromCategory]) {
      const nextFromPages = { ...nextPageAssignments[fromCategory] };
      delete nextFromPages[itemId];
      if (Object.keys(nextFromPages).length > 0) {
        nextPageAssignments[fromCategory] = nextFromPages;
      } else {
        delete nextPageAssignments[fromCategory];
      }
    }
  }

  // 3. Reorder inside destination category
  const nextToOrder = currentToCategoryIds.filter((id) => id !== itemId);
  if (targetItemId && targetItemId !== itemId) {
    const targetIdx = nextToOrder.indexOf(targetItemId);
    if (targetIdx >= 0) {
      nextToOrder.splice(targetIdx, 0, itemId);
    } else {
      nextToOrder.push(itemId);
    }
  } else {
    nextToOrder.push(itemId);
  }
  nextOrderByCategory[toCategory] = nextToOrder;

  // 4. Update explicit page assignment if targetPage is given
  if (typeof targetPage === 'number' && targetPage >= 0) {
    const currentDestPages = { ...(nextPageAssignments[toCategory] || {}) };
    currentDestPages[itemId] = targetPage;
    nextPageAssignments[toCategory] = currentDestPages;
    const minPages = nextPageCountByCategory[toCategory] || 1;
    if (targetPage + 1 > minPages) {
      nextPageCountByCategory[toCategory] = targetPage + 1;
    }
  }

  return {
    ...entry,
    itemCategoryMap: nextItemCategoryMap,
    itemOrderByCategory: nextOrderByCategory,
    pageAssignments: nextPageAssignments,
    pageCountByCategory: nextPageCountByCategory,
  };
}

/** Checks whether a clothing section ID is one of the primary movable lookbook sections. */
export function isMovableClothingSection(sectionId: string): boolean {
  return (
    sectionId === 'shirts' ||
    sectionId === 'hats' ||
    sectionId === 'glasses' ||
    sectionId === 'bags' ||
    sectionId === 'special'
  );
}

/**
 * Removes deleted IDs from a specific catalog layout entry (category mapping,
 * explicit item ordering, and page assignments). Returns a new config only if changed.
 */
export function pruneIdsFromCatalogLayout(
  layouts: CatalogLayoutsConfig,
  catalogId: CatalogLayoutId,
  idsToRemove: Iterable<string>,
): { layouts: CatalogLayoutsConfig; changed: boolean } {
  const removeSet = new Set<string>();
  for (const raw of idsToRemove) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (id) removeSet.add(id);
  }
  if (removeSet.size === 0) {
    return { layouts, changed: false };
  }

  const entry = layouts[catalogId];
  if (!entry) {
    return { layouts, changed: false };
  }

  let changed = false;

  const nextItemCategoryMap: Record<string, string> = {};
  for (const [id, cat] of Object.entries(entry.itemCategoryMap || {})) {
    if (removeSet.has(id)) {
      changed = true;
      continue;
    }
    nextItemCategoryMap[id] = cat;
  }

  const nextItemOrderByCategory: Record<string, string[]> = {};
  for (const [cat, order] of Object.entries(entry.itemOrderByCategory || {})) {
    const filtered = (order || []).filter((id) => !removeSet.has(id));
    if (filtered.length !== (order || []).length) {
      changed = true;
    }
    if (filtered.length > 0) {
      nextItemOrderByCategory[cat] = filtered;
    }
  }

  const nextPageAssignments: Record<string, Record<string, number>> = {};
  for (const [cat, map] of Object.entries(entry.pageAssignments || {})) {
    const nextCatMap: Record<string, number> = {};
    for (const [id, page] of Object.entries(map || {})) {
      if (removeSet.has(id)) {
        changed = true;
        continue;
      }
      nextCatMap[id] = page;
    }
    if (Object.keys(nextCatMap).length > 0) {
      nextPageAssignments[cat] = nextCatMap;
    }
  }

  if (!changed) {
    return { layouts, changed: false };
  }

  return {
    changed: true,
    layouts: {
      ...layouts,
      [catalogId]: {
        ...entry,
        itemCategoryMap: nextItemCategoryMap,
        itemOrderByCategory: nextItemOrderByCategory,
        pageAssignments: nextPageAssignments,
      },
    },
  };
}

