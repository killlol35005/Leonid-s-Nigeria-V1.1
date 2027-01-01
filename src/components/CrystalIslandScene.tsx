import { useEffect, useRef } from 'react';

interface CrystalIslandSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// ---------------------------------------------------------------------------
// Clipped water polygons aligned precisely to crystal_island_prism_sanctuary
// ---------------------------------------------------------------------------

// Upper-left terrace waterfall spilling into the mid-tier basin
const UPPER_WATERFALL_POLY: ReadonlyArray<[number, number]> = [
  [0.284, 0.300],
  [0.320, 0.302],
  [0.332, 0.405],
  [0.278, 0.405],
];

// Main left waterfall pouring from mid-tier basin into the central lagoon
const LEFT_WATERFALL_POLY: ReadonlyArray<[number, number]> = [
  [0.334, 0.435],
  [0.378, 0.440],
  [0.394, 0.594],
  [0.318, 0.590],
];

// Main right waterfall pouring into the central lagoon
const RIGHT_WATERFALL_POLY: ReadonlyArray<[number, number]> = [
  [0.422, 0.444],
  [0.458, 0.446],
  [0.470, 0.580],
  [0.412, 0.580],
];

// Elevated mid-tier basin connecting upper waterfall to the twin lower falls
const UPPER_BASIN_POLY: ReadonlyArray<[number, number]> = [
  [0.240, 0.398],
  [0.365, 0.408],
  [0.392, 0.446],
  [0.276, 0.448],
  [0.236, 0.418],
];

// Central glowing turquoise lagoon behind the carved crystal arch bridge
const CENTRAL_LAGOON_POLY: ReadonlyArray<[number, number]> = [
  [0.312, 0.578],
  [0.495, 0.546],
  [0.678, 0.556],
  [0.748, 0.596],
  [0.730, 0.654],
  [0.665, 0.668],
  [0.585, 0.648],
  [0.505, 0.692],
  [0.446, 0.724],
  [0.352, 0.710],
  [0.320, 0.635],
];

// Foreground curving stream emerging cleanly beneath the arch bridge
const FOREGROUND_STREAM_POLY: ReadonlyArray<[number, number]> = [
  [0.558, 0.732],
  [0.636, 0.714],
  [0.668, 0.752],
  [0.760, 0.808],
  [0.865, 0.892],
  [0.916, 1.0],
  [0.514, 1.0],
  [0.452, 0.922],
  [0.494, 0.824],
];

// Distant moonlit ocean strip on the right horizon
const HORIZON_SEA_POLY: ReadonlyArray<[number, number]> = [
  [0.612, 0.390],
  [1.0, 0.390],
  [1.0, 0.545],
  [0.706, 0.545],
  [0.650, 0.486],
];

// Continuous falling ribbon streaks shared across the 3 waterfalls
const FALL_STREAMS = Array.from({ length: 12 }, (_, i) => ({
  tFrac: (i + 0.5) / 12,
  speed: 0.54 + (i % 5) * 0.09,
  phase: (i * 0.61) % 1,
  segLen: 0.24 + (i % 3) * 0.07,
  widthFrac: 0.0022 + (i % 3) * 0.001,
  alpha: 0.44 + (i % 3) * 0.14,
}));

// Splash droplets jumping gently at the plunge pools of all 3 waterfalls
const SPLASH_DROPS = Array.from({ length: 24 }, (_, i) => ({
  fallIdx: i % 3,
  uOff: ((i * 29) % 100) / 100 - 0.5,
  speed: 0.65 + (i % 4) * 0.16,
  phase: i * 0.53,
  height: 0.018 + (i % 4) * 0.009,
  radius: 1.3 + (i % 3) * 0.85,
}));

// Subtle rising water bubbles in the central lagoon & foreground stream
const WATER_BUBBLES: ReadonlyArray<{ u: number; v: number; speed: number; phase: number; maxR: number }> = [
  { u: 0.422, v: 0.638, speed: 0.36, phase: 0.2, maxR: 5.2 },
  { u: 0.515, v: 0.612, speed: 0.31, phase: 1.3, maxR: 4.5 },
  { u: 0.592, v: 0.598, speed: 0.41, phase: 2.5, maxR: 5.6 },
  { u: 0.668, v: 0.618, speed: 0.34, phase: 3.7, maxR: 4.8 },
  { u: 0.588, v: 0.845, speed: 0.38, phase: 0.9, maxR: 5.0 },
  { u: 0.652, v: 0.905, speed: 0.33, phase: 2.1, maxR: 4.4 },
  { u: 0.548, v: 0.928, speed: 0.42, phase: 3.4, maxR: 4.8 },
];

