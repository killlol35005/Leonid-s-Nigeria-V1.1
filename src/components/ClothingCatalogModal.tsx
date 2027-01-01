import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  KeyRound,
  Lock,
  PartyPopper,
  RotateCcw,
  Shirt,
  Sparkles,
  X,
} from 'lucide-react';
import {
  COSMETIC_ITEMS,
  COSMETIC_RARITY_META,
  type AvatarSlot,
  type CosmeticItem,
} from '../data/worldCatalog';
import { api } from '../lib/api';
import { useCosmeticCatalogVersion } from '../lib/clothingTransforms';
import {
  buildCatalogPages,
  isMovableClothingSection,
  orderCategories,
  orderItemsByIds,
} from '../lib/catalogLayouts';
import { useCatalogLayouts } from '../lib/catalogLayoutsStore';
import { getItemCategoryLabelMap, useItemCategories } from '../lib/itemCategoriesStore';
import type { AvatarAppearancePatch, FashionCatalogResponse, UserPrivate } from '../types';
import { FashionItemIcon } from './FashionItemIcon';
import { GameCoinIcon } from './GameCoinIcon';
import { OTHER_PLAYER_CARD_FRAME_SRC } from './OtherPlayerCardModal';
import { STORYBOOK_ASSETS } from './storybookTheme';
import { WorldAvatar } from './WorldAvatar';

const ITEMS_PER_PAGE = 6; // Classic 2 columns x 3 rows editorial catalog spread
const OPEN_BOOK_IMAGE_SRC = '/assets/boutique/open_book_spread.png';

/**
 * Exact pixel-measured inner snowy mountain window of /assets/aistudio/image_a5333566.png (1062 x 1278).
 * Rendered via CSS crop directly from the original player-card asset (zero copy, zero modification).
 */
const CARD_PORTRAIT_CROP = {
  width: `${(1062 / 810) * 100}%`,
  height: `${(1278 / 774) * 100}%`,
  left: `${-(121 / 810) * 100}%`,
  top: `${-(280 / 774) * 100}%`,
} as const;

