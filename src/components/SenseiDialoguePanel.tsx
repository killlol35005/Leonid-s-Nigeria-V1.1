import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import {
  getBeltForPoints,
  SENSEI_IMAGE_SRC,
  SENSEI_NAME,
  type DojoProgressData,
} from '../game/cardJitsu/rules';
import { DOJO_ASSETS } from '../game/cardJitsu/assets';
import { dojoSfx } from '../game/cardJitsu/soundEngine';
import { DojoBeltGraphic } from './CardJitsuBeltVisual';

type MenuOptionId = 'battle' | 'challenge' | 'tutorial' | 'belts';

interface SenseiDialoguePanelProps {
  dojoProgress: DojoProgressData;
  onClose: () => void;
  onStartTutorial: () => void;
  onOpenModes: () => void;
  onOpenBelts: () => void;
  onChallengeSensei: () => void;
}

/* Hand-inked Club Penguin style square icon tiles matching the reference screenshot */
const BattleIconTile: React.FC<{ active: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 48 48"
    className="h-10 w-10 sm:h-11 sm:w-11 shrink-0"
    aria-hidden="true"
  >
    {/* Back card */}
    <rect
      x="11"
      y="9"
      width="20"
      height="28"
      rx="3"
      transform="rotate(-11 21 23)"
      fill={active ? '#F6D39A' : '#E7E0CE'}
      stroke="#231912"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Front card */}
    <rect
      x="17"
      y="10"
      width="20"
      height="28"
      rx="3"
      transform="rotate(9 27 24)"
      fill={active ? '#FFF9E8' : '#F8F4EA'}
      stroke="#231912"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Flame emblem inside front card */}
    <path
      d="M27.5 17 C29.5 20.5 32.2 22.3 32 25.8 C31.8 28.8 29.7 30.8 27 30.6 C24.2 30.4 22.5 28.2 23 25.4 C23.3 23.4 24.7 22.4 25.1 21 C25.6 22.2 26.5 22.5 26.8 21.6 C27.2 20.4 26.9 18.8 27.5 17 Z"
      fill={active ? '#E26A2C' : '#6A5B4B'}
      stroke="#231912"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {/* Tiny wave spark on back card */}
    <path
      d="M15 19 C17 17.4 18.5 18.5 20.3 17.8"
      fill="none"
      stroke={active ? '#2B79A8' : '#6A5B4B'}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const ChallengeSenseiIconTile: React.FC<{ unlocked: boolean; active: boolean }> = ({
  unlocked,
  active,
}) => (
  <svg
    viewBox="0 0 48 48"
    className="h-10 w-10 sm:h-11 sm:w-11 shrink-0"
    aria-hidden="true"
  >
    {/* Subtle dojo aura lines when unlocked */}
    {unlocked && (
      <path
        d="M9 14 L13 17 M39 14 L35 17 M24 7 L24 11"
        stroke={active ? '#C97A12' : '#7C5D39'}
        strokeWidth="2"
        strokeLinecap="round"
      />
    )}
    {/* Robe shoulders */}
    <path
      d="M10 39 C11.5 31 17 28 24 28 C31 28 36.5 31 38 39 Z"
      fill={unlocked ? (active ? '#FFF7E0' : '#ECE4D2') : '#D9D3C5'}
      stroke="#231912"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    {/* Robe collar */}
    <path
      d="M19 29 L24 36 L29 29"
      fill="none"
      stroke="#231912"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Face / beard */}
    <path
      d="M16 20 C16 26 19.5 31 24 31 C28.5 31 32 26 32 20 Z"
      fill={unlocked ? '#F4E8D2' : '#DDD6C8'}
      stroke="#231912"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Focused brows */}
    <path
      d="M18.5 22 L22 23.3 M29.5 22 L26 23.3"
      stroke="#231912"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    {/* Conical straw hat */}
    <path
      d="M5 20 L24 10 L43 20 C35 23 13 23 5 20 Z"
      fill={unlocked ? (active ? '#E8BE70' : '#D5B278') : '#C6BFB0'}
      stroke="#231912"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Hat line texture */}
    <path
      d="M24 10 L17 20.5 M24 10 L24 21.5 M24 10 L31 20.5"
      stroke="#231912"
      strokeWidth="1.2"
      opacity="0.45"
    />
    {/* Diagonal staff */}
    <line
      x1="37"
      y1="26"
      x2="42"
      y2="41"
      stroke={unlocked ? '#7B4E2B' : '#6A6156'}
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

