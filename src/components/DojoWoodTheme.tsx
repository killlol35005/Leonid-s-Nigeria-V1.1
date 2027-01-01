import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { DOJO_ASSETS } from '../game/cardJitsu/assets';
import { dojoSfx } from '../game/cardJitsu/soundEngine';

export interface DojoExitOptions {
  replaceOnDone?: boolean;
}

export type DojoTriggerClose = (afterClose?: () => void, opts?: DojoExitOptions) => void;

/* Smooth open/close exit hook so conditional mounts in App.tsx animate cleanly on exit */
export function useDojoExit(onDone: () => void, delayMs = 180) {
  const prefersReducedMotion = useReducedMotion();
  const [isClosing, setIsClosing] = useState(false);
  const closingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const triggerClose: DojoTriggerClose = useCallback(
    (afterClose?: () => void, opts?: DojoExitOptions) => {
      if (closingRef.current) return;
      closingRef.current = true;
      const run = () => {
        timerRef.current = null;
        if (!opts?.replaceOnDone) {
          onDoneRef.current();
        }
        if (afterClose) {
          afterClose();
        }
      };
      if (prefersReducedMotion || delayMs <= 0) {
        run();
        return;
      }
      setIsClosing(true);
      timerRef.current = window.setTimeout(run, delayMs);
    },
    [delayMs, prefersReducedMotion],
  );

  return { isClosing, triggerClose, prefersReducedMotion };
}

