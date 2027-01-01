import { useEffect, useRef } from 'react';

interface ToyShopSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Warm golden fairy-light bulbs strung along the vaulted honey-oak rafters
const FAIRY_LIGHTS: ReadonlyArray<{
  u: number;
  v: number;
  r: number;
  color: string;
  speed: number;
  phase: number;
}> = [
  // Left upper rafter string
  { u: 0.088, v: 0.032, r: 0.011, color: '254, 240, 138', speed: 1.9, phase: 0.0 },
  { u: 0.132, v: 0.068, r: 0.011, color: '253, 224, 71', speed: 2.2, phase: 0.6 },
  { u: 0.172, v: 0.095, r: 0.010, color: '254, 240, 138', speed: 1.8, phase: 1.3 },
  { u: 0.214, v: 0.098, r: 0.010, color: '251, 191, 36', speed: 2.1, phase: 2.0 },
  { u: 0.248, v: 0.072, r: 0.009, color: '254, 240, 138', speed: 2.3, phase: 2.7 },
  // Left inner beam string
  { u: 0.296, v: 0.222, r: 0.008, color: '254, 240, 138', speed: 2.0, phase: 0.4 },
  { u: 0.326, v: 0.212, r: 0.008, color: '253, 224, 71', speed: 2.4, phase: 1.5 },
  { u: 0.356, v: 0.194, r: 0.008, color: '254, 240, 138', speed: 1.9, phase: 2.5 },
  // Right inner beam string
  { u: 0.646, v: 0.196, r: 0.008, color: '254, 240, 138', speed: 2.1, phase: 0.9 },
  { u: 0.676, v: 0.214, r: 0.008, color: '253, 224, 71', speed: 1.8, phase: 1.9 },
  { u: 0.706, v: 0.226, r: 0.008, color: '254, 240, 138', speed: 2.2, phase: 3.1 },
  // Right upper rafter string
  { u: 0.742, v: 0.068, r: 0.010, color: '254, 240, 138', speed: 1.9, phase: 0.2 },
  { u: 0.782, v: 0.098, r: 0.010, color: '253, 224, 71', speed: 2.3, phase: 1.1 },
  { u: 0.822, v: 0.094, r: 0.011, color: '254, 240, 138', speed: 1.7, phase: 2.2 },
  { u: 0.864, v: 0.066, r: 0.011, color: '251, 191, 36', speed: 2.1, phase: 3.0 },
  { u: 0.902, v: 0.032, r: 0.011, color: '254, 240, 138', speed: 2.0, phase: 3.8 },
];

// Brass pendant lanterns hanging from the timber ceiling + central carousel dome lantern
const PENDANT_LANTERNS: ReadonlyArray<{
  u: number;
  v: number;
  r: number;
  speed: number;
  phase: number;
}> = [
  { u: 0.269, v: 0.128, r: 0.056, speed: 1.15, phase: 0.0 },
  { u: 0.712, v: 0.118, r: 0.056, speed: 1.22, phase: 1.4 },
  { u: 0.373, v: 0.272, r: 0.036, speed: 1.32, phase: 2.2 },
  { u: 0.629, v: 0.265, r: 0.036, speed: 1.28, phase: 3.1 },
  { u: 0.502, v: 0.336, r: 0.054, speed: 1.10, phase: 0.7 },
];

