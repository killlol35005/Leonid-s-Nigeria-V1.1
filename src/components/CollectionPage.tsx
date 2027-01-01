import { useMemo, useState } from 'react';
import { BookOpen, Search, Sword } from 'lucide-react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  ELEMENT_LABELS,
  RARITY_LABELS,
  type CardElement,
  type CatalogCard,
  type Rarity,
  type UserCardEntry,
} from '../types';
import { CardVisual } from './CardVisual';
import {
  ExactCardBack,
  STORYBOOK_ASSETS,
  STORYBOOK_ELEMENT_THEME,
  STORYBOOK_RARITY_THEME,
} from './storybookTheme';
import { GlossySapphireHeader } from './gameShellTheme';
import { orderCategories, orderItemsByIds, resolveItemCategory } from '../lib/catalogLayouts';
import { useCatalogLayouts } from '../lib/catalogLayoutsStore';

interface CollectionPageProps {
  cards: CatalogCard[];
  userCards: Record<string, UserCardEntry>;
  onSelectCard: (card: CatalogCard) => void;
  onGoToPacks: () => void;
}

// Re-export shared theme helpers for CardDetailModal & App
export const ALBUM_BACKDROP_IMG = STORYBOOK_ASSETS.albumBackdrop;
export const ALBUM_PARCHMENT_IMG = STORYBOOK_ASSETS.parchmentTexture;
export const ALBUM_UNOWNED_IMG = STORYBOOK_ASSETS.unownedCardBack;
export const ALBUM_EMBLEM_IMG = STORYBOOK_ASSETS.albumEmblem;
export const ALBUM_RARITY_THEME = STORYBOOK_RARITY_THEME;
export const ALBUM_ELEMENT_THEME = STORYBOOK_ELEMENT_THEME;

const RARITY_FILTERS: { id: 'all' | Rarity; label: string }[] = [
  { id: 'all', label: 'הכל' },
  { id: 'legendary', label: RARITY_LABELS.legendary },
  { id: 'epic', label: RARITY_LABELS.epic },
  { id: 'rare', label: RARITY_LABELS.rare },
  { id: 'common', label: RARITY_LABELS.common },
];

const ALBUM_RARITY_TAB: Record<Rarity, string> = {
  common: 'bg-gradient-to-b from-[#E7E0D3] to-[#C8BAA2] text-[#3A2414] border-[#5C3F28]',
  rare: 'bg-gradient-to-b from-[#60A5FA] to-[#1D4ED8] text-white border-[#1E3A8A]',
  epic: 'bg-gradient-to-b from-[#C084FC] to-[#6D28D9] text-white border-[#3B0764]',
  legendary: 'bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] text-[#3B1F00] border-[#5C2D00]',
};

const ALBUM_RARITY_FRAME: Record<Rarity, { gradient: string; border: string; labelInk: string }> = {
  common: {
    gradient: 'linear-gradient(180deg, #C7B299 0%, #9E8262 100%)',
    border: '#5A3E24',
    labelInk: 'text-[#5A3E24]',
  },
  rare: {
    gradient: 'linear-gradient(180deg, #60A5FA 0%, #1D4ED8 100%)',
    border: '#1E3A8A',
    labelInk: 'text-[#1D4ED8]',
  },
  epic: {
    gradient: 'linear-gradient(180deg, #C4B5FD 0%, #6D28D9 100%)',
    border: '#3B0764',
    labelInk: 'text-[#6D28D9]',
  },
  legendary: {
    gradient: 'linear-gradient(180deg, #FFF3A1 0%, #EAB308 52%, #A16207 100%)',
    border: '#5C2D00',
    labelInk: 'text-[#92400E]',
  },
};

