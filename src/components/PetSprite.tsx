import React from 'react';
import type { PetEmoteReaction } from '../data/worldCatalog';
import type { PetMoveStyle } from '../types';

export interface PetSpriteProps {
  name: string;
  imageUrl: string;
  moveStyle: PetMoveStyle;
  facing?: 'left' | 'right';
  isMoving?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
  fedAt?: number;
  reaction?: PetEmoteReaction | null;
  reactionAt?: number;
  reactionDurationMs?: number;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PetSpriteProps['size']>, string> = {
  sm: 'w-[68px] h-[68px] sm:w-[80px] sm:h-[80px]',
  md: 'w-[84px] h-[84px] sm:w-[96px] sm:h-[96px]',
  lg: 'w-[116px] h-[116px] sm:w-[136px] sm:h-[136px]',
};

const HEARTS = [
  { id: 1, x: -16, delay: 0 },
  { id: 2, x: 0, delay: 0.14 },
  { id: 3, x: 16, delay: 0.28 },
];

export function PetSprite({
  name,
  imageUrl,
  moveStyle,
  facing = 'right',
  isMoving = false,
  size = 'md',
  showName = true,
  fedAt = 0,
  reaction = null,
  reactionAt = 0,
  reactionDurationMs = 3400,
  className = '',
}: PetSpriteProps) {
  const now = Date.now();
  const isHappy = fedAt > 0 && now - fedAt < 2200;
  const isReacting =
    Boolean(reaction && reaction !== 'none' && reactionAt > 0 && now - reactionAt < reactionDurationMs) && !isHappy;

  const animClass = isHappy
    ? 'gz-pet-happy'
    : isReacting && reaction
      ? `gz-pet-react-${reaction}`
      : isMoving
        ? `gz-pet-move-${moveStyle}`
        : `gz-pet-idle-${moveStyle}`;

  return (
    <div className={`relative flex flex-col items-center select-none ${className}`}>
      {showName && (
        <div className="mb-0.5 max-w-[104px] truncate rounded-full bg-[#3A2418]/85 border border-[#FBBF24]/70 px-2 py-0.5 text-[10px] font-extrabold text-[#FFFDF5] shadow-md whitespace-nowrap">
          {name}
        </div>
      )}

      <div className="relative flex items-center justify-center">
        {isHappy && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 flex items-center justify-center z-20"
          >
            {HEARTS.map((h) => (
              <span
                key={`${fedAt}-${h.id}`}
                style={{
                  left: `${h.x}px`,
                  animationDelay: `${h.delay}s`,
                }}
                className="gz-pet-heart absolute text-base leading-none drop-shadow"
              >
                ❤️
              </span>
            ))}
          </div>
        )}

        {isReacting && reaction && (
          <div
            key={`react-${reaction}-${reactionAt}`}
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20"
          >
            {reaction === 'sleep' && (
              <span
                className="gz-fx-rise inline-block text-xs font-black text-indigo-100 drop-shadow-[0_1px_3px_rgba(15,23,42,0.9)]"
                style={{ '--fx-dx': '8px' } as React.CSSProperties}
              >
                zZ
              </span>
            )}
            {reaction === 'dance' && (
              <span
                className="gz-fx-rise inline-block text-sm font-black text-amber-300 drop-shadow-[0_1px_3px_rgba(15,23,42,0.9)]"
                style={{ '--fx-dx': '6px' } as React.CSSProperties}
              >
                ♪
              </span>
            )}
            {reaction === 'play' && (
              <span
                className="gz-fx-rise inline-block text-xs font-black text-pink-300 drop-shadow-[0_1px_3px_rgba(15,23,42,0.9)]"
                style={{ '--fx-dx': '-6px' } as React.CSSProperties}
              >
                ✦
              </span>
            )}
            {reaction === 'cheer' && (
              <span
                className="gz-fx-rise inline-block text-xs font-black text-yellow-300 drop-shadow-[0_1px_3px_rgba(15,23,42,0.9)]"
                style={{ '--fx-dx': '4px' } as React.CSSProperties}
              >
                ★
              </span>
            )}
            {reaction === 'curious' && (
              <span className="gz-fx-pop inline-block rounded-full bg-amber-300 text-[#3A2006] border border-[#4A2E1B] px-1.5 text-[10px] font-black shadow">
                ?
              </span>
            )}
            {reaction === 'comfort' && (
              <span
                className="gz-fx-rise inline-block text-xs font-black text-rose-400 drop-shadow"
                style={{ '--fx-dx': '0px' } as React.CSSProperties}
              >
                ❤
              </span>
            )}
          </div>
        )}

        <div
          className={`relative ${SIZE_CLASSES[size]} flex items-end justify-center ${animClass}`}
          style={{
            transformOrigin: '50% 90%',
          }}
        >
          <img
            src={imageUrl}
            alt={name}
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-bottom drop-shadow-[0_6px_8px_rgba(15,23,42,0.34)] transition-transform duration-150"
            style={{
              transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)',
            }}
          />
        </div>
      </div>

      {/* Soft contact shadow beneath pet */}
      <div
        aria-hidden="true"
        className="w-12 h-2.5 -mt-1.5 rounded-full bg-slate-950/32 blur-[2px] pointer-events-none"
      />
    </div>
  );
}
