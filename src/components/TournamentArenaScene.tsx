import { useEffect, useRef } from 'react';

interface TournamentArenaSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Normalized [0..1] fire braziers & wall torches matching tournament_arena_sky_stadium
interface BrazierDef {
  u: number;
  v: number;
  scale: number;
  phase: number;
}

const BRAZIERS: ReadonlyArray<BrazierDef> = [
  // Tall outer colonnade braziers
  { u: 0.068, v: 0.145, scale: 1.35, phase: 0.2 },
  { u: 0.903, v: 0.130, scale: 1.38, phase: 1.7 },
  // Midground carved elemental pillar braziers
  { u: 0.252, v: 0.415, scale: 0.92, phase: 0.9 },
  { u: 0.312, v: 0.422, scale: 0.88, phase: 2.3 },
  { u: 0.678, v: 0.432, scale: 0.88, phase: 3.1 },
  { u: 0.772, v: 0.412, scale: 0.94, phase: 4.4 },
  // Volcanic basalt archway wall torches
  { u: 0.094, v: 0.492, scale: 0.64, phase: 1.2 },
  { u: 0.194, v: 0.502, scale: 0.62, phase: 2.8 },
];

// Tall animated fluttering royal pennant flags along the upper parapet
interface FlagDef {
  u: number;
  v: number;
  poleH: number;
  len: number;
  height: number;
  dir: 1 | -1;
  color: string;
  trim: string;
  phase: number;
}

const PARAPET_FLAGS: ReadonlyArray<FlagDef> = [
  { u: 0.025, v: 0.245, poleH: 0.095, len: 0.056, height: 0.024, dir: 1, color: '#DC2626', trim: '#FDE047', phase: 0.0 },
  { u: 0.208, v: 0.268, poleH: 0.078, len: 0.048, height: 0.020, dir: 1, color: '#2563EB', trim: '#FEF08A', phase: 1.4 },
  { u: 0.794, v: 0.268, poleH: 0.078, len: 0.048, height: 0.020, dir: -1, color: '#059669', trim: '#FDE047', phase: 2.6 },
  { u: 0.968, v: 0.238, poleH: 0.092, len: 0.054, height: 0.024, dir: -1, color: '#EA580C', trim: '#FEF08A', phase: 3.9 },
];

// Vertical hanging banners & drapes for wind-rippled sunlight sheen overlays
const BANNER_SHIMMERS: ReadonlyArray<{ u: number; v: number; w: number; h: number; tilt: number; color: string; phase: number }> = [
  { u: 0.370, v: 0.085, w: 0.046, h: 0.215, tilt: -0.02, color: '254, 215, 170', phase: 0.3 },
  { u: 0.625, v: 0.085, w: 0.046, h: 0.215, tilt: 0.02, color: '254, 215, 170', phase: 1.5 },
  { u: 0.228, v: 0.455, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 0.9 },
  { u: 0.285, v: 0.472, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 2.1 },
  { u: 0.340, v: 0.475, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 3.3 },
  { u: 0.652, v: 0.476, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 1.1 },
  { u: 0.708, v: 0.474, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 2.5 },
  { u: 0.764, v: 0.458, w: 0.015, h: 0.072, tilt: 0, color: '255, 244, 196', phase: 3.7 },
];

// Gentle bunting ribbons waving slightly along the two curved upper garlands
const BUNTING_ARCS: ReadonlyArray<{
  x0: number; y0: number; cx: number; cy: number; x1: number; y1: number;
  count: number; colors: ReadonlyArray<string>; phase: number;
}> = [
  {
    x0: 0.258, y0: 0.268, cx: 0.320, cy: 0.225, x1: 0.382, y1: 0.176,
    count: 9, colors: ['#EF4444', '#FACC15', '#3B82F6', '#10B981'], phase: 0.4,
  },
  {
    x0: 0.618, y0: 0.176, cx: 0.680, cy: 0.225, x1: 0.742, y1: 0.268,
    count: 9, colors: ['#3B82F6', '#10B981', '#FACC15', '#EF4444'], phase: 1.8,
  },
];

// Stylized seated chibi spectators along the left & right wooden bleachers (strictly clear of volcano gate & right booth)
interface SpectatorDef {
  u: number;
  v: number;
  scale: number;
  bodyColor: string;
  scarfColor: string;
  earType: 'cat' | 'bear' | 'bunny' | 'horn';
  phase: number;
  cheerRate: number;
  hasFlag: boolean;
  flagColor: string;
}

