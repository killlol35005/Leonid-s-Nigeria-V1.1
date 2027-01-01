import type { ArenaWeaponDef, WeaponId } from './types';

/**
 * Extensible declarative weapon registry for "אלוף הזירה" Platform Fighter.
 * To add any new weapon in the future: add an entry to ARENA_WEAPONS, add its WeaponId,
 * and add its illustrated renderer branch inside drawArenaWeapon().
 */
export const ARENA_WEAPONS: Record<WeaponId, ArenaWeaponDef> = {
  unarmed: {
    id: 'unarmed',
    name: 'אגרופנים',
    shortLabel: 'ללא נשק',
    description: 'מכות מהירות וקומבואים זריזים',
    accentColor: '#E2E8F0',
    glowColor: 'rgba(226, 232, 240, 0.72)',
    swingColor: '#F8FAFC',
    slashStyle: 'flurry',
    light: {
      damage: 8,
      baseKnockback: 260,
      knockbackScaling: 2.3,
      launchAngleDeg: 32,
      reachX: 78,
      reachY: 64,
      offsetX: 52,
      offsetY: -86,
      startup: 0.07,
      active: 0.09,
      recovery: 0.14,
      lungeX: 165,
      lungeY: 0,
    },
    sideLight: {
      damage: 11,
      baseKnockback: 340,
      knockbackScaling: 3.1,
      launchAngleDeg: 24,
      reachX: 90,
      reachY: 66,
      offsetX: 60,
      offsetY: -84,
      startup: 0.09,
      active: 0.1,
      recovery: 0.18,
      lungeX: 280,
      lungeY: 0,
    },
    downLight: {
      damage: 9,
      baseKnockback: 310,
      knockbackScaling: 2.2,
      launchAngleDeg: 76,
      reachX: 84,
      reachY: 56,
      offsetX: 54,
      offsetY: -44,
      startup: 0.08,
      active: 0.09,
      recovery: 0.16,
      lungeX: 220,
      lungeY: 0,
    },
    airLight: {
      damage: 10,
      baseKnockback: 330,
      knockbackScaling: 2.8,
      launchAngleDeg: 40,
      reachX: 84,
      reachY: 74,
      offsetX: 46,
      offsetY: -86,
      startup: 0.07,
      active: 0.11,
      recovery: 0.15,
      lungeX: 120,
      lungeY: -90,
    },
    downAir: {
      damage: 12,
      baseKnockback: 390,
      knockbackScaling: 3.6,
      launchAngleDeg: -72,
      reachX: 74,
      reachY: 82,
      offsetX: 20,
      offsetY: -22,
      startup: 0.1,
      active: 0.12,
      recovery: 0.2,
      lungeX: 60,
      lungeY: 280,
    },
    special: {
      kind: 'hero_sig',
      chargeTime: 0.22,
      damage: 22,
      baseKnockback: 540,
      knockbackScaling: 5.2,
      launchAngleDeg: 30,
      reachX: 124,
      reachY: 96,
      offsetX: 74,
      offsetY: -88,
      startup: 0.22,
      active: 0.22,
      recovery: 0.26,
      lungeX: 540,
      lungeY: -140,
    },
  },
  sword: {
    id: 'sword',
    name: 'חרב השמש',
    shortLabel: 'חרב',
    description: 'חיתוכים חדים, מהירות וקומבואים באוויר',
    accentColor: '#FBBF24',
    glowColor: 'rgba(251, 191, 36, 0.78)',
    swingColor: '#FEF08A',
    slashStyle: 'arc',
    light: {
      damage: 10,
      baseKnockback: 300,
      knockbackScaling: 2.7,
      launchAngleDeg: 34,
      reachX: 108,
      reachY: 82,
      offsetX: 70,
      offsetY: -88,
      startup: 0.08,
      active: 0.1,
      recovery: 0.14,
      lungeX: 220,
      lungeY: 0,
    },
    sideLight: {
      damage: 13,
      baseKnockback: 390,
      knockbackScaling: 3.6,
      launchAngleDeg: 22,
      reachX: 126,
      reachY: 80,
      offsetX: 84,
      offsetY: -88,
      startup: 0.09,
      active: 0.11,
      recovery: 0.19,
      lungeX: 390,
      lungeY: 0,
    },
    downLight: {
      damage: 11,
      baseKnockback: 360,
      knockbackScaling: 2.5,
      launchAngleDeg: 78,
      reachX: 118,
      reachY: 60,
      offsetX: 78,
      offsetY: -44,
      startup: 0.08,
      active: 0.1,
      recovery: 0.17,
      lungeX: 260,
      lungeY: 0,
    },
    airLight: {
      damage: 12,
      baseKnockback: 370,
      knockbackScaling: 3.3,
      launchAngleDeg: 42,
      reachX: 114,
      reachY: 94,
      offsetX: 60,
      offsetY: -94,
      startup: 0.07,
      active: 0.12,
      recovery: 0.16,
      lungeX: 140,
      lungeY: -110,
    },
    downAir: {
      damage: 15,
      baseKnockback: 450,
      knockbackScaling: 4.1,
      launchAngleDeg: -75,
      reachX: 82,
      reachY: 102,
      offsetX: 16,
      offsetY: -12,
      startup: 0.1,
      active: 0.13,
      recovery: 0.21,
      lungeX: 40,
      lungeY: 360,
    },
    special: {
      kind: 'slash_dash',
      chargeTime: 0.2,
      damage: 25,
      baseKnockback: 600,
      knockbackScaling: 5.8,
      launchAngleDeg: 26,
      reachX: 158,
      reachY: 108,
      offsetX: 98,
      offsetY: -90,
      startup: 0.2,
      active: 0.24,
      recovery: 0.26,
      lungeX: 680,
      lungeY: -80,
    },
  },
  hammer: {
    id: 'hammer',
    name: 'פטיש הטיטאן',
    shortLabel: 'פטיש',
    description: 'מכות כבדות והעפה אדירה מחוץ לזירה',
    accentColor: '#F97316',
    glowColor: 'rgba(249, 115, 22, 0.82)',
    swingColor: '#FDBA74',
    slashStyle: 'heavy_slam',
    light: {
      damage: 15,
      baseKnockback: 420,
      knockbackScaling: 4.2,
      launchAngleDeg: 38,
      reachX: 118,
      reachY: 96,
      offsetX: 74,
      offsetY: -92,
      startup: 0.14,
      active: 0.13,
      recovery: 0.25,
      lungeX: 185,
      lungeY: 0,
    },
    sideLight: {
      damage: 18,
      baseKnockback: 510,
      knockbackScaling: 4.9,
      launchAngleDeg: 25,
      reachX: 132,
      reachY: 94,
      offsetX: 86,
      offsetY: -84,
      startup: 0.16,
      active: 0.13,
      recovery: 0.28,
      lungeX: 300,
      lungeY: 0,
    },
    downLight: {
      damage: 16,
      baseKnockback: 470,
      knockbackScaling: 3.4,
      launchAngleDeg: 84,
      reachX: 128,
      reachY: 70,
      offsetX: 80,
      offsetY: -40,
      startup: 0.15,
      active: 0.12,
      recovery: 0.26,
      lungeX: 150,
      lungeY: 0,
    },
    airLight: {
      damage: 16,
      baseKnockback: 460,
      knockbackScaling: 4.4,
      launchAngleDeg: 52,
      reachX: 120,
      reachY: 102,
      offsetX: 60,
      offsetY: -100,
      startup: 0.13,
      active: 0.14,
      recovery: 0.24,
      lungeX: 110,
      lungeY: -130,
    },
    downAir: {
      damage: 19,
      baseKnockback: 560,
      knockbackScaling: 5.1,
      launchAngleDeg: -80,
      reachX: 98,
      reachY: 108,
      offsetX: 14,
      offsetY: -8,
      startup: 0.15,
      active: 0.14,
      recovery: 0.28,
      lungeX: 25,
      lungeY: 460,
    },
    special: {
      kind: 'meteor_slam',
      chargeTime: 0.26,
      damage: 30,
      baseKnockback: 690,
      knockbackScaling: 6.4,
      launchAngleDeg: 40,
      reachX: 170,
      reachY: 120,
      offsetX: 82,
      offsetY: -76,
      startup: 0.26,
      active: 0.24,
      recovery: 0.34,
      lungeX: 340,
      lungeY: 220,
    },
  },
  spear: {
    id: 'spear',
    name: 'חנית הרוח',
    shortLabel: 'חנית',
    description: 'טווח ארוך, דקירות מהירות וסיבוב אווירי',
    accentColor: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.8)',
    swingColor: '#BAE6FD',
    slashStyle: 'thrust',
    light: {
      damage: 11,
      baseKnockback: 310,
      knockbackScaling: 2.9,
      launchAngleDeg: 28,
      reachX: 142,
      reachY: 58,
      offsetX: 94,
      offsetY: -88,
      startup: 0.09,
      active: 0.11,
      recovery: 0.17,
      lungeX: 210,
      lungeY: 0,
    },
    sideLight: {
      damage: 14,
      baseKnockback: 400,
      knockbackScaling: 3.7,
      launchAngleDeg: 20,
      reachX: 158,
      reachY: 62,
      offsetX: 108,
      offsetY: -88,
      startup: 0.1,
      active: 0.11,
      recovery: 0.2,
      lungeX: 360,
      lungeY: 0,
    },
    downLight: {
      damage: 12,
      baseKnockback: 375,
      knockbackScaling: 2.7,
      launchAngleDeg: 72,
      reachX: 140,
      reachY: 56,
      offsetX: 90,
      offsetY: -46,
      startup: 0.09,
      active: 0.1,
      recovery: 0.18,
      lungeX: 240,
      lungeY: 0,
    },
    airLight: {
      damage: 12,
      baseKnockback: 360,
      knockbackScaling: 3.4,
      launchAngleDeg: 48,
      reachX: 132,
      reachY: 112,
      offsetX: 46,
      offsetY: -98,
      startup: 0.08,
      active: 0.14,
      recovery: 0.18,
      lungeX: 90,
      lungeY: -175,
    },
    downAir: {
      damage: 14,
      baseKnockback: 440,
      knockbackScaling: 4.0,
      launchAngleDeg: -82,
      reachX: 74,
      reachY: 126,
      offsetX: 10,
      offsetY: -4,
      startup: 0.09,
      active: 0.14,
      recovery: 0.22,
      lungeX: 20,
      lungeY: 380,
    },
    special: {
      kind: 'pierce_lunge',
      chargeTime: 0.22,
      damage: 24,
      baseKnockback: 620,
      knockbackScaling: 5.9,
      launchAngleDeg: 22,
      reachX: 192,
      reachY: 78,
      offsetX: 120,
      offsetY: -90,
      startup: 0.22,
      active: 0.22,
      recovery: 0.28,
      lungeX: 700,
      lungeY: -60,
    },
  },
  gauntlets: {
    id: 'gauntlets',
    name: 'כפפות הסערה',
    shortLabel: 'כפפות',
    description: 'סערת קומבואים צפופה ואפרקאט מעיף',
    accentColor: '#A855F7',
    glowColor: 'rgba(168, 85, 247, 0.82)',
    swingColor: '#E9D5FF',
    slashStyle: 'flurry',
    light: {
      damage: 10,
      baseKnockback: 295,
      knockbackScaling: 2.8,
      launchAngleDeg: 35,
      reachX: 92,
      reachY: 74,
      offsetX: 58,
      offsetY: -86,
      startup: 0.06,
      active: 0.09,
      recovery: 0.12,
      lungeX: 260,
      lungeY: 0,
    },
    sideLight: {
      damage: 13,
      baseKnockback: 405,
      knockbackScaling: 3.8,
      launchAngleDeg: 28,
      reachX: 102,
      reachY: 76,
      offsetX: 66,
      offsetY: -84,
      startup: 0.08,
      active: 0.1,
      recovery: 0.16,
      lungeX: 430,
      lungeY: 0,
    },
    downLight: {
      damage: 11,
      baseKnockback: 380,
      knockbackScaling: 2.8,
      launchAngleDeg: 82,
      reachX: 94,
      reachY: 64,
      offsetX: 58,
      offsetY: -48,
      startup: 0.07,
      active: 0.09,
      recovery: 0.15,
      lungeX: 280,
      lungeY: -80,
    },
    airLight: {
      damage: 12,
      baseKnockback: 385,
      knockbackScaling: 3.5,
      launchAngleDeg: 45,
      reachX: 96,
      reachY: 84,
      offsetX: 52,
      offsetY: -92,
      startup: 0.06,
      active: 0.11,
      recovery: 0.14,
      lungeX: 180,
      lungeY: -155,
    },
    downAir: {
      damage: 15,
      baseKnockback: 470,
      knockbackScaling: 4.3,
      launchAngleDeg: -72,
      reachX: 84,
      reachY: 88,
      offsetX: 22,
      offsetY: -14,
      startup: 0.08,
      active: 0.12,
      recovery: 0.19,
      lungeX: 120,
      lungeY: 420,
    },
    special: {
      kind: 'uppercut_flurry',
      chargeTime: 0.18,
      damage: 24,
      baseKnockback: 615,
      knockbackScaling: 5.9,
      launchAngleDeg: 66,
      reachX: 128,
      reachY: 132,
      offsetX: 62,
      offsetY: -110,
      startup: 0.18,
      active: 0.24,
      recovery: 0.26,
      lungeX: 340,
      lungeY: -540,
    },
  },
};

