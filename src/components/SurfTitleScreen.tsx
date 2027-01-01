import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  HelpCircle,
  Layers,
  Lock,
  Play,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ORAN_SURFBOARD_SRC, SURFBOARDS } from '../game/surf/boards';
import {
  SURF_MODES,
  SURF_TRICK_ORDER,
  SURF_TRICKS,
  type SurfboardId,
  type SurfLeaderboardRow,
  type SurfMode,
  type SurfProgressData,
} from '../game/surf/types';
import { GameCoinIcon } from './GameCoinIcon';

const ARCADE_BG_SRC = '/src/assets/images/surf_arcade_bg_1798473783210.jpg';
const MODE_ART: Record<SurfMode, string> = {
  practice: '/src/assets/images/surf_mode_practice_crop.jpg',
  normal: '/src/assets/images/surf_mode_normal_crop.jpg',
  advanced: '/src/assets/images/surf_mode_advanced_crop.jpg',
};

const MODE_META: Record<
  SurfMode,
  {
    shortTime: string;
    selectedRing: string;
    selectedGlow: string;
    labelBg: string;
  }
> = {
  practice: {
    shortTime: 'ללא הגבלה',
    selectedRing: 'border-emerald-200 ring-4 ring-emerald-300/75',
    selectedGlow: 'shadow-[0_12px_28px_rgba(16,185,129,0.55)]',
    labelBg: 'from-emerald-600 to-teal-700',
  },
  normal: {
    shortTime: '90 שניות',
    selectedRing: 'border-amber-200 ring-4 ring-amber-300/85',
    selectedGlow: 'shadow-[0_12px_28px_rgba(245,158,11,0.58)]',
    labelBg: 'from-sky-600 to-blue-700',
  },
  advanced: {
    shortTime: '105 שניות',
    selectedRing: 'border-orange-200 ring-4 ring-orange-400/85',
    selectedGlow: 'shadow-[0_12px_28px_rgba(249,115,22,0.62)]',
    labelBg: 'from-rose-600 to-amber-700',
  },
};

const MIST_PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: 6 + ((i * 19) % 36),
  bottom: 14 + ((i * 23) % 52),
  size: 5 + (i % 4) * 3,
  dx: 24 + ((i * 13) % 44),
  dy: -(36 + ((i * 17) % 58)),
  delay: (i * 0.37) % 4.5,
  duration: 2.8 + (i % 5) * 0.65,
}));

interface SurfTitleScreenProps {
  username: string;
  userUid: string;
  coins: number;
  selectedMode: SurfMode;
  onSelectMode: (mode: SurfMode) => void;
  onStart: (mode: SurfMode) => void;
  onSelectBoard: (boardId: SurfboardId) => void;
  progress: SurfProgressData;
  leaderboard: SurfLeaderboardRow[];
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  reduceMotion?: boolean;
}

/**
 * High-DPI animated hero rig featuring the ORIGINAL uploaded "אורן הגולש" sprites
 * and surfboard carving across the curling wave with live spray & foam wake particles.
 */
