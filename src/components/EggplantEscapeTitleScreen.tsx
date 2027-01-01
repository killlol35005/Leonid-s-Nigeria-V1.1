import { useEffect, useState } from 'react';
import {
  HelpCircle,
  Play,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import titleTempleBg from '../assets/images/eggplant_temple_interior_1798498068252.jpg';
import titleCrownBadge from '../assets/images/eggplant_title_crown_badge_1798553382320.jpg';
import {
  ELAD_PORTRAIT_SRC,
  OFIR_PORTRAIT_SRC,
  type EggplantProgressData,
  type EggplantScreenState,
} from '../game/eggplantEscape/types';
import { TempleCoinArt, TempleCrystalArt } from './EggplantEscapeArt';

interface EggplantEscapeTitleScreenProps {
  coins: number;
  progress: EggplantProgressData;
  claimableMissionsCount: number;
  muted: boolean;
  loading: boolean;
  busyStart: boolean;
  reduceMotion?: boolean;
  onStart: () => void;
  onOpenMenu: (screen: EggplantScreenState) => void;
  onToggleMute: () => void;
  onExit: () => void;
}

const ELAD_COMIC_LINES = [
  'אופיר!! תחזיר את החציל!',
  'עצור בשם החצילים!',
  'הכתר שלי מתעצבן!',
  'מאבטח, סגור ת׳שער!',
];

const OFIR_COMIC_LINES = [
  'תפוס אותי אם תוכל!',
  'הלוואה קצרה וגמרנו!',
  'רק לקחתי לבדוק משקל!',
  'נפגש ביציאה מהמקדש!',
];

// Pixel-aligned flames matching the painted torches & braziers of the original Ancient Eggplant Temple interior
const TEMPLE_FLAMES = [
  { id: 'far_l', x: 7.4, y: 27.0, halo: 130, coreW: 28, coreH: 42, delay: '0.1s' },
  { id: 'mid_l', x: 21.8, y: 39.0, halo: 110, coreW: 24, coreH: 36, delay: '0.55s' },
  { id: 'in_l', x: 31.3, y: 45.0, halo: 82, coreW: 18, coreH: 26, delay: '0.9s' },
  { id: 'thr_l', x: 40.9, y: 43.0, halo: 88, coreW: 18, coreH: 26, delay: '0.3s' },
  { id: 'thr_r', x: 58.6, y: 43.0, halo: 88, coreW: 18, coreH: 26, delay: '0.75s' },
  { id: 'in_r', x: 70.0, y: 46.0, halo: 82, coreW: 18, coreH: 26, delay: '0.4s' },
  { id: 'mid_r', x: 78.6, y: 38.0, halo: 110, coreW: 24, coreH: 36, delay: '1.1s' },
  { id: 'far_r', x: 94.3, y: 25.0, halo: 130, coreW: 28, coreH: 42, delay: '0.65s' },
  { id: 'braz_l', x: 34.8, y: 61.0, halo: 135, coreW: 32, coreH: 44, delay: '0.2s' },
  { id: 'braz_r', x: 67.3, y: 61.0, halo: 135, coreW: 32, coreH: 44, delay: '0.85s' },
];

const DUST_MOTES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: 5 + ((i * 15.7) % 90),
  top: 14 + ((i * 19.3) % 72),
  size: 2.5 + (i % 4) * 1.6,
  delay: (i * 0.37) % 5.4,
  duration: 4.1 + (i % 4) * 0.85,
  color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#D8B4FE' : '#5EEAD4',
}));

function getStatueSrc(level: number): string {
  if (level >= 5) return '/assets/eggplant_escape/statue_lv5.png';
  if (level >= 3) return '/assets/eggplant_escape/statue_lv3.png';
  return '/assets/eggplant_escape/statue_lv1.png';
}

interface TempleDockItem {
  id: EggplantScreenState;
  label: string;
  shortLabel?: string;
  emblemSrc: string;
  themeClass: string;
  fxClass: string;
  badgeText?: string;
  badgePulse?: boolean;
}