// Gentle expanding ripples across the central lagoon
const LAGOON_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; speed: number; phase: number }> = [
  { u: 0.356, v: 0.594, rx: 0.052, ry: 0.018, speed: 0.38, phase: 0.0 },
  { u: 0.440, v: 0.582, rx: 0.044, ry: 0.015, speed: 0.34, phase: 0.45 },
  { u: 0.530, v: 0.608, rx: 0.068, ry: 0.020, speed: 0.26, phase: 0.2 },
  { u: 0.625, v: 0.600, rx: 0.058, ry: 0.018, speed: 0.28, phase: 0.7 },
  { u: 0.688, v: 0.618, rx: 0.046, ry: 0.014, speed: 0.32, phase: 0.5 },
];

// Luminous crystal clusters with varied hues, pulse speeds & sparkle locations
const CRYSTAL_GLOWS: ReadonlyArray<{
  u: number;
  v: number;
  r: number;
  rgb: string;
  speed: number;
  phase: number;
  strength: number;
}> = [
  // Colossal central citadel spire (turquoise, blue, violet, rose pink)
  { u: 0.506, v: 0.145, r: 0.064, rgb: '56, 240, 232', speed: 1.05, phase: 0.0, strength: 0.42 },
  { u: 0.476, v: 0.210, r: 0.046, rgb: '34, 211, 238', speed: 1.25, phase: 0.9, strength: 0.36 },
  { u: 0.556, v: 0.205, r: 0.048, rgb: '244, 114, 182', speed: 1.18, phase: 1.7, strength: 0.34 },
  { u: 0.448, v: 0.295, r: 0.040, rgb: '129, 140, 248', speed: 1.32, phase: 2.4, strength: 0.34 },
  { u: 0.588, v: 0.325, r: 0.044, rgb: '232, 121, 249', speed: 1.12, phase: 3.1, strength: 0.32 },
  { u: 0.525, v: 0.352, r: 0.036, rgb: '254, 240, 138', speed: 0.92, phase: 0.5, strength: 0.38 },
  { u: 0.638, v: 0.385, r: 0.044, rgb: '45, 212, 191', speed: 1.28, phase: 4.0, strength: 0.34 },
  { u: 0.422, v: 0.362, r: 0.034, rgb: '167, 139, 250', speed: 1.40, phase: 1.2, strength: 0.28 },
  // Left cliff crown & cave entrance crystals
  { u: 0.132, v: 0.145, r: 0.056, rgb: '45, 212, 191', speed: 1.15, phase: 2.0, strength: 0.34 },
  { u: 0.194, v: 0.236, r: 0.026, rgb: '192, 132, 252', speed: 1.45, phase: 0.6, strength: 0.30 },
  { u: 0.038, v: 0.530, r: 0.038, rgb: '251, 191, 36', speed: 1.22, phase: 2.8, strength: 0.32 },
  { u: 0.095, v: 0.556, r: 0.034, rgb: '192, 132, 252', speed: 1.35, phase: 3.6, strength: 0.30 },
  { u: 0.212, v: 0.542, r: 0.034, rgb: '251, 191, 36', speed: 1.18, phase: 4.4, strength: 0.32 },
  { u: 0.198, v: 0.692, r: 0.032, rgb: '251, 191, 36', speed: 1.28, phase: 1.1, strength: 0.30 },
  { u: 0.280, v: 0.562, r: 0.032, rgb: '251, 191, 36', speed: 1.14, phase: 2.2, strength: 0.28 },
  { u: 0.320, v: 0.630, r: 0.034, rgb: '34, 211, 238', speed: 1.30, phase: 0.4, strength: 0.34 },
  // Poolside, bridge & foreground crystals
  { u: 0.432, v: 0.684, r: 0.030, rgb: '34, 211, 238', speed: 1.42, phase: 1.9, strength: 0.34 },
  { u: 0.586, v: 0.695, r: 0.022, rgb: '103, 232, 249', speed: 1.60, phase: 3.2, strength: 0.38 },
  { u: 0.044, v: 0.875, r: 0.056, rgb: '34, 211, 238', speed: 1.08, phase: 4.1, strength: 0.32 },
  { u: 0.728, v: 0.902, r: 0.018, rgb: '232, 121, 249', speed: 1.75, phase: 2.6, strength: 0.34 },
];