const SPECTATOR_PALETTE = [
  '#DC2626', '#2563EB', '#F59E0B', '#10B981', '#8B5CF6', '#EC4899', '#0EA5E9', '#EA580C',
];
const SCARF_PALETTE = ['#FEF08A', '#FFFFFF', '#BAE6FD', '#FDE68A', '#FBCFE8', '#A7F3D0'];
const EAR_TYPES: ReadonlyArray<SpectatorDef['earType']> = ['bear', 'cat', 'bunny', 'horn'];

function buildSpectators(): SpectatorDef[] {
  const list: SpectatorDef[] = [];
  // Left bleachers: upper tier (above volcanic gate), mid-inner tier, lower-inner tier
  const leftRows: Array<{ uStart: number; uEnd: number; vStart: number; vEnd: number; count: number; scale: number }> = [
    { uStart: 0.015, uEnd: 0.205, vStart: 0.342, vEnd: 0.405, count: 6, scale: 0.88 },
    { uStart: 0.225, uEnd: 0.368, vStart: 0.412, vEnd: 0.440, count: 6, scale: 0.80 },
    { uStart: 0.242, uEnd: 0.376, vStart: 0.452, vEnd: 0.478, count: 5, scale: 0.78 },
  ];
  // Right bleachers: upper tier + inner rows (stay strictly left of golden podium at u ~ 0.815)
  const rightRows: Array<{ uStart: number; uEnd: number; vStart: number; vEnd: number; count: number; scale: number }> = [
    { uStart: 0.630, uEnd: 0.786, vStart: 0.415, vEnd: 0.398, count: 6, scale: 0.80 },
    { uStart: 0.625, uEnd: 0.790, vStart: 0.456, vEnd: 0.440, count: 6, scale: 0.78 },
    { uStart: 0.650, uEnd: 0.792, vStart: 0.376, vEnd: 0.352, count: 5, scale: 0.84 },
  ];

  let idx = 0;
  for (const row of [...leftRows, ...rightRows]) {
    for (let i = 0; i < row.count; i += 1) {
      const frac = row.count === 1 ? 0.5 : i / (row.count - 1);
      const jitter = ((idx * 17) % 11 - 5) * 0.0018;
      list.push({
        u: row.uStart + (row.uEnd - row.uStart) * frac + jitter,
        v: row.vStart + (row.vEnd - row.vStart) * frac + ((idx % 2) * 0.003),
        scale: row.scale + (idx % 3) * 0.04,
        bodyColor: SPECTATOR_PALETTE[idx % SPECTATOR_PALETTE.length],
        scarfColor: SCARF_PALETTE[(idx * 3) % SCARF_PALETTE.length],
        earType: EAR_TYPES[idx % EAR_TYPES.length],
        phase: idx * 0.87,
        cheerRate: 0.55 + (idx % 5) * 0.14,
        hasFlag: idx % 4 === 1,
        flagColor: idx % 2 === 0 ? '#FDE047' : '#38BDF8',
      });
      idx += 1;
    }
  }
  return list;
}

const SPECTATORS = buildSpectators();

// Rising fiery embers above braziers & volcanic archway
const EMBER_SEEDS = Array.from({ length: 28 }, (_, i) => ({
  sourceIdx: i % (BRAZIERS.length + 2),
  driftX: ((i * 19) % 11 - 5) * 0.004,
  rise: 0.055 + (i % 4) * 0.022,
  speed: 0.28 + (i % 5) * 0.075,
  phase: i * 0.61,
  radius: 1.2 + (i % 3) * 0.75,
}));

// Floating golden dust motes illuminated by warm afternoon sunbeams
const DUST_MOTES = Array.from({ length: 30 }, (_, i) => ({
  baseU: 0.06 + ((i * 31) % 88) / 100,
  baseV: 0.08 + ((i * 23) % 72) / 100,
  rx: 0.022 + (i % 4) * 0.011,
  ry: 0.016 + (i % 3) * 0.009,
  speed: 0.18 + (i % 5) * 0.05,
  phase: i * 1.13,
  size: 1.4 + (i % 3) * 0.7,
  color: i % 4 === 0 ? '255, 251, 235' : i % 3 === 0 ? '253, 224, 71' : '186, 230, 253',
}));

// Subtle turquoise-and-gold magical sparks rising off the central tournament platform ring
const RUNE_PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  angle: (i / 22) * Math.PI * 2,
  speed: 0.22 + (i % 4) * 0.06,
  phase: i * 0.49,
  rise: 0.065 + (i % 3) * 0.025,
  size: 1.6 + (i % 3) * 0.8,
  color: i % 3 === 0 ? '253, 224, 71' : '94, 234, 212',
}));

