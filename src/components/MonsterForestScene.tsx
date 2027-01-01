import { useEffect, useRef } from 'react';

interface MonsterForestSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Normalized [0..1] sunlit forest waterfall plunging into the sparkling turquoise river
const WF_POLY: ReadonlyArray<[number, number]> = [
  [0.502, 0.296],
  [0.538, 0.304],
  [0.562, 0.400],
  [0.568, 0.492],
  [0.525, 0.496],
  [0.505, 0.488],
  [0.504, 0.388],
];

// Sparkling turquoise river cleanly split above & below the dry wooden footbridge
const RIVER_UPPER_POLY: ReadonlyArray<[number, number]> = [
  [0.500, 0.488],
  [0.568, 0.488],
  [0.602, 0.498],
  [0.625, 0.525],
  [0.618, 0.562],
  [0.610, 0.622],
  [0.592, 0.668],
  [0.556, 0.668],
  [0.535, 0.630],
  [0.525, 0.585],
  [0.496, 0.578],
  [0.476, 0.542],
  [0.482, 0.506],
];

const RIVER_LOWER_POLY: ReadonlyArray<[number, number]> = [
  [0.718, 0.668],
  [0.768, 0.688],
  [0.835, 0.720],
  [0.916, 0.742],
  [0.865, 0.808],
  [0.790, 0.850],
  [0.708, 0.835],
  [0.658, 0.785],
  [0.664, 0.722],
];

// Waterfall continuous downward stream ribbons
const WF_STREAMS = Array.from({ length: 14 }, (_, i) => ({
  tFrac: (i + 0.5) / 14,
  speed: 0.56 + (i % 5) * 0.085,
  phase: (i * 0.57) % 1,
  segLen: 0.17 + (i % 4) * 0.05,
  widthFrac: 0.0019 + (i % 3) * 0.001,
  alpha: 0.30 + (i % 4) * 0.09,
}));

// Splash droplets bouncing up where the waterfall strikes the pool
const WF_SPLASH_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  uOffset: ((i * 19) % 100) / 100 - 0.5,
  speed: 0.70 + (i % 5) * 0.13,
  phase: i * 0.43,
  height: 0.018 + (i % 4) * 0.010,
  radius: 1.3 + (i % 3) * 0.8,
}));

// Concentric ripples around waterfall plunge, grassy banks & bridge edge
const RIVER_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number; strength: number }> = [
  { u: 0.535, v: 0.494, rx: 0.044, ry: 0.014, phase: 0.0, strength: 0.54 },
  { u: 0.535, v: 0.496, rx: 0.062, ry: 0.019, phase: 0.5, strength: 0.36 },
  { u: 0.560, v: 0.585, rx: 0.028, ry: 0.010, phase: 1.3, strength: 0.32 },
  { u: 0.768, v: 0.752, rx: 0.036, ry: 0.012, phase: 2.0, strength: 0.34 },
  { u: 0.842, v: 0.785, rx: 0.030, ry: 0.010, phase: 2.7, strength: 0.28 },
];

// Sparkling water glints dancing across both turquoise river segments
const WATER_SPARKLES: ReadonlyArray<{ u: number; v: number; phase: number; size: number }> = [
  { u: 0.548, v: 0.545, phase: 0.2, size: 3.4 },
  { u: 0.568, v: 0.610, phase: 1.1, size: 2.9 },
  { u: 0.516, v: 0.532, phase: 2.0, size: 2.6 },
  { u: 0.582, v: 0.642, phase: 2.8, size: 2.8 },
  { u: 0.742, v: 0.735, phase: 0.6, size: 3.6 },
  { u: 0.795, v: 0.768, phase: 1.7, size: 3.2 },
  { u: 0.838, v: 0.745, phase: 2.4, size: 2.8 },
  { u: 0.718, v: 0.792, phase: 3.2, size: 2.6 },
];

// Occasional rising bubbles inside the clear brook
const RIVER_BUBBLES = Array.from({ length: 12 }, (_, i) => ({
  u: i < 6 ? 0.51 + ((i * 17) % 9) / 100 : 0.70 + ((i * 23) % 16) / 100,
  v: i < 6 ? 0.53 + ((i * 13) % 11) / 100 : 0.73 + ((i * 19) % 8) / 100,
  speed: 0.22 + (i % 4) * 0.07,
  phase: i * 0.91,
  radius: 1.2 + (i % 3) * 0.65,
}));

