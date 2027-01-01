import { useState } from 'react';
import {
  ChevronRight,
  Coins,
  HelpCircle,
  Moon,
  Play,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MAX_LIVES,
  ROUND_DURATION_SEC,
  WHOS_THERE_CHARACTERS,
  type WhosThereCharacterType,
  type WhosThereLeaderboardRow,
  type WhosThereProgressData,
} from '../game/whosThere/types';

const FOREST_COVER_URL = '/src/assets/images/whos_there_arcade_cover_1798474452570.jpg';

const CHARACTER_ORDER: WhosThereCharacterType[] = [
  'troll',
  'ghost',
  'hatter',
  'golden_hatter',
  'snow_white',
];

const FIREFLIES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: 5 + ((i * 19.7) % 90),
  top: 12 + ((i * 23.3) % 78),
  size: 4 + (i % 3) * 2.5,
  color:
    i % 3 === 0 ? '#5EEAD4' : i % 3 === 1 ? '#FDE047' : '#C4B5FD',
  duration: 4.2 + (i % 5) * 1.1,
  delay: -((i * 1.13) % 6),
}));

const MUSHROOM_GLOWS = [
  { left: '4.5%', top: '57%', size: 96, color: 'rgba(45, 212, 191, 0.52)', delay: '0s' },
  { left: '5%', top: '72%', size: 120, color: 'rgba(192, 132, 252, 0.45)', delay: '1.1s' },
  { left: '7.5%', top: '83%', size: 148, color: 'rgba(34, 211, 238, 0.55)', delay: '0.5s' },
  { left: '25.5%', top: '61%', size: 84, color: 'rgba(45, 212, 191, 0.48)', delay: '1.9s' },
  { left: '66.5%', top: '68%', size: 126, color: 'rgba(34, 211, 238, 0.55)', delay: '0.8s' },
  { left: '91%', top: '81%', size: 136, color: 'rgba(192, 132, 252, 0.48)', delay: '1.4s' },
  { left: '95%', top: '68%', size: 100, color: 'rgba(45, 212, 191, 0.5)', delay: '2.2s' },
];

const SPOOKY_EYES = [
  { left: '30.5%', top: '44%', color: '#5EEAD4', delay: '0.6s', duration: '6.8s', scale: 0.78 },
  { left: '67.5%', top: '43%', color: '#FDE047', delay: '3.1s', duration: '8.1s', scale: 0.72 },
  { left: '54%', top: '55%', color: '#C4B5FD', delay: '4.6s', duration: '7.3s', scale: 0.56 },
  { left: '89.5%', top: '31%', color: '#86EFAC', delay: '1.8s', duration: '6.5s', scale: 0.62 },
  { left: '11%', top: '51%', color: '#FDA4AF', delay: '5.2s', duration: '7.9s', scale: 0.64 },
];

const WIND_STREAKS = [
  { top: '34%', width: '130px', duration: '11s', delay: '-2s' },
  { top: '56%', width: '170px', duration: '14s', delay: '-8s' },
  { top: '76%', width: '120px', duration: '12.5s', delay: '-5s' },
];

interface WhosThereTitleScreenProps {
  username: string;
  userUid: string;
  coins: number;
  progress: WhosThereProgressData;
  leaderboard: WhosThereLeaderboardRow[];
  muted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onClose: () => void;
}

/**
 * Custom spooky-enchanted Hebrew SVG game logo floating beneath the crescent moon.
 */
