import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Check, Layers, PawPrint, Sparkles, Store, X } from 'lucide-react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  PET_RARITY_LABELS,
  type CatalogPack,
  type CatalogPet,
  type UserPet,
  type UserPrivate,
} from '../types';
import { STORYBOOK_ASSETS, getPackArtwork } from './storybookTheme';
import { GlossySapphireHeader } from './gameShellTheme';
import { orderItemsByIds } from '../lib/catalogLayouts';
import { useCatalogLayouts } from '../lib/catalogLayoutsStore';

interface PackShopPageProps {
  packs: CatalogPack[];
  pets?: CatalogPet[];
  userPets?: UserPet[];
  userData: UserPrivate;
  buyingPackId: string | null;
  initialTab?: 'packs' | 'pets';
  onBuyPack: (pack: CatalogPack) => Promise<void>;
  onBuyPet?: (pet: CatalogPet, customName: string, activateNow: boolean) => Promise<boolean | void>;
  onOpenDedicatedPetShop?: () => void;
}

const TIER_STYLES: Record<
  string,
  {
    label: string;
    frameGradient: string;
    borderColor: string;
    shadowColor: string;
    velvetBg: string;
    stageGlow: string;
    labelInk: string;
    btnClass: string;
    btnShadow: string;
  }
> = {
  basic: {
    label: 'סדרה בסיסית',
    frameGradient: 'linear-gradient(180deg, #B97E49 0%, #8A5226 52%, #5E3314 100%)',
    borderColor: '#3B1E08',
    shadowColor: 'rgba(42,18,6,0.6)',
    velvetBg: 'linear-gradient(180deg, #1A2F4F 0%, #24406B 62%, #13223B 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(125,211,252,0.5) 0%, rgba(14,165,233,0.12) 60%, transparent 100%)',
    labelInk: 'text-[#1D4E89]',
    btnClass: 'bg-gradient-to-b from-[#49D0FF] via-[#0EA5E9] to-[#026FC2] text-white border-[#0A305C]',
    btnShadow: '0 4px 0 #0A305C, inset 0 2px 0 rgba(255,255,255,0.55)',
  },
  rare: {
    label: 'סדרה נדירה',
    frameGradient: 'linear-gradient(180deg, #4E82C9 0%, #265196 50%, #173466 100%)',
    borderColor: '#0E2042',
    shadowColor: 'rgba(14,32,66,0.62)',
    velvetBg: 'linear-gradient(180deg, #162354 0%, #213478 62%, #0E173B 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(96,165,250,0.62) 0%, rgba(37,99,235,0.18) 62%, transparent 100%)',
    labelInk: 'text-[#1E40AF]',
    btnClass: 'bg-gradient-to-b from-[#60A5FA] via-[#2563EB] to-[#1D4ED8] text-white border-[#0F1F5C]',
    btnShadow: '0 4px 0 #0F1F5C, inset 0 2px 0 rgba(255,255,255,0.5)',
  },
  epic: {
    label: 'סדרה אפית',
    frameGradient: 'linear-gradient(180deg, #9C5CE0 0%, #6B28B5 48%, #431775 100%)',
    borderColor: '#290B4D',
    shadowColor: 'rgba(41,11,77,0.64)',
    velvetBg: 'linear-gradient(180deg, #2B1248 0%, #3E1C66 62%, #1C0A33 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(216,180,254,0.62) 0%, rgba(124,58,237,0.2) 62%, transparent 100%)',
    labelInk: 'text-[#6B21A8]',
    btnClass: 'bg-gradient-to-b from-[#C084FC] via-[#7C3AED] to-[#5B21B6] text-white border-[#2E1065]',
    btnShadow: '0 4px 0 #2E1065, inset 0 2px 0 rgba(255,255,255,0.5)',
  },
  legendary: {
    label: 'מהדורה אגדית',
    frameGradient: 'linear-gradient(180deg, #FFF3A1 0%, #EAB308 44%, #A16207 100%)',
    borderColor: '#4A2400',
    shadowColor: 'rgba(74,36,0,0.65)',
    velvetBg: 'linear-gradient(180deg, #3D1221 0%, #581A2C 62%, #260A14 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(254,240,138,0.8) 0%, rgba(245,158,11,0.26) 58%, transparent 100%)',
    labelInk: 'text-[#92400E]',
    btnClass: 'bg-gradient-to-b from-[#FFF3A1] via-[#FBBF24] to-[#D97706] text-[#3B1F00] border-[#4D2200]',
    btnShadow: '0 4px 0 #4D2200, inset 0 2px 0 rgba(255,255,255,0.75)',
  },
  uncommon: {
    label: 'סדרה לא נפוצה',
    frameGradient: 'linear-gradient(180deg, #4FB98C 0%, #178058 50%, #0D5137 100%)',
    borderColor: '#063826',
    shadowColor: 'rgba(6,56,38,0.6)',
    velvetBg: 'linear-gradient(180deg, #0E3328 0%, #174D3C 62%, #08211A 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(110,231,183,0.6) 0%, rgba(16,185,129,0.16) 62%, transparent 100%)',
    labelInk: 'text-[#047857]',
    btnClass: 'bg-gradient-to-b from-[#4ADE80] via-[#10B981] to-[#059669] text-white border-[#064E3B]',
    btnShadow: '0 4px 0 #064E3B, inset 0 2px 0 rgba(255,255,255,0.5)',
  },
  mythical: {
    label: 'מהדורה מיתית',
    frameGradient: 'linear-gradient(180deg, #F472B6 0%, #BE185D 48%, #7F1240 100%)',
    borderColor: '#4A0724',
    shadowColor: 'rgba(74,7,36,0.62)',
    velvetBg: 'linear-gradient(180deg, #3A0E26 0%, #561638 62%, #240717 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(249,168,212,0.72) 0%, rgba(219,39,119,0.22) 60%, transparent 100%)',
    labelInk: 'text-[#9D174D]',
    btnClass: 'bg-gradient-to-b from-[#F472B6] via-[#DB2777] to-[#9D174D] text-white border-[#500724]',
    btnShadow: '0 4px 0 #500724, inset 0 2px 0 rgba(255,255,255,0.5)',
  },
  custom: {
    label: 'מהדורה מיוחדת',
    frameGradient: 'linear-gradient(180deg, #C76F40 0%, #8E3F24 50%, #5A2414 100%)',
    borderColor: '#361309',
    shadowColor: 'rgba(54,19,9,0.6)',
    velvetBg: 'linear-gradient(180deg, #2B1726 0%, #402237 62%, #1C0D18 100%)',
    stageGlow: 'radial-gradient(circle at 50% 48%, rgba(253,186,116,0.6) 0%, rgba(217,119,6,0.18) 62%, transparent 100%)',
    labelInk: 'text-[#9A3412]',
    btnClass: 'bg-gradient-to-b from-[#FDBA74] via-[#EA580C] to-[#C2410C] text-white border-[#431407]',
    btnShadow: '0 4px 0 #431407, inset 0 2px 0 rgba(255,255,255,0.5)',
  },
};

