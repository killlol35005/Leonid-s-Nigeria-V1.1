import { useEffect, useRef } from 'react';

const IMG_NATIVE_W = 1376;
const IMG_NATIVE_H = 768;
const IMG_ASPECT = IMG_NATIVE_W / IMG_NATIVE_H;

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

// Arched snowy windows & frosty door glass (clip polygons so winter snow stays strictly outside!)
const WINDOW_GLASS_POLYS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  // Left arched panoramic window
  [
    [0.292, 0.635],
    [0.292, 0.305],
    [0.312, 0.252],
    [0.348, 0.226],
    [0.386, 0.246],
    [0.408, 0.302],
    [0.408, 0.635],
  ],
  // Right arched panoramic window
  [
    [0.692, 0.635],
    [0.692, 0.302],
    [0.714, 0.246],
    [0.752, 0.226],
    [0.790, 0.250],
    [0.812, 0.305],
    [0.812, 0.635],
  ],
  // Far-right entrance door frosty window pane
  [
    [0.916, 0.520],
    [0.916, 0.365],
    [0.928, 0.326],
    [0.946, 0.314],
    [0.964, 0.330],
    [0.974, 0.370],
    [0.974, 0.520],
  ],
];

// Outside snowflakes visible ONLY through the windows & door pane
const OUTSIDE_SNOW = Array.from({ length: 44 }, (_, i) => {
  const r = (k: number) => {
    const s = Math.sin((i + 1) * k) * 43758.5453;
    return s - Math.floor(s);
  };
  const zone = i % 3; // 0 = left window, 1 = right window, 2 = door pane
  const uRange = zone === 0 ? [0.29, 0.41] : zone === 1 ? [0.69, 0.815] : [0.914, 0.976];
  const vRange = zone === 2 ? [0.31, 0.52] : [0.22, 0.64];
  return {
    uMin: uRange[0],
    uSpan: uRange[1] - uRange[0],
    vMin: vRange[0],
    vSpan: vRange[1] - vRange[0],
    u0: r(12.9898),
    v0: r(78.233),
    speed: 0.11 + r(45.164) * 0.14,
    sway: 0.015 + r(19.31) * 0.025,
    phase: i * 1.13,
    radius: 1.0 + r(63.71) * 1.7,
    alpha: 0.48 + r(29.7) * 0.42,
  };
});

// Warm golden fairy string light bulbs across the timber ceiling rafters
const FAIRY_BULBS: ReadonlyArray<{ u: number; v: number; speed: number; phase: number }> = [
  { u: 0.025, v: 0.048, speed: 1.8, phase: 0.0 },
  { u: 0.068, v: 0.065, speed: 2.1, phase: 0.5 },
  { u: 0.115, v: 0.072, speed: 1.7, phase: 1.1 },
  { u: 0.165, v: 0.068, speed: 2.3, phase: 1.7 },
  { u: 0.215, v: 0.056, speed: 1.9, phase: 2.4 },
  { u: 0.268, v: 0.042, speed: 2.0, phase: 0.8 },
  { u: 0.320, v: 0.062, speed: 1.8, phase: 1.4 },
  { u: 0.372, v: 0.072, speed: 2.2, phase: 2.8 },
  { u: 0.426, v: 0.064, speed: 1.7, phase: 3.3 },
  { u: 0.480, v: 0.042, speed: 2.4, phase: 0.3 },
  { u: 0.532, v: 0.060, speed: 1.9, phase: 1.9 },
  { u: 0.586, v: 0.074, speed: 2.1, phase: 2.6 },
  { u: 0.640, v: 0.066, speed: 1.8, phase: 3.9 },
  { u: 0.692, v: 0.044, speed: 2.3, phase: 0.6 },
  { u: 0.745, v: 0.062, speed: 2.0, phase: 1.5 },
  { u: 0.798, v: 0.074, speed: 1.7, phase: 2.2 },
  { u: 0.852, v: 0.068, speed: 2.2, phase: 3.5 },
  { u: 0.905, v: 0.055, speed: 1.9, phase: 1.0 },
  { u: 0.958, v: 0.068, speed: 2.4, phase: 2.9 },
];

// Three brass hanging pendant lamps
const PENDANT_LAMPS: ReadonlyArray<{ u: number; v: number; phase: number }> = [
  { u: 0.266, v: 0.270, phase: 0.0 },
  { u: 0.526, v: 0.270, phase: 1.8 },
  { u: 0.785, v: 0.270, phase: 3.4 },
];