export interface ClothingCatalogModalProps {
  user: UserPrivate;
  ownedCosmetics: string[];
  onClose: () => void;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onEquipAvatar: (patch: {
    avatarSpecies?: string;
    avatarColor?: string;
    avatarEyeColor?: string;
    avatarEyes?: string;
    avatarExpression?: string;
    avatarHat?: string;
    avatarOutfit?: string;
    avatarShirt?: string;
    avatarPants?: string;
    avatarShoes?: string;
    avatarGlasses?: string;
    avatarCostume?: string;
    avatarAccessory?: string;
  }) => Promise<void>;
  onSyncState?: () => Promise<void>;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

type CatalogSection =
  | 'shirts'
  | 'hats'
  | 'glasses'
  | 'bags'
  | 'special'
  | 'rotating'
  | 'events'
  | 'secrets';

const SECTIONS: Array<{ id: CatalogSection; label: string; isEvent?: boolean; isSecret?: boolean; isRot?: boolean }> = [
  { id: 'shirts', label: 'חולצות' },
  { id: 'hats', label: 'כובעים' },
  { id: 'glasses', label: 'משקפיים' },
  { id: 'bags', label: 'תיקים ואביזרים' },
  { id: 'special', label: 'מיוחדים' },
  { id: 'rotating', label: 'מתחלף', isRot: true },
  { id: 'events', label: 'אירועים', isEvent: true },
  { id: 'secrets', label: 'סודות', isSecret: true },
];

const CLOTHING_SLOTS: AvatarSlot[] = [
  'shirt',
  'outfit',
  'hat',
  'glasses',
  'accessory',
  'pants',
  'shoes',
  'costume',
];

const SLOT_TO_USER_KEY: Record<AvatarSlot, keyof AvatarAppearancePatch> = {
  species: 'species',
  color: 'color',
  eyeColor: 'eyeColor',
  eyes: 'eyes',
  expression: 'expression',
  hat: 'hat',
  outfit: 'outfit',
  shirt: 'shirt',
  pants: 'pants',
  shoes: 'shoes',
  glasses: 'glasses',
  costume: 'costume',
  accessory: 'accessory',
};

const NONE_ID_FOR_SLOT: Partial<Record<AvatarSlot, string>> = {
  hat: 'hat_none',
  outfit: 'outfit_none',
  shirt: 'shirt_none',
  pants: 'pants_none',
  shoes: 'shoes_none',
  glasses: 'glasses_none',
  costume: 'costume_none',
  accessory: 'acc_none',
};

function userToAppearance(u: UserPrivate): Required<AvatarAppearancePatch> {
  return {
    species: u.avatarSpecies || 'species_fluff',
    color: u.avatarColor || 'color_sky',
    eyeColor: u.avatarEyeColor || 'eyecolor_ink',
    eyes: u.avatarEyes || 'eyes_happy',
    expression: u.avatarExpression || 'expr_smile',
    hat: u.avatarHat || 'hat_none',
    outfit: u.avatarOutfit || 'outfit_none',
    shirt: u.avatarShirt || 'shirt_none',
    pants: u.avatarPants || 'pants_none',
    shoes: u.avatarShoes || 'shoes_none',
    glasses: u.avatarGlasses || 'glasses_none',
    costume: u.avatarCostume || 'costume_none',
    accessory: u.avatarAccessory || 'acc_none',
  };
}

function appearanceToEquipPayload(a: Required<AvatarAppearancePatch>) {
  return {
    avatarSpecies: a.species,
    avatarColor: a.color,
    avatarEyeColor: a.eyeColor,
    avatarEyes: a.eyes,
    avatarExpression: a.expression,
    avatarHat: a.hat,
    avatarOutfit: a.outfit,
    avatarShirt: a.shirt,
    avatarPants: a.pants,
    avatarShoes: a.shoes,
    avatarGlasses: a.glasses,
    avatarCostume: a.costume,
    avatarAccessory: a.accessory,
  };
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function itemMatchesSection(item: CosmeticItem, section: CatalogSection): boolean {
  if (!CLOTHING_SLOTS.includes(item.slot) || item.id.endsWith('_none')) return false;
  switch (section) {
    case 'shirts':
      return item.slot === 'shirt' || item.slot === 'outfit';
    case 'hats':
      return item.slot === 'hat';
    case 'glasses':
      return item.slot === 'glasses';
    case 'bags':
      return item.slot === 'accessory' || item.slot === 'pants' || item.slot === 'shoes';
    case 'special':
      return (
        item.slot === 'costume' ||
        item.rarity === 'special' ||
        item.rarity === 'legendary' ||
        item.source === 'event'
      );
    default:
      return false;
  }
}

/**
 * Physical Open Couture Fashion Lookbook for "אורן לה-שיק".
 * - Floats directly as an open hardcover book cutout (peony endpapers, curved page stacks,
 *   stitched center spine, rose-gold filigree frames) with zero modal box wrapper around it.
 * - Left page: editorial 2x3 clothing spread with gold-foil hang-tag price buttons.
 * - Right page: taped glossy snapshot framing the player's live avatar over the exact original
 *   snowy mountain portrait artwork directly from /assets/aistudio/image_a5333566.png.
 */
export function ClothingCatalogModal({
  user,
  ownedCosmetics,
  onClose,
  onBuyCosmetic,
  onEquipAvatar,
  onSyncState,
  onNotify,
}: ClothingCatalogModalProps) {
  const catalogVersion = useCosmeticCatalogVersion();
  const catalogLayouts = useCatalogLayouts();
  const itemCategories = useItemCategories();
  const categoryLabelMap = useMemo(() => getItemCategoryLabelMap(itemCategories), [itemCategories]);
  const clothingLayout = catalogLayouts.clothing;
  const orderedSections = useMemo(
    () => orderCategories(SECTIONS, clothingLayout.categoryOrder),
    [clothingLayout.categoryOrder],
  );
  const [section, setSection] = useState<CatalogSection>(
    () => (orderedSections[0]?.id as CatalogSection) || 'shirts',
  );
  const [page, setPage] = useState(0);
  const [selectedEventId, setSelectedEventId] = useState('winter_fest');
  const [fashionData, setFashionData] = useState<FashionCatalogResponse | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [riddleAnswer, setRiddleAnswer] = useState('');
  const [riddleBusy, setRiddleBusy] = useState(false);
  const [riddleError, setRiddleError] = useState<string | null>(null);

  const currentEquipped = useMemo(() => userToAppearance(user), [user]);
  const [preview, setPreview] = useState<Required<AvatarAppearancePatch>>(currentEquipped);
  const [selectedItem, setSelectedItem] = useState<CosmeticItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setPreview(userToAppearance(user));
  }, [
    user.avatarSpecies,
    user.avatarColor,
    user.avatarEyeColor,
    user.avatarEyes,
    user.avatarExpression,
    user.avatarHat,
    user.avatarOutfit,
    user.avatarShirt,
    user.avatarPants,
    user.avatarShoes,
    user.avatarGlasses,
    user.avatarCostume,
    user.avatarAccessory,
  ]);

  const loadFashionCatalog = async () => {
    try {
      const data = await api.fashionCatalog();
      setFashionData(data);
    } catch {
      // Keep base shop catalog usable even if rotating catalog request blips
    }
  };