// Occasional colorful festival confetti gently drifting down from the sky
const CONFETTI_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  startU: 0.08 + ((i * 37) % 84) / 100,
  speed: 0.048 + (i % 5) * 0.012,
  phase: i * 0.31,
  sway: 0.024 + (i % 3) * 0.012,
  rotSpeed: 2.0 + (i % 4) * 0.65,
  w: 4.5 + (i % 3) * 1.6,
  h: 2.2 + (i % 2) * 1.1,
  color: ['#EF4444', '#FACC15', '#3B82F6', '#10B981', '#F97316', '#FFFFFF'][i % 6],
}));

// Four elemental floor crest coordinates inlaid on the central tournament medallion
const ELEMENT_CRESTS: ReadonlyArray<{ u: number; v: number; color: string; phase: number }> = [
  { u: 0.440, v: 0.708, color: '56, 189, 248', phase: 0.0 },   // Water
  { u: 0.506, v: 0.678, color: '251, 146, 60', phase: 1.6 },  // Fire
  { u: 0.562, v: 0.706, color: '134, 239, 172', phase: 3.1 }, // Wind/Earth
  { u: 0.498, v: 0.742, color: '224, 242, 254', phase: 4.7 }, // Snow
];

// Soft pulsing CSS lighting layers anchored cleanly to lamps, trophy, gates, booths & braziers
const LIGHT_HALOS: ReadonlyArray<{
  x: number; y: number; w: number; h: number; bg: string; dur: string; delay: string;
}> = [
  // Brazier halos
  { x: 6.8, y: 14.5, w: 11, h: 18, bg: 'radial-gradient(circle, rgba(251,146,60,0.44) 0%, rgba(251,191,36,0.14) 52%, transparent 76%)', dur: '2.1s', delay: '0s' },
  { x: 90.3, y: 13.0, w: 11, h: 18, bg: 'radial-gradient(circle, rgba(251,146,60,0.44) 0%, rgba(251,191,36,0.14) 52%, transparent 76%)', dur: '2.3s', delay: '0.5s' },
  { x: 25.2, y: 41.2, w: 7, h: 12, bg: 'radial-gradient(circle, rgba(251,146,60,0.38) 0%, rgba(251,191,36,0.10) 56%, transparent 76%)', dur: '1.9s', delay: '0.3s' },
  { x: 31.2, y: 41.8, w: 7, h: 12, bg: 'radial-gradient(circle, rgba(251,146,60,0.38) 0%, rgba(251,191,36,0.10) 56%, transparent 76%)', dur: '2.2s', delay: '0.8s' },
  { x: 67.8, y: 42.8, w: 7, h: 12, bg: 'radial-gradient(circle, rgba(251,146,60,0.38) 0%, rgba(251,191,36,0.10) 56%, transparent 76%)', dur: '2.0s', delay: '1.2s' },
  { x: 77.2, y: 40.8, w: 7, h: 12, bg: 'radial-gradient(circle, rgba(251,146,60,0.38) 0%, rgba(251,191,36,0.10) 56%, transparent 76%)', dur: '2.4s', delay: '0.4s' },
  // Sky lantern poles
  { x: 18.4, y: 26.8, w: 9, h: 14, bg: 'radial-gradient(circle, rgba(253,224,71,0.46) 0%, rgba(251,146,60,0.12) 55%, transparent 76%)', dur: '3.2s', delay: '0.6s' },
  { x: 82.2, y: 24.6, w: 9, h: 14, bg: 'radial-gradient(circle, rgba(253,224,71,0.46) 0%, rgba(251,146,60,0.12) 55%, transparent 76%)', dur: '3.4s', delay: '1.3s' },
  // Grand palace hanging brass lanterns & central golden trophy
  { x: 50.0, y: 18.8, w: 18, h: 26, bg: 'radial-gradient(ellipse at center, rgba(254,240,138,0.34) 0%, rgba(251,191,36,0.12) 48%, transparent 76%)', dur: '3.8s', delay: '0.2s' },
  { x: 48.2, y: 12.5, w: 6, h: 10, bg: 'radial-gradient(circle, rgba(253,224,71,0.42) 0%, transparent 72%)', dur: '2.8s', delay: '0.4s' },
  { x: 50.1, y: 9.8, w: 6, h: 10, bg: 'radial-gradient(circle, rgba(253,224,71,0.42) 0%, transparent 72%)', dur: '3.0s', delay: '0.9s' },
  { x: 52.0, y: 12.5, w: 6, h: 10, bg: 'radial-gradient(circle, rgba(253,224,71,0.42) 0%, transparent 72%)', dur: '2.9s', delay: '1.4s' },
  { x: 42.2, y: 22.0, w: 6, h: 10, bg: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 72%)', dur: '3.1s', delay: '0.7s' },
  { x: 57.8, y: 22.0, w: 6, h: 10, bg: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 72%)', dur: '3.3s', delay: '1.1s' },
  // Center archway glowing doorway & lower side lamps
  { x: 50.0, y: 46.8, w: 13, h: 20, bg: 'radial-gradient(ellipse at center, rgba(254,249,195,0.28) 0%, rgba(251,191,36,0.08) 54%, transparent 76%)', dur: '4.1s', delay: '0.5s' },
  { x: 44.2, y: 38.2, w: 5.5, h: 9, bg: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 72%)', dur: '2.7s', delay: '1.0s' },
  { x: 55.6, y: 38.2, w: 5.5, h: 9, bg: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 72%)', dur: '2.9s', delay: '0.3s' },
  // Volcanic basalt archway warm magma glow
  { x: 13.8, y: 56.5, w: 15, h: 24, bg: 'radial-gradient(ellipse at center, rgba(249,115,22,0.40) 0%, rgba(234,88,12,0.14) 54%, transparent 76%)', dur: '2.6s', delay: '0.2s' },
  // Right gilded champions gallery spotlights
  { x: 87.8, y: 40.5, w: 5, h: 8, bg: 'radial-gradient(circle, rgba(254,249,195,0.58) 0%, rgba(251,191,36,0.18) 55%, transparent 76%)', dur: '3.2s', delay: '0.1s' },
  { x: 90.2, y: 40.5, w: 5, h: 8, bg: 'radial-gradient(circle, rgba(254,249,195,0.58) 0%, rgba(251,191,36,0.18) 55%, transparent 76%)', dur: '3.5s', delay: '0.7s' },
  { x: 92.7, y: 40.5, w: 5, h: 8, bg: 'radial-gradient(circle, rgba(254,249,195,0.58) 0%, rgba(251,191,36,0.18) 55%, transparent 76%)', dur: '3.1s', delay: '1.3s' },
];