// Subtle sunlit mountain & waterfall mist banks
const MIST_BANKS: ReadonlyArray<{
  baseU: number;
  v: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  alpha: number;
  color: string;
}> = [
  { baseU: 0.53, v: 0.25, rx: 0.16, ry: 0.055, speed: 0.015, phase: 0.0, alpha: 0.15, color: '255, 248, 214' },
  { baseU: 0.535, v: 0.49, rx: 0.10, ry: 0.042, speed: 0.028, phase: 0.4, alpha: 0.22, color: '220, 255, 255' },
  { baseU: 0.16, v: 0.40, rx: 0.13, ry: 0.052, speed: 0.020, phase: 0.72, alpha: 0.11, color: '136, 238, 224' },
];

// Gentle breeze-swaying hanging vines & bottom-corner ferns
const SWAY_VINES: ReadonlyArray<{
  x0: number;
  y0: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  color: string;
}> = [
  { x0: 0.175, y0: 0.08, len: 0.14, amp: 0.010, speed: 0.85, phase: 0.0, color: 'rgba(92, 182, 92, 0.30)' },
  { x0: 0.215, y0: 0.06, len: 0.12, amp: 0.009, speed: 0.94, phase: 1.1, color: 'rgba(78, 168, 86, 0.26)' },
  { x0: 0.885, y0: 0.05, len: 0.13, amp: 0.010, speed: 0.82, phase: 2.0, color: 'rgba(86, 174, 92, 0.28)' },
  { x0: 0.052, y0: 0.96, len: 0.085, amp: 0.009, speed: 1.12, phase: 0.5, color: 'rgba(96, 198, 108, 0.28)' },
  { x0: 0.735, y0: 0.96, len: 0.095, amp: 0.010, speed: 1.06, phase: 1.8, color: 'rgba(96, 198, 108, 0.28)' },
];

// Bioluminescent electric-blue mushroom spore emitters
const SPORE_EMITTERS: ReadonlyArray<{ u: number; v: number; color: string }> = [
  { u: 0.055, v: 0.835, color: '96, 232, 255' },
  { u: 0.108, v: 0.375, color: '96, 232, 255' },
  { u: 0.195, v: 0.955, color: '96, 232, 255' },
  { u: 0.885, v: 0.700, color: '96, 232, 255' },
  { u: 0.922, v: 0.610, color: '125, 240, 255' },
  { u: 0.822, v: 0.500, color: '254, 232, 130' },
];

const SPORE_SEEDS = Array.from({ length: 24 }, (_, i) => ({
  emitterIdx: i % SPORE_EMITTERS.length,
  driftX: ((i * 19) % 10 - 5) * 0.007,
  speed: 0.16 + (i % 5) * 0.045,
  phase: i * 0.73,
  radius: 1.2 + (i % 3) * 0.7,
  sway: 0.007 + (i % 4) * 0.003,
}));

// Warm drifting golden fairytale fireflies weaving around the trees & lanterns
const FIREFLY_SEEDS = Array.from({ length: 22 }, (_, i) => ({
  baseU: 0.06 + ((i * 29) % 88) / 100,
  baseV: 0.16 + ((i * 23) % 62) / 100,
  rx: 0.024 + (i % 4) * 0.012,
  ry: 0.018 + (i % 3) * 0.010,
  speed: 0.34 + (i % 5) * 0.09,
  phase: i * 1.39,
  color: i % 5 === 0 ? '96, 232, 255' : i % 3 === 0 ? '254, 240, 138' : '253, 210, 86',
  size: 1.8 + (i % 3) * 0.8,
}));

// Fluttering fairytale butterflies gliding gracefully across the sunlit flowers & stream
const BUTTERFLIES: ReadonlyArray<{
  startU: number;
  baseV: number;
  ampV: number;
  speed: number;
  flapSpeed: number;
  phase: number;
  color: string;
}> = [
  { startU: 0.18, baseV: 0.74, ampV: 0.055, speed: 0.042, flapSpeed: 9.5, phase: 0.0, color: '#FDE047' },
  { startU: 0.44, baseV: 0.44, ampV: 0.048, speed: 0.036, flapSpeed: 8.8, phase: 0.35, color: '#67E8F9' },
  { startU: 0.62, baseV: 0.64, ampV: 0.052, speed: 0.040, flapSpeed: 10.2, phase: 0.68, color: '#FDBA74' },
  { startU: 0.30, baseV: 0.66, ampV: 0.042, speed: 0.034, flapSpeed: 9.0, phase: 0.85, color: '#E9D5FF' },
];

