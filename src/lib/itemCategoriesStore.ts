import { useSyncExternalStore } from 'react';
import {
  DEFAULT_ITEM_CATEGORIES,
  DEFAULT_ITEM_CATEGORY_LABEL_MAP,
  getCategoriesForTab,
  normalizeItemCategories,
  type ItemCategoryDef,
} from './itemCategories';
import type { AdminCategoryTabId } from './wardrobeTabs';

let categoriesState: ItemCategoryDef[] = DEFAULT_ITEM_CATEGORIES.map((c) => ({ ...c }));
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getItemCategories(): ItemCategoryDef[] {
  return categoriesState;
}

export function setItemCategories(next: unknown): void {
  categoriesState = normalizeItemCategories(next);
  emit();
}

export function getItemCategoriesForTab(
  tab: AdminCategoryTabId,
  categories?: ItemCategoryDef[],
): ItemCategoryDef[] {
  return getCategoriesForTab(categories || categoriesState, tab);
}

export function getItemCategoryLabel(
  id: string,
  categories?: ItemCategoryDef[],
): string {
  const list = categories || categoriesState;
  const found = list.find((c) => c.id === id);
  if (found) return found.label;
  return DEFAULT_ITEM_CATEGORY_LABEL_MAP[id] || id;
}

export function getItemCategoryLabelMap(
  categories?: ItemCategoryDef[],
): Record<string, string> {
  const list = categories || categoriesState;
  const map: Record<string, string> = { ...DEFAULT_ITEM_CATEGORY_LABEL_MAP };
  for (const cat of list) {
    map[cat.id] = cat.label;
  }
  return map;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useItemCategories(): ItemCategoryDef[] {
  return useSyncExternalStore(subscribe, getItemCategories, getItemCategories);
}

export function useItemCategoriesForTab(tab: AdminCategoryTabId): ItemCategoryDef[] {
  const all = useItemCategories();
  return getCategoriesForTab(all, tab);
}
