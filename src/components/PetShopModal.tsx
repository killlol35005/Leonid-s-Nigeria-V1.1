import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal2,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import {
  PET_FOOD_CATALOG,
  PET_FOOD_CATEGORY_LABELS,
  PET_RARITY_LABELS,
  type CatalogPet,
  type PetFoodCategory,
  type PetFoodItem,
  type PetMoveStyle,
  type UserPet,
} from '../types';

const PET_SHOP_STAGE_BG = '/src/assets/images/pet_shop_purchase_bg_1798653177592.jpg';
const PET_FOOD_BANNER_BG = '/src/assets/images/pet_food_shop_banner_1798496782874.jpg';
import { GameCoinIcon } from './GameCoinIcon';
import { PetFoodIcon } from './PetFoodIcon';
import { orderItemsByIds } from '../lib/catalogLayouts';
import { useCatalogLayouts } from '../lib/catalogLayoutsStore';

const MOVE_STYLE_HE: Record<PetMoveStyle, string> = {
  hop: 'קופצנית',
  flutter: 'מרחפת',
  wobble: 'שובבה',
};

const RARITY_ACCENT: Record<string, { text: string; glow: string; border: string }> = {
  common: {
    text: 'text-[#57534E]',
    glow: 'from-[#E7E5E4]/40 via-transparent to-transparent',
    border: 'border-[#78716C]',
  },
  uncommon: {
    text: 'text-[#15803D]',
    glow: 'from-[#86EFAC]/55 via-[#4ADE80]/15 to-transparent',
    border: 'border-[#16A34A]',
  },
  rare: {
    text: 'text-[#0369A1]',
    glow: 'from-[#7DD3FC]/55 via-[#38BDF8]/15 to-transparent',
    border: 'border-[#0284C7]',
  },
  epic: {
    text: 'text-[#6D28D9]',
    glow: 'from-[#C4B5FD]/60 via-[#8B5CF6]/15 to-transparent',
    border: 'border-[#7C3AED]',
  },
  legendary: {
    text: 'text-[#B45309]',
    glow: 'from-[#FDE68A]/75 via-[#F59E0B]/20 to-transparent',
    border: 'border-[#D97706]',
  },
  mythical: {
    text: 'text-[#BE185D]',
    glow: 'from-[#F9A8D4]/70 via-[#C084FC]/20 to-transparent',
    border: 'border-[#DB2777]',
  },
};

export interface PetShopModalProps {
  open: boolean;
  pets: CatalogPet[];
  userPets: UserPet[];
  userCoins: number;
  initialPetId?: string | null;
  initialTab?: 'pets' | 'food';
  petFoodInventory?: PetFoodItem[];
  onBuyFood?: (foodId: string, qty?: number) => Promise<boolean>;
  returnToPetLabel?: string;
  onReturnToPet?: () => void;
  onClose: () => void;
  onBuyPet: (pet: CatalogPet, customName: string, activateNow: boolean) => Promise<boolean>;
  onOpenMyPets: () => void;
}

const FOOD_CATEGORIES: Array<'all' | PetFoodCategory> = [
  'all',
  'regular',
  'snack',
  'treat',
  'special',
  'rare',
];

