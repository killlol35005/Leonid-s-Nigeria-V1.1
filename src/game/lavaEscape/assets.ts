import type { PlatformKind } from './types';

export interface SpriteMeta {
  url: string;
  aspect: number; // width / height
  /** Vertical fraction inside the sprite where the flat rock landing surface sits (0 = top, 1 = bottom). */
  surfaceYFrac?: number;
}

export const LAVA_ESCAPE_ASSETS = {
  titleBg: '/assets/lava_escape/title_bg.jpg',
  shaftBg: '/assets/lava_escape/shaft_bg.jpg',
  lavaWave: '/assets/lava_escape/lava_wave.png',
  portalBadge: '/assets/lava_escape/portal_badge.png',
  platSolid: '/assets/lava_escape/plat_solid.png',
  platCrumble: '/assets/lava_escape/plat_crumble.png',
  platMoving: '/assets/lava_escape/plat_moving.png',
  platMagma: '/assets/lava_escape/plat_magma.png',
  platBounce: '/assets/lava_escape/plat_bounce.png',
  platVanish: '/assets/lava_escape/plat_vanish.png',
  hazardBoulder: '/assets/lava_escape/hazard_boulder.png',
  hazardFire: '/assets/lava_escape/hazard_fire.png',
  pickupGem: '/assets/lava_escape/pickup_gem.png',
  pickupShield: '/assets/lava_escape/pickup_shield.png',
} as const;

export const PLATFORM_SPRITE_META: Record<PlatformKind, SpriteMeta> = {
  solid: { url: LAVA_ESCAPE_ASSETS.platSolid, aspect: 407 / 182, surfaceYFrac: 0.2 },
  crumble: { url: LAVA_ESCAPE_ASSETS.platCrumble, aspect: 376 / 218, surfaceYFrac: 0.18 },
  moving: { url: LAVA_ESCAPE_ASSETS.platMoving, aspect: 419 / 147, surfaceYFrac: 0.24 },
  magma: { url: LAVA_ESCAPE_ASSETS.platMagma, aspect: 371 / 225, surfaceYFrac: 0.44 },
  bounce: { url: LAVA_ESCAPE_ASSETS.platBounce, aspect: 373 / 212, surfaceYFrac: 0.48 },
  vanish: { url: LAVA_ESCAPE_ASSETS.platVanish, aspect: 359 / 256, surfaceYFrac: 0.45 },
};

export interface LoadedLavaEscapeImages {
  shaftBg: HTMLImageElement | null;
  lavaWave: HTMLImageElement | null;
  platforms: Record<PlatformKind, HTMLImageElement | null>;
  boulder: HTMLImageElement | null;
  fire: HTMLImageElement | null;
  gem: HTMLImageElement | null;
  shield: HTMLImageElement | null;
}

let cachedImages: LoadedLavaEscapeImages | null = null;
let preloadPromise: Promise<LoadedLavaEscapeImages> | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function getCachedLavaEscapeImages(): LoadedLavaEscapeImages {
  if (!cachedImages) {
    cachedImages = {
      shaftBg: null,
      lavaWave: null,
      platforms: {
        solid: null,
        crumble: null,
        moving: null,
        magma: null,
        bounce: null,
        vanish: null,
      },
      boulder: null,
      fire: null,
      gem: null,
      shield: null,
    };
  }
  return cachedImages;
}

export function preloadLavaEscapeAssets(): Promise<LoadedLavaEscapeImages> {
  if (preloadPromise) return preloadPromise;
  preloadPromise = (async () => {
    const [
      shaftBg,
      lavaWave,
      solid,
      crumble,
      moving,
      magma,
      bounce,
      vanish,
      boulder,
      fire,
      gem,
      shield,
    ] = await Promise.all([
      loadImage(LAVA_ESCAPE_ASSETS.shaftBg),
      loadImage(LAVA_ESCAPE_ASSETS.lavaWave),
      loadImage(LAVA_ESCAPE_ASSETS.platSolid),
      loadImage(LAVA_ESCAPE_ASSETS.platCrumble),
      loadImage(LAVA_ESCAPE_ASSETS.platMoving),
      loadImage(LAVA_ESCAPE_ASSETS.platMagma),
      loadImage(LAVA_ESCAPE_ASSETS.platBounce),
      loadImage(LAVA_ESCAPE_ASSETS.platVanish),
      loadImage(LAVA_ESCAPE_ASSETS.hazardBoulder),
      loadImage(LAVA_ESCAPE_ASSETS.hazardFire),
      loadImage(LAVA_ESCAPE_ASSETS.pickupGem),
      loadImage(LAVA_ESCAPE_ASSETS.pickupShield),
    ]);

    cachedImages = {
      shaftBg,
      lavaWave,
      platforms: { solid, crumble, moving, magma, bounce, vanish },
      boulder,
      fire,
      gem,
      shield,
    };
    return cachedImages;
  })();
  return preloadPromise;
}
