import { useEffect, useRef } from 'react';

interface WhisperingForestSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Lower & distant enchanted forest brook polygons (exact contours around stone bridge)
const BROOK_LOWER_POLY: ReadonlyArray<[number, number]> = [
  [0.505, 0.706],
  [0.542, 0.664],
  [0.578, 0.625],
  [0.598, 0.590],
  [0.642, 0.594],
  [0.678, 0.624],
  [0.632, 0.666],
  [0.585, 0.702],
  [0.515, 0.722],
];

const BROOK_UPPER_POLY: ReadonlyArray<[number, number]> = [
  [0.440, 0.562],
  [0.478, 0.518],
  [0.530, 0.505],
  [0.560, 0.515],
  [0.512, 0.546],
  [0.474, 0.592],
];

// Drifting atmospheric fog wisps (different depths, sizes & speeds for organic layered mist)
const FOG_BANKS: ReadonlyArray<{
  baseU: number;
  v: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  alpha: number;
  color: string;
}> = [
  // Deep background indigo mist sliding between distant silhouette trees
  { baseU: 0.50, v: 0.43, rx: 0.28, ry: 0.085, speed: 0.018, phase: 0.0, alpha: 0.22, color: '148, 163, 218' },
  { baseU: 0.30, v: 0.47, rx: 0.22, ry: 0.075, speed: 0.022, phase: 0.4, alpha: 0.19, color: '124, 152, 206' },
  { baseU: 0.72, v: 0.44, rx: 0.20, ry: 0.070, speed: 0.016, phase: 0.75, alpha: 0.18, color: '132, 160, 214' },
  // Mid-ground enchanted trail mist drifting past giant mushrooms & brook
  { baseU: 0.22, v: 0.56, rx: 0.24, ry: 0.072, speed: 0.028, phase: 0.2, alpha: 0.20, color: '104, 214, 212' },
  { baseU: 0.54, v: 0.59, rx: 0.24, ry: 0.068, speed: 0.024, phase: 0.58, alpha: 0.16, color: '122, 198, 224' },
  { baseU: 0.78, v: 0.56, rx: 0.19, ry: 0.062, speed: 0.026, phase: 0.88, alpha: 0.15, color: '96, 220, 218' },
  // Low creeping foreground ground mist
  { baseU: 0.32, v: 0.76, rx: 0.26, ry: 0.064, speed: 0.032, phase: 0.12, alpha: 0.13, color: '136, 178, 208' },
  { baseU: 0.66, v: 0.79, rx: 0.24, ry: 0.060, speed: 0.029, phase: 0.65, alpha: 0.12, color: '116, 168, 204' },
];

// Bioluminescent mushroom spore emitters (cyan, violet, and eerie crimson)
const SPORE_EMITTERS: ReadonlyArray<{ u: number; v: number; color: string }> = [
  { u: 0.165, v: 0.255, color: '94, 250, 238' },
  { u: 0.068, v: 0.365, color: '94, 250, 238' },
  { u: 0.145, v: 0.505, color: '72, 238, 230' },
  { u: 0.045, v: 0.618, color: '86, 245, 255' },
  { u: 0.228, v: 0.415, color: '216, 148, 255' },
  { u: 0.382, v: 0.575, color: '255, 102, 128' },
  { u: 0.422, v: 0.535, color: '124, 212, 255' },
  { u: 0.790, v: 0.425, color: '198, 132, 255' },
  { u: 0.885, v: 0.470, color: '96, 248, 238' },
];

const SPORE_SEEDS = Array.from({ length: 36 }, (_, i) => ({
  emitterIdx: i % SPORE_EMITTERS.length,
  driftX: ((i * 19) % 10 - 5) * 0.008,
  speed: 0.16 + (i % 5) * 0.045,
  phase: i * 0.73,
  radius: 1.2 + (i % 3) * 0.75,
  sway: 0.008 + (i % 4) * 0.003,
}));

