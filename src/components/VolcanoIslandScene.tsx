import { useEffect, useRef } from 'react';

interface VolcanoIslandSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Clipped lava river and distant waterfall polygons aligned precisely to volcano_island_open_plaza
const UPPER_LEFT_RIVER_POLY: ReadonlyArray<[number, number]> = [
  [0.258, 0.305], [0.206, 0.348], [0.246, 0.386], [0.322, 0.410], [0.340, 0.448],
  [0.286, 0.448], [0.244, 0.414], [0.188, 0.384], [0.178, 0.352], [0.236, 0.305],
];

const LEFT_WATERFALL_POLY: ReadonlyArray<[number, number]> = [
  [0.285, 0.422], [0.340, 0.422], [0.344, 0.482], [0.292, 0.482],
];

const UPPER_RIGHT_RIVER_POLY: ReadonlyArray<[number, number]> = [
  [0.728, 0.356], [0.752, 0.360], [0.718, 0.428], [0.668, 0.465],
  [0.624, 0.462], [0.652, 0.422], [0.706, 0.394],
];

const RIGHT_WATERFALL_POLY: ReadonlyArray<[number, number]> = [
  [0.638, 0.420], [0.692, 0.415], [0.678, 0.476], [0.624, 0.476],
];

const LOWER_LEFT_RIVER_POLY: ReadonlyArray<[number, number]> = [
  [0.168, 0.822], [0.240, 0.822], [0.204, 1.0], [0.072, 1.0],
];

const LOWER_RIGHT_RIVER_POLY: ReadonlyArray<[number, number]> = [
  [0.748, 0.818], [0.818, 0.818], [0.905, 1.0], [0.788, 1.0],
];

// Volcano flank magma vein paths flowing down from the crater
const FLANK_STREAMS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[0.298, 0.148], [0.285, 0.228], [0.258, 0.308]],
  [[0.318, 0.168], [0.312, 0.258], [0.305, 0.332]],
  [[0.338, 0.158], [0.352, 0.246], [0.368, 0.320]],
];

// Continuous molten flow streaks inside both distant lava waterfalls behind the plaza rim
const FALL_STREAMS = Array.from({ length: 10 }, (_, i) => ({
  tFrac: (i + 0.5) / 10,
  speed: 0.48 + (i % 5) * 0.08,
  phase: (i * 0.63) % 1,
  segLen: 0.28 + (i % 3) * 0.08,
  widthFrac: 0.0024 + (i % 3) * 0.001,
  alpha: 0.40 + (i % 3) * 0.11,
}));

// Subtle molten sparks popping behind the low stone rim where the twin waterfalls drop out of sight
const LAVA_SPLASHES = Array.from({ length: 10 }, (_, i) => ({
  side: i % 2,
  uOff: ((i * 23) % 100) / 100 - 0.5,
  speed: 0.56 + (i % 4) * 0.13,
  phase: i * 0.77,
  height: 0.018 + (i % 4) * 0.009,
  radius: 1.4 + (i % 3) * 0.8,
}));

