import React from 'react';
import {
  BELT_MAP,
  CARD_JITSU_COLORS,
  getBeltForPoints,
  type CardJitsuBeltId,
  type CardJitsuElement,
  type CardJitsuWonCard,
} from '../game/cardJitsu/rules';
import { ElementEmblem } from './CardJitsuCard';

export const DojoBeltGraphic: React.FC<{
  beltId: CardJitsuBeltId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isNinja?: boolean;
  className?: string;
}> = ({ beltId, size = 'md', isNinja = false, className = '' }) => {
  const belt = BELT_MAP[beltId] || BELT_MAP.none;
  const dims =
    size === 'xs'
      ? { w: 42, h: 18 }
      : size === 'sm'
        ? { w: 68, h: 28 }
        : size === 'lg'
          ? { w: 180, h: 72 }
          : { w: 106, h: 42 };

  const stroke = beltId === 'white' ? '#64748B' : beltId === 'black' ? '#F59E0B' : '#0F172A';

  return (
    <svg
      width={dims.w}
      height={dims.h}
      viewBox="0 0 120 48"
      className={`shrink-0 drop-shadow-md ${className}`}
      aria-label={isNinja ? 'חגורת נינג׳ה שחורה' : belt.label}
    >
      {/* Hanging tails */}
      <path
        d="M52 24 L26 44 L38 46 L60 28 Z"
        fill={belt.colorHex}
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M68 24 L94 44 L82 46 L60 28 Z"
        fill={belt.colorHex}
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Main strap */}
      <rect
        x="6"
        y="12"
        width="108"
        height="16"
        rx="5"
        fill={belt.colorHex}
        stroke={stroke}
        strokeWidth="2.8"
      />
      {/* Highlight strip */}
      <rect
        x="10"
        y="15"
        width="100"
        height="4"
        rx="2"
        fill={belt.accentHex}
        opacity={beltId === 'black' ? 0.85 : 0.45}
      />
      {/* Gold trim on Black belt */}
      {beltId === 'black' && (
        <rect x="88" y="13" width="6" height="14" fill="#F59E0B" />
      )}
      {/* Center tied knot */}
      <path
        d="M49 9 Q60 6 71 9 L73 29 Q60 33 47 29 Z"
        fill={belt.knotHex}
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {isNinja && (
        <polygon points="60,12 65,19 60,26 55,19" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1" />
      )}
    </svg>
  );
};

export const BeltProgressBar: React.FC<{
  beltPoints: number;
  isNinja?: boolean;
  compact?: boolean;
}> = ({ beltPoints, isNinja = false, compact = false }) => {
  const info = getBeltForPoints(beltPoints);
  return (
    <div className={compact ? 'flex items-center gap-2.5' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <DojoBeltGraphic beltId={info.current.id} size={compact ? 'xs' : 'sm'} isNinja={isNinja} />
          <div>
            <div className={`${compact ? 'text-xs' : 'text-sm'} font-black text-amber-50 leading-tight`}>
              {isNinja ? 'נינג׳ה מאסטר' : info.current.label}
            </div>
            {!compact && (
              <div className="text-[11px] font-medium text-amber-200/80 tabular-nums">
                {info.next
                  ? `${info.pointsInTier} / ${info.pointsNeededForTier} נק׳ עד ${info.next.label}`
                  : 'הגעת לפסגת החגורות!'}
              </div>
            )}
          </div>
        </div>
        {compact && info.next && (
          <span className="text-[11px] font-bold text-amber-200/90 tabular-nums">
            {info.progressPct}%
          </span>
        )}
      </div>
      <div
        className={`relative overflow-hidden rounded-full bg-slate-950/70 ring-1 ring-amber-200/25 ${
          compact ? 'h-2 w-20 sm:w-28' : 'h-3 w-full'
        }`}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${info.progressPct}%`,
            background:
              info.current.id === 'black'
                ? 'linear-gradient(90deg, #F59E0B, #FDE047, #F59E0B)'
                : `linear-gradient(90deg, ${info.next?.colorHex || info.current.colorHex}, ${
                    info.next?.accentHex || info.current.accentHex
                  })`,
          }}
        />
      </div>
    </div>
  );
};

export const WonCardsRack: React.FC<{
  wonCards: CardJitsuWonCard[];
  winningCardIds?: Set<string>;
  side: 'me' | 'opp';
  align?: 'left' | 'right';
  theme?: 'dark' | 'dojo';
}> = ({ wonCards, winningCardIds, side, align = 'left', theme = 'dark' }) => {
  const columns: CardJitsuElement[] = ['fire', 'water', 'snow'];
  const isDojo = theme === 'dojo';

  return (
    <div
      className={`flex items-start gap-1 sm:gap-1.5 rounded-lg p-1 sm:p-1.5 ${
        align === 'right' ? 'flex-row-reverse' : 'flex-row'
      } ${
        isDojo
          ? 'border-[2.5px] border-[#261910] bg-gradient-to-b from-[#F6F0E1] to-[#E3D8BF] shadow-[0_3px_0_rgba(28,19,12,0.45)]'
          : 'rounded-2xl border border-amber-300/35 bg-slate-950/65 shadow-xl backdrop-blur-sm'
      }`}
    >
      {columns.map((el) => {
        const cards = wonCards.filter((c) => c.element === el);
        const headerBg = isDojo
          ? el === 'fire'
            ? 'rgba(220, 92, 42, 0.2)'
            : el === 'water'
              ? 'rgba(34, 128, 198, 0.18)'
              : 'rgba(84, 152, 186, 0.18)'
          : el === 'fire'
            ? 'rgba(234, 88, 12, 0.28)'
            : el === 'water'
              ? 'rgba(2, 132, 199, 0.28)'
              : 'rgba(125, 211, 252, 0.24)';
        return (
          <div
            key={`${side}_${el}`}
            className={`flex w-6 sm:w-9 flex-col items-center gap-0.5 rounded-md p-0.5 ${
              isDojo ? 'border border-[#2A1E15]/20' : ''
            }`}
            style={{ backgroundColor: headerBg }}
          >
            <ElementEmblem element={el} className="h-3 w-3 sm:h-4 sm:w-4" />
            <div className="flex min-h-[22px] sm:min-h-[30px] flex-col items-center">
              {cards.length === 0 ? (
                <div
                  className={`mt-1 h-3.5 w-4.5 sm:h-5 sm:w-6 rounded-[3px] border border-dashed ${
                    isDojo ? 'border-[#5C452F]/40' : 'border-white/25'
                  }`}
                />
              ) : (
                cards.map((wc, idx) => {
                  const meta = CARD_JITSU_COLORS[wc.color] || CARD_JITSU_COLORS.blue;
                  const isWinHighlight = winningCardIds?.has(`${wc.round}_${wc.cardId}`);
                  return (
                    <div
                      key={`${wc.round}_${wc.cardId}_${idx}`}
                      className={`relative flex h-5 w-6 sm:h-6 sm:w-7 items-center justify-center rounded-[4px] border-2 shadow-sm transition-transform ${
                        idx > 0 ? '-mt-2.5 sm:-mt-3' : ''
                      } ${isWinHighlight ? 'scale-110 ring-2 ring-amber-300 z-10' : ''}`}
                      style={{
                        backgroundColor: meta.hex,
                        borderColor: isWinHighlight ? '#FEF08A' : isDojo ? '#24160C' : meta.borderHex,
                      }}
                      title={`${wc.name} (${meta.label})`}
                    >
                      <ElementEmblem element={el} className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