// Occasional falling sunlit leaves drifting down gently
const FALLING_LEAVES = Array.from({ length: 8 }, (_, i) => ({
  startU: 0.12 + ((i * 29) % 76) / 100,
  speed: 0.064 + (i % 4) * 0.014,
  phase: i * 0.39,
  sway: 0.032 + (i % 3) * 0.012,
  rotSpeed: 1.2 + (i % 3) * 0.5,
  color: i % 3 === 0 ? 'rgba(134, 212, 92, 0.78)' : i % 3 === 1 ? 'rgba(246, 200, 88, 0.76)' : 'rgba(92, 182, 102, 0.74)',
}));

// Pulsing glowing blue mushrooms, paper lanterns, cabin shop & hollow tree portal
const WARM_GLOWS: ReadonlyArray<{ x: number; y: number; w: number; h: number; bg: string; dur: string; delay: string }> = [
  // Left warm orange/golden paper lanterns
  { x: 7.2, y: 28.5, w: 8, h: 13, bg: 'radial-gradient(circle, rgba(251,146,60,0.42) 0%, rgba(251,191,36,0.12) 55%, transparent 76%)', dur: '2.9s', delay: '0s' },
  { x: 10.8, y: 20.0, w: 9, h: 14, bg: 'radial-gradient(circle, rgba(251,146,60,0.42) 0%, rgba(251,191,36,0.12) 55%, transparent 76%)', dur: '3.2s', delay: '0.6s' },
  { x: 33.5, y: 19.5, w: 8, h: 12, bg: 'radial-gradient(circle, rgba(251,146,60,0.38) 0%, rgba(251,191,36,0.10) 55%, transparent 76%)', dur: '2.8s', delay: '1.1s' },
  { x: 38.2, y: 17.2, w: 8, h: 13, bg: 'radial-gradient(circle, rgba(253,224,71,0.40) 0%, rgba(251,191,36,0.10) 55%, transparent 76%)', dur: '3.1s', delay: '0.4s' },
  // Center-right golden lantern & magical glowing BLUE paper lanterns
  { x: 66.0, y: 23.2, w: 8, h: 13, bg: 'radial-gradient(circle, rgba(253,224,71,0.40) 0%, rgba(251,191,36,0.10) 55%, transparent 76%)', dur: '3.0s', delay: '0.9s' },
  { x: 71.5, y: 25.8, w: 8, h: 13, bg: 'radial-gradient(circle, rgba(56,189,248,0.44) 0%, rgba(34,211,238,0.12) 55%, transparent 76%)', dur: '3.3s', delay: '1.5s' },
  { x: 96.2, y: 29.5, w: 8, h: 13, bg: 'radial-gradient(circle, rgba(56,189,248,0.44) 0%, rgba(34,211,238,0.12) 55%, transparent 76%)', dur: '3.1s', delay: '0.7s' },
  // Cozy cabin stall lantern counter & golden hollow tree archway portal
  { x: 36.5, y: 51.5, w: 10, h: 16, bg: 'radial-gradient(circle, rgba(253,224,71,0.28) 0%, transparent 72%)', dur: '3.6s', delay: '0.3s' },
  { x: 82.2, y: 50.0, w: 16, h: 28, bg: 'radial-gradient(ellipse at center, rgba(253,224,71,0.34) 0%, rgba(251,146,60,0.10) 56%, transparent 76%)', dur: '4.2s', delay: '0.5s' },
  // Glowing electric-blue mushroom clusters
  { x: 5.5, y: 84.0, w: 11, h: 14, bg: 'radial-gradient(circle, rgba(56,189,248,0.32) 0%, transparent 72%)', dur: '3.7s', delay: '0.8s' },
  { x: 10.8, y: 37.5, w: 8, h: 11, bg: 'radial-gradient(circle, rgba(56,189,248,0.28) 0%, transparent 72%)', dur: '4.0s', delay: '1.4s' },
  { x: 88.5, y: 70.5, w: 9, h: 13, bg: 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, transparent 72%)', dur: '3.5s', delay: '0.2s' },
  { x: 92.2, y: 61.5, w: 8, h: 12, bg: 'radial-gradient(circle, rgba(56,189,248,0.30) 0%, transparent 72%)', dur: '3.9s', delay: '1.1s' },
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

export function MonsterForestScene({ reduceMotion = false }: MonsterForestSceneProps) {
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
      // 1. WARM GOLDEN SUNRISE BEAMS gently pulsing across the treetops
      // ================================================================
      const rayShift = Math.sin(t * 0.24) * 0.015;
      const rayAlpha = 0.085 + Math.sin(t * 0.55) * 0.025;
      const sunGrad = ctx.createRadialGradient(
        ix(0.51 + rayShift),
        iy(0.16),
        drawW * 0.02,
        ix(0.51),
        iy(0.24),
        drawW * 0.26,
      );
      sunGrad.addColorStop(0, `rgba(255, 244, 180, ${(rayAlpha + 0.05).toFixed(3)})`);
      sunGrad.addColorStop(0.55, `rgba(253, 224, 71, ${rayAlpha.toFixed(3)})`);
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(ix(0.24), iy(0.02), drawW * 0.54, drawH * 0.44);

      // ================================================================
      // 2. SUBTLE SUNLIT MIST near the mountains & waterfall basin
      // ================================================================
      for (const fg of MIST_BANKS) {
        const drift = Math.sin(t * fg.speed * Math.PI * 2 + fg.phase * Math.PI * 2) * 0.048;
        const thicken = 0.72 + 0.28 * Math.sin(t * 0.30 + fg.phase * 5.0);
        const fx = ix(fg.baseU + drift);
        const fy = iy(fg.v + Math.cos(t * 0.24 + fg.phase * 3.1) * 0.006);
        const radX = drawW * fg.rx;
        const radY = drawH * fg.ry;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, radY / Math.max(1, radX));
        const grad = ctx.createRadialGradient(0, 0, radX * 0.05, 0, 0, radX);
        grad.addColorStop(0, `rgba(${fg.color}, ${(fg.alpha * thicken).toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(${fg.color}, ${(fg.alpha * thicken * 0.38).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${fg.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================================================================
      // 3. SUNLIT FOREST WATERFALL — continuous downward flowing ribbons
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, WF_POLY, ix, iy);
      ctx.clip();

      const wfPulse = 0.075 + Math.sin(t * 1.4) * 0.024;
      const wfGrad = ctx.createLinearGradient(ix(0.52), iy(0.30), ix(0.54), iy(0.50));
      wfGrad.addColorStop(0, `rgba(232, 255, 255, ${(wfPulse + 0.07).toFixed(3)})`);
      wfGrad.addColorStop(0.55, `rgba(92, 240, 248, ${wfPulse.toFixed(3)})`);
      wfGrad.addColorStop(1, `rgba(240, 255, 255, ${(wfPulse + 0.11).toFixed(3)})`);
      ctx.fillStyle = wfGrad;
      ctx.fillRect(ix(0.49), iy(0.29), drawW * 0.09, drawH * 0.22);

      ctx.lineCap = 'round';
      for (const s of WF_STREAMS) {
        const uTop = 0.503 + s.tFrac * 0.034;
        const uBot = 0.506 + s.tFrac * 0.060;
        const wobble = Math.sin(t * 1.7 + s.phase * 12) * 0.002;

        for (let k = 0; k < 2; k += 1) {
          const head = ((t * s.speed + s.phase + k * 0.5) % 1 + 1) % 1;
          const tail = Math.max(0, head - s.segLen);
          const v0 = 0.298 + tail * 0.200;
          const v1 = 0.298 + head * 0.200;
          const u0 = uTop + (uBot - uTop) * tail + wobble * Math.sin(tail * 8);
          const u1 = uTop + (uBot - uTop) * head + wobble * Math.sin(head * 8);
          const fade = Math.sin(head * Math.PI);

          const g = ctx.createLinearGradient(ix(u0), iy(v0), ix(u1), iy(v1));
          g.addColorStop(0, 'rgba(225, 255, 255, 0)');
          g.addColorStop(0.5, `rgba(240, 255, 255, ${(s.alpha * fade).toFixed(3)})`);
          g.addColorStop(1, 'rgba(180, 250, 255, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(1.4, drawW * s.widthFrac);
          ctx.beginPath();
          ctx.moveTo(ix(u0), iy(v0));
          ctx.lineTo(ix(u1), iy(v1));
          ctx.stroke();
        }
      }
      // Crest lip rolling foam
      for (let c = 0; c < 4; c += 1) {
        const cp = ((t * 0.85 + c * 0.25) % 1 + 1) % 1;
        const u = 0.506 + (c / 3) * 0.028;
        const v = 0.300 + (c / 3) * 0.005 + cp * 0.015;
        ctx.fillStyle = `rgba(244, 255, 255, ${(Math.sin(cp * Math.PI) * 0.52).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(u), iy(v), drawW * 0.006, drawH * 0.0035, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // ================================================================
      // 4. SPARKLING TURQUOISE RIVER (above & below the dry wooden bridge)
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, RIVER_UPPER_POLY, ix, iy);
      tracePoly(ctx, RIVER_LOWER_POLY, ix, iy);
      ctx.clip();

      // Gentle flowing caustic light ribbons gliding downstream
      ctx.lineWidth = Math.max(1.2, drawH * 0.0024);
      ctx.lineCap = 'round';
      for (let c = 0; c < 7; c += 1) {
        const isLower = c >= 4;
        const baseV = isLower ? 0.725 + (c - 4) * 0.038 : 0.515 + c * 0.035;
        const uStart = isLower ? 0.67 : 0.48;
        const uSpan = isLower ? 0.22 : 0.14;
        ctx.beginPath();
        const segs = 16;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = uStart + frac * uSpan;
          const wave = Math.sin(frac * Math.PI * 5 + t * 1.45 + c * 1.5) * 0.0042;
          if (i === 0) ctx.moveTo(ix(u), iy(baseV + wave));
          else ctx.lineTo(ix(u), iy(baseV + wave));
        }
        const alpha = 0.14 + Math.sin(t * 1.0 + c * 1.2) * 0.04;
        ctx.strokeStyle = `rgba(218, 255, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      // Concentric ripples around waterfall plunge & grassy river bends
      ctx.lineWidth = Math.max(1.1, drawH * 0.0019);
      for (const r of RIVER_RIPPLES) {
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.36 + r.phase + k * 0.5) % 1 + 1) % 1;
          const expand = 0.55 + p * 0.92;
          const alpha = Math.sin(p * Math.PI) * r.strength;
          ctx.beginPath();
          ctx.ellipse(ix(r.u), iy(r.v), r.rx * drawW * expand, r.ry * drawH * expand, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(240, 255, 255, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      // Twinkling diamond water sparkles
      for (const sp of WATER_SPARKLES) {
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + sp.phase * 2.3), 4);
        if (pulse < 0.08) continue;
        const sx = ix(sp.u + Math.sin(t * 0.7 + sp.phase) * 0.004);
        const sy = iy(sp.v);
        const sz = sp.size * (0.6 + pulse * 0.9);
        ctx.fillStyle = `rgba(255, 255, 255, ${(pulse * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz);
        ctx.lineTo(sx + sz * 0.28, sy - sz * 0.28);
        ctx.lineTo(sx + sz, sy);
        ctx.lineTo(sx + sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx, sy + sz);
        ctx.lineTo(sx - sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx - sz, sy);
        ctx.lineTo(sx - sz * 0.28, sy - sz * 0.28);
        ctx.closePath();
        ctx.fill();
      }

      // Occasional small rising river bubbles
      for (const b of RIVER_BUBBLES) {
        const life = ((t * b.speed + b.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.55;
        ctx.beginPath();
        ctx.arc(ix(b.u + Math.sin(t * 1.2 + b.phase) * 0.003), iy(b.v - life * 0.012), b.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(235, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();

      // ================================================================
      // 5. WATERFALL SPLASH FOAM & BOUNCING SPRAY DROPLETS
      // ================================================================
      for (let m = 0; m < 5; m += 1) {
        const mp = ((t * 0.68 + m * 0.2) % 1 + 1) % 1;
        const mu = 0.510 + m * 0.012;
        const mv = 0.492 - Math.sin(mp * Math.PI) * 0.013;
        const mr = (0.010 + (m % 2) * 0.004) * (0.85 + Math.sin(mp * Math.PI) * 0.3);
        ctx.fillStyle = `rgba(244, 255, 255, ${(Math.sin(mp * Math.PI) * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(mu), iy(mv), drawW * mr, drawH * mr * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sp of WF_SPLASH_SEEDS) {
        const p = ((t * sp.speed + sp.phase) % 1 + 1) % 1;
        const arcY = Math.sin(p * Math.PI) * sp.height;
        const u = 0.535 + sp.uOffset * (0.066 + p * 0.024);
        const v = 0.494 - arcY;
        ctx.fillStyle = `rgba(242, 255, 255, ${(Math.sin(p * Math.PI) * 0.78).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), sp.radius * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 6. GENTLE BREEZE-SWAYING HANGING VINES & CORNER FERNS
      // ================================================================
      ctx.lineCap = 'round';
      for (const v of SWAY_VINES) {
        const isUp = v.y0 > 0.5;
        const sway = Math.sin(t * v.speed + v.phase) * v.amp;
        const x0 = ix(v.x0);
        const y0 = iy(v.y0);
        const x1 = ix(v.x0 + sway * 1.45);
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
      // 7. FLOATING GLOWING MUSHROOM & PORTAL SPORES
      // ================================================================
      for (const s of SPORE_SEEDS) {
        const em = SPORE_EMITTERS[s.emitterIdx];
        const life = ((t * s.speed + s.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.74;
        const sx = ix(em.u + s.driftX + Math.sin(t * 1.2 + s.phase) * s.sway);
        const sy = iy(em.v - life * 0.095);
        ctx.fillStyle = `rgba(${em.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius * (1 - life * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 8. WARM GOLDEN FAIRYTALE FIREFLIES
      // ================================================================
      for (const f of FIREFLY_SEEDS) {
        const fu = f.baseU + Math.sin(t * f.speed + f.phase) * f.rx;
        const fv = f.baseV + Math.cos(t * f.speed * 0.8 + f.phase * 1.3) * f.ry;
        const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + f.phase * 2.1), 2);
        const fx = ix(fu);
        const fy = iy(fv);
        const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, f.size * 3.8);
        glow.addColorStop(0, `rgba(${f.color}, ${(pulse * 0.86).toFixed(3)})`);
        glow.addColorStop(0.45, `rgba(${f.color}, ${(pulse * 0.30).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${f.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, f.size * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 9. FLUTTERING FAIRYTALE BUTTERFLIES drifting across the scene
      // ================================================================
      for (const bf of BUTTERFLIES) {
        const prog = ((t * bf.speed + bf.phase) % 1 + 1) % 1;
        const bu = (bf.startU + prog * 0.36) % 0.94;
        const bv = bf.baseV + Math.sin(prog * Math.PI * 4 + bf.phase * 5) * bf.ampV;
        const env = Math.sin(prog * Math.PI);
        const wing = Math.abs(Math.sin(t * bf.flapSpeed + bf.phase * 4));
        const bx = ix(bu);
        const by = iy(bv);
        const sz = Math.max(3.2, drawW * 0.0044);

        ctx.save();
        ctx.globalAlpha = env * 0.92;
        ctx.translate(bx, by);
        ctx.fillStyle = bf.color;
        ctx.beginPath();
        ctx.ellipse(-sz * 0.55 * wing, -sz * 0.25, sz * 0.65 * (0.28 + wing * 0.72), sz * 0.45, -0.35, 0, Math.PI * 2);
        ctx.ellipse(sz * 0.55 * wing, -sz * 0.25, sz * 0.65 * (0.28 + wing * 0.72), sz * 0.45, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================================================================
      // 10. OCCASIONAL FALLING SUNLIT LEAVES
      // ================================================================
      for (const lf of FALLING_LEAVES) {
        const life = ((t * lf.speed + lf.phase) % 1 + 1) % 1;
        const lu = lf.startU + Math.sin(life * Math.PI * 3.4 + lf.phase) * lf.sway;
        const lv = -0.02 + life * 1.04;
        const alpha = life < 0.08 ? life / 0.08 : life > 0.9 ? (1 - life) / 0.1 : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(ix(lu), iy(lv));
        ctx.rotate(t * lf.rotSpeed + lf.phase);
        ctx.fillStyle = lf.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(2.6, drawW * 0.0042), Math.max(1.4, drawH * 0.0028), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
      {/* Living sunlit waterfall, split river ripples/sparkles, fireflies, fluttering butterflies, spores, vines & leaves */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {/* Soft mist rising gently around the sunlit waterfall splash basin */}
          {[0, 1.35, 2.7].map((delay, idx) => (
            <span
              key={`mfw_mist_${idx}`}
              className="gz-smoke absolute rounded-full bg-cyan-100/42 blur-[6px]"
              style={{
                left: `${52.2 + idx * 1.6}%`,
                top: '48.2%',
                width: 30 + idx * 8,
                height: 18 + idx * 5,
                animationDelay: `${delay}s`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}

          {/* Warm orange/yellow & glowing blue paper lanterns, cabin stall, hollow portal & blue mushrooms */}
          {WARM_GLOWS.map((g, idx) => (
            <div
              key={`mfwglow_${idx}`}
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
