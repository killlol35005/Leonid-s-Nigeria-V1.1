import { useEffect, useRef } from 'react';

interface HiddenCaveSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Normalized [0..1] left tall single-plunge waterfall beside the central rock island
const LEFT_WF_POLY: ReadonlyArray<[number, number]> = [
  [0.347, 0.354],
  [0.382, 0.362],
  [0.398, 0.450],
  [0.402, 0.560],
  [0.402, 0.635],
  [0.352, 0.638],
  [0.350, 0.520],
  [0.349, 0.415],
];

// Normalized [0..1] right 3-tier cascading waterfall spilling beside the mossy stone obelisk
const RIGHT_WF_POLY: ReadonlyArray<[number, number]> = [
  [0.666, 0.388],
  [0.718, 0.382],
  [0.718, 0.500],
  [0.720, 0.570],
  [0.712, 0.642],
  [0.600, 0.642],
  [0.618, 0.565],
  [0.644, 0.492],
];

// Normalized [0..1] wide underground cenote lake polygon following exact rocky shorelines
const POOL_POLY: ReadonlyArray<[number, number]> = [
  [0.172, 0.720],
  [0.190, 0.695],
  [0.228, 0.665],
  [0.285, 0.635],
  [0.345, 0.632],
  [0.402, 0.632],
  [0.440, 0.632],
  [0.456, 0.660],
  [0.495, 0.680],
  [0.548, 0.685],
  [0.585, 0.662],
  [0.598, 0.638],
  [0.714, 0.638],
  [0.752, 0.675],
  [0.790, 0.706],
  [0.835, 0.722],
  [0.775, 0.755],
  [0.695, 0.788],
  [0.610, 0.822],
  [0.525, 0.850],
  [0.430, 0.858],
  [0.340, 0.840],
  [0.258, 0.805],
  [0.198, 0.768],
];

// Dry moored rowboat & wooden pier cutouts (subtracted via evenodd so water wraps cleanly around wood)
const BOAT_CUTOUT: ReadonlyArray<[number, number]> = [
  [0.582, 0.742],
  [0.618, 0.736],
  [0.696, 0.788],
  [0.694, 0.818],
  [0.642, 0.824],
  [0.594, 0.795],
];

const DOCK_CUTOUT: ReadonlyArray<[number, number]> = [
  [0.654, 0.728],
  [0.776, 0.705],
  [0.844, 0.742],
  [0.844, 0.762],
  [0.772, 0.796],
  [0.654, 0.756],
];

// Concentric ripples around waterfalls, central island, lotus, rowboat & crystal bank
const POOL_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number; strength: number }> = [
  { u: 0.376, v: 0.636, rx: 0.044, ry: 0.014, phase: 0.0, strength: 0.56 },
  { u: 0.376, v: 0.638, rx: 0.062, ry: 0.019, phase: 0.5, strength: 0.38 },
  { u: 0.656, v: 0.642, rx: 0.056, ry: 0.016, phase: 0.25, strength: 0.52 },
  { u: 0.656, v: 0.644, rx: 0.074, ry: 0.021, phase: 0.75, strength: 0.34 },
  { u: 0.520, v: 0.688, rx: 0.048, ry: 0.012, phase: 1.4, strength: 0.28 },
  { u: 0.402, v: 0.808, rx: 0.026, ry: 0.009, phase: 2.0, strength: 0.34 },
  { u: 0.600, v: 0.812, rx: 0.030, ry: 0.009, phase: 2.7, strength: 0.30 },
  { u: 0.265, v: 0.668, rx: 0.032, ry: 0.010, phase: 3.3, strength: 0.26 },
];

// Left single plunge waterfall vertical stream ribbons
const LEFT_STREAMS = Array.from({ length: 14 }, (_, i) => ({
  tFrac: (i + 0.5) / 14,
  speed: 0.54 + (i % 5) * 0.09,
  phase: (i * 0.59) % 1,
  segLen: 0.16 + (i % 4) * 0.05,
  widthFrac: 0.0019 + (i % 3) * 0.0011,
  alpha: 0.28 + (i % 4) * 0.09,
}));