// Sparkles twinkling across the central gift pyramid, snow globes, star jars, chests & register
const GIFT_SPARKLES: ReadonlyArray<{
  u: number;
  v: number;
  size: number;
  color: string;
  speed: number;
  phase: number;
}> = [
  // Central carousel gift pyramid
  { u: 0.504, v: 0.422, size: 7.2, color: 'rgba(254, 249, 195, 0.96)', speed: 1.65, phase: 0.0 },
  { u: 0.472, v: 0.478, size: 5.4, color: 'rgba(253, 224, 71, 0.94)', speed: 1.95, phase: 1.0 },
  { u: 0.532, v: 0.505, size: 5.2, color: 'rgba(224, 242, 254, 0.94)', speed: 1.80, phase: 2.1 },
  { u: 0.456, v: 0.585, size: 5.0, color: 'rgba(254, 240, 138, 0.92)', speed: 1.70, phase: 3.2 },
  { u: 0.548, v: 0.598, size: 5.6, color: 'rgba(245, 208, 254, 0.92)', speed: 1.88, phase: 0.6 },
  { u: 0.502, v: 0.222, size: 5.2, color: 'rgba(254, 240, 138, 0.92)', speed: 1.52, phase: 2.6 },
  // Left built-in shelf snow globes & glowing star jars
  { u: 0.222, v: 0.388, size: 4.4, color: 'rgba(224, 242, 254, 0.95)', speed: 2.0, phase: 0.8 },
  { u: 0.264, v: 0.405, size: 4.0, color: 'rgba(224, 242, 254, 0.92)', speed: 2.2, phase: 2.4 },
  { u: 0.168, v: 0.512, size: 4.6, color: 'rgba(254, 240, 138, 0.95)', speed: 2.1, phase: 1.3 },
  { u: 0.172, v: 0.640, size: 4.6, color: 'rgba(253, 224, 71, 0.94)', speed: 1.9, phase: 3.0 },
  // Back-left alcove treasure chests
  { u: 0.368, v: 0.455, size: 4.2, color: 'rgba(254, 240, 138, 0.92)', speed: 2.3, phase: 1.7 },
  { u: 0.402, v: 0.455, size: 4.0, color: 'rgba(245, 208, 254, 0.92)', speed: 2.0, phase: 0.4 },
  // Vintage brass cash register & gift bags on the right counter
  { u: 0.674, v: 0.558, size: 4.8, color: 'rgba(254, 240, 138, 0.94)', speed: 1.85, phase: 1.5 },
  { u: 0.805, v: 0.562, size: 4.2, color: 'rgba(252, 231, 243, 0.92)', speed: 2.15, phase: 2.9 },
  // Foreground left gift bench
  { u: 0.048, v: 0.720, size: 4.6, color: 'rgba(254, 240, 138, 0.92)', speed: 1.75, phase: 2.1 },
  { u: 0.118, v: 0.745, size: 4.2, color: 'rgba(207, 250, 254, 0.92)', speed: 1.92, phase: 3.5 },
];

// Exterior window / door panes receiving clipped snowfall
const SNOW_PANES: ReadonlyArray<{
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  arch: number;
}> = [
  // Far-left tall arched window
  { u0: 0.004, u1: 0.104, v0: 0.095, v1: 0.680, arch: 0.095 },
  // Mid-left arched window
  { u0: 0.289, u1: 0.334, v0: 0.278, v1: 0.630, arch: 0.048 },
  // Far-right crimson arched door lower 6-pane glass
  { u0: 0.896, u1: 0.964, v0: 0.372, v1: 0.625, arch: 0.0 },
  // Far-right crimson arched door upper fanlight glass
  { u0: 0.892, u1: 0.962, v0: 0.205, v1: 0.305, arch: 0.045 },
];

const WINDOW_SNOW = Array.from({ length: 28 }, (_, i) => ({
  paneIdx: i < 12 ? 0 : i < 18 ? 1 : i < 24 ? 2 : 3,
  uFrac: ((i * 37) % 100) / 100,
  speed: 0.13 + (i % 4) * 0.032,
  phase: i * 0.51,
  r: 1.2 + (i % 3) * 0.55,
}));

// Tiny swirling snowflakes inside both shelf snow globes
const GLOBE_SNOW = Array.from({ length: 12 }, (_, i) => ({
  globeIdx: i % 2,
  ang: (i / 6) * Math.PI * 2,
  rad: 0.004 + (i % 3) * 0.0035,
  speed: 0.9 + (i % 3) * 0.25,
  phase: i * 0.72,
}));

// Soft drifting warm golden dust motes floating through the sunlit gift hall
const DUST_MOTES = Array.from({ length: 24 }, (_, i) => ({
  baseU: 0.14 + ((i * 31) % 72) / 100,
  baseV: 0.22 + ((i * 23) % 54) / 100,
  driftU: ((i * 13) % 9 - 4) * 0.010,
  driftV: ((i * 17) % 7 - 3) * 0.008,
  speed: 0.09 + (i % 5) * 0.02,
  phase: i * 0.43,
  radius: 1.3 + (i % 3) * 0.7,
  color:
    i % 4 === 0
      ? '224, 242, 254'
      : i % 4 === 1
        ? '254, 240, 138'
        : i % 4 === 2
          ? '252, 231, 243'
          : '255, 251, 235',
}));

