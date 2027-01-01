import { useEffect, useRef, type RefObject } from 'react';

export interface BoatFloatTargets {
  mysteryFloatRef: RefObject<HTMLSpanElement | null>;
  mysteryShadowRef: RefObject<HTMLSpanElement | null>;
  arenaFloatRef: RefObject<HTMLSpanElement | null>;
  arenaShadowRef: RefObject<HTMLSpanElement | null>;
}

interface AdventureIslandSceneProps {
  reduceMotion?: boolean;
  boatTargets?: BoatFloatTargets;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Shared rolling wave-field constants so boat buoyancy & lagoon wave crests stay 100% synchronized
const WAVE_COUNT = 7;
const WAVE_SPEED = 0.092;

// Exact waterline anchor coordinates matching both ships in WorldCanvas.tsx
const MYSTERY_BOAT_UV = { u: 0.585, v: 0.612 };
const ARENA_BOAT_UV = { u: 0.725, v: 0.572 };

// Normalized [0..1] polygon covering the turquoise lagoon & open ocean horizon
const OCEAN_POLY: ReadonlyArray<[number, number]> = [
  [0.515, 0.340],
  [1.0, 0.355],
  [1.0, 0.92],
  [0.86, 0.91],
  [0.74, 0.86],
  [0.64, 0.77],
  [0.56, 0.70],
  [0.50, 0.64],
  [0.478, 0.57],
  [0.495, 0.49],
  [0.525, 0.44],
];

// Normalized [0..1] shoreline curve along the exposed golden sandy cove beach
const SHORELINE_CURVE: ReadonlyArray<[number, number]> = [
  [0.522, 0.468],
  [0.498, 0.518],
  [0.484, 0.572],
  [0.492, 0.625],
  [0.528, 0.672],
  [0.575, 0.715],
  [0.638, 0.758],
  [0.725, 0.848],
  [0.815, 0.885],
  [0.915, 0.908],
];

// Cutout masks for dry wooden pier decks so wave crests stay strictly in the water
const UPPER_PIER_POLY: ReadonlyArray<[number, number]> = [
  [0.774, 0.472],
  [0.822, 0.456],
  [1.0, 0.525],
  [1.0, 0.622],
  [0.774, 0.522],
];

const LOWER_PIER_POLY: ReadonlyArray<[number, number]> = [
  [0.595, 0.768],
  [0.835, 0.675],
  [0.915, 0.728],
  [0.888, 0.820],
  [0.705, 0.862],
];

// Ripple origins around BOTH moored ships, pier pilings, shore rocks & tidal pool
const WATER_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number; boat?: 'mystery' | 'arena' }> = [
  // Mystery Island boat waterline (matches boat_mystery anchor at 58.5%, 61.5%)
  { u: MYSTERY_BOAT_UV.u, v: MYSTERY_BOAT_UV.v, rx: 0.054, ry: 0.017, phase: 0.0, boat: 'mystery' },
  // Tournament Arena boat waterline (matches boat_arena anchor at 72.5%, 57.5%)
  { u: ARENA_BOAT_UV.u, v: ARENA_BOAT_UV.v, rx: 0.052, ry: 0.016, phase: 1.5, boat: 'arena' },
  // Upper pier pilings
  { u: 0.785, v: 0.538, rx: 0.016, ry: 0.006, phase: 0.7 },
  { u: 0.848, v: 0.568, rx: 0.016, ry: 0.006, phase: 2.1 },
  { u: 0.922, v: 0.602, rx: 0.016, ry: 0.006, phase: 1.1 },
  // Foreground pier pilings
  { u: 0.875, v: 0.842, rx: 0.018, ry: 0.007, phase: 1.8 },
  { u: 0.778, v: 0.825, rx: 0.017, ry: 0.007, phase: 0.5 },
  // Small rock spire off the lighthouse cliff
  { u: 0.584, v: 0.458, rx: 0.020, ry: 0.007, phase: 2.6 },
  // Tidal pool splash ripple under the left cliff waterfall
  { u: 0.105, v: 0.630, rx: 0.042, ry: 0.014, phase: 0.9 },
  // Distant tropical Mystery Island cove edge
  { u: 0.688, v: 0.342, rx: 0.030, ry: 0.007, phase: 1.9 },
];