// Glowing ground fissure cracks tucked flush inside the basalt floor & carved stone medallion seams
const GROUND_CRACKS: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number; strength: number }> = [
  // Center foreground curved plaza
  { u: 0.485, v: 0.918, rx: 0.036, ry: 0.018, phase: 0.0, strength: 0.42 },
  { u: 0.442, v: 0.958, rx: 0.030, ry: 0.016, phase: 1.4, strength: 0.46 },
  { u: 0.525, v: 0.946, rx: 0.028, ry: 0.014, phase: 2.7, strength: 0.36 },
  { u: 0.468, v: 0.980, rx: 0.026, ry: 0.012, phase: 3.9, strength: 0.44 },
  // Left rocky obelisk terrace & outer plaza rim seams
  { u: 0.135, v: 0.562, rx: 0.034, ry: 0.016, phase: 0.8, strength: 0.38 },
  { u: 0.172, v: 0.592, rx: 0.028, ry: 0.014, phase: 2.2, strength: 0.34 },
  { u: 0.228, v: 0.642, rx: 0.026, ry: 0.014, phase: 1.5, strength: 0.32 },
  // Delicate glowing seams along the outer edge of the central carved circular stone medallion
  { u: 0.416, v: 0.692, rx: 0.022, ry: 0.012, phase: 0.9, strength: 0.32 },
  { u: 0.562, v: 0.722, rx: 0.022, ry: 0.012, phase: 2.6, strength: 0.32 },
  // Outer right plaza rim seam & dragon cave ledge / inner wall magma veins
  { u: 0.754, v: 0.648, rx: 0.026, ry: 0.014, phase: 3.1, strength: 0.32 },
  { u: 0.790, v: 0.585, rx: 0.036, ry: 0.016, phase: 1.1, strength: 0.36 },
  { u: 0.835, v: 0.612, rx: 0.030, ry: 0.014, phase: 2.8, strength: 0.34 },
  { u: 0.818, v: 0.432, rx: 0.032, ry: 0.044, phase: 0.5, strength: 0.40 },
  { u: 0.836, v: 0.495, rx: 0.030, ry: 0.040, phase: 1.9, strength: 0.42 },
];

// Rising volcanic smoke plume puffs drifting naturally rightward from the crater
const SMOKE_PUFFS = Array.from({ length: 12 }, (_, i) => ({
  phase: i / 12,
  speed: 0.068 + (i % 3) * 0.012,
  spreadY: ((i * 17) % 10 - 5) * 0.0038,
  baseR: 0.028 + (i % 4) * 0.006,
}));

// Occasional natural mini eruption ejecta particles shooting upward from the crater
const ERUPTION_PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  vx: (((i * 29) % 100) / 100 - 0.5) * 0.095,
  vy: 0.085 + (i % 5) * 0.022,
  size: 1.9 + (i % 3) * 1.1,
  delay: (i % 4) * 0.08,
}));

// Floating glowing embers rising across background waterfalls, corner rivers, dragon cave & volcano
const EMBER_SEEDS = Array.from({ length: 30 }, (_, i) => ({
  baseU:
    i < 8
      ? 0.27 + (i % 4) * 0.022
      : i < 15
        ? 0.62 + (i % 4) * 0.022
        : i < 22
          ? 0.10 + (i % 4) * 0.036
          : 0.78 + (i % 4) * 0.034,
  baseV: i < 8 ? 0.47 : i < 15 ? 0.47 : i < 22 ? 0.94 : 0.54,
  driftX: ((i * 19) % 11 - 5) * 0.009,
  rise: 0.12 + (i % 5) * 0.042,
  speed: 0.16 + (i % 5) * 0.048,
  phase: i * 0.43,
  radius: 1.2 + (i % 3) * 0.8,
}));

// Gentle falling volcanic ash flakes drifting diagonally in the dusk breeze
const ASH_SEEDS = Array.from({ length: 24 }, (_, i) => ({
  startU: 0.04 + ((i * 31) % 92) / 100,
  speed: 0.042 + (i % 5) * 0.011,
  phase: i * 0.29,
  sway: 0.022 + (i % 3) * 0.010,
  radius: 1.2 + (i % 3) * 0.75,
  alpha: 0.28 + (i % 3) * 0.12,
}));