  useEffect(() => {
    void loadFashionCatalog();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ownedSet = useMemo(() => new Set(ownedCosmetics), [ownedCosmetics]);
  const isOwned = (item: CosmeticItem) => Boolean(item.freeStarter || ownedSet.has(item.id));

  const hasPreviewChanges = useMemo(
    () =>
      (Object.keys(currentEquipped) as Array<keyof AvatarAppearancePatch>).some(
        (k) => preview[k] !== currentEquipped[k],
      ),
    [preview, currentEquipped],
  );

  // Determine items for the left page
  const sectionItems = useMemo(() => {
    if (section === 'rotating') {
      const ids = new Set(fashionData?.rotation.rotatingItemIds || []);
      const rotItems = COSMETIC_ITEMS.filter((it) => ids.has(it.id) && !it.archived);
      return orderItemsByIds(rotItems, clothingLayout.itemOrderByCategory.rotating);
    }
    if (section === 'events') {
      const evItems = COSMETIC_ITEMS.filter(
        (it) => it.source === 'event' && it.eventId === selectedEventId && !it.archived,
      );
      return orderItemsByIds(evItems, clothingLayout.itemOrderByCategory.events);
    }
    if (section === 'secrets') {
      const secItems = COSMETIC_ITEMS.filter((it) => it.source === 'secret' && !it.archived);
      return orderItemsByIds(secItems, clothingLayout.itemOrderByCategory.secrets);
    }
    const baseItems = COSMETIC_ITEMS.filter((it) => {
      if (!CLOTHING_SLOTS.includes(it.slot) || it.id.endsWith('_none') || it.archived || it.source === 'secret') {
        return false;
      }
      const overrideCat = clothingLayout.itemCategoryMap[it.id];
      if (overrideCat && isMovableClothingSection(overrideCat)) {
        return overrideCat === section;
      }
      return itemMatchesSection(it, section);
    });
    const customOrder = clothingLayout.itemOrderByCategory[section];
    if (customOrder && customOrder.length > 0) {
      return orderItemsByIds(baseItems, customOrder);
    }
    return baseItems.sort((a, b) => {
      const aOwned = isOwned(a) ? 1 : 0;
      const bOwned = isOwned(b) ? 1 : 0;
      if (aOwned !== bOwned) return aOwned - bOwned; // Show purchasable clothes first in the shop catalog!
      return a.priceCoins - b.priceCoins;
    });
  }, [section, fashionData, selectedEventId, ownedSet, catalogVersion, clothingLayout]);

  const pages = useMemo(
    () => buildCatalogPages(sectionItems, clothingLayout, section, ITEMS_PER_PAGE),
    [sectionItems, clothingLayout, section],
  );
  const totalPages = Math.max(1, pages.length);
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = pages[safePage] || [];
  const countdownMs = fashionData ? Math.max(0, fashionData.rotation.nextRotationAt - nowTick) : 0;
  const activeSectionLabel =
    orderedSections.find((s) => s.id === section)?.label || 'קולקציה';

  const tryOnItem = (item: CosmeticItem) => {
    setSelectedItem(item);
    const key = SLOT_TO_USER_KEY[item.slot];
    setPreview((prev) => ({ ...prev, [key]: item.id }));
  };

  const handleBuyAndWear = async (item: CosmeticItem) => {
    if (isOwned(item)) {
      await handleWearOrRemove(item);
      return;
    }
    setBusyId(item.id);
    try {
      await onBuyCosmetic(item.id);
      await loadFashionCatalog();
      const key = SLOT_TO_USER_KEY[item.slot];
      const next = { ...currentEquipped, [key]: item.id };
      await onEquipAvatar(appearanceToEquipPayload(next));
      onNotify?.('success', `רכשת ולבשת את "${item.name}"!`);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'לא ניתן לרכוש פריט זה כרגע.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWearOrRemove = async (item: CosmeticItem) => {
    const key = SLOT_TO_USER_KEY[item.slot];
    const isEquipped = currentEquipped[key] === item.id;
    setBusyId(item.id);
    try {
      if (isEquipped && NONE_ID_FOR_SLOT[item.slot]) {
        const next = { ...currentEquipped, [key]: NONE_ID_FOR_SLOT[item.slot]! };
        await onEquipAvatar(appearanceToEquipPayload(next));
        onNotify?.('info', `הסרת את "${item.name}".`);
      } else {
        const next = { ...currentEquipped, [key]: item.id };
        await onEquipAvatar(appearanceToEquipPayload(next));
        onNotify?.('success', `לבשת את "${item.name}"!`);
      }
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'שגיאה בעדכון הלבוש.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSolveRiddle = async (itemId: string) => {
    if (!riddleAnswer.trim()) return;
    setRiddleBusy(true);
    setRiddleError(null);
    try {
      const res = await api.solveFashionRiddle(itemId, riddleAnswer.trim());
      setRiddleAnswer('');
      await onSyncState?.();
      await loadFashionCatalog();
      onNotify?.('success', `כל הכבוד! פתרת את החידה וקיבלת את "${res.itemName}"!`);
    } catch (err) {
      setRiddleError(err instanceof Error ? err.message : 'תשובה שגויה.');
    } finally {
      setRiddleBusy(false);
    }
  };

  const handleClaimSecret = async (itemId: string) => {
    setBusyId(itemId);
    try {
      const res = await api.claimSecretFashion(itemId);
      await onSyncState?.();
      await loadFashionCatalog();
      onNotify?.('success', `נפתח פריט סודי: "${res.itemName}"!`);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'עדיין לא השלמת את הדרישה.');
    } finally {
      setBusyId(null);
    }
  };

  const isEventLocked = (item: CosmeticItem) =>
    item.source === 'event' &&
    Boolean(fashionData?.events.find((e) => e.id === item.eventId && !e.isActiveNow));

  const switchSection = (next: CatalogSection) => {
    setSection(next);
    setPage(0);
    setSelectedItem(null);
  };

  const selectedMeta = selectedItem ? COSMETIC_RARITY_META[selectedItem.rarity] : null;

  // Shared inner page content renderers so both the desktop open-book spread and mobile stacked book stay consistent
  const renderLeftPageContent = () => (
    <div dir="rtl" className="flex flex-col h-full justify-between">
      {/* Quiet editorial chapter masthead */}
      <div className="shrink-0">
        <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#C99B8E]/55">
          <h2 className="font-display text-base sm:text-lg md:text-[19px] font-black text-[#4A1238] tracking-tight leading-none whitespace-nowrap">
            {activeSectionLabel}
          </h2>
          <span className="text-[10px] sm:text-[11px] font-bold text-[#8E586B] whitespace-nowrap">
            אורן לה-שיק · קולקציה
          </span>
        </div>

        {/* Optional sub-header for Rotating Shop / Seasonal Events */}
        {section === 'rotating' && (
          <div className="mt-2 border-b border-[#D8B4C2]/65 pb-1.5 flex items-center justify-between gap-2 text-[11px] font-black text-[#5B1843]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#BE185D]" />
              מהדורה מתחלפת
            </span>
            <span className="font-mono tabular-nums text-[#8A1C52]">
              {formatCountdown(countdownMs)}
            </span>
          </div>
        )}

        {section === 'events' && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
            {(fashionData?.events || []).map((ev) => {
              const active = selectedEventId === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(ev.id);
                    setPage(0);
                    setSelectedItem(null);
                  }}
                  className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#8C5B1A] bg-[#FDE9A9] text-[#3B1037]'
                      : 'border-[#C99B8E]/70 bg-[#FAF1F5] text-[#6B2152] hover:bg-[#F7DFE9]'
                  }`}
                >
                  {ev.name}
                  {!ev.isActiveNow ? ' (בקרוב)' : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main page showcase */}
      {section === 'secrets' ? (
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 my-2 max-h-[380px]">
          {sectionItems.map((item) => {
            const status = fashionData?.secrets.find((s) => s.itemId === item.id);
            const unlocked = isOwned(item);
            const riddle = fashionData?.riddles.find((r) => r.itemId === item.id);
            return (
              <div
                key={item.id}
                className={`border-b pb-2 pt-1 flex flex-col gap-1.5 ${
                  unlocked ? 'border-emerald-300/80' : 'border-[#D8B4C2]/65'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => tryOnItem(item)}
                    className="w-12 h-12 shrink-0 rounded-lg border border-[#D4A7B8] bg-[#FFF8FB] flex items-center justify-center p-1 cursor-pointer hover:scale-105 transition"
                    title="מדוד על הדמות"
                  >
                    <FashionItemIcon item={item} size={40} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-black text-[#3B1037] truncate">{item.name}</div>
                    <div className="text-[11px] font-semibold text-[#6F4355]">
                      {item.secretHint}
                    </div>
                    {status && !unlocked && (
                      <div className="text-[10px] font-bold text-[#9D174D] mt-0.5">
                        {status.progressLabel}
                      </div>
                    )}
                  </div>
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => void handleWearOrRemove(item)}
                      className="shrink-0 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-black cursor-pointer"
                    >
                      לבש
                    </button>
                  ) : status?.canClaim ? (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleClaimSecret(item.id)}
                      className="shrink-0 rounded-md bg-[#F6C445] border border-[#8C5B1A] text-[#3B1F00] px-2.5 py-1 text-[11px] font-black cursor-pointer"
                    >
                      קבל!
                    </button>
                  ) : null}
                </div>

                {riddle && !unlocked && (
                  <div className="rounded-lg bg-[#FFF8E7] border border-[#E5C17B] p-2 space-y-1">
                    <div className="text-[11px] font-black text-[#5C3A08]">{riddle.title}</div>
                    <ul className="text-[10px] font-semibold text-[#6F4B14] space-y-0.5">
                      {riddle.clues.map((c, idx) => (
                        <li key={idx}>• {c}</li>
                      ))}
                    </ul>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={riddleAnswer}
                        onChange={(e) => {
                          setRiddleAnswer(e.target.value);
                          setRiddleError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSolveRiddle(riddle.itemId);
                        }}
                        placeholder="הקלד תשובה..."
                        className="flex-1 rounded-md border border-[#D8B46C] bg-white px-2 py-1 text-xs font-bold focus:outline-none focus:border-[#8C5B1A]"
                      />
                      <button
                        type="button"
                        disabled={riddleBusy || !riddleAnswer.trim()}
                        onClick={() => void handleSolveRiddle(riddle.itemId)}
                        className="rounded-md bg-[#B45309] hover:bg-[#92400E] text-white px-2.5 py-1 text-xs font-black disabled:opacity-50 cursor-pointer"
                      >
                        פתור
                      </button>
                    </div>
                    {riddleError && (
                      <div className="text-[10px] font-bold text-rose-700">{riddleError}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-2 grid-rows-3 gap-x-3 gap-y-2 py-2 items-center justify-items-center min-h-0">
          {pageItems.map((item) => {
            const owned = isOwned(item);
            const locked = isEventLocked(item);
            const key = SLOT_TO_USER_KEY[item.slot];
            const isTrying = selectedItem?.id === item.id || preview[key] === item.id;
            const canAfford = user.coins >= item.priceCoins;
            const busy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col items-center justify-center gap-0.5 w-full h-full group"
              >
                {/* Floating garment illustration right on the printed cream book page */}
                <button
                  type="button"
                  onClick={() => tryOnItem(item)}
                  aria-label={`מדוד ${item.name}`}
                  title={`לחץ כדי למדוד: ${item.name}`}
                  className={`relative flex items-center justify-center w-[84px] h-[72px] sm:w-[106px] sm:h-[88px] md:w-[116px] md:h-[92px] lg:w-[132px] lg:h-[104px] rounded-xl transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8862B] ${
                    isTrying
                      ? 'scale-105 bg-[#F9E8EE]/75 ring-1 ring-[#C99B8E]'
                      : 'hover:scale-105'
                  }`}
                >
                  <FashionItemIcon
                    item={item}
                    size={104}
                    className={`w-full h-full object-contain drop-shadow-[0_6px_6px_rgba(74,18,56,0.22)] ${
                      locked && !owned ? 'opacity-55' : ''
                    }`}
                  />
                  {item.rarity !== 'common' && (
                    <span
                      className="absolute -top-0.5 right-0 w-4 h-4 rounded-full border border-white flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: COSMETIC_RARITY_META[item.rarity].badgeBg }}
                      title={COSMETIC_RARITY_META[item.rarity].label}
                    >
                      <Sparkles className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                </button>

                {/* Editorial garment title */}
                <span className="text-[11px] sm:text-[12px] font-black text-[#3B1037] text-center leading-tight line-clamp-1 max-w-[150px]">
                  {item.name}
                </span>

                {/* Tactile foil-stamped price tag button */}
                {owned ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleWearOrRemove(item)}
                    className="inline-flex items-center justify-center gap-1 rounded-[5px] border border-[#065F46] bg-[#D1FAE5] hover:bg-[#A7F3D0] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] transition cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(6,78,59,0.2)]"
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                    {currentEquipped[key] === item.id ? 'לבוש' : 'בבעלותך'}
                  </button>
                ) : locked ? (
                  <span className="inline-flex items-center gap-1 rounded-[5px] border border-slate-400 bg-slate-100 px-2.5 py-0.5 text-[10px] font-black text-slate-600 whitespace-nowrap">
                    <Lock className="w-2.5 h-2.5" />
                    לא זמין
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford || busy}
                    onClick={() => void handleBuyAndWear(item)}
                    title={canAfford ? `קנה ולבש תמורת ${item.priceCoins} מטבעות` : 'אין מספיק מטבעות'}
                    className={`inline-flex items-center justify-center gap-1 rounded-[5px] border px-2.5 py-0.5 transition cursor-pointer whitespace-nowrap ${
                      canAfford
                        ? 'border-[#8C5B1A] bg-gradient-to-b from-[#FFF1AE] via-[#F7CE5B] to-[#DE9E1E] hover:brightness-105 active:translate-y-[1px] text-[#3B1F00] shadow-[0_1.5px_0_rgba(92,58,8,0.45)]'
                        : 'border-slate-400 bg-slate-200/80 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="font-display text-[11px] sm:text-[12px] font-black tabular-nums leading-none">
                      {busy ? '...' : item.priceCoins.toLocaleString('he-IL')}
                    </span>
                    <GameCoinIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {sectionItems.length === 0 && (
            <div className="col-span-2 row-span-3 flex items-center justify-center text-sm font-bold text-[#7A445A] text-center">
              אין פריטים בקטגוריה זו כרגע.
            </div>
          )}
        </div>
      )}

      {/* Quiet magazine folio page number at bottom of left page */}
      <div className="shrink-0 pt-1 border-t border-[#C99B8E]/40 flex items-center justify-between text-[11px] font-bold text-[#7A445A]">
        <span>{user.coins.toLocaleString('he-IL')} מטבעות</span>
        {section !== 'secrets' && totalPages > 1 ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="עמוד קודם"
              className="disabled:opacity-30 hover:text-[#4A1238] cursor-pointer p-0.5"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="tabular-nums text-[#4A1238]">
              עמוד {safePage + 1} מתוך {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              aria-label="עמוד הבא"
              className="disabled:opacity-30 hover:text-[#4A1238] cursor-pointer p-0.5"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <span className="tabular-nums">עמוד 1</span>
        )}
      </div>
    </div>
  );

  const renderRightPageContent = () => (
    <div dir="rtl" className="flex flex-col h-full justify-between items-center">
      {/* Right-page editorial masthead */}
      <div className="w-full shrink-0 flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#C99B8E]/55">
        <span className="font-display text-base sm:text-lg md:text-[19px] font-black text-[#4A1238] tracking-tight leading-none whitespace-nowrap">
          {user.username}
        </span>
        <span className="text-[10px] sm:text-[11px] font-bold text-[#8E586B] whitespace-nowrap">
          חדר מדידה
        </span>
      </div>

      {/* Physical taped glossy snapshot holding the player's avatar over the EXACT player-card snowy window */}
      <div className="flex-1 flex items-center justify-center w-full py-2 min-h-0">
        <div className="relative -rotate-[1.6deg] bg-[#FFFDF9] p-2 pb-3 sm:p-2.5 sm:pb-4 shadow-[0_12px_24px_rgba(64,18,48,0.28),0_2px_6px_rgba(64,18,48,0.16)] border border-[#E6D1C6] w-[82%] max-w-[330px] md:w-[88%] md:max-w-[340px]">
          {/* Subtle translucent gold-tinted photo corner tape strips holding the snapshot onto the book page */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -right-3 w-10 h-3.5 rotate-[34deg] bg-[#E8CDA4]/68 border border-[#D4B07A]/40 shadow-[0_1px_2px_rgba(74,18,56,0.14)] z-20"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -left-3 w-10 h-3.5 -rotate-[34deg] bg-[#E8CDA4]/68 border border-[#D4B07A]/40 shadow-[0_1px_2px_rgba(74,18,56,0.14)] z-20"
          />

          {/* EXACT ORIGINAL PLAYER CARD SNOWY MOUNTAIN BACKGROUND (/assets/aistudio/image_a5333566.png) */}
          <div className="relative w-full aspect-[810/774] rounded-[13%] overflow-hidden flex items-end justify-center pb-[5%] bg-[#8CD6FF]">
            <img
              src={OTHER_PLAYER_CARD_FRAME_SRC}
              alt=""
              aria-hidden="true"
              draggable={false}
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute max-w-none"
              style={CARD_PORTRAIT_CROP}
            />

            {/* Player's own live animated avatar wearing current look + catalog try-on */}
            <div className="relative z-10 rotate-[1.6deg] scale-[1.08] sm:scale-[1.22] md:scale-[1.14] lg:scale-[1.32] origin-bottom transition-transform duration-200 pointer-events-none">
              <WorldAvatar
                username={user.username}
                level={user.level}
                avatarSpecies={preview.species}
                avatarColor={preview.color}
                avatarEyeColor={preview.eyeColor}
                avatarEyes={preview.eyes}
                avatarExpression={preview.expression}
                avatarHat={preview.hat}
                avatarOutfit={preview.outfit}
                avatarShirt={preview.shirt}
                avatarPants={preview.pants}
                avatarShoes={preview.shoes}
                avatarGlasses={preview.glasses}
                avatarCostume={preview.costume}
                avatarAccessory={preview.accessory}
                facing="right"
                size="xl"
                showLabel={false}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Quiet printed editorial caption & action strip directly on the book page */}
      <div className="w-full shrink-0 pt-2 border-t border-[#C99B8E]/55 flex items-center justify-between gap-2 min-h-[50px]">
        {selectedItem && selectedMeta ? (
          <>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-black text-[#3B1037] truncate leading-tight">
                {selectedItem.name}
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[#6F4355] flex items-center gap-1.5">
                <span>{categoryLabelMap[selectedItem.slot] || selectedItem.slot}</span>
                <span aria-hidden="true">·</span>
                <span
                  style={{
                    color: selectedMeta.badgeBg === '#E2E8F0' ? '#475569' : selectedMeta.badgeBg,
                  }}
                >
                  {selectedMeta.label}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {hasPreviewChanges && (
                <button
                  type="button"
                  onClick={() => {
                    setPreview(currentEquipped);
                    setSelectedItem(null);
                  }}
                  title="חזור למראה הנוכחי"
                  aria-label="אפס מדידה"
                  className="w-8 h-8 rounded-md border border-[#C99B8E] bg-[#FFF8FB] hover:bg-[#FCE7F3] text-[#4A1238] flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              {isOwned(selectedItem) ? (
                <button
                  type="button"
                  disabled={busyId === selectedItem.id}
                  onClick={() => void handleWearOrRemove(selectedItem)}
                  className="rounded-md border border-[#065F46] bg-gradient-to-b from-[#34D399] to-[#059669] hover:brightness-105 text-white px-3.5 py-1.5 text-xs font-black cursor-pointer whitespace-nowrap shadow-sm"
                >
                  {currentEquipped[SLOT_TO_USER_KEY[selectedItem.slot]] === selectedItem.id
                    ? 'הסר'
                    : 'לבש'}
                </button>
              ) : selectedItem.source === 'secret' ? (
                <button
                  type="button"
                  onClick={() => switchSection('secrets')}
                  className="rounded-md border border-[#4A1238] bg-[#7E225B] text-white px-3 py-1.5 text-xs font-black cursor-pointer whitespace-nowrap"
                >
                  איך משיגים?
                </button>
              ) : isEventLocked(selectedItem) ? (
                <span className="text-xs font-bold text-slate-500">לא זמין</span>
              ) : (
                <button
                  type="button"
                  disabled={user.coins < selectedItem.priceCoins || busyId === selectedItem.id}
                  onClick={() => void handleBuyAndWear(selectedItem)}
                  className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-black cursor-pointer whitespace-nowrap ${
                    user.coins >= selectedItem.priceCoins
                      ? 'border-[#8C5B1A] bg-gradient-to-b from-[#FFF1AE] via-[#F7CE5B] to-[#DE9E1E] text-[#3B1F00] hover:brightness-105 shadow-[0_1.5px_0_rgba(92,58,8,0.45)]'
                      : 'border-slate-400 bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span>{busyId === selectedItem.id ? '...' : 'קנה ולבש'}</span>
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    {selectedItem.priceCoins.toLocaleString('he-IL')}
                  </span>
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="w-full text-center text-[11px] sm:text-xs font-bold text-[#6F4355]">
            לחץ על כל בגד בעמוד השמאלי כדי למדוד אותו על הדמות שלך
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#1D071A]/76 backdrop-blur-[3px] p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="קטלוג אורן לה-שיק (חנות בגדים אהובה)"
    >
      {/* Close button floating cleanly in the top-right corner on desktop so it never covers tabs or book filigree */}
      <button
        type="button"
        onClick={onClose}
        aria-label="סגור קטלוג"
        title="סגור"
        className="hidden md:flex fixed top-4 right-4 z-[70] w-11 h-11 rounded-full border-2 border-[#B8862B] bg-[#FFF8F4] hover:bg-[#FCE7F3] text-[#4A1238] items-center justify-center shadow-[0_6px_16px_rgba(12,2,10,0.45)] active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A]"
      >
        <X className="w-6 h-6" strokeWidth={2.8} />
      </button>

      <div
        dir="ltr"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[min(1120px,calc((100dvh-96px)*1.623))] md:max-w-[min(1120px,calc((100dvh-100px)*1.623))] flex flex-col items-center my-auto"
      >
        {/* PHYSICAL CATEGORY DIVIDER TABS — medium-sized uniform couture tabs tucked behind the top edge of the open book */}
        <div
          dir="rtl"
          className="relative z-0 w-full grid grid-cols-4 lg:grid-cols-8 gap-1.5 lg:gap-2 px-1 sm:px-3 lg:px-10 mb-2 lg:-mb-[12px] items-end"
          role="tablist"
          aria-label="קטגוריות הקטלוג"
        >
          {orderedSections.map((sec) => {
            const active = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchSection(sec.id)}
                className={`w-full h-[46px] sm:h-[48px] lg:h-[58px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl lg:rounded-b-none lg:rounded-t-xl border-2 lg:border-b-0 px-1 sm:px-1.5 text-[11px] sm:text-[11.5px] lg:text-[12.5px] xl:text-[13px] font-black leading-tight text-center transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] ${
                  active
                    ? 'z-20 border-[#B8862B] bg-gradient-to-b from-[#FFF6CC] via-[#F4D376] to-[#E6B84D] text-[#3B1037] lg:-translate-y-[4px] lg:pb-3.5 shadow-[0_-5px_14px_rgba(32,6,28,0.32)]'
                    : 'z-0 border-[#5B1843] bg-gradient-to-b from-[#9D2B63] via-[#7A1E4E] to-[#561337] text-[#FDF2F8] hover:-translate-y-[2px] lg:hover:-translate-y-[3px] hover:brightness-110 lg:pb-3 shadow-[0_-3px_8px_rgba(16,4,14,0.26)]'
                }`}
              >
                {sec.isRot && <Clock className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />}
                {sec.isEvent && <PartyPopper className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />}
                {sec.isSecret && <KeyRound className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />}
                {!sec.isRot && !sec.isEvent && !sec.isSecret && (
                  <Shirt className="w-3.5 h-3.5 lg:w-4 lg:h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="whitespace-nowrap">{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* =================================================================
            DESKTOP: PURE OPEN HARDCOVER FASHION BOOK SPREAD (1029x634, zero outer panels)
            ================================================================= */}
        <div
          className="hidden md:block relative z-10 w-full aspect-[1029/634] select-none"
          style={{
            filter:
              'drop-shadow(0 28px 46px rgba(12, 2, 10, 0.74)) drop-shadow(0 8px 18px rgba(12, 2, 10, 0.44))',
          }}
        >
          {/* Real open hardcover book artwork cutout (zero outer floral surface or modal box) */}
          <img
            src={OPEN_BOOK_IMAGE_SRC}
            alt="ספר קטלוג האופנה של אורן לה-שיק"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill"
          />

          {/* Subtle realistic paper crease shadow & center binding stitches */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[2.5%] left-1/2 -translate-x-1/2 w-[4.4%] z-10"
            style={{
              background:
                'linear-gradient(90deg, rgba(74,18,56,0) 0%, rgba(74,18,56,0.14) 42%, rgba(44,10,32,0.28) 50%, rgba(74,18,56,0.14) 58%, rgba(74,18,56,0) 100%)',
            }}
          />

          {/* Top-center embossed boutique wax seal resting on the spine */}
          <img
            src={STORYBOOK_ASSETS.orenBoutiqueEmblem}
            alt="סמל הבוטיק אורן לה-שיק"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute top-[1.2%] left-1/2 -translate-x-1/2 z-30 w-10 h-10 lg:w-12 lg:h-12 rounded-full border-2 border-[#D4A017] object-cover shadow-[0_4px_10px_rgba(44,10,32,0.45)]"
          />

          {/* Hanging silk ribbon bookmark displaying player coins on the top-left page edge */}
          <div
            className="absolute top-[0.6%] left-[4.8%] z-30 flex items-center gap-1 pt-1 pb-2.5 px-2.5 text-[#3B1F00] shadow-[0_5px_10px_rgba(52,24,6,0.32)]"
            style={{
              background: 'linear-gradient(180deg, #FFE888 0%, #F4C446 62%, #D49414 100%)',
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)',
            }}
            title="יתרת המטבעות שלך"
          >
            <GameCoinIcon alt="מטבע" className="w-4 h-4 lg:w-5 lg:h-5 drop-shadow-[0_1px_1px_rgba(90,45,0,0.4)]" />
            <span className="font-display text-xs lg:text-sm font-black tabular-nums leading-none">
              {user.coins.toLocaleString('he-IL')}
            </span>
          </div>

          {/* LEFT PRINTED PAGE CONTENT — framed cleanly inside left rose-gold corner filigree */}
          <div
            className="absolute z-20 flex flex-col"
            style={{
              left: '5.5%',
              width: '40.5%',
              top: '10.3%',
              bottom: '8.8%',
            }}
          >
            {renderLeftPageContent()}
          </div>

          {/* RIGHT PRINTED PAGE CONTENT — framed cleanly inside right rose-gold corner filigree */}
          <div
            className="absolute z-20 flex flex-col"
            style={{
              left: '54.0%',
              width: '40.5%',
              top: '10.3%',
              bottom: '8.8%',
            }}
          >
            {renderRightPageContent()}
          </div>

          {/* Tactile bottom-left curled page-turn corner flap (Previous Page) */}
          {section !== 'secrets' && safePage > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="עמוד קודם"
              title="עמוד קודם"
              style={{ left: '1.5%', bottom: '1.6%' }}
              className="group absolute z-30 w-14 h-14 cursor-pointer focus-visible:outline-none"
            >
              <svg
                viewBox="0 0 64 64"
                className="w-full h-full drop-shadow-[2px_-2px_4px_rgba(74,18,56,0.34)] transition-transform duration-150 group-hover:scale-105"
              >
                <path d="M0 0 L0 64 L64 64 Z" fill="#6D1B5C" opacity="0.18" />
                <path d="M0 10 C12 28, 30 46, 54 64 L0 64 Z" fill="#FFF9F6" />
                <path d="M0 10 C10 22, 24 38, 42 52 L16 58 Z" fill="#F2D7DF" />
              </svg>
            </button>
          )}

          {/* Tactile bottom-right curled page-turn corner flap (Next Page) */}
          {section !== 'secrets' && safePage < totalPages - 1 && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              aria-label="עמוד הבא"
              title="עמוד הבא"
              style={{ right: '1.5%', bottom: '1.6%' }}
              className="group absolute z-30 w-14 h-14 cursor-pointer focus-visible:outline-none"
            >
              <svg
                viewBox="0 0 64 64"
                className="w-full h-full drop-shadow-[-2px_-2px_4px_rgba(74,18,56,0.34)] transition-transform duration-150 group-hover:scale-105"
              >
                <path d="M64 0 L64 64 L0 64 Z" fill="#6D1B5C" opacity="0.18" />
                <path d="M64 10 C52 28, 34 46, 10 64 L64 64 Z" fill="#FFF9F6" />
                <path d="M64 10 C54 22, 40 38, 22 52 L48 58 Z" fill="#F2D7DF" />
              </svg>
            </button>
          )}
        </div>

        {/* =================================================================
            MOBILE / NARROW VIEW: STACKED LUXURY PAPER BOOK PAGES
            ================================================================= */}
        <div
          className="md:hidden relative z-10 w-full max-w-[460px] rounded-xl border border-[#C99B8E] shadow-[0_20px_40px_rgba(12,2,10,0.68)] overflow-hidden flex flex-col"
          style={{
            background:
              'linear-gradient(180deg, #FFFBF7 0%, #FDF4F6 50%, #FAF0F4 100%)',
          }}
        >
          {/* Top-right close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור קטלוג"
            className="absolute top-2.5 right-2.5 z-30 w-9 h-9 rounded-full border border-[#B8862B] bg-[#FFF8F4] text-[#4A1238] flex items-center justify-center shadow-sm cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.8} />
          </button>

          {/* Left-page coin ribbon bookmark */}
          <div
            className="absolute top-0 left-4 z-30 flex items-center gap-1 px-2.5 py-1 pb-2.5 text-[#3B1F00] shadow-md"
            style={{
              background: 'linear-gradient(180deg, #FFE888 0%, #F4C446 70%, #D49414 100%)',
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)',
            }}
          >
            <GameCoinIcon alt="מטבע" className="w-4 h-4" />
            <span className="font-display text-xs font-black tabular-nums leading-none">
              {user.coins.toLocaleString('he-IL')}
            </span>
          </div>

          <div className="p-4 pt-12 border-b border-[#D8B4C2]/70 min-h-[380px]">
            {renderLeftPageContent()}
          </div>
          <div className="p-4 bg-[#FFFBF8]">
            {renderRightPageContent()}
          </div>
        </div>
      </div>
    </div>
  );
}