// Right 3-tier cascading waterfall streams (upper narrow -> lower wide spread)
const RIGHT_STREAMS = Array.from({ length: 16 }, (_, i) => ({
  tFrac: (i + 0.5) / 16,
  speed: 0.44 + (i % 4) * 0.085,
  phase: (i * 0.47) % 1,
  segLen: 0.17 + (i % 3) * 0.05,
  widthFrac: 0.0018 + (i % 3) * 0.001,
  alpha: 0.26 + (i % 3) * 0.09,
}));

// Falling water droplets from cenote stalactites straight into the underground lake
const DRIP_POINTS: ReadonlyArray<{ u: number; startV: number; endV: number; speed: number; phase: number }> = [
  { u: 0.215, startV: 0.258, endV: 0.680, speed: 0.42, phase: 0.2 },
  { u: 0.285, startV: 0.188, endV: 0.665, speed: 0.37, phase: 1.5 },
  { u: 0.440, startV: 0.132, endV: 0.695, speed: 0.45, phase: 0.8 },
  { u: 0.565, startV: 0.108, endV: 0.715, speed: 0.39, phase: 2.3 },
  { u: 0.705, startV: 0.238, endV: 0.720, speed: 0.43, phase: 3.1 },
];

// Spray droplets bouncing up where both waterfalls strike the cenote lake
const LEFT_SPLASH_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  uOffset: ((i * 19) % 100) / 100 - 0.5,
  speed: 0.68 + (i % 5) * 0.13,
  phase: i * 0.43,
  height: 0.020 + (i % 4) * 0.010,
  radius: 1.3 + (i % 3) * 0.8,
}));

const RIGHT_SPLASH_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  uOffset: ((i * 23) % 100) / 100 - 0.5,
  speed: 0.64 + (i % 5) * 0.12,
  phase: i * 0.51,
  height: 0.017 + (i % 3) * 0.009,
  radius: 1.2 + (i % 3) * 0.7,
}));

// Subtle rising bubbles across the cenote lake
const POOL_BUBBLES = Array.from({ length: 18 }, (_, i) => ({
  u: 0.24 + ((i * 33) % 50) / 100,
  v: 0.67 + ((i * 19) % 14) / 100,
  speed: 0.20 + (i % 4) * 0.07,
  phase: i * 0.93,
  radius: 1.3 + (i % 3) * 0.75,
}));

// Floating glowing motes drifting through the central cenote skylight beam
const SKYLIGHT_MOTES = Array.from({ length: 22 }, (_, i) => ({
  u: 0.34 + ((i * 23) % 34) / 100,
  v: 0.10 + ((i * 17) % 56) / 100,
  speed: 0.09 + (i % 5) * 0.025,
  phase: i * 1.27,
  size: 1.2 + (i % 3) * 0.75,
  hue: i % 3 === 0 ? 'rgba(180, 255, 248,' : i % 3 === 1 ? 'rgba(120, 245, 255,' : 'rgba(216, 180, 254,',
}));

// Gentle breeze-swaying hanging vines along the skylight rim & bottom-corner ferns
const SWAY_VINES: ReadonlyArray<{
  x0: number;
  y0: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  color: string;
}> = [
  { x0: 0.312, y0: 0.10, len: 0.14, amp: 0.010, speed: 0.82, phase: 0.0, color: 'rgba(84, 174, 102, 0.30)' },
  { x0: 0.595, y0: 0.04, len: 0.16, amp: 0.011, speed: 0.76, phase: 1.2, color: 'rgba(88, 180, 108, 0.28)' },
  { x0: 0.625, y0: 0.07, len: 0.12, amp: 0.009, speed: 0.90, phase: 2.0, color: 'rgba(72, 162, 100, 0.26)' },
  { x0: 0.885, y0: 0.04, len: 0.13, amp: 0.010, speed: 0.84, phase: 0.7, color: 'rgba(82, 168, 98, 0.28)' },
  { x0: 0.068, y0: 0.95, len: 0.09, amp: 0.009, speed: 1.12, phase: 0.4, color: 'rgba(88, 196, 124, 0.28)' },
  { x0: 0.922, y0: 0.95, len: 0.095, amp: 0.010, speed: 1.06, phase: 1.8, color: 'rgba(88, 196, 124, 0.28)' },
];

