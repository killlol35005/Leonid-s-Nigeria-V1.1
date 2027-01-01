import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GameCoinIcon } from './GameCoinIcon';
import {
  Check,
  Eye,
  EyeOff,
  Gift,
  Plus,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATALOG_FURNITURE_ITEMS,
  FURNITURE_CATEGORIES,
  HOME_BACKGROUND_IMAGE,
  HOME_DECOR_ITEMS,
  HOME_DECOR_MAP,
  HOME_THEME_MAP,
  HOME_THEMES,
  type FurnitureCategory,
  type HomeDecorItem,
} from '../data/worldCatalog';
import { PetSprite } from './PetSprite';
import { SnowfallOverlay } from './SnowfallOverlay';
import {
  buildCatalogPages,
  FURNITURE_ITEMS_PER_PAGE,
  orderCategories,
  orderItemsByIds,
  resolveItemCategory,
} from '../lib/catalogLayouts';
import { useCatalogLayouts } from '../lib/catalogLayoutsStore';
import type { PlacedHomeItem, Rarity, UserPet } from '../types';
import { RARITY_LABELS } from '../types';

export interface HomeFriendOption {
  uid: string;
  username: string;
}

export interface HomeInteriorProps {
  ownerUsername: string;
  isOwner: boolean;
  roomTheme: string;
  items: PlacedHomeItem[];
  ownerPets?: UserPet[];
  petFedMap?: Record<string, number>;
  ownedCosmetics: string[];
  ownedCosmeticQuantities?: Record<string, number>;
  coins: number;
  editing: boolean;
  friends?: HomeFriendOption[];
  onToggleEditing: (next: boolean) => void;
  onChangeDraft: (theme: string, items: PlacedHomeItem[]) => void;
  onSaveHome: (theme: string, items: PlacedHomeItem[]) => Promise<boolean | void>;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onGiftFurniture?: (itemId: string, recipientUid: string) => Promise<void>;
  onClickPet?: (pet: UserPet) => void;
  onBackToPlaza: () => void;
  hideFloatingControls?: boolean;
  reduceMotion?: boolean;
}

const RARITY_STYLES: Record<Rarity, string> = {
  common: 'bg-slate-100 text-slate-700 border-slate-200',
  rare: 'bg-sky-100 text-sky-800 border-sky-200',
  epic: 'bg-purple-100 text-purple-800 border-purple-200',
  legendary: 'bg-amber-100 text-amber-900 border-amber-300',
};

const CAVE_HOME_IMAGE = '/assets/aistudio/image_d948938f.png';

function clampFurniturePos(item: HomeDecorItem, x: number, y: number): { x: number; y: number } {
  const cx = Math.max(18, Math.min(82, x));
  const minY = item.isWallItem ? 32 : item.isRug ? 60 : 52;
  const maxY = item.isWallItem ? 68 : 80;
  const cy = Math.max(minY, Math.min(maxY, y));
  return { x: Number(cx.toFixed(1)), y: Number(cy.toFixed(1)) };
}

