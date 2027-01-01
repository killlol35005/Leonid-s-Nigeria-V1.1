import {
  getDefaultSlotForTab,
  inferParentTabForSlot,
  sanitizeAdminCategoryTab,
  type AdminCategoryTabId,
} from './wardrobeTabs';

export interface ItemCategoryDef {
  id: string;
  label: string;
  icon: string;
  parentTab: AdminCategoryTabId;
  defaultSlot: string;
  sortOrder: number;
  isBuiltIn: boolean;
  itemCount?: number;
  createdAt?: number;
  updatedAt?: number;
}

export const CATEGORY_ICON_KEYS = [
  'crown',
  'shirt',
  'footprints',
  'sparkles',
  'glasses',
  'theater',
  'wand',
  'gem',
  'shield',
  'sword',
  'star',
  'flame',
  'heart',
  'palette',
  'eye',
  'smile',
  'paw',
  'bag',
  'package',
  'tag',
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const CATEGORY_ICON_LABELS: Record<CategoryIconKey, string> = {
  crown: 'כתר / כובע',
  shirt: 'בגד / חולצה',
  footprints: 'נעליים',
  sparkles: 'ניצוצות / קסם',
  glasses: 'משקפיים',
  theater: 'תחפושת',
  wand: 'שרביט / קסמים',
  gem: 'יהלום / נדיר',
  shield: 'מגן / שריון',
  sword: 'חרב / קרב',
  star: 'כוכב / מיוחד',
  flame: 'אש',
  heart: 'לב',
  palette: 'צבע',
  eye: 'עין',
  smile: 'הבעה',
  paw: 'חיה / מפלצת',
  bag: 'תיק / אביזר',
  package: 'חבילה / אוסף',
  tag: 'תגית כללית',
};

export const VALID_CATEGORY_ICON_SET = new Set<string>(CATEGORY_ICON_KEYS);

export const DEFAULT_ITEM_CATEGORIES: ItemCategoryDef[] = [
  // חולצות ובגדים (shirts)
  { id: 'shirt', label: 'חולצה', icon: 'shirt', parentTab: 'shirts', defaultSlot: 'shirt', sortOrder: 0, isBuiltIn: true },
  { id: 'outfit', label: 'חליפה / גלימה', icon: 'shield', parentTab: 'shirts', defaultSlot: 'outfit', sortOrder: 1, isBuiltIn: true },
  // כובעים (hats)
  { id: 'hat', label: 'כובע', icon: 'crown', parentTab: 'hats', defaultSlot: 'hat', sortOrder: 0, isBuiltIn: true },
  // משקפיים (glasses)
  { id: 'glasses', label: 'משקפיים', icon: 'glasses', parentTab: 'glasses', defaultSlot: 'glasses', sortOrder: 0, isBuiltIn: true },
  // תיקים ואביזרים (bags)
  { id: 'accessory', label: 'אביזר', icon: 'bag', parentTab: 'bags', defaultSlot: 'accessory', sortOrder: 0, isBuiltIn: true },
  { id: 'pants', label: 'מכנסיים', icon: 'tag', parentTab: 'bags', defaultSlot: 'pants', sortOrder: 1, isBuiltIn: true },
  { id: 'shoes', label: 'נעליים', icon: 'footprints', parentTab: 'bags', defaultSlot: 'shoes', sortOrder: 2, isBuiltIn: true },
  // פריטים מיוחדים (special)
  { id: 'costume', label: 'תחפושת', icon: 'theater', parentTab: 'special', defaultSlot: 'costume', sortOrder: 0, isBuiltIn: true },
  // עיצוב דמות ומפלצת (avatar — non-wardrobe slots)
  { id: 'species', label: 'מפלצת (גזע)', icon: 'paw', parentTab: 'avatar', defaultSlot: 'species', sortOrder: 0, isBuiltIn: true },
  { id: 'color', label: 'צבע גוף', icon: 'palette', parentTab: 'avatar', defaultSlot: 'color', sortOrder: 1, isBuiltIn: true },
  { id: 'eyeColor', label: 'צבע עיניים', icon: 'gem', parentTab: 'avatar', defaultSlot: 'eyeColor', sortOrder: 2, isBuiltIn: true },
  { id: 'eyes', label: 'סוג עיניים', icon: 'eye', parentTab: 'avatar', defaultSlot: 'eyes', sortOrder: 3, isBuiltIn: true },
  { id: 'expression', label: 'הבעת פנים', icon: 'smile', parentTab: 'avatar', defaultSlot: 'expression', sortOrder: 4, isBuiltIn: true },
];

export const BUILT_IN_CATEGORY_IDS = new Set<string>(
  DEFAULT_ITEM_CATEGORIES.map((c) => c.id),
);

export const DEFAULT_ITEM_CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  DEFAULT_ITEM_CATEGORIES.map((c) => [c.id, c.label]),
);

