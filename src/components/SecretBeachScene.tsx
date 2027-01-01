import { useEffect, useRef } from 'react';

interface SecretBeachSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Normalized [0..1] polygon for the main ocean bay water surface (includes ~0.022 damp sand band so lapping foam extends naturally onto wet sand)
const OCEAN_BAY_POLY: ReadonlyArray<[number, number]> = [
  [0.242, 0.369],
  [0.672, 0.369],
  [0.670, 0.400],
  [0.662, 0.435],
  [0.638, 0.455],
  [0.617, 0.470],
  [0.618, 0.483],
  [0.662, 0.490],
  [0.700, 0.496],
  [0.738, 0.502],
  [0.785, 0.512],
  [0.818, 0.528],
  [0.855, 0.548],
  [0.868, 0.578],
  [0.868, 0.612],
  [0.840, 0.642],
  [0.795, 0.672],
  [0.738, 0.700],
  [0.678, 0.722],
  [0.615, 0.740],
  [0.550, 0.750],
  [0.495, 0.742],
  [0.435, 0.727],
  [0.382, 0.714],
  [0.355, 0.690],
  [0.315, 0.674],
  [0.278, 0.642],
  [0.278, 0.618],
  [0.302, 0.596],
  [0.308, 0.578],
  [0.285, 0.552],
  [0.258, 0.518],
  [0.245, 0.485],
  [0.242, 0.440],
];

// Normalized [0..1] resting shoreline spline from left boulders to right ship bow
const SHORELINE_CURVE: ReadonlyArray<[number, number]> = [
  [0.280, 0.618],
  [0.315, 0.652],
  [0.355, 0.668],
  [0.382, 0.692],
  [0.435, 0.705],
  [0.495, 0.720],
  [0.550, 0.728],
  [0.615, 0.718],
  [0.675, 0.700],
  [0.735, 0.678],
  [0.790, 0.650],
  [0.835, 0.620],
  [0.862, 0.592],
];

// Dry rock pillar bases of the sea arch (subtracted via evenodd so water wraps around stone)
const ARCH_PILLARS: ReadonlyArray<{ cx: number; cy: number; rx: number; ry: number }> = [
  { cx: 0.312, cy: 0.478, rx: 0.029, ry: 0.011 },
  { cx: 0.448, cy: 0.470, rx: 0.028, ry: 0.011 },
];

// Left shoreline tidepool contour (strictly inside the rounded slate boulders)
const TIDEPOOL_POLY: ReadonlyArray<[number, number]> = [
  [0.128, 0.745],
  [0.145, 0.712],
  [0.188, 0.695],
  [0.240, 0.705],
  [0.278, 0.725],
  [0.278, 0.755],
  [0.252, 0.785],
  [0.200, 0.794],
  [0.150, 0.782],
  [0.128, 0.764],
];

// Ripples around rocks & sea arch bases
const ROCK_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number }> = [
  { u: 0.312, v: 0.480, rx: 0.036, ry: 0.012, phase: 0.0 },
  { u: 0.448, v: 0.472, rx: 0.035, ry: 0.012, phase: 1.4 },
  { u: 0.362, v: 0.562, rx: 0.025, ry: 0.009, phase: 0.7 },
  { u: 0.315, v: 0.652, rx: 0.028, ry: 0.010, phase: 2.3 },
  { u: 0.628, v: 0.482, rx: 0.028, ry: 0.010, phase: 1.9 },
  { u: 0.840, v: 0.585, rx: 0.028, ry: 0.009, phase: 3.1 },
];

// Small underwater bubbles & surface glints
const BUBBLE_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  u: 0.33 + ((i * 37) % 48) / 100,
  v: 0.56 + ((i * 19) % 13) / 100,
  speed: 0.28 + (i % 5) * 0.09,
  phase: i * 1.13,
  radius: 1.4 + (i % 3) * 0.8,
}));

const TIDEPOOL_BUBBLES = Array.from({ length: 6 }, (_, i) => ({
  u: 0.155 + ((i * 23) % 10) / 100,
  v: 0.720 + ((i * 17) % 52) / 1000,
  speed: 0.22 + (i % 3) * 0.08,
  phase: i * 1.7,
  radius: 1.2 + (i % 2) * 0.6,
}));

