import { useEffect, useRef } from 'react';

interface MysteryIslandSceneProps {
  reduceMotion?: boolean;
}

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

// Lower-left rocky harbor cove water surface (excludes wooden pier planks)
const HARBOR_WATER_POLY: ReadonlyArray<[number, number]> = [
  [0.0, 0.72],
  [0.21, 0.71],
  [0.26, 0.77],
  [0.37, 0.85],
  [0.52, 0.89],
  [0.54, 1.0],
  [0.0, 1.0],
];

// Lower-right secret beach turquoise lagoon water surface
const RIGHT_COVE_POLY: ReadonlyArray<[number, number]> = [
  [0.70, 0.90],
  [0.86, 0.81],
  [1.0, 0.73],
  [1.0, 1.0],
  [0.68, 1.0],
];

const RIGHT_SHORE_CURVE: ReadonlyArray<[number, number]> = [
  [0.71, 0.99],
  [0.78, 0.94],
  [0.85, 0.88],
  [0.92, 0.82],
  [0.99, 0.77],
];

// Central Rune Gate distant inlet water visible through the archway
const INLET_WATER_POLY: ReadonlyArray<[number, number]> = [
  [0.44, 0.34],
  [0.69, 0.34],
  [0.69, 0.45],
  [0.44, 0.45],
];

// Ripples around the moored Mystery Ship, wooden dock pilings, rowboat & harbor boulders
const HARBOR_RIPPLES: ReadonlyArray<{ u: number; v: number; rx: number; ry: number; phase: number }> = [
  // Exact moored Adventure Island <-> Mystery Island ship waterline
  { u: 0.125, v: 0.95, rx: 0.072, ry: 0.024, phase: 0.0 },
  // Wooden pier pilings
  { u: 0.275, v: 0.915, rx: 0.022, ry: 0.008, phase: 0.8 },
  { u: 0.355, v: 0.868, rx: 0.020, ry: 0.007, phase: 1.7 },
  { u: 0.425, v: 0.822, rx: 0.018, ry: 0.007, phase: 2.3 },
  // Tiny inner rowboat
  { u: 0.238, v: 0.772, rx: 0.032, ry: 0.011, phase: 1.2 },
  // Rocky cove boulders
  { u: 0.085, v: 0.785, rx: 0.026, ry: 0.009, phase: 0.4 },
  { u: 0.505, v: 0.925, rx: 0.025, ry: 0.008, phase: 2.7 },
];

// Slowly drifting twilight clouds
const DRIFT_CLOUDS: ReadonlyArray<{ u0: number; v: number; scale: number; speed: number; alpha: number }> = [
  { u0: 0.22, v: 0.11, scale: 1.1, speed: 0.0045, alpha: 0.24 },
  { u0: 0.68, v: 0.09, scale: 1.25, speed: 0.0038, alpha: 0.22 },
  { u0: 0.46, v: 0.17, scale: 0.85, speed: 0.0052, alpha: 0.16 },
];

// Breeze-swaying corner jungle palm highlights (background stays razor-sharp & stationary)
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
  { x0: 0.055, y0: 0.625, len: 0.068, angle: -0.55, amp: 0.042, speed: 1.0, phase: 0.0, color: 'rgba(52, 211, 153, 0.22)' },
  { x0: 0.055, y0: 0.625, len: 0.062, angle: 0.28, amp: 0.040, speed: 0.92, phase: 1.1, color: 'rgba(16, 185, 129, 0.22)' },
  { x0: 0.785, y0: 0.655, len: 0.072, angle: -0.68, amp: 0.045, speed: 1.08, phase: 0.6, color: 'rgba(74, 222, 128, 0.24)' },
  { x0: 0.785, y0: 0.655, len: 0.068, angle: -2.25, amp: 0.042, speed: 0.95, phase: 1.7, color: 'rgba(52, 211, 153, 0.22)' },
  { x0: 0.960, y0: 0.665, len: 0.075, angle: -2.55, amp: 0.042, speed: 1.02, phase: 2.3, color: 'rgba(74, 222, 128, 0.22)' },
];