// Linen curtain gentle sway fold strips flanking both arched windows
const CURTAIN_SWAYS: ReadonlyArray<{ uTop: number; uBot: number; vTop: number; vBot: number; phase: number; dir: number }> = [
  { uTop: 0.292, uBot: 0.286, vTop: 0.22, vBot: 0.68, phase: 0.0, dir: 1 },
  { uTop: 0.408, uBot: 0.415, vTop: 0.22, vBot: 0.68, phase: 1.2, dir: -1 },
  { uTop: 0.692, uBot: 0.686, vTop: 0.22, vBot: 0.68, phase: 2.1, dir: 1 },
  { uTop: 0.812, uBot: 0.818, vTop: 0.22, vBot: 0.68, phase: 3.0, dir: -1 },
];

// Drifting warm golden dust motes floating lazily through the sunlit café air
const DUST_MOTES = Array.from({ length: 30 }, (_, i) => {
  const r = (k: number) => {
    const s = Math.sin((i + 37) * k) * 43758.5453;
    return s - Math.floor(s);
  };
  return {
    u0: 0.10 + r(12.34) * 0.82,
    v0: 0.14 + r(56.78) * 0.68,
    speedX: (r(91.23) - 0.5) * 0.012,
    speedY: -0.006 - r(41.55) * 0.009,
    swayAmp: 0.008 + r(18.92) * 0.014,
    swayFreq: 0.45 + r(73.11) * 0.65,
    phase: i * 0.87,
    size: 1.4 + r(31.42) * 2.2,
    alpha: 0.32 + r(67.89) * 0.42,
  };
});

// Fireplace rising ember sparks
const FIRE_EMBERS = Array.from({ length: 18 }, (_, i) => {
  const r = (k: number) => {
    const s = Math.sin((i + 201) * k) * 43758.5453;
    return s - Math.floor(s);
  };
  return {
    uOffset: (r(14.1) - 0.5) * 0.048,
    speedY: 0.045 + r(39.2) * 0.055,
    sway: 0.006 + r(71.8) * 0.012,
    phase: i * 0.71,
    size: 1.2 + r(22.5) * 1.9,
  };
});

// Hanging shelf trailing plants above the center chalkboard menu
const SHELF_VINES: ReadonlyArray<{ x: number; y: number; phase: number; delay: string }> = [
  { x: 45.4, y: 31.8, phase: 0.0, delay: '0s' },
  { x: 63.1, y: 31.4, phase: 1.4, delay: '0.8s' },
];

export interface SnowCafeSceneProps {
  reduceMotion?: boolean;
  /** Brief welcome glow/swing cue triggered right after entering the cafe */
  doorPulse?: boolean;
}

/**
 * Full-bleed animated shell layer for "בית הקפה החמים":
 * - Live roaring fireplace flames, flickering wall/rug firelight & rising embers
 * - Flickering brass mantel candle flames
 * - Soft snowfall drifting strictly outside both arched snowy windows & door pane
 * - Gentle linen curtain sway highlights
 * - Real-time moving clock hands aligned on the vintage wall clock dial
 * - Twinkling ceiling fairy string lights & flickering brass pendant lamps
 * - Sunbeam golden dust motes drifting through the warm interior
 * - Subtle trailing shelf vine sway & entrance door welcome glow
 */
