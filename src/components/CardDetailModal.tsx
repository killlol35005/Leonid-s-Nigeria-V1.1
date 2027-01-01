import { useEffect, useState } from 'react';
import { Gift, RotateCw, Sword, X } from 'lucide-react';
import { GameCoinIcon } from './GameCoinIcon';
import { RARITY_LABELS, type CatalogCard } from '../types';
import { CardVisual } from './CardVisual';
import {
  ALBUM_ELEMENT_THEME,
  ALBUM_PARCHMENT_IMG,
  ALBUM_RARITY_THEME,
} from './CollectionPage';
import { ELEMENT_STYLES, ElementBadge } from './ElementBadge';
import { ExactCardBack } from './storybookTheme';
import { RARITY_STYLES } from './TradingCard';

interface CardDetailModalProps {
  card: CatalogCard;
  ownedCount: number;
  onClose: () => void;
  onGiftCard?: (card: CatalogCard) => void;
  theme?: 'dark' | 'album';
}

export function CardDetailModal({
  card,
  ownedCount,
  onClose,
  onGiftCard,
  theme = 'dark',
}: CardDetailModalProps) {
  const [showBack, setShowBack] = useState(false);
  const rs = RARITY_STYLES[card.rarity];

  useEffect(() => {
    setShowBack(false);
  }, [card.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (theme === 'album') {
    const rt = ALBUM_RARITY_THEME[card.rarity];
    const et = ALBUM_ELEMENT_THEME[card.element] || ALBUM_ELEMENT_THEME.water;
    const ElIcon = et.icon;
    return (
      <div
        className="fixed inset-0 z-50 bg-[#1E2F42]/65 backdrop-blur-[3px] flex items-center justify-center p-4"
        onClick={onClose}
        dir="rtl"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gz-card-detail-title"
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl rounded-[26px] border-[3px] border-[#4A2E1B] bg-gradient-to-b from-[#9E6334] via-[#7E4B26] to-[#63381A] p-2.5 shadow-[0_26px_64px_rgba(24,12,4,0.62)]"
        >
          <div
            className="relative rounded-[18px] border-2 border-[#4A2E1B] bg-[#FAF1DA] overflow-hidden grid sm:grid-cols-2"
            style={{
              backgroundImage: `url(${ALBUM_PARCHMENT_IMG})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור חלון פרטי קלף"
              className="absolute top-3 left-3 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-[#FFF9EC] border-2 border-[#4A2E1B] text-[#3A2418] hover:bg-[#FEE2E2] shadow cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Framed Collectible Card Display with interactive flip */}
            <div className="p-4 sm:p-5 flex flex-col items-center justify-center gap-3 bg-[#EFE0C0]/60 sm:border-l-2 sm:border-dashed sm:border-[#BFA377]">
              <button
                type="button"
                onClick={() => setShowBack((v) => !v)}
                aria-label={showBack ? 'הצג חזית הקלף' : 'הפוך לצפייה בגב הקלף'}
                className="perspective-1200 w-full max-w-[260px] aspect-[1056/1489] cursor-pointer"
              >
                <div
                  className={`relative w-full h-full preserve-3d transition-transform duration-500 ${
                    showBack ? 'rotate-y-180' : ''
                  }`}
                >
                  {card.imageUrl ? (
                    <div className="absolute inset-0 backface-hidden flex items-center justify-center">
                      <CardVisual card={card} cleanFrame />
                    </div>
                  ) : (
                    <div
                      className={`absolute inset-0 backface-hidden rounded-2xl border-[3px] bg-gradient-to-b ${rt.frameBg} ${rt.frameBorder} ${rt.shadow} p-2 overflow-hidden`}
                    >
                      <div className={`relative w-full h-full rounded-xl overflow-hidden border-2 ${rt.frameBorder} ${rt.matBg}`}>
                        <CardVisual card={card} cleanFrame />
                        {card.rarity === 'legendary' && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 holo-sheen opacity-65 pointer-events-none"
                          />
                        )}
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 flex items-center justify-center">
                    <ExactCardBack alt={`גב קלף — ${card.name}`} />
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setShowBack((v) => !v)}
                className="min-h-[36px] px-4 rounded-xl bg-[#FFF9EC] hover:bg-[#FEF3C7] text-[#3A2418] border-2 border-[#4A2E1B] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[0_2px_0_rgba(74,46,27,0.3)] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                {showBack ? 'הצג חזית קלף' : 'הפוך קלף'}
              </button>
            </div>

            {/* Parchment Metadata & Actions */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-5 relative z-10 bg-[#FFF9EB]/55">
              <div className="space-y-4">
                {!card.imageUrl && (
                  <>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className={`${rt.labelInk} inline-flex items-center gap-1`}>
                          <span aria-hidden="true">{rt.mark}</span>
                          <span>{card.rarity === 'legendary' ? 'מהדורה אגדית' : RARITY_LABELS[card.rarity]}</span>
                        </span>
                        <span className="text-[#BFA377]" aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border-[1.5px] px-2 py-0.5 text-[11px] font-bold ${et.bg} ${et.border} ${et.text}`}
                        >
                          <ElIcon className="w-3 h-3" aria-hidden="true" />
                          {et.label}
                        </span>
                        <span className="text-[#6B4A31] font-semibold">
                          {ELEMENT_STYLES[card.element]?.beatsLabel}
                        </span>
                      </div>
                      <h2 id="gz-card-detail-title" className="font-display text-2xl sm:text-3xl text-[#3A2418] leading-tight">
                        {card.name}
                      </h2>
                    </div>

                    {card.description ? (
                      <p className="text-sm font-medium text-[#523722] leading-relaxed">{card.description}</p>
                    ) : null}

                    <div className="grid grid-cols-2 gap-3 py-3.5 border-y-2 border-dashed border-[#BFA377]">
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#6B4A31] flex items-center gap-1">
                          <Sword className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                          חוזק (Card-Jitsu)
                        </div>
                        <div className="font-num text-xl font-black text-[#3A2418]">{card.power}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#6B4A31] flex items-center gap-1">
                          <GameCoinIcon className="w-4 h-4" />
                          שווי
                        </div>
                        <div className="font-num text-xl font-black text-[#92400E]">
                          {card.coinValue.toLocaleString('he-IL')}
                        </div>
                      </div>
                    </div>
                  </>
                )}
                {card.imageUrl && <h2 id="gz-card-detail-title" className="sr-only">{card.name}</h2>}

                <div className="text-sm font-semibold text-[#5C3F28]">
                  כמות באוסף שלך:{' '}
                  <strong className="font-num font-black text-[#3A2418]">{ownedCount}</strong>
                  {ownedCount > 1 && (
                    <span className="text-xs font-bold text-[#6D28D9] mr-2">
                      (כפילויות להחלפה: {ownedCount - 1})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {ownedCount > 0 && onGiftCard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGiftCard(card);
                    }}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-gradient-to-b from-[#FBBF24] to-[#D97706] hover:brightness-105 text-[#3A2006] border-2 border-[#4A2E1B] text-sm font-black shadow-[0_3px_0_rgba(74,46,27,0.45)] cursor-pointer"
                  >
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    שלח במתנה לחבר
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-5 rounded-xl bg-[#FFF9EC] hover:bg-[#FEF3C7] text-[#3A2418] border-2 border-[#4A2E1B] text-sm font-bold shadow-[0_3px_0_rgba(74,46,27,0.3)] cursor-pointer"
                >
                  סגור
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gz-card-detail-title"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-2xl rounded-2xl border bg-[#0C101A] ${rs.border} overflow-hidden grid sm:grid-cols-2 shadow-[0_32px_80px_rgba(0,0,0,0.8)]`}
      >
        <div
          aria-hidden="true"
          className="absolute top-0 inset-x-0 h-[2px] z-20"
          style={{ backgroundColor: rs.stripe }}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="סגור חלון פרטי קלף"
          className="absolute top-3 left-3 z-20 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#07090F]/85 border border-white/15 text-slate-200 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Card visual with interactive flip */}
        <div className="relative flex flex-col items-center justify-center gap-3 p-4 bg-[#07090F]">
          <button
            type="button"
            onClick={() => setShowBack((v) => !v)}
            aria-label={showBack ? 'הצג חזית הקלף' : 'הפוך לצפייה בגב הקלף'}
            className="perspective-1200 w-full max-w-[260px] aspect-[1056/1489] cursor-pointer"
          >
            <div
              className={`relative w-full h-full preserve-3d transition-transform duration-500 ${
                showBack ? 'rotate-y-180' : ''
              }`}
            >
              {card.imageUrl ? (
                <div className="absolute inset-0 backface-hidden flex items-center justify-center">
                  <CardVisual card={card} cleanFrame />
                </div>
              ) : (
                <div className="absolute inset-0 backface-hidden overflow-hidden rounded-xl bg-[#07090F]">
                  <CardVisual card={card} />
                  {card.rarity === 'legendary' && (
                    <div aria-hidden="true" className="absolute inset-0 holo-sheen opacity-50 pointer-events-none" />
                  )}
                </div>
              )}
              <div className="absolute inset-0 backface-hidden rotate-y-180 flex items-center justify-center">
                <ExactCardBack alt={`גב קלף — ${card.name}`} />
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setShowBack((v) => !v)}
            className="gz-btn-secondary min-h-[34px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            {showBack ? 'הצג חזית קלף' : 'הפוך קלף'}
          </button>
        </div>

        {/* Metadata & actions */}
        <div className="p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            {!card.imageUrl && (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className={`${rs.labelText} inline-flex items-center gap-1`}>
                      <span aria-hidden="true">{rs.mark}</span>
                      <span>{card.rarity === 'legendary' ? 'מהדורה אגדית' : RARITY_LABELS[card.rarity]}</span>
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <ElementBadge element={card.element} size="xs" />
                    <span className="text-slate-400">
                      {ELEMENT_STYLES[card.element]?.beatsLabel}
                    </span>
                  </div>
                  <h2 id="gz-card-detail-title" className="font-display text-2xl sm:text-3xl text-white leading-tight">
                    {card.name}
                  </h2>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">{card.description}</p>

                <div className="grid grid-cols-2 gap-3 py-4 border-y border-white/[0.08]">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <Sword className="w-3.5 h-3.5" aria-hidden="true" />
                      חוזק (Card-Jitsu)
                    </div>
                    <div className="font-num text-xl font-semibold text-white">{card.power}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <GameCoinIcon className="w-4 h-4" />
                      שווי
                    </div>
                    <div className="font-num text-xl font-semibold text-[#E5C17B]">
                      {card.coinValue.toLocaleString('he-IL')}
                    </div>
                  </div>
                </div>
              </>
            )}
            {card.imageUrl && <h2 id="gz-card-detail-title" className="sr-only">{card.name}</h2>}

            <div className="text-sm text-slate-300">
              כמות באוסף שלך:{' '}
              <strong className="font-num text-white">{ownedCount}</strong>
              {ownedCount > 1 && (
                <span className="text-xs text-slate-400 mr-2">
                  (כפילויות להחלפה: {ownedCount - 1})
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {ownedCount > 0 && onGiftCard && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGiftCard(card);
                }}
                className="gz-btn-primary flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-lg text-sm font-semibold cursor-pointer"
              >
                <Gift className="w-4 h-4" aria-hidden="true" />
                שלח במתנה לחבר
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="gz-btn-secondary min-h-[44px] px-5 rounded-lg text-sm font-medium cursor-pointer"
            >
              סגור
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