function getCoverRect(cw: number, ch: number) {
  const viewAspect = cw / Math.max(1, ch);
  if (viewAspect > IMG_ASPECT) {
    const drawW = cw;
    const drawH = cw / IMG_ASPECT;
    return { drawX: 0, drawY: (ch - drawH) * 0.5, drawW, drawH };
  }
  const drawH = ch;
  const drawW = ch * IMG_ASPECT;
  return { drawX: (cw - drawW) * 0.5, drawY: 0, drawW, drawH };
}

function drawWavingFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  poleH: number,
  len: number,
  flagH: number,
  dir: 1 | -1,
  color: string,
  trim: string,
  t: number,
  phase: number,
) {
  // Pole
  ctx.strokeStyle = '#3B2314';
  ctx.lineWidth = Math.max(1.8, flagH * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - poleH);
  ctx.stroke();

  // Golden finial orb
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#3B2314';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y - poleH - 2, Math.max(2.2, flagH * 0.16), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cloth ribbon with smooth sinusoidal wave
  const topY = y - poleH + 3;
  const segs = 7;
  const topPts: Array<[number, number]> = [];
  const botPts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i += 1) {
    const f = i / segs;
    const px = x + dir * len * f;
    const wave = Math.sin(t * 3.8 + phase - f * 4.4) * flagH * 0.24 * f;
    const taper = 1 - f * 0.42;
    topPts.push([px, topY + wave]);
    botPts.push([px, topY + flagH * taper + wave]);
  }
  const tipX = x + dir * len * 1.12;
  const tipWave = Math.sin(t * 3.8 + phase - 4.8) * flagH * 0.26;
  const notchX = x + dir * len * 0.88;
  const midY = (topPts[segs][1] + botPts[segs][1]) * 0.5;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2A160B';
  ctx.lineWidth = Math.max(1.1, flagH * 0.08);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(topPts[0][0], topPts[0][1]);
  for (let i = 1; i <= segs; i += 1) ctx.lineTo(topPts[i][0], topPts[i][1]);
  ctx.lineTo(tipX, topY + tipWave + flagH * 0.05);
  ctx.lineTo(notchX, midY);
  ctx.lineTo(tipX, botPts[segs][1] - flagH * 0.04);
  for (let i = segs; i >= 0; i -= 1) ctx.lineTo(botPts[i][0], botPts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden center stripe
  ctx.strokeStyle = trim;
  ctx.lineWidth = Math.max(1.1, flagH * 0.12);
  ctx.beginPath();
  ctx.moveTo(topPts[0][0] + dir * 2, topY + flagH * 0.44);
  for (let i = 1; i <= segs - 1; i += 1) {
    const f = i / segs;
    const wave = Math.sin(t * 3.8 + phase - f * 4.4) * flagH * 0.24 * f;
    ctx.lineTo(x + dir * len * f, topY + flagH * (0.44 - f * 0.16) + wave);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFlickeringFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  t: number,
  phase: number,
) {
  const sway = Math.sin(t * 7.2 + phase) * size * 0.12 + Math.sin(t * 13.4 + phase * 1.7) * size * 0.06;
  const stretch = 1 + Math.sin(t * 9.5 + phase * 2.1) * 0.14 + Math.cos(t * 15.2 + phase) * 0.06;

  // Outer warm orange flame tongue
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';

  const outerGrad = ctx.createRadialGradient(sway * 0.3, -size * 0.45 * stretch, size * 0.1, 0, -size * 0.3, size * 1.25);
  outerGrad.addColorStop(0, 'rgba(255, 190, 60, 0.85)');
  outerGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.45)');
  outerGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(-size * 0.62, size * 0.1);
  ctx.quadraticCurveTo(-size * 0.72, -size * 0.72 * stretch, sway, -size * 1.65 * stretch);
  ctx.quadraticCurveTo(size * 0.72, -size * 0.72 * stretch, size * 0.62, size * 0.1);
  ctx.closePath();
  ctx.fill();

  // Inner bright cream-gold flame core
  ctx.fillStyle = 'rgba(255, 248, 196, 0.78)';
  ctx.beginPath();
  ctx.moveTo(-size * 0.30, size * 0.04);
  ctx.quadraticCurveTo(-size * 0.32, -size * 0.48 * stretch, sway * 0.65, -size * 0.96 * stretch);
  ctx.quadraticCurveTo(size * 0.32, -size * 0.48 * stretch, size * 0.30, size * 0.04);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSpectator(
  ctx: CanvasRenderingContext2D,
  s: SpectatorDef,
  x: number,
  y: number,
  unit: number,
  t: number,
) {
  const r = unit * s.scale;
  // Occasional rhythmic cheering wave rolling across the stands
  const waveTrigger = Math.sin(t * s.cheerRate + s.phase);
  const cheering = waveTrigger > 0.42;
  const cheerAmt = cheering ? Math.min(1, (waveTrigger - 0.42) / 0.35) : 0;
  const bob = cheering
    ? -Math.abs(Math.sin(t * 7.8 + s.phase)) * r * 0.42 * cheerAmt
    : Math.sin(t * 1.8 + s.phase) * r * 0.08;

  const armRaise = cheering
    ? -r * (0.72 + Math.sin(t * 11 + s.phase) * 0.16) * cheerAmt
    : Math.sin(t * 2.2 + s.phase) * r * 0.06;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.strokeStyle = '#2A1810';
  ctx.lineWidth = Math.max(0.9, r * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Arms (left & right)
  ctx.strokeStyle = s.bodyColor;
  ctx.lineWidth = Math.max(1.8, r * 0.32);
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, -r * 0.1);
  ctx.lineTo(-r * 1.02, -r * 0.25 + armRaise);
  ctx.moveTo(r * 0.65, -r * 0.1);
  ctx.lineTo(r * 1.02, -r * 0.25 + armRaise);
  ctx.stroke();

  // Mini waving pennant held by excited fans
  if (s.hasFlag) {
    const fx = r * 1.04;
    const fy = -r * 0.28 + armRaise;
    const tilt = Math.sin(t * (cheering ? 9.5 : 3.2) + s.phase) * 0.35;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(tilt);
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = Math.max(0.8, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 1.45);
    ctx.stroke();
    ctx.fillStyle = s.flagColor;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.45);
    ctx.lineTo(r * 0.85, -r * 1.2);
    ctx.lineTo(0, -r * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Torso/shoulder mound
  ctx.fillStyle = s.bodyColor;
  ctx.strokeStyle = '#2A1810';
  ctx.lineWidth = Math.max(0.9, r * 0.11);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.22, r * 0.78, r * 0.62, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(r * 0.78, r * 0.45);
  ctx.lineTo(-r * 0.78, r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cozy scarf band
  ctx.fillStyle = s.scarfColor;
  ctx.fillRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.22);

  // Cute creature ears / horn nubs
  ctx.fillStyle = s.bodyColor;
  if (s.earType === 'cat' || s.earType === 'horn') {
    const eh = s.earType === 'horn' ? r * 0.68 : r * 0.72;
    ctx.fillStyle = s.earType === 'horn' ? '#FDE68A' : s.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.58, -r * 0.78);
    ctx.lineTo(-r * 0.38, -r * 0.78 - eh);
    ctx.lineTo(-r * 0.12, -r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.58, -r * 0.78);
    ctx.lineTo(r * 0.38, -r * 0.78 - eh);
    ctx.lineTo(r * 0.12, -r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (s.earType === 'bunny') {
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 1.25, r * 0.2, r * 0.52, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r * 0.34, -r * 1.25, r * 0.2, r * 0.52, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-r * 0.54, -r * 0.94, r * 0.26, 0, Math.PI * 2);
    ctx.arc(r * 0.54, -r * 0.94, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = s.bodyColor;
  ctx.beginPath();
  ctx.arc(0, -r * 0.56, r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle highlight arc on head
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(-r * 0.2, -r * 0.78, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Eyes facing arena
  ctx.fillStyle = '#1E1410';
  ctx.beginPath();
  ctx.arc(-r * 0.22, -r * 0.56, Math.max(0.8, r * 0.1), 0, Math.PI * 2);
  ctx.arc(r * 0.22, -r * 0.56, Math.max(0.8, r * 0.1), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function TournamentArenaScene({ reduceMotion = false }: TournamentArenaSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let cw = 1;
    let ch = 1;
    let dpr = 1;
    let pageVisible = !document.hidden;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      cw = rect.width;
      ch = rect.height;
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(cw * dpr));
      canvas.height = Math.max(1, Math.round(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      const { drawX, drawY, drawW, drawH } = getCoverRect(cw, ch);
      const ix = (u: number) => drawX + u * drawW;
      const iy = (v: number) => drawY + v * drawH;

      // 1. SWEEPING GOLDEN ARENA SPOTLIGHTS from upper colonnade down onto central platform
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const spotSwingL = Math.sin(t * 0.42) * 0.055;
      const spotSwingR = Math.cos(t * 0.36 + 0.8) * 0.055;
      const drawSpot = (topU: number, botU: number, botV: number, halfW: number, color: string, alpha: number) => {
        const g = ctx.createLinearGradient(ix(topU), iy(0.02), ix(botU), iy(botV));
        g.addColorStop(0, `rgba(${color}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.65, `rgba(${color}, ${(alpha * 0.38).toFixed(3)})`);
        g.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ix(topU - 0.015), iy(0));
        ctx.lineTo(ix(topU + 0.015), iy(0));
        ctx.lineTo(ix(botU + halfW), iy(botV));
        ctx.lineTo(ix(botU - halfW), iy(botV));
        ctx.closePath();
        ctx.fill();
      };
      drawSpot(0.28, 0.48 + spotSwingL, 0.78, 0.14, '254, 240, 138', 0.11);
      drawSpot(0.72, 0.52 + spotSwingR, 0.78, 0.14, '254, 243, 199', 0.10);
      // Warm gilded champions gallery spotlight cones
      drawSpot(0.878, 0.865, 0.58, 0.026, '254, 240, 138', 0.12);
      drawSpot(0.902, 0.905, 0.58, 0.026, '254, 240, 138', 0.13);
      drawSpot(0.927, 0.942, 0.58, 0.026, '254, 240, 138', 0.12);
      ctx.restore();

      // 2. GENTLE BUNTING PENNANTS swaying slightly in the breeze
      for (const arc of BUNTING_ARCS) {
        for (let i = 0; i < arc.count; i += 1) {
          const f = (i + 0.5) / arc.count;
          const inv = 1 - f;
          const px = inv * inv * arc.x0 + 2 * inv * f * arc.cx + f * f * arc.x1;
          const py = inv * inv * arc.y0 + 2 * inv * f * arc.cy + f * f * arc.y1;
          const sway = Math.sin(t * 2.9 + arc.phase + i * 0.65) * drawW * 0.004;
          const pw = drawW * 0.0065;
          const ph = drawH * 0.022;
          ctx.fillStyle = arc.colors[i % arc.colors.length];
          ctx.globalAlpha = 0.24;
          ctx.beginPath();
          ctx.moveTo(ix(px) - pw, iy(py));
          ctx.lineTo(ix(px) + pw, iy(py));
          ctx.lineTo(ix(px) + sway, iy(py) + ph);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // 3. WIND-RIPPLED LIGHT SHEEN gliding softly down hanging tournament banners
      for (const b of BANNER_SHIMMERS) {
        const wave = ((t * 0.42 + b.phase) % 1 + 1) % 1;
        const bx = ix(b.u);
        const by = iy(b.v);
        const bw = drawW * b.w;
        const bh = drawH * b.h;
        const g = ctx.createLinearGradient(bx, by + bh * (wave - 0.28), bx, by + bh * (wave + 0.28));
        g.addColorStop(0, `rgba(${b.color}, 0)`);
        g.addColorStop(0.5, `rgba(${b.color}, 0.20)`);
        g.addColorStop(1, `rgba(${b.color}, 0)`);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(b.tilt);
        ctx.fillStyle = g;
        ctx.fillRect(-bw * 0.5, 0, bw, bh);
        ctx.restore();
      }

      // 4. TALL FLUTTERING ROYAL PARAPET FLAGS
      for (const fl of PARAPET_FLAGS) {
        drawWavingFlag(
          ctx,
          ix(fl.u),
          iy(fl.v),
          drawH * fl.poleH,
          drawW * fl.len,
          drawH * fl.height,
          fl.dir,
          fl.color,
          fl.trim,
          t,
          fl.phase,
        );
      }

      // 5. ANIMATED LIVELY SPECTATORS seated in the curved wooden stands
      const specUnit = Math.max(5.5, drawW * 0.0085);
      for (const s of SPECTATORS) {
        drawSpectator(ctx, s, ix(s.u), iy(s.v), specUnit, t);
      }

      // 6. CENTRAL TOURNAMENT PLATFORM ENERGY RINGS & ELEMENTAL CREST GLOWS
      const platCx = ix(0.500);
      const platCy = iy(0.718);
      const ringRx = drawW * 0.194;
      const ringRy = drawH * 0.088;

      // Soft warm floor reflection shimmering across the sunlit flagstones
      const floorPulse = 0.075 + Math.sin(t * 1.4) * 0.025;
      const floorReflect = ctx.createRadialGradient(platCx, platCy, ringRx * 0.2, platCx, platCy, ringRx * 1.45);
      floorReflect.addColorStop(0, `rgba(94, 234, 212, ${(floorPulse * 0.9).toFixed(3)})`);
      floorReflect.addColorStop(0.58, `rgba(253, 224, 71, ${(floorPulse * 0.55).toFixed(3)})`);
      floorReflect.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = floorReflect;
      ctx.save();
      ctx.translate(platCx, platCy);
      ctx.scale(1, 0.48);
      ctx.beginPath();
      ctx.arc(0, 0, ringRx * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rotating arcane energy arcs along the inlaid ring
      ctx.save();
      ctx.translate(platCx, platCy);
      ctx.scale(1, ringRy / Math.max(1, ringRx));
      const arcBase = t * 0.55;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k += 1) {
        const a0 = arcBase + (k * Math.PI * 2) / 3;
        const a1 = a0 + 0.95;
        ctx.strokeStyle = k === 1 ? 'rgba(253, 224, 71, 0.58)' : 'rgba(94, 234, 212, 0.68)';
        ctx.lineWidth = Math.max(2.2, drawW * 0.0038);
        ctx.beginPath();
        ctx.arc(0, 0, ringRx, a0, a1);
        ctx.stroke();

        // Outer soft halo ring
        ctx.strokeStyle = k === 1 ? 'rgba(253, 224, 71, 0.22)' : 'rgba(56, 189, 248, 0.26)';
        ctx.lineWidth = Math.max(5.5, drawW * 0.011);
        ctx.beginPath();
        ctx.arc(0, 0, ringRx, a0 + 0.1, a1 - 0.1);
        ctx.stroke();
      }
      ctx.restore();

      // Sequential twinkle on the 4 inlaid elemental crests
      for (const ec of ELEMENT_CRESTS) {
        const pulse = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.1 + ec.phase), 2.6);
        const ex = ix(ec.u);
        const ey = iy(ec.v);
        const rad = drawW * 0.022;
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, rad);
        g.addColorStop(0, `rgba(${ec.color}, ${(pulse * 0.45).toFixed(3)})`);
        g.addColorStop(1, `rgba(${ec.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ex, ey, rad, rad * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising magical energy motes off the dueling ring
      for (const rp of RUNE_PARTICLES) {
        const life = ((t * rp.speed + rp.phase) % 1 + 1) % 1;
        const ang = rp.angle + t * 0.18;
        const px = platCx + Math.cos(ang) * ringRx;
        const py = platCy + Math.sin(ang) * ringRy - life * drawH * rp.rise;
        const alpha = Math.sin(life * Math.PI) * 0.78;
        ctx.fillStyle = `rgba(${rp.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rp.size * (1 - life * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. FLICKERING BRAZIER & TORCH FLAMES + RISING EMBERS
      for (const b of BRAZIERS) {
        drawFlickeringFlame(ctx, ix(b.u), iy(b.v), Math.max(8, drawW * 0.0115 * b.scale), t, b.phase);
      }

      for (const em of EMBER_SEEDS) {
        let su: number;
        let sv: number;
        if (em.sourceIdx < BRAZIERS.length) {
          su = BRAZIERS[em.sourceIdx].u;
          sv = BRAZIERS[em.sourceIdx].v - 0.018;
        } else {
          // Volcanic basalt gate embers rising gently
          su = 0.12 + (em.sourceIdx - BRAZIERS.length) * 0.04;
          sv = 0.62;
        }
        const life = ((t * em.speed + em.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.85;
        const ex = ix(su + em.driftX * life + Math.sin(t * 2.4 + em.phase) * 0.005);
        const ey = iy(sv - life * em.rise);
        ctx.fillStyle = life < 0.45
          ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
          : `rgba(249, 115, 22, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, em.radius * (1 - life * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. GOLDEN CHAMPION TROPHY GLEAM (diamond sparkle pulse)
      const trophySparkle = Math.pow(0.5 + 0.5 * Math.sin(t * 2.3), 6);
      if (trophySparkle > 0.05) {
        const tx = ix(0.492);
        const ty = iy(0.176);
        const sz = Math.max(6, drawW * 0.009) * (0.65 + trophySparkle * 0.7);
        ctx.fillStyle = `rgba(255, 255, 240, ${(trophySparkle * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(tx, ty - sz);
        ctx.lineTo(tx + sz * 0.24, ty - sz * 0.24);
        ctx.lineTo(tx + sz, ty);
        ctx.lineTo(tx + sz * 0.24, ty + sz * 0.24);
        ctx.lineTo(tx, ty + sz);
        ctx.lineTo(tx - sz * 0.24, ty + sz * 0.24);
        ctx.lineTo(tx - sz, ty);
        ctx.lineTo(tx - sz * 0.24, ty - sz * 0.24);
        ctx.closePath();
        ctx.fill();
      }

      // 9. FLOATING SUNLIT DUST MOTES drifting smoothly across the arena
      for (const m of DUST_MOTES) {
        const mu = m.baseU + Math.sin(t * m.speed + m.phase) * m.rx;
        const mv = m.baseV + Math.cos(t * m.speed * 0.85 + m.phase * 1.3) * m.ry;
        const alpha = 0.20 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.8 + m.phase), 2);
        ctx.fillStyle = `rgba(${m.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(mu), iy(mv), m.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 10. OCCASIONAL FESTIVAL CONFETTI gently tumbling down from the open sky
      for (const cf of CONFETTI_SEEDS) {
        const life = ((t * cf.speed + cf.phase) % 1 + 1) % 1;
        const cu = cf.startU + Math.sin(life * Math.PI * 3.8 + cf.phase) * cf.sway;
        const cv = -0.04 + life * 1.04;
        const alpha = life < 0.08 ? life / 0.08 : life > 0.86 ? (1 - life) / 0.14 : 0.86;
        const flip = Math.cos(t * cf.rotSpeed * 1.4 + cf.phase);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(ix(cu), iy(cv));
        ctx.rotate(t * cf.rotSpeed + cf.phase);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5 * Math.max(0.2, Math.abs(flip)), cf.w, cf.h * Math.max(0.2, Math.abs(flip)));
        ctx.restore();
      }
    };

    const startTime = performance.now();
    drawFrame(0);

    if (reduceMotion) {
      const roStatic =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              resize();
              drawFrame(0);
            })
          : null;
      roStatic?.observe(canvas);
      return () => roStatic?.disconnect();
    }

    const tick = (now: number) => {
      if (!pageVisible) {
        rafId = 0;
        return;
      }
      drawFrame((now - startTime) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      pageVisible = !document.hidden;
      if (pageVisible && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      } else if (!pageVisible && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            drawFrame((performance.now() - startTime) / 1000);
          })
        : null;
    ro?.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduceMotion]);

  return (
    <div
      className="absolute inset-0 pointer-events-none z-[4] overflow-hidden"
      aria-hidden="true"
    >
      {/* Living Tournament Arena animation layer: fluttering flags, spectators, flames, spotlights, platform energy, confetti & dust */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {LIGHT_HALOS.map((g, idx) => (
            <div
              key={`ta_halo_${idx}`}
              className="gz-aura-pulse absolute rounded-full"
              style={{
                left: `${g.x}%`,
                top: `${g.y}%`,
                width: `${g.w}%`,
                height: `${g.h}%`,
                transform: 'translate(-50%, -50%)',
                background: g.bg,
                animationDuration: g.dur,
                animationDelay: g.delay,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