// Subtle diagonal light beams rising from the landmark crystal spires
const LIGHT_BEAMS: ReadonlyArray<{
  u: number;
  v: number;
  len: number;
  width: number;
  angle: number;
  rgb: string;
  speed: number;
  phase: number;
}> = [
  { u: 0.506, v: 0.055, len: 0.28, width: 0.058, angle: -0.06, rgb: '125, 249, 255', speed: 0.65, phase: 0.0 },
  { u: 0.556, v: 0.145, len: 0.22, width: 0.042, angle: 0.18, rgb: '249, 168, 212', speed: 0.58, phase: 1.8 },
  { u: 0.474, v: 0.148, len: 0.20, width: 0.038, angle: -0.22, rgb: '165, 180, 252', speed: 0.72, phase: 3.1 },
  { u: 0.140, v: 0.088, len: 0.18, width: 0.036, angle: 0.26, rgb: '94, 234, 212', speed: 0.62, phase: 2.4 },
];

// Crisp 4-point twinkling star sparkles placed on crystal tips & bridge gems
const CRYSTAL_SPARKLES: ReadonlyArray<{
  u: number;
  v: number;
  size: number;
  color: string;
  speed: number;
  phase: number;
}> = [
  { u: 0.506, v: 0.050, size: 7.5, color: 'rgba(235, 255, 255, 0.95)', speed: 1.55, phase: 0.2 },
  { u: 0.478, v: 0.132, size: 5.8, color: 'rgba(207, 250, 254, 0.92)', speed: 1.85, phase: 1.1 },
  { u: 0.557, v: 0.138, size: 6.0, color: 'rgba(252, 231, 243, 0.92)', speed: 1.65, phase: 2.3 },
  { u: 0.455, v: 0.242, size: 4.8, color: 'rgba(224, 231, 255, 0.9)', speed: 2.05, phase: 3.4 },
  { u: 0.600, v: 0.258, size: 5.0, color: 'rgba(250, 232, 255, 0.9)', speed: 1.92, phase: 4.0 },
  { u: 0.646, v: 0.312, size: 5.2, color: 'rgba(204, 251, 241, 0.92)', speed: 1.78, phase: 0.8 },
  { u: 0.145, v: 0.068, size: 6.2, color: 'rgba(204, 251, 241, 0.92)', speed: 1.68, phase: 1.9 },
  { u: 0.036, v: 0.488, size: 4.8, color: 'rgba(254, 240, 138, 0.95)', speed: 1.95, phase: 2.7 },
  { u: 0.214, v: 0.512, size: 4.5, color: 'rgba(254, 240, 138, 0.92)', speed: 1.82, phase: 3.8 },
  { u: 0.324, v: 0.588, size: 5.0, color: 'rgba(207, 250, 254, 0.92)', speed: 2.15, phase: 0.5 },
  { u: 0.586, v: 0.684, size: 5.4, color: 'rgba(224, 242, 254, 0.95)', speed: 1.72, phase: 1.5 },
  { u: 0.518, v: 0.654, size: 4.2, color: 'rgba(245, 208, 254, 0.9)', speed: 2.25, phase: 2.9 },
  { u: 0.038, v: 0.822, size: 5.6, color: 'rgba(207, 250, 254, 0.92)', speed: 1.62, phase: 4.6 },
];

// Gentle twinkling sky stars across the starry indigo sky
const SKY_STARS = Array.from({ length: 28 }, (_, i) => ({
  u: 0.03 + ((i * 37) % 94) / 100,
  v: 0.03 + ((i * 19) % 24) / 100,
  size: 1.4 + (i % 3) * 0.9,
  speed: 1.1 + (i % 5) * 0.35,
  phase: i * 0.85,
}));

// Floating magical particles drifting around the citadel, cave, pool & foreground flora
const MAGIC_PARTICLES = Array.from({ length: 42 }, (_, i) => {
  const zone = i % 4;
  const baseU =
    zone === 0
      ? 0.41 + ((i * 17) % 24) / 100 // Around giant citadel
      : zone === 1
        ? 0.08 + ((i * 13) % 18) / 100 // Cave entrance & left plaza
        : zone === 2
          ? 0.34 + ((i * 23) % 36) / 100 // Above central lagoon & waterfalls
          : 0.72 + ((i * 19) % 24) / 100; // Right terrace & foreground stream
  const baseV =
    zone === 0 ? 0.38 : zone === 1 ? 0.58 : zone === 2 ? 0.66 : 0.72;
  const colors = [
    '94, 234, 212',   // turquoise
    '125, 211, 252',  // cyan-sky
    '216, 180, 254',  // soft violet
    '249, 168, 212',  // rose pink
    '254, 240, 138',  // subtle gold
  ];
  return {
    baseU,
    baseV,
    driftX: ((i * 11) % 9 - 4) * 0.011,
    rise: 0.14 + (i % 5) * 0.038,
    speed: 0.095 + (i % 5) * 0.025,
    phase: i * 0.37,
    radius: 1.5 + (i % 3) * 0.85,
    rgb: colors[i % colors.length],
  };
});