// Wandering magical fireflies weaving slowly through the forest clearing
const FIREFLY_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  baseU: 0.08 + ((i * 31) % 84) / 100,
  baseV: 0.24 + ((i * 23) % 52) / 100,
  rx: 0.025 + (i % 4) * 0.012,
  ry: 0.018 + (i % 3) * 0.010,
  speed: 0.35 + (i % 5) * 0.09,
  phase: i * 1.47,
  color: i % 4 === 0 ? '253, 224, 71' : i % 4 === 1 ? '94, 250, 238' : i % 4 === 2 ? '216, 180, 254' : '134, 239, 172',
  size: 1.8 + (i % 3) * 0.8,
}));

// Occasional falling dark enchanted leaves drifting gently across the breeze
const FALLING_LEAVES = Array.from({ length: 9 }, (_, i) => ({
  startU: 0.12 + ((i * 29) % 76) / 100,
  speed: 0.068 + (i % 4) * 0.015,
  phase: i * 0.37,
  sway: 0.032 + (i % 3) * 0.012,
  rotSpeed: 1.2 + (i % 3) * 0.55,
  color: i % 3 === 0 ? 'rgba(64, 152, 134, 0.72)' : i % 3 === 1 ? 'rgba(132, 108, 176, 0.68)' : 'rgba(54, 118, 112, 0.74)',
}));

// Sparingly blinking eerie glowing eyes hidden in dark hollows & shadowed woods
// Each pair awakens briefly on a long staggered cycle so it feels mysterious, never noisy
const SPOOKY_EYES: ReadonlyArray<{
  u: number;
  v: number;
  gap: number;
  size: number;
  color: string;
  cycleDur: number;
  offset: number;
}> = [
  { u: 0.312, v: 0.238, gap: 0.0085, size: 2.3, color: '186, 255, 130', cycleDur: 18, offset: 2.0 },
  { u: 0.905, v: 0.222, gap: 0.0080, size: 2.1, color: '96, 245, 255', cycleDur: 22, offset: 8.5 },
  { u: 0.088, v: 0.195, gap: 0.0075, size: 1.9, color: '216, 156, 255', cycleDur: 25, offset: 14.0 },
  { u: 0.485, v: 0.395, gap: 0.0070, size: 1.7, color: '110, 245, 232', cycleDur: 27, offset: 5.5 },
  { u: 0.735, v: 0.278, gap: 0.0072, size: 1.8, color: '255, 112, 128', cycleDur: 30, offset: 19.0 },
];

// Gentle wind-swaying hanging vines & fern tips (keeping trees/mushrooms/ground stationary)
const SWAY_VINES: ReadonlyArray<{
  x0: number;
  y0: number;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  color: string;
}> = [
  { x0: 0.545, y0: 0.015, len: 0.145, amp: 0.011, speed: 0.78, phase: 0.2, color: 'rgba(84, 156, 112, 0.34)' },
  { x0: 0.618, y0: 0.015, len: 0.125, amp: 0.010, speed: 0.88, phase: 1.4, color: 'rgba(72, 142, 108, 0.30)' },
  { x0: 0.842, y0: 0.030, len: 0.135, amp: 0.012, speed: 0.82, phase: 2.3, color: 'rgba(88, 160, 118, 0.32)' },
  { x0: 0.262, y0: 0.110, len: 0.110, amp: 0.009, speed: 0.96, phase: 0.9, color: 'rgba(72, 138, 108, 0.28)' },
  { x0: 0.415, y0: 0.105, len: 0.095, amp: 0.008, speed: 1.04, phase: 1.7, color: 'rgba(76, 146, 116, 0.26)' },
  { x0: 0.345, y0: 0.965, len: 0.085, amp: 0.010, speed: 1.12, phase: 0.5, color: 'rgba(86, 184, 118, 0.28)' },
  { x0: 0.752, y0: 0.965, len: 0.088, amp: 0.011, speed: 1.06, phase: 1.9, color: 'rgba(86, 184, 118, 0.28)' },
];