const InstructionsIconTile: React.FC<{ active: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 48 48"
    className="h-10 w-10 sm:h-11 sm:w-11 shrink-0"
    aria-hidden="true"
  >
    {/* Hand-drawn thick question mark matching the reference screenshot */}
    <path
      d="M16.5 18 C16.5 12.2 20.2 9 24.8 9 C29.8 9 33 12.3 33 16.8 C33 21.2 29.4 22.8 27.2 24.9 C26.1 25.9 25.8 27 25.8 28.8 L22.1 28.8 C22.1 25.7 22.9 24 24.9 22 C26.7 20.3 28.3 19.3 28.3 17 C28.3 14.9 26.8 13.4 24.5 13.4 C22.2 13.4 20.9 15 20.8 18 Z"
      fill={active ? '#FFF9E8' : '#FAF6EC'}
      stroke="#231912"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <circle
      cx="24"
      cy="35.5"
      r="3.2"
      fill={active ? '#FFF9E8' : '#FAF6EC'}
      stroke="#231912"
      strokeWidth="2.4"
    />
    {/* Ink drop accent */}
    <path
      d="M13 13 L15 11 M34 11 L36 13"
      stroke={active ? '#C97A12' : '#7E7262'}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const BeltsIconTile: React.FC<{ beltColorHex: string; active: boolean }> = ({
  beltColorHex,
  active,
}) => (
  <svg
    viewBox="0 0 48 48"
    className="h-10 w-10 sm:h-11 sm:w-11 shrink-0"
    aria-hidden="true"
  >
    {/* Coiled karate belt loop */}
    <ellipse
      cx="24"
      cy="21"
      rx="15"
      ry="8"
      fill={active ? '#FFF7E4' : '#F4EFE2'}
      stroke="#231912"
      strokeWidth="2.4"
    />
    <ellipse
      cx="24"
      cy="20"
      rx="9.5"
      ry="4.2"
      fill={active ? '#DECBA7' : '#D9D0BF'}
      stroke="#231912"
      strokeWidth="1.9"
    />
    {/* Belt outer rim color hint */}
    <path
      d="M10.5 22.5 C12 27.2 17.5 30 24 30 C30.5 30 36 27.2 37.5 22.5"
      fill="none"
      stroke={beltColorHex}
      strokeWidth="3.5"
      strokeLinecap="round"
      opacity={active ? 0.95 : 0.7}
    />
    <path
      d="M9 21 C9 26.8 15.7 31 24 31 C32.3 31 39 26.8 39 21 L39 25 C39 30.2 32.3 33.8 24 33.8 C15.7 33.8 9 30.2 9 25 Z"
      fill={active ? '#F7F1E2' : '#ECE6D7'}
      stroke="#231912"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    {/* Hanging belt tails */}
    <path
      d="M21 29 L13 40 L18.5 41.5 L24.5 32 Z"
      fill={active ? '#FFF9EB' : '#F4EFE2'}
      stroke="#231912"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M27 29 L35 40 L29.5 41.5 L23.5 32 Z"
      fill={active ? '#FFF9EB' : '#F4EFE2'}
      stroke="#231912"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Center knot */}
    <rect
      x="19.5"
      y="24.8"
      width="9"
      height="8"
      rx="2.6"
      fill={active ? '#E8B85F' : '#EAE3D2'}
      stroke="#231912"
      strokeWidth="2.3"
    />
  </svg>
);