export function EggplantEscapeTitleScreen({
  coins,
  progress,
  claimableMissionsCount,
  muted,
  loading,
  busyStart,
  reduceMotion = false,
  onStart,
  onOpenMenu,
  onToggleMute,
  onExit,
}: EggplantEscapeTitleScreenProps) {
  const [lineIdx, setLineIdx] = useState(0);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [rumbleKey, setRumbleKey] = useState(0);

  // Rotate humorous Israeli comic quotes between Ofir and King Elad
  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setLineIdx((prev) => (prev + 1) % ELAD_COMIC_LINES.length);
    }, 4100);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  // Subtle periodic temple tremor reacting as if the giant eggplant temple wakes up
  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setRumbleKey((k) => k + 1);
    }, 9500);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const idolSrc = getStatueSrc(progress.statueLevel);
  const anim = (cls: string) => (reduceMotion ? '' : cls);

  const secondaryDockItems: TempleDockItem[] = [
    {
      id: 'prep',
      label: 'הכנה לריצה',
      shortLabel: 'הכנה',
      emblemSrc: '/assets/eggplant_escape/prop_torch.png',
      themeClass: 'ee-theme-prep',
      fxClass: 'ee-fx-flame',
    },
    {
      id: 'shop',
      label: 'חנות ושדרוגים',
      shortLabel: 'חנות',
      emblemSrc: '/assets/eggplant_escape/ui_upg_magnet.png',
      themeClass: 'ee-theme-shop',
      fxClass: 'ee-fx-lift',
    },
    {
      id: 'statue',
      label: 'שדרוג הפסל',
      shortLabel: 'הפסל',
      emblemSrc: idolSrc,
      themeClass: 'ee-theme-statue',
      fxClass: 'ee-fx-lift',
    },
    {
      id: 'missions',
      label: 'משימות',
      emblemSrc: '/assets/eggplant_escape/ui_coin.png',
      themeClass: 'ee-theme-missions',
      fxClass: 'ee-fx-pop',
      badgeText: claimableMissionsCount > 0 ? String(claimableMissionsCount) : undefined,
      badgePulse: claimableMissionsCount > 0,
    },
    {
      id: 'achievements',
      label: 'הישגים',
      emblemSrc: '/assets/eggplant_escape/ui_upg_shield.png',
      themeClass: 'ee-theme-achievements',
      fxClass: 'ee-fx-tilt',
    },
    {
      id: 'characters',
      label: 'דמויות',
      emblemSrc: OFIR_PORTRAIT_SRC,
      themeClass: 'ee-theme-characters',
      fxClass: 'ee-fx-pop',
    },
    {
      id: 'treasures',
      label: 'אוסף',
      emblemSrc: '/assets/eggplant_escape/ui_chest_secret.png',
      themeClass: 'ee-theme-treasures',
      fxClass: 'ee-fx-chest',
    },
  ];

  const triggerRumble = () => {
    if (reduceMotion) return;
    setRumbleKey((k) => k + 1);
  };

  return (
    <div
      dir="rtl"
      className="ee-temple-scope relative h-full w-full overflow-hidden select-none bg-[#12041E]"
    >
      {/* Shakeable poster wrapper — reacts when the temple rumbles */}
      <div
        key={rumbleKey}
        className={`relative h-full w-full ${rumbleKey > 0 ? anim('gz-ee-temple-rumble') : ''}`}
      >
        {/* ================= LAYER 1: Original Ancient Eggplant Temple Interior Background ================= */}
        <img
          src={titleTempleBg}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center ${anim('gz-ee-cam-breathe')}`}
        />

        {/* Shifting dramatic lighting: royal violet-gold halo over the throne + gothic window rays */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${anim('gz-aura-pulse')}`}
          style={{
            background:
              'radial-gradient(ellipse 34% 44% at 50% 43%, rgba(192, 132, 252, 0.30) 0%, rgba(250, 204, 21, 0.14) 45%, transparent 74%)',
            animationDuration: '3.6s',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, transparent 22%, rgba(216, 180, 254, 0.12) 38%, rgba(254, 240, 138, 0.10) 46%, transparent 62%)',
          }}
        />

        {/* Framing vignette — keeps sky readable for the title and stairs grounded */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16, 4, 28, 0.56) 0%, rgba(16, 4, 28, 0.06) 24%, rgba(16, 4, 28, 0.05) 66%, rgba(14, 3, 24, 0.88) 100%)',
          }}
        />

        {/* ================= LAYER 2: Six Pixel-Aligned Flickering Temple Flames ================= */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {TEMPLE_FLAMES.map((f) => (
            <div key={f.id}>
              <div
                className={`absolute rounded-full ${anim('gz-ee-flame-halo')}`}
                style={{
                  left: `${f.x}%`,
                  top: `${f.y}%`,
                  width: `${f.halo}px`,
                  height: `${f.halo}px`,
                  animationDelay: f.delay,
                  background:
                    'radial-gradient(circle, rgba(253, 224, 71, 0.78) 0%, rgba(249, 115, 22, 0.38) 40%, rgba(249, 115, 22, 0) 74%)',
                }}
              />
              <div
                className={`absolute rounded-full ${anim('gz-ee-flame-core')}`}
                style={{
                  left: `${f.x}%`,
                  top: `${f.y - 1.2}%`,
                  width: `${f.coreW}px`,
                  height: `${f.coreH}px`,
                  animationDelay: f.delay,
                  background:
                    'radial-gradient(ellipse at 50% 68%, #FFFBEB 0%, #FDE047 36%, rgba(249, 115, 22, 0.38) 74%, transparent 100%)',
                }}
              />
            </div>
          ))}
        </div>

        {/* ================= LAYER 3: Creeping Mystical Purple & Teal Fog Banks ================= */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] overflow-hidden">
          <div
            className={`absolute inset-x-[-10%] bottom-[12%] h-40 rounded-full blur-2xl ${anim('gz-ee-fog-drift')}`}
            style={{
              background:
                'radial-gradient(ellipse 65% 70% at 32% 60%, rgba(168, 85, 247, 0.42) 0%, rgba(88, 28, 135, 0.14) 55%, transparent 80%)',
            }}
          />
          <div
            className={`absolute inset-x-[-10%] bottom-[6%] h-44 rounded-full blur-2xl ${anim('gz-ee-fog-drift-rev')}`}
            style={{
              background:
                'radial-gradient(ellipse 60% 70% at 72% 65%, rgba(45, 212, 191, 0.32) 0%, rgba(88, 28, 135, 0.16) 58%, transparent 82%)',
            }}
          />
        </div>

        {/* ================= LAYER 4: Drifting Golden & Purple Dust Motes ================= */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {DUST_MOTES.map((mote) => (
            <span
              key={mote.id}
              className={`absolute rounded-full ${anim('gz-ee-mote')}`}
              style={{
                left: `${mote.left}%`,
                top: `${mote.top}%`,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                backgroundColor: mote.color,
                boxShadow: `0 0 ${mote.size * 2.8}px ${mote.color}`,
                animationDelay: `${mote.delay}s`,
                animationDuration: `${mote.duration}s`,
                opacity: reduceMotion ? 0.45 : undefined,
              }}
            />
          ))}
        </div>

        {/* ================= LAYER 5: Full-Viewport Poster UI & Story Characters ================= */}
        <div className="relative z-10 flex h-full flex-col justify-between p-2.5 sm:p-4">
          {/* -------- TOP BAR: Sculpted Jewel-Socketed Adventure HUD Gauges & Utility Medallions -------- */}
          <div className="flex items-start justify-between gap-2">
            {/* Non-interactive Player Progress HUD Gauges (Coins · Crystals · Statue Level · Best Score) */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Coins Gauge */}
              <div
                aria-label={`מטבעות: ${coins.toLocaleString('he-IL')}`}
                className="ee-hud-gauge ee-hud-coins h-10 sm:h-11 pr-1.5 pl-3 gap-2"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute top-0.5 left-0.5 opacity-80" />
                <span className="ee-hud-socket h-8 w-8 sm:h-9 sm:w-9 -my-1 rounded-full">
                  <TempleCoinArt className="h-6 w-6 sm:h-7 sm:w-7" />
                </span>
                <div className="flex flex-col leading-none">
                  <span className="text-[9px] font-extrabold text-[#FDE68A]/80 tracking-wide whitespace-nowrap">
                    מטבעות
                  </span>
                  <span className="text-sm sm:text-[15px] font-black text-[#FEF08A] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                    {coins.toLocaleString('he-IL')}
                  </span>
                </div>
              </div>

              {/* Crystals Gauge */}
              <div
                aria-label={`יהלומים: ${progress.crystals.toLocaleString('he-IL')}`}
                className="ee-hud-gauge ee-hud-crystals h-10 sm:h-11 pr-1.5 pl-3 gap-2"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute top-0.5 left-0.5 opacity-80" />
                <span className="ee-hud-socket h-8 w-8 sm:h-9 sm:w-9 -my-1 rounded-[9px] rotate-45">
                  <TempleCrystalArt className="h-5 w-5 sm:h-6 sm:w-6 -rotate-45" />
                </span>
                <div className="flex flex-col leading-none mr-0.5">
                  <span className="text-[9px] font-extrabold text-[#E9D5FF]/80 tracking-wide whitespace-nowrap">
                    יהלומים
                  </span>
                  <span className="text-sm sm:text-[15px] font-black text-[#F5D0FE] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                    {progress.crystals.toLocaleString('he-IL')}
                  </span>
                </div>
              </div>

              {/* Statue Level Reliquary Gauge with 5-pip carved progression bar */}
              <div
                aria-label={`רמת פסל: ${progress.statueLevel} מתוך 5`}
                className="ee-hud-gauge ee-hud-statue h-10 sm:h-11 pr-1.5 pl-3 gap-2"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute top-0.5 left-0.5 opacity-80" />
                <span className="ee-hud-socket h-8 w-8 sm:h-9 sm:w-9 -my-1 rounded-xl">
                  <img
                    src={idolSrc}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 sm:h-7 sm:w-7 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                  />
                </span>
                <div className="flex flex-col leading-none gap-0.5">
                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[9px] font-extrabold text-[#FDE68A]/85">רמת פסל</span>
                    <span className="text-xs sm:text-sm font-black text-[#FEF08A] tabular-nums drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                      {progress.statueLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-[3px]" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <span
                        key={lvl}
                        className={`h-[5px] w-2.5 sm:w-3 rounded-[2px] border transition-colors ${
                          lvl <= progress.statueLevel
                            ? 'border-[#FFFBEB]/85 bg-gradient-to-b from-[#FEF08A] to-[#D97706] shadow-[0_0_5px_rgba(250,204,21,0.75)]'
                            : 'border-[#FACC15]/25 bg-[#12041E]/85'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Best Score Trophy Crest Gauge */}
              <div
                aria-label={`שיא אישי: ${progress.bestScore.toLocaleString('he-IL')}`}
                className="ee-hud-gauge ee-hud-score h-10 sm:h-11 pr-1.5 pl-3 gap-2"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute top-0.5 left-0.5 opacity-80" />
                <span className="ee-hud-socket h-8 w-8 sm:h-9 sm:w-9 -my-1 rounded-full">
                  <Trophy
                    className="h-4 w-4 sm:h-5 sm:w-5 text-[#FDE047] drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.8)]"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                </span>
                <div className="flex flex-col leading-none">
                  <span className="text-[9px] font-extrabold text-[#99F6E4]/90 tracking-wide whitespace-nowrap">
                    שיא
                  </span>
                  <span className="text-sm sm:text-[15px] font-black text-[#FEF08A] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                    {progress.bestScore.toLocaleString('he-IL')}
                  </span>
                </div>
              </div>
            </div>

            {/* Sound & Exit Carved Bronze Medallions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label={muted ? 'הפעל צליל' : 'השתק צליל'}
                onClick={onToggleMute}
                className="ee-hud-medallion relative flex h-10 w-10 items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <button
                type="button"
                aria-label="חזרה למקדש"
                onClick={onExit}
                className="ee-hud-medallion relative inline-flex h-10 items-center gap-1.5 px-3 text-xs font-black cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                <X className="h-4 w-4 text-[#FDE047]" strokeWidth={2.7} />
                <span>יציאה</span>
              </button>
            </div>
          </div>

          {/* -------- UPPER-CENTER: Carved Ancient Stone & Eggplant Title Crest -------- */}
          <div className={`mx-auto flex flex-col items-center text-center mt-0.5 ${anim('gz-ee-logo-float')}`}>
            <button
              type="button"
              onClick={triggerRumble}
              title="לחץ להרעיד את מקדש החצילים!"
              className="group relative flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] rounded-3xl"
            >
              {/* Royal Eggplant Crown Crest Medallion */}
              <div className="relative z-10 -mb-5 h-14 w-14 sm:h-18 sm:w-18 overflow-hidden rounded-full border-[3px] border-[#FEF08A] bg-[#160524] shadow-[0_0_26px_rgba(250,204,21,0.72),0_8px_18px_rgba(0,0,0,0.72)] transition-transform group-hover:scale-105">
                <img
                  src={titleCrownBadge}
                  alt="סמל מקדש החצילים"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-[1.15] object-cover"
                />
              </div>

              {/* Chiseled Temple Stone & Hammered Gold Title Slab */}
              <div
                className="relative rounded-[24px] border-[3px] border-[#EAB308] px-6 pt-6 pb-2.5 sm:px-10 sm:pt-7 sm:pb-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.76),inset_0_2px_0_rgba(255,248,200,0.45),inset_0_-5px_0_rgba(14,4,24,0.78)]"
                style={{
                  background:
                    'linear-gradient(180deg, #523063 0%, #341747 46%, #1D0A2B 100%)',
                }}
              >
                {/* Chiseled stone crack accent & mossy gold rivets */}
                <span aria-hidden="true" className="absolute right-3 top-2.5 h-2.5 w-2.5 rounded-full border border-[#451A03] bg-[#FDE047] shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                <span aria-hidden="true" className="absolute left-3 top-2.5 h-2.5 w-2.5 rounded-full border border-[#451A03] bg-[#FDE047] shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                <span aria-hidden="true" className="absolute right-3 bottom-2.5 h-2.5 w-2.5 rounded-full border border-[#451A03] bg-[#FDE047] shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                <span aria-hidden="true" className="absolute left-3 bottom-2.5 h-2.5 w-2.5 rounded-full border border-[#451A03] bg-[#FDE047] shadow-[0_1px_3px_rgba(0,0,0,0.85)]" />
                {/* Vine/moss leaf corner tufts */}
                <span aria-hidden="true" className="pointer-events-none absolute -top-1.5 right-10 h-3 w-8 rounded-full bg-[#15803D]/85 border border-[#4ADE80]/40 -rotate-6 blur-[0.3px]" />
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 left-12 h-2.5 w-7 rounded-full bg-[#166534]/85 border border-[#4ADE80]/35 rotate-6 blur-[0.3px]" />

                <p className="text-[11px] sm:text-xs font-black tracking-wide text-[#E9D5FF] drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
                  אינדיאנה אופיר ג׳ונסון נגד מלך החצילים!
                </p>
                <h1
                  className="font-display text-[28px] sm:text-[42px] lg:text-[48px] font-black leading-[1.05] text-transparent bg-clip-text bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#C27803] whitespace-nowrap mt-0.5"
                  style={{
                    filter:
                      'drop-shadow(0 3px 0 #2E0947) drop-shadow(0 6px 0 #160424) drop-shadow(0 10px 18px rgba(0,0,0,0.82))',
                  }}
                >
                  הבריחה ממקדש החצילים
                </h1>
              </div>
            </button>
          </div>

          {/* -------- CENTERPIECE: Real Characters Integrated Into the Temple Stairs -------- */}
          <div className="relative mx-auto flex w-full max-w-5xl flex-1 items-end justify-center min-h-[175px] sm:min-h-[245px] pb-1 sm:pb-2">
            <div className="relative h-full w-full flex items-end justify-center">
              {/* ===== BACKGROUND ON STAIRS: KING ELAD LOOMING MENACINGLY BEHIND OFIR ===== */}
              <div
                className="relative -mr-10 sm:-mr-16 md:-mr-20 mb-7 sm:mb-10 flex flex-col items-center z-10"
              >
                {/* King Elad Shout Bubble */}
                <div
                  className={`mb-1 relative rounded-2xl border-2 border-[#FDE047] bg-gradient-to-b from-[#581C87] to-[#2B094A] px-3 py-1 text-[11px] sm:text-xs font-black text-[#FEF08A] shadow-[0_6px_18px_rgba(0,0,0,0.62)] whitespace-nowrap ${anim('gz-ee-speech-pop')}`}
                  style={{ animationDelay: '0.55s' }}
                >
                  {ELAD_COMIC_LINES[lineIdx]}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-6 h-3 w-3 rotate-45 border-b-2 border-l-2 border-[#FDE047] bg-[#2B094A]"
                  />
                </div>

                <div className={`relative flex items-end justify-center ${anim('gz-ee-elad-chase')}`}>
                  {/* Dramatic purple-gold temple aura behind King Elad */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 h-44 w-44 sm:h-60 sm:w-60 rounded-full opacity-70"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(192, 132, 252, 0.72) 0%, rgba(126, 34, 206, 0.28) 48%, transparent 74%)',
                    }}
                  />

                  {/* Original King Elad Asset — untouched proportions, shaded softly into the temple night */}
                  <div className="relative z-10">
                    <img
                      src={ELAD_PORTRAIT_SRC}
                      alt="מלך החצילים אלעד"
                      draggable={false}
                      className="h-36 sm:h-48 md:h-56 lg:h-64 w-auto object-contain brightness-[0.94] contrast-[1.06] saturate-[1.08] drop-shadow-[0_14px_26px_rgba(12,2,26,0.78)]"
                    />
                    {/* Menacing hilarious glowing purple-gold eye glints behind King Elad's real glasses */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute rounded-full ${anim('gz-ee-eye-pulse')}`}
                      style={{
                        left: '37.8%',
                        top: '24.8%',
                        width: '13%',
                        height: '6%',
                        background:
                          'radial-gradient(circle, rgba(254, 240, 138, 0.95) 0%, rgba(192, 132, 252, 0.8) 46%, transparent 78%)',
                        mixBlendMode: 'screen',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute rounded-full ${anim('gz-ee-eye-pulse')}`}
                      style={{
                        left: '49.8%',
                        top: '24.3%',
                        width: '13%',
                        height: '6%',
                        background:
                          'radial-gradient(circle, rgba(254, 240, 138, 0.95) 0%, rgba(192, 132, 252, 0.8) 46%, transparent 78%)',
                        mixBlendMode: 'screen',
                        animationDelay: '0.18s',
                      }}
                    />
                  </div>
                </div>

                {/* Grounded purple stair contact shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none -mt-3 h-4 w-36 sm:w-52 rounded-full bg-[#120321]/72 blur-[5px]"
                />
              </div>

              {/* Action comic speed streaks between King Elad and escaping Ofir */}
              <div aria-hidden="true" className="pointer-events-none hidden sm:flex flex-col items-center gap-2 self-center pb-6 -mx-6 z-15">
                <span className={`block h-1.5 w-12 rounded-full bg-gradient-to-l from-[#FDE047] to-transparent ${anim('gz-ee-speed-line')}`} />
                <span className={`block h-1.5 w-16 rounded-full bg-gradient-to-l from-[#D8B4FE] to-transparent ${anim('gz-ee-speed-line')}`} style={{ animationDelay: '0.22s' }} />
                <span className={`block h-1.5 w-10 rounded-full bg-gradient-to-l from-[#5EEAD4] to-transparent ${anim('gz-ee-speed-line')}`} style={{ animationDelay: '0.44s' }} />
              </div>

              {/* ===== FOREGROUND: OFIR SPRINTING FORWARD WITH THE GOLDEN EGGPLANT IDOL ===== */}
              <div className="relative flex flex-col items-center z-20">
                {/* Cheeky Israeli Escape Speech Bubble */}
                <div
                  className={`mb-1 relative rounded-2xl border-2 border-[#78350F] bg-[#FFFBEB] px-3 py-1 text-[11px] sm:text-xs font-black text-[#451A03] shadow-[0_6px_16px_rgba(0,0,0,0.5)] whitespace-nowrap ${anim('gz-ee-speech-pop')}`}
                >
                  {OFIR_COMIC_LINES[lineIdx]}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b-2 border-r-2 border-[#78350F] bg-[#FFFBEB]"
                  />
                </div>

                {/* Real Ofir + Real Golden Eggplant Idol Rig */}
                <div className={`relative flex items-end justify-center ${anim('gz-ee-ofir-sprint')}`}>
                  {/* Subtle warm torch rim glow wrapping Ofir into the temple lighting */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 bottom-[8%] -translate-x-1/2 h-44 w-44 sm:h-60 sm:w-60 rounded-full opacity-45"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(251, 191, 36, 0.55) 0%, rgba(249, 115, 22, 0.16) 52%, transparent 76%)',
                    }}
                  />

                  {/* Original Ofir Indiana Johnson Asset — untouched! */}
                  <img
                    src={OFIR_PORTRAIT_SRC}
                    alt="אופיר אינדיאנה ג׳ונסון"
                    draggable={false}
                    className="relative z-10 h-40 sm:h-52 md:h-64 lg:h-72 w-auto object-contain brightness-[0.98] contrast-[1.05] drop-shadow-[0_14px_24px_rgba(12,3,24,0.82)]"
                  />

                  {/* Real Golden Eggplant Idol clutched beside Ofir */}
                  <div className="relative z-20 -mr-10 sm:-mr-14 mb-6 sm:mb-9 h-20 w-20 sm:h-28 sm:w-28 md:h-32 md:w-32">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 sm:h-48 sm:w-48 rounded-full opacity-65 ${anim('gz-ee-idol-rays')}`}
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(254, 240, 138, 0.55) 0deg 14deg, transparent 14deg 36deg)',
                        maskImage:
                          'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.48) 48%, rgba(0,0,0,0) 72%)',
                        WebkitMaskImage:
                          'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.48) 48%, rgba(0,0,0,0) 72%)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 sm:h-32 sm:w-32 rounded-full ${anim('gz-ee-idol-glow')}`}
                      style={{
                        background:
                          'radial-gradient(circle, rgba(254, 249, 195, 0.92) 0%, rgba(250, 204, 21, 0.55) 45%, rgba(250, 204, 21, 0) 74%)',
                      }}
                    />
                    <img
                      src={idolSrc}
                      alt="פסל החציל המוזהב"
                      draggable={false}
                      className={`relative z-10 h-full w-full object-contain drop-shadow-[0_6px_18px_rgba(250,204,21,0.95)] ${anim('gz-ee-idol-bob')}`}
                    />
                    <Sparkles
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1 left-0 z-20 h-5 w-5 text-[#FFFBEB] drop-shadow-[0_0_8px_#FDE047]"
                    />
                  </div>
                </div>

                {/* Grounded stone-floor contact shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none -mt-3 h-4 w-44 sm:w-56 rounded-full bg-[#10021D]/78 blur-[5px]"
                />
              </div>
            </div>

            {/* Soft mist feathering right across the bottom of the boots to integrate characters into the temple steps */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[-6%] -bottom-2 h-14 bg-gradient-to-t from-[#19062C]/85 via-[#3B1259]/28 to-transparent blur-sm z-25"
            />
          </div>

          {/* -------- BOTTOM: Sculpted 3D Adventure Buttons & Stepped Temple Altar Shelf -------- */}
          <div className="ee-title-dock relative z-30 flex flex-col items-center gap-2.5 sm:gap-3 pb-0.5">
            {/* Primary Carved Row: התחל לברוח! | איך משחקים? | שיאים */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
              {/* HERO HAMMERED-GOLD TEMPLE KEYSTONE CTA */}
              <button
                type="button"
                disabled={busyStart || loading}
                onClick={onStart}
                className={`ee-btn-hero ${!busyStart && !loading ? 'ee-btn-hero-idle' : ''} ee-sheen group inline-flex min-h-[56px] sm:min-h-[64px] items-center gap-3 pl-7 pr-3.5 sm:pl-9 sm:pr-4.5 text-lg sm:text-[22px] font-black disabled:opacity-65 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFFBEB]/75`}
              >
                {/* Continuous subtle diagonal gleam sweep */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 w-20 bg-white/45 ${anim('gz-ee-cta-sheen')}`}
                />
                {/* Corner hammered gold mounting studs */}
                <span aria-hidden="true" className="ee-stud pointer-events-none absolute right-2 top-1.5" />
                <span aria-hidden="true" className="ee-stud pointer-events-none absolute left-2 top-1.5" />
                <span aria-hidden="true" className="ee-stud pointer-events-none absolute right-2 bottom-1.5" />
                <span aria-hidden="true" className="ee-stud pointer-events-none absolute left-2 bottom-1.5" />

                {/* Recessed bronze play medallion socket */}
                <span className="relative z-10 flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#FFFBEB]/90 bg-gradient-to-b from-[#6B2608] via-[#451A03] to-[#260D02] text-[#FEF08A] shadow-[inset_0_2px_4px_rgba(0,0,0,0.6),0_2px_4px_rgba(255,255,255,0.45)] transition-transform duration-150 group-hover:scale-110 group-hover:rotate-[-4deg]">
                  <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current -mr-0.5" />
                </span>
                <span
                  className="relative z-10 tracking-tight"
                  style={{ textShadow: '0 1.5px 0 rgba(255,251,235,0.72)' }}
                >
                  {busyStart ? 'פותח את השער...' : 'התחל לברוח!'}
                </span>
              </button>

              {/* CARVED AMETHYST TABLET: איך משחקים? */}
              <button
                type="button"
                onClick={() => setShowHowToPlay(true)}
                className="ee-tablet ee-tablet-howto ee-sheen group inline-flex min-h-[50px] sm:min-h-[56px] items-center gap-2.5 pl-5 pr-2.5 sm:pl-6 sm:pr-3 text-sm sm:text-base font-black cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-1.5 top-1.5 opacity-85" />
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-1.5 bottom-1.5 opacity-85" />
                <span className="ee-btn-socket flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 ee-fx-tilt">
                  <HelpCircle className="h-5 w-5 text-[#FDE047] drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.75)]" strokeWidth={2.5} />
                </span>
                <span style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.75)' }}>איך משחקים?</span>
              </button>

              {/* CARVED JADE-BRASS TABLET: שיאים */}
              <button
                type="button"
                onClick={() => onOpenMenu('leaderboard')}
                className="ee-tablet ee-tablet-ranks ee-sheen group inline-flex min-h-[50px] sm:min-h-[56px] items-center gap-2.5 pl-5 pr-2.5 sm:pl-6 sm:pr-3 text-sm sm:text-base font-black cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-1.5 top-1.5 opacity-85" />
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-1.5 bottom-1.5 opacity-85" />
                <span className="ee-btn-socket flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 ee-fx-lift">
                  <Trophy className="h-5 w-5 text-[#FDE047] drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.75)]" strokeWidth={2.5} />
                </span>
                <span style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.75)' }}>שיאים</span>
                {progress.canClaimWeeklyReward && (
                  <span
                    className={`-mr-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[#FFFBEB] bg-gradient-to-b from-[#FDE047] to-[#EA580C] px-1 text-[10px] font-black text-[#1E0730] shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${anim('gz-ee-badge-pulse')}`}
                  >
                    !
                  </span>
                )}
              </button>
            </div>

            {/* Stepped Carved Temple Altar Shelf holding ALL 7 individually themed stone tablets */}
            <div className="ee-altar-tray flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
              {/* Engraved corner altar studs */}
              <span aria-hidden="true" className="ee-stud pointer-events-none absolute right-1.5 top-1.5" />
              <span aria-hidden="true" className="ee-stud pointer-events-none absolute left-1.5 top-1.5" />
              <span aria-hidden="true" className="ee-stud pointer-events-none absolute right-1.5 bottom-1.5" />
              <span aria-hidden="true" className="ee-stud pointer-events-none absolute left-1.5 bottom-1.5" />

              {secondaryDockItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenMenu(item.id)}
                  className={`ee-tablet ee-tablet-sm ee-sheen ${item.themeClass} group inline-flex min-h-[40px] sm:min-h-[42px] items-center gap-1.5 sm:gap-2 pl-3 pr-1.5 sm:pl-3.5 sm:pr-1.5 text-[11px] sm:text-xs font-black text-[#FFF8DC] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]`}
                >
                  <span className="ee-btn-socket flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] overflow-hidden">
                    <img
                      src={item.emblemSrc}
                      alt=""
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className={`h-5 w-5 object-contain drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.75)] transition-transform duration-150 ${item.fxClass}`}
                    />
                  </span>
                  <span
                    className="hidden md:inline"
                    style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.78)' }}
                  >
                    {item.label}
                  </span>
                  <span
                    className="md:hidden"
                    style={{ textShadow: '0 1.5px 0 rgba(0,0,0,0.78)' }}
                  >
                    {item.shortLabel ?? item.label}
                  </span>
                  {item.badgeText && (
                    <span
                      className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#FFFBEB] bg-gradient-to-b from-[#FDE047] to-[#EA580C] px-1 text-[10px] font-black text-[#1E0730] shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
                        item.badgePulse ? anim('gz-ee-badge-pulse') : ''
                      }`}
                    >
                      {item.badgeText}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ================= CARVED STONE "HOW TO PLAY" OVERLAY ================= */}
      {showHowToPlay && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="איך משחקים - הבריחה ממקדש החצילים"
          onClick={() => setShowHowToPlay(false)}
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0D0218]/80 backdrop-blur-sm p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl rounded-[28px] border-[3px] border-[#EAB308] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,248,200,0.38)] space-y-4 gz-pop-in"
            style={{
              background: 'linear-gradient(180deg, #431D5B 0%, #260E38 55%, #160524 100%)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#FEF08A] bg-[#581C87] shadow-inner">
                  <HelpCircle className="h-6 w-6 text-[#FDE047]" />
                </div>
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-[#FEF08A] leading-tight">
                    איך שורדים במקדש החצילים?
                  </h2>
                  <p className="text-xs font-bold text-[#E9D5FF]">
                    גנבת את פסל החציל המוזהב — עכשיו אל תיתן למלך אלעד לתפוס אותך!
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="סגור הוראות"
                onClick={() => setShowHowToPlay(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#D4A853] bg-[#2E1046] text-[#FEF3C7] hover:brightness-110 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Real Obstacle Sprites Showcase */}
            <div className="grid grid-cols-3 gap-2.5">
              {[
                {
                  src: '/assets/eggplant_escape/obs_boulder.png',
                  title: 'החלפת מסלול',
                  desc: 'חיצים שמאל/ימין או החלקה הצידה',
                },
                {
                  src: '/assets/eggplant_escape/obs_spikes.png',
                  title: 'קפיצה מעל מלכודות',
                  desc: 'חץ למעלה / רווח / החלקה למעלה',
                },
                {
                  src: '/assets/eggplant_escape/obs_low_gate.png',
                  title: 'החלקה מתחת לשער',
                  desc: 'חץ למטה / החלקה למטה',
                },
              ].map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-2xl border-2 border-[#A855F7]/50 bg-[#1B082A]/85 p-2.5 text-center flex flex-col items-center gap-1.5"
                >
                  <img
                    src={tip.src}
                    alt={tip.title}
                    draggable={false}
                    className="h-14 w-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                  />
                  <div className="text-xs font-black text-[#FDE047]">{tip.title}</div>
                  <div className="text-[11px] font-bold text-[#E9D5FF] leading-snug">{tip.desc}</div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#FACC15]/40 bg-[#3B1254]/65 px-4 py-2.5 text-xs font-bold text-[#FEF3C7] leading-relaxed">
              💡 אספו מטבעות וקריסטלים כדי לשדרג את פסל החציל, פתחו תיבות אוצר קסומות והתרחקו ממלך החצילים אלעד — ככל שבורחים יותר, הוא מתעצבן יותר!
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={busyStart || loading}
                onClick={() => {
                  setShowHowToPlay(false);
                  onStart();
                }}
                className="ee-btn-hero ee-sheen inline-flex min-h-[46px] items-center gap-2 px-7 text-sm sm:text-base font-black cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>הבנתי, התחל לברוח!</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHowToPlay(false)}
                className="ee-tablet ee-tablet-howto ee-tablet-sm inline-flex min-h-[46px] items-center px-5 text-sm font-black cursor-pointer"
              >
                חזרה
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
