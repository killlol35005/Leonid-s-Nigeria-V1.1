import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  KeyRound,
  Layers,
  LayoutGrid,
  MoveRight,
  PackageOpen,
  PartyPopper,
  PawPrint,
  Plus,
  RotateCcw,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CATALOG_FURNITURE_ITEMS,
  FURNITURE_CATEGORIES,
  type AvatarSlot,
  type CosmeticItem,
  type FurnitureCategory,
  type HomeDecorItem,
} from '../data/worldCatalog';
import {
  buildCatalogPages,
  CLOTHING_ITEMS_PER_PAGE,
  createEmptyCatalogLayout,
  DEFAULT_CARD_CATEGORY_ORDER,
  DEFAULT_CATALOG_LAYOUTS,
  DEFAULT_CLOTHING_SECTION_ORDER,
  DEFAULT_FURNITURE_CATEGORY_ORDER,
  DEFAULT_PACK_CATEGORY_ORDER,
  FURNITURE_ITEMS_PER_PAGE,
  isMovableClothingSection,
  moveItemInLayout,
  orderCategories,
  orderItemsByIds,
  resolveItemCategory,
  type CatalogLayoutEntry,
  type CatalogLayoutId,
  type ClothingSectionId,
} from '../lib/catalogLayouts';
import {
  PET_RARITY_LABELS,
  RARITY_LABELS,
  type AvatarAppearancePatch,
  type CatalogCard,
  type CatalogPack,
  type CatalogPet,
  type Rarity,
  type UserPrivate,
} from '../types';
import { useAdminDraft } from './admin/AdminDraftContext';
import { CardVisual } from './CardVisual';
import { FashionItemIcon } from './FashionItemIcon';
import { GameCoinIcon } from './GameCoinIcon';
import { SnowyPortraitBackdrop } from './SnowyPortraitBackdrop';
import {
  getPackArtwork,
  STORYBOOK_ASSETS,
  STORYBOOK_RARITY_THEME,
  StorybookEmblem,
} from './storybookTheme';
import { WorldAvatar } from './WorldAvatar';

const PET_SHOP_STAGE_BG = '/src/assets/images/pet_shop_stage_clean_1798391141883.jpg';

const CATALOG_TABS: Array<{ id: CatalogLayoutId; label: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'clothing', label: 'קטלוג הבגדים', subtitle: 'אורן לה-שיק', icon: Shirt },
  { id: 'furniture', label: 'קטלוג הרהיטים', subtitle: 'מערה ועיצוב', icon: ShoppingBag },
  { id: 'pets', label: 'קטלוג החיות', subtitle: 'דוגי-סטייל', icon: PawPrint },
  { id: 'cards', label: 'קטלוג הקלפים', subtitle: 'אלבום הקלפים', icon: Layers },
  { id: 'packs', label: 'קטלוג החבילות', subtitle: 'דוכן חבילות', icon: PackageOpen },
];