export function PackShopPage({
  packs,
  pets = [],
  userPets = [],
  userData,
  buyingPackId,
  initialTab = 'packs',
  onBuyPack,
  onBuyPet,
  onOpenDedicatedPetShop,
}: PackShopPageProps) {
  const [shopTab, setShopTab] = useState<'packs' | 'pets'>(initialTab);
  const [adoptTarget, setAdoptTarget] = useState<CatalogPet | null>(null);
  const [adoptName, setAdoptName] = useState('');
  const [activateNow, setActivateNow] = useState(true);
  const [buyingPet, setBuyingPet] = useState(false);

  useEffect(() => {
    setShopTab(initialTab);
  }, [initialTab]);

  const catalogLayouts = useCatalogLayouts();
  const activePacks = orderItemsByIds(
    packs.filter((p) => p.active),
    catalogLayouts.packs.itemOrderByCategory.all,
  );
  const activePets = orderItemsByIds(
    pets.filter((p) => p.active),
    catalogLayouts.pets.itemOrderByCategory.all,
  );
  const ownedPetIds = new Set(userPets.map((up) => up.petId));

  const openAdoptModal = (pet: CatalogPet) => {
    setAdoptTarget(pet);
    setAdoptName(pet.name);
    setActivateNow(true);
  };

  const handleConfirmAdopt = async (e: FormEvent) => {
    e.preventDefault();
    if (!adoptTarget || !onBuyPet) return;
    setBuyingPet(true);
    try {
      await onBuyPet(adoptTarget, adoptName.trim() || adoptTarget.name, activateNow);
      setAdoptTarget(null);
    } finally {
      setBuyingPet(false);
    }
  };

  return (
    <div className="space-y-6 pb-8 pt-2">
      <GlossySapphireHeader
        variant="sapphire"
        icon={
          <img
            src={STORYBOOK_ASSETS.albumEmblem}
            alt="סמל חנות הקלפים"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        }
        title={shopTab === 'pets' ? 'דוגי-סטייל · חנות החיות' : 'חנות וחבילות'}
        subtitle={
          shopTab === 'pets'
            ? 'אמץ חיות מחמד מתוקות שיעקבו אחריך ברחבי עולם GAMEZONE ויסתובבו בחופשיות במערה שלך!'
            : 'בחר חבילת קלפים. לכל חבילה סיכויי נדירות שקופים וברורים.'
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="קטגוריות חנות"
              className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#002A78]/85 border-2 border-sky-300/60 shadow-inner"
            >
              <button
                type="button"
                role="tab"
                aria-selected={shopTab === 'packs'}
                onClick={() => setShopTab('packs')}
                className={`inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  shopTab === 'packs'
                    ? 'bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] text-[#3B1F00] border border-[#4D2200] shadow-[0_2px_0_#4D2200]'
                    : 'text-[#FDE8D2] hover:bg-white/10'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                חבילות קלפים
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={shopTab === 'pets'}
                onClick={() => {
                  if (onOpenDedicatedPetShop) {
                    onOpenDedicatedPetShop();
                    return;
                  }
                  setShopTab('pets');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  shopTab === 'pets'
                    ? 'bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] text-[#3B1F00] border border-[#4D2200] shadow-[0_2px_0_#4D2200]'
                    : 'text-[#FDE8D2] hover:bg-white/10'
                }`}
              >
                <PawPrint className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                דוגי-סטייל ({activePets.length})
              </button>
            </div>

            <div className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-2xl bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] border-[2.5px] border-[#4D2200] text-[#3B1F00] font-num font-black text-sm shadow-[0_3px_0_#4D2200,inset_0_2px_0_rgba(255,255,255,0.78)] whitespace-nowrap shrink-0">
              <GameCoinIcon className="w-5 h-5 shrink-0" />
              <span>{(userData.coins || 0).toLocaleString('he-IL')}</span>
              <span className="text-xs font-sans font-extrabold text-[#5E3004]">מטבעות</span>
            </div>
          </div>
        }
      />

      {shopTab === 'packs' ? (
        /* Wooden Market Shelf Booster Pedestals */
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {activePacks.map((pack, idx) => {
              const affordable = (userData.coins || 0) >= pack.price;
              const busy = buyingPackId === pack.id;
              const ts = TIER_STYLES[pack.tier] || TIER_STYLES.custom;
              const isLegendary = pack.tier === 'legendary';
              const packImg = getPackArtwork(pack);

              return (
                <motion.article
                  key={pack.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.045, duration: 0.24 }}
                  className="group rounded-[26px] border-[3.5px] p-2 flex flex-col justify-between gap-2.5 relative overflow-hidden transition-transform duration-200 hover:-translate-y-1.5"
                  style={{
                    background: ts.frameGradient,
                    borderColor: ts.borderColor,
                    boxShadow: `inset 0 3px 0 rgba(255,244,210,0.48), inset 0 -4px 0 rgba(20,6,2,0.4), 0 8px 0 ${ts.shadowColor}, 0 18px 34px rgba(10,2,4,0.52)`,
                  }}
                >
                  {isLegendary && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 holo-sheen opacity-50 group-hover:opacity-90 transition-opacity z-20"
                    />
                  )}

                  {/* Velvet Display Alcove */}
                  <div
                    className="relative rounded-[18px] border-[2.5px] p-4 flex flex-col items-center justify-center overflow-hidden"
                    style={{
                      borderColor: ts.borderColor,
                      background: ts.velvetBg,
                      boxShadow: 'inset 0 6px 18px rgba(0,0,0,0.62)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ background: ts.stageGlow }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-3 w-36 h-5 rounded-full blur-md opacity-65"
                      style={{ background: isLegendary ? '#FDE047' : '#FCD34D' }}
                    />

                    {(pack.isSpecialOffer || pack.badgeText || isLegendary) && (
                      <span className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] border-2 border-[#4D2200] text-[#3B1F00] text-[11px] font-black shadow-md whitespace-nowrap">
                        {isLegendary && <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        {pack.badgeText || (pack.isSpecialOffer ? 'מבצע בזאר' : 'בחירת האספנים')}
                      </span>
                    )}

                    <div className="relative z-10 w-36 sm:w-40 aspect-[3/4] rounded-xl overflow-hidden select-none transition-transform duration-200 group-hover:-translate-y-1.5 group-hover:scale-[1.04] drop-shadow-[0_14px_20px_rgba(0,0,0,0.62)] flex items-center justify-center">
                      <img
                        src={packImg}
                        alt={pack.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-center select-none pointer-events-none ${
                          pack.imageUrl ? 'object-contain' : 'object-cover'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Warm Cream Parchment Price Tag & Odds */}
                  <div
                    className="rounded-[18px] border-[2.5px] p-3.5 flex-1 flex flex-col justify-between gap-3.5 relative z-10 text-[#3A200C]"
                    style={{
                      borderColor: ts.borderColor,
                      background: 'linear-gradient(180deg, #FFFDF5 0%, #F7E8C9 60%, #EED6A8 100%)',
                      boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.92)',
                    }}
                  >
                    <div className="space-y-2.5">
                      <div>
                        <div className={`text-[11px] font-black tracking-wide ${ts.labelInk}`}>
                          {ts.label}
                        </div>
                        <h2 className="font-display text-lg font-black text-[#3A200C] leading-snug">
                          {pack.name}
                        </h2>
                        <p className="text-xs font-semibold text-[#5E3A1E] leading-relaxed min-h-[38px]">
                          {pack.description}
                        </p>
                      </div>

                      {/* Rarity Odds Bar */}
                      <div className="space-y-1.5 pt-2.5 border-t border-dashed border-[#B99260]">
                        <div className="text-[11px] font-extrabold text-[#5C3618] flex items-center justify-between">
                          <span>סיכויי נדירות</span>
                          <span className="inline-flex items-center gap-1 font-num">
                            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {pack.cardCount || 5} קלפים
                          </span>
                        </div>
                        <div
                          className="h-3 rounded-full overflow-hidden flex border-2 border-[#4A260C] bg-[#DEC599] shadow-inner"
                          role="img"
                          aria-label={`סיכויים: נפוץ ${pack.oddsCommon}%, נדיר ${pack.oddsRare}%, אפי ${pack.oddsEpic}%, אגדי ${pack.oddsLegendary}%`}
                        >
                          <div style={{ width: `${pack.oddsCommon}%` }} className="bg-[#64748B]" />
                          <div style={{ width: `${pack.oddsRare}%` }} className="bg-[#0284C7]" />
                          <div style={{ width: `${pack.oddsEpic}%` }} className="bg-[#7C3AED]" />
                          <div style={{ width: `${pack.oddsLegendary}%` }} className="bg-[#F59E0B]" />
                        </div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-num font-black">
                          <span className="text-[#475569]">נפוץ {pack.oddsCommon}%</span>
                          <span className="text-[#0369A1]">נדיר {pack.oddsRare}%</span>
                          <span className="text-[#6D28D9]">אפי {pack.oddsEpic}%</span>
                          <span className="text-[#92400E]">אגדי {pack.oddsLegendary}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Brass Price Tag & Buy Button */}
                    <div className="space-y-2.5 pt-2.5 border-t border-dashed border-[#B99260]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5C3618] font-extrabold">מחיר חבילה</span>
                        <div className="flex items-center gap-1.5">
                          {pack.originalPrice && pack.originalPrice > pack.price ? (
                            <span className="text-[11px] text-[#8B6B47] line-through font-num">
                              {pack.originalPrice.toLocaleString('he-IL')}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4CF] border border-[#9E6B24] px-2 py-0.5 font-num font-black text-sm text-[#6E3B04] shadow-sm">
                            <GameCoinIcon className="w-4 h-4 shrink-0" />
                            {pack.price.toLocaleString('he-IL')}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable || buyingPackId !== null}
                        onClick={() => onBuyPack(pack)}
                        className={`w-full min-h-[44px] py-2 px-3 rounded-2xl border-[2.5px] font-black text-xs sm:text-sm transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                          affordable
                            ? `${ts.btnClass} hover:brightness-105 active:translate-y-0.5`
                            : 'bg-[#DCCAA9] text-[#6B5439] border-[#967C5A]'
                        }`}
                        style={affordable ? { boxShadow: ts.btnShadow } : undefined}
                      >
                        {busy
                          ? 'פותח חבילה...'
                          : affordable
                            ? 'רכוש ופתח חבילה'
                            : `חסרים ${(pack.price - (userData.coins || 0)).toLocaleString('he-IL')} מטבעות`}
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Warm Wooden Counter Shelf Strip */}
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center justify-center gap-2 h-4 rounded-xl border-2 border-[#36160A]"
            style={{
              background: 'linear-gradient(180deg, #9E5E31 0%, #6E3918 55%, #4A220A 100%)',
              boxShadow: 'inset 0 2px 0 rgba(255,216,162,0.38), 0 6px 14px rgba(0,0,0,0.45)',
            }}
          />
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold text-[#FCE8CE]" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.85)' }}>
            <Store className="w-4 h-4 text-[#FCD34D]" aria-hidden="true" />
            <span>כל הקלפים שיוצאים מהחבילות נכנסים מיד לאלבום האוסף שלך וניתנים להחלפה ולשליחה לחברים!</span>
          </div>
        </div>
      ) : (
        /* Pet Shop Grid — Warm Mahogany Display Alcoves */
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {activePets.length === 0 ? (
            <div className="col-span-full rounded-[24px] border-[3px] border-dashed border-amber-300/60 bg-[#3B1712]/80 backdrop-blur-sm p-10 text-center space-y-2 text-[#FFF7E2]">
              <PawPrint className="w-10 h-10 mx-auto text-[#FCD34D]" aria-hidden="true" />
              <p className="font-display text-xl font-black">אין כרגע חיות מחמד זמינות בחנות</p>
              <p className="text-xs font-semibold text-[#FDE6C6]">בדוק שוב בקרוב לחיות חדשות!</p>
            </div>
          ) : (
            activePets.map((pet, idx) => {
              const owned = ownedPetIds.has(pet.id);
              const blockedDuplicate = owned && !pet.allowDuplicates;
              const affordable = (userData.coins || 0) >= pet.price;
              const tierKey = pet.rarity === 'common' ? 'basic' : pet.rarity;
              const ts = TIER_STYLES[tierKey] || TIER_STYLES.rare;
              const isLegendary = pet.rarity === 'legendary';

              return (
                <motion.article
                  key={pet.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.045, duration: 0.24 }}
                  className="group rounded-[26px] border-[3.5px] p-2 flex flex-col justify-between gap-2.5 relative overflow-hidden transition-transform duration-200 hover:-translate-y-1.5"
                  style={{
                    background: ts.frameGradient,
                    borderColor: ts.borderColor,
                    boxShadow: `inset 0 3px 0 rgba(255,244,210,0.48), inset 0 -4px 0 rgba(20,6,2,0.4), 0 8px 0 ${ts.shadowColor}, 0 18px 34px rgba(10,2,4,0.52)`,
                  }}
                >
                  {isLegendary && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 holo-sheen opacity-45 group-hover:opacity-85 transition-opacity z-20"
                    />
                  )}

                  <div
                    className="relative rounded-[18px] border-[2.5px] p-4 flex flex-col items-center justify-center overflow-hidden"
                    style={{
                      borderColor: ts.borderColor,
                      background: ts.velvetBg,
                      boxShadow: 'inset 0 6px 18px rgba(0,0,0,0.62)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ background: ts.stageGlow }}
                    />
                    <span className={`absolute top-2.5 right-2.5 z-20 px-2.5 py-0.5 rounded-xl border-2 border-[#4A260C] text-[11px] font-black shadow bg-[#FFFDF5] ${ts.labelInk}`}>
                      {PET_RARITY_LABELS[pet.rarity]}
                    </span>
                    {owned && (
                      <span className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl border-2 border-[#064E3B] bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white text-[11px] font-black shadow">
                        <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                        בבעלותך
                      </span>
                    )}

                    <div className="relative z-10 w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center select-none transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105">
                      <img
                        src={pet.imageUrl}
                        alt={pet.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.45)]"
                      />
                    </div>
                  </div>

                  <div
                    className="rounded-[18px] border-[2.5px] p-3.5 flex-1 flex flex-col justify-between gap-3 relative z-10 text-[#3A200C]"
                    style={{
                      borderColor: ts.borderColor,
                      background: 'linear-gradient(180deg, #FFFDF5 0%, #F7E8C9 60%, #EED6A8 100%)',
                      boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.92)',
                    }}
                  >
                    <div className="space-y-1">
                      <h2 className="font-display text-xl font-black text-[#3A200C] leading-snug">
                        {pet.name}
                      </h2>
                      <p className="text-xs font-semibold text-[#5E3A1E] leading-relaxed min-h-[38px]">
                        {pet.description || 'חברה מתוקה ונאמנה שתלווה אותך בעולם GAMEZONE ובמערה שלך!'}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2.5 border-t border-dashed border-[#B99260]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#5C3618] font-extrabold">מחיר אימוץ</span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4CF] border border-[#9E6B24] px-2 py-0.5 font-num font-black text-sm text-[#6E3B04]">
                          <GameCoinIcon className="w-4 h-4 shrink-0" />
                          {pet.price.toLocaleString('he-IL')}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={blockedDuplicate || !affordable || !onBuyPet}
                        onClick={() => openAdoptModal(pet)}
                        className={`w-full min-h-[44px] py-2 px-3 rounded-2xl border-[2.5px] font-black text-xs sm:text-sm transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                          blockedDuplicate
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-600'
                            : affordable
                              ? `${ts.btnClass} hover:brightness-105 active:translate-y-0.5`
                              : 'bg-[#DCCAA9] text-[#6B5439] border-[#967C5A]'
                        }`}
                        style={!blockedDuplicate && affordable ? { boxShadow: ts.btnShadow } : undefined}
                      >
                        {blockedDuplicate
                          ? 'כבר באוסף שלך ✓'
                          : affordable
                            ? owned
                              ? 'אמץ נוספת'
                              : 'אמץ חיית מחמד'
                            : `חסרים ${(pet.price - (userData.coins || 0)).toLocaleString('he-IL')} מטבעות`}
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })
          )}
        </div>
      )}

      {/* Pet Adoption Modal */}
      {adoptTarget && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
          onClick={() => setAdoptTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleConfirmAdopt(e)}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-[26px] border-[4px] border-[#002670] overflow-hidden text-[#08245E] p-1.5"
            style={{
              background: 'linear-gradient(180deg, #1E9BFF 0%, #0066E0 52%, #003E9E 100%)',
              boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.52), 0 24px 60px rgba(2,12,42,0.75)',
            }}
          >
            <div className="px-4 py-3 flex items-center justify-between">
              <h3
                className="font-display text-xl font-black text-white"
                style={{ textShadow: '0 2px 0 #002570' }}
              >
                אימוץ {adoptTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setAdoptTarget(null)}
                aria-label="סגור"
                className="w-9 h-9 rounded-full bg-white/90 border-2 border-[#002B82] text-[#002B82] flex items-center justify-center cursor-pointer shadow"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
            <div className="rounded-[20px] border-[3px] border-[#00349C] p-5 space-y-4 bg-gradient-to-b from-[#F4FBFF] to-[#DAEEFF]">
              <div className="flex justify-center">
                <div className="w-32 h-32 rounded-[22px] border-2 border-sky-300 bg-sky-900/90 flex items-center justify-center p-2 shadow-inner">
                  <img
                    src={adoptTarget.imageUrl}
                    alt={adoptTarget.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain drop-shadow-md"
                  />
                </div>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-extrabold text-sky-900">
                  תן שם לחיית המחמד שלך (עד 24 תווים)
                </span>
                <input
                  type="text"
                  maxLength={24}
                  autoFocus
                  value={adoptName}
                  onChange={(e) => setAdoptName(e.target.value)}
                  className="w-full rounded-xl border-2 border-sky-400 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateNow}
                  onChange={(e) => setActivateNow(e.target.checked)}
                  className="accent-emerald-600 w-4 h-4"
                />
                <span>הפעל שתעקוב אחריי מיד אחרי האימוץ</span>
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={buyingPet}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-[#4D2200] bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] text-[#3B1F00] font-black text-sm shadow-[0_3px_0_#4D2200] cursor-pointer disabled:opacity-60"
                >
                  <GameCoinIcon className="w-4 h-4 shrink-0" />
                  {buyingPet ? 'מאמץ...' : `אשר אימוץ (${adoptTarget.price})`}
                </button>
                <button
                  type="button"
                  onClick={() => setAdoptTarget(null)}
                  className="px-4 min-h-[44px] rounded-2xl border-2 border-sky-300 bg-white text-slate-800 font-black text-xs cursor-pointer shadow-sm"
                >
                  ביטול
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
