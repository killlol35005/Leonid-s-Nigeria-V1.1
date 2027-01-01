import { useState } from 'react';
import { Flame, Snowflake, Waves } from 'lucide-react';
import type { CardElement, CatalogCard, Rarity } from '../types';

const ELEMENT_FALLBACK_PALETTES: Record<CardElement, { bg: string; accent: string }> = {
  fire: { bg: 'from-[#2A140E] via-[#180E10] to-[#080B12]', accent: '#FB923C' },
  water: { bg: 'from-[#0B1E33] via-[#0C1422] to-[#080B12]', accent: '#38BDF8' },
  snow: { bg: 'from-[#102033] via-[#0D1624] to-[#080B12]', accent: '#BAE6FD' },
};

const RARITY_ACCENT_TOP: Record<Rarity, string> = {
  common: 'rgba(148, 163, 184, 0.14)',
  rare: 'rgba(59, 130, 246, 0.18)',
  epic: 'rgba(139, 92, 246, 0.2)',
  legendary: 'rgba(212, 168, 83, 0.24)',
};

function renderElementEmblem(element: CardElement, accent: string) {
  const cls = 'w-20 h-20 drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]';
  if (element === 'fire') {
    return <Flame className={cls} style={{ color: accent }} aria-hidden="true" />;
  }
  if (element === 'snow') {
    return <Snowflake className={cls} style={{ color: accent }} aria-hidden="true" />;
  }
  return <Waves className={cls} style={{ color: accent }} aria-hidden="true" />;
}

interface CardVisualProps {
  card: CatalogCard;
  className?: string;
  cleanFrame?: boolean;
}

export function CardVisual({ card, className = '', cleanFrame = false }: CardVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = ELEMENT_FALLBACK_PALETTES[card.element] || ELEMENT_FALLBACK_PALETTES.water;
  const showImage = Boolean(card.imageUrl && !imgFailed);

  if (showImage) {
    return (
      <img
        src={card.imageUrl}
        alt={card.name}
        draggable={false}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-contain object-center select-none ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${palette.bg} ${className}`}
      style={{
        boxShadow: cleanFrame ? 'none' : `inset 0 1px 0 ${RARITY_ACCENT_TOP[card.rarity]}`,
      }}
    >
      <div className="w-full h-full flex items-center justify-center p-4 relative">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.35) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-3 border border-white/[0.06] rounded-lg pointer-events-none"
        />
        <div className="relative flex flex-col items-center justify-center gap-2">
          {renderElementEmblem(card.element, palette.accent)}
        </div>
      </div>
      {!cleanFrame && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090D16]/90 via-transparent to-[#090D16]/20"
        />
      )}
    </div>
  );
}