// Soft atmospheric mist wisps hovering near waterfall bases & cave threshold
const MIST_WISPS = Array.from({ length: 10 }, (_, i) => ({
  baseU: i < 4 ? 0.345 + (i % 4) * 0.034 : i < 7 ? 0.425 + (i % 3) * 0.024 : 0.12 + (i % 3) * 0.04,
  baseV: i < 4 ? 0.585 : i < 7 ? 0.575 : 0.515,
  drift: i < 7 ? 0.034 : 0.022,
  speed: 0.16 + (i % 4) * 0.035,
  phase: i * 0.72,
  rx: i < 7 ? 0.046 : 0.040,
  ry: i < 7 ? 0.022 : 0.024,
  alpha: i < 7 ? 0.17 : 0.11,
}));

// Subtle breeze-swaying tips on foreground ferns, curling right-terrace vines & lotus stems
const SWAY_FOLIAGE: ReadonlyArray<{
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  amp: number;
  speed: number;
  phase: number;
  color: string;
}> = [
  { x0: 0.056, y0: 0.865, dx: 0.064, dy: -0.088, amp: 0.008, speed: 0.92, phase: 0.0, color: 'rgba(45, 212, 191, 0.28)' },
  { x0: 0.068, y0: 0.910, dx: 0.056, dy: -0.044, amp: 0.006, speed: 1.05, phase: 1.2, color: 'rgba(34, 211, 238, 0.26)' },
  { x0: 0.822, y0: 0.545, dx: 0.042, dy: -0.072, amp: 0.007, speed: 0.85, phase: 2.1, color: 'rgba(196, 181, 253, 0.26)' },
  { x0: 0.875, y0: 0.562, dx: -0.026, dy: -0.062, amp: 0.006, speed: 0.98, phase: 0.7, color: 'rgba(94, 234, 212, 0.24)' },
  { x0: 0.864, y0: 0.968, dx: -0.018, dy: -0.095, amp: 0.008, speed: 0.88, phase: 3.0, color: 'rgba(45, 212, 191, 0.26)' },
  { x0: 0.946, y0: 0.962, dx: -0.032, dy: -0.082, amp: 0.007, speed: 1.02, phase: 1.6, color: 'rgba(34, 211, 238, 0.24)' },
];