// Drifting puffy sunlit cartoon clouds in the upper sky
const DRIFT_CLOUDS: ReadonlyArray<{ u0: number; v: number; scale: number; speed: number; alpha: number }> = [
  { u0: 0.30, v: 0.095, scale: 0.95, speed: 0.0055, alpha: 0.40 },
  { u0: 0.65, v: 0.082, scale: 1.15, speed: 0.0042, alpha: 0.36 },
  { u0: 0.84, v: 0.125, scale: 0.78, speed: 0.0065, alpha: 0.30 },
  { u0: 0.12, v: 0.138, scale: 0.72, speed: 0.0050, alpha: 0.28 },
];

// Subtle breeze-sway highlights on the snow-laden cartoon pine trees
const SWAY_PINE_BRANCHES: ReadonlyArray<{
  x0: number;
  y0: number;
  len: number;
  angle: number;
  amp: number;
  speed: number;
  phase: number;
}> = [
  { x0: 0.048, y0: 0.245, len: 0.036, angle: 0.40, amp: 0.042, speed: 1.05, phase: 0.0 },
  { x0: 0.048, y0: 0.305, len: 0.042, angle: 0.34, amp: 0.038, speed: 0.94, phase: 1.1 },
  { x0: 0.025, y0: 0.565, len: 0.040, angle: 0.28, amp: 0.036, speed: 0.98, phase: 1.8 },
  { x0: 0.308, y0: 0.105, len: 0.028, angle: 0.42, amp: 0.046, speed: 1.18, phase: 0.4 },
  { x0: 0.348, y0: 0.145, len: 0.025, angle: 2.65, amp: 0.044, speed: 1.12, phase: 1.5 },
  { x0: 0.398, y0: 0.178, len: 0.028, angle: 0.38, amp: 0.044, speed: 1.08, phase: 0.9 },
];

// Gently falling snowflakes drifting softly over the snowy Adventure Island only (fading before tropical Mystery Island!)
const SNOW_FLAKES = Array.from({ length: 48 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.sin(i * 78.233) * 43758.5453;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 45.164) * 43758.5453;
  const r3 = s3 - Math.floor(s3);
  return {
    u0: r1 * 0.52,
    v0: r2,
    speedY: 0.036 + r3 * 0.044,
    driftX: 0.010 + r1 * 0.012,
    swayAmp: 0.006 + r2 * 0.009,
    swayFreq: 0.85 + r3 * 1.0,
    phase: i * 0.97,
    radius: 1.2 + r3 * 1.9,
    alpha: 0.42 + r2 * 0.38,
  };
});

// Delicate crystalline glints on hanging cartoon icicles & upper snowdrifts
const SNOW_SPARKLES: ReadonlyArray<{ u: number; v: number; speed: number; phase: number; size: number; icicle?: boolean }> = [
  { u: 0.195, v: 0.258, speed: 1.7, phase: 0.2, size: 2.7, icicle: true },
  { u: 0.228, v: 0.278, speed: 1.9, phase: 1.3, size: 2.4, icicle: true },
  { u: 0.272, v: 0.268, speed: 1.5, phase: 2.5, size: 2.6, icicle: true },
  { u: 0.474, v: 0.322, speed: 1.8, phase: 0.8, size: 2.7, icicle: true },
  { u: 0.494, v: 0.340, speed: 2.0, phase: 2.0, size: 2.4, icicle: true },
  { u: 0.448, v: 0.158, speed: 1.6, phase: 3.1, size: 2.2, icicle: true },
  { u: 0.185, v: 0.425, speed: 1.2, phase: 0.6, size: 2.4 },
  { u: 0.295, v: 0.365, speed: 1.3, phase: 1.7, size: 2.5 },
  { u: 0.375, v: 0.325, speed: 1.1, phase: 2.9, size: 2.4 },
  { u: 0.255, v: 0.560, speed: 1.2, phase: 1.2, size: 2.3 },
  { u: 0.368, v: 0.410, speed: 1.4, phase: 3.8, size: 2.5 },
  { u: 0.088, v: 0.805, speed: 1.1, phase: 2.2, size: 2.3 },
];

