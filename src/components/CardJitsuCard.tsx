import React from 'react';
import { Flame, Snowflake, Waves } from 'lucide-react';
import {
  CARD_JITSU_COLORS,
  ELEMENT_NAMES_HE,
  type CardJitsuColor,
  type CardJitsuElement,
} from '../game/cardJitsu/rules';
import { ExactCardBack } from './storybookTheme';

export function ElementEmblem({
  element,
  className = 'w-4 h-4',
}: {
  element: CardJitsuElement;
  className?: string;
}) {
  if (element === 'fire') {
    return <Flame className={className} style={{ color: '#FDE047', fill: '#EA580C' }} />;
  }
  if (element === 'water') {
    return <Waves className={className} style={{ color: '#E0F2FE', fill: '#0284C7' }} />;
  }
  return <Snowflake className={className} style={{ color: '#FFFFFF' }} />;
}

export interface CardJitsuCardProps {
  id: string;
  name: string;
  imageUrl?: string;
  element: CardJitsuElement;
  power: number;
  color: CardJitsuColor;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  faceDown?: boolean;
  frameless?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CardJitsuCardProps['size']>, {
  outer: string;
  badge: string;
  icon: string;
  power: string;
  title: string;
  padding: string;
}> = {
  xs: {
    outer: 'w-14 h-20 rounded-lg border-2',
    badge: 'w-5 h-5',
    icon: 'w-3 h-3',
    power: 'text-xs',
    title: 'text-[8px]',
    padding: 'p-1',
  },
  sm: {
    outer: 'w-20 h-28 rounded-xl border-[3px]',
    badge: 'w-7 h-7',
    icon: 'w-4 h-4',
    power: 'text-sm',
    title: 'text-[10px]',
    padding: 'p-1.5',
  },
  md: {
    outer: 'w-[110px] h-[156px] sm:w-[126px] sm:h-[178px] rounded-2xl border-4',
    badge: 'w-9 h-9',
    icon: 'w-5 h-5',
    power: 'text-lg',
    title: 'text-[11px]',
    padding: 'p-1.5',
  },
  lg: {
    outer: 'w-[144px] h-[204px] sm:w-[172px] sm:h-[244px] rounded-2xl border-[5px]',
    badge: 'w-11 h-11',
    icon: 'w-6 h-6',
    power: 'text-2xl',
    title: 'text-xs sm:text-sm',
    padding: 'p-2',
  },
};

const FRAMELESS_SIZE_CLASSES: Record<NonNullable<CardJitsuCardProps['size']>, {
  box: string;
  icon: string;
  power: string;
  badgePad: string;
}> = {
  xs: {
    box: 'w-12 aspect-[2/3]',
    icon: 'w-2.5 h-2.5',
    power: 'text-[11px]',
    badgePad: 'px-1 py-0.5',
  },
  sm: {
    box: 'w-[76px] sm:w-[88px] aspect-[2/3]',
    icon: 'w-3.5 h-3.5',
    power: 'text-xs',
    badgePad: 'px-1 py-0.5',
  },
  md: {
    box: 'w-[clamp(52px,8.2vw,108px)] aspect-[2/3]',
    icon: 'w-3.5 h-3.5 sm:w-4 sm:h-4',
    power: 'text-xs sm:text-base',
    badgePad: 'px-1 py-0.5 sm:px-1.5',
  },
  lg: {
    box: 'w-[clamp(112px,14vw,176px)] aspect-[2/3]',
    icon: 'w-5 h-5 sm:w-6 sm:h-6',
    power: 'text-lg sm:text-2xl',
    badgePad: 'px-1.5 py-1',
  },
};

export const CardJitsuCard: React.FC<CardJitsuCardProps> = ({
  name,
  imageUrl,
  element,
  power,
  color,
  rarity = 'common',
  size = 'md',
  selected = false,
  disabled = false,
  highlighted = false,
  faceDown = false,
  frameless = false,
  onClick,
  className = '',
}) => {
  const cMeta = CARD_JITSU_COLORS[color] || CARD_JITSU_COLORS.blue;
  const sc = SIZE_CLASSES[size];

  const elemBg =
    element === 'fire'
      ? 'linear-gradient(145deg, #F97316, #B91C1C)'
      : element === 'water'
        ? 'linear-gradient(145deg, #0EA5E9, #1D4ED8)'
        : 'linear-gradient(145deg, #7DD3FC, #0284C7)';

  if (faceDown) {
    const backSize = frameless
      ? FRAMELESS_SIZE_CLASSES[size].box
      : size === 'xs'
        ? 'w-14 h-20'
        : size === 'sm'
          ? 'w-20 h-28'
          : size === 'lg'
            ? 'w-[144px] h-[204px] sm:w-[172px] sm:h-[244px]'
            : 'w-[110px] h-[156px] sm:w-[126px] sm:h-[178px]';
    return (
      <div
        className={`${backSize} relative flex shrink-0 items-center justify-center select-none ${className}`}
      >
        <ExactCardBack alt="גב קלף" />
      </div>
    );
  }

  const interactive = Boolean(onClick && !disabled);

  /* Frameless battle card mode: pure original artwork, zero outer frame, zero background, keeping only the element medallion and power number */
  if (frameless) {
    const fs = FRAMELESS_SIZE_CLASSES[size];
    return (
      <button
        type="button"
        onClick={interactive ? onClick : undefined}
        disabled={!interactive && Boolean(onClick)}
        aria-label={`${name} - ${ELEMENT_NAMES_HE[element]} - חוזק ${power}`}
        className={`${fs.box} relative block shrink-0 bg-transparent p-0 border-0 outline-none select-none transition-transform duration-150 ease-out ${
          interactive
            ? 'cursor-pointer hover:-translate-y-2.5 hover:scale-[1.06] hover:z-20 active:scale-[0.97] focus-visible:scale-[1.06] focus-visible:-translate-y-2'
            : 'cursor-default'
        } ${selected ? '-translate-y-3 scale-[1.07] z-20' : ''} ${
          highlighted ? 'scale-[1.06] z-20' : ''
        } ${disabled && !selected ? 'opacity-55 saturate-75' : ''} ${className}`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="block h-full w-full object-contain select-none"
            draggable={false}
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-1"
            style={{ background: elemBg }}
          >
            <ElementEmblem element={element} className="h-9 w-9" />
            <span className="text-[11px] font-bold text-white text-center px-1 leading-tight">
              {name}
            </span>
          </div>
        )}

        {/* Preserved Card-Jitsu elemental medallion & power badge (explicitly retained) */}
        <div
          className={`pointer-events-none absolute top-1 left-1 flex flex-col items-center rounded-lg border-2 border-white/95 shadow-md ${fs.badgePad}`}
          style={{ background: elemBg }}
        >
          <ElementEmblem element={element} className={fs.icon} />
          <span
            className={`${fs.power} font-black leading-none text-white tabular-nums`}
            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.85)' }}
          >
            {power}
          </span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={interactive ? onClick : undefined}
      disabled={!interactive && Boolean(onClick)}
      aria-label={`${name} - ${ELEMENT_NAMES_HE[element]} - חוזק ${power}`}
      className={`${sc.outer} ${sc.padding} relative flex shrink-0 flex-col overflow-hidden text-right transition-all duration-200 select-none ${
        interactive
          ? 'cursor-pointer hover:-translate-y-3 hover:scale-105 hover:z-20 active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-300'
          : 'cursor-default'
      } ${selected ? '-translate-y-3 scale-105 ring-4 ring-amber-300 z-20' : ''} ${
        highlighted ? 'ring-4 ring-amber-300' : ''
      } ${disabled && !selected ? 'opacity-55 saturate-75' : ''} ${className}`}
      style={{
        background: `linear-gradient(160deg, ${cMeta.lightHex} 0%, ${cMeta.hex} 34%, ${cMeta.darkHex} 100%)`,
        borderColor: selected || highlighted ? '#FDE047' : cMeta.borderHex,
        boxShadow: selected || highlighted
          ? `0 0 28px rgba(250, 204, 21, 0.8), 0 14px 28px rgba(0,0,0,0.45)`
          : `0 10px 20px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.45)`,
      }}
    >
      {/* Card artwork frame */}
      <div className="relative flex-1 overflow-hidden rounded-lg border-2 border-white/80 bg-slate-900 shadow-inner">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: elemBg }}
          >
            <ElementEmblem element={element} className="h-10 w-10" />
          </div>
        )}

        {/* Authentic top-left Card-Jitsu elemental medallion & power */}
        <div
          className="absolute top-1 left-1 flex flex-col items-center rounded-lg border-2 border-white/90 px-1 py-0.5 shadow-md"
          style={{ background: elemBg }}
        >
          <ElementEmblem element={element} className={sc.icon} />
          <span
            className={`${sc.power} font-black leading-none text-white tabular-nums`}
            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
          >
            {power}
          </span>
        </div>

        {/* Rarity corner shimmer for epic/legendary */}
        {(rarity === 'legendary' || rarity === 'epic') && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                rarity === 'legendary'
                  ? 'linear-gradient(135deg, rgba(253,224,71,0.28) 0%, transparent 45%, rgba(251,191,36,0.18) 100%)'
                  : 'linear-gradient(135deg, rgba(216,180,254,0.2) 0%, transparent 48%)',
            }}
          />
        )}
      </div>

      {/* Bottom card nameplate matching card's Card-Jitsu color */}
      {size !== 'xs' && (
        <div
          className="mt-1 flex items-center justify-center rounded-md px-1 py-0.5 text-center"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.42)' }}
        >
          <span
            className={`${sc.title} truncate font-extrabold leading-tight text-white`}
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.75)' }}
          >
            {name}
          </span>
        </div>
      )}
    </button>
  );
};