// Pulsing colored light halos radiating from mushrooms onto nearby bark, moss & rocks
const MUSHROOM_GLOWS: ReadonlyArray<{ x: number; y: number; w: number; h: number; bg: string; dur: string; delay: string }> = [
  { x: 16.5, y: 26.5, w: 20, h: 24, bg: 'radial-gradient(ellipse at center, rgba(45,212,191,0.28) 0%, transparent 72%)', dur: '4.4s', delay: '0s' },
  { x: 6.8, y: 37.5, w: 15, h: 18, bg: 'radial-gradient(ellipse at center, rgba(45,212,191,0.26) 0%, transparent 72%)', dur: '3.9s', delay: '0.8s' },
  { x: 14.5, y: 50.5, w: 11, h: 14, bg: 'radial-gradient(ellipse at center, rgba(56,189,248,0.22) 0%, transparent 72%)', dur: '4.7s', delay: '1.3s' },
  { x: 4.5, y: 61.8, w: 10, h: 14, bg: 'radial-gradient(circle, rgba(34,211,238,0.32) 0%, transparent 72%)', dur: '3.5s', delay: '0.4s' },
  { x: 22.8, y: 42.0, w: 12, h: 16, bg: 'radial-gradient(circle, rgba(192,132,252,0.30) 0%, transparent 72%)', dur: '4.1s', delay: '1.6s' },
  { x: 27.8, y: 59.5, w: 9, h: 12, bg: 'radial-gradient(circle, rgba(34,211,238,0.26) 0%, transparent 72%)', dur: '3.7s', delay: '2.1s' },
  // Rare eerie crimson-red mushroom glow illuminating nearby roots!
  { x: 38.2, y: 57.5, w: 12, h: 16, bg: 'radial-gradient(circle, rgba(244,63,94,0.32) 0%, rgba(190,18,60,0.08) 52%, transparent 74%)', dur: '3.8s', delay: '0.6s' },
  { x: 42.2, y: 54.0, w: 9, h: 16, bg: 'radial-gradient(circle, rgba(56,189,248,0.24) 0%, transparent 72%)', dur: '4.5s', delay: '1.9s' },
  { x: 79.0, y: 42.5, w: 10, h: 15, bg: 'radial-gradient(circle, rgba(192,132,252,0.26) 0%, transparent 72%)', dur: '4.2s', delay: '1.0s' },
  // Hollow ancient tree glowing cyan rune doorway
  { x: 88.5, y: 47.0, w: 18, h: 36, bg: 'radial-gradient(ellipse at center, rgba(34,211,238,0.30) 0%, rgba(16,185,129,0.10) 55%, transparent 75%)', dur: '4.8s', delay: '0.3s' },
];