// Subtle organic breeze-swaying frond highlight strokes (never moving the static cliff/sand/ship)
const SWAY_FRONDS: ReadonlyArray<{
  x0: number;
  y0: number;
  len: number;
  angle: number;
  amp: number;
  speed: number;
  phase: number;
  color: string;
}> = [
  { x0: 0.075, y0: 0.068, len: 0.070, angle: 0.45, amp: 0.045, speed: 1.05, phase: 0.0, color: 'rgba(66, 178, 128, 0.26)' },
  { x0: 0.075, y0: 0.068, len: 0.066, angle: 1.05, amp: 0.040, speed: 0.92, phase: 1.1, color: 'rgba(48, 148, 108, 0.24)' },
  { x0: 0.200, y0: 0.078, len: 0.056, angle: 0.35, amp: 0.050, speed: 1.15, phase: 0.5, color: 'rgba(72, 188, 134, 0.28)' },
  { x0: 0.200, y0: 0.078, len: 0.058, angle: 2.35, amp: 0.045, speed: 1.00, phase: 1.8, color: 'rgba(56, 162, 118, 0.24)' },
  { x0: 0.262, y0: 0.160, len: 0.045, angle: 0.55, amp: 0.052, speed: 1.22, phase: 2.4, color: 'rgba(72, 188, 134, 0.26)' },
  { x0: 0.058, y0: 0.940, len: 0.085, angle: -1.15, amp: 0.042, speed: 1.08, phase: 0.7, color: 'rgba(84, 198, 132, 0.24)' },
  { x0: 0.915, y0: 0.940, len: 0.082, angle: -1.95, amp: 0.042, speed: 1.12, phase: 1.9, color: 'rgba(84, 198, 132, 0.24)' },
];

const CAMPFIRE_SPARKS = Array.from({ length: 12 }, (_, i) => ({
  offsetX: ((i * 17) % 10 - 5) * 0.0032,
  speed: 0.35 + (i % 4) * 0.11,
  phase: i * 0.87,
  sway: 0.004 + (i % 3) * 0.0025,
  size: 1.4 + (i % 3) * 0.8,
}));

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