// Glowing volcanic crystals pulsing gently with tiny sparkles
const CRYSTAL_GLOWS: ReadonlyArray<{ u: number; v: number; r: number; color: string; phase: number }> = [
  // Cyan / Crystal Island mineral accents
  { u: 0.172, v: 0.658, r: 0.028, color: '34, 211, 238', phase: 0.2 },
  { u: 0.652, v: 0.942, r: 0.028, color: '45, 212, 191', phase: 2.5 },
  { u: 0.848, v: 0.642, r: 0.026, color: '34, 211, 238', phase: 3.7 },
  { u: 0.585, v: 0.318, r: 0.056, color: '45, 212, 191', phase: 0.9 },
  // Amber / fire crystals
  { u: 0.036, v: 0.610, r: 0.034, color: '251, 146, 60', phase: 0.6 },
  { u: 0.902, v: 0.145, r: 0.038, color: '251, 191, 36', phase: 1.9 },
  { u: 0.922, v: 0.525, r: 0.044, color: '249, 115, 22', phase: 3.1 },
  { u: 0.915, v: 0.875, r: 0.040, color: '251, 146, 60', phase: 4.3 },
  { u: 0.585, v: 0.888, r: 0.026, color: '251, 191, 36', phase: 2.1 },
  // Violet crystals
  { u: 0.972, v: 0.235, r: 0.032, color: '192, 132, 252', phase: 1.2 },
  { u: 0.958, v: 0.612, r: 0.038, color: '168, 85, 247', phase: 2.8 },
  { u: 0.690, v: 0.520, r: 0.034, color: '192, 132, 252', phase: 4.0 },
];

// Gentle breeze-swaying volcanic palm fronds & spiky agave tufts
const SWAY_FRONDS: ReadonlyArray<{ x0: number; y0: number; dx: number; dy: number; amp: number; speed: number; phase: number; color: string }> = [
  { x0: 0.042, y0: 0.340, dx: 0.050, dy: -0.025, amp: 0.008, speed: 0.95, phase: 0.0, color: 'rgba(130, 108, 62, 0.28)' },
  { x0: 0.042, y0: 0.340, dx: -0.038, dy: 0.035, amp: 0.007, speed: 1.05, phase: 1.1, color: 'rgba(110, 92, 50, 0.25)' },
  { x0: 0.148, y0: 0.360, dx: 0.040, dy: -0.020, amp: 0.007, speed: 0.90, phase: 2.0, color: 'rgba(130, 108, 62, 0.26)' },
  { x0: 0.672, y0: 0.335, dx: -0.038, dy: -0.018, amp: 0.008, speed: 0.88, phase: 2.8, color: 'rgba(128, 104, 58, 0.28)' },
  { x0: 0.276, y0: 0.840, dx: -0.022, dy: -0.038, amp: 0.005, speed: 1.35, phase: 0.7, color: 'rgba(218, 128, 64, 0.22)' },
  { x0: 0.356, y0: 0.892, dx: 0.018, dy: -0.036, amp: 0.005, speed: 1.28, phase: 1.9, color: 'rgba(218, 128, 64, 0.22)' },
];

