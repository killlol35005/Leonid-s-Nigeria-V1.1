import type { ArenaPlatform, ArenaStageDef } from './types';

/**
 * Declarative registry of unique illustrated Platform Fighter stages for "אלוף הזירה".
 * Adding a new stage requires only one entry here with its backdrop URL, platform layout,
 * blast zones, spawn points, and visual style palette.
 */
export const ARENA_STAGES: ReadonlyArray<ArenaStageDef> = [
  {
    id: 'sky_sanctum',
    name: 'מקדש השמיים',
    subtitle: 'זירה מאוזנת · 3 פלטפורמות',
    bgUrl: '/src/assets/images/arena_sky_sanctum_1798743501977.jpg',
    platforms: [
      { id: 'main', x: 250, y: 505, width: 780, height: 76, solid: true, variant: 'main' },
      { id: 'left', x: 310, y: 365, width: 195, height: 24, solid: false, variant: 'floating' },
      { id: 'right', x: 775, y: 365, width: 195, height: 24, solid: false, variant: 'floating' },
      { id: 'top', x: 545, y: 245, width: 190, height: 24, solid: false, variant: 'floating' },
    ],
    blastLeft: -250,
    blastRight: 1530,
    blastTop: -240,
    blastBottom: 940,
    playerSpawn: { x: 430, y: 505 },
    opponentSpawn: { x: 850, y: 505 },
    weaponDropXs: [410, 640, 870],
    ambientType: 'clouds',
    theme: {
      topColor: '#F5EFE2',
      midColor: '#D6C7A9',
      bottomColor: '#7C6D56',
      trimColor: '#E5B24C',
      glowColor: '#38BDF8',
      inkColor: '#2B2118',
      bannerColor: '#0E7490',
      bannerAccent: '#FDE047',
    },
  },
  {
    id: 'volcano_citadel',
    name: 'מבצר הר הגעש',
    subtitle: 'זירה מהירה ואגרסיבית · פלטפורמות מדורגות',
    bgUrl: '/src/assets/images/arena_volcano_citadel_1798743503699.jpg',
    platforms: [
      { id: 'main_center', x: 295, y: 515, width: 690, height: 78, solid: true, variant: 'main' },
      { id: 'low_left', x: 135, y: 405, width: 175, height: 24, solid: false, variant: 'bridge' },
      { id: 'low_right', x: 970, y: 405, width: 175, height: 24, solid: false, variant: 'bridge' },
      { id: 'mid_high', x: 505, y: 315, width: 270, height: 24, solid: false, variant: 'floating' },
    ],
    blastLeft: -240,
    blastRight: 1520,
    blastTop: -230,
    blastBottom: 920,
    playerSpawn: { x: 455, y: 515 },
    opponentSpawn: { x: 825, y: 515 },
    weaponDropXs: [220, 640, 1055],
    ambientType: 'embers',
    theme: {
      topColor: '#6F5852',
      midColor: '#413230',
      bottomColor: '#221717',
      trimColor: '#F97316',
      glowColor: '#FB923C',
      inkColor: '#140C0B',
      bannerColor: '#991B1B',
      bannerAccent: '#FDBA74',
    },
  },
  {
    id: 'crystal_peaks',
    name: 'פסגות הבדולח',
    subtitle: 'זירה אנכית · קרבות אוויר',
    bgUrl: '/src/assets/images/arena_crystal_peaks_1798743503575.jpg',
    platforms: [
      { id: 'island_l', x: 220, y: 500, width: 340, height: 68, solid: true, variant: 'crystal' },
      { id: 'island_r', x: 720, y: 500, width: 340, height: 68, solid: true, variant: 'crystal' },
      { id: 'center_bridge', x: 530, y: 405, width: 220, height: 22, solid: false, variant: 'bridge' },
      { id: 'top_l', x: 265, y: 278, width: 175, height: 22, solid: false, variant: 'crystal' },
      { id: 'top_r', x: 840, y: 278, width: 175, height: 22, solid: false, variant: 'crystal' },
    ],
    blastLeft: -250,
    blastRight: 1530,
    blastTop: -245,
    blastBottom: 930,
    playerSpawn: { x: 390, y: 500 },
    opponentSpawn: { x: 890, y: 500 },
    weaponDropXs: [350, 640, 930],
    ambientType: 'snow',
    theme: {
      topColor: '#EAF8FF',
      midColor: '#9ED6EE',
      bottomColor: '#3E6B89',
      trimColor: '#22D3EE',
      glowColor: '#67E8F9',
      inkColor: '#163042',
      bannerColor: '#0369A1',
      bannerAccent: '#A5F3FC',
    },
  },
  {
    id: 'tournament_stadium',
    name: 'אצטדיון הטורניר',
    subtitle: 'זירת הגמר הקלאסית · במה רחבה',
    bgUrl: '/src/assets/images/tournament_arena_sky_stadium_1798462222339.jpg',
    platforms: [
      { id: 'main', x: 205, y: 525, width: 870, height: 74, solid: true, variant: 'main' },
      { id: 'left', x: 275, y: 378, width: 210, height: 24, solid: false, variant: 'floating' },
      { id: 'right', x: 795, y: 378, width: 210, height: 24, solid: false, variant: 'floating' },
    ],
    blastLeft: -250,
    blastRight: 1530,
    blastTop: -240,
    blastBottom: 940,
    playerSpawn: { x: 405, y: 525 },
    opponentSpawn: { x: 875, y: 525 },
    weaponDropXs: [380, 640, 900],
    ambientType: 'gold',
    theme: {
      topColor: '#E8D6B3',
      midColor: '#B59B72',
      bottomColor: '#5C4A33',
      trimColor: '#F59E0B',
      glowColor: '#FDE047',
      inkColor: '#291D10',
      bannerColor: '#7C2D12',
      bannerAccent: '#FDE047',
    },
  },
];