export function SecretBeachScene({ reduceMotion = false }: SecretBeachSceneProps) {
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

    const buildOceanClip = (ix: (u: number) => number, iy: (v: number) => number, drawW: number, drawH: number) => {
      ctx.beginPath();
      OCEAN_BAY_POLY.forEach(([u, v], idx) => {
        if (idx === 0) ctx.moveTo(ix(u), iy(v));
        else ctx.lineTo(ix(u), iy(v));
      });
      ctx.closePath();
      // Cut out both dry sea-arch rock bases so waves wrap behind/around them cleanly
      for (const p of ARCH_PILLARS) {
        const cx = ix(p.cx);
        const cy = iy(p.cy);
        const rx = p.rx * drawW;
        const ry = p.ry * drawH;
        ctx.moveTo(cx + rx, cy);
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      }
    };

    const buildTidepoolClip = (ix: (u: number) => number, iy: (v: number) => number) => {
      ctx.beginPath();
      TIDEPOOL_POLY.forEach(([u, v], idx) => {
        if (idx === 0) ctx.moveTo(ix(u), iy(v));
        else ctx.lineTo(ix(u), iy(v));
      });
      ctx.closePath();
    };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      const { drawX, drawY, drawW, drawH } = getCoverRect(cw, ch);
      const ix = (u: number) => drawX + u * drawW;
      const iy = (v: number) => drawY + v * drawH;

      // ================================================================
      // 1. MAIN OCEAN BAY — clipped strictly to the water + damp tideline
      // ================================================================
      ctx.save();
      buildOceanClip(ix, iy, drawW, drawH);
      ctx.clip('evenodd');

      // 1a. Subtle living water-color & depth shimmer across the bay
      const driftX = Math.sin(t * 0.28) * 0.045;
      const driftY = Math.cos(t * 0.21) * 0.015;
      const colorShift = ctx.createRadialGradient(
        ix(0.49 + driftX),
        iy(0.51 + driftY),
        drawW * 0.02,
        ix(0.50),
        iy(0.52),
        drawW * 0.34,
      );
      colorShift.addColorStop(0, `rgba(64, 238, 224, ${0.13 + Math.sin(t * 0.6) * 0.035})`);
      colorShift.addColorStop(0.55, `rgba(22, 168, 178, ${0.07 + Math.cos(t * 0.45) * 0.02})`);
      colorShift.addColorStop(1, 'rgba(10, 62, 92, 0.08)');
      ctx.fillStyle = colorShift;
      ctx.fillRect(ix(0.22), iy(0.36), drawW * 0.68, drawH * 0.41);

      // 1b. Slowly shifting aurora & twilight sky reflection in mid-bay
      const auroraGrad = ctx.createRadialGradient(
        ix(0.54 + Math.sin(t * 0.32) * 0.03),
        iy(0.43),
        drawW * 0.01,
        ix(0.54),
        iy(0.44),
        drawW * 0.16,
      );
      auroraGrad.addColorStop(0, `rgba(110, 245, 225, ${0.11 + Math.sin(t * 0.7) * 0.04})`);
      auroraGrad.addColorStop(0.6, `rgba(167, 139, 250, ${0.055 + Math.cos(t * 0.5) * 0.02})`);
      auroraGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = auroraGrad;
      ctx.fillRect(ix(0.34), iy(0.37), drawW * 0.40, drawH * 0.16);

      // 1c. Subtle underwater caustic light ribbons drifting through shallow water
      ctx.lineWidth = Math.max(1.2, drawH * 0.0026);
      for (let c = 0; c < 4; c += 1) {
        const baseV = 0.505 + c * 0.041 + Math.sin(t * 0.35 + c * 1.4) * 0.006;
        ctx.beginPath();
        const segs = 28;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.28 + frac * 0.56;
          const wave =
            Math.sin(frac * Math.PI * 5.2 + t * (0.55 + c * 0.08) + c * 1.9) * 0.0075 +
            Math.cos(frac * Math.PI * 3.1 - t * 0.38 + c) * 0.004;
          const px = ix(u);
          const py = iy(baseV + wave);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        const alpha = 0.095 + Math.sin(t * 0.8 + c * 1.3) * 0.03;
        ctx.strokeStyle = `rgba(160, 255, 244, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }

      // 1d. Continuous rolling ocean surface waves (horizon -> shore, perspective accelerated)
      const waveCount = 7;
      for (let w = 0; w < waveCount; w += 1) {
        const rawPhase = ((t * 0.095 + w / waveCount) % 1 + 1) % 1;
        // Perspective curve: tight & slow near horizon, wider & clearer near beach
        const persp = rawPhase * rawPhase * 0.65 + rawPhase * 0.35;
        const fade = Math.sin(rawPhase * Math.PI);
        if (fade < 0.04) continue;

        const baseV = 0.376 + persp * 0.320;
        const segs = 34;

        ctx.beginPath();
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.242 + frac * 0.626;
          // Bend slightly to echo the curving cove as waves near the sand
          const coveBend = Math.sin(frac * Math.PI) * 0.022 * persp;
          const ripple = Math.sin(frac * Math.PI * (6 - persp * 2) + t * 1.05 + w * 1.7) * (0.0032 + persp * 0.0028);
          const px = ix(u);
          const py = iy(baseV + coveBend + ripple);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        // Soft crest highlight
        ctx.lineWidth = Math.max(1, drawH * (0.0018 + persp * 0.0038));
        ctx.strokeStyle = `rgba(218, 255, 252, ${(fade * (0.14 + persp * 0.14)).toFixed(3)})`;
        ctx.stroke();

        // Subtle deeper teal trough right under the crest
        ctx.save();
        ctx.translate(0, Math.max(1.5, drawH * (0.0025 + persp * 0.003)));
        ctx.lineWidth = Math.max(1, drawH * (0.002 + persp * 0.0032));
        ctx.strokeStyle = `rgba(8, 72, 102, ${(fade * 0.12).toFixed(3)})`;
        ctx.stroke();
        ctx.restore();
      }

      // 1e. Moonlit rippling water reflection column beneath the crescent moon (u ≈ 0.355)
      for (let m = 0; m < 15; m += 1) {
        const frac = m / 14;
        const v = 0.382 + frac * 0.23;
        const halfW = (0.010 + frac * 0.026) * (0.65 + 0.35 * Math.sin(t * 2.1 + m * 1.37));
        const shift = Math.sin(t * 1.45 + m * 1.9) * (0.006 + frac * 0.011);
        const alpha = (0.20 + 0.18 * Math.sin(t * 2.8 + m * 2.1)) * (1 - frac * 0.45);
        ctx.beginPath();
        ctx.moveTo(ix(0.356 + shift - halfW), iy(v));
        ctx.lineTo(ix(0.356 + shift + halfW), iy(v));
        ctx.lineWidth = Math.max(1.2, drawH * (0.0022 + frac * 0.002));
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(218, 255, 252, ${Math.max(0, alpha).toFixed(3)})`;
        ctx.stroke();
      }

      // 1f. Occasional graceful underwater fish silhouette gliding across the mid-bay
      const fishCycle = (t * 0.065) % 1;
      if (fishCycle < 0.65) {
        const fProg = fishCycle / 0.65;
        const fU = 0.36 + fProg * 0.34;
        const fV = 0.56 + Math.sin(fProg * Math.PI * 2.0) * 0.028;
        const fAlpha = Math.sin(fProg * Math.PI) * 0.18;
        const wag = Math.sin(t * 8.0) * 0.003;
        ctx.save();
        ctx.translate(ix(fU), iy(fV));
        ctx.rotate(Math.cos(fProg * Math.PI * 2.0) * 0.16);
        ctx.fillStyle = `rgba(7, 58, 86, ${fAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, drawW * 0.009, drawH * 0.0042, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-drawW * 0.007, 0);
        ctx.lineTo(-drawW * 0.015, -drawH * (0.0055 - wag));
        ctx.lineTo(-drawW * 0.015, drawH * (0.0055 + wag));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 1g. Concentric ripples around sea arch pillars & shoreline boulders
      ctx.lineWidth = Math.max(1.1, drawH * 0.0018);
      for (const rr of ROCK_RIPPLES) {
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.32 + rr.phase + k * 0.5) % 1 + 1) % 1;
          const expand = 0.72 + p * 0.92;
          const alpha = Math.sin(p * Math.PI) * 0.34;
          ctx.beginPath();
          ctx.ellipse(ix(rr.u), iy(rr.v), rr.rx * drawW * expand, rr.ry * drawH * expand, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(220, 255, 252, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      // 1h. Shoreline lapping waves — 3 staggered organic cycles advancing onto wet sand & fading back
      const shoreCycles = 3;
      const shoreSegs = 46;
      for (let s = 0; s < shoreCycles; s += 1) {
        const cycle = ((t * 0.21 + s / shoreCycles) % 1 + 1) % 1;
        // Asymmetric easing: gentle rush up the sand (0 -> 0.42), slow calm spread & recede (0.42 -> 1.0)
        const advance =
          cycle < 0.42
            ? Math.sin((cycle / 0.42) * (Math.PI * 0.5))
            : Math.cos(((cycle - 0.42) / 0.58) * (Math.PI * 0.5)) * (1 - (cycle - 0.42) * 0.25);
        const crestAlpha =
          cycle < 0.14
            ? cycle / 0.14
            : cycle > 0.62
              ? Math.max(0, 1 - (cycle - 0.62) / 0.38)
              : 1;
        if (crestAlpha < 0.03) continue;

        const rushOffsetV = -0.022 + advance * 0.046;

        // Translucent shallow aquamarine water tongue gliding beneath the foam
        ctx.beginPath();
        for (let i = 0; i <= shoreSegs; i += 1) {
          const frac = i / shoreSegs;
          const u = 0.280 + frac * 0.582;
          const scallop =
            Math.sin(frac * Math.PI * 9.0 + s * 2.3 + t * 0.9) * 0.0042 +
            Math.cos(frac * Math.PI * 5.0 - t * 0.65 + s) * 0.0028;
          const v = sampleShoreY(u) + rushOffsetV + scallop;
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        }
        ctx.lineTo(ix(0.865), iy(0.54));
        ctx.lineTo(ix(0.278), iy(0.58));
        ctx.closePath();
        ctx.fillStyle = `rgba(92, 232, 224, ${(crestAlpha * 0.18).toFixed(3)})`;
        ctx.fill();

        // Crisp leading white shoreline foam crest
        ctx.beginPath();
        for (let i = 0; i <= shoreSegs; i += 1) {
          const frac = i / shoreSegs;
          const u = 0.280 + frac * 0.582;
          const scallop =
            Math.sin(frac * Math.PI * 9.0 + s * 2.3 + t * 0.9) * 0.0042 +
            Math.cos(frac * Math.PI * 5.0 - t * 0.65 + s) * 0.0028;
          const v = sampleShoreY(u) + rushOffsetV + scallop;
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, drawH * (0.0048 + advance * 0.0038));
        ctx.strokeStyle = `rgba(242, 255, 255, ${(crestAlpha * 0.72).toFixed(3)})`;
        ctx.stroke();

        // Delicate secondary lacy trailing foam line
        ctx.beginPath();
        for (let i = 0; i <= shoreSegs; i += 1) {
          const frac = i / shoreSegs;
          const u = 0.286 + frac * 0.570;
          const scallop =
            Math.sin(frac * Math.PI * 13.0 + s * 1.4 - t * 1.1) * 0.0032 +
            Math.sin(frac * Math.PI * 6.5 + t * 0.55) * 0.0022;
          const v = sampleShoreY(u) + rushOffsetV - 0.011 + scallop;
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        }
        ctx.lineWidth = Math.max(1.2, drawH * 0.0024);
        ctx.strokeStyle = `rgba(224, 255, 255, ${(crestAlpha * 0.42).toFixed(3)})`;
        ctx.stroke();
      }

      // 1i. Small popping bubbles & gentle shoreline splash glints
      for (const b of BUBBLE_SEEDS) {
        const life = ((t * b.speed + b.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.58;
        const bx = ix(b.u + Math.sin(t * 1.3 + b.phase) * 0.005);
        const by = iy(b.v - life * 0.018);
        const r = b.radius * (0.7 + life * 0.45);
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.45).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle splash droplets near left boulders where waves meet rocks
      for (let sp = 0; sp < 4; sp += 1) {
        const spCycle = ((t * 0.55 + sp * 0.31) % 1 + 1) % 1;
        if (spCycle > 0.38) continue;
        const p = spCycle / 0.38;
        const alpha = Math.sin(p * Math.PI) * 0.65;
        const su = 0.296 + sp * 0.018;
        const sv = 0.654 - Math.sin(p * Math.PI) * 0.018 - sp * 0.008;
        ctx.fillStyle = `rgba(240, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(su), iy(sv), Math.max(1.2, drawH * 0.0022 * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // ================================================================
      // 2. LEFT TIDEPOOL — calm independent shimmering rock pool
      // ================================================================
      ctx.save();
      buildTidepoolClip(ix, iy);
      ctx.clip();

      const poolGrad = ctx.createRadialGradient(
        ix(0.205 + Math.sin(t * 0.5) * 0.018),
        iy(0.745 + Math.cos(t * 0.4) * 0.008),
        drawW * 0.005,
        ix(0.205),
        iy(0.745),
        drawW * 0.095,
      );
      poolGrad.addColorStop(0, `rgba(110, 250, 240, ${0.22 + Math.sin(t * 0.9) * 0.06})`);
      poolGrad.addColorStop(1, 'rgba(18, 120, 148, 0.02)');
      ctx.fillStyle = poolGrad;
      ctx.fillRect(ix(0.11), iy(0.68), drawW * 0.19, drawH * 0.13);

      for (let pr = 0; pr < 2; pr += 1) {
        const rp = ((t * 0.26 + pr * 0.52) % 1 + 1) % 1;
        ctx.beginPath();
        ctx.ellipse(
          ix(pr === 0 ? 0.190 : 0.232),
          iy(pr === 0 ? 0.740 : 0.758),
          drawW * (0.008 + rp * 0.032),
          drawH * (0.004 + rp * 0.014),
          0,
          0,
          Math.PI * 2,
        );
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = `rgba(225, 255, 255, ${(Math.sin(rp * Math.PI) * 0.42).toFixed(3)})`;
        ctx.stroke();
      }

      for (const tb of TIDEPOOL_BUBBLES) {
        const life = ((t * tb.speed + tb.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.55;
        ctx.beginPath();
        ctx.arc(
          ix(tb.u + Math.sin(t + tb.phase) * 0.003),
          iy(tb.v - life * 0.008),
          tb.radius,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = `rgba(235, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      ctx.restore();

      // ================================================================
      // 3. DISTANT SEABIRDS gliding slowly across the twilight sky
      // ================================================================
      for (let b = 0; b < 3; b += 1) {
        const birdPhase = ((t * (0.022 + b * 0.006) + b * 0.34) % 1 + 1) % 1;
        const bu = 0.20 + birdPhase * 0.56;
        const bv = 0.17 + b * 0.038 + Math.sin(t * 0.7 + b * 2.1) * 0.011;
        const wing = Math.sin(t * (4.6 + b * 0.7) + b * 1.9);
        const wingSpan = drawW * (0.0065 + (b === 1 ? 0.002 : 0));
        const flapY = wing * drawH * 0.0052;
        const bAlpha = Math.sin(birdPhase * Math.PI) * 0.65;

        ctx.beginPath();
        ctx.moveTo(ix(bu) - wingSpan, iy(bv) - flapY);
        ctx.quadraticCurveTo(ix(bu) - wingSpan * 0.45, iy(bv) - drawH * 0.0038, ix(bu), iy(bv));
        ctx.quadraticCurveTo(ix(bu) + wingSpan * 0.45, iy(bv) - drawH * 0.0038, ix(bu) + wingSpan, iy(bv) - flapY);
        ctx.strokeStyle = `rgba(18, 42, 68, ${bAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, drawH * 0.0021);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // ================================================================
      // 4. WARM CAMPFIRE EMBERS drifting upward above the logs
      // ================================================================
      for (const sp of CAMPFIRE_SPARKS) {
        const life = ((t * sp.speed + sp.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.85;
        const sx = ix(0.703 + sp.offsetX + Math.sin(t * 2.1 + sp.phase) * sp.sway);
        const sy = iy(0.768 - life * 0.115);
        ctx.fillStyle = `rgba(255, 210, 96, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size * (1 - life * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 5. GENTLE BREEZE SWAY on palm frond tips & corner tropical ferns
      // ================================================================
      ctx.lineCap = 'round';
      for (const f of SWAY_FRONDS) {
        const sway = Math.sin(t * f.speed + f.phase) * f.amp;
        const ang = f.angle + sway;
        const xStart = ix(f.x0);
        const yStart = iy(f.y0);
        const lenPx = f.len * drawW;
        const xEnd = xStart + Math.cos(ang) * lenPx;
        const yEnd = yStart + Math.sin(ang) * lenPx;
        const cx = xStart + Math.cos(ang - 0.14) * lenPx * 0.55;
        const cy = yStart + Math.sin(ang - 0.14) * lenPx * 0.55;
        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        ctx.quadraticCurveTo(cx, cy, xEnd, yEnd);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = Math.max(1.5, drawH * 0.0042);
        ctx.stroke();
      }
    };

    const startTime = performance.now();
    // Always paint one crisp initial frame immediately (and keep static if reduceMotion)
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
      {/* Living multi-layer ocean, shoreline foam, rock ripples, tidepool, seabirds & embers */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Gentle breeze light-play across left palm fronds & corner ferns (background image stays completely stationary) */}
      {!reduceMotion && (
        <>
          <div
            className="gz-aura-pulse absolute rounded-full"
            style={{
              left: '17%',
              top: '12%',
              width: '18%',
              height: '22%',
              transform: 'translate(-50%, -50%)',
              background:
                'radial-gradient(ellipse at center, rgba(16,185,129,0.09) 0%, transparent 72%)',
              animationDuration: '5.2s',
            }}
          />
          {/* Soft warm flickering glow on cliff trail lantern */}
          <div
            className="gz-aura-pulse absolute rounded-full"
            style={{
              left: '14.5%',
              top: '29%',
              width: '6%',
              height: '10%',
              transform: 'translate(-50%, -50%)',
              background:
                'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(249,115,22,0.08) 55%, transparent 78%)',
              animationDuration: '2.9s',
            }}
          />
          {/* Soft warm flickering glow on wooden ship lanterns */}
          {[
            { x: 83.6, y: 54.2, d: '0.4s' },
            { x: 86.0, y: 57.8, d: '1.1s' },
            { x: 97.2, y: 62.5, d: '1.8s' },
          ].map((l, idx) => (
            <div
              key={`ship_l_${idx}`}
              className="gz-aura-pulse absolute rounded-full"
              style={{
                left: `${l.x}%`,
                top: `${l.y}%`,
                width: '4.5%',
                height: '8%',
                transform: 'translate(-50%, -50%)',
                background:
                  'radial-gradient(circle, rgba(251,191,36,0.36) 0%, rgba(249,115,22,0.08) 55%, transparent 78%)',
                animationDelay: l.d,
                animationDuration: '3.1s',
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