export const COLLECTIBLE_WEAPON_IDS: ReadonlyArray<WeaponId> = [
  'sword',
  'hammer',
  'spear',
  'gauntlets',
];

export function getWeaponDef(id: WeaponId): ArenaWeaponDef {
  return ARENA_WEAPONS[id] || ARENA_WEAPONS.unarmed;
}

/**
 * Hand-crafted transparent weapon sprite registry matching GAMEZONE's illustrated arena art style.
 * Pivot coordinates (gripX/gripY) are normalized within the trimmed PNG so fighters hold each weapon
 * naturally by its actual handle/cuff, while pickups rotate cleanly around their center.
 */
export interface WeaponSpriteMeta {
  url: string;
  aspect: number; // width / height of trimmed PNG
  gripX: number; // normalized X (0..1) of hand pivot
  gripY: number; // normalized Y (0..1) of hand pivot
  heldWidth: number; // logical canvas width when equipped
  dropWidth: number; // logical canvas width when floating as a pickup
}

export const WEAPON_SPRITE_META: Record<Exclude<WeaponId, 'unarmed'>, WeaponSpriteMeta> = {
  sword: {
    url: '/assets/arena/weapons/sword.png',
    aspect: 1278 / 352,
    gripX: 0.19,
    gripY: 0.5,
    heldWidth: 118,
    dropWidth: 88,
  },
  hammer: {
    url: '/assets/arena/weapons/hammer.png',
    aspect: 1257 / 620,
    gripX: 0.25,
    gripY: 0.5,
    heldWidth: 124,
    dropWidth: 86,
  },
  spear: {
    url: '/assets/arena/weapons/spear.png',
    aspect: 1222 / 246,
    gripX: 0.29,
    gripY: 0.43,
    heldWidth: 146,
    dropWidth: 102,
  },
  gauntlets: {
    url: '/assets/arena/weapons/gauntlets.png',
    aspect: 1023 / 485,
    gripX: 0.19,
    gripY: 0.5,
    heldWidth: 74,
    dropWidth: 64,
  },
};