export const ARENA_STAGE_MAP: Record<string, ArenaStageDef> = Object.fromEntries(
  ARENA_STAGES.map((s) => [s.id, s]),
);

export function getStageById(id: string): ArenaStageDef {
  return ARENA_STAGE_MAP[id] || ARENA_STAGES[0];
}

interface PlatformSpriteSet {
  mainUrl: string;
  ledgeUrl: string;
}

const PLATFORM_SPRITE_SETS: Record<string, PlatformSpriteSet> = {
  sky_sanctum: {
    mainUrl: '/assets/arena/platforms/main_sky.png',
    ledgeUrl: '/assets/arena/platforms/ledge_sky.png',
  },
  volcano_citadel: {
    mainUrl: '/assets/arena/platforms/main_volcano.png',
    ledgeUrl: '/assets/arena/platforms/ledge_volcano.png',
  },
  crystal_peaks: {
    mainUrl: '/assets/arena/platforms/main_crystal.png',
    ledgeUrl: '/assets/arena/platforms/ledge_crystal.png',
  },
  tournament_stadium: {
    mainUrl: '/assets/arena/platforms/main_stadium.png',
    ledgeUrl: '/assets/arena/platforms/ledge_stadium.png',
  },
};

const platformSpriteCache = new Map<string, HTMLImageElement>();

function ensurePlatformImageLoaded(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const cached = platformSpriteCache.get(url);
  if (cached) return cached;
  const img = new Image();
  img.src = url;
  platformSpriteCache.set(url, img);
  return img;
}

export function preloadArenaPlatformSprites(): void {
  for (const set of Object.values(PLATFORM_SPRITE_SETS)) {
    ensurePlatformImageLoaded(set.mainUrl);
    ensurePlatformImageLoaded(set.ledgeUrl);
  }
}

/**
 * Renders hand-crafted sculpted stone/obsidian/crystal/gold arena islands and floating ledges
 * matching GAMEZONE's Brawlhalla-inspired fantasy art language.
 * Top deck surfaces align precisely with collision `plat.y` so fighter feet rest flush on the stone.
 */