const LANTERN_GLOWS: ReadonlyArray<{ x: number; y: number; size: string; delay: string }> = [
  { x: 66.4, y: 41.2, size: '6.5%', delay: '0.2s' },
  { x: 48.2, y: 54.8, size: '3.8%', delay: '0.9s' },
  { x: 52.8, y: 55.8, size: '3.8%', delay: '1.5s' },
  { x: 59.6, y: 49.8, size: '3.4%', delay: '0.5s' },
  { x: 63.2, y: 51.2, size: '3.4%', delay: '1.2s' },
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

export function WhisperingForestScene({ reduceMotion = false }: WhisperingForestSceneProps) {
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
      // 1. OCCASIONAL MYSTERIOUS DISTANT LIGHT FLASH behind foggy trees
      // ================================================================
      const flashCycle = (t + 4.5) % 19;
      if (flashCycle < 1.35) {
        const fEnv = Math.sin((flashCycle / 1.35) * Math.PI);
        const fPulse = fEnv * (0.65 + 0.35 * Math.sin(flashCycle * 11));
        const flashGrad = ctx.createRadialGradient(
          ix(0.51),
          iy(0.30),
          drawW * 0.02,
          ix(0.51),
          iy(0.32),
          drawW * 0.28,
        );
        flashGrad.addColorStop(0, `rgba(160, 232, 255, ${(fPulse * 0.16).toFixed(3)})`);
        flashGrad.addColorStop(0.55, `rgba(129, 140, 248, ${(fPulse * 0.08).toFixed(3)})`);
        flashGrad.addColorStop(1, 'rgba(30, 41, 82, 0)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(ix(0.22), iy(0.05), drawW * 0.56, drawH * 0.48);
      }

      // ================================================================
      // 2. SUBTLE DISTANT SHADOWY SILHOUETTE gliding behind the foggy woods
      // ================================================================
      const shadowCycle = (t * 0.055) % 1;
      if (shadowCycle < 0.46) {
        const sp = shadowCycle / 0.46;
        const su = 0.40 + sp * 0.22;
        const sv = 0.405 + Math.sin(sp * Math.PI * 2) * 0.004;
        const sAlpha = Math.sin(sp * Math.PI) * 0.28;
        ctx.save();
        ctx.fillStyle = `rgba(10, 14, 28, ${sAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(ix(su), iy(sv), drawW * 0.011, drawH * 0.036, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix(su), iy(sv - 0.034), drawW * 0.0075, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================================================================
      // 3. ENCHANTED FOREST BROOK — gentle shimmering dark-teal ripples
      // ================================================================
      ctx.save();
      ctx.beginPath();
      tracePoly(ctx, BROOK_LOWER_POLY, ix, iy);
      tracePoly(ctx, BROOK_UPPER_POLY, ix, iy);
      ctx.clip();

      ctx.lineWidth = Math.max(1.2, drawH * 0.0022);
      ctx.lineCap = 'round';
      for (let r = 0; r < 6; r += 1) {
        const baseV = 0.518 + r * 0.034;
        const flow = ((t * 0.14 + r * 0.23) % 1 + 1) % 1;
        const alpha = Math.sin(flow * Math.PI) * 0.24;
        ctx.beginPath();
        const segs = 18;
        for (let i = 0; i <= segs; i += 1) {
          const frac = i / segs;
          const u = 0.44 + frac * 0.24;
          const wave = Math.sin(frac * Math.PI * 6 + t * 1.4 + r * 1.7) * 0.0038;
          if (i === 0) ctx.moveTo(ix(u), iy(baseV + wave));
          else ctx.lineTo(ix(u), iy(baseV + wave));
        }
        ctx.strokeStyle = `rgba(176, 250, 255, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // ================================================================
      // 4. LAYERED DRIFTING FOG & MIST (varying speeds, seamless fade)
      // ================================================================
      for (const fg of FOG_BANKS) {
        const drift = Math.sin(t * fg.speed * Math.PI * 2 + fg.phase * Math.PI * 2) * 0.075;
        const thicken = 0.68 + 0.32 * Math.sin(t * 0.28 + fg.phase * 5.2);
        const fx = ix(fg.baseU + drift);
        const fy = iy(fg.v + Math.cos(t * 0.22 + fg.phase * 3.1) * 0.008);
        const radX = drawW * fg.rx * (0.94 + 0.08 * thicken);
        const radY = drawH * fg.ry;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, radY / Math.max(1, radX));
        const grad = ctx.createRadialGradient(0, 0, radX * 0.05, 0, 0, radX);
        grad.addColorStop(0, `rgba(${fg.color}, ${(fg.alpha * thicken).toFixed(3)})`);
        grad.addColorStop(0.58, `rgba(${fg.color}, ${(fg.alpha * thicken * 0.42).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${fg.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================================================================
      // 5. SPARINGLY BLINKING SPOOKY GLOWING EYES in dark hollows & woods
      // ================================================================
      for (const eye of SPOOKY_EYES) {
        const phase = (t + eye.offset) % eye.cycleDur;
        // Eyes appear softly for only ~3.2 seconds per long cycle
        if (phase > 3.2) continue;
        const env = phase < 0.7 ? phase / 0.7 : phase > 2.4 ? (3.2 - phase) / 0.8 : 1;
        // Natural quick blink around 1.5s
        const blink = phase > 1.42 && phase < 1.58 ? 0.12 : 1;
        const alpha = env * blink * 0.86;
        if (alpha < 0.04) continue;

        const r = Math.max(1.4, drawW * 0.0012 * eye.size);
        for (const side of [-1, 1]) {
          const ex = ix(eye.u + side * eye.gap * 0.5);
          const ey = iy(eye.v);
          // Faint halo
          const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 3.4);
          glow.addColorStop(0, `rgba(${eye.color}, ${(alpha * 0.55).toFixed(3)})`);
          glow.addColorStop(1, `rgba(${eye.color}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ex, ey, r * 3.4, 0, Math.PI * 2);
          ctx.fill();

          // Crisp glowing eye slit
          ctx.fillStyle = `rgba(${eye.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ex, ey, r, r * (0.48 * blink + 0.12), side * -0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ================================================================
      // 6. GENTLE WIND-SWAYING HANGING VINES & CORNER FERNS
      // ================================================================
      ctx.lineCap = 'round';
      for (const v of SWAY_VINES) {
        const isUp = v.y0 > 0.5;
        const sway = Math.sin(t * v.speed + v.phase) * v.amp;
        const x0 = ix(v.x0);
        const y0 = iy(v.y0);
        const x1 = ix(v.x0 + sway * 1.5);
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
      // 7. FLOATING GLOWING MUSHROOM SPORES
      // ================================================================
      for (const s of SPORE_SEEDS) {
        const em = SPORE_EMITTERS[s.emitterIdx];
        const life = ((t * s.speed + s.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.72;
        const sx = ix(em.u + s.driftX + Math.sin(t * 1.2 + s.phase) * s.sway);
        const sy = iy(em.v - life * 0.11);
        ctx.fillStyle = `rgba(${em.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius * (1 - life * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 8. WANDERING FIREFLIES & MYSTERIOUS ORBS
      // ================================================================
      for (const f of FIREFLY_SEEDS) {
        const fu = f.baseU + Math.sin(t * f.speed + f.phase) * f.rx;
        const fv = f.baseV + Math.cos(t * f.speed * 0.8 + f.phase * 1.3) * f.ry;
        const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + f.phase * 2.1), 2);
        const fx = ix(fu);
        const fy = iy(fv);
        const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, f.size * 3.8);
        glow.addColorStop(0, `rgba(${f.color}, ${(pulse * 0.85).toFixed(3)})`);
        glow.addColorStop(0.45, `rgba(${f.color}, ${(pulse * 0.28).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${f.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, f.size * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 9. OCCASIONAL FALLING ENCHANTED LEAVES
      // ================================================================
      for (const lf of FALLING_LEAVES) {
        const life = ((t * lf.speed + lf.phase) % 1 + 1) % 1;
        const lu = lf.startU + Math.sin(life * Math.PI * 3.5 + lf.phase) * lf.sway;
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
    // Render one crisp frame immediately (kept static if reduceMotion)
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
    <>
      {/* Background/midground living forest layer — strictly behind characters & hotspots */}
      <div
        className="absolute inset-0 pointer-events-none z-[4] overflow-hidden"
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

        {!reduceMotion && (
          <>
            {/* Pulsing bioluminescent mushroom halos & hollow rune portal glow */}
            {MUSHROOM_GLOWS.map((g, idx) => (
              <div
                key={`mglow_${idx}`}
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

            {/* Soft warm flickering glows on forest branch & stone bridge lanterns */}
            {LANTERN_GLOWS.map((l, idx) => (
              <div
                key={`flantern_${idx}`}
                className="gz-aura-pulse absolute rounded-full"
                style={{
                  left: `${l.x}%`,
                  top: `${l.y}%`,
                  width: l.size,
                  height: l.size,
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(circle, rgba(251,191,36,0.36) 0%, rgba(249,115,22,0.08) 56%, transparent 78%)',
                  animationDuration: '3.0s',
                  animationDelay: l.delay,
                }}
              />
            ))}
          </>
        )}
      </div>

      {/* Subtle atmospheric dark vignette & faint low drifting mist framing the forest edge without obstructing gameplay */}
      <div
        className="absolute inset-0 pointer-events-none z-[12] overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 50% 56%, transparent 46%, rgba(8,10,24,0.36) 82%, rgba(4,5,14,0.58) 100%)',
          }}
        />
        {!reduceMotion && (
          <div
            className="gz-aura-pulse absolute inset-x-[-10%] bottom-[-4%] h-[22%]"
            style={{
              background:
                'radial-gradient(ellipse 46% 70% at 32% 85%, rgba(120,186,214,0.10) 0%, transparent 70%), radial-gradient(ellipse 44% 68% at 72% 88%, rgba(138,148,224,0.09) 0%, transparent 70%)',
              animationDuration: '8.5s',
            }}
          />
        )}
      </div>
    </>
  );
}