function AlbumCardSlot({
  card,
  ownedCount,
  onClick,
}: {
  card: CatalogCard;
  ownedCount: number;
  onClick: () => void;
}) {
  const owned = ownedCount > 0;
  const rt = STORYBOOK_RARITY_THEME[card.rarity];
  const gr = ALBUM_RARITY_FRAME[card.rarity];
  const et = STORYBOOK_ELEMENT_THEME[card.element] || STORYBOOK_ELEMENT_THEME.water;
  const ElIcon = et.icon;
  const countText = owned
    ? `, ברשותך ${ownedCount} עותקים`
    : ', עדיין לא בבעלותך';

  if (!owned) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${card.name}, יסוד ${ELEMENT_LABELS[card.element]}, נדירות ${RARITY_LABELS[card.rarity]}, חוזק ${card.power}, שווי ${card.coinValue} מטבעות${countText}`}
        className="group relative w-full text-right rounded-[20px] border-[2.5px] border-dashed border-[#8E653D] p-2 transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col gap-2 focus-visible:outline-2 focus-visible:outline-amber-700"
        style={{
          background: 'linear-gradient(180deg, rgba(235,214,174,0.88) 0%, rgba(214,186,138,0.92) 100%)',
          boxShadow: 'inset 0 2px 6px rgba(74,40,12,0.16), 0 4px 0 rgba(74,40,12,0.22)',
        }}
      >
        <div className="w-full aspect-[1056/1489] flex items-center justify-center rounded-xl overflow-hidden bg-[#5C3A1E]/18 p-1.5 border border-[#8E653D]/40">
          <ExactCardBack
            alt={`גב קלף — ${card.name}`}
            className="transition-transform duration-300 group-hover:scale-[1.03] opacity-85 group-hover:opacity-100"
          />
        </div>

        <div className="rounded-xl bg-[#FFFDF5] border border-[#B3885A] px-2.5 py-1.5 text-center space-y-0.5">
          <div className="text-[12px] font-black text-[#3A200C] truncate">{card.name}</div>
          <div className="text-[10.5px] font-bold text-[#6E4926] flex items-center justify-center gap-1">
            <ElIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>חסר באלבום · {RARITY_LABELS[card.rarity]}</span>
          </div>
        </div>

        <div className="px-1.5 flex items-center justify-between text-[11px] font-num font-black text-[#4A2B11]">
          <span className="inline-flex items-center gap-1" title="חוזק">
            <Sword className="w-3 h-3 text-[#B45309]" aria-hidden="true" />
            חוזק {card.power}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[#854D0E]">
            <GameCoinIcon className="w-3.5 h-3.5" />
            {card.coinValue.toLocaleString('he-IL')}
          </span>
        </div>
      </button>
    );
  }

  if (card.imageUrl) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${card.name}, יסוד ${ELEMENT_LABELS[card.element]}, נדירות ${RARITY_LABELS[card.rarity]}, חוזק ${card.power}, שווי ${card.coinValue} מטבעות${countText}`}
        className="group relative w-full flex items-center justify-center bg-transparent border-0 p-0 transition-transform duration-200 hover:-translate-y-2 hover:scale-[1.02] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 drop-shadow-[0_10px_18px_rgba(48,24,6,0.42)]"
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
      className="group relative w-full text-right rounded-[20px] border-[3px] p-1.5 transition-all duration-200 hover:-translate-y-1.5 cursor-pointer overflow-hidden flex flex-col focus-visible:outline-2 focus-visible:outline-amber-700"
      style={{
        background: gr.gradient,
        borderColor: gr.border,
        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.58), 0 6px 0 rgba(48,24,8,0.42), 0 12px 22px rgba(48,24,8,0.3)',
      }}
    >
      {card.rarity === 'legendary' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 holo-sheen opacity-60 group-hover:opacity-95 transition-opacity z-20"
        />
      )}

      {/* Corner Photo-Album Mount Accents */}
      <span aria-hidden="true" className="pointer-events-none absolute top-0.5 right-0.5 w-3 h-3 border-t-2 border-r-2 border-[#FFF8E4]/75 rounded-tr-lg z-20" />
      <span aria-hidden="true" className="pointer-events-none absolute top-0.5 left-0.5 w-3 h-3 border-t-2 border-l-2 border-[#FFF8E4]/75 rounded-tl-lg z-20" />

      <div
        className="relative w-full aspect-[3/4] rounded-[14px] overflow-hidden border-2 bg-[#2B1B0F]"
        style={{ borderColor: gr.border }}
      >
        <CardVisual card={card} cleanFrame />

        <span
          className={`absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-1 rounded-xl border-[1.5px] px-1.5 py-0.5 text-[10px] font-bold shadow ${et.bg} ${et.border} ${et.text}`}
          title={et.label}
        >
          <ElIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{et.label}</span>
        </span>

        {ownedCount > 1 && (
          <span
            className="absolute bottom-1.5 left-1.5 z-10 font-num text-[11px] font-black text-white bg-gradient-to-b from-[#BE123C] to-[#881337] border-2 border-[#4C0519] px-2 py-0.5 rounded-full shadow"
            title={`${ownedCount} עותקים באלבום`}
          >
            ×{ownedCount}
          </span>
        )}
      </div>

      <div
        className="mt-1.5 rounded-[13px] border-2 bg-gradient-to-b from-[#FFFDF7] to-[#F4E4C1] px-2.5 py-2 space-y-1.5 relative z-10"
        style={{ borderColor: gr.border }}
      >
        <div>
          <h3 className="text-[13px] font-black text-[#3A200C] leading-tight truncate">
            {card.name}
          </h3>
          <div className={`text-[10.5px] font-extrabold flex items-center gap-1 ${gr.labelInk}`}>
            <span aria-hidden="true" className="text-[9px]">{rt.mark}</span>
            <span>{RARITY_LABELS[card.rarity]}</span>
            {ownedCount === 1 && (
              <>
                <span className="opacity-45" aria-hidden="true">·</span>
                <span className="text-[#6E4926] font-num">×1</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-num font-black text-[#3A200C] pt-1 border-t border-dashed border-[#C7A168]">
          <span className="inline-flex items-center gap-0.5 text-[#B45309]" title="חוזק">
            <Sword className="w-3 h-3 shrink-0" aria-hidden="true" />
            חוזק {card.power}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[#854D0E]" title="שווי במטבעות">
            <GameCoinIcon className="w-3.5 h-3.5" />
            {card.coinValue.toLocaleString('he-IL')}
          </span>
        </div>
      </div>
    </button>
  );
}

export function CollectionPage({
  cards,
  userCards,
  onSelectCard,
  onGoToPacks,
}: CollectionPageProps) {
  const catalogLayouts = useCatalogLayouts();
  const cardLayout = catalogLayouts.cards;
  const orderedRarityFilters = useMemo(
    () => orderCategories(RARITY_FILTERS, cardLayout.categoryOrder),
    [cardLayout.categoryOrder],
  );
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [elementFilter, setElementFilter] = useState<'all' | CardElement>('all');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [showUnowned, setShowUnowned] = useState(true);

  const stats = useMemo(() => {
    let totalOwned = 0;
    let uniqueOwned = 0;
    let duplicates = 0;
    let totalValue = 0;
    for (const card of cards) {
      const count = userCards[card.id]?.count || 0;
      if (count > 0) {
        uniqueOwned += 1;
        totalOwned += count;
        totalValue += count * card.coinValue;
        if (count > 1) duplicates += count - 1;
      }
    }
    const completion = cards.length > 0 ? Math.round((uniqueOwned / cards.length) * 100) : 0;
    return { totalOwned, uniqueOwned, duplicates, totalValue, completion };
  }, [cards, userCards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = cards.filter((card) => {
      const count = userCards[card.id]?.count || 0;
      if (!showUnowned && count === 0) return false;
      if (onlyDuplicates && count < 2) return false;
      const effectiveTab = resolveItemCategory(card.id, card.rarity, cardLayout);
      if (rarityFilter !== 'all' && effectiveTab !== rarityFilter) return false;
      if (elementFilter !== 'all' && card.element !== elementFilter) return false;
      if (q) {
        const elLabel = ELEMENT_LABELS[card.element] || '';
        if (
          !card.name.toLowerCase().includes(q) &&
          !card.element.toLowerCase().includes(q) &&
          !elLabel.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
    return orderItemsByIds(matched, cardLayout.itemOrderByCategory[rarityFilter]);
  }, [cards, userCards, search, rarityFilter, elementFilter, onlyDuplicates, showUnowned, cardLayout]);

  return (
    <div className="space-y-5 pb-8">
      <GlossySapphireHeader
        variant="sapphire"
        icon={
          <img
            src={STORYBOOK_ASSETS.albumEmblem}
            alt="סמל האוסף שלי"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        }
        title="האוסף שלי"
        subtitle="עיין בקלפים שאספת, סמן כפילויות להחלפה ולחץ על כל קלף להגדלה."
        rightSlot={
          <div className="rounded-[18px] border-[2.5px] border-[#002B82] bg-[#002C7A]/80 px-4 py-2.5 text-white shadow-inner space-y-2 lg:min-w-[330px]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-extrabold">
              <span>
                השלמה <strong className="font-num font-black text-[#FFE066]">{stats.completion}%</strong>
              </span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span>
                ייחודיים{' '}
                <strong className="font-num font-black">
                  {stats.uniqueOwned}/{cards.length}
                </strong>
              </span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span>
                סה״כ <strong className="font-num font-black">{stats.totalOwned}</strong>
              </span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span>
                כפילויות <strong className="font-num font-black text-[#FBCFE8]">{stats.duplicates}</strong>
              </span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                שווי{' '}
                <strong className="font-num font-black inline-flex items-center gap-0.5 text-[#FFE066]">
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  {stats.totalValue.toLocaleString('he-IL')}
                </strong>
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={stats.completion}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`השלמת האוסף: ${stats.completion} אחוז`}
              className="h-3 rounded-full bg-[#2E0812]/65 border-2 border-[#3A0915] overflow-hidden shadow-inner"
            >
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#FFF3A1] via-[#FBBF24] to-[#D97706] transition-all duration-300 shadow-[inset_0_2px_0_rgba(255,255,255,0.6)]"
                style={{ width: `${stats.completion}%` }}
              />
            </div>
          </div>
        }
      />

      {/* Warm Parchment & Brass Bookmark Filter Shelf */}
      <div
        className="rounded-[20px] border-[2.5px] border-[#6E4422] p-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
        style={{
          background: 'linear-gradient(180deg, rgba(255,248,232,0.94) 0%, rgba(238,216,174,0.94) 100%)',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.8), 0 6px 16px rgba(48,24,6,0.28)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="סינון לפי נדירות"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#D8BC8E]/80 border-2 border-[#8C6136]"
          >
            {orderedRarityFilters.map((f) => {
              const active = rarityFilter === f.id;
              const activeStyle =
                f.id === 'all'
                  ? 'bg-gradient-to-b from-[#7C4422] to-[#522B13] text-[#FFF8E4] border-[#381B0A]'
                  : ALBUM_RARITY_TAB[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRarityFilter(f.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-black whitespace-nowrap border-2 transition-all cursor-pointer ${
                    active
                      ? `${activeStyle} shadow-[0_2px_0_rgba(42,20,6,0.35)]`
                      : 'bg-transparent border-transparent text-[#4A2C12] hover:bg-[#FFF8E8]/70'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="סינון לפי יסוד"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#D8BC8E]/80 border-2 border-[#8C6136]"
          >
            <button
              type="button"
              aria-pressed={elementFilter === 'all'}
              onClick={() => setElementFilter('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap border-2 cursor-pointer transition-all ${
                elementFilter === 'all'
                  ? 'bg-gradient-to-b from-[#7C4422] to-[#522B13] text-[#FFF8E4] border-[#381B0A]'
                  : 'bg-transparent border-transparent text-[#4A2C12] hover:bg-[#FFF8E8]/70'
              }`}
            >
              כל היסודות
            </button>
            {(['fire', 'water', 'snow'] as CardElement[]).map((el) => {
              const et = STORYBOOK_ELEMENT_THEME[el];
              const Icon = et.icon;
              const active = elementFilter === el;
              return (
                <button
                  key={el}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setElementFilter(el)}
                  className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-black whitespace-nowrap inline-flex items-center gap-1 border-2 cursor-pointer transition-all ${
                    active
                      ? `${et.bg} ${et.border} ${et.text} shadow-sm`
                      : 'bg-[#FFF7E6]/75 border-[#B58C5A] text-[#4A2C12] hover:bg-[#FFFDF5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{et.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={onlyDuplicates}
            onClick={() => setOnlyDuplicates((v) => !v)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black border-2 whitespace-nowrap cursor-pointer transition-all ${
              onlyDuplicates
                ? 'bg-gradient-to-b from-[#9E2A44] to-[#6E1A2E] border-[#3A0915] text-white shadow-[0_2px_0_#3A0915]'
                : 'bg-[#FFF8E8] border-[#8C6136] text-[#4A2C12] hover:bg-[#FEF3D1]'
            }`}
          >
            רק כפילויות
          </button>

          <button
            type="button"
            aria-pressed={showUnowned}
            onClick={() => setShowUnowned((v) => !v)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black border-2 whitespace-nowrap cursor-pointer transition-all ${
              showUnowned
                ? 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] border-[#1E3A8A] text-white shadow-[0_2px_0_#1E3A8A]'
                : 'bg-[#FFF8E8] border-[#8C6136] text-[#4A2C12] hover:bg-[#FEF3D1]'
            }`}
          >
            הצג קלפים חסרים
          </button>
        </div>

        <div className="relative w-full xl:w-72">
          <label htmlFor="gz-collection-search" className="sr-only">
            חיפוש באוסף לפי שם קלף או יסוד
          </label>
          <Search
            className="w-4 h-4 text-[#6E4422] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="gz-collection-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חפש לפי שם קלף או יסוד..."
            className="w-full min-h-[42px] pr-10 pl-4 py-2 rounded-xl bg-[#FFFDF7] border-[2.5px] border-[#6E4422] text-sm font-bold text-[#3A200C] placeholder:text-[#96734D] shadow-inner focus:ring-2 focus:ring-[#D97706] focus:outline-none"
          />
        </div>
      </div>

      {/* Album Index Line */}
      <div className="flex items-center justify-between gap-2 px-1">
        <p
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF8E8]/92 border-2 border-[#7C4F28] px-3 py-1 text-xs sm:text-sm font-extrabold text-[#3A200C] shadow-sm"
          aria-live="polite"
        >
          <BookOpen className="w-4 h-4 text-[#882035] shrink-0" aria-hidden="true" />
          מציג <strong className="font-num font-black text-[#882035]">{filtered.length}</strong> מתוך{' '}
          <span className="font-num">{cards.length}</span> קלפים באלבום
        </p>
      </div>

      {filtered.length === 0 ? (
        <div
          className="rounded-[24px] border-[3px] border-dashed border-[#8E653D] p-10 sm:p-14 text-center space-y-4"
          style={{ background: 'rgba(255,248,230,0.9)' }}
        >
          <div className="w-24 aspect-[1056/1489] mx-auto">
            <ExactCardBack alt="גב הקלף הרשמי של המשחק" />
          </div>
          {cards.length === 0 ? (
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="text-[#3A200C] text-base sm:text-lg font-black">
                האלבום מוכן לקלפים המותאמים אישית שלך
              </p>
              <p className="text-[#6E4926] text-xs sm:text-sm font-medium">
                כל הקלפים הישנים הוסרו. אפשר להוסיף כעת קלפים חדשים עם התמונות שלך דרך פאנל הניהול ← קלפים.
              </p>
            </div>
          ) : (
            <>
              <p className="text-[#3A200C] text-sm sm:text-base font-bold">
                לא נמצאו קלפים התואמים לסינון הנוכחי.
              </p>
              <button
                type="button"
                onClick={onGoToPacks}
                className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] hover:brightness-105 text-[#3B1F00] border-[2.5px] border-[#5C2D00] text-sm font-black shadow-[0_4px_0_#5C2D00] cursor-pointer transition-transform active:translate-y-0.5"
              >
                פתח חבילת קלפים חדשה
              </button>
            </>
          )}
        </div>
      ) : (
        <div
          className="rounded-[24px] border-[2.5px] border-[#8E653D]/70 p-3 sm:p-5"
          style={{
            background: 'linear-gradient(180deg, rgba(255,250,236,0.52) 0%, rgba(242,223,184,0.44) 100%)',
            boxShadow: 'inset 0 2px 14px rgba(74,40,12,0.14)',
          }}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
            {filtered.map((card) => (
              <AlbumCardSlot
                key={card.id}
                card={card}
                ownedCount={userCards[card.id]?.count || 0}
                onClick={() => onSelectCard(card)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