function HeroOranWaveCanvas({ reduceMotion = false }: { reduceMotion?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const LOGICAL_W = 460;
    const LOGICAL_H = 380;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const oranLean = new Image();
    const oranIdle = new Image();
    const boardImg = new Image();
    let leanReady = false;
    let idleReady = false;
    let boardReady = false;

    oranLean.onload = () => {
      leanReady = true;
    };
    oranIdle.onload = () => {
      idleReady = true;
    };
    boardImg.onload = () => {
      boardReady = true;
    };
    oranLean.src = '/assets/surf/oran_lean_right.png';
    oranIdle.src = '/assets/surf/oran_idle.png';
    boardImg.src = ORAN_SURFBOARD_SRC;

    type Drop = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      maxLife: number;
      white: boolean;
    };
    const drops: Drop[] = [];
    let spawnAccum = 0;

    const spawnSpray = (originX: number, originY: number, burst = 1) => {
      for (let i = 0; i < burst; i++) {
        if (drops.length > 90) drops.shift();
        drops.push({
          x: originX - 42 + (Math.random() - 0.5) * 34,
          y: originY + 12 + (Math.random() - 0.5) * 14,
          vx: -(65 + Math.random() * 145),
          vy: -(25 + Math.random() * 115),
          r: 2.5 + Math.random() * 5.8,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.52,
          white: Math.random() > 0.28,
        });
      }
    };

    // Pre-seed a few droplets so the very first frame feels alive
    spawnSpray(225, 290, 18);

    let rafId = 0;
    let lastMs = performance.now();
    const startMs = lastMs;
    let stopped = false;

    const renderFrame = (nowMs: number) => {
      if (stopped) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      const t = reduceMotion ? 0 : (nowMs - startMs) / 1000;

      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Smooth carving motion riding the wave slope
      const bobY = Math.sin(t * 2.35) * 11 + Math.sin(t * 4.7) * 2.4;
      const driftX = Math.sin(t * 1.15) * 8;
      const boardAngle = -0.22 + Math.sin(t * 2.05) * 0.055;
      const bodyTilt = 0.06 + Math.sin(t * 2.35 - 0.4) * 0.045;
      const kneeSquash = Math.sin(t * 4.7) * 0.022;

      const cx = LOGICAL_W * 0.52 + driftX;
      const deckY = LOGICAL_H * 0.74 + bobY;

      // Update live spray particles
      if (!reduceMotion) {
        spawnAccum += dt * 34;
        while (spawnAccum >= 1) {
          spawnAccum -= 1;
          spawnSpray(cx, deckY, 1);
        }
        for (let i = drops.length - 1; i >= 0; i--) {
          const p = drops[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            drops.splice(i, 1);
            continue;
          }
          p.vy += 210 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      }

      // 1. Dynamic turquoise carving wake plume behind the surfboard tail
      ctx.save();
      ctx.translate(cx - 56, deckY + 28);
      ctx.rotate(boardAngle * 0.85);
      const wakeGrad = ctx.createLinearGradient(-150, -34, 60, 22);
      wakeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      wakeGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.7)');
      wakeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
      ctx.fillStyle = wakeGrad;
      ctx.beginPath();
      ctx.moveTo(46, 0);
      ctx.quadraticCurveTo(-24, -44 - Math.sin(t * 6) * 6, -138, -28 + Math.sin(t * 4.2) * 8);
      ctx.quadraticCurveTo(-78, 12, -110, 24);
      ctx.quadraticCurveTo(-18, 22, 48, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Crisp foam shadow directly under the surfboard on the wave face
      ctx.save();
      ctx.translate(cx - 6, deckY + 24);
      ctx.rotate(boardAngle);
      ctx.fillStyle = 'rgba(7, 46, 74, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 134, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Real uploaded surfboard ("oran_surfboard.png")
      ctx.save();
      ctx.translate(cx, deckY);
      ctx.rotate(boardAngle);
      if (boardReady && boardImg.naturalWidth > 0) {
        const bw = 304;
        const bh = bw * (boardImg.naturalHeight / boardImg.naturalWidth);
        ctx.drawImage(boardImg, -bw * 0.5, -bh * 0.52, bw, bh);
      }
      ctx.restore();

      // 4. Real uploaded "אורן הגולש" character balanced on deck
      const activeImg = leanReady ? oranLean : idleReady ? oranIdle : null;
      if (activeImg && activeImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(cx - 4, deckY + 12);
        ctx.rotate(boardAngle * 0.65 + bodyTilt);
        ctx.scale(1 - kneeSquash, 1 + kneeSquash);
        const targetH = 248;
        const targetW = targetH * (activeImg.naturalWidth / activeImg.naturalHeight);
        // Grounded soft shadow on deck right under Oran's flip-flops
        ctx.fillStyle = 'rgba(4, 30, 52, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, -4, targetW * 0.34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'rgba(5, 34, 58, 0.32)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(activeImg, -targetW * 0.5, -targetH + 8, targetW, targetH);
        ctx.restore();
      }

      // 5. Foreground splash spray droplets & glistening foam puffs over board nose/tail
      ctx.save();
      for (const p of drops) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = p.white ? '#FFFFFF' : '#7DD3FC';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.65 + 0.35 * (1 - alpha)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Static foam lip right along board edge
      ctx.save();
      ctx.translate(cx - 12, deckY + 20);
      ctx.rotate(boardAngle);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      const fPulse = Math.sin(t * 7.2) * 3;
      for (let i = 0; i < 6; i++) {
        const fx = -102 + i * 24;
        const fy = 4 + (i % 2) * 3 + fPulse * (i % 2 === 0 ? 0.5 : -0.4);
        ctx.beginPath();
        ctx.arc(fx, fy, 7.5 + (i === 0 ? 3.5 : 0), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    // For reduced motion, re-draw a couple times once images finish decoding
    const staticRetry = reduceMotion
      ? window.setInterval(() => {
          if (leanReady && boardReady) {
            renderFrame(performance.now());
            if (staticRetry !== null) window.clearInterval(staticRetry);
          } else {
            renderFrame(performance.now());
          }
        }, 250)
      : null;

    return () => {
      stopped = true;
      window.cancelAnimationFrame(rafId);
      if (staticRetry !== null) window.clearInterval(staticRetry);
    };
  }, [reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="w-[min(86vw,390px)] sm:w-[400px] lg:w-[450px] xl:w-[490px] h-auto block select-none pointer-events-none drop-shadow-[0_14px_26px_rgba(3,28,48,0.42)]"
      style={{ aspectRatio: '460 / 380' }}
      aria-label="אורן הגולש תופס גל על הגלשן"
    />
  );
}

/**
 * Custom layered SVG + Secular One Hebrew arcade logo with sea-foam crests & wave swoosh.
 */
function CatchWavesLogo() {
  return (
    <div className="gz-surf-logo-float relative flex flex-col items-center select-none pointer-events-none">
      <svg
        viewBox="0 0 640 205"
        className="w-[min(92vw,540px)] lg:w-[520px] xl:w-[580px] h-auto overflow-visible"
        role="img"
        aria-label="תופסי הגלים"
      >
        <defs>
          <linearGradient id="gzSurfTitleFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="32%" stopColor="#E0F2FE" />
            <stop offset="68%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <linearGradient id="gzSurfGoldFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF7CC" />
            <stop offset="45%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <linearGradient id="gzSurfWaveRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="50%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
          <filter id="gzSurfLogoShadow" x="-15%" y="-15%" width="130%" height="145%">
            <feDropShadow dx="0" dy="9" stdDeviation="6" floodColor="#04243D" floodOpacity="0.58" />
          </filter>
        </defs>

        <g filter="url(#gzSurfLogoShadow)">
          {/* Curling ocean wave ribbon cradling the logo */}
          <path
            d="M42 152 Q185 112 325 144 T598 134 Q545 178 408 176 Q268 174 166 186 Q95 190 42 152 Z"
            fill="url(#gzSurfWaveRibbon)"
            stroke="#062B47"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <path
            d="M54 152 Q188 118 326 149 T586 139"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.88"
          />

          {/* Sparkling decorative splash droplets */}
          <circle cx="88" cy="44" r="7" fill="#FFFFFF" stroke="#062B47" strokeWidth="3.5" />
          <circle cx="66" cy="64" r="4.5" fill="#7DD3FC" stroke="#062B47" strokeWidth="2.5" />
          <circle cx="566" cy="48" r="8" fill="#FFFFFF" stroke="#062B47" strokeWidth="3.5" />
          <circle cx="592" cy="70" r="5" fill="#FDE047" stroke="#062B47" strokeWidth="2.5" />
          <path
            d="M116 14 l4 12 l12 4 l-12 4 l-4 12 l-4 -12 l-12 -4 l12 -4 z"
            fill="#FFFBEB"
            stroke="#062B47"
            strokeWidth="2.5"
          />

          {/* 3D Extruded Dark Navy Backing */}
          <text
            x="320"
            y="124"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="106"
            fontWeight="900"
            fill="#062B47"
            stroke="#062B47"
            strokeWidth="24"
            strokeLinejoin="round"
            transform="translate(0, 10)"
          >
            תופסי הגלים
          </text>

          {/* Outer Bright Rim + Navy Ink Outline */}
          <text
            x="320"
            y="124"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="106"
            fontWeight="900"
            fill="#FFFFFF"
            stroke="#062B47"
            strokeWidth="20"
            strokeLinejoin="round"
          >
            תופסי הגלים
          </text>

          {/* Main Glossy Ocean Gradient Text */}
          <text
            x="320"
            y="124"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="106"
            fontWeight="900"
            fill="url(#gzSurfTitleFill)"
          >
            תופסי הגלים
          </text>

          {/* Sunny Top Gloss Highlight Arc */}
          <text
            x="320"
            y="124"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="106"
            fontWeight="900"
            fill="url(#gzSurfGoldFill)"
            opacity="0.16"
          >
            תופסי הגלים
          </text>

          {/* Crisp playful white foam crest caps along the top edge */}
          <path
            d="M150 48 q14 -18 32 -6 q18 -14 34 2 q16 -10 28 8 q-18 6 -44 4 q-28 2 -50 -8 z"
            fill="#FFFFFF"
            stroke="#062B47"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M402 48 q12 -16 28 -5 q18 -16 36 0 q14 -8 24 8 q-20 8 -46 5 q-24 2 -42 -8 z"
            fill="#FFFFFF"
            stroke="#062B47"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function SurfTitleScreen({
  username,
  userUid,
  coins,
  selectedMode,
  onSelectMode,
  onStart,
  onSelectBoard,
  progress,
  leaderboard,
  muted,
  onToggleMute,
  onExit,
  reduceMotion = false,
}: SurfTitleScreenProps) {
  const [drawer, setDrawer] = useState<'none' | 'boards' | 'scores' | 'help'>('none');

  const getBestForMode = (mode: SurfMode) =>
    mode === 'practice'
      ? progress.bestScorePractice
      : mode === 'advanced'
        ? progress.bestScoreAdvanced
        : progress.bestScoreNormal;

  return (
    <div className="absolute inset-0 z-20 overflow-y-auto lg:overflow-hidden bg-[#0E7490]">
      {/* 1. Full-Viewport Hand-Illustrated Tropical Wave Backdrop */}
      <img
        src={ARCADE_BG_SRC}
        alt="רקע חוף טרופי וגל ענק - תופסי הגלים"
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-left-bottom lg:object-center pointer-events-none select-none"
      />

      {/* Subtle atmospheric golden sunbeams radiating over the upper wave */}
      <div
        aria-hidden="true"
        className="gz-surf-sunbeam pointer-events-none absolute -top-24 -left-16 w-[68vw] h-[75vh]"
        style={{
          background:
            'conic-gradient(from 118deg at 14% 12%, rgba(255,250,205,0.42) 0deg, rgba(255,250,205,0) 16deg, rgba(255,250,205,0.28) 28deg, rgba(255,250,205,0) 44deg, rgba(255,250,205,0.34) 56deg, rgba(255,250,205,0) 76deg)',
        }}
      />

      {/* Soft drifting sunlit cartoon clouds */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[42%] overflow-hidden">
        <svg
          viewBox="0 0 220 80"
          className="gz-surf-cloud absolute top-[6%] left-0 w-40 sm:w-56 opacity-75"
          style={{ animationDuration: '58s', animationDelay: '-12s' }}
        >
          <path
            d="M34 62 H182 C202 62 212 49 204 35 C196 22 178 21 168 27 C160 11 134 5 114 17 C98 4 68 8 60 27 C42 24 22 33 20 48 C19 56 26 62 34 62 Z"
            fill="#FFFFFF"
            stroke="#BAE6FD"
            strokeWidth="3"
          />
        </svg>
        <svg
          viewBox="0 0 200 72"
          className="gz-surf-cloud absolute top-[18%] left-0 w-28 sm:w-40 opacity-60"
          style={{ animationDuration: '74s', animationDelay: '-41s' }}
        >
          <path
            d="M28 56 H168 C184 56 192 44 185 33 C178 22 162 21 153 26 C145 12 122 8 106 18 C92 7 66 11 58 26 C40 24 23 32 21 45 C20 51 23 56 28 56 Z"
            fill="#FFFDF5"
            stroke="#E0F2FE"
            strokeWidth="2.5"
          />
        </svg>
      </div>

      {/* Tiny animated soaring seagulls across the upper sky */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[7%] h-24 overflow-hidden">
        {[
          { top: '8%', dur: '26s', delay: '-4s', size: 'w-9' },
          { top: '42%', dur: '34s', delay: '-17s', size: 'w-7' },
          { top: '22%', dur: '42s', delay: '-29s', size: 'w-6' },
        ].map((g, i) => (
          <div
            key={i}
            className="gz-surf-gull absolute left-0"
            style={{ top: g.top, animationDuration: g.dur, animationDelay: g.delay }}
          >
            <svg viewBox="0 0 48 20" className={`gz-surf-gull-wing ${g.size} h-auto text-sky-950/75`}>
              <path
                d="M2 14 Q13 2 24 12 Q35 2 46 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        ))}
      </div>

      {/* Floating sea spray mist droplets around the giant wave */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {MIST_PARTICLES.map((p) => (
          <span
            key={p.id}
            className="gz-surf-mist absolute rounded-full bg-white/90"
            style={
              {
                left: `${p.left}%`,
                bottom: `${p.bottom}%`,
                width: p.size,
                height: p.size,
                animationDuration: `${p.duration}s`,
                animationDelay: `${p.delay}s`,
                '--sdx': `${p.dx}px`,
                '--sdy': `${p.dy}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Animated layered SVG ocean swell & foam rolling across the very bottom */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 sm:h-24 overflow-hidden">
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="gz-surf-wave-a absolute bottom-0 left-[-4%] w-[108%] h-full opacity-75"
        >
          <path
            d="M0 44 C180 12, 340 76, 540 44 C740 12, 940 78, 1140 40 C1280 14, 1380 34, 1440 46 L1440 120 L0 120 Z"
            fill="#0284C7"
          />
          <path
            d="M0 44 C180 12, 340 76, 540 44 C740 12, 940 78, 1140 40 C1280 14, 1380 34, 1440 46"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="5"
          />
        </svg>
        <svg
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="gz-surf-wave-b absolute bottom-0 left-[-4%] w-[108%] h-[78%] opacity-90"
        >
          <path
            d="M0 38 C220 74, 420 6, 660 40 C900 72, 1120 12, 1440 42 L1440 110 L0 110 Z"
            fill="#0369A1"
          />
          <path
            d="M0 38 C220 74, 420 6, 660 40 C900 72, 1120 12, 1440 42"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5"
            opacity="0.88"
          />
        </svg>
      </div>

      {/* Gentle scrim ONLY on the upper-right sky so logo + controls always pop cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sky-900/18 via-transparent to-sky-950/32"
      />

      {/* 2. Quiet Top Utility Bar (Exit + Secondary Info Icon Buttons) */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-7 pt-3.5 sm:pt-4">
        {/* Exit Back to Secret Beach */}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#052942]/78 hover:bg-[#052942]/95 text-white border-2 border-white/75 px-3.5 py-2 text-xs sm:text-sm font-black shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
          חזרה לחוף
        </button>

        {/* Secondary Info Rail: Coins/Level quiet readout + Surfboards / Leaderboard / Help / Mute */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex items-center gap-2 text-white text-xs font-extrabold drop-shadow-[0_2px_4px_rgba(3,25,44,0.85)] ml-2">
            <span className="inline-flex items-center gap-1 text-amber-200 font-num">
              <GameCoinIcon className="w-4 h-4" />
              {coins.toLocaleString('he-IL')}
            </span>
            <span className="text-white/60" aria-hidden="true">·</span>
            <span>רמה {progress.skillLevel}</span>
          </div>

          <button
            type="button"
            onClick={() => setDrawer('boards')}
            title="גלשנים"
            aria-label="בחר גלשן"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/92 text-white border-2 border-white/65 px-2.5 sm:px-3 py-2 text-xs font-black shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span className="hidden sm:inline">גלשנים</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer('scores')}
            title="שיאים ונתונים"
            aria-label="שיאים, רמה ונתוני גלישה"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/92 text-white border-2 border-white/65 px-2.5 sm:px-3 py-2 text-xs font-black shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">שיאים</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer('help')}
            title="איך משחקים?"
            aria-label="הוראות ותרגילים"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/92 text-white border-2 border-white/65 px-2.5 sm:px-3 py-2 text-xs font-black shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-4 h-4 text-sky-200" aria-hidden="true" />
            <span className="hidden sm:inline">הוראות</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'הפעל צלילים' : 'השתק צלילים'}
            title={muted ? 'הפעל צלילים' : 'השתק צלילים'}
            className="w-10 h-10 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/92 text-white border-2 border-white/65 flex items-center justify-center shadow-md active:scale-95 transition-all cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        </div>
      </header>

      {/* 3. Main Arcade Entrance Composition */}
      <main className="relative z-10 max-w-[1440px] mx-auto w-full min-h-[calc(100%-68px)] px-4 sm:px-8 lg:px-12 pb-16 sm:pb-20 pt-2 flex flex-col-reverse lg:flex-row items-center justify-center lg:justify-between gap-4 lg:gap-8">
        {/* RIGHT SIDE (RTL first column): Giant Logo + Juicy Play CTA + 3 Illustrated Mode Cards */}
        <div className="w-full lg:w-[54%] flex flex-col items-center justify-center gap-4 sm:gap-5">
          <CatchWavesLogo />

          {/* Dominant Arcade Play Button */}
          <button
            type="button"
            onClick={() => onStart(selectedMode)}
            className="gz-surf-play-cta group relative inline-flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-b from-[#FFE66D] via-[#FFB326] to-[#EA580C] hover:brightness-110 text-white border-[4px] border-white px-10 sm:px-14 py-4 sm:py-4.5 text-2xl sm:text-3xl font-black tracking-tight shadow-[0_8px_0_#9A3412,0_18px_36px_rgba(4,32,56,0.5)] hover:scale-105 hover:-translate-y-1 active:scale-[0.98] active:translate-y-1.5 active:shadow-[0_2px_0_#9A3412] transition-all duration-150 cursor-pointer whitespace-nowrap"
          >
            {/* Glossy top sheen highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-1.5 h-[36%] rounded-full bg-gradient-to-b from-white/55 to-transparent"
            />
            <span className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-orange-600 shadow-inner">
              <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current -mr-0.5" aria-hidden="true" />
            </span>
            <span
              className="relative"
              style={{ textShadow: '0 3px 0 rgba(124, 45, 18, 0.72)' }}
            >
              יאללה, גולשים!
            </span>
          </button>

          {/* Compact Illustrated Mode Selector Cards */}
          <div
            className="w-full max-w-[540px] grid grid-cols-3 gap-2.5 sm:gap-3.5 pt-1"
            role="radiogroup"
            aria-label="בחירת מצב משחק"
          >
            {(['practice', 'normal', 'advanced'] as SurfMode[]).map((m) => {
              const cfg = SURF_MODES[m];
              const meta = MODE_META[m];
              const active = selectedMode === m;
              const best = getBestForMode(m);
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectMode(m)}
                  title={`${cfg.name} · ${meta.shortTime} · שיא: ${best.toLocaleString('he-IL')}`}
                  className={`group relative rounded-2xl overflow-hidden border-[3px] transition-all duration-150 cursor-pointer text-center ${
                    active
                      ? `${meta.selectedRing} ${meta.selectedGlow} -translate-y-1.5 scale-[1.04] bg-white`
                      : 'border-white/75 bg-[#052942]/80 hover:-translate-y-1 hover:border-amber-200 hover:shadow-[0_10px_22px_rgba(4,32,56,0.45)]'
                  }`}
                >
                  {/* Illustrated Wave Scene Thumbnail */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-sky-900">
                    <img
                      src={MODE_ART[m]}
                      alt={cfg.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-200 ${
                        active ? 'scale-105' : 'group-hover:scale-110'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
                    />
                    {active && (
                      <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-amber-400 text-slate-950 border-2 border-white flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5 stroke-[3.5]" aria-hidden="true" />
                      </span>
                    )}
                    <span className="absolute bottom-1 right-2 text-[10px] sm:text-[11px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                      {meta.shortTime}
                    </span>
                  </div>

                  {/* Mode Name Strip */}
                  <div
                    className={`py-1.5 sm:py-2 px-1 bg-gradient-to-b ${meta.labelBg} text-white font-black text-xs sm:text-sm whitespace-nowrap`}
                  >
                    {cfg.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* LEFT SIDE (RTL second column): Giant Animated "אורן הגולש" Riding the Barrel Wave */}
        <div className="w-full lg:w-[46%] flex items-end justify-center lg:justify-start lg:translate-y-4">
          <HeroOranWaveCanvas reduceMotion={reduceMotion} />
        </div>
      </main>

      {/* 4. Secondary Overlay: Surfboard Rack */}
      {drawer === 'boards' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#FFFDF7] text-slate-900 border-[3px] border-cyan-500 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-sky-950">הגלשנים שלך</h2>
                <p className="text-xs font-bold text-slate-500">
                  {progress.unlockedBoards.length}/{SURFBOARDS.length} פתוחים · רמת גלישה {progress.skillLevel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="סגור גלשנים"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[55vh] overflow-y-auto pl-1">
              {SURFBOARDS.map((b) => {
                const unlocked = progress.unlockedBoards.includes(b.id);
                const selected = progress.selectedBoard === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectBoard(b.id)}
                    className={`w-full flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 border-2 transition-all text-right ${
                      selected
                        ? 'bg-sky-50 border-amber-400 text-slate-950 shadow-sm'
                        : unlocked
                          ? 'bg-white hover:bg-sky-50/70 border-slate-200 text-slate-900 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed opacity-75'
                    }`}
                  >
                    <div className="relative w-24 h-8 shrink-0 flex items-center justify-center">
                      <img
                        src={ORAN_SURFBOARD_SRC}
                        alt={b.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain pointer-events-none"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-black truncate flex items-center gap-1.5">
                        <span>{b.name}</span>
                        {selected && <Check className="w-4 h-4 text-amber-500 shrink-0" />}
                      </div>
                      <div className="text-[11px] font-bold text-slate-600 truncate">
                        {unlocked ? b.subtitle : `נעול · ${b.unlockLabel}`}
                      </div>
                    </div>
                    {!unlocked && <Lock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-black cursor-pointer"
            >
              סגור
            </button>
          </div>
        </div>
      )}

      {/* 5. Secondary Overlay: Leaderboard, High Scores, Level & Coins */}
      {drawer === 'scores' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#FFFDF7] text-slate-900 border-[3px] border-amber-400 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-amber-950 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" aria-hidden="true" />
                שיאים ונתוני גלישה
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="סגור שיאים"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Personal Progress & Coin Exchange Rate */}
            <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-sky-900">
                <span>שחקן: {username} · רמת גלישה {progress.skillLevel}</span>
                <span className="inline-flex items-center gap-1 text-amber-700 font-num">
                  <GameCoinIcon className="w-4 h-4" />
                  {coins.toLocaleString('he-IL')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(['practice', 'normal', 'advanced'] as SurfMode[]).map((m) => (
                  <div key={m} className="rounded-xl bg-white border border-sky-100 px-2 py-2">
                    <div className="text-[10px] font-bold text-slate-500">{SURF_MODES[m].name}</div>
                    <div className="text-sm font-black font-num text-sky-950">
                      {getBestForMode(m).toLocaleString('he-IL')}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>ריצות: {progress.totalRuns} · תרגילים: {progress.totalTricks}</span>
                <span>1 נקודה = 1 מטבע</span>
              </div>
            </div>

            {/* Global Leaderboard */}
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-amber-950">אלופי תופסי הגלים</h3>
              {leaderboard.length === 0 ? (
                <p className="text-sm font-bold text-slate-500 py-5 text-center">
                  היה הראשון להציב שיא בלוח הגולשים!
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={row.uid}
                      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border text-sm ${
                        row.uid === userUid
                          ? 'bg-amber-50 border-amber-300 font-black'
                          : 'bg-white border-slate-200 font-bold'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-num w-6 text-center text-sky-700">#{idx + 1}</span>
                        <span className="truncate" dir="ltr">
                          {row.username}
                        </span>
                      </div>
                      <span className="font-num text-amber-700 flex items-center gap-1">
                        {idx === 0 && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />}
                        {row.bestScore.toLocaleString('he-IL')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 py-2.5 text-sm font-black cursor-pointer"
            >
              סגור
            </button>
          </div>
        </div>
      )}

      {/* 6. Secondary Overlay: Instructions & Controls */}
      {drawer === 'help' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#FFFDF7] text-slate-900 border-[3px] border-sky-500 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-sky-950">איך משחקים בתופסי הגלים?</h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="סגור הוראות"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm font-bold text-slate-700 leading-relaxed">
              <p>
                <strong className="text-sky-900">תנועה ואיזון:</strong> החצים{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-xs">←</kbd>{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-xs">→</kbd> (או A/D) מטים את הגלשן, מאיצים/מאטים ושומרים על שיווי משקל במדרון הגל.
              </p>
              <p>
                <strong className="text-sky-900">קפיצה גדולה:</strong> החזק{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-xs">רווח</kbd> או{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-xs">↑</kbd> כדי להתכופף ולטעון קפיצה, ושחרר בדיוק על פסגת גל עולה כדי לזנק גבוה!
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {SURF_TRICK_ORDER.map((id) => {
                  const tr = SURF_TRICKS[id];
                  return (
                    <div
                      key={id}
                      className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-black text-sky-950">{tr.name}</span>
                      <span className="font-num font-bold text-sky-700">{tr.keyLabel}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 pt-1">
                נחיתה אחרי סיום תרגיל על מדרון מתון מעניקה בונוס <strong>מושלם!</strong> ומגדילה את הקומבו. כל נקודה שתצברו הופכת למטבע GAMEZONE ביחס 1:1!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-black cursor-pointer"
            >
              הבנתי, מוכן לגלים!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