export function SnowCafeScene({ reduceMotion = false, doorPulse = false }: SnowCafeSceneProps) {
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

    const drawFlameTongue = (
      cx: number,
      baseY: number,
      w: number,
      h: number,
      sway: number,
      outerColor: string,
      innerColor: string,
    ) => {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.5, baseY);
      ctx.quadraticCurveTo(cx - w * 0.65, baseY - h * 0.45, cx + sway, baseY - h);
      ctx.quadraticCurveTo(cx + w * 0.65, baseY - h * 0.45, cx + w * 0.5, baseY);
      ctx.closePath();
      ctx.fillStyle = outerColor;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - w * 0.28, baseY);
      ctx.quadraticCurveTo(cx - w * 0.34, baseY - h * 0.35, cx + sway * 0.7, baseY - h * 0.68);
      ctx.quadraticCurveTo(cx + w * 0.34, baseY - h * 0.35, cx + w * 0.28, baseY);
      ctx.closePath();
      ctx.fillStyle = innerColor;
      ctx.fill();
    };

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, cw, ch);
      const { drawX, drawY, drawW, drawH } = getCoverRect(cw, ch);
      const ix = (u: number) => drawX + u * drawW;
      const iy = (v: number) => drawY + v * drawH;

      // 1. Soft falling snow visible strictly OUTSIDE both arched windows & door pane
      ctx.save();
      ctx.beginPath();
      for (const poly of WINDOW_GLASS_POLYS) {
        poly.forEach(([u, v], idx) => {
          if (idx === 0) ctx.moveTo(ix(u), iy(v));
          else ctx.lineTo(ix(u), iy(v));
        });
        ctx.closePath();
      }
      ctx.clip();

      for (const fl of OUTSIDE_SNOW) {
        const vNorm = ((fl.v0 + t * fl.speed) % 1 + 1) % 1;
        const uNorm = fl.u0 + Math.sin(t * 0.9 + fl.phase) * fl.sway;
        const sx = ix(fl.uMin + uNorm * fl.uSpan);
        const sy = iy(fl.vMin + vNorm * fl.vSpan);
        ctx.fillStyle = `rgba(255, 255, 255, ${fl.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, fl.radius * Math.max(0.75, drawH / 768), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Subtle warm golden sunlight shafts pouring in diagonally from both snowy windows
      ctx.save();
      for (const winU of [0.35, 0.75]) {
        const beamAlpha = 0.085 + Math.sin(t * 0.35 + winU * 4) * 0.015;
        const g = ctx.createLinearGradient(ix(winU), iy(0.26), ix(winU - 0.08), iy(0.86));
        g.addColorStop(0, `rgba(255, 237, 178, ${(beamAlpha * 1.4).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255, 224, 145, ${(beamAlpha * 0.65).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 210, 120, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ix(winU - 0.045), iy(0.27));
        ctx.lineTo(ix(winU + 0.055), iy(0.27));
        ctx.lineTo(ix(winU + 0.005), iy(0.90));
        ctx.lineTo(ix(winU - 0.145), iy(0.88));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Gentle swaying cream linen curtain light-fold highlights
      ctx.save();
      ctx.lineCap = 'round';
      for (const c of CURTAIN_SWAYS) {
        const sway = Math.sin(t * 0.85 + c.phase) * 0.006 * c.dir;
        ctx.beginPath();
        ctx.moveTo(ix(c.uTop), iy(c.vTop));
        ctx.quadraticCurveTo(
          ix((c.uTop + c.uBot) * 0.5 + sway * 1.4),
          iy((c.vTop + c.vBot) * 0.5),
          ix(c.uBot + sway),
          iy(c.vBot),
        );
        ctx.strokeStyle = 'rgba(255, 245, 214, 0.22)';
        ctx.lineWidth = Math.max(3, drawW * 0.0085);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Grand stone fireplace: flickering ambient orange glow + roaring multi-layer flames + rising embers
      const firePulse = 0.88 + Math.sin(t * 6.3) * 0.06 + Math.sin(t * 11.7) * 0.04 + Math.cos(t * 3.9) * 0.03;
      const fireX = ix(0.098);
      const fireBaseY = iy(0.758);

      // Warm firelight wash across hearth, cobblestone wall, and oval rug
      ctx.save();
      const hearthGlow = ctx.createRadialGradient(
        ix(0.105),
        iy(0.715),
        drawW * 0.012,
        ix(0.135),
        iy(0.735),
        drawW * 0.23,
      );
      hearthGlow.addColorStop(0, `rgba(255, 168, 52, ${(0.34 * firePulse).toFixed(3)})`);
      hearthGlow.addColorStop(0.38, `rgba(249, 115, 22, ${(0.18 * firePulse).toFixed(3)})`);
      hearthGlow.addColorStop(0.72, `rgba(234, 88, 12, ${(0.07 * firePulse).toFixed(3)})`);
      hearthGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = hearthGlow;
      ctx.fillRect(0, iy(0.38), drawW * 0.42, drawH * 0.62);

      // Animated flames layered over the firewood logs
      const fScale = Math.max(0.75, drawH / 768);
      drawFlameTongue(
        fireX - 18 * fScale,
        fireBaseY,
        24 * fScale,
        (56 + Math.sin(t * 8.1) * 10) * fScale,
        Math.sin(t * 6.4) * 6 * fScale,
        'rgba(234, 88, 12, 0.88)',
        'rgba(254, 240, 138, 0.90)',
      );
      drawFlameTongue(
        fireX + 16 * fScale,
        fireBaseY + 2 * fScale,
        22 * fScale,
        (48 + Math.cos(t * 9.2) * 9) * fScale,
        Math.cos(t * 7.1) * 5 * fScale,
        'rgba(249, 115, 22, 0.86)',
        'rgba(253, 224, 71, 0.88)',
      );
      drawFlameTongue(
        fireX,
        fireBaseY + 1 * fScale,
        30 * fScale,
        (76 + Math.sin(t * 7.4 + 1.2) * 12) * fScale,
        Math.sin(t * 5.8 + 0.7) * 7 * fScale,
        'rgba(251, 146, 60, 0.92)',
        'rgba(255, 251, 200, 0.95)',
      );

      // Rising tiny golden-orange ember sparks from the fireplace
      for (const em of FIRE_EMBERS) {
        const p = ((t * em.speedY * 2.2 + em.phase * 0.37) % 1 + 1) % 1;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        if (alpha < 0.08) continue;
        const ex = ix(0.098 + em.uOffset + Math.sin(t * 3.1 + em.phase) * em.sway);
        const ey = iy(0.725 - p * 0.145);
        ctx.fillStyle = p < 0.45 ? `rgba(254, 240, 138, ${alpha.toFixed(3)})` : `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, em.size * fScale * (1 - p * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Flickering flames on the two brass mantel candlesticks
      for (const candle of [
        { u: 0.056, v: 0.436, ph: 0.4 },
        { u: 0.141, v: 0.440, ph: 2.1 },
      ]) {
        const cx = ix(candle.u);
        const cy = iy(candle.v);
        const fl = 0.85 + Math.sin(t * 10.5 + candle.ph) * 0.15;
        const glow = ctx.createRadialGradient(cx, cy - 3 * fScale, 0, cx, cy - 3 * fScale, 18 * fScale * fl);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
        glow.addColorStop(0.5, 'rgba(251, 146, 60, 0.18)');
        glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy - 3 * fScale, 18 * fScale * fl, 0, Math.PI * 2);
        ctx.fill();
        drawFlameTongue(
          cx,
          cy + 1 * fScale,
          5.5 * fScale,
          12 * fScale * fl,
          Math.sin(t * 9.3 + candle.ph) * 1.4 * fScale,
          'rgba(249, 115, 22, 0.92)',
          'rgba(255, 253, 212, 0.98)',
        );
      }

      // 6. Real-time rotating clock hands aligned strictly on the blank vintage wall clock dial
      const clockX = ix(0.232);
      const clockY = iy(0.376);
      const clockR = drawW * 0.0215;
      const now = new Date();
      const secs = now.getSeconds() + now.getMilliseconds() / 1000;
      const mins = now.getMinutes() + secs / 60;
      const hrs = (now.getHours() % 12) + mins / 60;
      ctx.save();
      ctx.translate(clockX, clockY);
      ctx.lineCap = 'round';
      // Hour hand
      ctx.save();
      ctx.rotate((hrs / 12) * Math.PI * 2);
      ctx.strokeStyle = '#3B2314';
      ctx.lineWidth = Math.max(2, clockR * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, clockR * 0.12);
      ctx.lineTo(0, -clockR * 0.56);
      ctx.stroke();
      ctx.restore();
      // Minute hand
      ctx.save();
      ctx.rotate((mins / 60) * Math.PI * 2);
      ctx.strokeStyle = '#4A2B18';
      ctx.lineWidth = Math.max(1.5, clockR * 0.085);
      ctx.beginPath();
      ctx.moveTo(0, clockR * 0.14);
      ctx.lineTo(0, -clockR * 0.82);
      ctx.stroke();
      ctx.restore();
      // Second hand (copper accent)
      ctx.save();
      ctx.rotate((secs / 60) * Math.PI * 2);
      ctx.strokeStyle = '#C2410C';
      ctx.lineWidth = Math.max(1, clockR * 0.045);
      ctx.beginPath();
      ctx.moveTo(0, clockR * 0.18);
      ctx.lineTo(0, -clockR * 0.88);
      ctx.stroke();
      ctx.restore();
      // Brass center pin
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, clockR * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 7. Three brass hanging pendant lamps with soft flickering warm halo & downward pools
      for (const lp of PENDANT_LAMPS) {
        const lx = ix(lp.u);
        const ly = iy(lp.v);
        const pulse = 0.88 + Math.sin(t * 2.4 + lp.phase) * 0.07 + Math.cos(t * 4.8 + lp.phase) * 0.04;
        const grad = ctx.createRadialGradient(lx, ly, drawW * 0.004, lx, ly + drawH * 0.08, drawW * 0.145);
        grad.addColorStop(0, `rgba(255, 241, 170, ${(0.40 * pulse).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(251, 191, 36, ${(0.14 * pulse).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly + drawH * 0.03, drawW * 0.145, 0, Math.PI * 2);
        ctx.fill();
      }
      // Gentle warm amber pool across the foreground café seating area
      const seatPool = ctx.createRadialGradient(ix(0.66), iy(0.84), drawW * 0.02, ix(0.66), iy(0.88), drawW * 0.22);
      seatPool.addColorStop(0, 'rgba(255, 226, 150, 0.10)');
      seatPool.addColorStop(0.6, 'rgba(251, 191, 36, 0.04)');
      seatPool.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = seatPool;
      ctx.beginPath();
      ctx.arc(ix(0.66), iy(0.88), drawW * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // 8. Twinkling ceiling fairy string light bulbs
      for (const b of FAIRY_BULBS) {
        const tw = 0.65 + 0.35 * Math.sin(t * b.speed + b.phase);
        const bx = ix(b.u);
        const by = iy(b.v);
        const br = drawW * 0.011 * (0.85 + tw * 0.25);
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        g.addColorStop(0, `rgba(255, 251, 204, ${(0.88 * tw).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(251, 191, 36, ${(0.34 * tw).toFixed(3)})`);
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Lazy glowing golden dust motes floating inside the warm café lightbeams
      for (const dm of DUST_MOTES) {
        const v = (((dm.v0 + t * dm.speedY) % 0.72) + 0.72) % 0.72 + 0.14;
        const u = (((dm.u0 + t * dm.speedX) % 0.84) + 0.84) % 0.84 + 0.08 + Math.sin(t * dm.swayFreq + dm.phase) * dm.swayAmp;
        const shimmer = 0.55 + 0.45 * Math.sin(t * 1.7 + dm.phase);
        const alpha = dm.alpha * shimmer;
        const mx = ix(u);
        const my = iy(v);
        const mr = dm.size * Math.max(0.75, drawH / 768);
        ctx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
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
      // Keep the wall clock accurate once a minute even with reduced motion
      const clockTick = window.setInterval(() => drawFrame(0), 15000);
      return () => {
        roStatic?.disconnect();
        window.clearInterval(clockTick);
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
    };
  }, [reduceMotion]);

  return (
    <div className="absolute inset-0 pointer-events-none z-[4] overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Subtle warm doorway welcome glow when someone enters/leaves the café */}
      {doorPulse && !reduceMotion && (
        <div
          className="absolute gz-cafe-door-pulse pointer-events-none"
          style={{
            left: '94.5%',
            top: '54%',
            width: '12%',
            height: '58%',
            transform: 'translate(-50%, -50%)',
            background:
              'radial-gradient(ellipse at center, rgba(224,242,254,0.62) 0%, rgba(254,243,199,0.28) 45%, transparent 75%)',
          }}
        />
      )}

      {/* Gentle sway highlights on the hanging trailing shelf plants */}
      {!reduceMotion &&
        SHELF_VINES.map((v, idx) => (
          <span
            key={`vine_${idx}`}
            className="gz-cafe-plant-sway absolute rounded-full pointer-events-none"
            style={{
              left: `${v.x}%`,
              top: `${v.y}%`,
              width: '3.2%',
              height: '8.5%',
              transformOrigin: 'top center',
              animationDelay: v.delay,
              background:
                'radial-gradient(ellipse at center, rgba(163,230,53,0.16) 0%, rgba(74,222,128,0.06) 55%, transparent 80%)',
            }}
          />
        ))}
    </div>
  );
}

/** Rising steam puffs positioned relative to the parent mug/machine/teapot container */
function SteamWisps({
  left,
  top,
  size = 'sm',
  reduceMotion = false,
  count = 3,
}: {
  left: string;
  top: string;
  size?: 'xs' | 'sm' | 'md';
  reduceMotion?: boolean;
  count?: number;
}) {
  if (reduceMotion) return null;
  const dim = size === 'md' ? 'w-4 h-4' : size === 'sm' ? 'w-3 h-3' : 'w-2 h-2';
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
      style={{ left, top }}
    >
      {Array.from({ length: count }, (_, idx) => (
        <span
          key={idx}
          className={`gz-cafe-steam absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full ${dim}`}
          style={{
            background: 'radial-gradient(circle, rgba(255,253,245,0.78) 0%, rgba(255,248,230,0.22) 55%, transparent 80%)',
            animationDelay: `${idx * 0.72}s`,
            animationDuration: size === 'md' ? '2.4s' : '2.1s',
          }}
        />
      ))}
    </span>
  );
}

export interface SnowCafeFurnitureProps {
  reduceMotion?: boolean;
  onClickCounter: () => void;
  onWalkToSeat: (x: number, y: number) => void;
}

/**
 * Separate Y-sorted 2D illustrated café furniture & live interactive coffee bar.
 * Placed directly inside WorldCanvas's `stageRef` so players and pets
 * naturally layer IN FRONT OF and BEHIND every piece based on their Y coordinate.
 */
export function SnowCafeFurniture({
  reduceMotion = false,
  onClickCounter,
  onWalkToSeat,
}: SnowCafeFurnitureProps) {
  return (
    <>
      {/* 1. Potted Fiddle-Leaf Plant (left of bar beside arched snowy window) — Y=69 -> z=89 */}
      <div
        aria-hidden="true"
        style={{
          left: '29.8%',
          top: '69.5%',
          transform: 'translate(-50%, -94%)',
          zIndex: 20 + 69,
        }}
        className="pointer-events-none absolute w-[6.8%] min-w-[54px]"
      >
        <span className="absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[72%] h-[10%] rounded-full bg-[#241208]/38 blur-[4px]" />
        <img
          src="/assets/snow_cafe/potted_plant.png"
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          style={{ transformOrigin: 'center bottom' }}
          className={`relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_10px_rgba(32,16,6,0.34)] ${
            reduceMotion ? '' : 'gz-cafe-plant-sway'
          }`}
        />
      </div>

      {/* 2. Straight-On Frontal Professional Walnut & Marble Coffee Counter — Y=77 -> z=97
          Strictly horizontal parallel elevation facing the player: grinder, 2-group espresso machine,
          open middle prep bar, syrup bottles,
          cash register/POS & takeaway tray, and integrated glass pastry display case! */}
      <button
        type="button"
        aria-label="דלפק הקפה — אסוף פרס יומי"
        title="דלפק הקפה"
        onClick={(e) => {
          e.stopPropagation();
          onClickCounter();
        }}
        style={{
          left: '52.0%',
          top: '77.2%',
          transform: 'translate(-50%, -98%)',
          zIndex: 20 + 77,
        }}
        className="group absolute w-[40%] min-w-[260px] cursor-pointer p-0 bg-transparent border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-xl"
      >
        {/* Straight grounded contact shadow running horizontally along the brass kickplate */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[0%] left-1/2 -translate-x-1/2 w-[98%] h-[9%] rounded-full bg-[#1E0E05]/52 blur-[6px]"
        />

        <div className="relative w-full">
          <img
            src="/assets/snow_cafe/coffee_counter_front.png"
            alt="דלפק הקפה החזיתי, מכונת האספרסו, הקופה וויטרינת הקינוחים"
            draggable={false}
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-auto block select-none drop-shadow-[0_10px_18px_rgba(24,10,3,0.40)] transition-transform duration-200 group-hover:brightness-[1.03]"
          />

          {/* Live warm backlight shimmer inside the straight glass pastry display case */}
          {!reduceMotion && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute z-20 rounded-t-3xl gz-cafe-case-glow"
              style={{
                left: '76.5%',
                top: '23%',
                width: '21.5%',
                height: '48%',
                background:
                  'radial-gradient(ellipse at 50% 38%, rgba(254,243,199,0.28) 0%, rgba(251,191,36,0.10) 56%, transparent 82%)',
              }}
            />
          )}

          {/* Subtle warm pulse on the cash register / POS terminal screen */}
          {!reduceMotion && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute z-20 rounded-sm gz-cafe-case-glow"
              style={{
                left: '62.0%',
                top: '25.5%',
                width: '6.2%',
                height: '5.5%',
                background: 'radial-gradient(ellipse at center, rgba(254,240,138,0.28) 0%, transparent 78%)',
              }}
            />
          )}

          {/* Live 2-Group Espresso Machine, Kettle & Takeaway Cup Animations */}
          {!reduceMotion && (
            <>
              {/* Pulsing amber pilot light (left group) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.75%] aspect-square rounded-full gz-cafe-brew-pulse"
                style={{
                  left: '23.9%',
                  top: '17.3%',
                  backgroundColor: '#FACC15',
                  boxShadow: '0 0 7px 2px rgba(250, 204, 21, 0.80)',
                }}
              />
              {/* Pulsing green pilot light (right group) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.75%] aspect-square rounded-full gz-cafe-brew-pulse"
                style={{
                  left: '34.8%',
                  top: '17.3%',
                  backgroundColor: '#34D399',
                  boxShadow: '0 0 7px 2px rgba(52, 211, 153, 0.78)',
                  animationDelay: '0.7s',
                }}
              />
              {/* Second small pilot lights */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.65%] aspect-square rounded-full gz-cafe-brew-pulse"
                style={{
                  left: '23.9%',
                  top: '19.5%',
                  backgroundColor: '#FB923C',
                  boxShadow: '0 0 6px 1px rgba(251, 146, 60, 0.75)',
                  animationDelay: '1.2s',
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.65%] aspect-square rounded-full gz-cafe-brew-pulse"
                style={{
                  left: '34.8%',
                  top: '19.5%',
                  backgroundColor: '#6EE7B7',
                  boxShadow: '0 0 6px 1px rgba(110, 231, 183, 0.75)',
                  animationDelay: '0.35s',
                }}
              />
              {/* Vibrating needle inside the central brass pressure gauge */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[1.15%] h-[0.6%] rounded-full bg-[#7C2D12] gz-cafe-gauge-needle"
                style={{
                  left: '29.5%',
                  top: '18.7%',
                  transformOrigin: 'left center',
                }}
              />
              {/* Left & right espresso group pour streams */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.4%] h-[5.2%] rounded-full gz-cafe-espresso-drip"
                style={{
                  left: '26.6%',
                  top: '31.2%',
                  background: 'linear-gradient(180deg, #451A03 0%, #92400E 65%, #D97706 100%)',
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[0.4%] h-[5.2%] rounded-full gz-cafe-espresso-drip"
                style={{
                  left: '33.0%',
                  top: '31.2%',
                  background: 'linear-gradient(180deg, #451A03 0%, #92400E 65%, #D97706 100%)',
                  animationDelay: '0.9s',
                }}
              />
              {/* Steam wand jet puffs (both sides of the 2-group machine) */}
              <SteamWisps left="20.4%" top="33.5%" size="md" count={3} />
              <SteamWisps left="38.6%" top="32.5%" size="sm" count={2} />
              {/* Warming ceramic mugs on top of the copper machine */}
              <SteamWisps left="25.5%" top="7.2%" size="xs" count={2} />
              <SteamWisps left="34.5%" top="7.5%" size="xs" count={2} />
              {/* Copper gooseneck kettle spout steam */}
              <SteamWisps left="40.5%" top="36.2%" size="xs" count={2} />
              {/* Steaming kraft takeaway coffee cups on the pickup tray */}
              <SteamWisps left="67.2%" top="35.8%" size="xs" count={2} />
              <SteamWisps left="71.8%" top="35.8%" size="xs" count={2} />
            </>
          )}
        </div>
      </button>

      {/* 3. Cozy Wingback Armchair & Side Table Nook beside the fireplace rug — Y=77 -> z=97 */}
      <button
        type="button"
        aria-label="כורסת קריאה ליד האח — לחץ לשבת"
        title="שב ליד האח"
        onClick={(e) => {
          e.stopPropagation();
          onWalkToSeat(24, 77);
        }}
        style={{
          left: '19.8%',
          top: '77.5%',
          transform: 'translate(-50%, -90%)',
          zIndex: 20 + 77,
        }}
        className="group absolute w-[14.8%] min-w-[112px] cursor-pointer p-0 bg-transparent border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[82%] h-[11%] rounded-full bg-[#241106]/42 blur-[5px]"
        />
        <div className="relative w-full">
          <img
            src="/assets/snow_cafe/armchair_nook.png"
            alt="כורסת ישיבה חמימה ליד האח"
            draggable={false}
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-auto block select-none drop-shadow-[0_8px_14px_rgba(28,12,4,0.38)] transition-transform duration-200 group-hover:scale-[1.03]"
          />
          <SteamWisps left="68.5%" top="49.5%" size="xs" reduceMotion={reduceMotion} count={2} />
        </div>
      </button>

      {/* 5. Wooden A-Frame Café Specials Chalkboard dividing lounge from bar zone — Y=86 -> z=106 */}
      <button
        type="button"
        aria-label="לוח מיוחדים של בית הקפה — לחץ להזמנה"
        title="מיוחדים היום"
        onClick={(e) => {
          e.stopPropagation();
          onClickCounter();
        }}
        style={{
          left: '33.5%',
          top: '86.5%',
          transform: 'translate(-50%, -96%)',
          zIndex: 20 + 86,
        }}
        className="group absolute w-[6.0%] min-w-[46px] cursor-pointer p-0 bg-transparent border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-lg"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[88%] h-[10%] rounded-full bg-[#241106]/45 blur-[4px]"
        />
        <img
          src="/assets/snow_cafe/specials_board.png"
          alt="לוח מיוחדים של בית הקפה"
          draggable={false}
          referrerPolicy="no-referrer"
          className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_12px_rgba(24,10,3,0.40)] transition-transform duration-200 group-hover:scale-[1.04]"
        />
      </button>

      {/* 6. Foreground-Right Potted Plant framing the snowy entrance door — Y=93 -> z=113 */}
      <div
        aria-hidden="true"
        style={{
          left: '95.0%',
          top: '93.8%',
          transform: 'translate(-50%, -94%)',
          zIndex: 20 + 93,
        }}
        className="pointer-events-none absolute w-[8.6%] min-w-[66px]"
      >
        <span className="absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[72%] h-[10%] rounded-full bg-[#241208]/45 blur-[5px]" />
        <img
          src="/assets/snow_cafe/potted_plant.png"
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          style={{ transformOrigin: 'center bottom', animationDelay: '1.1s' }}
          className={`relative z-10 w-full h-auto block select-none drop-shadow-[0_8px_14px_rgba(26,12,4,0.42)] ${
            reduceMotion ? '' : 'gz-cafe-plant-sway'
          }`}
        />
      </div>

      {/* 7. Foreground-Left 2-Seat Round Wooden Bistro Table — Y=96 -> z=116 */}
      <button
        type="button"
        aria-label="שולחן קפה זוגי — לחץ להתקרב"
        title="שולחן זוגי לשוקו חם"
        onClick={(e) => {
          e.stopPropagation();
          onWalkToSeat(24, 86);
        }}
        style={{
          left: '16.5%',
          top: '97.0%',
          transform: 'translate(-50%, -92%)',
          zIndex: 20 + 96,
        }}
        className="group absolute w-[17.8%] min-w-[138px] cursor-pointer p-0 bg-transparent border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[86%] h-[10%] rounded-full bg-[#1F0F05]/48 blur-[5px]"
        />
        <div className="relative w-full">
          <img
            src="/assets/snow_cafe/round_table.png"
            alt="שולחן עץ זוגי עם שתי כוסות חמות"
            draggable={false}
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-auto block select-none drop-shadow-[0_10px_18px_rgba(24,10,3,0.45)] transition-transform duration-200 group-hover:scale-[1.025]"
          />
          <SteamWisps left="39.5%" top="27.5%" size="sm" reduceMotion={reduceMotion} count={3} />
          <SteamWisps left="60.5%" top="26.5%" size="sm" reduceMotion={reduceMotion} count={3} />
        </div>
      </button>

      {/* 8. Center-Right 4-Seat Oak Café Dining Table with Upholstered Chairs — Y=97 -> z=117 */}
      <button
        type="button"
        aria-label="שולחן אוכל לארבעה — לחץ לשבת"
        title="שולחן לארבעה"
        onClick={(e) => {
          e.stopPropagation();
          onWalkToSeat(65, 86);
        }}
        style={{
          left: '66.5%',
          top: '98.2%',
          transform: 'translate(-50%, -94%)',
          zIndex: 20 + 97,
        }}
        className="group absolute w-[22.0%] min-w-[168px] cursor-pointer p-0 bg-transparent border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[90%] h-[9%] rounded-full bg-[#1F0F05]/45 blur-[6px]"
        />
        <div className="relative w-full">
          <img
            src="/assets/snow_cafe/four_seat_table.png"
            alt="שולחן עץ לארבעה סועדים עם כיסאות מרופדים וכוסות לאטה"
            draggable={false}
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-auto block select-none drop-shadow-[0_10px_18px_rgba(24,10,3,0.44)] transition-transform duration-200 group-hover:scale-[1.02]"
          />
          {/* Rising steam from both latte cups */}
          <SteamWisps left="27.2%" top="29.0%" size="sm" reduceMotion={reduceMotion} count={3} />
          <SteamWisps left="72.4%" top="29.0%" size="sm" reduceMotion={reduceMotion} count={3} />
        </div>
      </button>
    </>
  );
}
