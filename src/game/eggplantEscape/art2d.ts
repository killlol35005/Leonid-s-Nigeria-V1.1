import {
  ELAD_PORTRAIT_SRC,
  OFIR_BACK_SRC,
  OFIR_PORTRAIT_SRC,
  type ChestTier,
  type PowerUpKind,
  type TempleZoneId,
} from './types';

// ---------------------------------------------------------------------------
// Pure 2D Illustrated Asset Library (Zero 3D / Zero WebGL!)
// Real AI-illustrated PNG/JPG assets saved in /public/assets/eggplant_escape/
// + exact UNMODIFIED GAMEZONE character artworks:
//   - Ofir (back view running away): /assets/aistudio/image_53b64b24.png
//   - Ofir (front portrait for UI/caught): /assets/aistudio/image_29ea98f0.png
//   - King Elad ("מלך החצילים האדיר אלעד"): /assets/aistudio/image_c5c93de0.png
// ---------------------------------------------------------------------------

export type Drawable2D = HTMLImageElement | HTMLCanvasElement;

export const ESCAPE_ASSET_DIR = '/assets/eggplant_escape';

export interface Art2DBundle {
  ofirBack: HTMLImageElement;
  ofirFront: HTMLImageElement;
  elad: HTMLImageElement;
  statues: Record<number, HTMLImageElement>;
  pedestal: HTMLImageElement;
  coinFrames: HTMLCanvasElement[];
  crystal: HTMLImageElement;
  relic: HTMLImageElement;
  powerUps: Record<PowerUpKind, HTMLCanvasElement>;
  chestClosed: HTMLImageElement;
  chestOpen: HTMLImageElement;
  boulder: HTMLImageElement;
  spikes: HTMLImageElement;
  flame: HTMLImageElement;
  pendulumBlade: HTMLImageElement;
  pillar: HTMLImageElement;
  lowGate: HTMLImageElement;
  movingBlock: HTMLImageElement;
  torchSconce: HTMLImageElement;
  sideStatue: HTMLImageElement;
  pitHole: HTMLImageElement;
  brokenHeart: HTMLCanvasElement;
  zoneBackdrops: Record<TempleZoneId, HTMLImageElement>;
  zoneFloors: Record<TempleZoneId, HTMLImageElement>;
  zoneMidLayers: Record<TempleZoneId, HTMLCanvasElement>;
}

function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function loadImg(src: string): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

export function isDrawableReady(d: Drawable2D): boolean {
  if (d instanceof HTMLImageElement) {
    return d.complete && d.naturalWidth > 0;
  }
  return d.width > 0 && d.height > 0;
}

export function getDrawableAspect(d: Drawable2D, fallback = 1): number {
  if (d instanceof HTMLImageElement) {
    return d.naturalWidth > 0 && d.naturalHeight > 0 ? d.naturalWidth / d.naturalHeight : fallback;
  }
  return d.height > 0 ? d.width / d.height : fallback;
}

// High-polish spinning gold coin frames (beveled rim + royal eggplant relief + glossy sheen)
function paintCoinFrames(): HTMLCanvasElement[] {
  const frames: HTMLCanvasElement[] = [];
  for (let i = 0; i < 8; i++) {
    const [c, ctx] = mkCanvas(128, 128);
    const angle = (i / 8) * Math.PI;
    const rx = Math.max(9, Math.abs(Math.cos(angle)) * 46);
    const ry = 46;
    const cx = 64;
    const cy = 64;

    // Soft warm glow
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
    glow.addColorStop(0, 'rgba(253,224,71,0.55)');
    glow.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);

    // 3D beveled coin edge
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#240E02';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Metallic gold face
    const cg = ctx.createRadialGradient(cx - rx * 0.28, cy - 16, 4, cx, cy, ry);
    cg.addColorStop(0, '#FFFDF0');
    cg.addColorStop(0.32, '#FDE047');
    cg.addColorStop(0.75, '#F59E0B');
    cg.addColorStop(1, '#B45309');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner recessed ring
    if (rx > 16) {
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Embossed royal purple eggplant icon
      ctx.fillStyle = '#7E22CE';
      ctx.strokeStyle = '#3B0764';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, rx * 0.34, 18, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.04, cy - 13, rx * 0.22, 6, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.3, cy - 18, Math.max(2, rx * 0.16), 9, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    frames.push(c);
  }
  return frames;
}