export function drawStagePlatform(
  ctx: CanvasRenderingContext2D,
  stage: ArenaStageDef,
  plat: ArenaPlatform,
  time: number,
): void {
  const { theme } = stage;
  const { x, y, width, height, solid } = plat;
  const spriteSet = PLATFORM_SPRITE_SETS[stage.id] || PLATFORM_SPRITE_SETS.sky_sanctum;
  const img = ensurePlatformImageLoaded(solid ? spriteSet.mainUrl : spriteSet.ledgeUrl);

  ctx.save();

  if (solid) {
    // 1. Soft atmospheric lift glow beneath the floating island
    const pulse = 0.72 + Math.sin(time * 2.4 + x * 0.01) * 0.28;
    const drawW = width * 1.09;
    const drawX = x - width * 0.045;
    // Scale proportionally for twin islands (340px) while keeping wide main arenas grounded in viewport
    const naturalRatio = 508 / 1156;
    const drawH =
      width < 500
        ? Math.max(158, drawW * naturalRatio * 1.05)
        : Math.max(205, Math.min(258, drawW * 0.305));
    const drawY = y - 16;

    const glowGrad = ctx.createRadialGradient(
      x + width * 0.5,
      drawY + drawH * 0.7,
      14,
      x + width * 0.5,
      drawY + drawH * 0.7,
      width * 0.52,
    );
    glowGrad.addColorStop(0, `${theme.glowColor}${Math.round(0x46 * pulse).toString(16).padStart(2, '0')}`);
    glowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(x - 60, y + 10, width + 120, drawH + 55);

    if (img && img.complete && img.naturalWidth > 0) {
      // Soft grounding shadow separating island cleanly from the illustrated sky backdrop
      ctx.save();
      ctx.shadowColor = 'rgba(7, 10, 18, 0.52)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      // Gentle breathing glow emanating from the sculpted underside crystal core
      const coreX = x + width * 0.5;
      const coreY = drawY + drawH * 0.58;
      const coreGlow = ctx.createRadialGradient(coreX, coreY, 2, coreX, coreY, width < 500 ? 34 : 52);
      coreGlow.addColorStop(0, `${theme.glowColor}${Math.round(0x88 * pulse).toString(16).padStart(2, '0')}`);
      coreGlow.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(coreX, coreY, width < 500 ? 34 : 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle glowing wall-jump grip markers on outer ledges for instant gameplay readability
      const edgeAlpha = 0.42 + Math.sin(time * 3.1) * 0.2;
      ctx.save();
      ctx.fillStyle = theme.trimColor;
      ctx.globalAlpha = edgeAlpha;
      ctx.beginPath();
      ctx.roundRect(x - 1, y + 16, 4.5, Math.max(26, height - 24), 2);
      ctx.roundRect(x + width - 3.5, y + 16, 4.5, Math.max(26, height - 24), 2);
      ctx.fill();
      ctx.restore();

      // Subtle swaying cloth streamer ribbon tips anchored under deck fascia
      const bannerXs = width > 500 ? [x + width * 0.25, x + width * 0.75] : [];
      bannerXs.forEach((bx, idx) => {
        const sway = Math.sin(time * 2.5 + idx * 1.3) * 4;
        ctx.save();
        ctx.fillStyle = theme.bannerColor;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(bx - 12, drawY + drawH * 0.43);
        ctx.lineTo(bx + 12, drawY + drawH * 0.43);
        ctx.lineTo(bx + 10 + sway, drawY + drawH * 0.56);
        ctx.lineTo(bx + sway, drawY + drawH * 0.52);
        ctx.lineTo(bx - 10 + sway, drawY + drawH * 0.56);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    } else {
      // Clean solid fallback while PNG loads
      ctx.fillStyle = theme.midColor;
      ctx.strokeStyle = theme.inkColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 12);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Semi-solid floating pass-through platform ledge
    const hover = 0.65 + Math.sin(time * 3.1 + x * 0.015) * 0.35;
    const drawW = width * 1.11;
    const drawX = x - width * 0.055;
    const naturalRatio = 348 / 1172;
    const drawH = Math.max(54, Math.min(82, drawW * naturalRatio));
    const drawY = y - 10;

    // Soft glowing levitation cushion directly beneath the winged rune crystal
    const crystalY = drawY + drawH * 0.72;
    const pGlow = ctx.createRadialGradient(
      x + width * 0.5,
      crystalY,
      4,
      x + width * 0.5,
      crystalY,
      width * 0.42,
    );
    pGlow.addColorStop(0, `${theme.glowColor}${Math.round(0x55 * hover).toString(16).padStart(2, '0')}`);
    pGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = pGlow;
    ctx.fillRect(x - 24, y + 6, width + 48, drawH + 22);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(7, 10, 18, 0.48)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      // Subtle living pulse on the central cyan/magma/gold rune crystal
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const runeGlow = ctx.createRadialGradient(
        x + width * 0.5,
        crystalY,
        1,
        x + width * 0.5,
        crystalY,
        24,
      );
      runeGlow.addColorStop(0, `${theme.glowColor}${Math.round(0x90 * hover).toString(16).padStart(2, '0')}`);
      runeGlow.addColorStop(1, 'transparent');
      ctx.fillStyle = runeGlow;
      ctx.beginPath();
      ctx.arc(x + width * 0.5, crystalY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = theme.trimColor;
      ctx.strokeStyle = theme.inkColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 8);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