function WhosThereLogo() {
  return (
    <div className="gz-forest-logo relative flex flex-col items-center select-none pointer-events-none">
      {/* Mysterious halo behind the lettering */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -m-6 rounded-full blur-2xl opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(94,234,212,0.36) 0%, rgba(168,85,247,0.28) 45%, rgba(15,23,42,0) 74%)',
        }}
      />
      <svg
        viewBox="0 0 600 185"
        className="relative w-[min(90vw,520px)] lg:w-[500px] xl:w-[560px] h-auto overflow-visible"
        role="img"
        aria-label="מי שם?!"
      >
        <defs>
          <linearGradient id="gzWtTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="38%" stopColor="#6EE7B7" />
            <stop offset="76%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
          <linearGradient id="gzWtVineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4C1D95" />
            <stop offset="50%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#581C87" />
          </linearGradient>
          <filter id="gzWtShadow" x="-18%" y="-20%" width="136%" height="150%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#090418" floodOpacity="0.82" />
          </filter>
        </defs>

        <g filter="url(#gzWtShadow)">
          {/* Twisting enchanted vine flourish under the logo */}
          <path
            d="M84 148 Q195 126 300 144 T516 140"
            fill="none"
            stroke="#090418"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M84 148 Q195 126 300 144 T516 140"
            fill="none"
            stroke="url(#gzWtVineGrad)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Small glowing leaves along the vine */}
          <ellipse cx="148" cy="144" rx="11" ry="5" transform="rotate(-24 148 144)" fill="#2DD4BF" stroke="#090418" strokeWidth="2.5" />
          <ellipse cx="446" cy="141" rx="11" ry="5" transform="rotate(20 446 141)" fill="#A78BFA" stroke="#090418" strokeWidth="2.5" />

          {/* Tiny glowing sparkles framing the question/exclamation mark */}
          <path
            d="M112 36 l4 12 l12 4 l-12 4 l-4 12 l-4 -12 l-12 -4 l12 -4 z"
            fill="#FDE047"
            stroke="#090418"
            strokeWidth="2.5"
          />
          <circle cx="496" cy="40" r="6" fill="#5EEAD4" stroke="#090418" strokeWidth="2.5" />
          <circle cx="518" cy="60" r="4" fill="#C4B5FD" stroke="#090418" strokeWidth="2" />

          {/* Extruded deep purple-black backing */}
          <text
            x="300"
            y="122"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="118"
            fontWeight="900"
            fill="#120526"
            stroke="#120526"
            strokeWidth="26"
            strokeLinejoin="round"
            transform="translate(0, 10)"
          >
            מי שם?!
          </text>

          {/* Inked bright outer contour */}
          <text
            x="300"
            y="122"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="118"
            fontWeight="900"
            fill="#FFFFFF"
            stroke="#140729"
            strokeWidth="19"
            strokeLinejoin="round"
          >
            מי שם?!
          </text>

          {/* Main luminous haunted-forest gradient lettering */}
          <text
            x="300"
            y="122"
            textAnchor="middle"
            direction="rtl"
            fontFamily="'Secular One', 'Rubik', sans-serif"
            fontSize="118"
            fontWeight="900"
            fill="url(#gzWtTextGrad)"
          >
            מי שם?!
          </text>
        </g>
      </svg>
    </div>
  );
}

/**
 * Animated peeking character tucked inside an exact illustrated tree hollow / burrow.
 * Uses strictly the ORIGINAL uploaded sprite artwork with zero modification.
 */
function PeekingHollowCharacter({
  type,
  leftPct,
  topPct,
  widthPct,
  heightPct,
  clipShape,
  glowColor,
  delaySec,
  durationSec,
  isFloatingGhost = false,
}: {
  type: WhosThereCharacterType;
  leftPct: string;
  topPct: string;
  widthPct: string;
  heightPct: string;
  clipShape?: string;
  glowColor: string;
  delaySec: number;
  durationSec: number;
  isFloatingGhost?: boolean;
}) {
  const char = WHOS_THERE_CHARACTERS[type];
  return (
    <div
      className="pointer-events-auto group hidden md:flex items-end justify-center absolute -translate-x-1/2 -translate-y-1/2"
      style={{
        left: leftPct,
        top: topPct,
        width: widthPct,
        height: heightPct,
        clipPath: clipShape,
      }}
      title={`${char.label} · ${char.shortRule}`}
    >
      {/* Ambient rim aura matching each character */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full blur-xl opacity-55 transition-opacity duration-200 group-hover:opacity-90"
        style={{ background: glowColor }}
      />
      <img
        src={char.spriteUrl}
        alt={char.label}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`${
          isFloatingGhost ? 'gz-forest-ghost' : 'gz-forest-peek'
        } relative max-h-full max-w-full object-contain select-none drop-shadow-[0_6px_14px_rgba(4,2,14,0.85)] transition-transform duration-200 group-hover:scale-110`}
        style={{
          animationDelay: `${delaySec}s`,
          animationDuration: `${durationSec}s`,
        }}
      />
    </div>
  );
}