const weaponSpriteCache = new Map<string, HTMLImageElement>();

export function getWeaponSpriteUrl(weaponId: WeaponId): string | null {
  if (weaponId === 'unarmed') return null;
  return WEAPON_SPRITE_META[weaponId]?.url ?? null;
}

export function ensureWeaponSpriteLoaded(weaponId: WeaponId): HTMLImageElement | null {
  if (weaponId === 'unarmed' || typeof Image === 'undefined') return null;
  const meta = WEAPON_SPRITE_META[weaponId];
  if (!meta) return null;
  const cached = weaponSpriteCache.get(meta.url);
  if (cached) return cached;
  const img = new Image();
  img.src = meta.url;
  weaponSpriteCache.set(meta.url, img);
  return img;
}

export function preloadArenaWeaponSprites(): void {
  for (const id of COLLECTIBLE_WEAPON_IDS) {
    ensureWeaponSpriteLoaded(id);
  }
}

/**
 * Renders an illustrated weapon sprite on the 2D canvas.
 * - When `centered` is false (default): anchored at the fighter's grip pivot (0,0).
 * - When `centered` is true: centered at (0,0) for smooth floating/rotating pickup drops.
 */
export function drawArenaWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  scale = 1,
  glowTime = 0,
  options?: {
    centered?: boolean;
    pickupBoost?: number; // 0..1 brief pop/glow right after pickup
  },
): void {
  if (weaponId === 'unarmed') return;
  const def = getWeaponDef(weaponId);
  const meta = WEAPON_SPRITE_META[weaponId];
  if (!meta) return;

  const centered = Boolean(options?.centered);
  const pickupBoost = Math.max(0, Math.min(1, options?.pickupBoost ?? 0));
  const img = ensureWeaponSpriteLoaded(weaponId);

  const drawW = centered ? meta.dropWidth : meta.heldWidth;
  const drawH = drawW / meta.aspect;
  const anchorX = centered ? -drawW * 0.5 : -drawW * meta.gripX;
  const anchorY = centered ? -drawH * 0.5 : -drawH * meta.gripY;

  ctx.save();
  const dynamicScale = scale * (1 + pickupBoost * 0.24);
  ctx.scale(dynamicScale, dynamicScale);

  if (img && img.complete && img.naturalWidth > 0) {
    // Crisp soft contact shadow / subtle energy aura matching weapon personality
    const auraPulse = 0.28 + Math.sin(glowTime * 4.5) * 0.14;
    if (centered || pickupBoost > 0.05) {
      ctx.shadowColor = def.accentColor;
      ctx.shadowBlur = centered ? 14 + auraPulse * 14 : 22 * pickupBoost;
    } else {
      ctx.shadowColor = 'rgba(10, 14, 24, 0.55)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
    }

    ctx.drawImage(img, anchorX, anchorY, drawW, drawH);

    // Subtle animated specular glint travelling along blade/head when held or picked up
    if (pickupBoost > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = pickupBoost * 0.52;
      ctx.drawImage(img, anchorX, anchorY, drawW, drawH);
      ctx.restore();
    } else if (centered) {
      const shimmer = 0.12 + Math.sin(glowTime * 5.2) * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = shimmer;
      ctx.drawImage(img, anchorX, anchorY, drawW, drawH);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Fallback silhouette while PNG loads for the very first frame
  ctx.shadowColor = def.accentColor;
  ctx.shadowBlur = 10;
  ctx.fillStyle = def.accentColor;
  ctx.strokeStyle = '#1C130C';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(anchorX, anchorY + drawH * 0.25, drawW, drawH * 0.5, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