// Compositor-only warm lighting halos (carousel dome, rug bounce, windows, door rim)
const SHOP_HALOS: ReadonlyArray<{
  x: number;
  y: number;
  w: number;
  h: number;
  bg: string;
  dur: string;
  delay: string;
}> = [
  // Central crimson-brass carousel warm spotlight glow
  {
    x: 50.2,
    y: 48.0,
    w: 24,
    h: 36,
    bg: 'radial-gradient(ellipse at center, rgba(254,240,138,0.32) 0%, rgba(251,191,36,0.12) 48%, transparent 76%)',
    dur: '3.8s',
    delay: '0s',
  },
  // Cozy lantern bounce across the round burgundy rug
  {
    x: 50.0,
    y: 78.5,
    w: 36,
    h: 16,
    bg: 'radial-gradient(ellipse at center, rgba(254,243,199,0.20) 0%, transparent 74%)',
    dur: '5.4s',
    delay: '0.5s',
  },
  // Far-left arched window cool winter-sun bounce
  {
    x: 6.5,
    y: 42.0,
    w: 14,
    h: 42,
    bg: 'radial-gradient(ellipse at center, rgba(224,242,254,0.22) 0%, transparent 74%)',
    dur: '6.2s',
    delay: '1.1s',
  },
  // Right counter warm amber highlight
  {
    x: 72.5,
    y: 58.0,
    w: 20,
    h: 22,
    bg: 'radial-gradient(ellipse at center, rgba(253,224,71,0.18) 0%, transparent 74%)',
    dur: '4.6s',
    delay: '1.7s',
  },
  // Far-right snowy entrance door subtle frosty glow
  {
    x: 93.0,
    y: 48.0,
    w: 11,
    h: 34,
    bg: 'radial-gradient(ellipse at center, rgba(186,230,253,0.20) 0%, transparent 74%)',
    dur: '5.8s',
    delay: '0.9s',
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

export function ToyShopScene({ reduceMotion = false }: ToyShopSceneProps) {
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
      // 1. SOFT WINTER SNOWFALL CLIPPED INSIDE WINDOWS & DOOR GLASS
      // ================================================================
      for (let pIdx = 0; pIdx < SNOW_PANES.length; pIdx += 1) {
        const pane = SNOW_PANES[pIdx];
        ctx.save();
        ctx.beginPath();
        const x0 = ix(pane.u0);
        const x1 = ix(pane.u1);
        const y0 = iy(pane.v0);
        const y1 = iy(pane.v1);
        const archPx = pane.arch * drawH;
        if (archPx > 0) {
          ctx.moveTo(x0, y1);
          ctx.lineTo(x0, y0 + archPx);
          ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - archPx * 0.35, x1, y0 + archPx);
          ctx.lineTo(x1, y1);
        } else {
          ctx.rect(x0, y0, x1 - x0, y1 - y0);
        }
        ctx.closePath();
        ctx.clip();

        for (const fl of WINDOW_SNOW) {
          if (fl.paneIdx !== pIdx) continue;
          const p = ((t * fl.speed + fl.phase) % 1 + 1) % 1;
          const u =
            pane.u0 + fl.uFrac * (pane.u1 - pane.u0) + Math.sin(t * 0.9 + fl.phase) * 0.004;
          const v = pane.v0 + p * (pane.v1 - pane.v0);
          const fade = p < 0.12 ? p / 0.12 : p > 0.88 ? (1 - p) / 0.12 : 1;
          ctx.fillStyle = `rgba(255, 255, 255, ${(fade * 0.78).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ix(u), iy(v), fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Diagonal cool-warm sunlight shafts streaming in from the left arched windows
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i += 1) {
        const win = SNOW_PANES[i];
        const pulse = 0.055 + 0.025 * Math.sin(t * 0.65 + i * 2.1);
        const shift = i === 0 ? 0.18 : 0.09;
        const g = ctx.createLinearGradient(
          ix(win.u0),
          iy(win.v0 + 0.08),
          ix(win.u1 + shift),
          iy(0.92),
        );
        g.addColorStop(0, `rgba(224, 242, 254, ${(pulse * 1.45).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(254, 249, 195, ${(pulse * 0.75).toFixed(3)})`);
        g.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ix(win.u0), iy(win.v0 + 0.1));
        ctx.lineTo(ix(win.u1), iy(win.v0 + 0.12));
        ctx.lineTo(ix(win.u1 + shift + 0.05), iy(0.92));
        ctx.lineTo(ix(win.u0 + shift * 0.55), iy(0.92));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // ================================================================
      // 2. HANGING BRASS PENDANT LANTERNS & VAULTED RAFTER FAIRY LIGHTS
      // ================================================================
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const lan of PENDANT_LANTERNS) {
        const pulse = 0.68 + 0.32 * Math.sin(t * lan.speed + lan.phase);
        const cx = ix(lan.u);
        const cy = iy(lan.v);
        const rad = drawW * lan.r;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
        g.addColorStop(0, `rgba(254, 249, 195, ${(0.36 * pulse).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(251, 191, 36, ${(0.16 * pulse).toFixed(3)})`);
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const l of FAIRY_LIGHTS) {
        const twinkle = 0.36 + 0.64 * Math.pow(0.5 + 0.5 * Math.sin(t * l.speed + l.phase), 1.6);
        const cx = ix(l.u);
        const cy = iy(l.v);
        const rad = drawW * l.r;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(${l.color}, ${(0.76 * twinkle).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(${l.color}, ${(0.24 * twinkle).toFixed(3)})`);
        g.addColorStop(1, `rgba(${l.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // ================================================================
      // 3. CENTRAL GIFT CAROUSEL WARM RAYS & SWIRLING SNOWGLOBE FLURRIES
      // ================================================================
      ctx.save();
      ctx.translate(ix(0.502), iy(0.475));
      ctx.rotate(t * 0.12);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i += 1) {
        ctx.rotate(Math.PI / 3);
        const rayLen = drawW * 0.085;
        const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
        rg.addColorStop(0, 'rgba(254, 240, 138, 0.17)');
        rg.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(0, -drawH * 0.008);
        ctx.lineTo(rayLen, -drawH * 0.025);
        ctx.lineTo(rayLen, drawH * 0.025);
        ctx.lineTo(0, drawH * 0.008);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Tiny swirling snow inside the two shelf snow globes on the left
      for (const gs of GLOBE_SNOW) {
        const cx = gs.globeIdx === 0 ? 0.222 : 0.264;
        const cy = gs.globeIdx === 0 ? 0.398 : 0.415;
        const a = t * gs.speed + gs.phase + gs.ang;
        const u = cx + Math.cos(a) * gs.rad;
        const v = cy + Math.sin(a * 1.25) * gs.rad * 1.25;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // ================================================================
      // 4. SPARKLES ON SPECIAL GIFTS, TREASURES & FLOATING DUST MOTES
      // ================================================================
      for (const sp of GIFT_SPARKLES) {
        const wave = Math.sin(t * sp.speed + sp.phase);
        const twinkle = wave > 0.1 ? Math.pow((wave - 0.1) / 0.9, 1.5) : 0;
        drawFourPointStar(
          ctx,
          ix(sp.u),
          iy(sp.v),
          sp.size * (0.55 + twinkle * 0.85),
          sp.color,
          twinkle * 0.94,
        );
      }

      for (const dm of DUST_MOTES) {
        const life = ((t * dm.speed + dm.phase) % 1 + 1) % 1;
        const alpha = Math.sin(life * Math.PI) * 0.68;
        const u = dm.baseU + dm.driftU * life + Math.sin(t * 1.05 + dm.phase) * 0.005;
        const v = dm.baseV + dm.driftV * life - life * 0.028;
        ctx.fillStyle = `rgba(${dm.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ix(u), iy(v), dm.radius, 0, Math.PI * 2);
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
      {/* Redesigned Gift Shop living layer: clipped window/door snowfall, sunbeams, 5 brass pendant lanterns, fairy-light rafters, carousel light rays, snow globes, sparkles & dust motes */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {SHOP_HALOS.map((h, idx) => (
            <div
              key={`ts_halo_${idx}`}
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