export function HomeInterior({
  ownerUsername,
  isOwner,
  roomTheme,
  items,
  ownerPets = [],
  petFedMap = {},
  ownedCosmetics,
  ownedCosmeticQuantities,
  coins,
  editing,
  friends = [],
  onToggleEditing,
  onChangeDraft,
  onSaveHome,
  onBuyCosmetic,
  onGiftFurniture,
  onClickPet,
  onBackToPlaza,
  hideFloatingControls = false,
  reduceMotion = false,
}: HomeInteriorProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [wanderMap, setWanderMap] = useState<
    Record<string, { x: number; y: number; facing: 'left' | 'right'; moving: boolean; nextAt: number }>
  >({});

  // Sync & gently wander all pets at home inside the cave floor bounds
  useEffect(() => {
    if (ownerPets.length === 0) return;
    setWanderMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const pet of ownerPets) {
        if (!next[pet.id]) {
          next[pet.id] = {
            x: Math.max(26, Math.min(74, pet.homeX || 48 + Math.random() * 14 - 7)),
            y: Math.max(60, Math.min(76, pet.homeY || 68 + Math.random() * 6 - 3)),
            facing: Math.random() > 0.5 ? 'right' : 'left',
            moving: false,
            nextAt: Date.now() + 900 + Math.random() * 2200,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    const timer = window.setInterval(() => {
      const now = Date.now();
      setWanderMap((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const pet of ownerPets) {
          const cur = next[pet.id];
          if (!cur || now < cur.nextAt) continue;
          changed = true;
          const willMove = Math.random() < 0.72;
          if (!willMove) {
            next[pet.id] = {
              ...cur,
              moving: false,
              nextAt: now + 2200 + Math.random() * 2500,
            };
          } else {
            const targetX = 25 + Math.random() * 50;
            const targetY = 60 + Math.random() * 15;
            next[pet.id] = {
              x: Number(targetX.toFixed(1)),
              y: Number(targetY.toFixed(1)),
              facing: targetX < cur.x ? 'left' : 'right',
              moving: true,
              nextAt: now + 3400 + Math.random() * 2400,
            };
          }
        }
        return changed ? next : prev;
      });
    }, 900);

    return () => window.clearInterval(timer);
  }, [ownerPets]);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'inventory' | 'themes'>('inventory');
  const [invCategory, setInvCategory] = useState<FurnitureCategory | 'all'>('all');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);
  const catalogLayouts = useCatalogLayouts();
  const furnitureLayout = catalogLayouts.furniture;
  const orderedFurnitureCategories = useMemo(
    () => orderCategories(FURNITURE_CATEGORIES, furnitureLayout.categoryOrder),
    [furnitureLayout.categoryOrder],
  );
  const [catalogCategory, setCatalogCategory] = useState<FurnitureCategory | 'all'>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogPage, setCatalogPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [giftItem, setGiftItem] = useState<HomeDecorItem | null>(null);
  const [giftFriendUid, setGiftFriendUid] = useState<string>('');
  const [sendingGift, setSendingGift] = useState(false);

  const theme = HOME_THEME_MAP.get(roomTheme) || HOME_THEMES[0];
  const ownedSet = useMemo(() => new Set(ownedCosmetics), [ownedCosmetics]);

  const isAurora = theme.id === 'ice_palace';
  const isSunset = theme.id === 'dojo_warm';
  const isNight = theme.id === 'starry_loft';

  // Live per-item inventory quantities: owned copies minus copies currently placed in the cave.
  const placedCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of items) {
      counts.set(p.itemId, (counts.get(p.itemId) || 0) + 1);
    }
    return counts;
  }, [items]);

  const getOwnedQty = (itemId: string): number => {
    const meta = HOME_DECOR_MAP.get(itemId);
    const rawQty = ownedCosmeticQuantities
      ? Math.max(0, Math.floor(Number(ownedCosmeticQuantities[itemId] || 0)))
      : ownedSet.has(itemId)
        ? 1
        : 0;
    if (meta?.freeStarter) return Math.max(1, rawQty);
    return rawQty;
  };

  const getAvailableQty = (itemId: string): number =>
    Math.max(0, getOwnedQty(itemId) - (placedCountMap.get(itemId) || 0));

  const totalOwnedCopies = useMemo(
    () =>
      CATALOG_FURNITURE_ITEMS.reduce((sum, item) => sum + getOwnedQty(item.id), 0),
    [ownedCosmeticQuantities, ownedSet],
  );

  // STRICT AVAILABLE-ONLY INVENTORY: players only see furniture with at least 1 unplaced copy left.
  const availableFurniture = useMemo(
    () =>
      HOME_DECOR_ITEMS.filter(
        (item) =>
          getAvailableQty(item.id) > 0 &&
          (!item.legacy || items.some((p) => p.itemId === item.id)),
      ),
    [ownedCosmeticQuantities, ownedSet, placedCountMap, items],
  );

  const totalAvailableCopies = useMemo(
    () => availableFurniture.reduce((sum, item) => sum + getAvailableQty(item.id), 0),
    [availableFurniture, ownedCosmeticQuantities, ownedSet, placedCountMap],
  );

  const ownedCategoryIds = useMemo(() => {
    const s = new Set<FurnitureCategory>();
    for (const item of availableFurniture) s.add(item.category);
    return s;
  }, [availableFurniture]);

  useEffect(() => {
    if (invCategory !== 'all' && !ownedCategoryIds.has(invCategory)) {
      setInvCategory('all');
    }
  }, [invCategory, ownedCategoryIds]);

  const filteredOwnedFurniture = useMemo(() => {
    if (invCategory === 'all') return availableFurniture;
    return availableFurniture.filter((item) => item.category === invCategory);
  }, [availableFurniture, invCategory]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const matched = CATALOG_FURNITURE_ITEMS.filter((item) => {
      const effectiveCat = resolveItemCategory(item.id, item.category, furnitureLayout);
      if (catalogCategory !== 'all' && effectiveCat !== catalogCategory) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return orderItemsByIds(matched, furnitureLayout.itemOrderByCategory[catalogCategory]);
  }, [catalogCategory, catalogSearch, furnitureLayout]);

  const useFurniturePagination = useMemo(() => {
    const explicitPages = furnitureLayout.pageCountByCategory[catalogCategory] || 1;
    const hasAssignments = Object.keys(furnitureLayout.pageAssignments[catalogCategory] || {}).length > 0;
    return !catalogSearch.trim() && (explicitPages > 1 || hasAssignments);
  }, [furnitureLayout, catalogCategory, catalogSearch]);

  const furniturePages = useMemo(
    () =>
      buildCatalogPages(
        filteredCatalog,
        furnitureLayout,
        catalogCategory,
        furnitureLayout.itemsPerPage || FURNITURE_ITEMS_PER_PAGE,
      ),
    [filteredCatalog, furnitureLayout, catalogCategory],
  );
  const safeFurniturePage = Math.min(catalogPage, Math.max(0, furniturePages.length - 1));
  const displayedCatalogItems = useFurniturePagination
    ? furniturePages[safeFurniturePage] || []
    : filteredCatalog;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editing || !draggingUid || !stageRef.current) return;
    const draggedPlaced = items.find((it) => it.uid === draggingUid);
    if (!draggedPlaced) return;
    const meta = HOME_DECOR_MAP.get(draggedPlaced.itemId);
    if (!meta) return;
    const rect = stageRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const next = clampFurniturePos(meta, rawX, rawY);
    onChangeDraft(
      roomTheme,
      items.map((it) => (it.uid === draggingUid ? { ...it, x: next.x, y: next.y } : it)),
    );
  };

  const handleAddDecor = (item: HomeDecorItem) => {
    if (getAvailableQty(item.id) <= 0 || items.length >= 30) return;
    const defaultY = item.isWallItem ? 44 : item.isRug ? 70 : 65 + (Math.random() * 8 - 4);
    const defaultX = 34 + Math.random() * 32;
    const clamped = clampFurniturePos(item, defaultX, defaultY);
    const newItem: PlacedHomeItem = {
      uid: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId: item.id,
      x: clamped.x,
      y: clamped.y,
    };
    onChangeDraft(roomTheme, [...items, newItem]);
  };

  const handleRemoveDecor = (uid: string) => {
    onChangeDraft(
      roomTheme,
      items.filter((it) => it.uid !== uid),
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await onSaveHome(roomTheme, items);
      if (ok !== false) {
        onToggleEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBuy = async (itemId: string) => {
    setBuyingId(itemId);
    try {
      await onBuyCosmetic(itemId);
    } finally {
      setBuyingId(null);
    }
  };

  const handleSendGift = async () => {
    if (!giftItem || !giftFriendUid || !onGiftFurniture) return;
    setSendingGift(true);
    try {
      await onGiftFurniture(giftItem.id, giftFriendUid);
      setGiftItem(null);
      setGiftFriendUid('');
    } finally {
      setSendingGift(false);
    }
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerUp={() => setDraggingUid(null)}
      onPointerLeave={() => setDraggingUid(null)}
      className="absolute inset-0 overflow-hidden select-none"
    >
      {/* Isolated cave scene stacking context: keeps background + all placed furniture strictly below UI panels/modals */}
      <div className="absolute inset-0 z-0 isolate">
        {/* 1. EXACT UPLOADED SNOWY BACKGROUND (full-bleed behind the cave) */}
        <img
          src={HOME_BACKGROUND_IMAGE}
          alt={`הרקע המושלג של ${ownerUsername}`}
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none z-0"
        />

        {/* Optional subtle atmosphere overlay ONLY when a non-default theme is selected */}
        {theme.id !== 'cabin_wood' && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-35 transition-all duration-300 z-[1]"
            style={{
              background: isAurora
                ? 'linear-gradient(180deg, rgba(8,145,178,0.55) 0%, rgba(16,185,129,0.28) 55%, rgba(15,23,42,0.45) 100%)'
                : isSunset
                  ? 'linear-gradient(180deg, rgba(244,114,182,0.48) 0%, rgba(251,146,60,0.34) 60%, rgba(124,45,18,0.38) 100%)'
                  : 'linear-gradient(180deg, rgba(15,23,42,0.68) 0%, rgba(49,46,129,0.45) 55%, rgba(15,23,42,0.58) 100%)',
            }}
          />
        )}

        {/* 2. Soft Ground Contact Shadow Under the Cave */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 -translate-x-1/2 bottom-[10%] w-[min(86vw,1000px)] h-[14%] rounded-[50%] bg-[#172554]/35 blur-xl pointer-events-none z-[4]"
        />

        {/* 3. EXACT UPLOADED CRYSTAL CAVE LAYERED ON TOP OF THE SNOWY BACKGROUND */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[6%] bottom-[10%] w-[min(94vw,1120px)] max-w-[1120px] flex items-end justify-center pointer-events-none z-[5]">
          <img
            src={CAVE_HOME_IMAGE}
            alt={`המערה של ${ownerUsername}`}
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain drop-shadow-[0_18px_30px_rgba(15,23,42,0.38)]"
          />
        </div>

        {/* 3b. Gentle ambient falling snow inside the cave (in front of background/cave art, behind furniture, pets, and UI) */}
        {!reduceMotion && <SnowfallOverlay zClassName="z-[8]" variant="cave" />}

        {/* 4. Placed Furniture Items inside the cave (relative Y-sorting contained inside this z-0 isolate layer) */}
        {items.map((placed) => {
          const meta = HOME_DECOR_MAP.get(placed.itemId);
          if (!meta) return null;
          const isRug = Boolean(meta.isRug || meta.kind === 'rug');
          const isWall = Boolean(meta.isWallItem);
          const isDragging = draggingUid === placed.uid;
          const baseZ = isRug ? 12 : isWall ? 16 : 20 + Math.round(placed.y);
          const zIndex = isDragging ? baseZ + 100 : baseZ;
          return (
            <div
              key={placed.uid}
              onPointerDown={(e) => {
                if (!editing) return;
                e.stopPropagation();
                setDraggingUid(placed.uid);
              }}
              style={{
                left: `${placed.x}%`,
                top: `${placed.y}%`,
                width: `clamp(${Math.round(meta.widthPx * 0.56)}px, ${((meta.widthPx / 1280) * 100).toFixed(2)}vw, ${meta.widthPx}px)`,
                transform: 'translate(-50%, -50%)',
                zIndex,
              }}
              className={`absolute ${
                editing
                  ? 'cursor-grab active:cursor-grabbing ring-2 ring-dashed ring-amber-300 rounded-2xl p-1 bg-cyan-400/15 hover:bg-cyan-300/25'
                  : 'pointer-events-none'
              }`}
            >
              <img
                src={meta.image}
                alt={meta.name}
                draggable={false}
                referrerPolicy="no-referrer"
                className={`w-full h-auto block pointer-events-none ${
                  isRug ? 'drop-shadow-[0_3px_4px_rgba(15,23,42,0.22)]' : 'drop-shadow-[0_8px_10px_rgba(15,23,42,0.34)]'
                }`}
              />
              {editing && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveDecor(placed.uid);
                  }}
                  aria-label={`הסר ${meta.name}`}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white border-2 border-white shadow flex items-center justify-center hover:bg-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {/* 5. Wandering Home Pets (contained inside z-0 isolate cave layer so UI panels always stay above) */}
        {ownerPets.map((pet) => {
          const w = wanderMap[pet.id] || {
            x: Math.max(26, Math.min(74, pet.homeX || 50)),
            y: Math.max(60, Math.min(76, pet.homeY || 68)),
            facing: 'right' as const,
            moving: false,
          };
          const petZ = 22 + Math.round(w.y);
          return (
            <button
              key={pet.id}
              type="button"
              onClick={(e) => {
                if (editing) return;
                e.stopPropagation();
                onClickPet?.(pet);
              }}
              aria-label={`חיית מחמד ${pet.customName}`}
              style={{
                left: `${w.x}%`,
                top: `${w.y}%`,
                transform: 'translate(-50%, -95%)',
                zIndex: petZ,
                transition: 'left 2.8s cubic-bezier(0.35, 0.05, 0.25, 1), top 2.8s cubic-bezier(0.35, 0.05, 0.25, 1)',
              }}
              className={`absolute focus:outline-none ${
                editing ? 'pointer-events-none opacity-60' : 'cursor-pointer hover:scale-105'
              }`}
            >
              <PetSprite
                name={pet.customName}
                imageUrl={pet.imageUrl}
                moveStyle={pet.moveStyle}
                facing={w.facing}
                isMoving={w.moving}
                size="sm"
                fedAt={petFedMap[pet.id] || 0}
              />
            </button>
          );
        })}
      </div>

      {/* Portaled Cave UI & Modals so they sit cleanly above the isolated world stage & players/pets */}
      {typeof document !== 'undefined' && createPortal(
        <>
          {/* 3. House Owner Title Banner */}
          {!hideFloatingControls && (
            <div
              dir="rtl"
              className="fixed top-16 left-1/2 -translate-x-1/2 z-[25] inline-flex items-center gap-2 rounded-full bg-slate-950/78 backdrop-blur-md text-white border-2 border-cyan-300/75 shadow-xl px-4 py-1 text-xs sm:text-sm font-black whitespace-nowrap"
            >
              <span>המערה של {ownerUsername}</span>
            </div>
          )}

          {/* 4. Bottom-Right Custom Artwork Action Controls (Edit Cave, Furniture Catalog) */}
          {!hideFloatingControls && isOwner && !editing && (
            <div
              dir="rtl"
              className="fixed bottom-[204px] md:bottom-[76px] lg:bottom-4 right-3 sm:right-4 z-[32] flex flex-col items-center gap-2 sm:gap-2.5"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDrawerTab('inventory');
                  setPanelHidden(false);
                  onToggleEditing(true);
                }}
                aria-label="עצב את המערה"
                title="עצב את המערה"
                className="group relative shrink-0 inline-flex items-center justify-center p-0 bg-transparent border-0 rounded-2xl cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <img
                  src="/assets/aistudio/image_a11dd846.png"
                  alt="עצב את המערה"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-[76px] md:h-[88px] lg:h-[96px] w-auto object-contain pointer-events-none drop-shadow-[0_6px_12px_rgba(15,23,42,0.5)] transition-all duration-150 group-hover:drop-shadow-[0_8px_16px_rgba(251,191,36,0.5)] group-active:drop-shadow-[0_2px_4px_rgba(15,23,42,0.45)]"
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCatalogOpen(true);
                }}
                aria-label="קטלוג רהיטים"
                title="קטלוג רהיטים"
                className="group relative shrink-0 inline-flex items-center justify-center p-0 bg-transparent border-0 rounded-2xl cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <img
                  src="/assets/aistudio/image_99418382.png"
                  alt="קטלוג רהיטים"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-[76px] md:h-[88px] lg:h-[96px] w-auto object-contain pointer-events-none drop-shadow-[0_6px_12px_rgba(15,23,42,0.5)] transition-all duration-150 group-hover:drop-shadow-[0_8px_16px_rgba(251,191,36,0.45)] group-active:drop-shadow-[0_2px_4px_rgba(15,23,42,0.45)]"
                />
              </button>
            </div>
          )}

      {/* 5. Owner Editing Drawer — STRICTLY OWNED-ONLY FURNITURE INVENTORY */}
      {isOwner && editing && !catalogOpen && (
        <div dir="rtl" className="fixed bottom-20 inset-x-0 z-[35] flex justify-center px-3 pointer-events-none">
          {panelHidden ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPanelHidden(false);
              }}
              aria-label="הצג לוח רהיטים"
              className="pointer-events-auto gz-pop-in inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white text-slate-900 border-2 border-cyan-400 shadow-2xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Eye className="w-4 h-4 text-cyan-600" aria-hidden="true" />
              הצג לוח רהיטים
            </button>
          ) : (
            <div
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto gz-pop-in w-[min(95vw,820px)] rounded-3xl bg-white/95 backdrop-blur-md text-slate-900 border-2 border-cyan-400 shadow-2xl p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('inventory')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      drawerTab === 'inventory'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    הרהיטים שלי ({totalAvailableCopies}) · במערה ({items.length}/30)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('themes')}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      drawerTab === 'themes' ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    אווירה
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogOpen(true)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    קטלוג רהיטים
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPanelHidden(true)}
                    aria-label="הסתר לוח רהיטים"
                    title="הסתר לוח רהיטים"
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                    הסתר
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white px-4 py-1.5 text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {saving ? 'שומר...' : 'שמור מערה'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPanelHidden(false);
                      onToggleEditing(false);
                    }}
                    aria-label="סגור מצב עריכה"
                    className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

          {drawerTab === 'inventory' ? (
            <>
              {availableFurniture.length === 0 ? (
                <div className="mt-3 py-6 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center flex flex-col items-center gap-2.5">
                  <ShoppingBag className="w-8 h-8 text-cyan-600" aria-hidden="true" />
                  <p className="text-sm font-extrabold text-slate-800">
                    {totalOwnedCopies === 0
                      ? 'עדיין אין לך רהיטים במלאי האישי'
                      : 'הצבת את כל הרהיטים שבמלאי שלך'}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md">
                    {totalOwnedCopies === 0
                      ? 'במלאי העריכה מוצגים רק רהיטים שרכשת בקטלוג או שקיבלת במתנה מחברים.'
                      : 'כדי להציב עותקים נוספים, הסר רהיט מהמערה כדי להחזירו למלאי או רכוש עוד בקטלוג.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCatalogOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-extrabold cursor-pointer shadow"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    פתח את קטלוג הרהיטים
                  </button>
                </div>
              ) : (
                <>
                  {/* Category filter chips for available items only */}
                  <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                    {FURNITURE_CATEGORIES.filter((c) => c.id === 'all' || ownedCategoryIds.has(c.id)).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setInvCategory(cat.id)}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          invCategory === cat.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2.5 flex gap-2.5 overflow-x-auto pb-1">
                    {filteredOwnedFurniture.map((item) => {
                      const availableQty = getAvailableQty(item.id);
                      return (
                        <div
                          key={item.id}
                          className="relative shrink-0 w-32 rounded-2xl bg-slate-50 border border-slate-200 p-2 flex flex-col items-center gap-1.5 text-center"
                        >
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-black font-num border leading-none ${
                              availableQty > 1
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : 'bg-sky-100 text-sky-800 border-sky-200'
                            }`}
                            title={`נותרו ${availableQty} עותקים פנויים`}
                          >
                            פנוי: {availableQty}
                          </span>
                          <div className="h-14 w-full flex items-center justify-center pt-2">
                            <img
                              src={item.image}
                              alt={item.name}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className="max-h-14 max-w-[100px] w-auto h-auto object-contain"
                            />
                          </div>
                          <span className="text-[11px] font-bold text-slate-800 leading-tight line-clamp-2 min-h-[28px]">
                            {item.name}
                          </span>
                          <button
                            type="button"
                            disabled={items.length >= 30 || availableQty <= 0}
                            onClick={() => handleAddDecor(item)}
                            className="w-full inline-flex items-center justify-center gap-1 rounded-full bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white py-1 text-[11px] font-extrabold cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            הנח במערה
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {HOME_THEMES.map((t) => {
                const owned = t.freeStarter || ownedSet.has(t.id);
                const selected = roomTheme === t.id;
                const canAfford = coins >= t.priceCoins;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border-2 p-2.5 flex flex-col gap-2 ${
                      selected ? 'border-cyan-500 bg-cyan-50' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="h-12 rounded-xl overflow-hidden border border-black/10 flex flex-col">
                      <div className="flex-1" style={{ background: `linear-gradient(180deg, ${t.wallTop}, ${t.wallBottom})` }} />
                      <div className="h-1.5" style={{ backgroundColor: t.trim }} />
                      <div className="h-4" style={{ background: `linear-gradient(180deg, ${t.floorTop}, ${t.floorBottom})` }} />
                    </div>
                    <span className="text-xs font-extrabold text-slate-800 text-center">{t.name}</span>
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onChangeDraft(t.id, items)}
                        className={`w-full inline-flex items-center justify-center gap-1 rounded-full py-1 text-[11px] font-extrabold cursor-pointer ${
                          selected ? 'bg-emerald-600 text-white' : 'bg-sky-600 hover:bg-sky-700 text-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                        {selected ? 'נבחר' : 'בחר אווירה'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford || buyingId === t.id}
                        onClick={() => void handleBuy(t.id)}
                        className="w-full inline-flex items-center justify-center gap-1 rounded-full bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 disabled:text-slate-500 text-slate-950 py-1 text-[11px] font-extrabold cursor-pointer"
                      >
                        <GameCoinIcon className="w-3.5 h-3.5" />
                        <span className="font-num">{t.priceCoins}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
            </div>
          )}
        </div>
      )}

      {/* 6. FURNITURE SHOPPING CATALOG MODAL (inside the cave house) */}
      {isOwner && catalogOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setCatalogOpen(false);
          }}
          className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          dir="rtl"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] rounded-3xl bg-white text-slate-900 border-2 border-cyan-400 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-l from-cyan-600 via-sky-600 to-blue-700 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black leading-tight">קטלוג רהיטי המערה</h2>
                  <p className="text-xs text-sky-100 font-semibold">
                    {CATALOG_FURNITURE_ITEMS.length} רהיטים מקוריים · במלאי שלך: {totalOwnedCopies} עותקים
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-slate-950 px-3.5 py-1.5 text-sm font-black shadow">
                  <GameCoinIcon className="w-5 h-5" />
                  <span className="font-num">{coins.toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCatalogOpen(false)}
                  aria-label="סגור קטלוג רהיטים"
                  className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Search & Categories */}
            <div className="px-5 pt-3.5 pb-2.5 border-b border-slate-200 bg-slate-50 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="חפש רהיט לפי שם..."
                  className="w-full rounded-full bg-white border border-slate-300 pr-10 pl-4 py-2 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {orderedFurnitureCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCatalogCategory(cat.id);
                      setCatalogPage(0);
                    }}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      catalogCategory === cat.id
                        ? 'bg-sky-600 text-white shadow'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid of ALL Furniture Items */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-100/80">
              {filteredCatalog.length === 0 ? (
                <div className="py-12 text-center text-slate-500 font-bold">
                  לא נמצאו רהיטים התואמים לחיפוש שלך.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {displayedCatalogItems.map((item) => {
                    const ownedQty = getOwnedQty(item.id);
                    const availableQty = getAvailableQty(item.id);
                    const owned = ownedQty > 0;
                    const canAfford = coins >= item.priceCoins;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl bg-white border-2 p-3 flex flex-col gap-2 shadow-sm transition-shadow hover:shadow-md ${
                          owned ? 'border-emerald-300' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${RARITY_STYLES[item.rarity]}`}>
                            {RARITY_LABELS[item.rarity]}
                          </span>
                          {owned && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700 font-num">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              במלאי: {ownedQty}
                            </span>
                          )}
                        </div>

                        <div className="h-24 rounded-xl bg-slate-50 flex items-center justify-center p-2">
                          <img
                            src={item.image}
                            alt={item.name}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            className="max-h-20 max-w-full w-auto h-auto object-contain drop-shadow-sm"
                          />
                        </div>

                        <div className="text-center font-extrabold text-xs text-slate-800 leading-tight min-h-[32px] flex flex-col items-center justify-center gap-0.5">
                          <span>{item.name}</span>
                          {owned && (
                            <span
                              className={`text-[10px] font-bold font-num ${
                                availableQty > 0 ? 'text-sky-700' : 'text-slate-400'
                              }`}
                            >
                              {availableQty > 0 ? `פנוי להצבה: ${availableQty}` : 'כל העותקים מוצבים במערה'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-center gap-1 text-xs font-black text-amber-700">
                          <GameCoinIcon className="w-4 h-4" />
                          <span className="font-num">{item.priceCoins}</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 mt-auto">
                          <button
                            type="button"
                            disabled={!canAfford || buyingId === item.id}
                            onClick={() => void handleBuy(item.id)}
                            className="flex-1 min-w-[78px] inline-flex items-center justify-center gap-1 rounded-full bg-amber-400 hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-slate-950 py-1.5 px-2 text-xs font-extrabold cursor-pointer transition-colors"
                          >
                            {buyingId === item.id
                              ? 'רוכש...'
                              : canAfford
                                ? owned
                                  ? 'רכוש עוד'
                                  : 'רכוש'
                                : 'חסרים מטבעות'}
                          </button>

                          {owned && availableQty > 0 && items.length < 30 && (
                            <button
                              type="button"
                              onClick={() => {
                                handleAddDecor(item);
                                setCatalogOpen(false);
                                setPanelHidden(false);
                                setDrawerTab('inventory');
                                onToggleEditing(true);
                              }}
                              className="inline-flex items-center justify-center gap-0.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white py-1.5 px-2.5 text-xs font-extrabold cursor-pointer transition-colors"
                              title="הנח עותק פנוי במערה"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              הנח
                            </button>
                          )}

                          {onGiftFurniture && friends.length > 0 && (
                            <button
                              type="button"
                              title="שלח במתנה לחבר"
                              aria-label={`שלח ${item.name} במתנה לחבר`}
                              disabled={!canAfford}
                              onClick={() => {
                                setGiftItem(item);
                                setGiftFriendUid(friends[0]?.uid || '');
                              }}
                              className="w-8 h-8 shrink-0 rounded-full bg-pink-100 hover:bg-pink-200 disabled:bg-slate-100 disabled:text-slate-400 text-pink-700 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Gift className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {useFurniturePagination && furniturePages.length > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safeFurniturePage === 0}
                    onClick={() => setCatalogPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 rounded-full bg-white border border-slate-300 text-xs font-extrabold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    הקודם
                  </button>
                  {furniturePages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCatalogPage(idx)}
                      className={`w-8 h-8 rounded-full text-xs font-black cursor-pointer transition ${
                        idx === safeFurniturePage
                          ? 'bg-sky-600 text-white shadow'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safeFurniturePage >= furniturePages.length - 1}
                    onClick={() => setCatalogPage((p) => Math.min(furniturePages.length - 1, p + 1))}
                    className="px-3 py-1.5 rounded-full bg-white border border-slate-300 text-xs font-extrabold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    הבא
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. Gift Furniture Modal */}
      {giftItem && onGiftFurniture && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setGiftItem(null);
          }}
          className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white text-slate-900 border-2 border-pink-400 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Gift className="w-5 h-5 text-pink-600" aria-hidden="true" />
                שלח רהיט במתנה
              </h3>
              <button
                type="button"
                onClick={() => setGiftItem(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <img
                src={giftItem.image}
                alt={giftItem.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-contain"
              />
              <div>
                <div className="font-extrabold text-sm text-slate-900">{giftItem.name}</div>
                <div className="inline-flex items-center gap-1 text-xs font-black text-amber-700 mt-0.5">
                  <GameCoinIcon className="w-4 h-4" />
                  <span className="font-num">{giftItem.priceCoins} מטבעות</span>
                </div>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-extrabold text-slate-700">בחר חבר שיקבל את הרהיט:</span>
              <select
                value={giftFriendUid}
                onChange={(e) => setGiftFriendUid(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-pink-500"
              >
                {friends.map((f) => (
                  <option key={f.uid} value={f.uid}>
                    {f.username}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={sendingGift || !giftFriendUid || coins < giftItem.priceCoins}
                onClick={() => void handleSendGift()}
                className="flex-1 rounded-full bg-pink-600 hover:bg-pink-700 disabled:bg-slate-300 text-white py-2 text-xs font-extrabold cursor-pointer"
              >
                {sendingGift ? 'שולח...' : 'שלח במתנה'}
              </button>
              <button
                type="button"
                onClick={() => setGiftItem(null)}
                className="px-4 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 py-2 text-xs font-extrabold cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}
        </>,
        document.getElementById('gz-game-frame') || document.body,
      )}
    </div>
  );
}