// Subtle sunlit water sparkles scattered across the turquoise lagoon
const SPARKLE_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  u: 0.51 + ((i * 27) % 45) / 100,
  v: 0.36 + ((i * 19) % 40) / 100,
  speed: 0.85 + (i % 4) * 0.35,
  phase: i * 1.09,
  size: 1.5 + (i % 3) * 0.85,
}));

// Waterfall streaks cascading down the snow-framed left cliff into the tidal pool
const WATERFALL_STREAKS = Array.from({ length: 8 }, (_, i) => ({
  offsetU: (i / 7 - 0.5) * 0.030,
  speed: 0.56 + (i % 3) * 0.14,
  phase: (i * 0.37) % 1,
  alpha: 0.34 + (i % 2) * 0.22,
}));

/** Sample the synchronized rolling wave crest + organic cross-swell at normalized bay coordinates (u, v). */
function sampleLagoonWave(u: number, v: number, t: number, seedOffset: number) {
  let crestLift = 0;
  let crestSlope = 0;
  let crestProx = 0;

  const frac = Math.max(0, Math.min(1, (u - 0.48) / 0.52));
  const arcBend = Math.sin(frac * Math.PI) * 0.018;

  for (let w = 0; w < WAVE_COUNT; w += 1) {
    const raw = ((t * WAVE_SPEED + w / WAVE_COUNT) % 1 + 1) % 1;
    const persp = raw * raw * 0.62 + raw * 0.38;
    const fade = Math.sin(raw * Math.PI);
    const ripple =
      Math.sin(frac * Math.PI * (6 - persp * 2) + t * 1.12 + w * 1.7) * (0.0026 + persp * 0.0024);
    const crestV = 0.365 + persp * 0.42 + arcBend * persp + ripple;
    const dv = v - crestV;
    const sigma = 0.038;
    const gauss = Math.exp(-(dv * dv) / (2 * sigma * sigma)) * fade;
    crestLift += gauss;
    // As a wave approaches from behind/above (dv > 0) vs passes in front (dv < 0), boat pitches organically
    crestSlope += (dv / sigma) * gauss;
    if (gauss > crestProx) crestProx = gauss;
  }

  // Non-repeating multi-harmonic ocean swell so the motion never feels robotic or looped
  const swellA = Math.sin(t * 1.14 + seedOffset);
  const swellB = Math.sin(t * 1.83 + seedOffset * 1.73 + 0.9);
  const swellC = Math.sin(t * 0.61 + seedOffset * 0.52 + 2.4);
  const rollHarm =
    Math.sin(t * 0.93 + seedOffset * 1.1 + 0.4) * 0.62 +
    Math.sin(t * 1.57 + seedOffset * 2.1 + 1.8) * 0.34 +
    Math.sin(t * 0.47 + seedOffset * 0.7) * 0.22;

  const dy = -(crestLift * 3.9 + swellA * 1.9 + swellB * 1.05 + swellC * 0.85);
  const dx = Math.sin(t * 0.72 + seedOffset * 1.3) * 1.8 + Math.sin(t * 1.31 + seedOffset * 0.8) * 0.9;
  const rotDeg = crestSlope * 3.1 + rollHarm * 2.15;

  return {
    dx,
    dy,
    rotDeg,
    crestProx: Math.min(1, crestProx),
  };
}

