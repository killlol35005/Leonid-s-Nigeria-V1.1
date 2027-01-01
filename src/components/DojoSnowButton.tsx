import React from 'react';
import { Loader2 } from 'lucide-react';

export type DojoButtonVariant = 'blue' | 'purple' | 'emerald' | 'amber' | 'wood';

export interface DojoSnowButtonProps {
  label: string;
  variant?: DojoButtonVariant;
  icon?: 'swords' | 'friends' | React.ReactNode;
  size?: 'lg' | 'md' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

const INNER_GRADIENTS: Record<DojoButtonVariant, { top: string; mid: string; bot: string; glow: string }> = {
  blue: { top: '#4FD1FF', mid: '#0EA5E9', bot: '#1D4ED8', glow: 'rgba(56,189,248,0.55)' },
  purple: { top: '#D88CFF', mid: '#9333EA', bot: '#6B21A8', glow: 'rgba(192,132,252,0.55)' },
  emerald: { top: '#6EE7B7', mid: '#10B981', bot: '#047857', glow: 'rgba(52,211,153,0.48)' },
  amber: { top: '#FDE047', mid: '#F59E0B', bot: '#B45309', glow: 'rgba(251,191,36,0.52)' },
  wood: { top: '#B46930', mid: '#854218', bot: '#5C2B0C', glow: 'rgba(217,119,6,0.32)' },
};

function CrossedSwordsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 88" className={className} aria-hidden="true">
      {/* Radiant starburst behind swords */}
      <g opacity="0.85">
        <polygon
          points="44,4 50,30 76,18 58,40 84,48 56,52 68,78 44,58 20,78 32,52 4,48 30,40 12,18 38,30"
          fill="#E0F7FF"
          opacity="0.7"
        />
      </g>
      {/* Left sword (blade down-right to up-left -> hilt bottom-right) */}
      <g transform="rotate(-44 44 44)">
        <path
          d="M38 14 L44 4 L50 14 L50 56 L38 56 Z"
          fill="url(#gzSwordBladeA)"
          stroke="#1C1926"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <line x1="44" y1="8" x2="44" y2="54" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.85" />
        {/* Gold crossguard */}
        <rect x="29" y="54" width="30" height="9" rx="4.5" fill="#FACC15" stroke="#1C1926" strokeWidth="3.5" />
        {/* Leather grip */}
        <rect x="38.5" y="63" width="11" height="14" rx="3" fill="#9A3412" stroke="#1C1926" strokeWidth="3.4" />
        {/* Gold pommel */}
        <circle cx="44" cy="79" r="5.5" fill="#F59E0B" stroke="#1C1926" strokeWidth="3.2" />
      </g>
      {/* Right sword (overlapping) */}
      <g transform="rotate(44 44 44)">
        <path
          d="M38 14 L44 4 L50 14 L50 56 L38 56 Z"
          fill="url(#gzSwordBladeB)"
          stroke="#1C1926"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <line x1="44" y1="8" x2="44" y2="54" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.9" />
        {/* Gold crossguard */}
        <rect x="29" y="54" width="30" height="9" rx="4.5" fill="#FACC15" stroke="#1C1926" strokeWidth="3.5" />
        {/* Leather grip */}
        <rect x="38.5" y="63" width="11" height="14" rx="3" fill="#9A3412" stroke="#1C1926" strokeWidth="3.4" />
        {/* Gold pommel */}
        <circle cx="44" cy="79" r="5.5" fill="#F59E0B" stroke="#1C1926" strokeWidth="3.2" />
      </g>
      <defs>
        <linearGradient id="gzSwordBladeA" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="gzSwordBladeB" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="48%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function FriendsGlowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 84" className={className} aria-hidden="true">
      {/* Golden spark rays above */}
      <g fill="#FDE047" stroke="#1C1926" strokeWidth="2.8" strokeLinejoin="round">
        <path d="M18 16 L24 32 L14 34 L10 21 Z" />
        <path d="M68 12 L75 18 L63 32 L57 26 Z" />
        <path d="M44 6 L51 8 L48 22 L42 22 Z" />
      </g>
      {/* Back purple/pink friend silhouette */}
      <g>
        <path
          d="M44 69 C44 53, 74 53, 74 69 Z"
          fill="url(#gzFriendPink)"
          stroke="#1C1926"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <circle cx="59" cy="43" r="11" fill="url(#gzFriendPink)" stroke="#1C1926" strokeWidth="3.8" />
        <ellipse cx="55" cy="39" rx="3.5" ry="2.2" fill="#FFFFFF" opacity="0.7" />
      </g>
      {/* Front bright blue friend silhouette */}
      <g>
        <path
          d="M12 74 C12 52, 54 52, 54 74 C54 76, 52 78, 49 78 L17 78 C14 78, 12 76, 12 74 Z"
          fill="url(#gzFriendBlue)"
          stroke="#1C1926"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <ellipse cx="26" cy="64" rx="8" ry="4" fill="#E0F2FE" opacity="0.5" transform="rotate(-14 26 64)" />
        <circle cx="33" cy="39" r="14" fill="url(#gzFriendBlue)" stroke="#1C1926" strokeWidth="4" />
        <ellipse cx="28" cy="34" rx="5" ry="3" fill="#FFFFFF" opacity="0.75" transform="rotate(-20 28 34)" />
      </g>
      <defs>
        <linearGradient id="gzFriendBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="gzFriendPink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="55%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#7E22CE" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * Interactive carved-wood, snow-draped, cyan-crystal-topped GameZone button
 * faithfully recreating the user's supplied Card Dojo design concept as real UI.
 */
export function DojoSnowButton({
  label,
  variant = 'blue',
  icon,
  size = 'lg',
  loading = false,
  disabled = false,
  onClick,
  className = '',
  ariaLabel,
}: DojoSnowButtonProps) {
  const pal = INNER_GRADIENTS[variant];
  const isLg = size === 'lg';
  const isSm = size === 'sm';
  const showDecor = !isSm;

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      aria-label={ariaLabel || label}
      className={`group relative inline-flex items-center justify-center select-none transition-all duration-150 ${
        disabled || loading
          ? 'opacity-65 cursor-not-allowed'
          : 'cursor-pointer hover:scale-[1.035] hover:-translate-y-0.5 active:scale-[0.97] active:translate-y-0.5'
      } ${className}`}
      style={{
        filter: `drop-shadow(0 ${isLg ? 10 : 5}px ${isLg ? 16 : 9}px rgba(15, 23, 42, 0.45))`,
      }}
    >
      {/* Top-right Glowing Cyan Ice Crystal Cluster (perched on the snowbank, matching user concept) */}
      {showDecor && (
        <svg
          viewBox="0 0 64 52"
          aria-hidden="true"
          className={`pointer-events-none absolute -top-5 -right-1 z-20 transition-transform duration-200 group-hover:scale-110 ${
            isLg ? 'w-14 h-11' : 'w-10 h-8 -top-3.5'
          }`}
        >
          <ellipse cx="34" cy="30" rx="20" ry="12" fill="#22D3EE" opacity="0.32" />
          <polygon points="18,46 11,22 21,15 30,44" fill="#0284C7" stroke="#18223A" strokeWidth="3.2" strokeLinejoin="round" />
          <polygon points="44,44 51,18 60,26 52,46" fill="#0369A1" stroke="#18223A" strokeWidth="3.2" strokeLinejoin="round" />
          <polygon points="26,48 37,5 49,48" fill="#22D3EE" stroke="#18223A" strokeWidth="3.4" strokeLinejoin="round" />
          <polygon points="37,9 29,44 37,44" fill="#CFFAFE" opacity="0.88" />
        </svg>
      )}

      {/* Carved Wood Outer Pill Frame */}
      <div
        className={`relative flex items-center justify-center rounded-full border-[4px] border-[#1D1318] ${
          isLg ? 'p-[9px] min-w-[270px] sm:min-w-[335px]' : isSm ? 'p-[4px]' : 'p-[6px] min-w-[180px]'
        }`}
        style={{
          background: 'linear-gradient(180deg, #C7742F 0%, #9A4A18 46%, #6B2E0B 100%)',
          boxShadow: 'inset 0 2px 0 rgba(255,220,170,0.45), inset 0 -4px 0 rgba(40,14,4,0.6)',
        }}
      >
        {/* Subtle woodgrain streaks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-[3px] h-[2px] rounded-full bg-[#FBBF7A]/35"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 bottom-[3px] h-[2px] rounded-full bg-[#3D1605]/55"
        />

        {/* Glossy Inner Pill */}
        <div
          className={`relative w-full flex items-center justify-center rounded-full border-[3px] border-[#1A1320] overflow-hidden ${
            isLg
              ? 'px-7 py-3.5 gap-3'
              : isSm
                ? 'px-4 py-1.5 gap-1.5'
                : 'px-5 py-2 gap-2'
          }`}
          style={{
            background: `linear-gradient(180deg, ${pal.top} 0%, ${pal.mid} 48%, ${pal.bot} 100%)`,
            boxShadow: `inset 0 4px 10px rgba(255,255,255,0.42), inset 0 -6px 12px rgba(0,0,0,0.32), 0 0 22px ${pal.glow}`,
          }}
        >
          {/* Upper curved glossy highlight sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[3px] inset-x-4 h-[44%] rounded-full bg-gradient-to-b from-white/55 via-white/18 to-transparent"
          />

          {/* Shimmer sweep on hover */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />

          {/* Bold White Hebrew Text (on right side in RTL) */}
          <span
            className={`relative z-10 font-black tracking-tight text-white whitespace-nowrap ${
              isLg ? 'text-[26px] sm:text-[32px] leading-none' : isSm ? 'text-xs leading-tight' : 'text-base sm:text-lg leading-none'
            }`}
            style={{
              WebkitTextStroke: isLg ? '6px #181326' : isSm ? '2.5px #181326' : '4px #181326',
              paintOrder: 'stroke fill',
              textShadow: isLg ? '0 4px 0 #181326' : '0 2px 0 #181326',
            }}
          >
            {label}
          </span>

          {/* Custom Cartoon Icon (on left side in RTL) */}
          {loading ? (
            <Loader2
              className={`relative z-10 animate-spin text-white drop-shadow-[0_2px_0_#181326] shrink-0 ${
                isLg ? 'w-10 h-10' : isSm ? 'w-4 h-4' : 'w-6 h-6'
              }`}
              aria-hidden="true"
            />
          ) : icon === 'swords' ? (
            <CrossedSwordsIcon
              className={`relative z-10 shrink-0 -my-3 drop-shadow-[0_3px_2px_rgba(15,23,42,0.5)] ${
                isLg ? 'w-16 h-16 sm:w-[70px] sm:h-[70px]' : 'w-9 h-9'
              }`}
            />
          ) : icon === 'friends' ? (
            <FriendsGlowIcon
              className={`relative z-10 shrink-0 -my-3 drop-shadow-[0_3px_2px_rgba(15,23,42,0.5)] ${
                isLg ? 'w-16 h-16 sm:w-[70px] sm:h-[70px]' : 'w-9 h-9'
              }`}
            />
          ) : (
            icon && <span className="relative z-10 shrink-0 text-white drop-shadow-[0_2px_0_#181326]">{icon}</span>
          )}
        </div>

        {/* Puffy Snowdrift Cap — Top-Left */}
        {showDecor && (
          <svg
            viewBox="0 0 120 42"
            aria-hidden="true"
            className={`pointer-events-none absolute z-30 ${
              isLg ? '-top-[18px] left-1 w-[112px]' : '-top-[11px] left-1 w-[74px]'
            }`}
          >
            <path
              d="M4 34 C3 14, 24 2, 46 6 C60 8, 72 15, 88 15 C102 15, 114 20, 116 26 C117 30, 108 32, 92 29 C76 26, 62 24, 46 28 C30 31, 14 40, 4 34 Z"
              fill="#F0FAFF"
              stroke="#18223A"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <path
              d="M8 31 C20 35, 36 27, 50 24 C66 21, 82 25, 108 26 C100 30, 82 29, 64 27 C46 26, 26 37, 8 31 Z"
              fill="#93D5FA"
              opacity="0.72"
            />
            <ellipse cx="42" cy="14" rx="22" ry="5" fill="#FFFFFF" opacity="0.95" />
          </svg>
        )}

        {/* Puffy Snowdrift Cap — Top-Right (with icicle drip!) */}
        {showDecor && (
          <svg
            viewBox="0 0 128 50"
            aria-hidden="true"
            className={`pointer-events-none absolute z-30 ${
              isLg ? '-top-[16px] right-0 w-[114px]' : '-top-[10px] right-0 w-[72px]'
            }`}
          >
            <path
              d="M6 18 C20 8, 44 6, 66 8 C88 10, 112 18, 122 30 C125 34, 118 39, 108 34 C96 29, 86 24, 72 28 C66 30, 62 46, 56 46 C50 46, 52 29, 44 26 C32 22, 16 25, 6 18 Z"
              fill="#F0FAFF"
              stroke="#18223A"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <path
              d="M14 19 C32 21, 46 22, 56 42 C60 40, 63 26, 76 24 C90 22, 102 28, 116 32 C104 32, 92 26, 74 27 C62 28, 59 45, 55 44 C51 43, 52 27, 42 24 C30 20, 20 22, 14 19 Z"
              fill="#93D5FA"
              opacity="0.72"
            />
            <ellipse cx="64" cy="14" rx="26" ry="4.5" fill="#FFFFFF" opacity="0.95" />
          </svg>
        )}

        {/* Small Puffy Snow Accent — Bottom-Left */}
        {isLg && (
          <svg
            viewBox="0 0 64 26"
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[7px] left-5 w-[56px] z-30"
          >
            <path
              d="M4 12 C14 2, 34 4, 48 12 C56 16, 60 22, 46 22 C30 22, 16 24, 6 18 Z"
              fill="#EAF7FF"
              stroke="#18223A"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M10 17 C24 21, 40 20, 50 18" fill="none" stroke="#93D5FA" strokeWidth="4" strokeLinecap="round" />
          </svg>
        )}

        {/* Small Puffy Snow Accent — Bottom-Right */}
        {isLg && (
          <svg
            viewBox="0 0 64 26"
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[6px] right-4 w-[52px] z-30"
          >
            <path
              d="M6 16 C16 6, 36 4, 52 10 C60 13, 60 21, 46 22 C30 23, 14 23, 6 16 Z"
              fill="#EAF7FF"
              stroke="#18223A"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M10 18 C24 21, 38 20, 52 17" fill="none" stroke="#93D5FA" strokeWidth="4" strokeLinecap="round" />
          </svg>
        )}
      </div>
    </button>
  );
}