// Luminous floating fireflies / dust motes drifting across the plaza, gate & forest
const FIREFLIES = [
  { x: 11, y: 42, s: 3.5, d: '0.2s', dur: '5.4s', color: '#C4B5FD' },
  { x: 16, y: 52, s: 3.0, d: '1.5s', dur: '4.9s', color: '#67E8F9' },
  { x: 33, y: 56, s: 3.5, d: '0.8s', dur: '6.1s', color: '#FEF08A' },
  { x: 46, y: 36, s: 4.0, d: '2.1s', dur: '5.6s', color: '#67E8F9' },
  { x: 54, y: 46, s: 3.5, d: '1.1s', dur: '5.2s', color: '#A5F3FC' },
  { x: 63, y: 32, s: 3.2, d: '2.9s', dur: '6.0s', color: '#5EEAD4' },
  { x: 76, y: 44, s: 3.5, d: '0.5s', dur: '5.8s', color: '#C4B5FD' },
  { x: 83, y: 38, s: 3.0, d: '1.9s', dur: '5.1s', color: '#67E8F9' },
  { x: 51, y: 61, s: 4.0, d: '2.4s', dur: '6.4s', color: '#99F6E4' },
  { x: 25, y: 68, s: 3.0, d: '1.3s', dur: '5.5s', color: '#FEF08A' },
];

