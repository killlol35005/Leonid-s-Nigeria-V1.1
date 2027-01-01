import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Gift, Sparkles, X } from 'lucide-react';
import { HOME_DECOR_MAP } from '../data/worldCatalog';
import {
  GIFT_WRAP_COLORS,
  RARITY_LABELS,
  type CardGift,
  type CatalogCard,
  type GiftWrapColor,
  type GiftWrapPattern,
  type GiftWrapStyle,
} from '../types';
import { CardVisual } from './CardVisual';

export function GiftWrapVisual({
  style = 'classic_box',
  color = 'blue',
  pattern = 'solid',
  opening = false,
  size = 'md',
}: {
  style?: GiftWrapStyle;
  color?: GiftWrapColor;
  pattern?: GiftWrapPattern;
  opening?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const palette = GIFT_WRAP_COLORS.find((c) => c.id === color) || GIFT_WRAP_COLORS[0];
  const dim = size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-44 h-44' : 'w-28 h-28';

  const patternSvg =
    pattern === 'stripes' ? (
      <g opacity="0.24">
        <rect x="20" y="38" width="8" height="60" fill="#FFFFFF" />
        <rect x="44" y="38" width="8" height="60" fill="#FFFFFF" />
        <rect x="70" y="38" width="8" height="60" fill="#FFFFFF" />
        <rect x="94" y="38" width="8" height="60" fill="#FFFFFF" />
      </g>
    ) : pattern === 'stars' ? (
      <g fill="#FEF08A" opacity="0.85">
        <circle cx="28" cy="56" r="3" />
        <circle cx="92" cy="58" r="3.2" />
        <circle cx="34" cy="86" r="2.8" />
        <circle cx="88" cy="84" r="3" />
      </g>
    ) : pattern === 'hearts' ? (
      <g fill="#FFE4E6" opacity="0.85">
        <path d="M30 62 c-3-5 -10-2 -10 3 c0 4 10 10 10 10 c0 0 10-6 10-10 c0-5 -7-8 -10-3 z" />
        <path d="M90 78 c-2.5-4 -8-1.5 -8 2.5 c0 3.5 8 8.5 8 8.5 c0 0 8-5 8-8.5 c0-4 -5.5-6.5 -8-2.5 z" />
      </g>
    ) : pattern === 'snowflakes' ? (
      <g stroke="#E0F2FE" strokeWidth="2.5" strokeLinecap="round" opacity="0.9">
        <path d="M28 56 v12 M22 62 h12 M24 58 l8 8 M32 58 l-8 8" />
        <path d="M92 72 v12 M86 78 h12 M88 74 l8 8 M96 74 l-8 8" />
      </g>
    ) : null;

  const isBag = style === 'starlight_bag';
  const isChest = style === 'crystal_chest';

  return (
    <div className={`relative ${dim} flex items-center justify-center select-none`}>
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_10px_18px_rgba(8,18,48,0.38)] overflow-visible">
        {/* Glow behind box */}
        <circle cx="60" cy="68" r="44" fill={palette.primary} opacity={opening ? 0.35 : 0.14} />

        {/* Box Body */}
        {isBag ? (
          <path
            d="M22 44 L98 44 L104 104 Q104 110 96 110 L24 110 Q16 110 16 104 Z"
            fill={palette.primary}
            stroke={palette.border}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        ) : (
          <rect
            x="18"
            y="44"
            width="84"
            height="64"
            rx={isChest ? '14' : '9'}
            fill={palette.primary}
            stroke={palette.border}
            strokeWidth="4.5"
          />
        )}

        {/* Side shadow */}
        <rect x="18" y="44" width="22" height="64" rx="8" fill={palette.secondary} opacity="0.28" />

        {patternSvg}

        {/* Vertical Ribbon */}
        <rect x="52" y="44" width="16" height="64" fill={palette.ribbon} stroke={palette.border} strokeWidth="2.8" />
        {(style === 'royal_ribbon' || style === 'snow_parcel') && (
          <rect x="18" y="69" width="84" height="14" fill={palette.ribbon} stroke={palette.border} strokeWidth="2.8" />
        )}

        {/* Animated Lid + Bow */}
        <g
          className={opening ? 'gz-gift-lid-open' : ''}
          style={{ transformOrigin: '60px 44px' }}
        >
          {isBag ? (
            <path
              d="M40 44 C40 20, 80 20, 80 44"
              fill="none"
              stroke={palette.ribbon}
              strokeWidth="7"
              strokeLinecap="round"
            />
          ) : (
            <>
              <rect
                x="12"
                y="30"
                width="96"
                height="20"
                rx={isChest ? '10' : '6'}
                fill={palette.primary}
                stroke={palette.border}
                strokeWidth="4.5"
              />
              <rect x="51" y="30" width="18" height="20" fill={palette.ribbon} stroke={palette.border} strokeWidth="2.6" />
            </>
          )}
          {/* Bow loops */}
          <path
            d="M60 30 C44 10, 26 14, 34 28 C40 34, 52 32, 60 30 Z"
            fill={palette.ribbon}
            stroke={palette.border}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 30 C76 10, 94 14, 86 28 C80 34, 68 32, 60 30 Z"
            fill={palette.ribbon}
            stroke={palette.border}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="30" r="7" fill={palette.ribbon} stroke={palette.border} strokeWidth="3.5" />
          {/* Snow cap for snow_parcel */}
          {style === 'snow_parcel' && (
            <path
              d="M16 34 Q32 22 48 32 Q66 22 86 32 Q98 26 104 34"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Crystal badge for crystal_chest */}
        {isChest && (
          <polygon
            points="60,64 72,76 60,88 48,76"
            fill="#67E8F9"
            stroke={palette.border}
            strokeWidth="3"
          />
        )}
      </svg>
    </div>
  );
}

interface GiftOpenModalProps {
  gift: CardGift | null;
  cards: CatalogCard[];
  onClose: () => void;
  onConfirmOpen: (gift: CardGift) => Promise<boolean>;
}

const SPARKLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const dist = 85 + (i % 3) * 28;
  return {
    id: i,
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    emoji: i % 3 === 0 ? '✨' : i % 3 === 1 ? '⭐' : '🎉',
    delay: (i % 4) * 0.05,
  };
});