function paintPowerUp(kind: PowerUpKind): HTMLCanvasElement {
  const [c, ctx] = mkCanvas(180, 180);
  const cx = 90;
  const cy = 90;
  const pal: Record<PowerUpKind, [string, string, string]> = {
    shield: ['#F5D0FE', '#A855F7', '#4C1D95'],
    magnet: ['#FEE2E2', '#EF4444', '#7F1D1D'],
    wings: ['#FEF9C3', '#FACC15', '#B45309'],
    double: ['#CFFAFE', '#06B6D4', '#164E63'],
  };
  const [c0, c1, c2] = pal[kind];

  const glow = ctx.createRadialGradient(cx, cy, 22, cx, cy, 88);
  glow.addColorStop(0, `${c1}dd`);
  glow.addColorStop(1, `${c1}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 180, 180);

  // Ornate gold outer ring frame
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = '#1B062B';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const bg = ctx.createRadialGradient(cx - 18, cy - 22, 8, cx, cy, 56);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glassy top arc highlight
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.ellipse(cx - 12, cy - 26, 26, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1B062B';
  ctx.lineWidth = 5;
  if (kind === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 26, cy - 18);
    ctx.lineTo(cx + 20, cy + 16);
    ctx.lineTo(cx, cy + 34);
    ctx.lineTo(cx - 20, cy + 16);
    ctx.lineTo(cx - 26, cy - 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'magnet') {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1B062B';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 21, Math.PI, 0, false);
    ctx.lineTo(cx + 21, cy + 25);
    ctx.moveTo(cx - 21, cy + 2);
    ctx.lineTo(cx - 21, cy + 25);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 12;
    ctx.stroke();
  } else if (kind === 'wings') {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + s * 6, cy + 4);
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(20, -30, 40, -20);
      ctx.quadraticCurveTo(28, -2, 34, 10);
      ctx.quadraticCurveTo(16, 10, 0, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.font = '900 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('x2', cx, cy + 3);
    ctx.fillText('x2', cx, cy + 3);
  }
  return c;
}

function paintBrokenHeart(): HTMLCanvasElement {
  const [c, ctx] = mkCanvas(128, 128);
  ctx.fillStyle = '#EF4444';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(64, 108);
  ctx.bezierCurveTo(18, 76, 12, 30, 42, 24);
  ctx.bezierCurveTo(56, 22, 62, 36, 64, 42);
  ctx.bezierCurveTo(66, 36, 72, 22, 86, 24);
  ctx.bezierCurveTo(116, 30, 110, 76, 64, 108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1E0610';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(54, 58);
  ctx.lineTo(72, 74);
  ctx.lineTo(60, 102);
  ctx.stroke();
  return c;
}

// Rich parallax mid-layer: hanging carved stone chains, torn royal banners, jungle vines, stalactites
function paintZoneMidLayer(zone: TempleZoneId): HTMLCanvasElement {
  const [c, ctx] = mkCanvas(1600, 420);
  const pals: Record<TempleZoneId, { banner: string; trim: string; chain: string; leaf: string }> = {
    statues: { banner: '#581C87', trim: '#FACC15', chain: '#3E2F4A', leaf: '#15803D' },
    corridor: { banner: '#6B21A8', trim: '#FDE047', chain: '#382240', leaf: '#166534' },
    lava: { banner: '#7C2D12', trim: '#FB923C', chain: '#271915', leaf: '#451A03' },
    crystal: { banner: '#1E3A8A', trim: '#67E8F9', chain: '#172554', leaf: '#0E7490' },
    exit: { banner: '#14532D', trim: '#FEF08A', chain: '#1E3A34', leaf: '#22C55E' },
  };
  const p = pals[zone];

  // Repeating hanging chains & ornate banners along the ceiling edge (open middle for corridor!)
  for (let i = 0; i < 6; i++) {
    const x = i * 270 + 36;
    const isEdge = true;
    if (!isEdge) continue;

    // Hanging iron chain links
    ctx.strokeStyle = p.chain;
    ctx.lineWidth = 5;
    const chainLen = 80 + (i % 3) * 42;
    for (let y = 0; y < chainLen; y += 18) {
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 8, 5, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Creeping vines or crystal shards along upper cornice
    ctx.strokeStyle = p.leaf;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 130, 0);
    ctx.bezierCurveTo(x + 110, 48, x + 160, 82, x + 132, 130 + (i % 2) * 38);
    ctx.stroke();
    // Leaves
    for (let l = 0; l < 4; l++) {
      const ly = 24 + l * 28;
      ctx.fillStyle = p.leaf;
      ctx.beginPath();
      ctx.ellipse(x + 128 + (l % 2 === 0 ? -10 : 12), ly, 12, 6, l % 2 === 0 ? -0.4 : 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate pennant streamer on alternating intervals
    if (i % 2 === 0) {
      const bx = x + 64;
      ctx.fillStyle = p.banner;
      ctx.strokeStyle = p.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 46, 0);
      ctx.lineTo(bx + 46, 118);
      ctx.lineTo(bx + 23, 150);
      ctx.lineTo(bx, 118);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mini carved eggplant crest
      ctx.fillStyle = p.trim;
      ctx.beginPath();
      ctx.ellipse(bx + 23, 62, 10, 18, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

export const CHEST_TIER_GLOW: Record<ChestTier, string> = {
  common: 'rgba(245,158,11,0.52)',
  magic: 'rgba(192,132,252,0.72)',
  legendary: 'rgba(253,224,71,0.85)',
  secret: 'rgba(34,211,238,0.82)',
};

export function createArt2DBundle(): Art2DBundle {
  const statue1 = loadImg(`${ESCAPE_ASSET_DIR}/statue_lv1.png`);
  const statue3 = loadImg(`${ESCAPE_ASSET_DIR}/statue_lv3.png`);
  const statue5 = loadImg(`${ESCAPE_ASSET_DIR}/statue_lv5.png`);

  const bgStatues = loadImg(`${ESCAPE_ASSET_DIR}/bg_statues.jpg?v=7`);
  const bgLava = loadImg(`${ESCAPE_ASSET_DIR}/bg_lava.jpg?v=7`);
  const bgCrystal = loadImg(`${ESCAPE_ASSET_DIR}/bg_crystal.jpg?v=7`);

  const floorStatues = loadImg(`${ESCAPE_ASSET_DIR}/floor_statues.jpg`);
  const floorLava = loadImg(`${ESCAPE_ASSET_DIR}/floor_lava.jpg`);
  const floorCrystal = loadImg(`${ESCAPE_ASSET_DIR}/floor_crystal.jpg`);

  return {
    // UNMODIFIED original character artworks!
    ofirBack: loadImg(OFIR_BACK_SRC),
    ofirFront: loadImg(OFIR_PORTRAIT_SRC),
    elad: loadImg(ELAD_PORTRAIT_SRC),

    // Real AI-illustrated Golden Eggplant Statue upgrade tiers!
    statues: {
      1: statue1,
      2: statue1,
      3: statue3,
      4: statue5,
      5: statue5,
    },
    pedestal: loadImg(`${ESCAPE_ASSET_DIR}/pedestal.png`),
    coinFrames: paintCoinFrames(),
    crystal: loadImg(`${ESCAPE_ASSET_DIR}/pickup_crystal.png`),
    relic: statue3,
    powerUps: {
      shield: paintPowerUp('shield'),
      magnet: paintPowerUp('magnet'),
      wings: paintPowerUp('wings'),
      double: paintPowerUp('double'),
    },
    chestClosed: loadImg(`${ESCAPE_ASSET_DIR}/chest_closed.png`),
    chestOpen: loadImg(`${ESCAPE_ASSET_DIR}/chest_open.png`),
    boulder: loadImg(`${ESCAPE_ASSET_DIR}/obs_boulder.png`),
    spikes: loadImg(`${ESCAPE_ASSET_DIR}/obs_spikes.png`),
    flame: loadImg(`${ESCAPE_ASSET_DIR}/obs_flame.png`),
    pendulumBlade: loadImg(`${ESCAPE_ASSET_DIR}/obs_pendulum.png`),
    pillar: loadImg(`${ESCAPE_ASSET_DIR}/obs_pillar.png`),
    lowGate: loadImg(`${ESCAPE_ASSET_DIR}/obs_low_gate.png`),
    movingBlock: loadImg(`${ESCAPE_ASSET_DIR}/obs_moving_block.png`),
    torchSconce: loadImg(`${ESCAPE_ASSET_DIR}/prop_torch.png`),
    sideStatue: loadImg(`${ESCAPE_ASSET_DIR}/prop_side_idol.png`),
    pitHole: loadImg(`${ESCAPE_ASSET_DIR}/obs_pit_hole.png`),
    brokenHeart: paintBrokenHeart(),
    zoneBackdrops: {
      statues: bgStatues,
      corridor: bgStatues,
      lava: bgLava,
      crystal: bgCrystal,
      exit: bgStatues,
    },
    zoneFloors: {
      statues: floorStatues,
      corridor: floorStatues,
      lava: floorLava,
      crystal: floorCrystal,
      exit: floorStatues,
    },
    zoneMidLayers: {
      statues: paintZoneMidLayer('statues'),
      corridor: paintZoneMidLayer('corridor'),
      lava: paintZoneMidLayer('lava'),
      crystal: paintZoneMidLayer('crystal'),
      exit: paintZoneMidLayer('exit'),
    },
  };
}