/* Shared Club Penguin Dojo Close-Up Background (same as SenseiDialoguePanel) */
export const DojoSceneBackdrop: React.FC<{ isClosing?: boolean }> = ({ isClosing = false }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
      animate={{ opacity: isClosing ? 0 : 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[#2A1B12]"
    >
      <img
        src={DOJO_ASSETS.classicHall}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center scale-[1.18] blur-[3.5px] brightness-[0.86] saturate-[1.06]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(44,27,16,0.38) 0%, rgba(72,46,28,0.18) 44%, rgba(30,19,12,0.36) 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-35"
        style={{
          background:
            'linear-gradient(122deg, rgba(255,244,205,0.48) 0%, rgba(246,198,116,0.12) 32%, transparent 62%)',
        }}
      />
      {/* Illustrated hand-inked tatami & cedar floor ledge grounding every Dojo panel */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[21vh] min-h-[100px] max-h-[190px] w-full"
      >
        <defs>
          <linearGradient id="dojoSharedTatami" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EEE6C3" />
            <stop offset="100%" stopColor="#D7CA96" />
          </linearGradient>
          <linearGradient id="dojoSharedStep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F2C8A5" />
            <stop offset="100%" stopColor="#D69F76" />
          </linearGradient>
        </defs>
        <path
          d="M0 92 L820 82 L802 240 L0 240 Z"
          fill="url(#dojoSharedTatami)"
          stroke="#1C130D"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <line x1="0" y1="138" x2="808" y2="128" stroke="#B7A977" strokeWidth="2.5" opacity="0.5" />
        <line x1="0" y1="186" x2="804" y2="177" stroke="#B7A977" strokeWidth="2.5" opacity="0.45" />
        <path
          d="M820 82 L1440 60 L1440 240 L802 240 Z"
          fill="url(#dojoSharedStep)"
          stroke="#1C130D"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M820 82 L834 114 L802 240"
          fill="none"
          stroke="#1C130D"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  );
};

/* Classic Club Penguin Silver Circular Close (X) Button */
export const DojoSilverCloseButton: React.FC<{
  onClick: () => void;
  ariaLabel?: string;
}> = ({ onClick, ariaLabel = 'סגור' }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      dojoSfx.screenTransition();
      onClick();
    }}
    aria-label={ariaLabel}
    className="group fixed top-4 right-4 sm:top-6 sm:right-6 z-[98] flex h-11 w-11 sm:h-12 sm:w-12 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
    style={{
      background: 'linear-gradient(180deg, #F0F3F6 0%, #CFD5DC 55%, #B4BCC5 100%)',
      border: '3px solid #2D3238',
      boxShadow: '0 4px 10px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.85)',
    }}
  >
    <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 border-[#7E8791] bg-gradient-to-b from-[#DFE4E9] to-[#C6CCD3] group-hover:from-[#FFFFFF] group-hover:to-[#D5DBE1]">
      <X className="h-4 w-4 sm:h-5 sm:w-5 stroke-[3.2] text-[#2F353C]" />
    </span>
  </button>
);

/* Full-screen Dojo Modal Shell with 3D Beveled Japanese Cedar Wood Frame & Warm Parchment Panel */
interface DojoWoodModalShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  onClose: () => void;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  zIndexClass?: string;
  children: React.ReactNode;
  onCloseRef?: React.MutableRefObject<DojoTriggerClose | null>;
}

export const DojoWoodModalShell: React.FC<DojoWoodModalShellProps> = ({
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-4xl',
  onClose,
  headerRight,
  footer,
  zIndexClass = 'z-[85]',
  children,
  onCloseRef,
}) => {
  const { isClosing, triggerClose, prefersReducedMotion } = useDojoExit(onClose);

  useEffect(() => {
    if (onCloseRef) {
      onCloseRef.current = triggerClose;
      return () => {
        onCloseRef.current = null;
      };
    }
  }, [onCloseRef, triggerClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dojoSfx.screenTransition();
        triggerClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerClose]);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-5 md:p-7 select-none ${
        isClosing ? 'pointer-events-none' : ''
      }`}
      onClick={() => {
        dojoSfx.screenTransition();
        triggerClose();
      }}
    >
      <DojoSceneBackdrop isClosing={isClosing} />
      <DojoSilverCloseButton onClick={() => triggerClose()} />

      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.95 }}
        animate={
          isClosing
            ? prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 18, scale: 0.96 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: isClosing ? 0.16 : 0.28, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 flex max-h-[89vh] w-full ${maxWidthClass} flex-col pt-4 sm:pt-5`}
      >
        {/* Cast ground shadow beneath the wooden Dojo board */}
        <div
          className="pointer-events-none absolute inset-x-4 -bottom-3 h-7 rounded-full opacity-50"
          style={{
            background: 'radial-gradient(ellipse, rgba(20,12,6,0.85) 0%, transparent 74%)',
          }}
        />

        {/* Floating Japanese Wooden Plaque Title mounted across the top rail */}
        <div className="relative z-30 -mb-3 flex justify-center px-6">
          <div
            className="inline-flex items-center gap-2.5 rounded-lg px-5 py-1.5 sm:px-7 sm:py-2 shadow-[0_5px_12px_rgba(0,0,0,0.42)]"
            style={{
              background: 'linear-gradient(180deg, #9F744F 0%, #6D482E 60%, #4E311E 100%)',
              border: '3.5px solid #1C130C',
              boxShadow:
                'inset 0 2px 0 rgba(255,229,191,0.34), 0 5px 12px rgba(0,0,0,0.38)',
            }}
          >
            {icon && <span className="shrink-0">{icon}</span>}
            <div className="text-center">
              <h2 className="font-display text-lg sm:text-2xl text-[#FFF5DD] leading-tight drop-shadow-[0_2px_0_rgba(28,19,12,0.85)]">
                {title}
              </h2>
            </div>
          </div>
        </div>

        {/* Overhanging TOP wooden plank rail */}
        <div
          className="relative z-20 -mx-2 sm:-mx-3 h-4 sm:h-[18px] shrink-0 rounded-[3px]"
          style={{
            background: 'linear-gradient(180deg, #AD8360 0%, #7C5538 58%, #543723 100%)',
            border: '3.5px solid #1C130C',
            boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.35), 0 3px 0 rgba(28,19,12,0.3)',
          }}
        >
          <div className="absolute inset-x-10 top-[44%] h-[1.5px] bg-[#3E2718]/45 rounded-full" />
        </div>

        {/* Vertical wooden side posts + Inner Warm Rice-Paper Parchment */}
        <div className="relative flex min-h-0 flex-1 items-stretch">
          {/* Right side post (RTL start) */}
          <div
            className="w-3 sm:w-4 shrink-0"
            style={{
              background: 'linear-gradient(90deg, #523622 0%, #835B3D 48%, #63422B 100%)',
              borderRight: '3.5px solid #1C130C',
              borderLeft: '3px solid #1C130C',
            }}
          />

          {/* Recessed Ivory Parchment Canvas */}
          <div
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #F5F1E6 0%, #EDE7D8 68%, #E3DBC7 100%)',
              boxShadow:
                'inset 0 6px 12px rgba(74,52,32,0.16), inset 0 -5px 10px rgba(74,52,32,0.12)',
            }}
          >
            {/* Subtle sepia parchment inner border line */}
            <div className="pointer-events-none absolute inset-1.5 border border-[#8E775A]/22" />

            {/* Optional subtitle / top action strip inside the parchment */}
            {(subtitle || headerRight) && (
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2B1E14]/15 bg-[#EAE2CE]/65 px-4 py-2.5 sm:px-6">
                {subtitle ? (
                  <p className="text-xs sm:text-sm font-bold text-[#4C3825]">{subtitle}</p>
                ) : (
                  <span />
                )}
                {headerRight}
              </div>
            )}

            {/* Scrollable inner body */}
            <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              {children}
            </div>

            {/* Optional pinned wooden/parchment footer bar */}
            {footer && (
              <div className="relative z-10 shrink-0 border-t-2 border-[#2B1E14]/15 bg-[#E6DEC9]/80 px-4 py-3 sm:px-6">
                {footer}
              </div>
            )}
          </div>

          {/* Left side post (RTL end) */}
          <div
            className="w-3 sm:w-4 shrink-0"
            style={{
              background: 'linear-gradient(90deg, #63422B 0%, #835B3D 52%, #523622 100%)',
              borderRight: '3px solid #1C130C',
              borderLeft: '3.5px solid #1C130C',
            }}
          />
        </div>

        {/* Overhanging BOTTOM wooden plinth rail */}
        <div
          className="relative z-20 -mx-2.5 sm:-mx-3.5 h-[18px] sm:h-5 shrink-0 rounded-[3px]"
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
  );
};