export const SenseiDialoguePanel: React.FC<SenseiDialoguePanelProps> = ({
  dojoProgress,
  onClose,
  onStartTutorial,
  onOpenModes,
  onOpenBelts,
  onChallengeSensei,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isBlackBelt = dojoProgress.beltId === 'black';
  const beltInfo = getBeltForPoints(dojoProgress.beltPoints);
  const [hoveredId, setHoveredId] = useState<MenuOptionId | null>(null);
  const [reactingId, setReactingId] = useState<MenuOptionId | null>(null);
  const actionTimerRef = useRef<number | null>(null);
  const reactingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    dojoSfx.senseiGreet();
    return () => {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectOption = (id: MenuOptionId, callback: () => void, disabled = false) => {
    if (disabled || reactingRef.current) return;
    reactingRef.current = true;
    dojoSfx.cardSelect();
    setReactingId(id);

    const delay = prefersReducedMotion ? 0 : 170;
    actionTimerRef.current = window.setTimeout(() => {
      actionTimerRef.current = null;
      onCloseRef.current();
      callback();
    }, delay);
  };

  const baseGreeting = dojoProgress.isNinja
    ? 'אשרייך, נינג׳ה אמיתי! הדוג׳ו פתוח בפניך תמיד.'
    : isBlackBelt
      ? 'הגעת לחגורה השחורה! מוכן להתמודד מולי באתגר המאסטר?'
      : `ברוך שובך! כרגע דרגתך היא ${beltInfo.current.label}. המשך להתאמן!`;

  const speechText =
    hoveredId === 'battle'
      ? 'בחר יריב או אימון והפגן שליטה באש, מים ושלג.'
      : hoveredId === 'challenge'
        ? isBlackBelt
          ? 'בוא נראה אם אתה ראוי למסכת הנינג׳ה השחורה!'
          : 'השג חגורה שחורה כדי לפתוח את אתגר המאסטר.'
        : hoveredId === 'tutorial'
          ? 'אלמד אותך את כל סודות ה-Card-Jitsu.'
          : hoveredId === 'belts'
            ? 'צפה במסע שלך אל החגורה השחורה ובהישגים.'
            : baseGreeting;

  const menuOptions: Array<{
    id: MenuOptionId;
    label: string;
    subtitle?: string;
    disabled?: boolean;
    onClick: () => void;
    renderIcon: (active: boolean) => React.ReactNode;
  }> = [
    {
      id: 'battle',
      label: 'התחל קרב Card-Jitsu',
      onClick: onOpenModes,
      renderIcon: (active) => <BattleIconTile active={active} />,
    },
    {
      id: 'challenge',
      label: 'אתגר סנסיי (חגורה שחורה)',
      subtitle: isBlackBelt ? 'פתוח לאתגר המאסטר' : 'נדרשת חגורה שחורה',
      disabled: !isBlackBelt,
      onClick: onChallengeSensei,
      renderIcon: (active) => (
        <ChallengeSenseiIconTile unlocked={isBlackBelt} active={active} />
      ),
    },
    {
      id: 'tutorial',
      label: 'הדרכת המשחק',
      onClick: onStartTutorial,
      renderIcon: (active) => <InstructionsIconTile active={active} />,
    },
    {
      id: 'belts',
      label: 'חגורות והישגים',
      onClick: onOpenBelts,
      renderIcon: (active) => (
        <BeltsIconTile
          beltColorHex={beltInfo.current.colorHex}
          active={active}
        />
      ),
    },
  ];

  // Dynamic Sensei body posture reacts to hover & click
  const senseiTarget = reactingId
    ? { rotate: 4, x: 10, y: 6, scale: 1.02 }
    : hoveredId === 'challenge' && isBlackBelt
      ? { rotate: 2.2, x: 7, y: -2, scale: 1.015 }
      : hoveredId
        ? { rotate: 1.4, x: 4, y: 0, scale: 1.008 }
        : { rotate: 0, x: 0, y: 0, scale: 1 };

  return (
    <motion.div
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label={SENSEI_NAME}
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[85] overflow-hidden select-none"
      onClick={onClose}
    >
      <style>{`
        @keyframes senseiIdleBreath {
          0%, 100% { transform: translate3d(0, 0px, 0) scaleY(1) scaleX(1); }
          50% { transform: translate3d(0, -6px, 0) scaleY(1.015) scaleX(0.994); }
        }
        @keyframes senseiSunMote {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.2; }
          50% { transform: translate3d(12px, -16px, 0); opacity: 0.65; }
        }
        @keyframes senseiAuraPulse {
          0%, 100% { opacity: 0.25; transform: scale(0.96); }
          50% { opacity: 0.55; transform: scale(1.05); }
        }
        .sensei-idle-breathe {
          animation: senseiIdleBreath 4.2s ease-in-out infinite;
          transform-origin: center bottom;
        }
        .sensei-sun-mote {
          animation: senseiSunMote 6s ease-in-out infinite;
        }
        .sensei-aura-pulse {
          animation: senseiAuraPulse 3.2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .sensei-idle-breathe,
          .sensei-sun-mote,
          .sensei-aura-pulse {
            animation: none !important;
          }
        }
      `}</style>

      {/* 1. Blurred close-up Dojo backdrop straight from the existing room art */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#2A1B12]">
        <img
          src={DOJO_ASSETS.classicHall}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center scale-[1.18] blur-[3.5px] brightness-[0.88] saturate-[1.06]"
        />
        {/* Warm depth-of-field shading like the classic Club Penguin close-up view */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(44,27,16,0.34) 0%, rgba(72,46,28,0.16) 44%, rgba(30,19,12,0.32) 100%)',
          }}
        />
        {/* Soft diagonal dojo sunlight beam */}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            background:
              'linear-gradient(122deg, rgba(255,244,205,0.48) 0%, rgba(246,198,116,0.12) 32%, transparent 62%)',
          }}
        />
        {/* Subtle floating dust motes */}
        {!prefersReducedMotion &&
          [
            { left: '16%', top: '24%', delay: '0s', size: 4 },
            { left: '28%', top: '16%', delay: '1.4s', size: 3 },
            { left: '44%', top: '32%', delay: '2.5s', size: 4 },
            { left: '62%', top: '21%', delay: '0.8s', size: 3 },
            { left: '78%', top: '29%', delay: '3.1s', size: 4 },
          ].map((m, idx) => (
            <span
              key={idx}
              className="sensei-sun-mote absolute rounded-full bg-[#FFF5CC]"
              style={{
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
              }}
            />
          ))}
      </div>

      {/* 2. Classic hand-inked Dojo tatami & wooden foreground ledge */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[23vh] min-h-[120px] max-h-[210px] w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cpTatamiGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EEE6C3" />
            <stop offset="100%" stopColor="#D7CA96" />
          </linearGradient>
          <linearGradient id="cpWoodStepGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F2C8A5" />
            <stop offset="100%" stopColor="#D69F76" />
          </linearGradient>
        </defs>
        {/* Subtle distant dojo mat edge */}
        <path
          d="M0 92 L820 82 L802 240 L0 240 Z"
          fill="url(#cpTatamiGrad)"
          stroke="#1C130D"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {/* Faint woven tatami lines */}
        <line x1="0" y1="138" x2="808" y2="128" stroke="#B7A977" strokeWidth="2.5" opacity="0.5" />
        <line x1="0" y1="186" x2="804" y2="177" stroke="#B7A977" strokeWidth="2.5" opacity="0.45" />
        {/* Right side warm wooden floor ledge */}
        <path
          d="M820 82 L1440 60 L1440 240 L802 240 Z"
          fill="url(#cpWoodStepGrad)"
          stroke="#1C130D"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {/* Corner bevel on the step split */}
        <path
          d="M820 82 L834 114 L802 240"
          fill="none"
          stroke="#1C130D"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>

      {/* 3. Classic Club Penguin Silver Circular Close (X) Button (top-right) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dojoSfx.screenTransition();
          onClose();
        }}
        aria-label="סגור"
        className="group absolute top-4 right-4 sm:top-6 sm:right-6 z-40 flex h-11 w-11 sm:h-12 sm:w-12 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
        style={{
          background: 'linear-gradient(180deg, #F0F3F6 0%, #CFD5DC 55%, #B4BCC5 100%)',
          border: '3px solid #2D3238',
          boxShadow: '0 4px 10px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.85)',
        }}
      >
        <span
          className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 border-[#7E8791] bg-gradient-to-b from-[#DFE4E9] to-[#C6CCD3] group-hover:from-[#FFFFFF] group-hover:to-[#D5DBE1]"
        >
          <X className="h-4 w-4 sm:h-5 sm:w-5 stroke-[3.2] text-[#2F353C]" />
        </span>
      </button>

      {/* 4. Main Foreground Stage — Sensei on LEFT, Wooden Board on RIGHT */}
      <div
        className="relative z-10 flex h-full w-full flex-col items-center justify-end gap-4 px-3 pb-3 pt-16 md:block md:p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT SIDE: Seated Sensei on Illustrated Green Zabuton Cushion */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -46, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex w-full max-w-[300px] sm:max-w-[330px] shrink-0 flex-col items-center md:absolute md:bottom-[3.5vh] md:left-[-1vw] lg:left-[1.5vw] md:w-[clamp(330px,37vw,520px)] md:max-w-none"
        >
          {/* Classic Club Penguin Cartoon Speech Bubble (clean, compact, never blocks face) */}
          <motion.div
            dir="rtl"
            key={hoveredId ?? 'idle'}
            initial={prefersReducedMotion ? false : { opacity: 0.85, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-30 mb-2 max-w-[270px] sm:max-w-[310px] rounded-[22px] bg-[#FFFDF6] px-4 py-2.5 text-center shadow-[0_8px_20px_rgba(0,0,0,0.3)] md:hidden"
            style={{ border: '3px solid #1E150F' }}
          >
            <p className="text-xs sm:text-[13.5px] font-bold leading-snug text-[#231912]">
              {speechText}
            </p>
            {/* Comic speech bubble tail pointing down toward Sensei on mobile */}
            <svg
              viewBox="0 0 28 20"
              className="pointer-events-none absolute -bottom-[15px] left-1/2 h-5 w-7 -translate-x-1/2"
              aria-hidden="true"
            >
              <path
                d="M2 0 L10 17 L24 0"
                fill="#FFFDF6"
                stroke="#1E150F"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <rect x="0" y="-2" width="28" height="4" fill="#FFFDF6" />
            </svg>
          </motion.div>

          {/* Desktop Speech Bubble positioned beside Sensei's conical hat with zero overlap */}
          <motion.div
            dir="rtl"
            key={`desk-${hoveredId ?? 'idle'}`}
            initial={prefersReducedMotion ? false : { opacity: 0.85, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="hidden md:block absolute bottom-[clamp(250px,29vw,410px)] left-[68%] lg:left-[72%] z-30 w-[260px] lg:w-[300px] rounded-[24px] bg-[#FFFDF6] px-4 py-3 text-center shadow-[0_8px_22px_rgba(0,0,0,0.28)]"
            style={{ border: '3px solid #1E150F' }}
          >
            <p className="text-[13px] lg:text-[14px] font-bold leading-snug text-[#231912]">
              {speechText}
            </p>
            {/* Comic speech bubble tail pointing left-down toward Sensei */}
            <svg
              viewBox="0 0 28 22"
              className="pointer-events-none absolute -bottom-[16px] left-6 h-5 w-7"
              aria-hidden="true"
            >
              <path
                d="M2 0 L5 19 L22 0"
                fill="#FFFDF6"
                stroke="#1E150F"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <rect x="0" y="-2" width="28" height="4" fill="#FFFDF6" />
            </svg>
          </motion.div>

          {/* Character + Layered Cushion Assembly */}
          <div className="relative flex w-full items-end justify-center">
            {/* Warm subtle golden aura when hovering Challenge Sensei (unlocked) */}
            {(isBlackBelt && hoveredId === 'challenge') || reactingId === 'challenge' ? (
              <div
                className="sensei-aura-pulse pointer-events-none absolute bottom-[35%] left-1/2 h-[180%] w-[86%] -translate-x-1/2 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse, rgba(251,191,36,0.52) 0%, rgba(234,88,12,0.18) 52%, transparent 74%)',
                }}
              />
            ) : null}

            {/* Cushion BACK half + woven brown trim */}
            <svg
              viewBox="0 0 560 220"
              className="pointer-events-none relative z-10 w-[108%] max-w-none translate-y-[6%] drop-shadow-[0_14px_14px_rgba(24,16,10,0.45)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cpCushionTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A5E3B3" />
                  <stop offset="65%" stopColor="#72BD86" />
                  <stop offset="100%" stopColor="#4F9764" />
                </linearGradient>
                <linearGradient id="cpCushionTrim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B28E70" />
                  <stop offset="100%" stopColor="#75553E" />
                </linearGradient>
              </defs>

              {/* Soft outer green skirt underside */}
              <path
                d="M28 130 C16 168 48 202 152 210 C276 218 416 214 510 186 C546 174 552 146 528 118 L442 64 L112 68 Z"
                fill="#3E7C51"
                stroke="#18110C"
                strokeWidth="7"
                strokeLinejoin="round"
              />

              {/* Stitched woven brown trim */}
              <path
                d="M16 118 C12 92 48 64 114 48 C222 24 378 24 470 54 C526 72 552 102 536 128 C514 164 416 196 286 202 C148 208 26 170 16 118 Z"
                fill="url(#cpCushionTrim)"
                stroke="#18110C"
                strokeWidth="7"
                strokeLinejoin="round"
              />

              {/* Woven rope stitch lines */}
              <g stroke="#4E3524" strokeWidth="3.5" strokeLinecap="round" opacity="0.72">
                <line x1="48" y1="92" x2="62" y2="108" />
                <line x1="88" y1="68" x2="98" y2="86" />
                <line x1="138" y1="52" x2="144" y2="70" />
                <line x1="422" y1="50" x2="416" y2="68" />
                <line x1="468" y1="68" x2="458" y2="86" />
                <line x1="506" y1="92" x2="492" y2="108" />
                <line x1="58" y1="146" x2="72" y2="132" />
                <line x1="108" y1="172" x2="118" y2="154" />
                <line x1="168" y1="188" x2="172" y2="168" />
                <line x1="232" y1="196" x2="232" y2="176" />
                <line x1="298" y1="196" x2="296" y2="176" />
                <line x1="364" y1="190" x2="358" y2="170" />
                <line x1="426" y1="176" x2="416" y2="156" />
                <line x1="480" y1="154" x2="466" y2="136" />
              </g>

              {/* Plush green top pillow surface */}
              <path
                d="M42 114 C46 80 112 52 276 46 C428 42 512 72 516 112 C520 148 432 182 282 186 C132 190 38 152 42 114 Z"
                fill="url(#cpCushionTop)"
                stroke="#18110C"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />

              {/* Highlight puffs & crease lines */}
              <path
                d="M84 94 C108 76 154 68 192 72"
                fill="none"
                stroke="#CBEFD3"
                strokeWidth="6"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d="M402 74 C444 78 474 92 482 112"
                fill="none"
                stroke="#CBEFD3"
                strokeWidth="5.5"
                strokeLinecap="round"
                opacity="0.6"
              />
              {/* Seated indentation shadow where Sensei rests */}
              <ellipse cx="282" cy="128" rx="154" ry="44" fill="#326C45" opacity="0.52" />
            </svg>

            {/* Existing Sensei Character (deeply seated into the cushion pocket with belt fully visible above the front rim) */}
            <motion.div
              animate={senseiTarget}
              transition={{ type: 'spring', stiffness: 280, damping: 20 }}
              className="pointer-events-none absolute left-1/2 z-20 w-[84%] md:w-[88%] -translate-x-1/2"
              style={{ bottom: '-16%', transformOrigin: 'center bottom' }}
            >
              <div className="sensei-idle-breathe relative flex items-end justify-center">
                {/* Clip lower legs cleanly behind the plush front cushion rim while keeping his face, beard, robe, black belt, and staff untouched */}
                <div
                  className="relative w-full overflow-hidden"
                  style={{ clipPath: 'inset(0 0 12% 0)' }}
                >
                  <img
                    src={SENSEI_IMAGE_SRC}
                    alt={SENSEI_NAME}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="h-auto w-full object-contain drop-shadow-[0_12px_18px_rgba(16,10,6,0.45)]"
                  />
                </div>
              </div>
            </motion.div>

            {/* Cushion FRONT plush fold overlapping Sensei's tucked robe & legs */}
            <svg
              viewBox="0 0 560 95"
              className="pointer-events-none absolute bottom-[-2%] left-1/2 z-30 w-[108%] max-w-none -translate-x-1/2"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cpFrontFold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94DCA5" />
                  <stop offset="48%" stopColor="#66B57C" />
                  <stop offset="100%" stopColor="#468C5A" />
                </linearGradient>
              </defs>
              {/* Subtle contact shadow cast by Sensei's robe onto the front pillow lip */}
              <ellipse cx="282" cy="36" rx="138" ry="11" fill="#234F31" opacity="0.45" />
              {/* Soft green pillow front lip hugging his seated lower robe */}
              <path
                d="M78 24 C146 38 214 44 286 44 C358 44 422 36 476 20 C496 14 514 26 502 44 C470 72 384 86 284 88 C176 90 92 72 58 42 C48 32 60 20 78 24 Z"
                fill="url(#cpFrontFold)"
                stroke="#18110C"
                strokeWidth="6.5"
                strokeLinejoin="round"
              />
              {/* Soft fabric fold crease lines */}
              <path
                d="M118 40 C176 54 226 58 278 58"
                fill="none"
                stroke="#2E6B41"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d="M320 56 C374 54 426 46 462 34"
                fill="none"
                stroke="#2E6B41"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.65"
              />
              {/* Gentle highlight along top ridge of front cushion rim */}
              <path
                d="M136 33 C196 42 238 45 280 45"
                fill="none"
                stroke="#D4F5DC"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.7"
              />
            </svg>

            {/* Authentic Wood-Framed Nameplate Ribbon */}
            <div
              dir="rtl"
              className="pointer-events-none absolute -bottom-2 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-md px-3.5 py-1 shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
              style={{
                background: 'linear-gradient(180deg, #F6EED9 0%, #E4D6B4 100%)',
                border: '2.5px solid #261910',
              }}
            >
              <span className="font-display text-xs sm:text-[13px] text-[#2A1B11]">
                {SENSEI_NAME}
              </span>
            </div>
          </div>
        </motion.div>

        {/* RIGHT SIDE: Classic Club Penguin Japanese Wooden Menu Board */}
        <motion.div
          dir="rtl"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.28, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-30 w-full max-w-[540px] md:absolute md:bottom-[5.5vh] md:right-[3vw] lg:right-[4.5vw] md:w-[clamp(400px,51vw,690px)] md:max-w-none"
        >
          {/* Ground cast shadow beneath the wooden sign */}
          <div
            className="pointer-events-none absolute inset-x-3 -bottom-2.5 h-5 rounded-full opacity-55"
            style={{
              background: 'radial-gradient(ellipse, rgba(22,14,8,0.8) 0%, transparent 74%)',
            }}
          />

          {/* Overhanging TOP Japanese wooden plank rail */}
          <div
            className="relative z-20 -mx-2.5 h-4 sm:h-[18px] rounded-[3px]"
            style={{
              background: 'linear-gradient(180deg, #AD8360 0%, #7C5538 58%, #543723 100%)',
              border: '3.5px solid #1C130C',
              boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.35), 0 3px 0 rgba(28,19,12,0.3)',
            }}
          >
            {/* Subtle wood grain line */}
            <div className="absolute inset-x-8 top-[45%] h-[1.5px] bg-[#3E2718]/45 rounded-full" />
            <div className="absolute left-12 right-28 top-[68%] h-[1px] bg-[#D9B18A]/30 rounded-full" />
          </div>

          {/* Vertical side posts + Warm Ivory Parchment Body */}
          <div className="relative flex items-stretch">
            {/* Right vertical wooden post (RTL start) */}
            <div
              className="w-3.5 sm:w-4 shrink-0"
              style={{
                background: 'linear-gradient(90deg, #523622 0%, #835B3D 48%, #63422B 100%)',
                borderRight: '3.5px solid #1C130C',
                borderLeft: '3px solid #1C130C',
              }}
            />

            {/* Recessed Rice-Paper Parchment Menu Panel */}
            <div
              className="relative flex-1 overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #F4F0E5 0%, #ECE6D7 68%, #E2DAC6 100%)',
                boxShadow:
                  'inset 0 5px 10px rgba(74,52,32,0.16), inset 0 -4px 8px rgba(74,52,32,0.12)',
              }}
            >
              {/* Subtle parchment corner framing lines */}
              <div className="pointer-events-none absolute inset-1.5 border border-[#8E775A]/22" />

              {/* Four Exact Options — Classic Club Penguin Row Layout */}
              <div className="relative z-10 flex flex-col divide-y divide-[#2B1E14]/15 px-2.5 py-2 sm:px-4 sm:py-2.5">
                {menuOptions.map((opt) => {
                  const isHovered = hoveredId === opt.id;
                  const isReacting = reactingId === opt.id;
                  const isDisabled = Boolean(opt.disabled);

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      onMouseEnter={() => setHoveredId(opt.id)}
                      onMouseLeave={() =>
                        setHoveredId((prev) => (prev === opt.id ? null : prev))
                      }
                      onFocus={() => setHoveredId(opt.id)}
                      onBlur={() =>
                        setHoveredId((prev) => (prev === opt.id ? null : prev))
                      }
                      onClick={() => handleSelectOption(opt.id, opt.onClick, isDisabled)}
                      className={`group relative flex min-h-[54px] sm:min-h-[60px] w-full items-center gap-3 sm:gap-4 rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-right transition-all duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#C97A12] ${
                        isDisabled
                          ? 'cursor-not-allowed opacity-70'
                          : 'cursor-pointer active:scale-[0.985]'
                      } ${
                        !isDisabled && (isHovered || isReacting)
                          ? 'bg-[#E3D1AE]/75 -translate-x-1 shadow-[inset_0_0_0_2px_rgba(92,62,32,0.38)]'
                          : isDisabled && isHovered
                            ? 'bg-[#DDD5C3]/55'
                            : 'bg-transparent'
                      }`}
                    >
                      {/* Square Hand-Inked Icon Frame (matching Club Penguin screenshot) */}
                      <span
                        className={`relative flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-[5px] transition-transform duration-150 ${
                          !isDisabled && (isHovered || isReacting)
                            ? 'scale-105 -rotate-2'
                            : ''
                        }`}
                        style={{
                          background: isDisabled
                            ? 'linear-gradient(180deg, #E2DDD1 0%, #CFC9BA 100%)'
                            : isHovered || isReacting
                              ? 'linear-gradient(180deg, #FFF9EB 0%, #EAD9B4 100%)'
                              : 'linear-gradient(180deg, #F8F4EA 0%, #E7E0CE 100%)',
                          border: '2.5px solid #2A1E15',
                          boxShadow:
                            'inset 0 1px 0 rgba(255,255,255,0.85), 0 2px 0 rgba(42,30,21,0.2)',
                        }}
                      >
                        {opt.renderIcon(!isDisabled && (isHovered || isReacting))}
                        {isDisabled && (
                          <span
                            className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#2A1E15] bg-[#8E8579] text-[#FAF6EE]"
                            aria-hidden="true"
                          >
                            <Lock className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </span>

                      {/* Option Label & Optional Progression Note */}
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[16px] sm:text-[19px] md:text-[20px] font-bold leading-tight tracking-[-0.01em] ${
                            isDisabled ? 'text-[#5C5349]' : 'text-[#1E150F]'
                          }`}
                        >
                          {opt.label}
                        </span>
                        {opt.subtitle && (
                          <span
                            className={`mt-0.5 block text-[11.5px] sm:text-xs font-medium ${
                              isDisabled ? 'text-[#746A5D]' : 'text-[#8C5214]'
                            }`}
                          >
                            {opt.subtitle}
                          </span>
                        )}
                      </span>

                      {/* Subtle inked arrow hint on hover */}
                      {!isDisabled && (
                        <span
                          aria-hidden="true"
                          className={`text-lg font-black text-[#6B4522] transition-all duration-150 ${
                            isHovered || isReacting
                              ? 'opacity-100 -translate-x-1'
                              : 'opacity-0 translate-x-1'
                          }`}
                        >
                          ‹
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Subtle inlaid Belt Progress Footer (pure parchment-and-ink style) */}
              <div className="flex items-center justify-between gap-3 border-t-2 border-[#2B1E14]/15 bg-[#E6DEC9]/75 px-4 py-2 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <DojoBeltGraphic
                    beltId={beltInfo.current.id}
                    size="xs"
                    isNinja={dojoProgress.isNinja}
                  />
                  <span className="truncate text-xs sm:text-[13px] font-bold text-[#2D2016]">
                    {dojoProgress.isNinja ? 'נינג׳ה מאסטר' : beltInfo.current.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-num text-[11px] sm:text-xs font-bold text-[#56402B] tabular-nums">
                    {beltInfo.next
                      ? `${beltInfo.pointsInTier}/${beltInfo.pointsNeededForTier}`
                      : `${dojoProgress.beltPoints} נק׳`}
                  </span>
                  <div className="h-2.5 w-20 sm:w-28 overflow-hidden rounded-full border-2 border-[#2A1E15] bg-[#CFC5AE]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${beltInfo.progressPct}%`,
                        background:
                          beltInfo.current.id === 'black'
                            ? 'linear-gradient(90deg, #B87918, #EBC15A)'
                            : beltInfo.next?.colorHex || beltInfo.current.colorHex,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Left vertical wooden post (RTL end) */}
            <div
              className="w-3.5 sm:w-4 shrink-0"
              style={{
                background: 'linear-gradient(90deg, #63422B 0%, #835B3D 52%, #523622 100%)',
                borderRight: '3px solid #1C130C',
                borderLeft: '3.5px solid #1C130C',
              }}
            />
          </div>

          {/* Overhanging BOTTOM Japanese wooden plinth rail */}
          <div
            className="relative z-20 -mx-3 h-[18px] sm:h-5 rounded-[3px]"
            style={{
              background: 'linear-gradient(180deg, #9C7351 0%, #6E4A30 56%, #452C1B 100%)',
              border: '3.5px solid #1C130C',
              boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.28), 0 4px 10px rgba(0,0,0,0.35)',
            }}
          >
            <div className="absolute inset-x-10 top-[44%] h-[1.5px] bg-[#362012]/48 rounded-full" />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