function sampleRightShoreY(u: number): number {
  if (u <= RIGHT_SHORE_CURVE[0][0]) return RIGHT_SHORE_CURVE[0][1];
  for (let i = 0; i < RIGHT_SHORE_CURVE.length - 1; i += 1) {
    const [x0, y0] = RIGHT_SHORE_CURVE[i];
    const [x1, y1] = RIGHT_SHORE_CURVE[i + 1];
    if (u <= x1) {
      const t = (u - x0) / Math.max(0.0001, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return RIGHT_SHORE_CURVE[RIGHT_SHORE_CURVE.length - 1][1];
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

function tracePoly(
  ctx: CanvasRenderingContext2D,
  poly: ReadonlyArray<[number, number]>,
  ix: (u: number) => number,
  iy: (v: number) => number,
) {
  ctx.beginPath();
  poly.forEach(([u, v], idx) => {
    if (idx === 0) ctx.moveTo(ix(u), iy(v));
    else ctx.lineTo(ix(u), iy(v));
  });
  ctx.closePath();
}

export function MysteryIslandScene({ reduceMotion = false }: MysteryIslandSceneProps) {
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

    const drawCloud = (cx: number, cy: number, scale: number, drawW: number, alpha: number) => {
      const r = drawW * 0.022 * scale;
      ctx.save();
      ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
      ctx.arc(cx - r * 1.05, cy + r * 0.22, r * 0.65, 0, Math.PI * 2);
      ctx.arc(cx + r * 1.1, cy + r * 0.18, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      const { drawX, drawY, drawW, drawH } = getCoverRect(cw, ch);
      const ix = (u: number) => drawX + u * drawW;
      const iy = (v: number) => drawY + v * drawH;

      // 1. Soft drifting clouds in the twilight sky
      for (const cl of DRIFT_CLOUDS) {
        const u = ((cl.u0 + t * cl.speed) % 1.24 + 1.24) % 1.24 - 0.12;
        drawCloud(ix(u), iy(cl.v), cl.scale, drawW, cl.alpha);
      }

      // 2. Central inlet water shimmer behind the Rune Gate
      ctx.save();
      tracePoly(ctx, INLET_WATER_POLY, ix, iy);
      ctx.clip();
      for (let m = 0; m < 8; m += 1) {
        const frac = m / 7;
        const v = 0.355 + frac * 0.09;
        const shift = Math.sin(t * 1.2 + m * 1.6) * 0.012;
        const halfW = 0.018 + frac * 0.032;
        const alpha = 0.18 + Math.sin(t * 2.1 + m * 1.3) * 0.08;
        ctx.beginPath();
        ctx.moveTo(ix(0.555 + shift - halfW), iy(v));
        ctx.lineTo(ix(0.555 + shift + halfW), iy(v));
        ctx.lineWidth = Math.max(1.1, drawH * 0.0022);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(165, 243, 252, ${Math.max(0, alpha).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Lower-left harbor cove waves, moonlight shimmer & ripples around our moored ship
      ctx.save();
      tracePoly(ctx, HARBOR_WATER_POLY, ix, iy);
      ctx.clip();

      const harborGlow = ctx.createRadialGradient(
        ix(0.18 + Math.sin(t * 0.3) * 0.03),
        iy(0.86),
        drawW * 0.01,
        ix(0.20),
        iy(0.88),
        drawW * 0.28,
      );
      harborGlow.addColorStop(0, `rgba(45, 212, 191, ${0.12 + Math.sin(t * 0.65) * 0.035})`);
      harborGlow.addColorStop(1, 'rgba(14, 116, 144, 0)');
      ctx.fillStyle = harborGlow;
      ctx.fillRect(ix(0), iy(0.70), drawW * 0.56, drawH * 0.30);

      for (let w = 0; w < 5; w += 1) {
        const raw = ((t * 0.11 + w / 5) % 1 + 1) % 1;
        const fade = Math.sin(raw * Math.PI);
        if (fade < 0.06) continue;
        const baseV = 0.74 + raw * 0.24;
        ctx.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const frac = i / 24;
          const u = frac * 0.52;
          const ripple = Math.sin(frac * Math.PI * 5 + t * 1.25 + w * 1.8) * 0.004;
          if (i === 0) ctx.moveTo(ix(u), iy(baseV + ripple));
          else ctx.lineTo(ix(u), iy(baseV + ripple));
        }
        ctx.lineWidth = Math.max(1.2, drawH * 0.0028);
        ctx.strokeStyle = `rgba(186, 255, 248, ${(fade * 0.22).toFixed(3)})`;
        ctx.stroke();
      }

      ctx.lineWidth = Math.max(1.1, drawH * 0.0019);
      for (const rr of HARBOR_RIPPLES) {
        for (let k = 0; k < 2; k += 1) {
          const p = ((t * 0.34 + rr.phase + k * 0.5) % 1 + 1) % 1;
          const expand = 0.72 + p * 0.85;
          const alpha = Math.sin(p * Math.PI) * 0.42;
          ctx.beginPath();
          ctx.ellipse(ix(rr.u), iy(rr.v), rr.rx * drawW * expand, rr.ry * drawH * expand, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(224, 255, 252, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4. Lower-right Secret Beach lagoon gentle waves & lapping white foam
      ctx.save();
      tracePoly(ctx, RIGHT_COVE_POLY, ix, iy);
      ctx.clip();
      for (let s = 0; s < 3; s += 1) {
        const cycle = ((t * 0.22 + s / 3) % 1 + 1) % 1;
        const advance =
          cycle < 0.42
            ? Math.sin((cycle / 0.42) * (Math.PI * 0.5))
            : Math.cos(((cycle - 0.42) / 0.58) * (Math.PI * 0.5)) * (1 - (cycle - 0.42) * 0.25);
        const crestAlpha =
          cycle < 0.14 ? cycle / 0.14 : cycle > 0.62 ? Math.max(0, 1 - (cycle - 0.62) / 0.38) : 1;
        if (crestAlpha < 0.04) continue;
        const rush = -0.016 + advance * 0.032;
        ctx.beginPath();
        for (let i = 0; i <= 22; i += 1) {
          const frac = i / 22;
          const u = 0.71 + frac * 0.285;
          const v = sampleRightShoreY(u) + rush + Math.sin(frac * Math.PI * 6 + t * 1.1 + s) * 0.004;
          if (i === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, drawH * 0.0046);
        ctx.strokeStyle = `rgba(240, 255, 255, ${(crestAlpha * 0.68).toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();

      // 5. Distant seabirds/night-birds gliding peacefully across the aurora sky
      for (let b = 0; b < 3; b += 1) {
        const birdPhase = ((t * (0.021 + b * 0.005) + b * 0.33) % 1 + 1) % 1;
        const bu = 0.24 + birdPhase * 0.54;
        const bv = 0.16 + b * 0.036 + Math.sin(t * 0.75 + b * 2.0) * 0.01;
        const wing = Math.sin(t * (4.4 + b * 0.6) + b * 1.8);
        const wingSpan = drawW * (0.0062 + (b === 1 ? 0.002 : 0));
        const flapY = wing * drawH * 0.005;
        const bAlpha = Math.sin(birdPhase * Math.PI) * 0.62;

        ctx.beginPath();
        ctx.moveTo(ix(bu) - wingSpan, iy(bv) - flapY);
        ctx.quadraticCurveTo(ix(bu) - wingSpan * 0.45, iy(bv) - drawH * 0.0038, ix(bu), iy(bv));
        ctx.quadraticCurveTo(ix(bu) + wingSpan * 0.45, iy(bv) - drawH * 0.0038, ix(bu) + wingSpan, iy(bv) - flapY);
        ctx.strokeStyle = `rgba(15, 23, 42, ${bAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, drawH * 0.0021);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 6. Breeze-swaying jungle palm highlights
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
        ctx.lineWidth = Math.max(1.6, drawH * 0.0044);
        ctx.stroke();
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
      {/* Living harbor water, lagoon foam, drifting clouds, gliding birds & swaying palms */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {!reduceMotion && (
        <>
          {/* Soft shifting aurora ribbon shimmer across the twilight sky */}
          <div
            className="gz-aura-pulse absolute inset-x-0 top-0 h-[34%]"
            style={{
              background:
                'radial-gradient(ellipse 48% 66% at 50% 18%, rgba(45,212,191,0.22) 0%, rgba(139,92,246,0.12) 48%, transparent 78%)',
              animationDuration: '5.6s',
            }}
          />

          {/* Twin waterfall mist plumes visible through & beside the Rune Gate */}
          {[46.2, 65.8].map((wfX) =>
            [0, 1.4, 2.8].map((delay, idx) => (
              <span
                key={`mwf_${wfX}_${idx}`}
                className="gz-smoke absolute rounded-full bg-cyan-100/50 blur-[3px]"
                style={{
                  left: `${wfX}%`,
                  top: '39.5%',
                  width: 20 + idx * 5,
                  height: 15 + idx * 4,
                  animationDelay: `${delay}s`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )),
          )}

          {/* Central Rune Gate & mosaic compass breathing turquoise glow */}
          <div
            className="gz-aura-pulse absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: '55.5%',
              top: '35%',
              width: '18%',
              height: '28%',
              background:
                'radial-gradient(ellipse at center, rgba(45,212,191,0.24) 0%, rgba(56,189,248,0.08) 55%, transparent 78%)',
              animationDuration: '4.4s',
            }}
          />
          <div
            className="gz-aura-pulse absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: '51%',
              top: '58%',
              width: '18%',
              height: '12%',
              background:
                'radial-gradient(ellipse at center, rgba(34,211,238,0.22) 0%, rgba(56,189,248,0.06) 58%, transparent 78%)',
              animationDuration: '4.8s',
              animationDelay: '1.1s',
            }}
          />

          {/* Crystal Cave cool turquoise & amethyst shimmer */}
          <div
            className="gz-aura-pulse absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: '80%',
              top: '44%',
              width: '14%',
              height: '22%',
              background:
                'radial-gradient(ellipse at center, rgba(34,211,238,0.28) 0%, rgba(168,85,247,0.16) 54%, transparent 78%)',
              animationDuration: '4.1s',
              animationDelay: '0.6s',
            }}
          />

          {/* Abandoned Temple iconic turquoise lotus crest & rune pilasters pulse */}
          <div
            className="gz-aura-pulse absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: '31.1%',
              top: '31.8%',
              width: '8.5%',
              height: '12%',
              background:
                'radial-gradient(ellipse at center, rgba(45,212,191,0.34) 0%, rgba(34,211,238,0.12) 55%, transparent 78%)',
              animationDuration: '3.9s',
              animationDelay: '0.4s',
            }}
          />

          {/* Flickering warm torches, temple flanking braziers & harbor pier lanterns */}
          {[
            { x: 25.0, y: 48.0, w: 6.8, h: 11.4, d: '0.25s' },
            { x: 41.5, y: 45.6, w: 6.4, h: 10.6, d: '0.7s' },
            { x: 4.8, y: 40.5, w: 4.2, h: 7.0, d: '1.1s' },
            { x: 10.6, y: 37.8, w: 4.0, h: 6.8, d: '1.5s' },
            { x: 30.2, y: 78.6, w: 6.0, h: 9.5, d: '0.2s' },
            { x: 86.2, y: 49.5, w: 5.5, h: 9.5, d: '0.6s' },
            { x: 95.8, y: 55.2, w: 5.5, h: 9.5, d: '1.2s' },
            { x: 93.8, y: 24.5, w: 4.8, h: 8.2, d: '0.8s' },
          ].map((l, idx) => (
            <div
              key={`mtorch_${idx}`}
              className="gz-torch-flicker absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${l.x}%`,
                top: `${l.y}%`,
                width: `${l.w}%`,
                height: `${l.h}%`,
                background:
                  'radial-gradient(circle, rgba(254,240,138,0.52) 0%, rgba(251,146,60,0.22) 48%, transparent 78%)',
                animationDelay: l.d,
              }}
            />
          ))}

          {/* Fluttering teal harbor pennant flags on the wooden dock */}
          {[
            { x: 27.6, y: 63.0, d: '0s' },
            { x: 50.8, y: 68.4, d: '0.7s' },
          ].map((fl, idx) => (
            <span
              key={`mdock_flag_${idx}`}
              className="gz-flag-flutter absolute -translate-x-1/2 rounded-r-full bg-teal-400/55 blur-[0.5px]"
              style={{
                left: `${fl.x}%`,
                top: `${fl.y}%`,
                width: '3.2%',
                height: '2.2%',
                animationDelay: fl.d,
                transformOrigin: 'left center',
              }}
            />
          ))}

          {/* Floating mystical fireflies & light motes drifting around the ruins */}
          {FIREFLIES.map((ff, idx) => (
            <span
              key={`mff_${idx}`}
              className="gz-dust-drift absolute rounded-full"
              style={{
                left: `${ff.x}%`,
                top: `${ff.y}%`,
                width: ff.s,
                height: ff.s,
                backgroundColor: ff.color,
                boxShadow: `0 0 9px 2px ${ff.color}bb`,
                animationDuration: ff.dur,
                animationDelay: ff.d,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
