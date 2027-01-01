import type { AvatarSlot } from '../data/worldCatalog';

export interface ClothingHitResult {
  slot: AvatarSlot;
  itemId: string;
}

type AlphaCacheEntry =
  | { status: 'loading' }
  | { status: 'tainted' }
  | {
      status: 'ready';
      width: number;
      height: number;
      natWidth: number;
      natHeight: number;
      alpha: Uint8Array;
    };

const MAX_CACHE_DIM = 160;
const ALPHA_THRESHOLD = 24;
const alphaCache = new Map<string, AlphaCacheEntry>();

function computeAlphaEntry(img: HTMLImageElement, src: string): AlphaCacheEntry {
  const natWidth = img.naturalWidth || 1;
  const natHeight = img.naturalHeight || 1;
  const scale = Math.min(1, MAX_CACHE_DIM / Math.max(natWidth, natHeight));
  const width = Math.max(1, Math.round(natWidth * scale));
  const height = Math.max(1, Math.round(natHeight * scale));

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      const tainted: AlphaCacheEntry = { status: 'tainted' };
      alphaCache.set(src, tainted);
      return tainted;
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = data[i * 4 + 3];
    }
    const ready: AlphaCacheEntry = { status: 'ready', width, height, natWidth, natHeight, alpha };
    alphaCache.set(src, ready);
    return ready;
  } catch {
    const tainted: AlphaCacheEntry = { status: 'tainted' };
    alphaCache.set(src, tainted);
    return tainted;
  }
}

function loadAlphaEntry(src: string, existingImg?: HTMLImageElement | null): AlphaCacheEntry {
  const existing = alphaCache.get(src);
  if (existing && existing.status !== 'loading') return existing;

  if (existingImg && existingImg.complete && existingImg.naturalWidth > 0) {
    return computeAlphaEntry(existingImg, src);
  }

  if (existing) return existing;

  const entry: AlphaCacheEntry = { status: 'loading' };
  alphaCache.set(src, entry);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    computeAlphaEntry(img, src);
  };
  img.onerror = () => {
    alphaCache.set(src, { status: 'tainted' });
  };
  img.src = src;

  return entry;
}

function getSvgImageSrc(el: SVGImageElement): string {
  return el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
}

function isOpaqueSvgImageAtPoint(el: SVGImageElement, clientX: number, clientY: number): boolean {
  const src = getSvgImageSrc(el);
  if (!src) return false;
  const ctm = el.getScreenCTM();
  if (!ctm) return false;

  let localPt: DOMPoint;
  try {
    localPt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  } catch {
    return false;
  }

  const x = Number(el.getAttribute('x') || 0);
  const y = Number(el.getAttribute('y') || 0);
  const w = Number(el.getAttribute('width') || 0);
  const h = Number(el.getAttribute('height') || 0);
  if (w <= 0 || h <= 0) return false;

  const lx = localPt.x - x;
  const ly = localPt.y - y;
  if (lx < 0 || ly < 0 || lx > w || ly > h) return false;

  const entry = loadAlphaEntry(src);
  if (entry.status !== 'ready') {
    return entry.status === 'tainted';
  }

  // Matches preserveAspectRatio="xMidYMid meet"
  const fitScale = Math.min(w / entry.natWidth, h / entry.natHeight);
  const drawW = entry.natWidth * fitScale;
  const drawH = entry.natHeight * fitScale;
  const offsetX = (w - drawW) / 2;
  const offsetY = (h - drawH) / 2;

  const u = (lx - offsetX) / drawW;
  const v = (ly - offsetY) / drawH;
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;

  const px = Math.min(entry.width - 1, Math.max(0, Math.floor(u * entry.width)));
  const py = Math.min(entry.height - 1, Math.max(0, Math.floor(v * entry.height)));
  return entry.alpha[py * entry.width + px] >= ALPHA_THRESHOLD;
}