/* Hand-Inked Square Icon Frame (matching Sensei panel icon tiles) */
export const DojoIconTile: React.FC<{
  children: React.ReactNode;
  active?: boolean;
  size?: 'sm' | 'md';
  tone?: 'cream' | 'sky' | 'jade' | 'gold' | 'muted';
  className?: string;
}> = ({ children, active = false, size = 'md', tone = 'cream', className = '' }) => {
  const bg =
    tone === 'sky'
      ? active
        ? 'linear-gradient(180deg, #EBF6FF 0%, #BDDDF4 100%)'
        : 'linear-gradient(180deg, #F1F6F9 0%, #D5E4EE 100%)'
      : tone === 'jade'
        ? active
          ? 'linear-gradient(180deg, #EBF9EE 0%, #BDE3C7 100%)'
          : 'linear-gradient(180deg, #F0F6F1 0%, #D3E6D8 100%)'
        : tone === 'gold'
          ? active
            ? 'linear-gradient(180deg, #FFF7DE 0%, #F0D28B 100%)'
            : 'linear-gradient(180deg, #FBF4E1 0%, #E7D2A1 100%)'
          : tone === 'muted'
            ? 'linear-gradient(180deg, #E2DDD1 0%, #CEC7B7 100%)'
            : active
              ? 'linear-gradient(180deg, #FFF9EB 0%, #EAD9B4 100%)'
              : 'linear-gradient(180deg, #F8F4EA 0%, #E7E0CE 100%)';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[6px] transition-transform duration-150 ${
        size === 'sm' ? 'h-10 w-10' : 'h-12 w-12 sm:h-13 sm:w-13'
      } ${className}`}
      style={{
        background: bg,
        border: '2.5px solid #2A1E15',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85), 0 2px 0 rgba(42,30,21,0.22)',
      }}
    >
      {children}
    </span>
  );
};

/* Tactile Cartoon-Inked Dojo Button (replaces modern flat web buttons) */
export const DojoWoodButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'amber' | 'sky' | 'jade' | 'crimson' | 'parchment';
  }
> = ({ variant = 'amber', className = '', children, ...props }) => {
  const styles: Record<string, React.CSSProperties> = {
    amber: {
      background: 'linear-gradient(180deg, #F6C85F 0%, #DE9629 100%)',
      color: '#23150B',
      border: '2.5px solid #24160C',
      boxShadow: 'inset 0 2px 0 rgba(255,248,214,0.72), 0 3px 0 #24160C',
    },
    sky: {
      background: 'linear-gradient(180deg, #5AA9DB 0%, #2D78AB 100%)',
      color: '#FFFDF7',
      border: '2.5px solid #172B3A',
      boxShadow: 'inset 0 2px 0 rgba(209,239,255,0.52), 0 3px 0 #172B3A',
    },
    jade: {
      background: 'linear-gradient(180deg, #6BC084 0%, #3E8E57 100%)',
      color: '#FFFDF7',
      border: '2.5px solid #1B3422',
      boxShadow: 'inset 0 2px 0 rgba(212,245,220,0.52), 0 3px 0 #1B3422',
    },
    crimson: {
      background: 'linear-gradient(180deg, #DE675B 0%, #B13B30 100%)',
      color: '#FFF8F3',
      border: '2.5px solid #3B1612',
      boxShadow: 'inset 0 2px 0 rgba(255,214,209,0.45), 0 3px 0 #3B1612',
    },
    parchment: {
      background: 'linear-gradient(180deg, #FAF6EB 0%, #E4D8BE 100%)',
      color: '#261910',
      border: '2.5px solid #2A1E15',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85), 0 3px 0 #2A1E15',
    },
  };

  return (
    <button
      {...props}
      style={{ ...styles[variant], ...props.style }}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm sm:text-[15px] font-bold leading-none transition-all duration-150 hover:brightness-105 hover:-translate-y-[1px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#C97A12] ${className}`}
    >
      {children}
    </button>
  );
};

