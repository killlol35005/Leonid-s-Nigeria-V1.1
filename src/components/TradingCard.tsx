import { Sword } from 'lucide-react';
import { ELEMENT_LABELS, RARITY_LABELS, type CatalogCard, type Rarity } from '../types';
import { CardVisual } from './CardVisual';
import { ElementBadge } from './ElementBadge';

export const RARITY_STYLES: Record<
  Rarity,
  { border: string; labelText: string; glow: string; surface: string; dot: string; mark: string; stripe: string }
> = {
  common: {
    border: 'border-white/[0.1] hover:border-white/[0.22]',
    labelText: 'text-slate-300',
    glow: 'hover:shadow-[0_14px_28px_rgba(0,0,0,0.45)]',
    surface: 'from-[#121622] to-[#0B0E17]',
    dot: 'bg-slate-400',
    mark: '●',
    stripe: '#64748B',
  },
  rare: {
    border: 'border-blue-400/35 hover:border-blue-400/65',
    labelText: 'text-blue-300',
    glow: 'hover:shadow-[0_16px_32px_rgba(0,0,0,0.5)]',
    surface: 'from-[#101829] to-[#0B0E17]',
    dot: 'bg-blue-400',
    mark: '◆',
    stripe: '#3B82F6',
  },
  epic: {
    border: 'border-violet-400/40 hover:border-violet-400/75',
    labelText: 'text-violet-300',
    glow: 'hover:shadow-[0_18px_36px_rgba(0,0,0,0.55)]',
    surface: 'from-[#171329] to-[#0B0E17]',
    dot: 'bg-violet-400',
    mark: '✦',
    stripe: '#8B5CF6',
  },
  legendary: {
    border: 'border-[#D4A853]/60 hover:border-[#E5C17B]',
    labelText: 'text-[#E5C17B]',
    glow: 'hover:shadow-[0_20px_42px_rgba(0,0,0,0.62)]',
    surface: 'from-[#1E1A14] to-[#0B0E17]',
    dot: 'bg-[#D4A853]',
    mark: '★',
    stripe: '#D4A853',
  },
};

interface TradingCardProps {
  card: CatalogCard;
  ownedCount?: number;
  onClick?: () => void;
  compact?: boolean;
  dimmed?: boolean;
  className?: string;
}

export function TradingCard({
  card,
  ownedCount,
  onClick,
  compact = false,
  dimmed = false,
  className = '',
}: TradingCardProps) {
  const rs = RARITY_STYLES[card.rarity];
  const countText =
    typeof ownedCount === 'number'
      ? ownedCount > 0
        ? `, ברשותך ${ownedCount} עותקים`
        : ', עדיין לא בבעלותך'
      : '';

  if (card.imageUrl) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${card.name}, יסוד ${ELEMENT_LABELS[card.element]}, נדירות ${RARITY_LABELS[card.rarity]}, חוזק ${card.power}, שווי ${card.coinValue} מטבעות${countText}`}
        className={`group relative w-full flex items-center justify-center bg-transparent border-0 p-0 transition-transform duration-200 hover:-translate-y-1 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
          dimmed ? 'opacity-55 grayscale-[0.4]' : ''
        } ${className}`}
      >
        <div className="w-full aspect-[1056/1489] flex items-center justify-center">
          <CardVisual card={card} cleanFrame />
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${card.name}, יסוד ${ELEMENT_LABELS[card.element]}, נדירות ${RARITY_LABELS[card.rarity]}, חוזק ${card.power}, שווי ${card.coinValue} מטבעות${countText}`}
      className={`group relative w-full text-right rounded-xl border bg-gradient-to-b ${rs.surface} ${rs.border} ${rs.glow} transition-all duration-200 hover:-translate-y-0.5 overflow-hidden cursor-pointer shadow-[0_8px_22px_rgba(0,0,0,0.34)] ${
        dimmed ? 'opacity-55 grayscale-[0.4]' : ''
      } ${className}`}
    >
      {/* Subtle top tier hairline */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-[2px] z-20 opacity-80"
        style={{ backgroundColor: rs.stripe }}
      />

      {/* Restrained satin sheen only on Legendary */}
      {card.rarity === 'legendary' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 holo-sheen opacity-45 group-hover:opacity-85 transition-opacity z-10"
        />
      )}

      {/* Artwork frame with clean scrim */}
      <div className={`relative w-full overflow-hidden ${compact ? 'aspect-[4/4]' : 'aspect-[3/4]'}`}>
        <CardVisual card={card} />
        <div className="absolute top-2 right-2 z-10">
          <ElementBadge element={card.element} size="xs" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#090D16] via-[#090D16]/60 to-transparent z-[5]"
        />
        <div className="absolute bottom-2 right-2.5 left-2.5 z-10 flex items-center justify-between gap-2 text-xs font-medium">
          <span className={`${rs.labelText} inline-flex items-center gap-1`}>
            <span aria-hidden="true" className="text-[10px]">{rs.mark}</span>
            <span>{RARITY_LABELS[card.rarity]}</span>
          </span>
          {typeof ownedCount === 'number' && ownedCount > 0 && (
            <span className="font-num text-white bg-[#07090F]/90 px-1.5 py-0.5 rounded border border-white/15 text-[11px]">
              ×{ownedCount}
            </span>
          )}
        </div>
      </div>

      {/* Info area */}
      <div className={`${compact ? 'p-3 space-y-1' : 'p-3.5 space-y-2.5'} relative z-10`}>
        <h3 className={`font-semibold text-white leading-snug truncate ${compact ? 'text-xs' : 'text-sm'}`}>
          {card.name}
        </h3>
        {!compact && (
          <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/[0.07]">
            <span className="inline-flex items-center gap-1 text-slate-200 font-num" title="חוזק">
              <Sword className="w-3 h-3 text-slate-400" aria-hidden="true" />
              <span>חוזק {card.power}</span>
            </span>
            <span className="font-num text-[#E5C17B] font-semibold">
              {card.coinValue.toLocaleString('he-IL')}
            </span>
          </div>
        )}
      </div>
    </button>
  );
}