function isOpaqueHtmlImageAtPoint(el: HTMLImageElement, clientX: number, clientY: number): boolean {
  const src = el.getAttribute('src') || el.currentSrc || '';
  if (!src) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;

  const rawX = clientX - rect.left;
  const rawY = clientY - rect.top;
  if (rawX < 0 || rawY < 0 || rawX > rect.width || rawY > rect.height) return false;

  const entry = loadAlphaEntry(src, el);
  if (entry.status !== 'ready') {
    // Wait until loaded rather than wrongly blocking clicks through transparent margins
    return false;
  }

  // Matches object-contain object-bottom, accounting for parent scaleX(-1)
  const isFlipped = el.getAttribute('data-flipped') === 'true';
  const relX = isFlipped ? rect.width - rawX : rawX;
  const fitScale = Math.min(rect.width / entry.natWidth, rect.height / entry.natHeight);
  const drawW = entry.natWidth * fitScale;
  const drawH = entry.natHeight * fitScale;
  const offsetX = (rect.width - drawW) / 2;
  const offsetY = rect.height - drawH;

  const u = (relX - offsetX) / drawW;
  const v = (rawY - offsetY) / drawH;
  if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;

  const px = Math.min(entry.width - 1, Math.max(0, Math.floor(u * entry.width)));
  const py = Math.min(entry.height - 1, Math.max(0, Math.floor(v * entry.height)));
  return entry.alpha[py * entry.width + px] >= ALPHA_THRESHOLD;
}

/** Preloads image alpha masks for all visible clothing PNGs and base monster PNGs inside the avatar root. */
export function preloadAvatarHitImages(avatarRoot: HTMLElement | null): void {
  if (!avatarRoot) return;
  avatarRoot.querySelectorAll('image[data-clothing-id]').forEach((node) => {
    const src = getSvgImageSrc(node as SVGImageElement);
    if (src) loadAlphaEntry(src);
  });
  avatarRoot.querySelectorAll('img[data-avatar-body="true"]').forEach((node) => {
    const imgEl = node as HTMLImageElement;
    const src = imgEl.getAttribute('src') || '';
    if (src) loadAlphaEntry(src, imgEl);
  });
}

/**
 * Performs exact top-down visual hit-testing inside the self player card avatar.
 * - Transparent pixels in custom clothing PNGs pass through to the layer beneath.
 * - Opaque pixels / painted SVG shapes of the monster body block clicks from reaching back-layer clothing.
 * - Returns the exact top-most removable clothing item hit, or null.
 */
export function hitTestAvatarClothing(
  avatarRoot: HTMLElement | null,
  clientX: number,
  clientY: number,
): ClothingHitResult | null {
  if (!avatarRoot || typeof document.elementsFromPoint !== 'function') return null;

  const stack = document.elementsFromPoint(clientX, clientY);
  for (const el of stack) {
    if (!avatarRoot.contains(el)) continue;

    // 1. Custom PNG clothing (<image data-clothing-id=...>)
    if (el instanceof SVGImageElement) {
      const itemId = el.getAttribute('data-clothing-id');
      const slot = el.getAttribute('data-clothing-slot') as AvatarSlot | null;
      if (itemId && slot && !itemId.endsWith('_none')) {
        if (isOpaqueSvgImageAtPoint(el, clientX, clientY)) {
          return { slot, itemId };
        }
        // Transparent pixel inside PNG padding — keep searching underneath!
        continue;
      }
    }

    // 2. Base monster PNG (<img data-avatar-body="true">) — stops hits to back-layer clothing behind opaque body
    if (el instanceof HTMLImageElement && el.getAttribute('data-avatar-body') === 'true') {
      if (isOpaqueHtmlImageAtPoint(el, clientX, clientY)) {
        return null;
      }
      continue;
    }

    // 3. SVG vector clothing node or its child shape
    const clothingNode = el.closest('[data-clothing-id]');
    if (clothingNode && avatarRoot.contains(clothingNode)) {
      if (clothingNode instanceof SVGImageElement) {
        continue;
      }
      const itemId = clothingNode.getAttribute('data-clothing-id');
      const slot = clothingNode.getAttribute('data-clothing-slot') as AvatarSlot | null;
      if (itemId && slot && !itemId.endsWith('_none')) {
        return { slot, itemId };
      }
    }

    // 4. Procedural SVG monster body — blocks clicks from hitting back-layer clothing behind the body
    const bodyNode = el.closest('[data-avatar-body="true"]');
    if (bodyNode && avatarRoot.contains(bodyNode) && !(bodyNode instanceof HTMLImageElement)) {
      return null;
    }
  }

  return null;
}

/** Updates subtle hover highlight directly on matching clothing nodes without React re-renders. */
export function setAvatarClothingHoverHighlight(avatarRoot: HTMLElement | null, itemId: string | null): void {
  if (!avatarRoot) return;
  avatarRoot.querySelectorAll('[data-clothing-hover="true"]').forEach((node) => {
    node.removeAttribute('data-clothing-hover');
  });
  if (!itemId) return;
  avatarRoot.querySelectorAll('[data-clothing-id]').forEach((node) => {
    if (node.getAttribute('data-clothing-id') === itemId) {
      node.setAttribute('data-clothing-hover', 'true');
    }
  });
}