export function PetShopModal({
  open,
  pets,
  userPets,
  userCoins,
  initialPetId,
  initialTab = 'pets',
  petFoodInventory = [],
  onBuyFood,
  returnToPetLabel,
  onReturnToPet,
  onClose,
  onBuyPet,
  onOpenMyPets,
}: PetShopModalProps) {
  const catalogLayouts = useCatalogLayouts();
  const activePets = useMemo(
    () => orderItemsByIds(pets.filter((p) => p.active), catalogLayouts.pets.itemOrderByCategory.all),
    [pets, catalogLayouts.pets.itemOrderByCategory.all],
  );
  const ownedPetIds = useMemo(() => new Set(userPets.map((up) => up.petId)), [userPets]);
  const ownedCountByPetId = useMemo(() => {
    const map = new Map<string, number>();
    for (const up of userPets) {
      map.set(up.petId, (map.get(up.petId) || 0) + 1);
    }
    return map;
  }, [userPets]);
  const foodQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of petFoodInventory) {
      map[item.id] = item.quantity;
    }
    return map;
  }, [petFoodInventory]);
  const totalFoodOwned = useMemo(
    () => Object.values(foodQtyMap).reduce((sum, n) => sum + n, 0),
    [foodQtyMap],
  );

  const [shopTab, setShopTab] = useState<'pets' | 'food'>(initialTab);
  const [foodCategory, setFoodCategory] = useState<'all' | PetFoodCategory>('all');
  const [buyQty, setBuyQty] = useState<1 | 3 | 5>(1);
  const [buyingFoodId, setBuyingFoodId] = useState<string | null>(null);
  const [justBoughtFoodId, setJustBoughtFoodId] = useState<string | null>(null);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [adopting, setAdopting] = useState(false);
  const [adoptName, setAdoptName] = useState('');
  const [activateNow, setActivateNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [justAdoptedId, setJustAdoptedId] = useState<string | null>(null);
  const [imgFailedMap, setImgFailedMap] = useState<Record<string, boolean>>({});
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setShopTab(initialTab);
    setAdopting(false);
    setJustAdoptedId(null);
    setJustBoughtFoodId(null);
    setFacing('right');
    if (initialPetId && activePets.length > 0) {
      const idx = activePets.findIndex((p) => p.id === initialPetId);
      if (idx >= 0) {
        setSelectedIndex(idx);
        return;
      }
    }
    if (selectedIndex >= activePets.length) {
      setSelectedIndex(0);
    }
  }, [open, initialPetId, initialTab, activePets.length]);

  const filteredFoods = useMemo(
    () =>
      foodCategory === 'all'
        ? PET_FOOD_CATALOG
        : PET_FOOD_CATALOG.filter((f) => f.category === foodCategory),
    [foodCategory],
  );

  const handleBuyFood = async (foodId: string) => {
    if (!onBuyFood || buyingFoodId) return;
    setBuyingFoodId(foodId);
    try {
      const ok = await onBuyFood(foodId, buyQty);
      if (ok) {
        setJustBoughtFoodId(foodId);
        window.setTimeout(() => {
          setJustBoughtFoodId((prev) => (prev === foodId ? null : prev));
        }, 1200);
      }
    } finally {
      setBuyingFoodId(null);
    }
  };

  const selectedPet = activePets[selectedIndex] || activePets[0] || null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          setAdopting(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && activePets.length > 1) {
        setAdopting(false);
        setSelectedIndex((prev) => (prev - 1 + activePets.length) % activePets.length);
      } else if (e.key === 'ArrowLeft' && activePets.length > 1) {
        setAdopting(false);
        setSelectedIndex((prev) => (prev + 1) % activePets.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activePets.length, onClose]);

  useEffect(() => {
    if (adopting && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [adopting]);

  if (!open) return null;

  const selectByIndex = (idx: number) => {
    if (activePets.length === 0) return;
    setAdopting(false);
    setJustAdoptedId(null);
    setSelectedIndex((idx + activePets.length) % activePets.length);
  };

  const owned = selectedPet ? ownedPetIds.has(selectedPet.id) : false;
  const ownedCount = selectedPet ? ownedCountByPetId.get(selectedPet.id) || 0 : 0;
  const blockedDuplicate = Boolean(selectedPet && owned && !selectedPet.allowDuplicates);
  const affordable = selectedPet ? userCoins >= selectedPet.price : false;
  const accent = selectedPet
    ? RARITY_ACCENT[selectedPet.rarity] || RARITY_ACCENT.rare
    : RARITY_ACCENT.rare;

  const startAdopt = () => {
    if (!selectedPet || blockedDuplicate || !affordable) return;
    setAdoptName(selectedPet.name);
    setActivateNow(true);
    setAdopting(true);
  };

  const handleConfirmAdopt = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPet || busy) return;
    setBusy(true);
    try {
      const ok = await onBuyPet(selectedPet, adoptName.trim() || selectedPet.name, activateNow);
      if (ok) {
        setAdopting(false);
        setJustAdoptedId(selectedPet.id);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] overflow-hidden select-none bg-[#2D1B10]"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="דוגי-סטייל"
    >
      {/* Full-Viewport Illustrated Pet Shop Interior */}
      <img
        src={shopTab === 'food' ? PET_FOOD_BANNER_BG : PET_SHOP_STAGE_BG}
        alt="פנים דוגי-סטייל"
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none transition-opacity duration-300"
      />

      {/* Subtle moody underground edge vignette for text legibility without hiding the artwork */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          shopTab === 'food'
            ? 'bg-gradient-to-b from-[#2A170B]/60 via-[#2A170B]/35 to-[#2A170B]/75'
            : 'bg-gradient-to-b from-[#120A05]/45 via-[#120A05]/10 to-[#120A05]/65'
        }`}
      />

      {/* Main Boutique Layout */}
      <div className="relative z-10 h-full w-full flex flex-col justify-between">
        {/* TOP BAR — Wooden Hanging Shop Sign + Tabs + Coins + My Pets + Back */}
        <header className="shrink-0 px-3 sm:px-6 pt-3 sm:pt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            {/* Hanging Carved Wooden Shop Sign */}
            <div className="flex items-center gap-2.5 sm:gap-3 rounded-2xl border-[3px] border-[#3F2312] bg-gradient-to-b from-[#A86B38] via-[#875026] to-[#683A18] px-3.5 sm:px-5 py-2 shadow-[0_6px_0_rgba(45,25,11,0.55),0_10px_22px_rgba(20,10,4,0.45)] min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-[#FFF4D2] border-2 border-[#3F2312] flex items-center justify-center text-[#9A4E10] shadow-inner">
                {shopTab === 'food' ? (
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <PawPrint className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-lg sm:text-2xl text-[#FFF8E6] leading-none truncate drop-shadow-[0_2px_0_rgba(45,25,11,0.85)]">
                  דוגי-סטייל
                </h1>
                <p className="hidden sm:block text-[11px] font-bold text-[#FDE68A] leading-tight mt-0.5 whitespace-nowrap">
                  {shopTab === 'food'
                    ? 'מאפייה ומעדנייה לחיות מחמד'
                    : 'בחר חבר נאמן לעיירה ולמערה שלך'}
                </p>
              </div>
            </div>

            {/* Department Switcher Tabs */}
            <div className="inline-flex items-center p-1 rounded-2xl border-[2.5px] border-[#3F2312] bg-[#5C3416]/90 shadow-[0_4px_0_rgba(45,25,11,0.45)]">
              <button
                type="button"
                onClick={() => setShopTab('pets')}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                  shopTab === 'pets'
                    ? 'bg-[#FFF8E6] text-[#3B2106] shadow'
                    : 'text-[#FDE68A] hover:text-white'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
                חיות מחמד
              </button>
              <button
                type="button"
                onClick={() => setShopTab('food')}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                  shopTab === 'food'
                    ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#3B2106] shadow'
                    : 'text-[#FDE68A] hover:text-white'
                }`}
              >
                <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                מזון ופינוקים
              </button>
            </div>
          </div>

          {/* Right Action Controls (single-line, high contrast) */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 rounded-xl border-[2.5px] border-[#3F2312] bg-[#FFF8E6] text-[#4A280A] font-num font-black text-xs sm:text-sm shadow-[0_4px_0_rgba(45,25,11,0.4)] whitespace-nowrap shrink-0"
              aria-label={`יתרת מטבעות: ${userCoins}`}
            >
              <GameCoinIcon className="w-5 h-5" />
              <span className="tabular-nums">{userCoins.toLocaleString('he-IL')}</span>
            </div>

            {onReturnToPet && (
              <button
                type="button"
                onClick={onReturnToPet}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border-[2.5px] border-[#3F2312] bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-105 text-white text-xs sm:text-sm font-black shadow-[0_4px_0_rgba(6,78,59,0.5)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{returnToPetLabel || 'חזור להאכלה'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenMyPets}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-4 rounded-xl border-[2.5px] border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] hover:brightness-105 active:translate-y-0.5 text-[#3B2106] text-xs sm:text-sm font-black shadow-[0_4px_0_rgba(45,25,11,0.45)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <PawPrint className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">החיות שלי</span>
              <span className="tabular-nums">({userPets.length})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="סגור את דוגי-סטייל"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3.5 rounded-xl border-[2.5px] border-[#3F2312] bg-[#FFF8E6] hover:bg-[#FEECC8] active:translate-y-0.5 text-[#3B2106] text-xs font-black shadow-[0_4px_0_rgba(45,25,11,0.4)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4 shrink-0 hidden sm:block" aria-hidden="true" />
              <span className="hidden sm:inline">חזור</span>
              <X className="w-5 h-5 sm:hidden" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* CENTER — Food Bakery Department OR Illustrated Pet Stage */}
        {shopTab === 'food' ? (
          <main className="flex-1 min-h-0 px-3 sm:px-6 py-3 flex flex-col gap-3 overflow-hidden">
            <div className="mx-auto w-full max-w-5xl flex-1 min-h-0 flex flex-col rounded-3xl border-[3px] border-[#3F2312] bg-[#FFF8E6]/92 backdrop-blur-sm shadow-[0_12px_36px_rgba(20,10,4,0.5)] overflow-hidden">
              {/* Food Filters & Quantity Selector */}
              <div className="shrink-0 px-4 py-3 bg-gradient-to-l from-[#FDE68A] via-[#FCD34D] to-[#F59E0B] border-b-[3px] border-[#3F2312] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {FOOD_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFoodCategory(cat)}
                      className={`min-h-[32px] px-3 rounded-xl border-2 text-xs font-black cursor-pointer transition-colors ${
                        foodCategory === cat
                          ? 'bg-[#3F2312] text-[#FFF8E6] border-[#3F2312]'
                          : 'bg-[#FFFDF5] text-[#5C3416] border-[#3F2312]/40 hover:bg-[#FEF3C7]'
                      }`}
                    >
                      {PET_FOOD_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-[#5C3416] tabular-nums">
                    במלאי שלך: {totalFoodOwned} פריטים
                  </span>
                  <div className="inline-flex items-center rounded-xl border-2 border-[#3F2312] bg-[#FFFDF5] p-0.5">
                    {([1, 3, 5] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setBuyQty(n)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black font-num cursor-pointer ${
                          buyQty === n
                            ? 'bg-[#3F2312] text-[#FDE68A]'
                            : 'text-[#5C3416] hover:bg-[#FEF3C7]'
                        }`}
                      >
                        ×{n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Food Grid */}
              <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {filteredFoods.map((food) => {
                  const ownedQty = foodQtyMap[food.id] || 0;
                  const totalCost = food.price * buyQty;
                  const canAfford = userCoins >= totalCost;
                  const isBuying = buyingFoodId === food.id;
                  const justBought = justBoughtFoodId === food.id;

                  return (
                    <div
                      key={food.id}
                      className={`rounded-2xl border-[2.5px] p-3.5 flex flex-col justify-between gap-3 transition-all ${
                        justBought
                          ? 'border-emerald-600 bg-emerald-50 shadow-[0_6px_18px_rgba(16,185,129,0.28)] -translate-y-0.5'
                          : 'border-[#3F2312]/55 bg-white shadow-[0_4px_0_rgba(63,35,18,0.16)]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] font-black text-[#8A6A46]">
                            {PET_FOOD_CATEGORY_LABELS[food.category]}
                          </span>
                          <span
                            className={`text-[11px] font-black font-num tabular-nums ${
                              ownedQty > 0 ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            במלאי: {ownedQty}
                          </span>
                        </div>

                        <div className="h-20 rounded-xl bg-gradient-to-b from-[#FFFDF5] to-[#FEF3C7]/70 border border-[#E5D5B7] flex items-center justify-center relative">
                          <PetFoodIcon foodId={food.id} className="w-16 h-16 drop-shadow" />
                          {justBought && (
                            <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow gz-pop-in">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-base text-[#3A2006] leading-tight">
                            {food.name}
                          </h3>
                          <p className="text-[11px] font-medium text-[#6B4A31] leading-snug mt-0.5">
                            {food.description}
                          </p>
                        </div>

                        <div className="text-[10px] font-bold text-[#5C3F28] tabular-nums space-y-0.5 border-t border-dashed border-[#E5D5B7] pt-2">
                          <div>
                            +{food.hungerRestore} שובע · +{food.happinessBoost} מצב רוח · +{food.energyRestore} אנרגיה
                          </div>
                          <div>
                            +{food.healthBoost} בריאות · +{food.friendshipPoints} חברות
                          </div>
                          {food.effectLabel && (
                            <div className="text-purple-700 font-black">
                              אפקט: {food.effectLabel}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-black">
                          <span className="text-[#6B4A31]">מחיר (×{buyQty})</span>
                          <span className="inline-flex items-center gap-1 font-num text-sm text-[#78350F] tabular-nums">
                            <GameCoinIcon className="w-4 h-4" />
                            {totalCost.toLocaleString('he-IL')}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!onBuyFood || isBuying || !canAfford}
                          onClick={() => void handleBuyFood(food.id)}
                          className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 text-xs font-black transition-all cursor-pointer disabled:cursor-not-allowed ${
                            canAfford
                              ? 'border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#3A2006] shadow-[0_3px_0_rgba(63,35,18,0.3)] hover:brightness-105 active:translate-y-0.5'
                              : 'border-[#C5AF8A] bg-[#EDE0C4] text-[#7A5638]'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                          {isBuying
                            ? 'רוכש...'
                            : canAfford
                              ? `קנה ×${buyQty}`
                              : `חסרים ${(totalCost - userCoins).toLocaleString('he-IL')}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>
        ) : (
        <main className="flex-1 min-h-0 relative px-3 sm:px-6 flex flex-col items-center justify-center gap-3 overflow-y-auto lg:overflow-visible py-2">
          {activePets.length === 0 ? (
            <div className="my-auto max-w-md w-full rounded-3xl border-[3px] border-[#4A2E1B] bg-[#FFFDF5]/95 p-8 text-center shadow-2xl space-y-3">
              <PawPrint className="w-12 h-12 mx-auto text-[#B45309]" aria-hidden="true" />
              <h2 className="font-display text-2xl text-[#3A2418]">החנות נערכת לקלוט חיות חדשות</h2>
              <p className="text-sm font-medium text-[#6B4A31]">
                אין כרגע חיות מחמד זמינות בחנות. אפשר להוסיף חיות חדשות דרך פאנל הניהול.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-xl border-2 border-[#4A2E1B] bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-[#3A2006] font-black text-sm cursor-pointer"
              >
                חזרה לעיירה
              </button>
            </div>
          ) : (
            <>
              {/* CENTER: Hero Live Pet Pedestal Area — centered on screen & over the pedestal */}
              <div className="relative flex-1 min-h-[250px] sm:min-h-[310px] w-full flex flex-col items-center justify-end lg:justify-end pb-2 lg:pb-[8vh]">
                <div className="relative w-full max-w-[340px] sm:max-w-[440px] lg:max-w-[390px] xl:max-w-[500px] flex flex-col items-center">
                {/* Soft spotlight halo behind active pet on the wooden pedestal */}
                {selectedPet && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-1/2 bottom-[6%] lg:bottom-[14%] -translate-x-1/2 w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] rounded-full bg-radial ${accent.glow} blur-2xl`}
                  />
                )}

                {/* Prev / Next Navigation Arrows symmetrically flanking the centered pet */}
                {activePets.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => selectByIndex(selectedIndex - 1)}
                      aria-label="חיית מחמד קודמת"
                      className="absolute right-0 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full border-[2.5px] border-[#3F2312] bg-[#FFF8E6]/95 hover:bg-[#FEF08A] text-[#3B2106] flex items-center justify-center shadow-[0_4px_0_rgba(45,25,11,0.45)] active:translate-y-[calc(-50%+2px)] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-6 h-6" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectByIndex(selectedIndex + 1)}
                      aria-label="חיית מחמד הבאה"
                      className="absolute left-0 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full border-[2.5px] border-[#3F2312] bg-[#FFF8E6]/95 hover:bg-[#FEF08A] text-[#3B2106] flex items-center justify-center shadow-[0_4px_0_rgba(45,25,11,0.45)] active:translate-y-[calc(-50%+2px)] transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                    </button>
                  </>
                )}

                {/* Exact Original Pet Artwork Standing on the Pedestal */}
                <AnimatePresence mode="wait">
                  {selectedPet && (
                    <motion.div
                      key={selectedPet.id}
                      initial={{ opacity: 0, y: 16, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="relative flex flex-col items-center z-10"
                    >
                      {/* Celebration sparkles immediately after adoption */}
                      {justAdoptedId === selectedPet.id && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20"
                        >
                          <span className="gz-pet-heart text-2xl">❤️</span>
                          <span className="gz-pet-heart text-2xl" style={{ animationDelay: '0.14s' }}>
                            ✨
                          </span>
                          <span className="gz-pet-heart text-2xl" style={{ animationDelay: '0.28s' }}>
                            ❤️
                          </span>
                        </div>
                      )}

                      <div
                        className={`relative w-[190px] h-[190px] sm:w-[250px] sm:h-[250px] lg:w-[300px] lg:h-[300px] flex items-end justify-center ${
                          justAdoptedId === selectedPet.id
                            ? 'gz-pet-happy'
                            : `gz-pet-idle-${selectedPet.moveStyle}`
                        }`}
                        style={{ transformOrigin: '50% 92%' }}
                      >
                        {imgFailedMap[selectedPet.id] ? (
                          <div className="w-36 h-36 rounded-3xl border-2 border-dashed border-[#875026] bg-[#FFF4D2]/90 flex flex-col items-center justify-center text-[#6B4A31] gap-2">
                            <PawPrint className="w-10 h-10" />
                            <span className="text-xs font-bold">התמונה לא נטענה</span>
                          </div>
                        ) : (
                          <img
                            src={selectedPet.imageUrl}
                            alt={selectedPet.name}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setImgFailedMap((prev) => ({ ...prev, [selectedPet.id]: true }))
                            }
                            className="w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(32,16,6,0.42)] transition-transform duration-200"
                            style={{
                              transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)',
                            }}
                          />
                        )}
                      </div>

                      {/* Soft grounding shadow onto the cushioned wooden pedestal */}
                      <div
                        aria-hidden="true"
                        className="w-36 sm:w-44 h-4 -mt-2 rounded-full bg-[#2A1406]/35 blur-[5px]"
                      />

                      {/* Subtle Flip Control */}
                      <button
                        type="button"
                        onClick={() => setFacing((f) => (f === 'right' ? 'left' : 'right'))}
                        aria-label="הפוך כיוון תצוגה"
                        className="mt-2 inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full border-2 border-[#3F2312]/80 bg-[#FFF8E6]/90 hover:bg-[#FEF08A] text-[#3B2106] text-[11px] font-black shadow cursor-pointer"
                      >
                        <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>סובב</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
                </div>
              </div>

              {/* SIDE: Warm Parchment Boutique Adoption Counter Panel (floats neatly on the left on desktop so the pet stays centered) */}
              {selectedPet && (
                <aside className="shrink-0 w-full max-w-[380px] lg:max-w-none lg:w-[292px] xl:w-[340px] lg:absolute lg:left-4 xl:left-6 lg:top-1/2 lg:-translate-y-1/2 z-20">
                  <div className="rounded-3xl border-[3px] border-[#3F2312] bg-[#FFF8E6]/95 backdrop-blur-sm shadow-[0_8px_0_rgba(45,25,11,0.45),0_18px_36px_rgba(20,10,4,0.4)] overflow-hidden text-[#3A2418]">
                    {/* Carved wood top trim */}
                    <div className="h-3 bg-gradient-to-l from-[#A86B38] via-[#C68642] to-[#875026] border-b-2 border-[#3F2312]" />

                    <div className="p-4 sm:p-5 space-y-3.5">
                      {/* Title & clean unboxed metadata line */}
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="font-display text-2xl sm:text-[28px] text-[#3A2006] leading-tight">
                            {selectedPet.name}
                          </h2>
                          {owned && (
                            <span
                              className="inline-flex items-center gap-1 text-emerald-700 text-xs font-black shrink-0 pt-1.5 whitespace-nowrap"
                              title="כבר נמצאת באוסף שלך"
                            >
                              <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                              באוסף
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-[#6B4A31] flex items-center gap-1.5">
                          <span className={accent.text}>{PET_RARITY_LABELS[selectedPet.rarity]}</span>
                          <span aria-hidden="true">·</span>
                          <span>תנועה {MOVE_STYLE_HE[selectedPet.moveStyle]}</span>
                          {ownedCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums text-emerald-700">בבעלותך {ownedCount}</span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Pet Description */}
                      <p className="text-xs sm:text-sm font-medium text-[#5C3F28] leading-relaxed">
                        {selectedPet.description ||
                          'חברה נאמנה ושמחה שתלווה אותך ברחבי עיירת השלג ותסתובב איתך במערה!'}
                      </p>

                      {/* Divider */}
                      <div className="border-t-2 border-dashed border-[#D8C5A3]" />

                      {adopting ? (
                        <form onSubmit={(e) => void handleConfirmAdopt(e)} className="space-y-3">
                          <label className="block space-y-1">
                            <span className="text-xs font-extrabold text-[#5C3F28]">
                              שם לחיית המחמד החדשה שלך
                            </span>
                            <input
                              ref={nameInputRef}
                              type="text"
                              maxLength={24}
                              value={adoptName}
                              onChange={(e) => setAdoptName(e.target.value)}
                              className="w-full min-h-[42px] rounded-xl border-2 border-[#4A2E1B] bg-white px-3 text-sm font-bold text-[#3A2418] focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                            />
                          </label>

                          <label className="flex items-center gap-2 text-xs font-bold text-[#5C3F28] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activateNow}
                              onChange={(e) => setActivateNow(e.target.checked)}
                              className="w-4 h-4 accent-emerald-600"
                            />
                            <span>תעקוב אחריי מיד אחרי האימוץ</span>
                          </label>

                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="submit"
                              disabled={busy}
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-105 text-white font-black text-sm shadow-[0_3px_0_rgba(6,78,59,0.5)] cursor-pointer disabled:opacity-60"
                            >
                              <Sparkles className="w-4 h-4" aria-hidden="true" />
                              {busy ? 'מאמץ...' : `אשר אימוץ (${selectedPet.price.toLocaleString('he-IL')})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdopting(false)}
                              className="min-h-[44px] px-3.5 rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E2D0AA] text-[#3A2418] font-black text-xs cursor-pointer"
                            >
                              ביטול
                            </button>
                          </div>
                        </form>
                      ) : justAdoptedId === selectedPet.id ? (
                        <div className="space-y-2.5">
                          <div className="rounded-xl bg-emerald-50 border-2 border-emerald-500/70 px-3 py-2 text-xs font-black text-emerald-900 flex items-center gap-2">
                            <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                            <span>אימצת בהצלחה! החבר החדש כבר באוסף שלך.</span>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenMyPets}
                            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] hover:brightness-105 text-[#3B2106] font-black text-sm shadow-[0_3px_0_rgba(45,25,11,0.4)] cursor-pointer"
                          >
                            <PawPrint className="w-4 h-4" aria-hidden="true" />
                            צפה ונהל ב״החיות שלי״
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#6B4A31]">מחיר אימוץ</span>
                            <span className="inline-flex items-center gap-1.5 font-num font-black text-xl text-[#78350F] tabular-nums">
                              <GameCoinIcon className="w-5 h-5" />
                              {selectedPet.price.toLocaleString('he-IL')}
                            </span>
                          </div>

                          {blockedDuplicate ? (
                            <button
                              type="button"
                              onClick={onOpenMyPets}
                              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-sm cursor-pointer transition-colors"
                            >
                              <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                              <span>כבר באוסף שלך — נהל חיה</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={startAdopt}
                              className={`w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border-2 font-black text-sm transition-all cursor-pointer disabled:cursor-not-allowed ${
                                affordable
                                  ? 'border-[#3F2312] bg-gradient-to-b from-[#FDE047] via-[#FBBF24] to-[#D97706] text-[#3A2006] shadow-[0_4px_0_rgba(45,25,11,0.45)] hover:brightness-105 active:translate-y-0.5'
                                  : 'border-[#A88656] bg-[#EDE0C4] text-[#7A5638]'
                              }`}
                            >
                              <PawPrint className="w-4 h-4" aria-hidden="true" />
                              {affordable
                                ? owned
                                  ? 'אמץ נוספת'
                                  : 'אמץ את החיה'
                                : `חסרים ${(selectedPet.price - userCoins).toLocaleString('he-IL')} מטבעות`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </aside>
              )}
            </>
          )}
        </main>
        )}

        {/* BOTTOM — Wooden Showcase Shelf Carousel of ALL Existing Pets */}
        {shopTab === 'pets' && activePets.length > 0 && (
          <footer className="shrink-0 px-3 sm:px-6 pb-3 sm:pb-4 z-20">
            <div className="mx-auto max-w-4xl rounded-2xl border-[3px] border-[#3F2312] bg-gradient-to-b from-[#9E6334]/95 via-[#7E4B26]/95 to-[#5C3416]/95 p-2 sm:p-2.5 shadow-[0_6px_0_rgba(32,16,6,0.6),0_12px_28px_rgba(15,8,2,0.5)]">
              <div
                className="flex items-stretch justify-start sm:justify-center gap-2.5 overflow-x-auto pb-0.5"
                role="listbox"
                aria-label="בחר חיית מחמד לתצוגה"
              >
                {activePets.map((pet, idx) => {
                  const isSelected = idx === selectedIndex;
                  const isOwned = ownedPetIds.has(pet.id);
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => selectByIndex(idx)}
                      className={`relative shrink-0 w-[104px] sm:w-[126px] rounded-xl border-2 px-2 py-2 flex flex-col items-center justify-between gap-1 cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A] ${
                        isSelected
                          ? 'bg-gradient-to-b from-[#FFFDF5] to-[#FDE68A] border-[#FBBF24] -translate-y-1 shadow-[0_6px_14px_rgba(20,10,4,0.45)]'
                          : 'bg-[#FFF8E6]/90 border-[#3F2312] hover:bg-[#FFFDF5] hover:-translate-y-0.5'
                      }`}
                    >
                      {isOwned && (
                        <span
                          aria-label="בבעלותך"
                          className="absolute top-1 left-1 w-5 h-5 rounded-full bg-emerald-500 border border-white text-white flex items-center justify-center shadow"
                        >
                          <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}

                      <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                        <img
                          src={pet.imageUrl}
                          alt={pet.name}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain drop-shadow-[0_4px_6px_rgba(32,16,6,0.3)]"
                        />
                      </div>

                      <div className="w-full text-center min-w-0">
                        <div className="text-[11px] sm:text-xs font-black text-[#3A2418] truncate">
                          {pet.name}
                        </div>
                        <div className="text-[10px] font-num font-bold text-[#92400E] tabular-nums inline-flex items-center gap-0.5">
                          <GameCoinIcon className="w-3.5 h-3.5" />
                          {pet.price.toLocaleString('he-IL')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
