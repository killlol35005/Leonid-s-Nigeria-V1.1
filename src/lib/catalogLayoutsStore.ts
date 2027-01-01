import { useSyncExternalStore } from 'react';
import {
  cloneCatalogLayouts,
  DEFAULT_CATALOG_LAYOUTS,
  normalizeCatalogLayouts,
  type CatalogLayoutsConfig,
} from './catalogLayouts';

let layoutsState: CatalogLayoutsConfig = cloneCatalogLayouts(DEFAULT_CATALOG_LAYOUTS);
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getCatalogLayouts(): CatalogLayoutsConfig {
  return layoutsState;
}

export function setCatalogLayouts(next: unknown): void {
  layoutsState = normalizeCatalogLayouts(next);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCatalogLayouts(): CatalogLayoutsConfig {
  return useSyncExternalStore(subscribe, getCatalogLayouts, getCatalogLayouts);
}