// Soft CSS pulsing lighting halos anchored to crater, background rim waterfalls, foreground rivers, dragon cave & Crystal Island
const VOLCANO_HALOS: ReadonlyArray<{
  x: number; y: number; w: number; h: number; bg: string; dur: string; delay: string;
}> = [
  // Massive volcano crater molten glow
  { x: 30.2, y: 12.8, w: 20, h: 20, bg: 'radial-gradient(ellipse at center, rgba(254,215,170,0.40) 0%, rgba(249,115,22,0.22) 45%, transparent 76%)', dur: '3.2s', delay: '0s' },
  // Distant left & right waterfall ambient glow behind the low stone rim
  { x: 31.4, y: 45.2, w: 14, h: 10, bg: 'radial-gradient(ellipse at center, rgba(251,146,60,0.28) 0%, rgba(234,88,12,0.12) 56%, transparent 78%)', dur: '2.7s', delay: '0.4s' },
  { x: 66.2, y: 44.8, w: 14, h: 10, bg: 'radial-gradient(ellipse at center, rgba(251,146,60,0.28) 0%, rgba(234,88,12,0.12) 56%, transparent 78%)', dur: '2.9s', delay: '1.1s' },
  // Foreground corner river warm glow reflections
  { x: 17.5, y: 91.0, w: 18, h: 22, bg: 'radial-gradient(ellipse at center, rgba(249,115,22,0.30) 0%, rgba(234,88,12,0.12) 55%, transparent 76%)', dur: '2.8s', delay: '0.6s' },
  { x: 82.0, y: 90.5, w: 18, h: 22, bg: 'radial-gradient(ellipse at center, rgba(249,115,22,0.30) 0%, rgba(234,88,12,0.12) 55%, transparent 76%)', dur: '3.0s', delay: '1.3s' },
  // Dragon cave inner glow & hanging iron lanterns
  { x: 82.8, y: 45.0, w: 16, h: 28, bg: 'radial-gradient(ellipse at center, rgba(239,68,68,0.28) 0%, rgba(249,115,22,0.12) 52%, transparent 76%)', dur: '3.4s', delay: '0.5s' },
  { x: 77.2, y: 43.2, w: 6.5, h: 11, bg: 'radial-gradient(circle, rgba(254,240,138,0.52) 0%, rgba(251,146,60,0.18) 52%, transparent 76%)', dur: '2.1s', delay: '0.3s' },
  { x: 85.8, y: 37.5, w: 6.5, h: 11, bg: 'radial-gradient(circle, rgba(254,240,138,0.52) 0%, rgba(251,146,60,0.18) 52%, transparent 76%)', dur: '2.3s', delay: '0.9s' },
  // Carved dragon head eyes ember glint
  { x: 81.6, y: 25.8, w: 3, h: 4.5, bg: 'radial-gradient(circle, rgba(251,146,60,0.68) 0%, transparent 72%)', dur: '3.6s', delay: '0.2s' },
  { x: 84.0, y: 25.2, w: 3, h: 4.5, bg: 'radial-gradient(circle, rgba(251,146,60,0.68) 0%, transparent 72%)', dur: '3.6s', delay: '0.2s' },
  // Distant Crystal Island horizon beacon
  { x: 58.5, y: 31.8, w: 15, h: 16, bg: 'radial-gradient(ellipse at center, rgba(45,212,191,0.34) 0%, rgba(6,182,212,0.10) 56%, transparent 76%)', dur: '4.0s', delay: '0.7s' },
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

export function VolcanoIslandScene({ reduceMotion = false }: VolcanoIslandSceneProps) {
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

      // Occasional natural mini-eruption envelope every ~16 seconds (duration ~2.6s)
      const eruptCycle = t % 16;
      const eruptActive = eruptCycle > 12.6 && eruptCycle < 15.2;
      const eruptProg = eruptActive ? (eruptCycle - 12.6) / 2.6 : 0;
      const eruptIntensity = eruptActive ? Math.sin(eruptProg * Math.PI) : 0;

      // ================================================================
      // 1. VOLCANO CRATER SMOKE PLUME & OCCASIONAL MINI ERUPTION
      // ================================================================
      for (const puff of SMOKE_PUFFS) {
        const life = ((t * puff.speed + puff.phase) % 1 + 1) % 1;
        const pu = 0.296 + life * 0.245 + Math.sin(t * 0.55 + puff.phase * 7) * 0.014;
        const pv = 0.118 - life * 0.135 + puff.spreadY + Math.cos(t * 0.48 + puff.phase * 5) * 0.008;
        const rad = drawW * (puff.baseR + life * 0.036 + eruptIntensity * 0.012);
        const alpha = Math.sin(life * Math.PI) * (0.20 + eruptIntensity * 0.14);

        const g = ctx.createRadialGradient(ix(pu), iy(pv), rad * 0.1, ix(pu), iy(pv), rad);
        if (life < 0.28) {
          g.addColorStop(0, `rgba(255, 168, 92, ${(alpha * 0.95).toFixed(3)})`);
          g.addColorStop(0.55, `rgba(128, 102, 92, ${(alpha * 0.72).toFixed(3)})`);
        } else {
          g.addColorStop(0, `rgba(120, 108, 108, ${(alpha * 0.85).toFixed(3)})`);
          g.addColorStop(0.55, `rgba(92, 82, 88, ${(alpha * 0.45).toFixed(3)})`);
        }
        g.addColorStop(1, 'rgba(80, 72, 78, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ix(pu), iy(pv), rad * 1.35, rad * 0.78, -0.18, 0, Math.PI * 2);
        ctx.fill();
      }

      if (eruptActive) {
        // Warm subtle crater flash during mini eruption
        const flashR = drawW * (0.14 + eruptIntensity * 0.05);
        const fg = ctx.createRadialGradient(ix(0.302), iy(0.125), flashR * 0.05, ix(0.302), iy(0.125), flashR);
        fg.addColorStop(0, `rgba(254, 240, 138, ${(eruptIntensity * 0.45).toFixed(3)})`);
        fg.addColorStop(0.5, `rgba(249, 115, 22, ${(eruptIntensity * 0.26).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(ix(0.302), iy(0.125), flashR, 0, Math.PI * 2);
        ctx.fill();

        // Arcing molten droplets thrown gently from the crater rim
        for (const ep of ERUPTION_PARTICLES) {
          const lp = Math.max(0, Math.min(1, (eruptProg - ep.delay) / (1 - ep.delay)));
          if (lp <= 0 || lp >= 1) continue;
          const u = 0.302 + ep.vx * lp;
          const v = 0.122 - ep.vy * lp + 0.165 * lp * lp;
          ctx.fillStyle = `rgba(254, 240, 138, ${((1 - lp) * 0.92).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ix(u), iy(v), ep.size * (1 - lp * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ================================================================
      // 2. VOLCANO FLANK LAVA STREAMS (gentle pulsing molten flow)
      // ================================================================
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      FLANK_STREAMS.forEach((pts, sIdx) => {
        const pulse = 0.34 + 0.24 * Math.sin(t * 2.1 + sIdx * 1.4);
        ctx.strokeStyle = `rgba(254, 215, 110, ${pulse.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.8, drawW * 0.0032);
        ctx.setLineDash([drawW * 0.022, drawW * 0.028]);
        ctx.lineDashOffset = -(t * 18 + sIdx * 14);
        ctx.beginPath();
        pts.forEach(([u, v], i) => {
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        });
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();

      // ================================================================
      // 3. FLOWING UPPER LAVA RIVERS & TWIN LAVA WATERFALLS
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, UPPER_LEFT_RIVER_POLY, ix, iy);
      tracePoly(ctx, UPPER_RIGHT_RIVER_POLY, ix, iy);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const riverGlow = 0.14 + Math.sin(t * 1.8) * 0.05;
      ctx.fillStyle = `rgba(255, 190, 60, ${riverGlow.toFixed(3)})`;
      ctx.fillRect(ix(0.16), iy(0.30), drawW * 0.60, drawH * 0.19);
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i += 1) {
        const p = ((t * 0.28 + i * 0.17) % 1 + 1) % 1;
        // Left upper stream ribbons
        const lx = 0.20 + p * 0.15;
        const ly = 0.345 + p * 0.088;
        ctx.strokeStyle = `rgba(255, 240, 150, ${(Math.sin(p * Math.PI) * 0.48).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, drawW * 0.004);
        ctx.beginPath();
        ctx.moveTo(ix(lx - 0.014), iy(ly - 0.007));
        ctx.quadraticCurveTo(ix(lx), iy(ly + 0.004), ix(lx + 0.018), iy(ly + 0.010));
        ctx.stroke();

        // Right upper stream ribbons
        const rx = 0.728 - p * 0.11;
        const ry = 0.372 + p * 0.082;
        ctx.beginPath();
        ctx.moveTo(ix(rx + 0.012), iy(ry - 0.008));
        ctx.quadraticCurveTo(ix(rx), iy(ry + 0.002), ix(rx - 0.014), iy(ry + 0.010));
        ctx.stroke();
      }
      ctx.restore();

      // Twin lava waterfalls plunging continuously into the two pools
      const drawLavaFall = (
        poly: ReadonlyArray<[number, number]>,
        topL: number, topR: number, topV: number,
        botL: number, botR: number, botV: number,
      ) => {
        ctx.save();
        ctx.beginPath();
        tracePoly(ctx, poly, ix, iy);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const glow = 0.18 + Math.sin(t * 2.4) * 0.05;
        ctx.fillStyle = `rgba(255, 200, 80, ${glow.toFixed(3)})`;
        ctx.fillRect(ix(Math.min(topL, botL) - 0.02), iy(topV - 0.01), drawW * 0.12, drawH * (botV - topV + 0.04));

        ctx.lineCap = 'round';
        for (const s of FALL_STREAMS) {
          const uTop = topL + s.tFrac * (topR - topL);
          const uBot = botL + s.tFrac * (botR - botL);
          for (let k = 0; k < 2; k += 1) {
            const head = ((t * s.speed + s.phase + k * 0.5) % 1 + 1) % 1;
            const tail = Math.max(0, head - s.segLen);
            const v0 = topV + tail * (botV - topV);
            const v1 = topV + head * (botV - topV);
            const u0 = uTop + (uBot - uTop) * tail;
            const u1 = uTop + (uBot - uTop) * head;
            const fade = Math.sin(head * Math.PI);
            const g = ctx.createLinearGradient(ix(u0), iy(v0), ix(u1), iy(v1));
            g.addColorStop(0, 'rgba(255, 235, 130, 0)');
            g.addColorStop(0.5, `rgba(255, 244, 165, ${(s.alpha * fade).toFixed(3)})`);
            g.addColorStop(1, 'rgba(255, 180, 60, 0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = Math.max(1.8, drawW * s.widthFrac);
            ctx.beginPath();
            ctx.moveTo(ix(u0), iy(v0));
            ctx.lineTo(ix(u1), iy(v1));
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      drawLavaFall(LEFT_WATERFALL_POLY, 0.289, 0.336, 0.422, 0.295, 0.341, 0.482);
      drawLavaFall(RIGHT_WATERFALL_POLY, 0.642, 0.688, 0.418, 0.628, 0.674, 0.476);

      // ================================================================
      // 4. DISTANT WATERFALL SPARKS & FOREGROUND CORNER LAVA RIVERS
      // ================================================================
      // Subtle molten sparks popping behind the low back parapet where both waterfalls drop
      for (const sp of LAVA_SPLASHES) {
        const p = ((t * sp.speed + sp.phase) % 1 + 1) % 1;
        const baseU = sp.side === 0 ? 0.316 : 0.654;
        const baseV = sp.side === 0 ? 0.472 : 0.468;
        const u = baseU + sp.uOff * (0.036 + p * 0.024);
        const v = baseV - Math.sin(p * Math.PI) * sp.height;
        ctx.fillStyle = `rgba(255, 232, 128, ${(Math.sin(p * Math.PI) * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), sp.radius * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // Twin foreground rivers smoothly flowing downward under both stone staircases
      const drawForegroundRiver = (
        poly: ReadonlyArray<[number, number]>,
        topU: number, botU: number,
        topV: number, botV: number,
        phaseShift: number,
      ) => {
        ctx.save();
        ctx.beginPath();
        tracePoly(ctx, poly, ix, iy);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const ambient = 0.14 + Math.sin(t * 1.9 + phaseShift) * 0.05;
        ctx.fillStyle = `rgba(255, 165, 48, ${ambient.toFixed(3)})`;
        ctx.fillRect(0, iy(topV - 0.02), cw, drawH * 0.25);

        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i += 1) {
          const p = ((t * 0.30 + i * 0.125 + phaseShift) % 1 + 1) % 1;
          const v0 = topV + p * (botV - topV);
          const v1 = Math.min(botV, v0 + 0.055);
          const lane = ((i % 3) - 1) * 0.026;
          const u0 = topU + (botU - topU) * p + lane * (0.7 + p * 0.6);
          const u1 = topU + (botU - topU) * Math.min(1, p + 0.24) + lane * (0.7 + p * 0.6);
          const fade = Math.sin(p * Math.PI);
          ctx.strokeStyle = `rgba(255, 240, 150, ${(fade * 0.56).toFixed(3)})`;
          ctx.lineWidth = Math.max(2.6, drawW * (0.004 + p * 0.003));
          ctx.beginPath();
          ctx.moveTo(ix(u0), iy(v0));
          ctx.quadraticCurveTo(
            ix((u0 + u1) * 0.5 + Math.sin(t * 2 + i) * 0.008),
            iy((v0 + v1) * 0.5),
            ix(u1),
            iy(v1),
          );
          ctx.stroke();
        }
        ctx.restore();
      };

      drawForegroundRiver(LOWER_LEFT_RIVER_POLY, 0.204, 0.138, 0.822, 1.0, 0.0);
      drawForegroundRiver(LOWER_RIGHT_RIVER_POLY, 0.784, 0.846, 0.818, 1.0, 0.5);

      // ================================================================
      // 5. PULSING GROUND FISSURE CRACKS (magma glowing beneath rock)
      // ================================================================
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const c of GROUND_CRACKS) {
        const pulse = 0.45 + 0.55 * Math.sin(t * 1.9 + c.phase);
        const cx = ix(c.u);
        const cy = iy(c.v);
        const rx = drawW * c.rx;
        const ry = drawH * c.ry;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
        g.addColorStop(0, `rgba(255, 185, 70, ${(c.strength * pulse).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(239, 68, 68, ${(c.strength * 0.5 * pulse).toFixed(3)})`);
        g.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // ================================================================
      // 6. GLOWING VOLCANIC CRYSTALS & TINY STAR SPARKLES
      // ================================================================
      for (const cr of CRYSTAL_GLOWS) {
        const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.85 + cr.phase), 2);
        const cx = ix(cr.u);
        const cy = iy(cr.v);
        const rad = drawW * cr.r;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(${cr.color}, ${(pulse * 0.38).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${cr.color}, ${(pulse * 0.14).toFixed(3)})`);
        g.addColorStop(1, `rgba(${cr.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 7. GENTLE BREEZE-SWAYING VOLCANIC PALMS & AGAVE
      // ================================================================
      ctx.lineCap = 'round';
      for (const f of SWAY_FRONDS) {
        const sway = Math.sin(t * f.speed + f.phase) * f.amp;
        const x0 = ix(f.x0);
        const y0 = iy(f.y0);
        const x1 = ix(f.x0 + f.dx + sway);
        const y1 = iy(f.y0 + f.dy + Math.abs(sway) * 0.25);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = Math.max(1.8, drawW * 0.0026);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - drawH * 0.012, x1, y1);
        ctx.stroke();
      }

      // ================================================================
      // 8. FLOATING GLOWING EMBERS & FALLING VOLCANIC ASH
      // ================================================================
      for (const em of EMBER_SEEDS) {
        const life = ((t * em.speed + em.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.9;
        const eu = em.baseU + em.driftX * life + Math.sin(t * 2.1 + em.phase) * 0.008;
        const ev = em.baseV - life * em.rise;
        ctx.fillStyle = life < 0.4
          ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
          : `rgba(249, 115, 22, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(eu), iy(ev), em.radius * (1 - life * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      for (const a of ASH_SEEDS) {
        const life = ((t * a.speed + a.phase) % 1 + 1) % 1;
        const au = (a.startU + life * 0.09 + Math.sin(life * Math.PI * 3 + a.phase) * a.sway) % 1;
        const av = -0.02 + life * 1.04;
        const fade = life < 0.08 ? life / 0.08 : life > 0.9 ? (1 - life) / 0.1 : 1;
        ctx.fillStyle = `rgba(220, 210, 212, ${(a.alpha * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(au), iy(av), a.radius, 0, Math.PI * 2);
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
      {/* Living Volcano Island animation layer: smoke plume, occasional eruption, flowing lava rivers/pools/waterfalls, bubbling, cracks, crystals, embers & ash */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {VOLCANO_HALOS.map((h, idx) => (
            <div
              key={`vi_halo_${idx}`}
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