/* Hand-Inked Illustrated Dojo Icons */
export const DojoDuelPlayersIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
    {/* Two crossed fighter silhouettes / headbands */}
    <circle cx="16" cy="16" r="6" fill="#E6F2FA" stroke="#1C2E3A" strokeWidth="2.4" />
    <path d="M6 36 C7 27 11 23 16 23 C21 23 24.5 27 25.5 36 Z" fill="#5AA9DB" stroke="#1C2E3A" strokeWidth="2.4" strokeLinejoin="round" />
    <circle cx="32" cy="16" r="6" fill="#FDEBD3" stroke="#2A1E15" strokeWidth="2.4" />
    <path d="M22.5 36 C23.5 27 27 23 32 23 C37 23 41 27 42 36 Z" fill="#DC7644" stroke="#2A1E15" strokeWidth="2.4" strokeLinejoin="round" />
    {/* Headband knot accent */}
    <line x1="10.5" y1="14.5" x2="21.5" y2="14.5" stroke="#1C2E3A" strokeWidth="2.2" />
    <line x1="26.5" y1="14.5" x2="37.5" y2="14.5" stroke="#2A1E15" strokeWidth="2.2" />
    {/* Duel clash star in middle */}
    <path d="M24 20 L25.8 24.2 L30 25.5 L25.8 26.8 L24 31 L22.2 26.8 L18 25.5 L22.2 24.2 Z" fill="#F7D260" stroke="#2A1E15" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export const DojoTrainingBotIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
    {/* Wooden dojo training dummy / post */}
    <rect x="20" y="9" width="8" height="30" rx="2" fill="#B6865A" stroke="#231912" strokeWidth="2.4" />
    <rect x="14" y="10" width="20" height="10" rx="3" fill="#D5AD7C" stroke="#231912" strokeWidth="2.4" />
    {/* Wooden training arms */}
    <rect x="7" y="23" width="34" height="5" rx="2" fill="#A07249" stroke="#231912" strokeWidth="2.3" />
    {/* Bamboo training headband */}
    <rect x="13" y="11.5" width="22" height="3.5" fill="#46965E" stroke="#231912" strokeWidth="1.5" />
    {/* Determined inked eyes */}
    <line x1="18" y1="17" x2="21.5" y2="18" stroke="#231912" strokeWidth="2" strokeLinecap="round" />
    <line x1="30" y1="17" x2="26.5" y2="18" stroke="#231912" strokeWidth="2" strokeLinecap="round" />
    {/* Base stand */}
    <path d="M13 39 L35 39 L38 42 L10 42 Z" fill="#7C5435" stroke="#231912" strokeWidth="2.2" strokeLinejoin="round" />
  </svg>
);