export function sanitizeCategoryIcon(raw: unknown): CategoryIconKey {
  if (typeof raw === 'string' && VALID_CATEGORY_ICON_SET.has(raw)) {
    return raw as CategoryIconKey;
  }
  return 'sparkles';
}

export function sanitizeCategoryLabel(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 40);
}

export function sanitizeCategoryId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function generateCategoryId(label: string, existingIds: Set<string>): string {
  const ascii = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const base = ascii.length >= 2 ? `cat_${ascii}` : `cat_${Date.now().toString(36)}`;
  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}_${counter}`)) {
    counter += 1;
  }
  return `${base}_${counter}`;
}

export function normalizeItemCategories(raw: unknown): ItemCategoryDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_ITEM_CATEGORIES.map((c) => ({ ...c }));
  }
  const seen = new Set<string>();
  const normalized: ItemCategoryDef[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' ? obj.id.trim() : '';
    if (!rawId || seen.has(rawId)) continue;
    const id = BUILT_IN_CATEGORY_IDS.has(rawId) ? rawId : sanitizeCategoryId(rawId);
    if (!id || seen.has(id)) continue;
    const label = sanitizeCategoryLabel(obj.label) || DEFAULT_ITEM_CATEGORY_LABEL_MAP[id] || id;
    const sortOrder = Number.isFinite(Number(obj.sortOrder)) ? Number(obj.sortOrder) : i;
    const inferredTab = inferParentTabForSlot(id);
    const parentTab = sanitizeAdminCategoryTab(obj.parentTab, inferredTab);
    const rawDefaultSlot = typeof obj.defaultSlot === 'string' ? obj.defaultSlot.trim() : '';
    const defaultSlot = rawDefaultSlot || (BUILT_IN_CATEGORY_IDS.has(id) ? id : getDefaultSlotForTab(parentTab));
    seen.add(id);
    normalized.push({
      id,
      label,
      icon: sanitizeCategoryIcon(obj.icon),
      parentTab,
      defaultSlot,
      sortOrder,
      isBuiltIn: BUILT_IN_CATEGORY_IDS.has(id) || Boolean(obj.isBuiltIn),
      itemCount: Number.isFinite(Number(obj.itemCount)) ? Math.max(0, Number(obj.itemCount)) : undefined,
      createdAt: Number.isFinite(Number(obj.createdAt)) ? Number(obj.createdAt) : undefined,
      updatedAt: Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : undefined,
    });
  }
  if (normalized.length === 0) {
    return DEFAULT_ITEM_CATEGORIES.map((c) => ({ ...c }));
  }
  normalized.sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, 'he'));
  return normalized;
}

export function getCategoriesForTab(
  categories: ItemCategoryDef[],
  tab: AdminCategoryTabId,
): ItemCategoryDef[] {
  return categories
    .filter((c) => c.parentTab === tab)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, 'he'));
}