function sampleShoreY(u: number): number {
  if (u <= SHORELINE_CURVE[0][0]) return SHORELINE_CURVE[0][1];
  for (let i = 0; i < SHORELINE_CURVE.length - 1; i += 1) {
    const [x0, y0] = SHORELINE_CURVE[i];
    const [x1, y1] = SHORELINE_CURVE[i + 1];
    if (u <= x1) {
      const t = (u - x0) / Math.max(0.0001, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return SHORELINE_CURVE[SHORELINE_CURVE.length - 1][1];
}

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

export function AdventureIslandScene({ reduceMotion = false, boatTargets }: AdventureIslandSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boatTargetsRef = useRef(boatTargets);
  boatTargetsRef.current = boatTargets;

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

    const resetBoatTransforms = () => {
      const bt = boatTargetsRef.current;
      if (!bt) return;
      if (bt.mysteryFloatRef.current) bt.mysteryFloatRef.current.style.transform = '';
      if (bt.mysteryShadowRef.current) {
        bt.mysteryShadowRef.current.style.transform = '';
        bt.mysteryShadowRef.current.style.opacity = '';
      }
      if (bt.arenaFloatRef.current) bt.arenaFloatRef.current.style.transform = '';
      if (bt.arenaShadowRef.current) {
        bt.arenaShadowRef.current.style.transform = '';
        bt.arenaShadowRef.current.style.opacity = '';
      }
    };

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

    const drawCloud = (cx: number, cy: number, scale: number, drawW: number, alpha: number) => {
      const r = drawW * 0.022 * scale;
      ctx.save();
      ctx.fillStyle = `rgba(255, 252, 242, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
      ctx.arc(cx - r * 1.1, cy + r * 0.25, r * 0.68, 0, Math.PI * 2);
      ctx.arc(cx + r * 1.12, cy + r * 0.2, r * 0.75, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.35, cy - r * 0.42, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      const { drawX, drawY, drawW, drawH } = getCoverRect(cw, ch);
      const ix = (u: number) => drawX + u * drawW;
      const iy = (v: number) => drawY + v * drawH;
      const waveScale = Math.max(0.75, Math.min(1.25, drawH / 768));

      // Compute synchronized buoyancy for both moored ships from the exact lagoon wave field
      const mWave = sampleLagoonWave(MYSTERY_BOAT_UV.u, MYSTERY_BOAT_UV.v, t, 0.25);
      const aWave = sampleLagoonWave(ARENA_BOAT_UV.u, ARENA_BOAT_UV.v, t, 2.15);

      if (!reduceMotion && boatTargetsRef.current) {
        const bt = boatTargetsRef.current;
        if (bt.mysteryFloatRef.current) {
          bt.mysteryFloatRef.current.style.transform = `translate3d(${(mWave.dx * waveScale).toFixed(2)}px, ${(mWave.dy * waveScale).toFixed(2)}px, 0) rotate(${mWave.rotDeg.toFixed(2)}deg)`;
        }
        if (bt.mysteryShadowRef.current) {
          const sx = 1 + mWave.dy * 0.015;
          const sy = 1 - mWave.dy * 0.025;
          bt.mysteryShadowRef.current.style.transform = `translate(-50%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          bt.mysteryShadowRef.current.style.opacity = Math.max(0.45, Math.min(1, 0.85 + mWave.dy * 0.035)).toFixed(3);
        }
        if (bt.arenaFloatRef.current) {
          bt.arenaFloatRef.current.style.transform = `translate3d(${(aWave.dx * waveScale).toFixed(2)}px, ${(aWave.dy * waveScale).toFixed(2)}px, 0) rotate(${aWave.rotDeg.toFixed(2)}deg)`;
        }
        if (bt.arenaShadowRef.current) {
          const sx = 1 + aWave.dy * 0.015;
          const sy = 1 - aWave.dy * 0.025;
          bt.arenaShadowRef.current.style.transform = `translate(-50%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          bt.arenaShadowRef.current.style.opacity = Math.max(0.45, Math.min(1, 0.85 + aWave.dy * 0.035)).toFixed(3);
        }
      }

      // 1. Soft drifting clouds across the crisp bright sky
      for (const cl of DRIFT_CLOUDS) {
        const u = ((cl.u0 + t * cl.speed) % 1.24 + 1.24) % 1.24 - 0.12;
        drawCloud(ix(u), iy(cl.v), cl.scale, drawW, cl.alpha);
      }

      // 2. Living turquoise lagoon & ocean waves (clipped strictly to water, excluding both wooden piers)
      ctx.save();
      ctx.beginPath();
      OCEAN_POLY.forEach(([u, v], idx) => {
        if (idx === 0) ctx.moveTo(ix(u), iy(v));
        else ctx.lineTo(ix(u), iy(v));
      });
      ctx.closePath();
      UPPER_PIER_POLY.forEach(([u, v], idx) => {
        if (idx === 0) ctx.moveTo(ix(u), iy(v));
        else ctx.lineTo(ix(u), iy(v));
      });
      ctx.closePath();
      LOWER_PIER_POLY.forEach(([u, v], idx) => {
        if (idx === 0) ctx.moveTo(ix(u), iy(v));
        else ctx.lineTo(ix(u), iy(v));
      });
      ctx.closePath();
      ctx.clip('evenodd');

      // 2a. Sunlit depth shimmer shifting slowly across the bay
      const shimmerGrad = ctx.createRadialGradient(
        ix(0.65 + Math.sin(t * 0.24) * 0.04),
        iy(0.49 + Math.cos(t * 0.19) * 0.015),
        drawW * 0.02,
        ix(0.66),
        iy(0.50),
        drawW * 0.31,
      );
      shimmerGrad.addColorStop(0, `rgba(145, 255, 252, ${0.14 + Math.sin(t * 0.55) * 0.035})`);
      shimmerGrad.addColorStop(0.55, `rgba(45, 212, 191, ${0.06 + Math.cos(t * 0.4) * 0.02})`);
      shimmerGrad.addColorStop(1, 'rgba(13, 148, 136, 0)');
      ctx.fillStyle = shimmerGrad;
      ctx.fillRect(ix(0.45), iy(0.33), drawW * 0.56, drawH * 0.60);

      // 2b. Continuous rolling wave crests moving shoreward in perspective (synced with sampleLagoonWave!)
      for (let w = 0; w < WAVE_COUNT; w += 1) {
        const raw = ((t * WAVE_SPEED + w / WAVE_COUNT) % 1 + 1) % 1;
        const persp = raw * raw * 0.62 + raw * 0.38;
        const fade = Math.sin(raw * Math.PI);
        if (fade < 0.05) continue;

        const baseV = 0.365 + persp * 0.42;
        ctx.beginPath();
        const segs = 30;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.48 + frac * 0.52;
          const bend = Math.sin(frac * Math.PI) * 0.018 * persp;
          const ripple = Math.sin(frac * Math.PI * (6 - persp * 2) + t * 1.12 + w * 1.7) * (0.0026 + persp * 0.0024);
          if (i === 0) ctx.moveTo(ix(u), iy(baseV + bend + ripple));
          else ctx.lineTo(ix(u), iy(baseV + bend + ripple));
        }
        ctx.lineWidth = Math.max(1.1, drawH * (0.0018 + persp * 0.0034));
        ctx.strokeStyle = `rgba(235, 255, 255, ${(fade * (0.16 + persp * 0.16)).toFixed(3)})`;
        ctx.stroke();
      }

      // 2c. Sun reflection path dancing across the horizon water
      for (let m = 0; m < 12; m += 1) {
        const frac = m / 11;
        const v = 0.355 + frac * 0.18;
        const halfW = (0.013 + frac * 0.028) * (0.65 + 0.35 * Math.sin(t * 2.1 + m * 1.4));
        const shift = Math.sin(t * 1.3 + m * 1.7) * (0.005 + frac * 0.009);
        const alpha = (0.24 + 0.18 * Math.sin(t * 2.6 + m * 1.9)) * (1 - frac * 0.42);
        ctx.beginPath();
        ctx.moveTo(ix(0.618 + shift - halfW), iy(v));
        ctx.lineTo(ix(0.618 + shift + halfW), iy(v));
        ctx.lineWidth = Math.max(1.2, drawH * (0.0022 + frac * 0.002));
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(255, 252, 224, ${Math.max(0, alpha).toFixed(3)})`;
        ctx.stroke();
      }

      // 2d. Organic lapping white shoreline foam along the exposed golden sandy beach
      for (let s = 0; s < 3; s += 1) {
        const cycle = ((t * 0.21 + s / 3) % 1 + 1) % 1;
        const advance =
          cycle < 0.42
            ? Math.sin((cycle / 0.42) * (Math.PI * 0.5))
            : Math.cos(((cycle - 0.42) / 0.58) * (Math.PI * 0.5)) * (1 - (cycle - 0.42) * 0.25);
        const crestAlpha =
          cycle < 0.14 ? cycle / 0.14 : cycle > 0.62 ? Math.max(0, 1 - (cycle - 0.62) / 0.38) : 1;
        if (crestAlpha < 0.04) continue;

        const rushV = -0.015 + advance * 0.032;
        ctx.beginPath();
        const segs = 38;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.486 + frac * 0.43;
          const scallop = Math.sin(frac * Math.PI * 8 + s * 2.1 + t * 0.9) * 0.004;
          const v = sampleShoreY(u) + rushV + scallop;
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, drawH * (0.0040 + advance * 0.0028));
        ctx.strokeStyle = `rgba(248, 255, 255, ${(crestAlpha * 0.68).toFixed(3)})`;
        ctx.stroke();
      }

      // 2e. Twinkling sunlit water sparkles
      for (const sp of SPARKLE_SEEDS) {
        const tw = Math.pow(Math.max(0, Math.sin(t * sp.speed + sp.phase)), 3);
        if (tw < 0.12) continue;
        const sx = ix(sp.u + Math.sin(t * 0.5 + sp.phase) * 0.004);
        const sy = iy(sp.v);
        const r = sp.size * (0.7 + tw * 0.6);
        ctx.fillStyle = `rgba(255, 254, 232, ${(tw * 0.80).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // 3. Concentric water ripples around BOTH moored ships (intensifying as waves hit hulls!), pilings & rocks
      ctx.lineWidth = Math.max(1.2, drawH * 0.0021);
      for (const rr of WATER_RIPPLES) {
        const boost =
          rr.boat === 'mystery' ? 1 + mWave.crestProx * 0.55 : rr.boat === 'arena' ? 1 + aWave.crestProx * 0.55 : 1;
        const shiftX =
          rr.boat === 'mystery' ? mWave.dx * 0.00025 : rr.boat === 'arena' ? aWave.dx * 0.00025 : 0;
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.34 + rr.phase + k * 0.5) % 1 + 1) % 1;
          const expand = 0.70 + p * (rr.boat ? 0.92 : 0.82);
          const alpha = Math.min(0.68, Math.sin(p * Math.PI) * 0.40 * boost);
          ctx.beginPath();
          ctx.ellipse(ix(rr.u + shiftX), iy(rr.v), rr.rx * drawW * expand, rr.ry * drawH * expand, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(240, 255, 255, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      // 4. Sparkling left-cliff cartoon waterfall cascade & rising soft mist
      ctx.save();
      ctx.lineCap = 'round';
      for (const st of WATERFALL_STREAKS) {
        const p = ((t * st.speed + st.phase) % 1 + 1) % 1;
        const uTop = 0.098 + st.offsetU * (0.7 + p * 0.55);
        const vTop = 0.468 + p * 0.135;
        const vBot = Math.min(0.625, vTop + 0.036);
        const alpha = Math.sin(p * Math.PI) * st.alpha;
        ctx.strokeStyle = `rgba(235, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, drawW * 0.0022);
        ctx.beginPath();
        ctx.moveTo(ix(uTop), iy(vTop));
        ctx.lineTo(ix(uTop + 0.006), iy(vBot));
        ctx.stroke();
      }
      const poolMistAlpha = 0.24 + Math.sin(t * 1.4) * 0.07;
      const poolMist = ctx.createRadialGradient(
        ix(0.105),
        iy(0.622),
        drawW * 0.006,
        ix(0.105),
        iy(0.622),
        drawW * 0.045,
      );
      poolMist.addColorStop(0, `rgba(224, 255, 255, ${poolMistAlpha.toFixed(3)})`);
      poolMist.addColorStop(1, 'rgba(224, 255, 255, 0)');
      ctx.fillStyle = poolMist;
      ctx.fillRect(ix(0.05), iy(0.57), drawW * 0.11, drawH * 0.10);
      ctx.restore();

      // Subtle distant tropical mist shimmer at lush green Mystery Island twin waterfalls
      const farMistAlpha = 0.22 + Math.sin(t * 0.9) * 0.07;
      const farMist = ctx.createRadialGradient(
        ix(0.762),
        iy(0.326),
        drawW * 0.004,
        ix(0.762),
        iy(0.326),
        drawW * 0.034,
      );
      farMist.addColorStop(0, `rgba(210, 255, 245, ${farMistAlpha.toFixed(3)})`);
      farMist.addColorStop(1, 'rgba(210, 255, 245, 0)');
      ctx.fillStyle = farMist;
      ctx.fillRect(ix(0.72), iy(0.28), drawW * 0.09, drawH * 0.09);

      // 5. Soft sweeping blue beacon light from the lighthouse lantern cupola (u: 0.461, v: 0.106)
      const sweep = Math.sin(t * 0.46);
      const beamAlpha = 0.14 + Math.abs(sweep) * 0.09;
      ctx.save();
      ctx.translate(ix(0.461), iy(0.106));
      ctx.rotate(sweep * 0.26 + 0.06);
      const beamGrad = ctx.createLinearGradient(0, 0, drawW * 0.26, 0);
      beamGrad.addColorStop(0, `rgba(125, 211, 252, ${(beamAlpha * 1.55).toFixed(3)})`);
      beamGrad.addColorStop(0.55, `rgba(56, 189, 248, ${(beamAlpha * 0.46).toFixed(3)})`);
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -drawH * 0.012);
      ctx.lineTo(drawW * 0.26, -drawH * 0.072);
      ctx.lineTo(drawW * 0.26, drawH * 0.072);
      ctx.lineTo(0, drawH * 0.012);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 6. Gliding seabirds flapping gently across the sunlit sky
      for (let b = 0; b < 4; b += 1) {
        const birdPhase = ((t * (0.024 + b * 0.005) + b * 0.27) % 1 + 1) % 1;
        const bu = 0.44 + birdPhase * 0.52;
        const bv = 0.11 + (b % 3) * 0.040 + Math.sin(t * 0.8 + b * 1.9) * 0.012;
        const wing = Math.sin(t * (4.6 + b * 0.6) + b * 2.1);
        const wingSpan = drawW * (0.0066 + (b === 1 ? 0.0020 : 0));
        const flapY = wing * drawH * 0.0052;
        const bAlpha = Math.sin(birdPhase * Math.PI) * 0.68;

        ctx.beginPath();
        ctx.moveTo(ix(bu) - wingSpan, iy(bv) - flapY);
        ctx.quadraticCurveTo(ix(bu) - wingSpan * 0.45, iy(bv) - drawH * 0.004, ix(bu), iy(bv));
        ctx.quadraticCurveTo(ix(bu) + wingSpan * 0.45, iy(bv) - drawH * 0.004, ix(bu) + wingSpan, iy(bv) - flapY);
        ctx.strokeStyle = `rgba(28, 62, 86, ${bAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.3, drawH * 0.0021);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 7. Gentle breeze sway highlights on snow-laden cartoon pine branches
      ctx.lineCap = 'round';
      for (const pf of SWAY_PINE_BRANCHES) {
        const sway = Math.sin(t * pf.speed + pf.phase) * pf.amp;
        const ang = pf.angle + sway;
        const xStart = ix(pf.x0);
        const yStart = iy(pf.y0);
        const lenPx = pf.len * drawW;
        const xEnd = xStart + Math.cos(ang) * lenPx;
        const yEnd = yStart + Math.sin(ang) * lenPx;
        const cx = xStart + Math.cos(ang - 0.16) * lenPx * 0.55;
        const cy = yStart + Math.sin(ang - 0.16) * lenPx * 0.55;
        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        ctx.quadraticCurveTo(cx, cy, xEnd, yEnd);
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.36)';
        ctx.lineWidth = Math.max(1.5, drawH * 0.0040);
        ctx.stroke();
      }

      // 8. Crystalline twinkle glints on hanging icicles & snowdrifts
      for (const sp of SNOW_SPARKLES) {
        const tw = Math.pow(Math.max(0, Math.sin(t * sp.speed + sp.phase)), 4);
        if (tw < 0.08) continue;
        const sx = ix(sp.u);
        const sy = iy(sp.v);
        const arm = sp.size * (sp.icicle ? 1.45 : 1.15) * (0.65 + tw * 0.75);
        const alpha = tw * (sp.icicle ? 0.90 : 0.75);
        ctx.save();
        ctx.translate(sx, sy);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, arm * 1.9);
        glow.addColorStop(
          0,
          sp.icicle ? `rgba(186, 230, 253, ${(alpha * 0.75).toFixed(3)})` : `rgba(255, 255, 255, ${(alpha * 0.65).toFixed(3)})`,
        );
        glow.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, arm * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, drawH * 0.0016);
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.lineTo(arm, 0);
        ctx.moveTo(0, -arm);
        ctx.lineTo(0, arm);
        ctx.stroke();
        ctx.restore();
      }

      // 9. Gently falling snowflakes strictly over the snowy Adventure Island (never over Mystery Island!)
      for (const fl of SNOW_FLAKES) {
        const v = ((fl.v0 + t * fl.speedY) % 1.08 + 1.08) % 1.08 - 0.04;
        const uBase = ((fl.u0 + t * fl.driftX) % 0.56 + 0.56) % 0.56;
        const u = uBase + Math.sin(t * fl.swayFreq + fl.phase) * fl.swayAmp;
        const rightFade = u > 0.42 ? Math.max(0, 1 - (u - 0.42) / 0.14) : 1;
        const alpha = fl.alpha * rightFade;
        if (alpha < 0.04) continue;
        const sx = ix(u);
        const sy = iy(v);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, fl.radius * Math.max(0.75, drawH / 768), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const startTime = performance.now();
    drawFrame(0);

    if (reduceMotion) {
      resetBoatTransforms();
      const roStatic =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              resize();
              drawFrame(0);
            })
          : null;
      roStatic?.observe(canvas);
      return () => {
        roStatic?.disconnect();
        resetBoatTransforms();
      };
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
      resetBoatTransforms();
    };
  }, [reduceMotion]);

  return (
    <div
      className="absolute inset-0 pointer-events-none z-[4] overflow-hidden"
      aria-hidden="true"
    >
      {/* Living turquoise waves, beach foam, wave-synced ship ripples, waterfall cascade, lighthouse beam, falling snow, pine sway & icicle glints */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Flickering blue glow on lighthouse cupola & warm amber glow on harbor post / pier lanterns */}
      {!reduceMotion && (
        <>
          {[
            { x: 46.1, y: 10.6, w: 7.5, h: 12, color: 'rgba(125,211,252,0.58)', outer: 'rgba(14,165,233,0.18)', dur: '3.2s', d: '0s' },
            { x: 43.8, y: 46.2, w: 4.0, h: 6.8, color: 'rgba(251,191,36,0.42)', outer: 'rgba(251,146,60,0.14)', dur: '2.7s', d: '0.4s' },
            { x: 80.1, y: 41.2, w: 4.2, h: 7.2, color: 'rgba(251,191,36,0.44)', outer: 'rgba(251,146,60,0.14)', dur: '3.0s', d: '0.9s' },
            { x: 85.3, y: 62.3, w: 4.4, h: 7.6, color: 'rgba(251,191,36,0.46)', outer: 'rgba(251,146,60,0.14)', dur: '2.8s', d: '1.3s' },
            { x: 71.0, y: 74.7, w: 4.2, h: 7.2, color: 'rgba(251,191,36,0.44)', outer: 'rgba(251,146,60,0.14)', dur: '3.1s', d: '0.6s' },
          ].map((l, idx) => (
            <div
              key={`isl_l_${idx}`}
              className="gz-torch-flicker absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${l.x}%`,
                top: `${l.y}%`,
                width: `${l.w}%`,
                height: `${l.h}%`,
                background: `radial-gradient(circle, ${l.color} 0%, ${l.outer} 55%, transparent 78%)`,
                animationDuration: l.dur,
                animationDelay: l.d,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