export function WhosThereTitleScreen({
  username,
  userUid,
  coins,
  progress,
  leaderboard,
  muted,
  onToggleMute,
  onStart,
  onClose,
}: WhosThereTitleScreenProps) {
  const [drawer, setDrawer] = useState<'none' | 'chars' | 'scores'>('none');

  return (
    <div className="fixed inset-0 z-30 bg-[#060614] overflow-hidden select-none">
      {/* 1. Full-Bleed Aspect-Locked 16:9 Living Forest Stage */}
      <div
        aria-label="יער הלחישות הלילי עם חורי עצים ודמויות מציצות"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden"
        style={{
          width: 'max(100vw, 177.78vh)',
          height: 'max(100vh, 56.25vw)',
        }}
      >
        <img
          src={FOREST_COVER_URL}
          alt="יער הלחישות המסתורי בלילה"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Pulsing bioluminescent mushroom glow halos aligned to the painted clusters */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {MUSHROOM_GLOWS.map((m, i) => (
            <span
              key={i}
              className="gz-forest-mushroom-glow absolute rounded-full blur-2xl -translate-x-1/2 -translate-y-1/2"
              style={{
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                background: m.color,
                animationDelay: m.delay,
              }}
            />
          ))}
        </div>

        {/* Gentle swaying hanging mossy vine / leaf silhouettes from the upper canopy */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[28%] flex justify-between px-[16%] opacity-55">
          <div className="gz-forest-sway w-24 h-24 rounded-b-full bg-gradient-to-b from-[#070B1A] to-transparent" style={{ animationDelay: '-1.2s' }} />
          <div className="gz-forest-sway w-20 h-20 rounded-b-full bg-gradient-to-b from-[#09061D] to-transparent" style={{ animationDelay: '-3.8s' }} />
        </div>

        {/* Mysterious blinking glowing eyes hiding inside the dark woods */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {SPOOKY_EYES.map((e, i) => (
            <div
              key={i}
              className="gz-forest-eyes absolute flex items-center gap-2 -translate-x-1/2 -translate-y-1/2"
              style={{
                left: e.left,
                top: e.top,
                animationDelay: e.delay,
                animationDuration: e.duration,
                transform: `translate(-50%, -50%) scale(${e.scale})`,
              }}
            >
              <span
                className="w-3.5 h-2 rounded-full shadow-lg"
                style={{ background: e.color, boxShadow: `0 0 12px ${e.color}` }}
              />
              <span
                className="w-3.5 h-2 rounded-full shadow-lg"
                style={{ background: e.color, boxShadow: `0 0 12px ${e.color}` }}
              />
            </div>
          ))}
        </div>

        {/* 5 ORIGINAL UPLOADED CHARACTERS peeking out of the exact tree hollows & mist */}
        {/* Upper-left hollow: Mad Hatter */}
        <PeekingHollowCharacter
          type="hatter"
          leftPct="15.8%"
          topPct="38.2%"
          widthPct="8.2%"
          heightPct="16.5%"
          clipShape="ellipse(48% 50% at 50% 50%)"
          glowColor="rgba(244, 63, 94, 0.38)"
          delaySec={-0.8}
          durationSec={6.4}
        />

        {/* Upper-right big hollow: Golden Mad Hatter */}
        <PeekingHollowCharacter
          type="golden_hatter"
          leftPct="84.6%"
          topPct="42.5%"
          widthPct="8.8%"
          heightPct="17.8%"
          clipShape="ellipse(48% 50% at 50% 50%)"
          glowColor="rgba(250, 204, 21, 0.48)"
          delaySec={-2.6}
          durationSec={7.1}
        />

        {/* Lower-left mossy root burrow: Troll */}
        <PeekingHollowCharacter
          type="troll"
          leftPct="19.8%"
          topPct="73.2%"
          widthPct="10.2%"
          heightPct="18.2%"
          clipShape="ellipse(50% 50% at 50% 50%)"
          glowColor="rgba(74, 222, 128, 0.42)"
          delaySec={-1.9}
          durationSec={5.8}
        />

        {/* Lower-right mossy root burrow: Snow White */}
        <PeekingHollowCharacter
          type="snow_white"
          leftPct="80.2%"
          topPct="77.2%"
          widthPct="10.4%"
          heightPct="18.8%"
          clipShape="ellipse(50% 50% at 50% 50%)"
          glowColor="rgba(251, 113, 133, 0.32)"
          delaySec={-3.7}
          durationSec={6.9}
        />

        {/* Floating through the swirling blue-purple mist: Ghost */}
        <PeekingHollowCharacter
          type="ghost"
          leftPct="34.5%"
          topPct="53%"
          widthPct="8.4%"
          heightPct="16.5%"
          glowColor="rgba(56, 189, 248, 0.5)"
          delaySec={-0.4}
          durationSec={5.6}
          isFloatingGhost
        />

        {/* Layered animated rolling forest mist */}
        <div
          aria-hidden="true"
          className="gz-forest-mist-a pointer-events-none absolute -bottom-10 -left-[12%] w-[124%] h-[36%]"
          style={{
            background:
              'radial-gradient(ellipse 60% 70% at 28% 85%, rgba(139,92,246,0.34), transparent 72%), radial-gradient(ellipse 55% 65% at 72% 90%, rgba(45,212,191,0.3), transparent 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="gz-forest-mist-b pointer-events-none absolute bottom-0 -left-[10%] w-[120%] h-[28%]"
          style={{
            background:
              'radial-gradient(ellipse 50% 75% at 50% 100%, rgba(167,139,250,0.28), transparent 74%), radial-gradient(ellipse 40% 60% at 15% 95%, rgba(56,189,248,0.26), transparent 72%)',
          }}
        />

        {/* Subtle wind streaks gliding past the trees */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {WIND_STREAKS.map((w, i) => (
            <span
              key={i}
              className="gz-forest-wind absolute left-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-cyan-200/45 to-transparent"
              style={{
                top: w.top,
                width: w.width,
                animationDuration: w.duration,
                animationDelay: w.delay,
              }}
            />
          ))}
        </div>

        {/* Glowing floating fireflies */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {FIREFLIES.map((f) => (
            <span
              key={f.id}
              className="gz-forest-firefly absolute rounded-full"
              style={{
                left: `${f.left}%`,
                top: `${f.top}%`,
                width: f.size,
                height: f.size,
                background: f.color,
                boxShadow: `0 0 ${f.size * 2.4}px ${f.color}`,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Soft cinematic vignette framing the outer edges for crisp legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,rgba(8,6,26,0.08)_0%,rgba(6,5,18,0.55)_100%)]"
      />

      {/* 2. Quiet Top Utility Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3.5 sm:pt-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0D0A24]/82 hover:bg-[#1A133D]/95 text-slate-100 border-2 border-violet-300/45 px-3.5 py-2 text-xs sm:text-sm font-black shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
        >
          <ChevronRight className="w-4 h-4 text-cyan-300" aria-hidden="true" />
          חזרה ליער
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quiet secondary coin & best score readout */}
          <div className="hidden md:flex items-center gap-2 text-xs font-extrabold text-slate-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ml-2 tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {coins.toLocaleString('he-IL')}
            </span>
            <span className="text-white/40" aria-hidden="true">·</span>
            <span className="text-cyan-200">שיא {progress.bestScore.toLocaleString('he-IL')}</span>
          </div>

          <button
            type="button"
            onClick={() => setDrawer('chars')}
            aria-label="הדמויות והחוקים"
            title="הדמויות והחוקים"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0D0A24]/78 hover:bg-[#1A133D]/95 text-slate-100 border-2 border-violet-300/40 px-2.5 sm:px-3 py-2 text-xs font-black shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            <span className="hidden sm:inline">הדמויות</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawer('scores')}
            aria-label="שיאים ודירוג"
            title="שיאים ודירוג"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0D0A24]/78 hover:bg-[#1A133D]/95 text-slate-100 border-2 border-violet-300/40 px-2.5 sm:px-3 py-2 text-xs font-black shadow-md active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">שיאים</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'הפעל צליל' : 'השתק צליל'}
            title={muted ? 'הפעל צליל' : 'השתק צליל'}
            className="w-10 h-10 rounded-2xl bg-[#0D0A24]/78 hover:bg-[#1A133D]/95 text-slate-100 border-2 border-violet-300/40 flex items-center justify-center shadow-md active:scale-95 transition-all cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        </div>
      </header>

      {/* 3. Centered Moonlit Focal Zone: Logo + Play CTA + Single Classic Mode Plaque */}
      <main className="relative z-10 h-[calc(100%-68px)] flex flex-col items-center justify-center px-4 pb-6 sm:pb-10 gap-5 sm:gap-6">
        <WhosThereLogo />

        {/* Dominant Lantern-Glowing Arcade Start Button */}
        <button
          type="button"
          onClick={onStart}
          className="gz-forest-play group relative inline-flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-b from-[#FFE680] via-[#F59E0B] to-[#C2410C] hover:brightness-110 text-white border-[4px] border-[#FEF3C7] px-8 sm:px-12 py-4 text-xl sm:text-2xl md:text-3xl font-black tracking-tight shadow-[0_8px_0_#7C2D12,0_18px_38px_rgba(0,0,0,0.65)] hover:scale-105 hover:-translate-y-1 active:scale-[0.98] active:translate-y-1.5 active:shadow-[0_2px_0_#7C2D12] transition-all duration-150 cursor-pointer whitespace-nowrap"
        >
          {/* Glossy top sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 top-1.5 h-[36%] rounded-full bg-gradient-to-b from-white/55 to-transparent"
          />
          <span className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1C0A2E] text-amber-300 border-2 border-amber-200/80 shadow-inner">
            <Play className="w-5 h-5 fill-current -mr-0.5" aria-hidden="true" />
          </span>
          <span
            className="relative"
            style={{ textShadow: '0 3px 0 rgba(92, 24, 6, 0.82)' }}
          >
            בואו נראה מי שם...
          </span>
        </button>

        {/* Classic Mode Graphic Plaque (honoring the existing single official arcade mode) */}
        <div
          className="relative inline-flex items-center gap-3 rounded-2xl bg-[#0E0A26]/82 backdrop-blur-sm border-2 border-cyan-300/60 ring-2 ring-violet-500/35 px-5 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
          title="מצב המשחק הרשמי של יער הלחישות"
        >
          <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-b from-indigo-500/50 to-teal-600/50 border border-cyan-200/50 text-cyan-200 shrink-0">
            <Moon className="w-4 h-4 fill-cyan-200/40" aria-hidden="true" />
          </span>
          <div className="text-right leading-tight">
            <div className="text-sm font-black text-amber-100 whitespace-nowrap">
              מצב קלאסי · יער הלחישות
            </div>
            <div className="text-[11px] font-bold text-cyan-200/90 tabular-nums whitespace-nowrap">
              {ROUND_DURATION_SEC} שניות · {MAX_LIVES} חיים · 1 נק׳ = 1 מטבע
            </div>
          </div>
        </div>

        {/* Mobile-only peeking lineup so all 5 original characters remain visible on narrow portrait phones */}
        <div className="md:hidden w-full max-w-sm flex items-end justify-center gap-1 pt-2">
          {CHARACTER_ORDER.map((k, idx) => {
            const c = WHOS_THERE_CHARACTERS[k];
            return (
              <div key={k} className="flex-1 flex flex-col items-center">
                <img
                  src={c.spriteUrl}
                  alt={c.label}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="gz-forest-peek h-16 w-auto object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]"
                  style={{
                    animationDelay: `${idx * -0.9}s`,
                    animationDuration: `${5.2 + (idx % 3) * 0.7}s`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </main>

      {/* 4. Secondary Overlay: All 5 Characters & Exact Existing Game Rules */}
      {drawer === 'chars' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/72 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-3xl bg-[#0F0B26] text-slate-100 border-[3px] border-cyan-400/70 shadow-[0_24px_70px_rgba(0,0,0,0.8)] p-5 sm:p-6 space-y-4 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-amber-200">הדמויות והחוקים</h2>
                <p className="text-xs font-bold text-slate-300 mt-0.5">
                  תפוס את הטובים, עצור את הכובענים לפני שיפגעו בך, ואל תלחץ על שלגיה!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="סגור חוקים"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {CHARACTER_ORDER.map((key) => {
                const c = WHOS_THERE_CHARACTERS[key];
                const isDanger = key === 'hatter' || key === 'golden_hatter';
                const isStop = key === 'snow_white';
                return (
                  <div
                    key={key}
                    className={`flex flex-col items-center text-center rounded-2xl p-3 border-2 ${
                      key === 'golden_hatter'
                        ? 'bg-amber-950/45 border-amber-400/60'
                        : isDanger
                          ? 'bg-rose-950/40 border-rose-400/50'
                          : isStop
                            ? 'bg-orange-950/35 border-rose-300/45'
                            : 'bg-slate-900/75 border-cyan-400/25'
                    }`}
                  >
                    <div className="w-20 h-24 flex items-end justify-center">
                      <img
                        src={c.spriteUrl}
                        alt={c.label}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]"
                      />
                    </div>
                    <div className="mt-2 text-xs font-black text-white leading-tight">
                      {c.label}
                    </div>
                    <div
                      className={`mt-1 text-[11px] font-bold leading-snug ${
                        key === 'golden_hatter'
                          ? 'text-amber-300'
                          : isDanger || isStop
                            ? 'text-rose-200'
                            : key === 'ghost'
                              ? 'text-cyan-200'
                              : 'text-emerald-200'
                      }`}
                    >
                      {c.shortRule}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 py-2.5 text-sm font-black cursor-pointer"
            >
              הבנתי, מוכן להיכנס ליער!
            </button>
          </div>
        </div>
      )}

      {/* 5. Secondary Overlay: Leaderboard & Personal Stats */}
      {drawer === 'scores' && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/72 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0F0B26] text-slate-100 border-[3px] border-amber-400/80 shadow-[0_24px_70px_rgba(0,0,0,0.8)] p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h2 className="text-xl font-black text-amber-200 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
                שיאי יער הלחישות
              </h2>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="סגור שיאים"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2 text-xs font-bold tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">שחקן: {username}</span>
                <span className="text-amber-300 inline-flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  {coins.toLocaleString('he-IL')} מטבעות
                </span>
              </div>
              <div className="flex items-center justify-between text-cyan-200">
                <span>שיא אישי: {progress.bestScore.toLocaleString('he-IL')}</span>
                <span>משחקים: {progress.totalRuns} · תפיסות: {progress.totalCaught}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {leaderboard.length === 0 ? (
                <p className="text-sm font-bold text-slate-400 py-5 text-center">
                  היה הראשון להציב שיא בלוח היער!
                </p>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.uid}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border text-sm ${
                      row.uid === userUid
                        ? 'bg-amber-500/20 border-amber-400/50 font-black text-amber-100'
                        : 'bg-white/5 border-white/10 font-bold text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-num w-6 text-center text-cyan-300">#{idx + 1}</span>
                      <span className="truncate" dir="ltr">
                        {row.username}
                      </span>
                    </div>
                    <span className="font-num text-amber-300 inline-flex items-center gap-1">
                      {idx === 0 && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />}
                      {row.bestScore.toLocaleString('he-IL')}
                    </span>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 py-2.5 text-sm font-black cursor-pointer"
            >
              סגור
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