// Gentle pulsing glow points on the monumental left moon-rune vault, crystal spires, glowing mushrooms & water lotus
const CRYSTAL_GLOWS: ReadonlyArray<{ x: number; y: number; w: number; h: number; bg: string; dur: string; delay: string }> = [
  // Monumental left crescent-moon astrolabe vault door & glowing rune hood
  { x: 20.5, y: 46.5, w: 19, h: 36, bg: 'radial-gradient(ellipse at center, rgba(56,189,248,0.34) 0%, rgba(168,85,247,0.12) 55%, transparent 75%)', dur: '4.4s', delay: '0s' },
  // Left amethyst, emerald & cyan crystal spires framing the outer edge of the vault
  { x: 8.5, y: 47.0, w: 11, h: 22, bg: 'radial-gradient(circle, rgba(192,132,252,0.30) 0%, transparent 72%)', dur: '3.9s', delay: '0.6s' },
  { x: 11.2, y: 55.5, w: 10, h: 18, bg: 'radial-gradient(circle, rgba(34,211,238,0.30) 0%, transparent 72%)', dur: '4.2s', delay: '1.1s' },
  { x: 7.2, y: 57.5, w: 8, h: 14, bg: 'radial-gradient(circle, rgba(52,211,153,0.28) 0%, transparent 72%)', dur: '3.7s', delay: '0.3s' },
  // Subtle rune glow pulsing down the right carved guardian pillar of the vault
  { x: 27.6, y: 46.0, w: 5, h: 18, bg: 'radial-gradient(ellipse at center, rgba(56,189,248,0.24) 0%, transparent 72%)', dur: '4.1s', delay: '1.4s' },
  // Glowing turquoise cave mushrooms & floating water lotus
  { x: 7.5, y: 77.5, w: 8, h: 11, bg: 'radial-gradient(circle, rgba(45,212,191,0.30) 0%, transparent 72%)', dur: '3.4s', delay: '0.8s' },
  { x: 13.5, y: 70.0, w: 6, h: 9, bg: 'radial-gradient(circle, rgba(45,212,191,0.26) 0%, transparent 72%)', dur: '3.9s', delay: '1.6s' },
  { x: 40.2, y: 80.8, w: 6, h: 9, bg: 'radial-gradient(circle, rgba(110,250,235,0.34) 0%, transparent 72%)', dur: '3.2s', delay: '0.4s' },
  // Soft sunlit cliff exit glow on the upper-right boardwalk arch
  { x: 89.0, y: 36.5, w: 11, h: 19, bg: 'radial-gradient(circle, rgba(254,240,138,0.22) 0%, rgba(125,211,252,0.10) 55%, transparent 76%)', dur: '5.4s', delay: '0.5s' },
];