const CLOTHING_SECTIONS: Array<{
  id: ClothingSectionId;
  label: string;
  isRot?: boolean;
  isEvent?: boolean;
  isSecret?: boolean;
}> = [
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

const CARD_RARITY_TABS: Array<{ id: 'all' | Rarity; label: string }> = [
  { id: 'all', label: 'הכל' },
  { id: 'legendary', label: RARITY_LABELS.legendary },
  { id: 'epic', label: RARITY_LABELS.epic },
  { id: 'rare', label: RARITY_LABELS.rare },
  { id: 'common', label: RARITY_LABELS.common },
];

const FURNITURE_RARITY_STYLES: Record<Rarity, string> = {
  common: 'bg-slate-200 text-slate-800 border-slate-300',
  rare: 'bg-sky-100 text-sky-800 border-sky-300',
  epic: 'bg-violet-100 text-violet-800 border-violet-300',
  legendary: 'bg-amber-100 text-amber-900 border-amber-400',
};

const PACK_TIER_COLORS: Record<string, string> = {
  basic: 'from-[#E0F2FE] via-[#BAE6FD] to-[#7DD3FC] border-[#1E3A5F]',
  rare: 'from-[#93C5FD] via-[#38BDF8] to-[#0369A1] border-[#0C3554]',
  epic: 'from-[#DDD6FE] via-[#A78BFA] to-[#6D28D9] border-[#3B1E66]',
  legendary: 'from-[#FEF08A] via-[#FBBF24] to-[#B45309] border-[#5C3107]',
  custom: 'from-[#CCFBF1] via-[#5EEAD4] to-[#0D9488] border-[#11423E]',
};

function defaultClothingSectionForItem(item: CosmeticItem): ClothingSectionId | null {
  if (!CLOTHING_SLOTS.includes(item.slot) || item.id.endsWith('_none') || item.archived) return null;
  if (item.source === 'secret') return 'secrets';
  if (item.slot === 'shirt' || item.slot === 'outfit') return 'shirts';
  if (item.slot === 'hat') return 'hats';
  if (item.slot === 'glasses') return 'glasses';
  if (item.slot === 'accessory' || item.slot === 'pants' || item.slot === 'shoes') return 'bags';
  if (
    item.slot === 'costume' ||
    item.rarity === 'special' ||
    item.rarity === 'legendary' ||
    item.source === 'event'
  ) {
    return 'special';
  }
  return 'shirts';
}

function clothingItemMatchesSection(
  item: CosmeticItem,
  section: ClothingSectionId,
  layout: CatalogLayoutEntry,
): boolean {
  if (!CLOTHING_SLOTS.includes(item.slot) || item.id.endsWith('_none') || item.archived) return false;
  if (section === 'secrets') return item.source === 'secret';
  if (section === 'events') return item.source === 'event';
  if (section === 'rotating') return item.source === 'shop' && !item.freeStarter;
  if (item.source === 'secret') return false;
  const override = layout.itemCategoryMap[item.id];
  if (override && isMovableClothingSection(override)) {
    return override === section;
  }
  return (
    (section === 'shirts' && (item.slot === 'shirt' || item.slot === 'outfit')) ||
    (section === 'hats' && item.slot === 'hat') ||
    (section === 'glasses' && item.slot === 'glasses') ||
    (section === 'bags' && (item.slot === 'accessory' || item.slot === 'pants' || item.slot === 'shoes')) ||
    (section === 'special' &&
      (item.slot === 'costume' ||
        item.rarity === 'special' ||
        item.rarity === 'legendary' ||
        item.source === 'event'))
  );
}

function reorderStringArray(list: string[], draggedId: string, targetId: string): string[] {
  if (draggedId === targetId) return list;
  const fromIdx = list.indexOf(draggedId);
  const toIdx = list.indexOf(targetId);
  if (fromIdx < 0 || toIdx < 0) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

interface DragPayload {
  catalog: CatalogLayoutId;
  kind: 'item' | 'tab';
  id: string;
  fromCategory: string;
  fromPage?: number;
}

interface AdminCatalogEditorProps {
  playerAvatar?: Pick<
    UserPrivate,
    | 'username'
    | 'level'
    | 'avatarSpecies'
    | 'avatarColor'
    | 'avatarEyeColor'
    | 'avatarEyes'
    | 'avatarExpression'
    | 'avatarHat'
    | 'avatarOutfit'
    | 'avatarShirt'
    | 'avatarPants'
    | 'avatarShoes'
    | 'avatarGlasses'
    | 'avatarCostume'
    | 'avatarAccessory'
  >;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function AdminCatalogEditor({ playerAvatar, onToast }: AdminCatalogEditorProps) {
  const { draft, baseline, applyUpdate, resolveImageUrl } = useAdminDraft();
  const [activeCatalog, setActiveCatalog] = useState<CatalogLayoutId>('clothing');

  // Shared Drag-and-Drop visual feedback state
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [hoverItemId, setHoverItemId] = useState<string | null>(null);
  const [hoverTabId, setHoverTabId] = useState<string | null>(null);
  const [hoverPageIdx, setHoverPageIdx] = useState<number | null>(null);

  // Per-catalog active view state (preserved independently)
  const [clothingSection, setClothingSection] = useState<ClothingSectionId>('shirts');
  const [clothingPage, setClothingPage] = useState(0);
  const [selectedClothingId, setSelectedClothingId] = useState<string | null>(null);
  const [previewAppearance, setPreviewAppearance] = useState<Required<AvatarAppearancePatch>>(() => ({
    species: playerAvatar?.avatarSpecies || 'species_fluff',
    color: playerAvatar?.avatarColor || 'color_sky',
    eyeColor: playerAvatar?.avatarEyeColor || 'eyecolor_ink',
    eyes: playerAvatar?.avatarEyes || 'eyes_happy',
    expression: playerAvatar?.avatarExpression || 'expr_smile',
    hat: playerAvatar?.avatarHat || 'hat_none',
    outfit: playerAvatar?.avatarOutfit || 'outfit_none',
    shirt: playerAvatar?.avatarShirt || 'shirt_none',
    pants: playerAvatar?.avatarPants || 'pants_none',
    shoes: playerAvatar?.avatarShoes || 'shoes_none',
    glasses: playerAvatar?.avatarGlasses || 'glasses_none',
    costume: playerAvatar?.avatarCostume || 'costume_none',
    accessory: playerAvatar?.avatarAccessory || 'acc_none',
  }));

  const [furnitureCategory, setFurnitureCategory] = useState<FurnitureCategory | 'all'>('all');
  const [furniturePage, setFurniturePage] = useState(0);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);

  const [selectedPetIdx, setSelectedPetIdx] = useState(0);

  const [cardTab, setCardTab] = useState<'all' | Rarity>('all');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  const layouts = draft?.catalogLayouts || DEFAULT_CATALOG_LAYOUTS;
  const draftItems = draft?.items || [];
  const draftPets = draft?.pets || [];
  const draftCards = draft?.cards || [];
  const draftPacks = draft?.packs || [];

  const clearDrag = () => {
    setDragPayload(null);
    setHoverItemId(null);
    setHoverTabId(null);
    setHoverPageIdx(null);
  };

  const hasCatalogChanges = (id: CatalogLayoutId): boolean =>
    Boolean(baseline && draft) &&
    JSON.stringify(baseline!.catalogLayouts[id]) !== JSON.stringify(draft!.catalogLayouts[id]);

  const updateCatalogLayout = (
    catalogId: CatalogLayoutId,
    label: string,
    fn: (entry: CatalogLayoutEntry) => CatalogLayoutEntry,
  ) => {
    applyUpdate(`עורך קטלוגים: ${label}`, (prev) => ({
      ...prev,
      catalogLayouts: {
        ...prev.catalogLayouts,
        [catalogId]: fn(prev.catalogLayouts[catalogId]),
      },
    }));
  };

  const resetActiveCatalog = () => {
    const emptyMap: Record<CatalogLayoutId, CatalogLayoutEntry> = {
      clothing: createEmptyCatalogLayout(DEFAULT_CLOTHING_SECTION_ORDER, CLOTHING_ITEMS_PER_PAGE),
      furniture: createEmptyCatalogLayout(DEFAULT_FURNITURE_CATEGORY_ORDER, FURNITURE_ITEMS_PER_PAGE),
      pets: createEmptyCatalogLayout(['all'], 24),
      cards: createEmptyCatalogLayout(DEFAULT_CARD_CATEGORY_ORDER, 20),
      packs: createEmptyCatalogLayout(DEFAULT_PACK_CATEGORY_ORDER, 12),
    };
    const label = CATALOG_TABS.find((t) => t.id === activeCatalog)?.label || activeCatalog;
    updateCatalogLayout(activeCatalog, `איפוס סידור ${label}`, () => emptyMap[activeCatalog]);
    onToast('info', `סידור "${label}" אופס בטיוטה (ניתן לשחזר עם Ctrl+Z).`);
  };

  // =========================================================================
  // 1. CLOTHING ("אורן לה-שיק") DATA & HANDLERS
  // =========================================================================
  const clothingLayout = layouts.clothing;
  const orderedClothingSections = useMemo(
    () => orderCategories(CLOTHING_SECTIONS, clothingLayout.categoryOrder),
    [clothingLayout.categoryOrder],
  );

  const getClothingItemsForSection = (secId: ClothingSectionId) => {
    const matched = draftItems.filter((it) => clothingItemMatchesSection(it, secId, clothingLayout));
    const savedOrder = clothingLayout.itemOrderByCategory[secId];
    if (savedOrder && savedOrder.length > 0) {
      return orderItemsByIds(matched, savedOrder);
    }
    return [...matched].sort((a, b) => a.priceCoins - b.priceCoins);
  };

  const clothingSectionItems = useMemo(
    () => getClothingItemsForSection(clothingSection),
    [draft?.items, clothingSection, clothingLayout],
  );
  const clothingPages = useMemo(
    () =>
      buildCatalogPages(clothingSectionItems, clothingLayout, clothingSection, CLOTHING_ITEMS_PER_PAGE, {
        keepEmptyTrailingPages: true,
      }),
    [clothingSectionItems, clothingLayout, clothingSection],
  );
  const safeClothingPage = Math.min(clothingPage, Math.max(0, clothingPages.length - 1));
  const clothingPageItems = clothingPages[safeClothingPage] || [];

  const handleClothingItemDrop = (params: {
    itemId: string;
    fromCategory: string;
    toCategory: ClothingSectionId;
    targetItemId?: string | null;
    targetPage?: number;
  }) => {
    const { itemId, fromCategory, toCategory, targetItemId, targetPage } = params;
    const item = draftItems.find((i) => i.id === itemId);
    if (!item) return;
    if (fromCategory !== toCategory && (!isMovableClothingSection(toCategory) || item.source === 'secret')) {
      onToast('info', 'ניתן להעביר פריטי לבוש בין הלשוניות: חולצות, כובעים, משקפיים, תיקים ומיוחדים.');
      return;
    }
    const fromIds = getClothingItemsForSection(fromCategory as ClothingSectionId).map((i) => i.id);
    const toIds = getClothingItemsForSection(toCategory).map((i) => i.id);
    const targetSecLabel = CLOTHING_SECTIONS.find((s) => s.id === toCategory)?.label || toCategory;
    const changeLabel =
      fromCategory !== toCategory
        ? `העברת "${item.name}" ל־${targetSecLabel}`
        : typeof targetPage === 'number'
          ? `העברת "${item.name}" לעמוד ${targetPage + 1}`
          : `סידור "${item.name}" בבגדים`;

    updateCatalogLayout('clothing', changeLabel, (entry) =>
      moveItemInLayout({
        entry,
        itemId,
        fromCategory,
        toCategory,
        currentFromCategoryIds: fromIds,
        currentToCategoryIds: toIds,
        targetItemId,
        targetPage: typeof targetPage === 'number' ? targetPage : fromCategory === toCategory ? safeClothingPage : 0,
        updateCategoryMembership: isMovableClothingSection(toCategory),
      }),
    );

    if (fromCategory !== toCategory) {
      onToast('success', `"${item.name}" עבר לקטגוריה "${targetSecLabel}" (בטיוטה).`);
    } else if (typeof targetPage === 'number') {
      onToast('success', `"${item.name}" עבר לעמוד ${targetPage + 1} (בטיוטה).`);
    }
  };

  const addClothingPage = () => {
    const nextCount = clothingPages.length + 1;
    updateCatalogLayout('clothing', `הוספת עמוד ${nextCount} בבגדים`, (entry) => ({
      ...entry,
      pageCountByCategory: {
        ...entry.pageCountByCategory,
        [clothingSection]: nextCount,
      },
    }));
    setClothingPage(nextCount - 1);
  };

  const removeLastClothingPage = () => {
    if (clothingPages.length <= 1) return;
    const lastIdx = clothingPages.length - 1;
    const nextCount = Math.max(1, lastIdx);
    updateCatalogLayout('clothing', `הסרת עמוד ${lastIdx + 1} בבגדים`, (entry) => {
      const nextAssignments = { ...(entry.pageAssignments[clothingSection] || {}) };
      for (const [id, pg] of Object.entries(nextAssignments)) {
        if (pg >= nextCount) nextAssignments[id] = nextCount - 1;
      }
      return {
        ...entry,
        pageAssignments: { ...entry.pageAssignments, [clothingSection]: nextAssignments },
        pageCountByCategory: { ...entry.pageCountByCategory, [clothingSection]: nextCount },
      };
    });
    if (clothingPage >= nextCount) setClothingPage(nextCount - 1);
  };

  const selectedClothingItem = draftItems.find((i) => i.id === selectedClothingId) || null;

  // =========================================================================
  // 2. FURNITURE DATA & HANDLERS
  // =========================================================================
  const furnitureLayout = layouts.furniture;
  const orderedFurnitureCategories = useMemo(
    () => orderCategories(FURNITURE_CATEGORIES, furnitureLayout.categoryOrder),
    [furnitureLayout.categoryOrder],
  );

  const getFurnitureItemsForCat = (catId: FurnitureCategory | 'all'): HomeDecorItem[] => {
    const matched = CATALOG_FURNITURE_ITEMS.filter((item) => {
      if (catId === 'all') return true;
      return resolveItemCategory(item.id, item.category, furnitureLayout) === catId;
    });
    return orderItemsByIds(matched, furnitureLayout.itemOrderByCategory[catId]);
  };

  const furnitureCatItems = useMemo(
    () => getFurnitureItemsForCat(furnitureCategory),
    [furnitureCategory, furnitureLayout],
  );
  const furniturePages = useMemo(
    () =>
      buildCatalogPages(furnitureCatItems, furnitureLayout, furnitureCategory, FURNITURE_ITEMS_PER_PAGE, {
        keepEmptyTrailingPages: true,
      }),
    [furnitureCatItems, furnitureLayout, furnitureCategory],
  );
  const safeFurniturePage = Math.min(furniturePage, Math.max(0, furniturePages.length - 1));
  const furniturePageItems = furniturePages[safeFurniturePage] || [];

  const handleFurnitureItemDrop = (params: {
    itemId: string;
    fromCategory: string;
    toCategory: FurnitureCategory | 'all';
    targetItemId?: string | null;
    targetPage?: number;
  }) => {
    const { itemId, fromCategory, toCategory, targetItemId, targetPage } = params;
    const item = CATALOG_FURNITURE_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    const fromIds = getFurnitureItemsForCat(fromCategory as FurnitureCategory | 'all').map((i) => i.id);
    const toIds = getFurnitureItemsForCat(toCategory).map((i) => i.id);
    const labelCat = FURNITURE_CATEGORIES.find((c) => c.id === toCategory)?.label || toCategory;

    updateCatalogLayout(
      'furniture',
      fromCategory !== toCategory ? `העברת רהיט "${item.name}" ל־${labelCat}` : `סידור רהיט "${item.name}"`,
      (entry) =>
        moveItemInLayout({
          entry,
          itemId,
          fromCategory,
          toCategory,
          currentFromCategoryIds: fromIds,
          currentToCategoryIds: toIds,
          targetItemId,
          targetPage:
            typeof targetPage === 'number'
              ? targetPage
              : furniturePages.length > 1 && fromCategory === toCategory
                ? safeFurniturePage
                : undefined,
          updateCategoryMembership: toCategory !== 'all',
        }),
    );

    if (fromCategory !== toCategory) {
      onToast('success', `"${item.name}" עבר לקטגוריית "${labelCat}" (בטיוטה).`);
    } else if (typeof targetPage === 'number') {
      onToast('success', `"${item.name}" עבר לעמוד ${targetPage + 1} (בטיוטה).`);
    }
  };

  const addFurniturePage = () => {
    const nextCount = furniturePages.length + 1;
    updateCatalogLayout('furniture', `הוספת עמוד ${nextCount} ברהיטים`, (entry) => ({
      ...entry,
      pageCountByCategory: { ...entry.pageCountByCategory, [furnitureCategory]: nextCount },
    }));
    setFurniturePage(nextCount - 1);
  };

  const removeLastFurniturePage = () => {
    if (furniturePages.length <= 1) return;
    const nextCount = Math.max(1, furniturePages.length - 1);
    updateCatalogLayout('furniture', `הסרת עמוד ברהיטים`, (entry) => {
      const nextAssignments = { ...(entry.pageAssignments[furnitureCategory] || {}) };
      for (const [id, pg] of Object.entries(nextAssignments)) {
        if (pg >= nextCount) nextAssignments[id] = nextCount - 1;
      }
      return {
        ...entry,
        pageAssignments: { ...entry.pageAssignments, [furnitureCategory]: nextAssignments },
        pageCountByCategory: { ...entry.pageCountByCategory, [furnitureCategory]: nextCount },
      };
    });
    if (furniturePage >= nextCount) setFurniturePage(nextCount - 1);
  };

  const selectedFurnitureItem = CATALOG_FURNITURE_ITEMS.find((i) => i.id === selectedFurnitureId) || null;

  // =========================================================================
  // 3. PETS ("דוגי-סטייל") DATA & HANDLERS
  // =========================================================================
  const petLayout = layouts.pets;
  const activePets = useMemo(
    () => orderItemsByIds(draftPets.filter((p) => p.active), petLayout.itemOrderByCategory.all),
    [draft?.pets, petLayout.itemOrderByCategory.all],
  );
  const safePetIdx = Math.min(selectedPetIdx, Math.max(0, activePets.length - 1));
  const selectedPet: CatalogPet | null = activePets[safePetIdx] || null;

  const handlePetDrop = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const ids = activePets.map((p) => p.id);
    const pet = activePets.find((p) => p.id === draggedId);
    updateCatalogLayout('pets', `סידור חיית מחמד "${pet?.name || draggedId}"`, (entry) => ({
      ...entry,
      itemOrderByCategory: {
        ...entry.itemOrderByCategory,
        all: reorderStringArray(ids, draggedId, targetId),
      },
    }));
  };

  // =========================================================================
  // 4. CARDS ("אלבום הקלפים") DATA & HANDLERS
  // =========================================================================
  const cardLayout = layouts.cards;
  const orderedCardTabs = useMemo(
    () => orderCategories(CARD_RARITY_TABS, cardLayout.categoryOrder),
    [cardLayout.categoryOrder],
  );
  const getCardsForTab = (tabId: 'all' | Rarity): CatalogCard[] => {
    const matched = draftCards.filter((c) => {
      if (!c.active) return false;
      if (tabId === 'all') return true;
      return resolveItemCategory(c.id, c.rarity, cardLayout) === tabId;
    });
    return orderItemsByIds(matched, cardLayout.itemOrderByCategory[tabId]);
  };
  const displayedCards = useMemo(() => getCardsForTab(cardTab), [draft?.cards, cardTab, cardLayout]);

  const handleCardDrop = (params: {
    itemId: string;
    fromCategory: string;
    toCategory: 'all' | Rarity;
    targetItemId?: string | null;
  }) => {
    const { itemId, fromCategory, toCategory, targetItemId } = params;
    const card = draftCards.find((c) => c.id === itemId);
    if (!card) return;
    const fromIds = getCardsForTab(fromCategory as 'all' | Rarity).map((c) => c.id);
    const toIds = getCardsForTab(toCategory).map((c) => c.id);
    const labelTab = CARD_RARITY_TABS.find((t) => t.id === toCategory)?.label || toCategory;
    updateCatalogLayout(
      'cards',
      fromCategory !== toCategory ? `העברת קלף "${card.name}" ל־${labelTab}` : `סידור קלף "${card.name}"`,
      (entry) =>
        moveItemInLayout({
          entry,
          itemId,
          fromCategory,
          toCategory,
          currentFromCategoryIds: fromIds,
          currentToCategoryIds: toIds,
          targetItemId,
          updateCategoryMembership: toCategory !== 'all',
        }),
    );
    if (fromCategory !== toCategory) {
      onToast('success', `"${card.name}" עבר ללשונית "${labelTab}" (בטיוטה, ללא שינוי נדירות קרב).`);
    }
  };

  // =========================================================================
  // 5. PACKS ("דוכן חבילות הקלפים") DATA & HANDLERS
  // =========================================================================
  const packLayout = layouts.packs;
  const activePacks = useMemo(
    () => orderItemsByIds(draftPacks.filter((p) => p.active), packLayout.itemOrderByCategory.all),
    [draft?.packs, packLayout.itemOrderByCategory.all],
  );

  const handlePackDrop = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const ids = activePacks.map((p) => p.id);
    const pack = activePacks.find((p) => p.id === draggedId);
    updateCatalogLayout('packs', `סידור חבילה "${pack?.name || draggedId}"`, (entry) => ({
      ...entry,
      itemOrderByCategory: {
        ...entry.itemOrderByCategory,
        all: reorderStringArray(ids, draggedId, targetId),
      },
    }));
  };

  const selectedCard = draftCards.find((c) => c.id === selectedCardId) || null;
  const selectedPack = activePacks.find((p) => p.id === selectedPackId) || null;

  if (!draft || !baseline) return null;

  return (
    <div className="space-y-4">
      {/* Top Editor Header & Independent Catalog Selector */}
      <div className="rounded-2xl gz-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg sm:text-xl text-white flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
              עורך קטלוגים חזותי
            </h2>
            <p className="text-xs text-slate-300">
              גרור פריטים כדי לסדר מחדש, גרור ללשונית כדי להעביר קטגוריה, גרור למספר עמוד כדי להעביר עמוד, וגרור לשוניות כדי לסדר אותן. הכל נשמר בטיוטה עם Undo/Redo.
            </p>
          </div>
          <button
            type="button"
            onClick={resetActiveCatalog}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            איפוס סידור הקטלוג
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {CATALOG_TABS.map((cat) => {
            const Icon = cat.icon;
            const active = activeCatalog === cat.id;
            const dirty = hasCatalogChanges(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCatalog(cat.id);
                  clearDrag();
                }}
                className={`relative rounded-xl border p-2.5 text-right transition cursor-pointer flex items-center gap-2.5 ${
                  active
                    ? 'bg-gradient-to-l from-[#D4A853]/20 to-[#182135] border-[#D4A853]/70 text-white shadow'
                    : 'bg-[#0C101A]/80 border-white/[0.08] text-slate-300 hover:bg-white/[0.04]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#D4A853]/25 text-[#FDE68A]' : 'bg-white/[0.05] text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">{cat.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{cat.subtitle}</div>
                </div>
                {dirty && (
                  <span
                    className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#0C101A] absolute top-1.5 left-1.5"
                    title="יש שינויים בטיוטה לקטלוג זה"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          1. VISUAL CLOTHING CATALOG EDITOR ("אורן לה-שיק" REAL SPREAD)
          ===================================================================== */}
      {activeCatalog === 'clothing' && (
        <div className="space-y-3">
          {/* Quick Move Bar for Selected Clothing Item */}
          {selectedClothingItem && (
            <div className="rounded-xl bg-[#111827] border border-pink-400/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-100">
              <div className="flex items-center gap-2 font-bold">
                <MoveRight className="w-4 h-4 text-pink-300" />
                <span>פריט נבחר:</span>
                <span className="text-[#FDE68A]">{selectedClothingItem.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedClothingItem.source !== 'secret' && (
                  <label className="inline-flex items-center gap-1.5">
                    <span className="text-slate-400">העבר קטגוריה:</span>
                    <select
                      value={
                        (clothingLayout.itemCategoryMap[selectedClothingItem.id] &&
                          isMovableClothingSection(clothingLayout.itemCategoryMap[selectedClothingItem.id]) &&
                          clothingLayout.itemCategoryMap[selectedClothingItem.id]) ||
                        defaultClothingSectionForItem(selectedClothingItem) ||
                        clothingSection
                      }
                      onChange={(e) =>
                        handleClothingItemDrop({
                          itemId: selectedClothingItem.id,
                          fromCategory: clothingSection,
                          toCategory: e.target.value as ClothingSectionId,
                        })
                      }
                      className="rounded-lg bg-[#0C101A] border border-white/20 px-2 py-1 text-xs text-white"
                    >
                      {CLOTHING_SECTIONS.filter((s) => isMovableClothingSection(s.id)).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-slate-400">עמוד:</span>
                  <select
                    value={safeClothingPage}
                    onChange={(e) =>
                      handleClothingItemDrop({
                        itemId: selectedClothingItem.id,
                        fromCategory: clothingSection,
                        toCategory: clothingSection,
                        targetPage: Number(e.target.value),
                      })
                    }
                    className="rounded-lg bg-[#0C101A] border border-white/20 px-2 py-1 text-xs text-white"
                  >
                    {clothingPages.map((_, idx) => (
                      <option key={idx} value={idx}>
                        עמוד {idx + 1}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Authentic "אורן לה-שיק" two-page glossy spread */}
          <div dir="ltr" className="w-full max-w-[960px] mx-auto flex flex-col gap-0">
            {/* DRAGGABLE TOP RIBBON TABS (reorder tabs OR drop clothing items to change category) */}
            <div dir="rtl" className="flex flex-wrap items-end justify-center gap-1 px-2">
              {orderedClothingSections.map((sec) => {
                const active = clothingSection === sec.id;
                const isDropTarget = hoverTabId === sec.id && dragPayload?.catalog === 'clothing';
                const canAcceptItem =
                  dragPayload?.catalog === 'clothing' &&
                  dragPayload.kind === 'item' &&
                  isMovableClothingSection(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', sec.id);
                      setDragPayload({
                        catalog: 'clothing',
                        kind: 'tab',
                        id: sec.id,
                        fromCategory: sec.id,
                      });
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (dragPayload?.catalog !== 'clothing') return;
                      if (dragPayload.kind === 'tab' || canAcceptItem) {
                        e.preventDefault();
                        setHoverTabId(sec.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoverTabId === sec.id) setHoverTabId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!dragPayload || dragPayload.catalog !== 'clothing') return;
                      if (dragPayload.kind === 'tab') {
                        const orderIds = orderedClothingSections.map((s) => s.id);
                        const nextOrder = reorderStringArray(orderIds, dragPayload.id, sec.id);
                        updateCatalogLayout('clothing', 'סידור לשוניות קטלוג בגדים', (entry) => ({
                          ...entry,
                          categoryOrder: nextOrder,
                        }));
                      } else if (dragPayload.kind === 'item') {
                        handleClothingItemDrop({
                          itemId: dragPayload.id,
                          fromCategory: dragPayload.fromCategory,
                          toCategory: sec.id,
                        });
                      }
                      clearDrag();
                    }}
                    onClick={() => {
                      setClothingSection(sec.id);
                      setClothingPage(0);
                    }}
                    className={`inline-flex items-center gap-1 rounded-t-xl border-t-[3px] border-x-[3px] px-3 py-1.5 text-xs font-black transition cursor-grab active:cursor-grabbing whitespace-nowrap ${
                      isDropTarget
                        ? 'border-[#FDE047] bg-[#FDE047] text-[#3B1037] -translate-y-1 shadow-[0_0_16px_rgba(253,224,71,0.9)] z-20'
                        : active
                          ? 'border-[#4A1238] bg-gradient-to-b from-[#FFE885] to-[#F5B025] text-[#3B1037] translate-y-[3px] pb-2 z-10 shadow-sm'
                          : 'border-[#4A1238] bg-gradient-to-b from-[#EC4899] via-[#DB2777] to-[#9D174D] text-[#FFF7FB] hover:brightness-110'
                    }`}
                    title="גרור לסידור לשוניות, או שחרר פריט כאן להעברה לקטגוריה זו"
                  >
                    <GripVertical className="w-3 h-3 opacity-60" aria-hidden="true" />
                    {sec.isRot && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                    {sec.isEvent && <PartyPopper className="w-3.5 h-3.5" aria-hidden="true" />}
                    {sec.isSecret && <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />}
                    {!sec.isRot && !sec.isEvent && !sec.isSecret && (
                      <Shirt className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full rounded-[20px] border-[4.5px] border-[#4A1238] shadow-[0_24px_56px_rgba(32,6,28,0.58),0_0_0_2px_rgba(242,201,76,0.45)] overflow-hidden grid grid-cols-1 md:grid-cols-2 min-h-[540px]">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: `url(${STORYBOOK_ASSETS.orenBoutiqueCatalogBg})`,
                  backgroundSize: '124% 120%',
                  backgroundPosition: 'center center',
                  backgroundColor: '#FDF2F8',
                }}
              />
              <div
                aria-hidden="true"
                className="hidden md:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[38px] z-20"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(74,18,56,0) 0%, rgba(74,18,56,0.2) 46%, rgba(59,16,55,0.36) 50%, rgba(74,18,56,0.18) 54%, rgba(74,18,56,0) 100%)',
                }}
              />
              <img
                src={STORYBOOK_ASSETS.orenBoutiqueEmblem}
                alt="סמל אורן לה-שיק"
                referrerPolicy="no-referrer"
                className="hidden md:block pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 w-11 h-11 rounded-full border-2 border-[#D4A017] object-cover shadow-md"
              />

              {/* LEFT PAGE: 2x3 draggable items + empty drop slots */}
              <div dir="rtl" className="relative z-10 flex flex-col px-5 sm:px-7 pt-14 pb-12">
                <div className="mb-2 flex items-center justify-between text-[11px] font-black text-[#4A1238]">
                  <span className="rounded-full bg-white/85 border border-[#7E225B]/40 px-2.5 py-0.5">
                    עמוד {safeClothingPage + 1} מתוך {clothingPages.length} · {clothingSectionItems.length} פריטים
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={addClothingPage}
                      className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500 text-white px-2 py-0.5 text-[10px] font-black cursor-pointer hover:bg-emerald-600"
                    >
                      <Plus className="w-3 h-3" />
                      הוסף עמוד
                    </button>
                    {clothingPages.length > 1 && (
                      <button
                        type="button"
                        onClick={removeLastClothingPage}
                        className="inline-flex items-center gap-0.5 rounded-full bg-rose-500 text-white px-2 py-0.5 text-[10px] font-black cursor-pointer hover:bg-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                        הסר עמוד
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-4 flex-1 content-start">
                  {clothingPageItems.map((item) => {
                    const isDragged = dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item' && dragPayload.id === item.id;
                    const isHovered = hoverItemId === item.id && dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item';
                    const isSelected = selectedClothingId === item.id;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', item.id);
                          setDragPayload({
                            catalog: 'clothing',
                            kind: 'item',
                            id: item.id,
                            fromCategory: clothingSection,
                            fromPage: safeClothingPage,
                          });
                        }}
                        onDragEnd={clearDrag}
                        onDragOver={(e) => {
                          if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                            e.preventDefault();
                            setHoverItemId(item.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (hoverItemId === item.id) setHoverItemId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                            handleClothingItemDrop({
                              itemId: dragPayload.id,
                              fromCategory: dragPayload.fromCategory,
                              toCategory: clothingSection,
                              targetItemId: item.id,
                              targetPage: safeClothingPage,
                            });
                          }
                          clearDrag();
                        }}
                        onClick={() => {
                          setSelectedClothingId(item.id);
                          const key = SLOT_TO_USER_KEY[item.slot];
                          setPreviewAppearance((prev) => ({ ...prev, [key]: item.id }));
                        }}
                        className={`relative rounded-2xl p-2 flex flex-col items-center gap-1 cursor-grab active:cursor-grabbing transition select-none border-2 ${
                          isDragged
                            ? 'opacity-40 scale-95 border-[#F59E0B] bg-white/70'
                            : isHovered
                              ? 'border-[#F59E0B] bg-[#FEF08A]/70 scale-105 shadow-[0_0_20px_rgba(245,158,11,0.7)]'
                              : isSelected
                                ? 'border-[#DB2777] bg-white/80 shadow-md'
                                : 'border-transparent hover:border-[#DB2777]/50 hover:bg-white/45'
                        }`}
                      >
                        <div className="absolute top-1 right-1 text-[#4A1238]/60">
                          <GripVertical className="w-3.5 h-3.5" />
                        </div>
                        <div className="w-20 h-20 flex items-center justify-center">
                          <FashionItemIcon
                            item={{ ...item, imageSrc: resolveImageUrl(item.imageSrc) }}
                            size={74}
                          />
                        </div>
                        <div className="text-[11px] font-black text-[#4A1238] text-center leading-tight line-clamp-1 max-w-full">
                          {item.name}
                        </div>
                        <div className="inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#FFE866] to-[#F5B025] border-[2px] border-[#8A5100] px-2.5 py-0.5 text-[11px] font-black text-[#4A2500] shadow-sm">
                          <GameCoinIcon className="w-3.5 h-3.5" />
                          <span className="font-num">{item.priceCoins}</span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Empty visible slots to keep the authentic 2x3 page spread and accept dropped items */}
                  {Array.from({ length: Math.max(0, CLOTHING_ITEMS_PER_PAGE - clothingPageItems.length) }).map((_, idx) => (
                    <div
                      key={`empty-${idx}`}
                      onDragOver={(e) => {
                        if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                          e.preventDefault();
                          setHoverPageIdx(safeClothingPage);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                          handleClothingItemDrop({
                            itemId: dragPayload.id,
                            fromCategory: dragPayload.fromCategory,
                            toCategory: clothingSection,
                            targetPage: safeClothingPage,
                          });
                        }
                        clearDrag();
                      }}
                      className="rounded-2xl border-2 border-dashed border-[#7E225B]/35 bg-white/30 min-h-[128px] flex flex-col items-center justify-center text-[11px] font-bold text-[#7E225B]/65"
                    >
                      <Plus className="w-4 h-4 mb-0.5 opacity-60" />
                      שחרר פריט כאן
                    </div>
                  ))}
                </div>

                {/* Page pills that also act as DROP TARGETS for cross-page moves! */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeClothingPage === 0}
                    onClick={() => setClothingPage((p) => Math.max(0, p - 1))}
                    className="w-7 h-7 rounded-full bg-white/90 border-2 border-[#4A1238] text-[#4A1238] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {clothingPages.map((pg, idx) => {
                    const isPgDrop = hoverPageIdx === idx && dragPayload?.catalog === 'clothing';
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setClothingPage(idx)}
                        onDragOver={(e) => {
                          if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                            e.preventDefault();
                            setHoverPageIdx(idx);
                          }
                        }}
                        onDragLeave={() => {
                          if (hoverPageIdx === idx) setHoverPageIdx(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragPayload?.catalog === 'clothing' && dragPayload.kind === 'item') {
                            handleClothingItemDrop({
                              itemId: dragPayload.id,
                              fromCategory: dragPayload.fromCategory,
                              toCategory: clothingSection,
                              targetPage: idx,
                            });
                          }
                          clearDrag();
                        }}
                        className={`min-w-[34px] h-7 px-2 rounded-full border-2 text-[11px] font-black transition cursor-pointer ${
                          isPgDrop
                            ? 'bg-[#FDE047] border-[#4A1238] text-[#3B1037] scale-110 shadow-[0_0_12px_rgba(253,224,71,0.9)]'
                            : idx === safeClothingPage
                              ? 'bg-[#4A1238] border-[#4A1238] text-[#FFE885]'
                              : 'bg-white/90 border-[#7E225B]/60 text-[#4A1238] hover:bg-white'
                        }`}
                        title="שחרר פריט כאן כדי להעביר לעמוד זה"
                      >
                        {idx + 1} <span className="opacity-70 font-normal">({pg.length})</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={safeClothingPage >= clothingPages.length - 1}
                    onClick={() => setClothingPage((p) => Math.min(clothingPages.length - 1, p + 1))}
                    className="w-7 h-7 rounded-full bg-white/90 border-2 border-[#4A1238] text-[#4A1238] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* RIGHT PAGE: Authentic live try-on snowy portrait */}
              <div dir="rtl" className="relative z-10 flex flex-col items-center justify-center p-6">
                <div className="relative w-full max-w-[320px] rounded-2xl border-[4px] border-white bg-white p-2 shadow-[0_14px_30px_rgba(74,18,56,0.3)] -rotate-1">
                  <div className="relative aspect-[4/4.3] rounded-xl overflow-hidden border-2 border-[#E9D5FF]">
                    <SnowyPortraitBackdrop />
                    <div className="absolute inset-0 flex items-center justify-center pt-5">
                      <WorldAvatar
                        username={playerAvatar?.username || 'תצוגה'}
                        level={playerAvatar?.level || 1}
                        avatarSpecies={previewAppearance.species}
                        avatarColor={previewAppearance.color}
                        avatarEyeColor={previewAppearance.eyeColor}
                        avatarEyes={previewAppearance.eyes}
                        avatarExpression={previewAppearance.expression}
                        avatarHat={previewAppearance.hat}
                        avatarOutfit={previewAppearance.outfit}
                        avatarShirt={previewAppearance.shirt}
                        avatarPants={previewAppearance.pants}
                        avatarShoes={previewAppearance.shoes}
                        avatarGlasses={previewAppearance.glasses}
                        avatarCostume={previewAppearance.costume}
                        avatarAccessory={previewAppearance.accessory}
                        size="xl"
                        showLabel={false}
                      />
                    </div>
                  </div>
                  <div className="pt-2.5 text-center space-y-0.5">
                    <div className="font-display text-sm font-black text-[#4A1238]">
                      {selectedClothingItem ? selectedClothingItem.name : 'תצוגה מקדימה · אורן לה-שיק'}
                    </div>
                    <div className="text-[11px] font-bold text-[#7E225B]">
                      {selectedClothingItem
                        ? 'לחץ על כל פריט משמאל כדי למדוד אותו על הדמות'
                        : 'תצוגה חיה של הקטלוג כפי שמוצג לשחקנים'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          2. VISUAL FURNITURE CATALOG EDITOR (REAL CYAN/SKY MODAL)
          ===================================================================== */}
      {activeCatalog === 'furniture' && (
        <div dir="rtl" className="w-full max-w-5xl mx-auto rounded-3xl bg-white text-slate-900 border-2 border-cyan-400 shadow-2xl overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-l from-cyan-600 via-sky-600 to-blue-700 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black leading-tight">קטלוג רהיטי המערה</h3>
                <p className="text-xs text-sky-100 font-semibold">
                  גרור רהיטים לשינוי סדר · גרור לקטגוריה להעברה · עמוד {safeFurniturePage + 1}/{furniturePages.length}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addFurniturePage}
                className="inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-3 py-1.5 text-xs font-black cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                הוסף עמוד
              </button>
              {furniturePages.length > 1 && (
                <button
                  type="button"
                  onClick={removeLastFurniturePage}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-500/80 hover:bg-rose-500 px-3 py-1.5 text-xs font-black cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  הסר עמוד
                </button>
              )}
            </div>
          </div>

          {/* Draggable category pills */}
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {orderedFurnitureCategories.map((cat) => {
                const active = furnitureCategory === cat.id;
                const isDrop = hoverTabId === cat.id && dragPayload?.catalog === 'furniture';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', cat.id);
                      setDragPayload({ catalog: 'furniture', kind: 'tab', id: cat.id, fromCategory: cat.id });
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (dragPayload?.catalog === 'furniture') {
                        e.preventDefault();
                        setHoverTabId(cat.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoverTabId === cat.id) setHoverTabId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!dragPayload || dragPayload.catalog !== 'furniture') return;
                      if (dragPayload.kind === 'tab') {
                        const orderIds = orderedFurnitureCategories.map((c) => c.id);
                        const nextOrder = reorderStringArray(orderIds, dragPayload.id, cat.id);
                        updateCatalogLayout('furniture', 'סידור קטגוריות רהיטים', (entry) => ({
                          ...entry,
                          categoryOrder: nextOrder,
                        }));
                      } else if (dragPayload.kind === 'item') {
                        handleFurnitureItemDrop({
                          itemId: dragPayload.id,
                          fromCategory: dragPayload.fromCategory,
                          toCategory: cat.id,
                        });
                      }
                      clearDrag();
                    }}
                    onClick={() => {
                      setFurnitureCategory(cat.id);
                      setFurniturePage(0);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-grab active:cursor-grabbing transition ${
                      isDrop
                        ? 'bg-amber-300 text-slate-950 ring-2 ring-amber-500 scale-105'
                        : active
                          ? 'bg-sky-600 text-white shadow'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <GripVertical className="w-3 h-3 opacity-50" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {selectedFurnitureItem && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs text-slate-800">
                <span className="font-bold">רהיט נבחר: {selectedFurnitureItem.name}</span>
                <label className="inline-flex items-center gap-1.5">
                  <span>העבר לקטגוריה:</span>
                  <select
                    value={resolveItemCategory(selectedFurnitureItem.id, selectedFurnitureItem.category, furnitureLayout)}
                    onChange={(e) =>
                      handleFurnitureItemDrop({
                        itemId: selectedFurnitureItem.id,
                        fromCategory: furnitureCategory,
                        toCategory: e.target.value as FurnitureCategory,
                      })
                    }
                    className="rounded-lg border border-sky-300 bg-white px-2 py-0.5 text-xs font-bold"
                  >
                    {FURNITURE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5 bg-slate-100/80 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {furniturePageItems.map((item) => {
                const isDragged = dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item' && dragPayload.id === item.id;
                const isHovered = hoverItemId === item.id && dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item';
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', item.id);
                      setDragPayload({
                        catalog: 'furniture',
                        kind: 'item',
                        id: item.id,
                        fromCategory: furnitureCategory,
                        fromPage: safeFurniturePage,
                      });
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item') {
                        e.preventDefault();
                        setHoverItemId(item.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoverItemId === item.id) setHoverItemId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item') {
                        handleFurnitureItemDrop({
                          itemId: dragPayload.id,
                          fromCategory: dragPayload.fromCategory,
                          toCategory: furnitureCategory,
                          targetItemId: item.id,
                          targetPage: furniturePages.length > 1 ? safeFurniturePage : undefined,
                        });
                      }
                      clearDrag();
                    }}
                    onClick={() => setSelectedFurnitureId(item.id)}
                    className={`rounded-2xl bg-white border-2 p-3 flex flex-col gap-2 cursor-grab active:cursor-grabbing transition select-none ${
                      isDragged
                        ? 'opacity-40 scale-95 border-amber-400'
                        : isHovered
                          ? 'border-sky-500 ring-2 ring-sky-300 scale-[1.03] bg-sky-50'
                          : selectedFurnitureId === item.id
                            ? 'border-sky-500 shadow-md'
                            : 'border-slate-200 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${FURNITURE_RARITY_STYLES[item.rarity]}`}>
                        {RARITY_LABELS[item.rarity]}
                      </span>
                      <GripVertical className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="h-24 rounded-xl bg-slate-50 flex items-center justify-center p-2">
                      <img
                        src={item.image}
                        alt={item.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="max-h-20 max-w-full w-auto h-auto object-contain"
                      />
                    </div>
                    <div className="text-center font-extrabold text-xs text-slate-800 leading-tight min-h-[30px] flex items-center justify-center">
                      {item.name}
                    </div>
                    <div className="flex items-center justify-center gap-1 text-xs font-black text-amber-700">
                      <GameCoinIcon className="w-4 h-4" />
                      <span className="font-num">{item.priceCoins}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {furniturePages.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {furniturePages.map((pg, idx) => {
                  const isPgDrop = hoverPageIdx === idx && dragPayload?.catalog === 'furniture';
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFurniturePage(idx)}
                      onDragOver={(e) => {
                        if (dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item') {
                          e.preventDefault();
                          setHoverPageIdx(idx);
                        }
                      }}
                      onDragLeave={() => {
                        if (hoverPageIdx === idx) setHoverPageIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragPayload?.catalog === 'furniture' && dragPayload.kind === 'item') {
                          handleFurnitureItemDrop({
                            itemId: dragPayload.id,
                            fromCategory: dragPayload.fromCategory,
                            toCategory: furnitureCategory,
                            targetPage: idx,
                          });
                        }
                        clearDrag();
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-black border-2 transition cursor-pointer ${
                        isPgDrop
                          ? 'bg-amber-300 border-amber-600 text-slate-950 scale-110'
                          : idx === safeFurniturePage
                            ? 'bg-sky-600 border-sky-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      עמוד {idx + 1} ({pg.length})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          3. VISUAL PET SHOP CATALOG EDITOR ("דוגי-סטייל")
          ===================================================================== */}
      {activeCatalog === 'pets' && (
        <div dir="rtl" className="w-full max-w-5xl mx-auto rounded-3xl overflow-hidden border-[4px] border-[#4A2E1B] shadow-2xl bg-[#2A180D]">
          <div
            className="relative min-h-[300px] sm:min-h-[340px] flex flex-col md:flex-row items-center justify-between gap-6 p-6"
            style={{
              backgroundImage: `url(${PET_SHOP_STAGE_BG})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#1F1108]/80 via-[#1F1108]/20 to-transparent pointer-events-none" />
            {selectedPet ? (
              <>
                <div className="relative z-10 flex flex-col items-center justify-center flex-1">
                  <img
                    src={resolveImageUrl(selectedPet.imageUrl)}
                    alt={selectedPet.name}
                    draggable={false}
                    className="w-44 h-44 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <div className="relative z-10 w-full md:w-[320px] rounded-2xl border-[3px] border-[#5C3A21] bg-[#FDF6E3]/95 p-4 text-[#3A2418] shadow-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-black">{selectedPet.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-amber-200 border border-amber-500 text-[10px] font-black">
                      {PET_RARITY_LABELS[selectedPet.rarity]}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B4A31] leading-relaxed">{selectedPet.description}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#BFA377]">
                    <span className="text-xs font-bold">מיקום במדף: #{safePetIdx + 1}</span>
                    <span className="inline-flex items-center gap-1 font-black text-amber-800">
                      <GameCoinIcon className="w-4 h-4" />
                      {selectedPet.price}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="relative z-10 text-white font-bold mx-auto">אין חיות מחמד פעילות בקטלוג.</div>
            )}
          </div>

          {/* Draggable Wooden Showcase Shelf Carousel */}
          <div className="bg-gradient-to-b from-[#6B3E26] to-[#3B2113] border-t-[4px] border-[#8B5A2B] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#FDE68A]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                מדף התצוגה · גרור כדי לשנות את סדר החיות בחנות
              </span>
              <span>{activePets.length} חיות פעילות</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {activePets.map((pet, idx) => {
                const isDragged = dragPayload?.catalog === 'pets' && dragPayload.id === pet.id;
                const isHovered = hoverItemId === pet.id && dragPayload?.catalog === 'pets';
                const isSelected = idx === safePetIdx;
                return (
                  <div
                    key={pet.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', pet.id);
                      setDragPayload({ catalog: 'pets', kind: 'item', id: pet.id, fromCategory: 'all' });
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (dragPayload?.catalog === 'pets') {
                        e.preventDefault();
                        setHoverItemId(pet.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoverItemId === pet.id) setHoverItemId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragPayload?.catalog === 'pets') {
                        handlePetDrop(dragPayload.id, pet.id);
                      }
                      clearDrag();
                    }}
                    onClick={() => setSelectedPetIdx(idx)}
                    className={`relative w-[132px] rounded-2xl border-[3px] p-2.5 flex flex-col items-center gap-1.5 cursor-grab active:cursor-grabbing transition select-none ${
                      isDragged
                        ? 'opacity-40 scale-95 border-[#FDE047]'
                        : isHovered
                          ? 'border-[#FDE047] bg-[#FEF3C7] scale-105 shadow-[0_0_16px_rgba(253,224,71,0.8)]'
                          : isSelected
                            ? 'border-[#FBBF24] bg-[#FFF8E6] shadow-lg'
                            : 'border-[#8B5A2B] bg-[#F5E6C8] hover:bg-[#FFF8E6]'
                    }`}
                  >
                    <GripVertical className="w-3.5 h-3.5 text-[#6B4A31]/60 absolute top-1.5 right-1.5" />
                    <img
                      src={resolveImageUrl(pet.imageUrl)}
                      alt={pet.name}
                      draggable={false}
                      className="w-16 h-16 object-contain"
                    />
                    <div className="text-xs font-black text-[#3A2418] text-center truncate w-full">{pet.name}</div>
                    <div className="text-[10px] font-black text-amber-800 inline-flex items-center gap-0.5">
                      <GameCoinIcon className="w-3 h-3" />
                      {pet.price}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. VISUAL CARD CATALOG EDITOR ("אלבום הקלפים")
          ===================================================================== */}
      {activeCatalog === 'cards' && (
        <div
          dir="rtl"
          className="rounded-3xl border-[3px] border-[#4A2E1B] p-5 space-y-4 shadow-xl"
          style={{
            backgroundImage: `url(${STORYBOOK_ASSETS.parchmentTexture})`,
            backgroundSize: 'cover',
            backgroundColor: '#FBF2DC',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-dashed border-[#BFA377]">
            <div className="flex items-center gap-3">
              <StorybookEmblem src={STORYBOOK_ASSETS.albumEmblem} alt="אלבום הקלפים" />
              <div>
                <h3 className="font-display text-2xl text-[#3A2418]">אלבום הקלפים של עיירת השלג</h3>
                <p className="text-xs font-bold text-[#6B4A31]">
                  גרור קלפים לסידור באלבום · גרור לשונית נדירות כדי לסדר את הלשוניות · גרור קלף על לשונית להעברה תצוגתית (ללא שינוי כוח/נדירות קרב)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EAD8B6]/95 border-2 border-[#5F3C22]">
              {orderedCardTabs.map((f) => {
                const active = cardTab === f.id;
                const isDrop = hoverTabId === f.id && dragPayload?.catalog === 'cards';
                const activeStyle =
                  f.id === 'all'
                    ? 'bg-[#4A2E1B] text-[#FFF8E6] border-[#2D1A0E]'
                    : STORYBOOK_RARITY_THEME[f.id].activeTab;
                return (
                  <button
                    key={f.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', f.id);
                      setDragPayload({ catalog: 'cards', kind: 'tab', id: f.id, fromCategory: f.id });
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(e) => {
                      if (dragPayload?.catalog === 'cards') {
                        e.preventDefault();
                        setHoverTabId(f.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (hoverTabId === f.id) setHoverTabId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!dragPayload || dragPayload.catalog !== 'cards') return;
                      if (dragPayload.kind === 'tab') {
                        const orderIds = orderedCardTabs.map((t) => t.id);
                        const nextOrder = reorderStringArray(orderIds, dragPayload.id, f.id);
                        updateCatalogLayout('cards', 'סידור לשוניות אלבום הקלפים', (entry) => ({
                          ...entry,
                          categoryOrder: nextOrder,
                        }));
                      } else if (dragPayload.kind === 'item') {
                        handleCardDrop({
                          itemId: dragPayload.id,
                          fromCategory: dragPayload.fromCategory,
                          toCategory: f.id,
                        });
                      }
                      clearDrag();
                    }}
                    onClick={() => setCardTab(f.id)}
                    className={`min-h-[36px] inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold border-2 transition cursor-grab active:cursor-grabbing ${
                      isDrop
                        ? 'bg-amber-300 border-amber-700 text-[#3A2418] scale-105'
                        : active
                          ? activeStyle
                          : 'bg-transparent border-transparent text-[#4A2E1B] hover:bg-[#FFF9EC]/75'
                    }`}
                  >
                    <GripVertical className="w-3 h-3 opacity-50" />
                    {f.label}
                  </button>
                );
              })}
            </div>

            {selectedCard && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/80 border-2 border-[#BFA377] px-3 py-1.5 text-xs font-bold text-[#3A2418]">
                <span>קלף נבחר: {selectedCard.name}</span>
                <select
                  value={resolveItemCategory(selectedCard.id, selectedCard.rarity, cardLayout)}
                  onChange={(e) =>
                    handleCardDrop({
                      itemId: selectedCard.id,
                      fromCategory: cardTab,
                      toCategory: e.target.value as Rarity,
                    })
                  }
                  className="rounded-lg border border-[#BFA377] bg-white px-2 py-0.5 text-xs"
                >
                  {(['legendary', 'epic', 'rare', 'common'] as Rarity[]).map((r) => (
                    <option key={r} value={r}>
                      {RARITY_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {displayedCards.map((card) => {
              const isDragged = dragPayload?.catalog === 'cards' && dragPayload.kind === 'item' && dragPayload.id === card.id;
              const isHovered = hoverItemId === card.id && dragPayload?.catalog === 'cards' && dragPayload.kind === 'item';
              return (
                <div
                  key={card.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', card.id);
                    setDragPayload({
                      catalog: 'cards',
                      kind: 'item',
                      id: card.id,
                      fromCategory: cardTab,
                    });
                  }}
                  onDragEnd={clearDrag}
                  onDragOver={(e) => {
                    if (dragPayload?.catalog === 'cards' && dragPayload.kind === 'item') {
                      e.preventDefault();
                      setHoverItemId(card.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (hoverItemId === card.id) setHoverItemId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragPayload?.catalog === 'cards' && dragPayload.kind === 'item') {
                      handleCardDrop({
                        itemId: dragPayload.id,
                        fromCategory: dragPayload.fromCategory,
                        toCategory: cardTab,
                        targetItemId: card.id,
                      });
                    }
                    clearDrag();
                  }}
                  onClick={() => setSelectedCardId(card.id)}
                  className={`relative rounded-2xl p-1 cursor-grab active:cursor-grabbing transition select-none border-2 ${
                    isDragged
                      ? 'opacity-40 scale-95 border-amber-500'
                      : isHovered
                        ? 'border-amber-500 bg-amber-100/80 scale-[1.03] shadow-lg'
                        : selectedCardId === card.id
                          ? 'border-[#0284C7] bg-white/70'
                          : 'border-transparent hover:border-[#4A2E1B]/40'
                  }`}
                >
                  <div className="w-full aspect-[1056/1489] flex items-center justify-center">
                    <CardVisual card={{ ...card, imageUrl: resolveImageUrl(card.imageUrl) }} cleanFrame />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          5. VISUAL PACK SHOP EDITOR ("דוכן חבילות הקלפים")
          ===================================================================== */}
      {activeCatalog === 'packs' && (
        <div
          dir="rtl"
          className="rounded-3xl border-[3px] border-[#4A2E1B] p-5 space-y-4 shadow-xl"
          style={{
            backgroundImage: `url(${STORYBOOK_ASSETS.parchmentTexture})`,
            backgroundSize: 'cover',
            backgroundColor: '#FBF2DC',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-dashed border-[#BFA377]">
            <div className="flex items-center gap-3">
              <StorybookEmblem src={STORYBOOK_ASSETS.albumEmblem} alt="דוכן חבילות הקלפים" />
              <div>
                <h3 className="font-display text-2xl text-[#3A2418]">דוכן חבילות הקלפים</h3>
                <p className="text-xs font-bold text-[#6B4A31]">
                  גרור חבילות כדי לקבוע את סדר ההופעה שלהן בחנות
                </p>
              </div>
            </div>
            {selectedPack && (
              <span className="rounded-full bg-[#4A2E1B] text-[#FFE885] px-3 py-1 text-xs font-black">
                חבילה נבחרת: {selectedPack.name}
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activePacks.map((pack) => {
              const isDragged = dragPayload?.catalog === 'packs' && dragPayload.id === pack.id;
              const isHovered = hoverItemId === pack.id && dragPayload?.catalog === 'packs';
              const artwork = pack.imageUrl ? resolveImageUrl(pack.imageUrl) : getPackArtwork(pack);
              const tierStyle = PACK_TIER_COLORS[pack.tier] || PACK_TIER_COLORS.basic;
              return (
                <div
                  key={pack.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', pack.id);
                    setDragPayload({ catalog: 'packs', kind: 'item', id: pack.id, fromCategory: 'all' });
                  }}
                  onDragEnd={clearDrag}
                  onDragOver={(e) => {
                    if (dragPayload?.catalog === 'packs') {
                      e.preventDefault();
                      setHoverItemId(pack.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (hoverItemId === pack.id) setHoverItemId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragPayload?.catalog === 'packs') {
                      handlePackDrop(dragPayload.id, pack.id);
                    }
                    clearDrag();
                  }}
                  onClick={() => setSelectedPackId(pack.id)}
                  className={`rounded-2xl border-[3px] bg-gradient-to-b ${tierStyle} p-3 flex flex-col gap-2.5 cursor-grab active:cursor-grabbing transition select-none ${
                    isDragged
                      ? 'opacity-40 scale-95 ring-4 ring-amber-400'
                      : isHovered
                        ? 'scale-[1.04] ring-4 ring-amber-400 shadow-2xl'
                        : selectedPackId === pack.id
                          ? 'ring-4 ring-sky-400 shadow-xl'
                          : 'shadow-lg hover:-translate-y-1'
                  }`}
                >
                  <div className="flex items-center justify-between text-[#3A2418]">
                    <span className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-black">
                      {pack.cardCount} קלפים
                    </span>
                    <GripVertical className="w-4 h-4 opacity-70" />
                  </div>
                  <div className="h-40 rounded-xl bg-white/80 border-2 border-black/15 flex items-center justify-center p-2">
                    <img
                      src={artwork}
                      alt={pack.name}
                      draggable={false}
                      className="max-h-36 object-contain drop-shadow-md"
                    />
                  </div>
                  <div className="rounded-xl bg-[#FFFDF5]/95 border border-[#4A2E1B]/25 p-2 text-center space-y-1">
                    <div className="font-display text-sm font-black text-[#3A2418] truncate">{pack.name}</div>
                    <div className="inline-flex items-center gap-1 font-black text-amber-800 text-sm">
                      <GameCoinIcon className="w-4 h-4" />
                      <span className="font-num">{pack.price}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