// Soft compositor-only CSS pulsing lighting halos anchored to landmarks & water reflections
const CRYSTAL_HALOS: ReadonlyArray<{
  x: number;
  y: number;
  w: number;
  h: number;
  bg: string;
  dur: string;
  delay: string;
}> = [
  // Giant central crystal spire aura
  {
    x: 51.0,
    y: 23.0,
    w: 24,
    h: 34,
    bg: 'radial-gradient(ellipse at center, rgba(45,212,191,0.30) 0%, rgba(139,92,246,0.14) 48%, transparent 76%)',
    dur: '4.4s',
    delay: '0s',
  },
  // Citadel glowing doorway reflection
  {
    x: 52.5,
    y: 36.0,
    w: 10,
    h: 14,
    bg: 'radial-gradient(ellipse at center, rgba(254,240,138,0.34) 0%, rgba(45,212,191,0.14) 55%, transparent 78%)',
    dur: '3.2s',
    delay: '0.6s',
  },
  // Left mysterious crystal cave interior violet & gold prism light
  {
    x: 13.8,
    y: 44.0,
    w: 18,
    h: 28,
    bg: 'radial-gradient(ellipse at center, rgba(253,224,71,0.28) 0%, rgba(192,132,252,0.22) 44%, transparent 76%)',
    dur: '3.8s',
    delay: '0.4s',
  },
  // Ground reflection on left crystal-mosaic plaza
  {
    x: 19.0,
    y: 69.5,
    w: 22,
    h: 14,
    bg: 'radial-gradient(ellipse at center, rgba(103,232,249,0.22) 0%, rgba(192,132,252,0.10) 56%, transparent 76%)',
    dur: '4.8s',
    delay: '1.1s',
  },
  // Central turquoise lagoon surface luminescence
  {
    x: 51.0,
    y: 60.5,
    w: 30,
    h: 16,
    bg: 'radial-gradient(ellipse at center, rgba(45,212,191,0.28) 0%, rgba(56,189,248,0.12) 56%, transparent 78%)',
    dur: '3.6s',
    delay: '0.8s',
  },
  // Foreground stream cyan glow below bridge
  {
    x: 61.5,
    y: 86.0,
    w: 24,
    h: 18,
    bg: 'radial-gradient(ellipse at center, rgba(56,189,248,0.24) 0%, rgba(45,212,191,0.10) 56%, transparent 76%)',
    dur: '4.0s',
    delay: '1.5s',
  },
  // Crescent moon halo
  {
    x: 78.2,
    y: 13.8,
    w: 16,
    h: 22,
    bg: 'radial-gradient(circle, rgba(254,249,195,0.28) 0%, rgba(125,211,252,0.10) 48%, transparent 74%)',
    dur: '5.5s',
    delay: '0.3s',
  },
  // Distant Ice Kingdom snowy horizon glow
  {
    x: 92.5,
    y: 35.0,
    w: 16,
    h: 16,
    bg: 'radial-gradient(ellipse at center, rgba(186,230,253,0.24) 0%, transparent 74%)',
    dur: '5.0s',
    delay: '1.9s',
  },
  // Subtle environmental twilight aurora whisper across top sky
  {
    x: 42.0,
    y: 9.0,
    w: 58,
    h: 22,
    bg: 'radial-gradient(ellipse at center, rgba(56,189,248,0.14) 0%, rgba(192,132,252,0.10) 48%, transparent 78%)',
    dur: '7.5s',
    delay: '0.5s',
  },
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

function tracePoly(
  ctx: CanvasRenderingContext2D,
  poly: ReadonlyArray<[number, number]>,
  ix: (u: number) => number,
  iy: (v: number) => number,
) {
  poly.forEach(([u, v], idx) => {
    if (idx === 0) ctx.moveTo(ix(u), iy(v));
    else ctx.lineTo(ix(u), iy(v));
  });
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.02 || r <= 0.3) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r * 0.92, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r * 0.92, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function CrystalIslandScene({ reduceMotion = false }: CrystalIslandSceneProps) {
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

      // ================================================================
      // 1. TWINKLING SKY STARS & DISTANT MOONLIT SEA SHIMMER
      // ================================================================
      for (const st of SKY_STARS) {
        const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * st.speed + st.phase), 2);
        ctx.fillStyle = `rgba(255, 252, 230, ${(pulse * 0.68).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(st.u), iy(st.v), st.size * (0.8 + pulse * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, HORIZON_SEA_POLY, ix, iy);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i += 1) {
        const row = i / 11;
        const v = 0.402 + row * 0.132;
        const shift = Math.sin(t * (0.8 + (i % 3) * 0.25) + i * 1.4) * 0.018;
        const uCenter = 0.78 + Math.sin(i * 2.1) * 0.065 + shift;
        const halfW = 0.022 + row * 0.036;
        const alpha = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.7));
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
          : `rgba(165, 243, 252, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, drawH * 0.0022);
        ctx.beginPath();
        ctx.moveTo(ix(uCenter - halfW), iy(v));
        ctx.lineTo(ix(uCenter + halfW), iy(v));
        ctx.stroke();
      }
      ctx.restore();

      // ================================================================
      // 2. SUBTLE CRYSTAL LIGHT BEAMS & INDEPENDENT CRYSTAL GLOW PULSES
      // ================================================================
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const beam of LIGHT_BEAMS) {
        const fade = 0.24 + 0.20 * Math.sin(t * beam.speed + beam.phase);
        const bx = ix(beam.u);
        const by = iy(beam.v);
        const len = drawH * beam.len;
        const halfW = drawW * beam.width;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(beam.angle + Math.sin(t * 0.35 + beam.phase) * 0.025);
        const g = ctx.createLinearGradient(0, 0, 0, -len);
        g.addColorStop(0, `rgba(${beam.rgb}, ${(fade * 0.65).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${beam.rgb}, ${(fade * 0.22).toFixed(3)})`);
        g.addColorStop(1, `rgba(${beam.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.22, 0);
        ctx.lineTo(halfW * 0.22, 0);
        ctx.lineTo(halfW * 1.15, -len);
        ctx.lineTo(-halfW * 1.15, -len);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (const cr of CRYSTAL_GLOWS) {
        const pulse = 0.36 + 0.64 * Math.pow(0.5 + 0.5 * Math.sin(t * cr.speed + cr.phase), 1.8);
        const cx = ix(cr.u);
        const cy = iy(cr.v);
        const rad = drawW * cr.r;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
        g.addColorStop(0, `rgba(${cr.rgb}, ${(pulse * cr.strength).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${cr.rgb}, ${(pulse * cr.strength * 0.34).toFixed(3)})`);
        g.addColorStop(1, `rgba(${cr.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // ================================================================
      // 3. UPPER BASIN & ALL 3 CONTINUOUSLY FLOWING WATERFALLS
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, UPPER_BASIN_POLY, ix, iy);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i += 1) {
        const p = ((t * 0.32 + i * 0.17) % 1 + 1) % 1;
        const lx = 0.258 + p * 0.105;
        const ly = 0.415 + Math.sin(p * Math.PI) * 0.012 + (i % 2) * 0.012;
        ctx.strokeStyle = `rgba(224, 247, 255, ${(Math.sin(p * Math.PI) * 0.44).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, drawH * 0.0028);
        ctx.beginPath();
        ctx.moveTo(ix(lx - 0.014), iy(ly));
        ctx.lineTo(ix(lx + 0.014), iy(ly + 0.004));
        ctx.stroke();
      }
      ctx.restore();

      const drawWaterfall = (
        poly: ReadonlyArray<[number, number]>,
        topL: number,
        topR: number,
        topV: number,
        botL: number,
        botR: number,
        botV: number,
        speedMul: number,
      ) => {
        ctx.save();
        ctx.beginPath();
        tracePoly(ctx, poly, ix, iy);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const veil = 0.11 + Math.sin(t * 2.0) * 0.035;
        ctx.fillStyle = `rgba(186, 246, 255, ${veil.toFixed(3)})`;
        ctx.fillRect(
          ix(Math.min(topL, botL) - 0.015),
          iy(topV - 0.01),
          drawW * 0.10,
          drawH * (botV - topV + 0.03),
        );

        ctx.lineCap = 'round';
        for (const s of FALL_STREAMS) {
          const uTop = topL + s.tFrac * (topR - topL);
          const uBot = botL + s.tFrac * (botR - botL);
          for (let k = 0; k < 2; k += 1) {
            const head = ((t * s.speed * speedMul + s.phase + k * 0.5) % 1 + 1) % 1;
            const tail = Math.max(0, head - s.segLen);
            const v0 = topV + tail * (botV - topV);
            const v1 = topV + head * (botV - topV);
            const u0 = uTop + (uBot - uTop) * tail;
            const u1 = uTop + (uBot - uTop) * head;
            const fade = Math.sin(head * Math.PI);
            const g = ctx.createLinearGradient(ix(u0), iy(v0), ix(u1), iy(v1));
            g.addColorStop(0, 'rgba(224, 247, 255, 0)');
            g.addColorStop(0.5, `rgba(240, 253, 255, ${(s.alpha * fade).toFixed(3)})`);
            g.addColorStop(1, 'rgba(103, 232, 249, 0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = Math.max(1.5, drawW * s.widthFrac);
            ctx.beginPath();
            ctx.moveTo(ix(u0), iy(v0));
            ctx.lineTo(ix(u1), iy(v1));
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      drawWaterfall(UPPER_WATERFALL_POLY, 0.286, 0.318, 0.302, 0.282, 0.328, 0.405, 1.05);
      drawWaterfall(LEFT_WATERFALL_POLY, 0.336, 0.375, 0.438, 0.324, 0.388, 0.590, 0.96);
      drawWaterfall(RIGHT_WATERFALL_POLY, 0.424, 0.455, 0.445, 0.416, 0.465, 0.580, 1.0);

      // Animated plunge foam rings & bouncing droplets at all 3 waterfall bases
      const plungeBases: ReadonlyArray<{ u: number; v: number; w: number }> = [
        { u: 0.306, v: 0.404, w: 0.044 },
        { u: 0.356, v: 0.590, w: 0.072 },
        { u: 0.440, v: 0.578, w: 0.056 },
      ];
      for (let i = 0; i < plungeBases.length; i += 1) {
        const pb = plungeBases[i];
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.55 + k * 0.5 + i * 0.27) % 1 + 1) % 1;
          ctx.strokeStyle = `rgba(235, 254, 255, ${(Math.sin(p * Math.PI) * 0.52).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.3, drawH * 0.0024);
          ctx.beginPath();
          ctx.ellipse(
            ix(pb.u),
            iy(pb.v),
            drawW * pb.w * (0.35 + p * 0.52),
            drawH * 0.011 * (0.4 + p * 0.55),
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
      }

      for (const d of SPLASH_DROPS) {
        const pb = plungeBases[d.fallIdx];
        const p = ((t * d.speed + d.phase) % 1 + 1) % 1;
        const u = pb.u + d.uOff * (pb.w * 0.9 + p * 0.025);
        const v = pb.v - Math.sin(p * Math.PI) * d.height;
        ctx.fillStyle = `rgba(240, 253, 255, ${(Math.sin(p * Math.PI) * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), d.radius * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 4. CENTRAL LAGOON POOL: RIPPLES, REFLECTIONS & FOREGROUND STREAM
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, CENTRAL_LAGOON_POLY, ix, iy);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';

      // Soft pulsing crystal reflections shimmering across the lagoon surface
      const refls: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; rgb: string; ph: number }> = [
        { u: 0.515, v: 0.585, rx: 0.095, ry: 0.036, rgb: '56, 240, 232', ph: 0.0 },
        { u: 0.578, v: 0.576, rx: 0.068, ry: 0.028, rgb: '244, 114, 182', ph: 1.5 },
        { u: 0.440, v: 0.625, rx: 0.078, ry: 0.032, rgb: '125, 211, 252', ph: 2.8 },
      ];
      for (const rf of refls) {
        const pulse = 0.4 + 0.6 * Math.sin(t * 1.15 + rf.ph);
        const g = ctx.createRadialGradient(
          ix(rf.u + Math.sin(t * 0.7 + rf.ph) * 0.008),
          iy(rf.v),
          0,
          ix(rf.u),
          iy(rf.v),
          drawW * rf.rx,
        );
        g.addColorStop(0, `rgba(${rf.rgb}, ${(pulse * 0.22).toFixed(3)})`);
        g.addColorStop(1, `rgba(${rf.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ix(rf.u), iy(rf.v), drawW * rf.rx, drawH * rf.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expanding gentle water ripples
      for (const rp of LAGOON_RIPPLES) {
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * rp.speed + rp.phase + k * 0.5) % 1 + 1) % 1;
          ctx.strokeStyle = `rgba(224, 252, 255, ${(Math.sin(p * Math.PI) * 0.36).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.1, drawH * 0.002);
          ctx.beginPath();
          ctx.ellipse(
            ix(rp.u),
            iy(rp.v),
            drawW * rp.rx * (0.28 + p * 0.72),
            drawH * rp.ry * (0.28 + p * 0.72),
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
      }

      // Drifting surface caustic shimmer lines
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i += 1) {
        const p = ((t * 0.19 + i * 0.125) % 1 + 1) % 1;
        const u = 0.36 + p * 0.32;
        const v = 0.578 + ((i * 19) % 11) * 0.010;
        const alpha = Math.sin(p * Math.PI) * 0.38;
        ctx.strokeStyle = `rgba(224, 253, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, drawH * 0.0022);
        ctx.beginPath();
        ctx.moveTo(ix(u - 0.018), iy(v));
        ctx.quadraticCurveTo(
          ix(u),
          iy(v + Math.sin(t * 2.2 + i) * 0.004),
          ix(u + 0.018),
          iy(v),
        );
        ctx.stroke();
      }
      ctx.restore();

      // Foreground stream curving continuously out from under the arch bridge
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, FOREGROUND_STREAM_POLY, ix, iy);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const streamAmbient = 0.10 + Math.sin(t * 1.4) * 0.03;
      ctx.fillStyle = `rgba(103, 232, 249, ${streamAmbient.toFixed(3)})`;
      ctx.fillRect(ix(0.44), iy(0.71), drawW * 0.48, drawH * 0.30);

      for (let i = 0; i < 10; i += 1) {
        const p = ((t * 0.25 + i * 0.10) % 1 + 1) % 1;
        const lane = ((i % 3) - 1) * 0.036;
        const u0 = 0.605 + p * 0.065 + lane * (0.4 + p * 0.8);
        const v0 = 0.728 + p * 0.25;
        const u1 = u0 + 0.022 + lane * 0.25;
        const v1 = Math.min(0.995, v0 + 0.048);
        const fade = Math.sin(p * Math.PI);
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(240, 253, 255, ${(fade * 0.56).toFixed(3)})`
          : `rgba(165, 243, 252, ${(fade * 0.44).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, drawW * (0.0028 + p * 0.0024));
        ctx.beginPath();
        ctx.moveTo(ix(u0), iy(v0));
        ctx.quadraticCurveTo(
          ix((u0 + u1) * 0.5 + Math.sin(t * 1.9 + i) * 0.008),
          iy((v0 + v1) * 0.5),
          ix(u1),
          iy(v1),
        );
        ctx.stroke();
      }
      ctx.restore();

      // Occasional delicate bubbles popping on lagoon & foreground stream
      for (const b of WATER_BUBBLES) {
        const life = ((t * b.speed + b.phase) % 1 + 1) % 1;
        const bx = ix(b.u);
        const by = iy(b.v);
        if (life < 0.76) {
          const grow = life / 0.76;
          const r = b.maxR * Math.sin(grow * Math.PI * 0.5);
          ctx.strokeStyle = `rgba(230, 254, 255, ${(0.58 * grow).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(bx, by, r, r * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const pop = (life - 0.76) / 0.24;
          ctx.strokeStyle = `rgba(240, 253, 255, ${((1 - pop) * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(bx, by, b.maxR * (1 + pop * 0.8), b.maxR * 0.56 * (1 + pop * 0.8), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // ================================================================
      // 5. SOFT ATMOSPHERIC MIST / FOG WISPS
      // ================================================================
      for (const m of MIST_WISPS) {
        const life = ((t * m.speed + m.phase) % 1 + 1) % 1;
        const mu = m.baseU + Math.sin(life * Math.PI * 2 + m.phase) * m.drift;
        const mv = m.baseV - life * 0.025;
        const radX = drawW * (m.rx + life * 0.015);
        const radY = drawH * (m.ry + life * 0.008);
        const alpha = Math.sin(life * Math.PI) * m.alpha;
        const g = ctx.createRadialGradient(ix(mu), iy(mv), radX * 0.1, ix(mu), iy(mv), radX);
        g.addColorStop(0, `rgba(224, 247, 255, ${alpha.toFixed(3)})`);
        g.addColorStop(0.6, `rgba(186, 230, 253, ${(alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.save();
        ctx.translate(ix(mu), iy(mv));
        ctx.scale(1, radY / Math.max(1, radX));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, radX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================================================================
      // 6. GENTLE SWAYING MAGICAL FERNS & VINES
      // ================================================================
      ctx.lineCap = 'round';
      for (const f of SWAY_FOLIAGE) {
        const sway = Math.sin(t * f.speed + f.phase) * f.amp;
        const x0 = ix(f.x0);
        const y0 = iy(f.y0);
        const x1 = ix(f.x0 + f.dx + sway);
        const y1 = iy(f.y0 + f.dy + Math.abs(sway) * 0.2);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = Math.max(1.8, drawW * 0.0024);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(
          (x0 + x1) * 0.5 - drawW * 0.006,
          (y0 + y1) * 0.5 - drawH * 0.010,
          x1,
          y1,
        );
        ctx.stroke();
      }

      // ================================================================
      // 7. SPARKLING CRYSTAL TIPS & FLOATING MAGICAL PARTICLES
      // ================================================================
      for (const sp of CRYSTAL_SPARKLES) {
        const wave = Math.sin(t * sp.speed + sp.phase);
        const twinkle = wave > 0.1 ? Math.pow((wave - 0.1) / 0.9, 1.5) : 0;
        drawFourPointStar(
          ctx,
          ix(sp.u),
          iy(sp.v),
          sp.size * (0.55 + twinkle * 0.85),
          sp.color,
          twinkle * 0.95,
        );
      }

      for (const mp of MAGIC_PARTICLES) {
        const life = ((t * mp.speed + mp.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.88;
        const pu = mp.baseU + mp.driftX * life + Math.sin(t * 1.45 + mp.phase) * 0.010;
        const pv = mp.baseV - life * mp.rise;
        const px = ix(pu);
        const py = iy(pv);
        const r = mp.radius * (0.75 + Math.sin(t * 2.5 + mp.phase) * 0.25);

        const g = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
        g.addColorStop(0, `rgba(${mp.rgb}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${mp.rgb}, ${(alpha * 0.26).toFixed(3)})`);
        g.addColorStop(1, `rgba(${mp.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, r * 0.55), 0, Math.PI * 2);
        ctx.fill();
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
      {/* Living Crystal Island animation layer: crystal glow/beams/sparkles, 3 waterfalls, splashes, lagoon ripples, stream flow, mist, swaying flora & magic motes */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {CRYSTAL_HALOS.map((h, idx) => (
            <div
              key={`ci_halo_${idx}`}
              className="gz-aura-pulse absolute rounded-full"
              style={{
                left: `${h.x}%`,
                top: `${h.y}%`,
                width: `${h.w}%`,
                height: `${h.h}%`,
                transform: 'translate(-50%, -50%)',
                background: h.bg,
                animationDuration: h.dur,
                animationDelay: h.delay,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