// Warm flickering amber lanterns along the right winding exit boardwalk
const LANTERN_GLOWS: ReadonlyArray<{ x: number; y: number; delay: string }> = [
  { x: 79.0, y: 24.5, delay: '0.1s' },
  { x: 83.2, y: 30.5, delay: '0.8s' },
  { x: 95.0, y: 33.5, delay: '1.4s' },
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

export function HiddenCaveScene({ reduceMotion = false }: HiddenCaveSceneProps) {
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
      // 1. BREATHING CENOTE SKYLIGHT SHAFTS & SUBTLE WALL REFLECTIONS
      // ================================================================
      const rayShift = Math.sin(t * 0.28) * 0.018;
      const rayAlpha = 0.095 + Math.sin(t * 0.62) * 0.028;
      const skyGrad = ctx.createLinearGradient(ix(0.50 + rayShift), iy(0.04), ix(0.50), iy(0.62));
      skyGrad.addColorStop(0, `rgba(190, 255, 252, ${(rayAlpha + 0.05).toFixed(3)})`);
      skyGrad.addColorStop(0.55, `rgba(72, 232, 230, ${rayAlpha.toFixed(3)})`);
      skyGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = skyGrad;
      ctx.beginPath();
      ctx.moveTo(ix(0.41 + rayShift * 0.4), iy(0.04));
      ctx.lineTo(ix(0.60 + rayShift * 0.4), iy(0.04));
      ctx.lineTo(ix(0.66 - rayShift), iy(0.60));
      ctx.lineTo(ix(0.35 - rayShift), iy(0.60));
      ctx.closePath();
      ctx.fill();

      // Soft moving turquoise water-light shimmer reflected onto the cavern ceiling & left wall
      const wallGlow = ctx.createRadialGradient(
        ix(0.34 + Math.sin(t * 0.4) * 0.022),
        iy(0.32 + Math.cos(t * 0.34) * 0.012),
        drawW * 0.015,
        ix(0.34),
        iy(0.32),
        drawW * 0.16,
      );
      wallGlow.addColorStop(0, `rgba(64, 240, 232, ${0.075 + Math.sin(t * 0.8) * 0.025})`);
      wallGlow.addColorStop(1, 'rgba(14, 116, 144, 0)');
      ctx.fillStyle = wallGlow;
      ctx.fillRect(ix(0.16), iy(0.14), drawW * 0.36, drawH * 0.36);

      // ================================================================
      // 2. LEFT SINGLE PLUNGE WATERFALL — continuous downward ribbons
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, LEFT_WF_POLY, ix, iy);
      ctx.clip();

      const lPulse = 0.08 + Math.sin(t * 1.45) * 0.025;
      const lGrad = ctx.createLinearGradient(ix(0.36), iy(0.35), ix(0.38), iy(0.64));
      lGrad.addColorStop(0, `rgba(225, 255, 255, ${(lPulse + 0.07).toFixed(3)})`);
      lGrad.addColorStop(0.55, `rgba(92, 240, 248, ${lPulse.toFixed(3)})`);
      lGrad.addColorStop(1, `rgba(235, 255, 255, ${(lPulse + 0.11).toFixed(3)})`);
      ctx.fillStyle = lGrad;
      ctx.fillRect(ix(0.34), iy(0.34), drawW * 0.07, drawH * 0.31);

      ctx.lineCap = 'round';
      for (const s of LEFT_STREAMS) {
        const uTop = 0.349 + s.tFrac * 0.032;
        const uBot = 0.352 + s.tFrac * 0.048;
        const wobble = Math.sin(t * 1.7 + s.phase * 12) * 0.0022;

        for (let k = 0; k < 2; k += 1) {
          const head = ((t * s.speed + s.phase + k * 0.5) % 1 + 1) % 1;
          const tail = Math.max(0, head - s.segLen);
          const v0 = 0.354 + tail * 0.286;
          const v1 = 0.354 + head * 0.286;
          const u0 = uTop + (uBot - uTop) * tail + wobble * Math.sin(tail * 8);
          const u1 = uTop + (uBot - uTop) * head + wobble * Math.sin(head * 8);
          const fade = Math.sin(head * Math.PI);

          const g = ctx.createLinearGradient(ix(u0), iy(v0), ix(u1), iy(v1));
          g.addColorStop(0, 'rgba(225, 255, 255, 0)');
          g.addColorStop(0.5, `rgba(238, 255, 255, ${(s.alpha * fade).toFixed(3)})`);
          g.addColorStop(1, 'rgba(180, 250, 255, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(1.4, drawW * s.widthFrac);
          ctx.beginPath();
          ctx.moveTo(ix(u0), iy(v0));
          ctx.lineTo(ix(u1), iy(v1));
          ctx.stroke();
        }
      }

      // Shimmering crest foam rolling over the left waterfall ledge
      for (let c = 0; c < 4; c += 1) {
        const cp = ((t * 0.85 + c * 0.25) % 1 + 1) % 1;
        const u = 0.352 + (c / 3) * 0.028;
        const v = 0.356 + (c / 3) * 0.006 + cp * 0.016;
        ctx.fillStyle = `rgba(242, 255, 255, ${(Math.sin(cp * Math.PI) * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(u), iy(v), drawW * 0.006, drawH * 0.0035, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // ================================================================
      // 3. RIGHT 3-TIER CASCADING WATERFALL beside the mossy stone obelisk
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, RIGHT_WF_POLY, ix, iy);
      ctx.clip();

      const rPulse = 0.075 + Math.cos(t * 1.35) * 0.025;
      const rGrad = ctx.createLinearGradient(ix(0.68), iy(0.38), ix(0.65), iy(0.64));
      rGrad.addColorStop(0, `rgba(225, 255, 255, ${(rPulse + 0.06).toFixed(3)})`);
      rGrad.addColorStop(0.55, `rgba(88, 236, 245, ${rPulse.toFixed(3)})`);
      rGrad.addColorStop(1, `rgba(235, 255, 255, ${(rPulse + 0.11).toFixed(3)})`);
      ctx.fillStyle = rGrad;
      ctx.fillRect(ix(0.59), iy(0.38), drawW * 0.14, drawH * 0.27);

      ctx.lineCap = 'round';
      for (const s of RIGHT_STREAMS) {
        const uTop = 0.666 + s.tFrac * 0.050;
        const uBot = 0.602 + s.tFrac * 0.108;

        for (let k = 0; k < 2; k += 1) {
          const head = ((t * s.speed + s.phase + k * 0.5) % 1 + 1) % 1;
          const tail = Math.max(0, head - s.segLen);
          const v0 = 0.384 + tail * 0.260;
          const v1 = 0.384 + head * 0.260;
          // Natural outward fanning curve as water tumbles down the 3 stepped rock tiers
          const fan0 = tail * tail;
          const fan1 = head * head;
          const u0 = uTop + (uBot - uTop) * fan0;
          const u1 = uTop + (uBot - uTop) * fan1;
          const fade = Math.sin(head * Math.PI);

          const g = ctx.createLinearGradient(ix(u0), iy(v0), ix(u1), iy(v1));
          g.addColorStop(0, 'rgba(220, 255, 255, 0)');
          g.addColorStop(0.5, `rgba(235, 255, 255, ${(s.alpha * fade).toFixed(3)})`);
          g.addColorStop(1, 'rgba(175, 248, 255, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(1.3, drawW * s.widthFrac);
          ctx.beginPath();
          ctx.moveTo(ix(u0), iy(v0));
          ctx.lineTo(ix(u1), iy(v1));
          ctx.stroke();
        }
      }

      // Churning animated white foam lips along each stepped terrace edge (v=0.496 & v=0.568)
      const tierLips: ReadonlyArray<{ u0: number; u1: number; v: number; count: number }> = [
        { u0: 0.648, u1: 0.714, v: 0.496, count: 5 },
        { u0: 0.620, u1: 0.714, v: 0.568, count: 7 },
      ];
      for (const lip of tierLips) {
        for (let i = 0; i < lip.count; i += 1) {
          const lp = ((t * 0.8 + i * 0.21) % 1 + 1) % 1;
          const u = lip.u0 + ((i + 0.5) / lip.count) * (lip.u1 - lip.u0);
          const v = lip.v - Math.sin(lp * Math.PI) * 0.008;
          ctx.fillStyle = `rgba(242, 255, 255, ${(Math.sin(lp * Math.PI) * 0.48).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ix(u), iy(v), drawW * 0.009, drawH * 0.005, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // ================================================================
      // 4. WIDE UNDERGROUND CENOTE LAKE — clipped around island, boat & pier
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, POOL_POLY, ix, iy);
      tracePoly(ctx, BOAT_CUTOUT, ix, iy);
      tracePoly(ctx, DOCK_CUTOUT, ix, iy);
      ctx.clip('evenodd');

      // 4a. Living shifting turquoise skylight pool shimmer
      const pShiftX = Math.sin(t * 0.34) * 0.036;
      const pShiftY = Math.cos(t * 0.28) * 0.015;
      const poolGlow = ctx.createRadialGradient(
        ix(0.47 + pShiftX),
        iy(0.74 + pShiftY),
        drawW * 0.02,
        ix(0.47),
        iy(0.74),
        drawW * 0.26,
      );
      poolGlow.addColorStop(0, `rgba(98, 252, 240, ${0.14 + Math.sin(t * 0.82) * 0.04})`);
      poolGlow.addColorStop(0.55, `rgba(34, 211, 238, ${0.07 + Math.cos(t * 0.62) * 0.025})`);
      poolGlow.addColorStop(1, 'rgba(14, 116, 144, 0.04)');
      ctx.fillStyle = poolGlow;
      ctx.fillRect(ix(0.16), iy(0.62), drawW * 0.68, drawH * 0.25);

      // Shimmering amethyst & emerald crystal reflections painted across the left lake bank
      const crystalRefl = ctx.createRadialGradient(
        ix(0.245 + Math.sin(t * 0.55) * 0.014),
        iy(0.715),
        drawW * 0.008,
        ix(0.245),
        iy(0.715),
        drawW * 0.095,
      );
      crystalRefl.addColorStop(0, `rgba(192, 132, 252, ${0.11 + Math.sin(t * 1.15) * 0.038})`);
      crystalRefl.addColorStop(0.6, `rgba(52, 211, 153, ${0.06 + Math.cos(t * 0.9) * 0.025})`);
      crystalRefl.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = crystalRefl;
      ctx.fillRect(ix(0.16), iy(0.63), drawW * 0.22, drawH * 0.18);

      // 4b. Gentle moving horizontal underwater caustic ribbons across the cenote lake
      ctx.lineWidth = Math.max(1.2, drawH * 0.0024);
      for (let c = 0; c < 6; c += 1) {
        const baseV = 0.652 + c * 0.032 + Math.sin(t * 0.45 + c * 1.2) * 0.004;
        ctx.beginPath();
        const segs = 28;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.18 + frac * 0.62;
          const wave =
            Math.sin(frac * Math.PI * 6.5 + t * (0.85 + c * 0.08) + c * 1.6) * 0.0048 +
            Math.cos(frac * Math.PI * 3.5 - t * 0.55 + c) * 0.0026;
          if (i === 0) ctx.moveTo(ix(u), iy(baseV + wave));
          else ctx.lineTo(ix(u), iy(baseV + wave));
        }
        const alpha = 0.105 + Math.sin(t * 0.92 + c * 1.1) * 0.032;
        ctx.strokeStyle = `rgba(192, 255, 250, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      // 4c. Expanding concentric ripples from both waterfalls, central island, lotus & boat
      ctx.lineWidth = Math.max(1.1, drawH * 0.0019);
      for (const r of POOL_RIPPLES) {
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.36 + r.phase + k * 0.5) % 1 + 1) % 1;
          const expand = 0.55 + p * 0.95;
          const alpha = Math.sin(p * Math.PI) * r.strength;
          ctx.beginPath();
          ctx.ellipse(ix(r.u), iy(r.v), r.rx * drawW * expand, r.ry * drawH * expand, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(235, 255, 255, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      // 4d. Subtle animated shoreline lapping wavelets along the curving limestone rim
      for (let w = 0; w < 2; w += 1) {
        const phase = ((t * 0.27 + w * 0.5) % 1 + 1) % 1;
        const offsetV = -0.005 + Math.sin(phase * Math.PI) * 0.009;
        const alpha = Math.sin(phase * Math.PI) * 0.36;
        ctx.beginPath();
        const shorePts: ReadonlyArray<[number, number]> = [
          [0.205, 0.764],
          [0.268, 0.798],
          [0.345, 0.832],
          [0.430, 0.848],
          [0.520, 0.840],
          [0.600, 0.818],
        ];
        shorePts.forEach(([u, v], idx) => {
          const jitter = Math.sin(idx * 2.2 + t * 1.4 + w) * 0.0026;
          if (idx === 0) ctx.moveTo(ix(u), iy(v + offsetV + jitter));
          else ctx.lineTo(ix(u), iy(v + offsetV + jitter));
        });
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.4, drawH * 0.0028);
        ctx.strokeStyle = `rgba(235, 255, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      // 4e. Occasional small rising bubbles inside the underground cenote lake
      for (const b of POOL_BUBBLES) {
        const life = ((t * b.speed + b.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.58;
        const bx = ix(b.u + Math.sin(t * 1.2 + b.phase) * 0.004);
        const by = iy(b.v - life * 0.015);
        const r = b.radius * (0.7 + life * 0.45);
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();

      // ================================================================
      // 5. WATERFALL PLUNGE FOAM & BOUNCING SPRAY DROPLETS (both falls!)
      // ================================================================
      // Left waterfall churning white foam collar
      for (let m = 0; m < 5; m += 1) {
        const mp = ((t * 0.68 + m * 0.2) % 1 + 1) % 1;
        const mu = 0.354 + m * 0.011 + Math.sin(t * 2.1 + m) * 0.003;
        const mv = 0.634 - Math.sin(mp * Math.PI) * 0.014;
        const mr = (0.010 + (m % 2) * 0.005) * (0.85 + Math.sin(mp * Math.PI) * 0.3);
        ctx.fillStyle = `rgba(242, 255, 255, ${(Math.sin(mp * Math.PI) * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(mu), iy(mv), drawW * mr, drawH * mr * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sp of LEFT_SPLASH_SEEDS) {
        const p = ((t * sp.speed + sp.phase) % 1 + 1) % 1;
        const arcY = Math.sin(p * Math.PI) * sp.height;
        const u = 0.376 + sp.uOffset * (0.056 + p * 0.024);
        const v = 0.636 - arcY;
        ctx.fillStyle = `rgba(240, 255, 255, ${(Math.sin(p * Math.PI) * 0.78).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), sp.radius * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // Right 3-tier waterfall broad splash foam & spray droplets
      for (let m = 0; m < 7; m += 1) {
        const mp = ((t * 0.62 + m * 0.14) % 1 + 1) % 1;
        const mu = 0.606 + m * 0.016 + Math.sin(t * 2.0 + m) * 0.003;
        const mv = 0.638 - Math.sin(mp * Math.PI) * 0.013;
        const mr = (0.011 + (m % 2) * 0.005) * (0.85 + Math.sin(mp * Math.PI) * 0.3);
        ctx.fillStyle = `rgba(242, 255, 255, ${(Math.sin(mp * Math.PI) * 0.44).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(mu), iy(mv), drawW * mr, drawH * mr * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sp of RIGHT_SPLASH_SEEDS) {
        const p = ((t * sp.speed + sp.phase) % 1 + 1) % 1;
        const arcY = Math.sin(p * Math.PI) * sp.height;
        const u = 0.656 + sp.uOffset * (0.104 + p * 0.032);
        const v = 0.640 - arcY;
        ctx.fillStyle = `rgba(240, 255, 255, ${(Math.sin(p * Math.PI) * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), sp.radius * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 6. FALLING STALACTITE WATER DROPLETS + impact ring on the lake
      // ================================================================
      for (const d of DRIP_POINTS) {
        const p = ((t * d.speed + d.phase) % 1 + 1) % 1;
        if (p < 0.72) {
          const f = p / 0.72;
          const v = d.startV + f * f * (d.endV - d.startV);
          ctx.fillStyle = `rgba(218, 255, 255, ${(0.45 + f * 0.4).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ix(d.u), iy(v), Math.max(1.0, drawW * 0.0014), Math.max(2.6, drawH * 0.0065), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rProg = (p - 0.72) / 0.28;
          ctx.beginPath();
          ctx.ellipse(
            ix(d.u),
            iy(d.endV),
            drawW * (0.004 + rProg * 0.018),
            drawH * (0.002 + rProg * 0.006),
            0,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle = `rgba(230, 255, 255, ${((1 - rProg) * 0.62).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // ================================================================
      // 7. GENTLE BREEZE-SWAYING HANGING VINES & CORNER FERNS
      // ================================================================
      ctx.lineCap = 'round';
      for (const v of SWAY_VINES) {
        const isUp = v.y0 > 0.5;
        const sway = Math.sin(t * v.speed + v.phase) * v.amp;
        const x0 = ix(v.x0);
        const y0 = iy(v.y0);
        const x1 = ix(v.x0 + sway * 1.4);
        const y1 = iy(v.y0 + (isUp ? -v.len : v.len));
        const cx = ix(v.x0 + sway * 0.6);
        const cy = iy(v.y0 + (isUp ? -v.len * 0.5 : v.len * 0.5));
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.strokeStyle = v.color;
        ctx.lineWidth = Math.max(1.5, drawW * 0.0024);
        ctx.stroke();
      }

      // ================================================================
      // 8. FLOATING LUMINOUS MOTES inside the cenote skylight beam
      // ================================================================
      for (const m of SKYLIGHT_MOTES) {
        const life = ((t * m.speed + m.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.58;
        const mx = ix(m.u + Math.sin(t * 0.65 + m.phase) * 0.012);
        const my = iy(m.v - life * 0.042);
        ctx.fillStyle = `${m.hue} ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const startTime = performance.now();
    // Always paint one crisp frame immediately (static if reduceMotion)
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
      {/* Living dual waterfalls (left plunge + right 3-tier cascade), cenote lake ripples, reflections, droplets & motes */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {/* Soft mist rising gently at both waterfall plunge bases */}
          {[
            { x: 37.6, y: 61.5, d: '0s' },
            { x: 38.6, y: 60.2, d: '1.3s' },
            { x: 63.8, y: 62.0, d: '0.6s' },
            { x: 67.2, y: 61.5, d: '2.0s' },
          ].map((m, idx) => (
            <span
              key={`cenote_mist_${idx}`}
              className="gz-smoke absolute rounded-full bg-cyan-100/38 blur-[6px]"
              style={{
                left: `${m.x}%`,
                top: `${m.y}%`,
                width: 34 + (idx % 2) * 10,
                height: 20 + (idx % 2) * 6,
                animationDelay: m.d,
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}

          {/* Pulsing moon-rune vault, crystal cathedral spires, glowing mushrooms & water lotus */}
          {CRYSTAL_GLOWS.map((g, idx) => (
            <div
              key={`cglow_${idx}`}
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

          {/* Warm flickering amber lanterns along the right winding boardwalk exit */}
          {LANTERN_GLOWS.map((l, idx) => (
            <div
              key={`clantern_${idx}`}
              className="gz-aura-pulse absolute rounded-full"
              style={{
                left: `${l.x}%`,
                top: `${l.y}%`,
                width: '5.5%',
                height: '9.5%',
                transform: 'translate(-50%, -50%)',
                background:
                  'radial-gradient(circle, rgba(251,191,36,0.36) 0%, rgba(249,115,22,0.08) 55%, transparent 78%)',
                animationDuration: '3.0s',
                animationDelay: l.delay,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
