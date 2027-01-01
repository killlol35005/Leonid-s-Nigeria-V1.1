import type { SurfboardDef, SurfboardId } from './types';

export const SURFBOARDS: SurfboardDef[] = [
  {
    id: 'classic_teal',
    name: 'טורקיז האי',
    subtitle: 'יציב ומאוזן למתחילים',
    unlockLabel: 'זמין מהתחלה',
    primary: '#06B6D4',
    secondary: '#E0F2FE',
    accent: '#0284C7',
    stripe: '#FDE047',
    outline: '#0F2B46',
    speedBonus: 1.0,
    jumpBonus: 1.0,
    stabilityBonus: 1.0,
    trickScoreMult: 1.0,
  },
  {
    id: 'sunset_coral',
    name: 'שקיעת האלמוגים',
    subtitle: 'תמרון מהיר על פני הגל',
    unlockLabel: '800 נק׳ או 3 גלישות',
    primary: '#FB7185',
    secondary: '#FEF3C7',
    accent: '#EA580C',
    stripe: '#FDE68A',
    outline: '#431407',
    speedBonus: 1.08,
    jumpBonus: 1.02,
    stabilityBonus: 1.0,
    trickScoreMult: 1.08,
  },
  {
    id: 'gold_lightning',
    name: 'ברק הזהב',
    subtitle: 'זינוקים גבוהים וסיבובים חדים',
    unlockLabel: '2,200 נק׳ או קומבו x4',
    primary: '#FACC15',
    secondary: '#FEF9C3',
    accent: '#0EA5E9',
    stripe: '#F97316',
    outline: '#3B2305',
    speedBonus: 1.12,
    jumpBonus: 1.11,
    stabilityBonus: 1.04,
    trickScoreMult: 1.15,
  },
  {
    id: 'crystal_prism',
    name: 'גביש הקריסטל',
    subtitle: 'שיווי משקל מעולה באוויר',
    unlockLabel: '4,000 נק׳ או 25 תרגילים',
    primary: '#67E8F9',
    secondary: '#EDE9FE',
    accent: '#7C3AED',
    stripe: '#2DD4BF',
    outline: '#1E1B4B',
    speedBonus: 1.1,
    jumpBonus: 1.1,
    stabilityBonus: 1.18,
    trickScoreMult: 1.2,
    sparkleTrail: true,
  },
  {
    id: 'aurora_legend',
    name: 'זוהר האורורה',
    subtitle: 'גלשן אגדי · שובל קוסמי ובונוס נקודות',
    unlockLabel: '6,500 נק׳ בריצה אחת',
    primary: '#2DD4BF',
    secondary: '#F5D0FE',
    accent: '#4F46E5',
    stripe: '#FEF08A',
    outline: '#0F172A',
    speedBonus: 1.16,
    jumpBonus: 1.14,
    stabilityBonus: 1.18,
    trickScoreMult: 1.3,
    sparkleTrail: true,
  },
];

export const SURFBOARD_MAP: Record<SurfboardId, SurfboardDef> = SURFBOARDS.reduce(
  (acc, board) => {
    acc[board.id] = board;
    return acc;
  },
  {} as Record<SurfboardId, SurfboardDef>,
);

export const ORAN_SURFBOARD_SRC = '/assets/surf/oran_surfboard.png';

let boardImageEl: HTMLImageElement | null = null;
let boardImageReady = false;
const boardLoadListeners = new Set<() => void>();

export function getOranSurfboardImage(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!boardImageEl) {
    boardImageEl = new Image();
    boardImageEl.onload = () => {
      boardImageReady = true;
      boardLoadListeners.forEach((fn) => fn());
    };
    boardImageEl.src = ORAN_SURFBOARD_SRC;
  }
  return boardImageReady && boardImageEl.naturalWidth > 0 ? boardImageEl : null;
}

export function onOranSurfboardLoaded(cb: () => void): () => void {
  if (boardImageReady) {
    cb();
    return () => {};
  }
  getOranSurfboardImage();
  boardLoadListeners.add(cb);
  return () => {
    boardLoadListeners.delete(cb);
  };
}

/**
 * Draws the user's exact uploaded wave surfboard artwork centered at (0, 0), pointing right (+X).
 * Preserves the original surfboard design, wave curls, colors, outline, and proportions across
 * the live game canvas, surfboard rack, and celebratory results screen.
 */
export function drawSurfboardArt(
  ctx: CanvasRenderingContext2D,
  board: SurfboardDef,
  length = 124,
  thickness = 36,
  opts?: { vertical?: boolean; showBottomFin?: boolean; glowPhase?: number },
): void {
  const img = getOranSurfboardImage();
  const halfL = length * 0.5;
  ctx.save();
  if (opts?.vertical) {
    ctx.rotate(-Math.PI * 0.5);
  }

  // Subtle ambient rim halo ONLY for sparkle-tier unlocked boards so the uploaded design stays 100% pure
  if (board.sparkleTrail) {
    const pulse = 0.22 + (opts?.glowPhase ? Math.sin(opts.glowPhase * 3.5) * 0.08 : 0);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = board.id === 'aurora_legend' ? '#67E8F9' : '#A78BFA';
    ctx.beginPath();
    ctx.ellipse(0, 0, halfL * 1.06, Math.max(thickness * 0.62, 16), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (img) {
    // Draw the exact uploaded wave surfboard preserving its silhouette & wave illustration clearly.
    // The trimmed PNG is 997x540 (1.85:1). Using a natural perspective height makes the wave curls crisp & legible.
    const drawW = length;
    const drawH = Math.max(thickness, drawW * 0.34);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    // Minimal placeholder only while the local PNG decodes for ~1 frame
    const halfT = thickness * 0.45;
    ctx.fillStyle = '#0EA5E9';
    ctx.strokeStyle = '#0F2B46';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, halfL, halfT, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