export const DojoTatamiMatIcon: React.FC<{ occupied?: boolean }> = ({ occupied = false }) => (
  <svg viewBox="0 0 72 34" className="h-8 w-16 sm:h-9 sm:w-20 shrink-0" aria-hidden="true">
    {/* Perspective straw tatami mat */}
    <polygon
      points="12,5 60,5 69,29 3,29"
      fill={occupied ? '#F3D2CE' : '#EDE2B6'}
      stroke="#231912"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    {/* Colored cloth border trim */}
    <line x1="12" y1="5" x2="3" y2="29" stroke={occupied ? '#A3382F' : '#4E8F5F'} strokeWidth="4.2" />
    <line x1="60" y1="5" x2="69" y2="29" stroke={occupied ? '#A3382F' : '#4E8F5F'} strokeWidth="4.2" />
    {/* Woven straw lines */}
    <line x1="14" y1="12" x2="58" y2="12" stroke="#9F9063" strokeWidth="1.5" opacity="0.55" />
    <line x1="10" y1="18" x2="62" y2="18" stroke="#9F9063" strokeWidth="1.5" opacity="0.55" />
    <line x1="6" y1="24" x2="66" y2="24" stroke="#9F9063" strokeWidth="1.5" opacity="0.55" />
  </svg>
);

export const DojoScrollIcon: React.FC<{ light?: boolean }> = ({ light = false }) => (
  <svg viewBox="0 0 36 36" className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true">
    <rect x="6" y="7" width="24" height="22" rx="3" fill={light ? '#FFF4D6' : '#F4EAD0'} stroke="#231912" strokeWidth="2.5" />
    <rect x="3" y="5" width="30" height="5" rx="2.5" fill="#B68452" stroke="#231912" strokeWidth="2.2" />
    <rect x="3" y="26" width="30" height="5" rx="2.5" fill="#9A693D" stroke="#231912" strokeWidth="2.2" />
    <line x1="11" y1="15" x2="25" y2="15" stroke="#4E3524" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="11" y1="20.5" x2="21" y2="20.5" stroke="#4E3524" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const DojoCardsBadgeIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true">
    <rect x="6" y="6" width="16" height="22" rx="2.5" transform="rotate(-10 14 17)" fill="#F3D89A" stroke="#231912" strokeWidth="2.3" />
    <rect x="14" y="8" width="16" height="22" rx="2.5" transform="rotate(9 22 19)" fill="#FFF8E6" stroke="#231912" strokeWidth="2.3" />
    <path d="M22.5 13.5 C24 16 26 17.5 25.8 20 C25.6 22 24.2 23.4 22.2 23.2 C20.2 23 19 21.5 19.3 19.5 C19.5 18 20.5 17.2 20.8 16.2 C21.2 17 21.8 17.2 22 16.5 C22.3 15.8 22.1 14.6 22.5 13.5 Z" fill="#E0642A" stroke="#231912" strokeWidth="1.4" />
  </svg>
);