export function GiftOpenModal({ gift, cards, onClose, onConfirmOpen }: GiftOpenModalProps) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setPhase('sealed');
    setErrorMsg(null);
  }, [gift?.id]);

  if (!gift) return null;

  const isFurniture = gift.itemType === 'furniture';
  const furnItem = isFurniture ? HOME_DECOR_MAP.get(gift.cardId) : undefined;
  const catalogCard = !isFurniture ? cards.find((c) => c.id === gift.cardId) : undefined;
  const colorMeta =
    GIFT_WRAP_COLORS.find((c) => c.id === gift.wrapColor) || GIFT_WRAP_COLORS[0];

  const handleOpenClick = async () => {
    if (phase !== 'sealed') return;
    setErrorMsg(null);
    setPhase('opening');
    try {
      const ok = await onConfirmOpen(gift);
      if (!ok) {
        setPhase('sealed');
        setErrorMsg('לא ניתן לפתוח את המתנה כרגע.');
        return;
      }
      window.setTimeout(() => {
        setPhase('revealed');
      }, 650);
    } catch (err) {
      setPhase('sealed');
      setErrorMsg(err instanceof Error ? err.message : 'שגיאה בפתיחת המתנה.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-4"
      dir="rtl"
      onClick={phase === 'opening' ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`פתיחת מתנה מאת ${gift.senderUsername}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[30px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#FFFDF5] via-[#FFF6DF] to-[#FDEFC7] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        <img
          src="/src/assets/images/gift_atelier_bg_1798496782668.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FFFDF5]/80 via-[#FFF6DF]/75 to-[#FDEFC7]/92"
        />
        <button
          type="button"
          onClick={onClose}
          disabled={phase === 'opening'}
          aria-label="סגור"
          className="absolute top-3.5 left-3.5 w-9 h-9 rounded-full bg-white border-2 border-[#1D1318] text-slate-800 flex items-center justify-center hover:bg-slate-100 cursor-pointer disabled:opacity-40 z-20"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 space-y-1 mb-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white border-2 border-[#1D1318]/20 px-3 py-0.5 text-xs font-black text-violet-800">
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            מתנה מאת <span dir="ltr">{gift.senderUsername}</span>
          </div>
          <h2 className="font-display text-2xl text-[#3A2006]">
            {phase === 'revealed'
              ? 'קיבלת את המתנה!'
              : gift.isWrapped
                ? 'מתנה ארוזה מחכה לך!'
                : 'פתח את המתנה שלך'}
          </h2>
        </div>

        {/* Animated Stage */}
        <div className="relative min-h-[220px] flex items-center justify-center my-2">
          <AnimatePresence mode="wait">
            {phase !== 'revealed' ? (
              <motion.div
                key="box"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={
                  phase === 'opening'
                    ? { scale: [1, 1.12, 0.94, 1.18], rotate: [0, -6, 6, -4, 0], opacity: [1, 1, 1, 0.2] }
                    : { scale: 1, opacity: 1 }
                }
                exit={{ scale: 1.3, opacity: 0 }}
                transition={{ duration: phase === 'opening' ? 0.62 : 0.25 }}
                className={`relative cursor-pointer ${phase === 'sealed' ? 'gz-gift-bounce' : ''}`}
                onClick={() => void handleOpenClick()}
              >
                <GiftWrapVisual
                  style={gift.wrapStyle || 'classic_box'}
                  color={gift.wrapColor || 'blue'}
                  pattern={gift.wrapPattern || 'solid'}
                  opening={phase === 'opening'}
                  size="lg"
                />
                {phase === 'opening' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div
                      className="w-40 h-40 rounded-full animate-ping opacity-60"
                      style={{ backgroundColor: colorMeta.ribbon }}
                    />
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="reveal"
                initial={{ scale: 0.4, y: 24, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="relative flex flex-col items-center gap-3 z-10"
              >
                {/* Radial sparkle burst */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center -z-10"
                >
                  {SPARKLES.map((s) => (
                    <span
                      key={s.id}
                      className="gz-gift-sparkle absolute text-xl"
                      style={
                        {
                          '--gx': `${s.dx}px`,
                          '--gy': `${s.dy}px`,
                          animationDelay: `${s.delay}s`,
                        } as React.CSSProperties
                      }
                    >
                      {s.emoji}
                    </span>
                  ))}
                </div>

                {isFurniture && furnItem?.image ? (
                  <div className="w-36 h-36 rounded-3xl bg-white border-[3px] border-[#1D1318] shadow-xl p-3 flex items-center justify-center">
                    <img
                      src={furnItem.image}
                      alt={gift.cardName}
                      className="w-full h-full object-contain drop-shadow"
                    />
                  </div>
                ) : catalogCard ? (
                  <div className="w-36 drop-shadow-2xl">
                    <CardVisual card={catalogCard} />
                  </div>
                ) : (
                  <div className="w-28 h-28 rounded-3xl bg-violet-100 border-[3px] border-[#1D1318] flex items-center justify-center shadow-lg">
                    <Sparkles className="w-12 h-12 text-violet-600" />
                  </div>
                )}

                <div className="space-y-0.5">
                  <div className="font-display text-xl text-[#3A2006]">{gift.cardName}</div>
                  <div className="text-xs font-black text-violet-700">
                    {isFurniture ? 'רהיט למערה · נוסף למלאי שלך' : `קלף ${RARITY_LABELS[gift.rarity]} · נוסף לאוסף שלך`}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Personal Message */}
        {gift.message && (
          <div className="rounded-2xl bg-white/90 border-2 border-[#D8C5A3] px-4 py-2.5 text-sm font-bold text-[#4A2E1B] mb-4">
            ״{gift.message}״
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-100 border border-rose-400 text-rose-900 px-3 py-2 text-xs font-bold mb-3">
            {errorMsg}
          </div>
        )}

        {phase === 'sealed' && (
          <button
            type="button"
            onClick={() => void handleOpenClick()}
            className="w-full min-h-[48px] rounded-2xl border-[3px] border-[#1D1318] bg-gradient-to-b from-[#A855F7] to-[#7E22CE] hover:brightness-105 text-white font-black text-base shadow-[0_4px_0_#1D1318] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-5 h-5 text-yellow-300" aria-hidden="true" />
            פתח את המתנה!
          </button>
        )}

        {phase === 'opening' && (
          <div className="min-h-[48px] flex items-center justify-center text-sm font-black text-violet-800">
            פותח את האריזה...
          </div>
        )}

        {phase === 'revealed' && (
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-2xl border-[3px] border-[#1D1318] bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-105 text-white font-black text-base shadow-[0_4px_0_#1D1318] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
            איזה כיף! סגור
          </button>
        )}
      </div>
    </div>
  );
}
