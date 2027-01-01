import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Gift,
  Home,
  MessageCircle,
  PawPrint,
  Repeat2,
  ShieldCheck,
  Swords,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BASE_ROOMS,
  COSMETIC_ITEMS,
  COSMETIC_MAP,
  COSMETIC_RARITY_META,
  type AvatarSlot,
  type CosmeticItem,
} from '../data/worldCatalog';
import { api } from '../lib/api';
import {
  hitTestAvatarClothing,
  preloadAvatarHitImages,
  setAvatarClothingHoverHighlight,
  type ClothingHitResult,
} from '../lib/avatarHitTest';
import { useCosmeticCatalogVersion } from '../lib/clothingTransforms';
import { getCategoriesForTab } from '../lib/itemCategories';
import { useItemCategories } from '../lib/itemCategoriesStore';
import {
  WARDROBE_TABS,
  getWardrobeTabMeta,
  itemEffectiveCategoryId,
  type WardrobeTabId,
} from '../lib/wardrobeTabs';
import type { ActivePetPresence, Friendship, PublicProfile, WorldPlayerPresence } from '../types';
import { FashionItemIcon } from './FashionItemIcon';
import { GameCoinIcon } from './GameCoinIcon';
import { PetSprite } from './PetSprite';
import { WardrobeTabIcon } from './WardrobeTabIcon';
import { WorldAvatar } from './WorldAvatar';
import { DojoBeltGraphic } from './CardJitsuBeltVisual';
import { BELT_MAP, type CardJitsuBeltId } from '../game/cardJitsu/rules';

export const OTHER_PLAYER_CARD_FRAME_SRC = '/assets/aistudio/image_a5333566.png';

/**
 * Exact pixel-measured percentages from the user's attached card frame
 * /public/assets/aistudio/image_a5333566.png (1062 x 1278).
 * Opaque card bounds: left=7.06%, right_margin=8.85%, top=1.72%, bottom_margin=2.66%.
 */
const FRAME_REGIONS = {
  nameplate: { left: '19.68%', top: '8.69%', width: '52.26%', height: '9.70%' },
  closeBtn: { left: '74.86%', top: '7.04%', width: '12.24%', height: '10.33%' },
  portraitWindow: { left: '10.55%', top: '21.44%', width: '78.34%', height: '61.27%' },
  bottomMain: { left: '13.94%', top: '86.54%', width: '57.16%', height: '7.75%' },
  bottomSquare: { left: '74.86%', top: '86.31%', width: '11.02%', height: '7.75%' },
} as const;

const ROOM_NAME_LOOKUP: Record<string, string> = Object.fromEntries(
  BASE_ROOMS.map((r) => [r.id, r.name]),
);

function getRoomLabel(roomId?: string): string | null {
  if (!roomId) return null;
  if (roomId.startsWith('home_')) return 'במערה';
  return ROOM_NAME_LOOKUP[roomId] || null;
}

function useCardBreakpoints(): { isSm: boolean; isLg: boolean } {
  const [bp, setBp] = useState(() =>
    typeof window !== 'undefined'
      ? { isSm: window.innerWidth >= 640, isLg: window.innerWidth >= 1024 }
      : { isSm: true, isLg: true },
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mqSm = window.matchMedia('(min-width: 640px)');
    const mqLg = window.matchMedia('(min-width: 1024px)');
    const update = () => setBp({ isSm: mqSm.matches, isLg: mqLg.matches });
    update();
    mqSm.addEventListener('change', update);
    mqLg.addEventListener('change', update);
    return () => {
      mqSm.removeEventListener('change', update);
      mqLg.removeEventListener('change', update);
    };
  }, []);
  return bp;
}

type EquipPatch = {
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
};

type ClothingSlotKey =
  | 'avatarHat'
  | 'avatarOutfit'
  | 'avatarShirt'
  | 'avatarPants'
  | 'avatarShoes'
  | 'avatarGlasses'
  | 'avatarCostume'
  | 'avatarAccessory';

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

const SLOT_TO_PRESENCE_KEY: Record<AvatarSlot, ClothingSlotKey> = {
  species: 'avatarShirt',
  color: 'avatarShirt',
  eyeColor: 'avatarShirt',
  eyes: 'avatarShirt',
  expression: 'avatarShirt',
  hat: 'avatarHat',
  outfit: 'avatarOutfit',
  shirt: 'avatarShirt',
  pants: 'avatarPants',
  shoes: 'avatarShoes',
  glasses: 'avatarGlasses',
  costume: 'avatarCostume',
  accessory: 'avatarAccessory',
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

const WARDROBE_PAGE_SIZE = 16; // 4 x 4 game equipment slots

function itemMatchesWardrobeTab(
  item: CosmeticItem,
  tab: WardrobeTabId,
  categoryTabMap: Map<string, string>,
): boolean {
  if (!CLOTHING_SLOTS.includes(item.slot) || item.id.endsWith('_none')) return false;
  // Resolve item's main tab from its category (explicit or built-in slot) so moving a category
  // moves every item inside it to the new tab with zero duplication across tabs.
  if (item.categoryId !== '') {
    const mappedTab = categoryTabMap.get(itemEffectiveCategoryId(item));
    if (mappedTab) {
      return mappedTab === tab;
    }
  }
  switch (tab) {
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
        item.source === 'secret' ||
        item.source === 'event'
      );
  }
}

export interface OtherPlayerCardModalProps {
  player: WorldPlayerPresence;
  currentUserUid: string;
  currentUserCoins?: number;
  friendship?: Friendship | null;
  isBlocked?: boolean;
  isOnline?: boolean;
  ownedCosmetics?: string[];
  seenCosmetics?: string[];
  onEquipAvatar?: (patch: EquipPatch) => Promise<void>;
  onClose: () => void;
  onAddFriend: (username: string) => void | Promise<void>;
  onRespondFriend?: (friendship: Friendship, accept: boolean) => void | Promise<void>;
  onRemoveFriend?: (friendshipId: string) => void | Promise<void>;
  onBlockUser?: (uid: string, username: string) => void | Promise<void>;
  onUnblockUser?: (uid: string) => void | Promise<void>;
  onViewProfile?: (uid: string) => void;
  onVisitCave: (uid: string) => void;
  onOpenTrade: (uid: string, username: string) => void;
  onOpenDM: (uid: string, username: string) => void;
  onOpenGift?: (uid: string, username: string) => void;
  onChallengePlayer: (uid: string) => void;
}

export function OtherPlayerCardModal({
  player,
  currentUserUid,
  currentUserCoins,
  friendship = null,
  isBlocked = false,
  isOnline = true,
  ownedCosmetics = [],
  seenCosmetics = [],
  onEquipAvatar,
  onClose,
  onAddFriend,
  onRespondFriend,
  onRemoveFriend,
  onBlockUser,
  onUnblockUser,
  onViewProfile,
  onVisitCave,
  onOpenTrade,
  onOpenDM,
  onOpenGift,
  onChallengePlayer,
}: OtherPlayerCardModalProps) {
  const isSelf = player.uid === currentUserUid;
  const showWardrobeDrawer = isSelf && Boolean(onEquipAvatar);
  const { isSm, isLg } = useCardBreakpoints();

  // Exact proportional desktop geometry matching image_a5333566.png (1062 x 1278)
  // right_margin = 8.85%, bottom_margin = 2.66%
  const desk = isLg
    ? {
        cardW: 492,
        rightMargin: 44, // 492 * 0.0885 = 43.5px
        bottomMargin: 16, // 592 * 0.0266 = 15.7px
        drawerW: 456,
        casingH: 500,
        handleH: 108,
        handleW: 44,
        handleBottom: 212,
        openShift: -224,
        closedShift: -16,
      }
    : {
        cardW: 404,
        rightMargin: 36, // 404 * 0.0885 = 35.75px
        bottomMargin: 13, // 486 * 0.0266 = 12.9px
        drawerW: 382,
        casingH: 416,
        handleH: 94,
        handleW: 40,
        handleBottom: 174,
        openShift: -186,
        closedShift: -14,
      };

  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [dojoInfo, setDojoInfo] = useState<{ beltId: CardJitsuBeltId; isNinja: boolean; dojoWins: number } | null>(null);
  const [localRequested, setLocalRequested] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Pull-out wardrobe drawer state
  const [drawerOpen, setDrawerOpen] = useState(true);
  const catalogVersion = useCosmeticCatalogVersion();
  const itemCategories = useItemCategories();
  const [activeTab, setActiveTab] = useState<WardrobeTabId>('shirts');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [page, setPage] = useState(0);
  const [inspectedItem, setInspectedItem] = useState<CosmeticItem | null>(null);
  const [lastPopId, setLastPopId] = useState<string | null>(null);
  const [optimisticPatch, setOptimisticPatch] = useState<Partial<Record<ClothingSlotKey, string>>>({});
  const [localSeen, setLocalSeen] = useState<Set<string>>(() => new Set(seenCosmetics));
  const [hoveredClothing, setHoveredClothing] = useState<ClothingHitResult | null>(null);
  const slotSeqRef = useRef<Partial<Record<ClothingSlotKey, number>>>({});
  const hoveredIdRef = useRef<string | null>(null);
  const cardModalRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLocalSeen(new Set(seenCosmetics));
  }, [seenCosmetics]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setPublicProfile(null);
    setDojoInfo(null);
    setLocalRequested(false);
    setConfirmRemove(false);
    setConfirmBlock(false);
    setOptimisticPatch({});
    setDrawerOpen(true);
    void api
      .playerCollection(player.uid)
      .then((res) => {
        if (!active) return;
        setPublicProfile(res.profile);
        if (res.dojoInfo) setDojoInfo(res.dojoInfo);
      })
      .catch(() => {
        // Live presence fields stay visible if fetch fails
      });
    return () => {
      active = false;
    };
  }, [player.uid]);

  const ownedSet = useMemo(() => new Set(ownedCosmetics), [ownedCosmetics]);

  const liveSelfAppearance = useMemo(
    () => ({
      avatarHat: optimisticPatch.avatarHat ?? player.avatarHat ?? 'hat_none',
      avatarOutfit: optimisticPatch.avatarOutfit ?? player.avatarOutfit ?? 'outfit_none',
      avatarShirt: optimisticPatch.avatarShirt ?? player.avatarShirt ?? 'shirt_none',
      avatarPants: optimisticPatch.avatarPants ?? player.avatarPants ?? 'pants_none',
      avatarShoes: optimisticPatch.avatarShoes ?? player.avatarShoes ?? 'shoes_none',
      avatarGlasses: optimisticPatch.avatarGlasses ?? player.avatarGlasses ?? 'glasses_none',
      avatarCostume: optimisticPatch.avatarCostume ?? player.avatarCostume ?? 'costume_none',
      avatarAccessory: optimisticPatch.avatarAccessory ?? player.avatarAccessory ?? 'acc_none',
    }),
    [
      optimisticPatch,
      player.avatarHat,
      player.avatarOutfit,
      player.avatarShirt,
      player.avatarPants,
      player.avatarShoes,
      player.avatarGlasses,
      player.avatarCostume,
      player.avatarAccessory,
    ],
  );

  // Preload alpha masks for exact direct-click hit-testing on the self player card only
  useEffect(() => {
    if (!showWardrobeDrawer || !cardModalRootRef.current) return;
    cardModalRootRef.current
      .querySelectorAll<HTMLElement>('[data-self-avatar-root="true"]')
      .forEach((root) => preloadAvatarHitImages(root));
  }, [showWardrobeDrawer, liveSelfAppearance, player.avatarSpecies]);

  // Clear hover indicator when player changes or closes wardrobe card
  useEffect(() => {
    hoveredIdRef.current = null;
    setHoveredClothing(null);
  }, [player.uid, showWardrobeDrawer]);

  const isOwnedItem = (item: CosmeticItem) => Boolean(item.freeStarter || ownedSet.has(item.id));
  const isNewItem = (item: CosmeticItem) =>
    ownedSet.has(item.id) && !item.freeStarter && !localSeen.has(item.id);

  const categoryTabMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of itemCategories) {
      map.set(c.id, c.parentTab);
    }
    return map;
  }, [itemCategories]);

  const activeTabCategories = useMemo(
    () => getCategoriesForTab(itemCategories, activeTab),
    [itemCategories, activeTab],
  );

  // Reset sub-category filter if the selected category no longer belongs to this tab (e.g., deleted/moved in Admin).
  useEffect(() => {
    if (
      activeCategoryId !== 'all' &&
      !activeTabCategories.some((c) => c.id === activeCategoryId)
    ) {
      setActiveCategoryId('all');
      setPage(0);
    }
  }, [activeCategoryId, activeTabCategories]);

  const allTabItems = useMemo(() => {
    if (!showWardrobeDrawer) return [];
    return COSMETIC_ITEMS.filter((item) => {
      if (!itemMatchesWardrobeTab(item, activeTab, categoryTabMap)) return false;
      return Boolean(item.freeStarter || ownedSet.has(item.id));
    }).sort((a, b) => {
      const aNew = isNewItem(a) ? 1 : 0;
      const bNew = isNewItem(b) ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      const rarityDiff = COSMETIC_RARITY_META[b.rarity].rank - COSMETIC_RARITY_META[a.rarity].rank;
      if (rarityDiff !== 0) return rarityDiff;
      return a.name.localeCompare(b.name, 'he');
    });
  }, [showWardrobeDrawer, activeTab, ownedSet, localSeen, catalogVersion, categoryTabMap]);

  const categoryItemCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of allTabItems) {
      if (item.categoryId === '') continue;
      const effId = itemEffectiveCategoryId(item);
      map.set(effId, (map.get(effId) || 0) + 1);
    }
    return map;
  }, [allTabItems]);

  const tabItems = useMemo(() => {
    if (activeCategoryId === 'all') return allTabItems;
    return allTabItems.filter(
      (item) => item.categoryId !== '' && itemEffectiveCategoryId(item) === activeCategoryId,
    );
  }, [allTabItems, activeCategoryId]);

  const totalPages = Math.max(1, Math.ceil(tabItems.length / WARDROBE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = tabItems.slice(safePage * WARDROBE_PAGE_SIZE, (safePage + 1) * WARDROBE_PAGE_SIZE);

  useEffect(() => {
    if (page >= totalPages) setPage(Math.max(0, totalPages - 1));
  }, [page, totalPages]);

  const markSeen = async (itemId: string) => {
    if (localSeen.has(itemId) || !ownedSet.has(itemId)) return;
    setLocalSeen((prev) => new Set([...prev, itemId]));
    try {
      await api.markCosmeticsSeen([itemId]);
    } catch {
      // silent
    }
  };

  const applySlotPatch = async (slotKey: ClothingSlotKey, nextId: string, itemIdForPop?: string) => {
    if (!onEquipAvatar) return;
    const seq = (slotSeqRef.current[slotKey] || 0) + 1;
    slotSeqRef.current[slotKey] = seq;

    setOptimisticPatch((prev) => ({ ...prev, [slotKey]: nextId }));
    if (itemIdForPop) {
      setLastPopId(itemIdForPop);
      window.setTimeout(() => {
        setLastPopId((curr) => (curr === itemIdForPop ? null : curr));
      }, 250);
    }

    try {
      await onEquipAvatar({ [slotKey]: nextId });
    } finally {
      if (slotSeqRef.current[slotKey] === seq) {
        setOptimisticPatch((prev) => {
          if (!(slotKey in prev)) return prev;
          const copy = { ...prev };
          delete copy[slotKey];
          return copy;
        });
      }
    }
  };

  const handleToggleItem = (item: CosmeticItem) => {
    if (!isOwnedItem(item) || !onEquipAvatar) return;
    setInspectedItem(item);
    void markSeen(item.id);
    const slotKey = SLOT_TO_PRESENCE_KEY[item.slot];
    const isCurrentlyWorn = liveSelfAppearance[slotKey] === item.id;
    const nextId = isCurrentlyWorn ? (NONE_ID_FOR_SLOT[item.slot] || item.id) : item.id;
    void applySlotPatch(slotKey, nextId, item.id);
  };

  const handleRemoveItem = (item: CosmeticItem) => {
    const noneId = NONE_ID_FOR_SLOT[item.slot];
    if (!noneId || !onEquipAvatar) return;
    const slotKey = SLOT_TO_PRESENCE_KEY[item.slot];
    void applySlotPatch(slotKey, noneId, item.id);
  };

  const handleDirectClothingRemove = (hit: ClothingHitResult) => {
    if (!showWardrobeDrawer || !onEquipAvatar) return;
    const noneId = NONE_ID_FOR_SLOT[hit.slot];
    const slotKey = SLOT_TO_PRESENCE_KEY[hit.slot];
    if (!noneId || !slotKey) return;
    if (liveSelfAppearance[slotKey] !== hit.itemId) return;
    const removedMeta = COSMETIC_MAP.get(hit.itemId);
    if (removedMeta) setInspectedItem(removedMeta);
    void applySlotPatch(slotKey, noneId, hit.itemId);
  };

  const clearAvatarHover = (container?: HTMLElement | null) => {
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null;
      setHoveredClothing(null);
    }
    const target = container || cardModalRootRef.current;
    target
      ?.querySelectorAll<HTMLElement>('[data-self-avatar-root="true"]')
      .forEach((root) => setAvatarClothingHoverHighlight(root, null));
  };

  const handlePortraitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!showWardrobeDrawer) return;
    const avatarRoot = e.currentTarget.querySelector<HTMLElement>('[data-self-avatar-root="true"]');
    const hit = hitTestAvatarClothing(avatarRoot, e.clientX, e.clientY);
    const nextId = hit?.itemId || null;
    if (hoveredIdRef.current !== nextId) {
      hoveredIdRef.current = nextId;
      setHoveredClothing(hit);
      setAvatarClothingHoverHighlight(avatarRoot, nextId);
    }
  };

  const handlePortraitClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!showWardrobeDrawer) return;
    const avatarRoot = e.currentTarget.querySelector<HTMLElement>('[data-self-avatar-root="true"]');
    const hit = hitTestAvatarClothing(avatarRoot, e.clientX, e.clientY);
    if (!hit) return;
    e.stopPropagation();
    clearAvatarHover(e.currentTarget);
    handleDirectClothingRemove(hit);
  };

  const hoveredClothingMeta =
    showWardrobeDrawer && hoveredClothing ? COSMETIC_MAP.get(hoveredClothing.itemId) || null : null;

  const baseAvatar = isSelf ? player : publicProfile || player;
  const avatar = isSelf ? { ...baseAvatar, ...liveSelfAppearance } : baseAvatar;
  const level = isSelf ? (player.level ?? publicProfile?.level) : (publicProfile?.level ?? player.level);
  const coinsValue = isSelf
    ? (currentUserCoins ?? publicProfile?.coins ?? player.coins ?? 0)
    : (publicProfile?.coins ?? player.coins ?? null);
  const activePet: ActivePetPresence | null | undefined =
    player.activePet ?? publicProfile?.activePet ?? null;
  const roomLabel = getRoomLabel(player.roomId);

  const isAcceptedFriend = !isSelf && friendship?.status === 'accepted';
  const isIncomingPending =
    !isSelf && friendship?.status === 'pending' && friendship.recipientUid === currentUserUid;
  const isOutgoingPending =
    !isSelf &&
    ((friendship?.status === 'pending' && friendship.requesterUid === currentUserUid) ||
      (!friendship && localRequested));

  const handleAddFriend = async () => {
    setBusyAction('friend');
    setLocalRequested(true);
    try {
      await onAddFriend(player.username);
    } catch {
      setLocalRequested(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAcceptFriend = async () => {
    if (!friendship || !onRespondFriend) return;
    setBusyAction('friend');
    try {
      await onRespondFriend(friendship, true);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveFriend = async () => {
    if (!friendship || !onRemoveFriend) return;
    setBusyAction('friend');
    try {
      await onRemoveFriend(friendship.id);
      setConfirmRemove(false);
      setLocalRequested(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleBlockToggle = async () => {
    setBusyAction('block');
    try {
      if (isBlocked) {
        await onUnblockUser?.(player.uid);
      } else {
        await onBlockUser?.(player.uid, player.username);
      }
      setConfirmBlock(false);
      if (!isBlocked) onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const activeTabMeta = getWardrobeTabMeta(activeTab);
  const activeInspectedWorn = inspectedItem
    ? liveSelfAppearance[SLOT_TO_PRESENCE_KEY[inspectedItem.slot]] === inspectedItem.id
    : false;

  if (typeof document === 'undefined') return null;

  // Shared sculpted 3D wardrobe drawer body:
  // Tabs sit BEHIND the molded blue casing (z-0 / z-[5] vs casing z-10), peeking out cleanly from behind!
  const wardrobeDrawerContent = (
    <div dir="ltr" className="w-full flex flex-col select-none">
      {/* 1. Sculpted 3D Toy-Button Category Tabs (tucked BEHIND casing and BEHIND the physical player card) */}
      <div
        role="tablist"
        aria-label="קטגוריות ארון בגדים"
        className="relative z-0 flex items-end justify-center gap-1.5 lg:gap-2 px-4 sm:px-5 -mb-[20px]"
      >
        {WARDROBE_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => {
                setActiveTab(tab.id);
                setActiveCategoryId('all');
                setPage(0);
                setInspectedItem(null);
              }}
              className={`group relative flex-1 min-w-[48px] max-w-[66px] lg:max-w-[78px] h-[58px] lg:h-[68px] rounded-t-[22px] rounded-b-[8px] border-[3.5px] flex items-start justify-center pt-2 lg:pt-2.5 cursor-pointer transition-[transform,filter,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white ${
                isActive
                  ? 'z-[5] -translate-y-2.5 scale-[1.08] ring-[2.5px] ring-white/95'
                  : 'z-0 translate-y-1 scale-[0.95] hover:-translate-y-1 hover:scale-[1.01] hover:brightness-105'
              } active:translate-y-0.5 active:scale-[0.97]`}
              style={{
                borderColor: tab.borderHex,
                background: isActive ? tab.activeBg : tab.idleBg,
                boxShadow: isActive
                  ? `inset 0 4px 0 rgba(255,255,255,0.85), 0 0 18px ${tab.glowRgba}`
                  : `inset 0 3px 0 rgba(255,255,255,0.55)`,
              }}
            >
              {/* Glossy curved jelly-bubble highlight */}
              <span
                className="pointer-events-none absolute top-[4px] inset-x-[7px] h-[11px] rounded-full bg-white/45 blur-[0.4px]"
                aria-hidden="true"
              />
              <span
                className={`relative z-10 transition-transform duration-200 ${
                  isActive ? 'scale-105' : 'group-hover:scale-105'
                }`}
              >
                <WardrobeTabIcon id={tab.id} active={isActive} />
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Molded Double-Beveled Glossy Blue Game Casing (z-10 overlaps bottom edge of tabs cleanly) */}
      <div
        dir="rtl"
        className="relative z-10 rounded-[26px] lg:rounded-[30px] border-[4px] border-[#002878] p-[8px] lg:p-[10px] flex flex-col"
        style={{
          height: isSm ? `${desk.casingH}px` : undefined,
          background: 'linear-gradient(180deg, #4FE0FF 0%, #0EA5E9 18%, #0077F5 68%, #004CC4 100%)',
          boxShadow:
            'inset 0 3px 0 rgba(255,255,255,0.82), inset 0 -6px 0 rgba(0,28,110,0.68), 0 18px 34px rgba(2,20,70,0.55)',
        }}
      >
        {/* Top specular rim streak on molded plastic */}
        <span
          className="pointer-events-none absolute top-[3px] left-[22px] right-[22px] h-[5px] rounded-full bg-white/45"
          aria-hidden="true"
        />

        {/* Inner Recessed Frost-Snow Game Tray */}
        <div
          className="relative flex-1 rounded-[19px] lg:rounded-[22px] border-[3px] border-[#0044B5] p-2.5 lg:p-3 flex flex-col gap-2 lg:gap-2.5 overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, #DFF2FF 0%, #F7FCFF 36%, #E8F5FF 100%)',
            boxShadow:
              'inset 0 5px 10px rgba(0,56,148,0.16), inset 0 -3px 0 rgba(255,255,255,0.9)',
          }}
        >
          {/* Glossy Category Nameplate Ribbon */}
          <div className="flex items-center justify-between gap-2 pt-0.5 px-0.5 shrink-0">
            <div
              className="inline-flex items-center gap-2 rounded-full border-[2.5px] px-3 lg:px-3.5 py-1 lg:py-1.5 text-white shadow-sm"
              style={{
                background: activeTabMeta.ribbonBg,
                borderColor: activeTabMeta.ribbonBorder,
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.5), 0 2px 0 rgba(0,40,120,0.22)',
              }}
            >
              <span className="font-display font-black text-xs sm:text-[13px] lg:text-[15px] tracking-wide drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)] leading-none">
                {activeTabMeta.label}
              </span>
              <span className="min-w-[20px] lg:min-w-[24px] h-[18px] lg:h-[20px] px-1.5 rounded-full bg-white/95 text-[#08245E] text-[11px] lg:text-xs font-black tabular-nums flex items-center justify-center leading-none shadow-inner">
                {tabItems.length}
              </span>
            </div>

            {totalPages > 1 && (
              <div
                dir="ltr"
                className="inline-flex items-center gap-0.5 rounded-full border-[2.5px] border-[#0044B5] bg-white/92 px-1 py-0.5 text-[#08245E] shadow-sm"
              >
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  aria-label="עמוד קודם"
                  className="p-0.5 rounded-full disabled:opacity-35 hover:bg-[#DBEAFE] cursor-pointer disabled:cursor-default transition"
                >
                  <ChevronLeft className="w-3.5 h-3.5 lg:w-4 lg:h-4 stroke-[3]" />
                </button>
                <span className="text-[11px] lg:text-xs font-black tabular-nums px-1 leading-none">
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  aria-label="עמוד הבא"
                  className="p-0.5 rounded-full disabled:opacity-35 hover:bg-[#DBEAFE] cursor-pointer disabled:cursor-default transition"
                >
                  <ChevronRight className="w-3.5 h-3.5 lg:w-4 lg:h-4 stroke-[3]" />
                </button>
              </div>
            )}
          </div>

          {/* Live Admin-ordered Sub-Category Strip inside the Active Tab */}
          {activeTabCategories.length > 0 && (
            <div
              className="shrink-0 flex items-center gap-1.5 overflow-x-auto pb-0.5 px-0.5 gz-admin-tabs-scroll"
              role="group"
              aria-label={`קטגוריות בתוך ${activeTabMeta.label}`}
            >
              <button
                type="button"
                aria-pressed={activeCategoryId === 'all'}
                onClick={() => {
                  setActiveCategoryId('all');
                  setPage(0);
                }}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                  activeCategoryId === 'all'
                    ? 'bg-[#08245E] border-[#002878] text-white shadow-[0_2px_0_rgba(0,40,120,0.28)]'
                    : 'bg-white/90 border-[#78B4F7] text-[#0B3A82] hover:bg-white'
                }`}
              >
                <span>הכל</span>
                <span className="tabular-nums opacity-85">({allTabItems.length})</span>
              </button>
              {activeTabCategories.map((cat) => {
                const isSelected = activeCategoryId === cat.id;
                const count = categoryItemCounts.get(cat.id) || 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveCategoryId(cat.id);
                      setPage(0);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'text-white shadow-[0_2px_0_rgba(0,40,120,0.3)]'
                        : 'bg-white/90 border-[#78B4F7] text-[#0B3A82] hover:bg-white'
                    }`}
                    style={
                      isSelected
                        ? {
                            background: activeTabMeta.ribbonBg,
                            borderColor: activeTabMeta.ribbonBorder,
                          }
                        : undefined
                    }
                  >
                    <span>{cat.label}</span>
                    {count > 0 && <span className="tabular-nums opacity-85">({count})</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* 4 x 4 Recessed 3D Game Equipment Slots */}
          <div
            key={`${activeTab}_${activeCategoryId}_${safePage}`}
            className="gz-wardrobe-swap relative flex-1 grid grid-cols-4 grid-rows-4 gap-2 lg:gap-2.5 min-h-[268px] sm:min-h-0"
          >
            {Array.from({ length: WARDROBE_PAGE_SIZE }).map((_, idx) => {
              const item = pageItems[idx];
              if (!item) {
                return (
                  <div
                    key={`empty_${idx}`}
                    aria-hidden="true"
                    className="relative rounded-[14px] lg:rounded-[16px] border-[2.5px] border-[#78B4F7] overflow-hidden"
                    style={{
                      background: 'linear-gradient(180deg, #CFE6FF 0%, #E7F3FF 52%, #F6FBFF 100%)',
                      boxShadow:
                        'inset 0 4px 7px rgba(0, 62, 155, 0.14), inset 0 -2px 0 rgba(255,255,255,0.92), 0 2px 0 rgba(0, 52, 156, 0.1)',
                    }}
                  >
                    <span
                      className="pointer-events-none absolute top-[3px] left-[6px] right-[6px] h-[3px] rounded-full bg-white/55"
                      aria-hidden="true"
                    />
                  </div>
                );
              }

              const slotKey = SLOT_TO_PRESENCE_KEY[item.slot];
              const isEquipped = liveSelfAppearance[slotKey] === item.id;
              const isInspected = inspectedItem?.id === item.id;
              const itemIsNew = isNewItem(item);
              const rMeta = COSMETIC_RARITY_META[item.rarity];
              const isPopping = lastPopId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleItem(item)}
                  onMouseEnter={() => setInspectedItem(item)}
                  onFocus={() => setInspectedItem(item)}
                  title={`${item.name}${isEquipped ? ' (לבוש — לחץ להסרה)' : ''}`}
                  aria-label={`${item.name}${isEquipped ? ', לבוש כרגע' : ''}`}
                  aria-pressed={isEquipped}
                  className={`group relative rounded-[14px] lg:rounded-[16px] border-[3px] flex items-center justify-center p-1 lg:p-1.5 cursor-pointer select-none transition-[transform,box-shadow,border-color,filter] duration-150 active:scale-[0.93] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#0084FF] ${
                    isEquipped
                      ? 'border-[#059669] -translate-y-0.5'
                      : isInspected
                        ? 'border-[#0077F5] -translate-y-0.5'
                        : 'border-[#4D9BF7] hover:border-[#0066E5] hover:-translate-y-0.5 hover:brightness-[1.03]'
                  } ${isPopping ? 'gz-slot-pop' : ''}`}
                  style={{
                    background: isEquipped
                      ? 'linear-gradient(180deg, #6EE7B7 0%, #D1FAE5 38%, #FFFFFF 100%)'
                      : isInspected
                        ? 'linear-gradient(180deg, #93D8FF 0%, #D9F1FF 44%, #FFFFFF 100%)'
                        : 'linear-gradient(180deg, #BDE0FF 0%, #E6F3FF 44%, #FFFFFF 100%)',
                    boxShadow: isEquipped
                      ? 'inset 0 3px 0 rgba(255,255,255,0.85), inset 0 -3px 0 rgba(5,150,105,0.28), 0 3px 0 #047857, 0 0 12px rgba(16,185,129,0.38)'
                      : isInspected
                        ? 'inset 0 3px 0 rgba(255,255,255,0.85), inset 0 -3px 0 rgba(0,102,229,0.22), 0 3px 0 #004EC4, 0 0 10px rgba(14,165,233,0.32)'
                        : 'inset 0 3px 0 rgba(255,255,255,0.82), inset 0 -3px 0 rgba(0,76,196,0.16), 0 3px 0 #1E63B8',
                  }}
                >
                  {/* Glossy curved top shine */}
                  <span
                    className="pointer-events-none absolute top-[3px] inset-x-[6px] h-[5px] rounded-full bg-white/65"
                    aria-hidden="true"
                  />

                  <FashionItemIcon
                    item={item}
                    size={84}
                    className="relative z-10 w-[86%] h-[86%] transition-transform duration-150 group-hover:scale-110 group-active:scale-95 drop-shadow-[0_2px_3px_rgba(0,30,90,0.2)]"
                  />

                  {isEquipped && (
                    <span
                      className="absolute -top-1.5 -right-1.5 z-20 w-[22px] h-[22px] lg:w-[25px] lg:h-[25px] rounded-full border-[2.5px] border-[#064E3B] text-white flex items-center justify-center shadow"
                      style={{
                        background: 'linear-gradient(180deg, #34D399 0%, #059669 100%)',
                        boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.6), 0 2px 4px rgba(0,0,0,0.25)',
                      }}
                      aria-hidden="true"
                    >
                      <Check className="w-3 h-3 lg:w-3.5 lg:h-3.5" strokeWidth={4} />
                    </span>
                  )}

                  {!isEquipped && itemIsNew && (
                    <span
                      className="absolute -top-1 -right-1 z-20 w-3 h-3 rounded-full bg-rose-500 border-2 border-white shadow"
                      aria-label="פריט חדש"
                    />
                  )}

                  {item.rarity !== 'common' && (
                    <span
                      className="absolute bottom-1 left-1 z-20 w-3 h-3 lg:w-3.5 lg:h-3.5 rounded-full border-[2px] border-white shadow"
                      style={{ backgroundColor: rMeta.badgeBg }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}

            {tabItems.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  className="rounded-2xl border-[3px] border-[#0055C4] px-4 py-2.5 text-center shadow-md"
                  style={{
                    background: 'linear-gradient(180deg, #FFFFFF 0%, #E0F2FE 100%)',
                    boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 4px 0 rgba(0,56,148,0.22)',
                  }}
                >
                  <div className="font-display text-xs sm:text-sm lg:text-base font-black text-[#08245E]">
                    אין עדיין פריטים כאן
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sculpted Nameplate Footer */}
          <div
            className="h-[34px] lg:h-[40px] shrink-0 rounded-[12px] lg:rounded-[14px] border-[2.5px] border-[#78B4F7] px-2.5 lg:px-3 flex items-center justify-between gap-2"
            style={{
              background: 'linear-gradient(180deg, #FFFFFF 0%, #E4F2FF 100%)',
              boxShadow: 'inset 0 2px 4px rgba(0,56,148,0.08)',
            }}
          >
            <div className="min-w-0 flex items-center gap-1.5 lg:gap-2">
              {inspectedItem ? (
                <>
                  <span
                    className="font-display font-black text-xs sm:text-[13px] lg:text-sm text-[#08245E] truncate"
                    title={inspectedItem.name}
                  >
                    {inspectedItem.name}
                  </span>
                  <span
                    className="w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeInspectedWorn ? '#10B981' : COSMETIC_RARITY_META[inspectedItem.rarity].badgeBg }}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] lg:text-xs font-black text-[#0369A1] whitespace-nowrap">
                    {activeInspectedWorn ? 'לבוש' : COSMETIC_RARITY_META[inspectedItem.rarity].label}
                  </span>
                </>
              ) : (
                <span className="font-display font-black text-[11px] lg:text-xs text-[#0369A1]/85 truncate">
                  ארון הבגדים של {player.username}
                </span>
              )}
            </div>

            {inspectedItem && activeInspectedWorn && (
              <button
                type="button"
                onClick={() => handleRemoveItem(inspectedItem)}
                className="rounded-lg border-[2.5px] border-[#881337] px-2.5 lg:px-3 py-0.5 lg:py-1 text-[11px] lg:text-xs font-black text-white cursor-pointer transition active:translate-y-0.5 hover:brightness-105 whitespace-nowrap shrink-0"
                style={{
                  background: 'linear-gradient(180deg, #FB7185 0%, #DC2626 100%)',
                  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.45), 0 2px 0 #881337',
                }}
              >
                הסר
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // Reusable exact existing Player Card Frame (1062 x 1278) — scaled proportionally up on ALL player cards!
  // pointer-events-none on the transparent PNG outer box ensures transparent margins NEVER block the side drawer handle!
  const playerCardElement = (
    <div
      dir="ltr"
      className={`relative w-full shrink-0 select-none pointer-events-none drop-shadow-[0_22px_46px_rgba(2,20,70,0.7)] z-20 ${
        showWardrobeDrawer
          ? 'max-w-[360px] sm:max-w-[404px] lg:max-w-[492px] aspect-[1062/1278]'
          : 'max-w-[360px] sm:max-w-[410px] lg:max-w-[485px] aspect-[1062/1278]'
      }`}
      style={{ containerType: 'inline-size' }}
    >
      <img
        src={OTHER_PLAYER_CARD_FRAME_SRC}
        alt={`כרטיס שחקן של ${player.username}`}
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
      />

      {/* 1. Username inside top light-cyan pill */}
      <div
        className="absolute flex items-center justify-center px-[3cqw] overflow-hidden"
        style={FRAME_REGIONS.nameplate}
      >
        <span
          className="font-display font-black text-[#08245E] truncate leading-none tracking-wide drop-shadow-[0_1px_0_rgba(255,255,255,0.85)]"
          style={{ fontSize: 'clamp(16px, 6.2cqw, 31px)' }}
          dir="auto"
          title={player.username}
        >
          {player.username}
        </span>
      </div>

      {/* 2. Painted X close button (explicitly interactive) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="סגור כרטיס שחקן"
        title="סגור"
        className="pointer-events-auto absolute rounded-full cursor-pointer transition hover:bg-white/25 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
        style={FRAME_REGIONS.closeBtn}
      />

      {/* 3. Live avatar + active pet standing on the snowy mountains window */}
      <div
        className={`absolute overflow-hidden flex items-end justify-center ${
          showWardrobeDrawer ? 'pointer-events-auto' : ''
        }`}
        style={{
          ...FRAME_REGIONS.portraitWindow,
          borderRadius: '11% / 9%',
          cursor: hoveredClothingMeta ? 'pointer' : undefined,
        }}
        title={hoveredClothingMeta ? `לחץ להסרה: ${hoveredClothingMeta.name}` : undefined}
        onPointerMove={showWardrobeDrawer ? handlePortraitPointerMove : undefined}
        onPointerLeave={showWardrobeDrawer ? (e) => clearAvatarHover(e.currentTarget) : undefined}
        onClick={showWardrobeDrawer ? handlePortraitClick : undefined}
      >
        {/* Subtle top status chip */}
        <div
          dir="rtl"
          className="absolute top-[4%] inset-x-[4%] z-20 flex items-center justify-between gap-1.5 pointer-events-none"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#062661]/80 border border-white/60 px-2.5 lg:px-3 py-0.5 lg:py-1 text-[10px] sm:text-[11px] lg:text-xs font-black text-white shadow">
            <span
              className={`w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-slate-400'}`}
              aria-hidden="true"
            />
            {isOnline ? 'מחובר' : 'לא מחובר'}
          </span>
          {roomLabel && (
            <span className="rounded-full bg-white/90 border border-[#0284C7]/60 px-2.5 lg:px-3 py-0.5 lg:py-1 text-[10px] lg:text-xs font-black text-[#08245E] shadow truncate max-w-[55%]">
              {roomLabel}
            </span>
          )}
        </div>
        {dojoInfo && (dojoInfo.beltId !== 'none' || dojoInfo.isNinja) && (
          <div
            dir="rtl"
            className="absolute top-[13.5%] right-[4%] z-20 inline-flex items-center gap-1.5 rounded-full bg-slate-950/82 border border-amber-300/70 px-2.5 lg:px-3 py-0.5 lg:py-1 text-[10px] lg:text-xs font-black text-amber-200 shadow pointer-events-none"
          >
            <DojoBeltGraphic beltId={dojoInfo.beltId} size="xs" isNinja={dojoInfo.isNinja} className="w-6 h-3 lg:w-7 lg:h-3.5" />
            <span>{dojoInfo.isNinja ? 'נינג׳ה' : BELT_MAP[dojoInfo.beltId]?.shortLabel}</span>
          </div>
        )}

        {/* Grounded Avatar + Companion Pet on the snow — scaled up proportionally inside enlarged card */}
        <div className="relative z-10 w-full flex items-end justify-center pb-[8%] px-2">
          {activePet && (
            <div className="relative -mr-4 mb-[2%] z-20 scale-[0.86] sm:scale-[0.94] lg:scale-[1.12] origin-bottom pointer-events-none">
              <PetSprite
                name={activePet.name}
                imageUrl={activePet.imageUrl}
                moveStyle={activePet.moveStyle}
                facing="right"
                size="sm"
                showName={false}
              />
            </div>
          )}

          <div
            data-self-avatar-root={showWardrobeDrawer ? 'true' : undefined}
            className="relative z-10 origin-bottom scale-[1.12] sm:scale-[1.26] lg:scale-[1.52] pointer-events-none"
          >
            <WorldAvatar
              username={player.username}
              level={level}
              avatarSpecies={avatar.avatarSpecies}
              avatarColor={avatar.avatarColor}
              avatarEyeColor={avatar.avatarEyeColor}
              avatarEyes={avatar.avatarEyes}
              avatarExpression={avatar.avatarExpression}
              avatarHat={avatar.avatarHat}
              avatarOutfit={avatar.avatarOutfit}
              avatarShirt={avatar.avatarShirt}
              avatarPants={avatar.avatarPants}
              avatarShoes={avatar.avatarShoes}
              avatarGlasses={avatar.avatarGlasses}
              avatarCostume={avatar.avatarCostume}
              avatarAccessory={avatar.avatarAccessory}
              facing={activePet ? 'left' : 'right'}
              size="xl"
              showLabel={false}
              personalTransforms={isSelf ? undefined : player.personalClothingTransforms}
              interactiveClothing={showWardrobeDrawer}
            />
          </div>
        </div>

        {/* Transient hover hint when pointing directly at a worn clothing item (self card only) */}
        {hoveredClothingMeta && (
          <div
            dir="rtl"
            className={`absolute left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1 rounded-full bg-rose-600/92 border-[1.5px] border-white px-2.5 lg:px-3 py-0.5 text-[10px] lg:text-xs font-black text-white shadow-md whitespace-nowrap max-w-[90%] pointer-events-none ${
              activePet ? 'bottom-[13%]' : 'bottom-[2.5%]'
            }`}
          >
            <X className="w-3 h-3 shrink-0" strokeWidth={3} aria-hidden="true" />
            <span className="truncate">הסר: {hoveredClothingMeta.name}</span>
          </div>
        )}

        {/* Active Pet Name Ribbon (only when player has an active pet) */}
        {activePet && (
          <div
            dir="rtl"
            className="absolute bottom-[2.5%] left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-white/92 border-[1.5px] border-[#0284C7] px-2.5 lg:px-3.5 py-0.5 lg:py-1 text-[10px] lg:text-xs font-black text-[#08245E] shadow max-w-[88%] whitespace-nowrap pointer-events-none"
          >
            <PawPrint className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
            <span className="truncate">{activePet.name}</span>
          </div>
        )}
      </div>

      {/* 4. Bottom-left glossy blue rectangle — real live coin balance */}
      <div
        className="absolute flex items-center justify-center px-[2.4cqw] overflow-hidden"
        style={FRAME_REGIONS.bottomMain}
      >
        <span
          dir="rtl"
          className="font-display font-black text-white tabular-nums tracking-wide drop-shadow-[0_2px_0_rgba(4,28,92,0.75)] truncate leading-none"
          style={{ fontSize: 'clamp(13px, 4.4cqw, 22px)' }}
        >
          {coinsValue !== null ? `${coinsValue.toLocaleString('he-IL')} מטבעות` : '...'}
        </span>
      </div>

      {/* 5. Bottom-right glossy blue square — original game coin icon */}
      <div
        className="absolute flex items-center justify-center p-[1cqw]"
        style={FRAME_REGIONS.bottomSquare}
        title={coinsValue !== null ? `${coinsValue.toLocaleString('he-IL')} מטבעות` : 'מטבעות'}
      >
        <GameCoinIcon className="w-[78%] h-[78%] drop-shadow-[0_2px_3px_rgba(4,28,92,0.65)]" />
      </div>
    </div>
  );

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#04163A]/72 backdrop-blur-sm p-2.5 sm:p-4 overflow-x-hidden overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`כרטיס שחקן של ${player.username}`}
    >
      {showWardrobeDrawer ? (
        <div
          ref={cardModalRootRef}
          dir="ltr"
          onClick={(e) => e.stopPropagation()}
          className="my-auto w-full flex flex-col items-center justify-center"
        >
          {/* DESKTOP (>= 640px): Enlarged Player Card (z-20) + Pull-Out Wardrobe Drawer (z-10) + Always-Clickable Handle (z-30) */}
          <div
            className="hidden sm:block relative transition-transform duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              width: `${desk.cardW}px`,
              transform: `translate3d(${drawerOpen ? desk.openShift : desk.closedShift}px, 0, 0)`,
            }}
          >
            {playerCardElement}

            {/* Clipped Horizontal Rail anchored pixel-flush behind the card's opaque right border */}
            <div
              className="pointer-events-none absolute overflow-hidden z-10"
              style={{
                top: '-24px',
                bottom: `${desk.bottomMargin}px`,
                left: `${desk.cardW - desk.rightMargin}px`,
                width: `${desk.drawerW + 24}px`,
              }}
              aria-hidden={!drawerOpen}
            >
              <div
                className="h-full flex flex-col justify-end pt-[24px] transition-transform duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{
                  width: `${desk.drawerW}px`,
                  transform: drawerOpen ? 'translate3d(0, 0, 0)' : 'translate3d(-106%, 0, 0)',
                  pointerEvents: drawerOpen ? 'auto' : 'none',
                }}
              >
                {wardrobeDrawerContent}
              </div>
            </div>

            {/* Sculpted 3D Glossy Side Pull-Handle Button — ALWAYS z-30 & pointer-events-auto outside overflow-hidden! */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDrawerOpen((prev) => !prev);
              }}
              aria-expanded={drawerOpen}
              aria-label={drawerOpen ? 'סגור ארון בגדים' : 'פתח ארון בגדים'}
              title={drawerOpen ? 'סגור ארון בגדים' : 'פתח ארון בגדים'}
              className="pointer-events-auto group absolute z-30 rounded-r-[22px] border-[4px] border-l-0 border-[#002878] flex items-center justify-center cursor-pointer transition-[transform,filter] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:brightness-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white motion-reduce:transition-none"
              style={{
                left: `${desk.cardW - desk.rightMargin - 2}px`,
                bottom: `${desk.handleBottom}px`,
                width: `${desk.handleW}px`,
                height: `${desk.handleH}px`,
                transform: `translate3d(${drawerOpen ? desk.drawerW - 2 : 0}px, 0, 0)`,
                background: 'linear-gradient(180deg, #4FE0FF 0%, #0EA5E9 35%, #0066E5 100%)',
                boxShadow:
                  'inset 0 3px 0 rgba(255,255,255,0.78), inset 0 -5px 0 rgba(0,28,110,0.65), 6px 8px 18px rgba(2,20,70,0.48)',
              }}
            >
              <span
                className="pointer-events-none absolute top-[6px] inset-x-[7px] h-[14px] rounded-full bg-white/40"
                aria-hidden="true"
              />
              <span className={`relative z-10 ${drawerOpen ? '' : 'gz-handle-nudge'}`}>
                <ChevronLeft
                  className={`w-6 h-6 lg:w-7 lg:h-7 stroke-[3.5] text-white drop-shadow-[0_2px_2px_rgba(0,28,110,0.65)] transition-transform duration-300 ${
                    drawerOpen ? 'rotate-0' : 'rotate-180'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>

          {/* MOBILE (< 640px): Card on top + always-clickable handle + smooth collapsible vertical drawer */}
          <div className="flex sm:hidden w-full max-w-[368px] flex-col items-center">
            {playerCardElement}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDrawerOpen((prev) => !prev);
              }}
              aria-expanded={drawerOpen}
              aria-label={drawerOpen ? 'סגור ארון בגדים' : 'פתח ארון בגדים'}
              className="pointer-events-auto relative z-30 -mt-1.5 w-[144px] h-[38px] rounded-b-[18px] border-[3.5px] border-t-0 border-[#002878] flex items-center justify-center gap-1.5 text-white font-display font-black text-xs cursor-pointer transition hover:brightness-110 active:scale-95"
              style={{
                background: 'linear-gradient(180deg, #32C5FF 0%, #0066E5 100%)',
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.65), 0 4px 10px rgba(2,20,70,0.42)',
              }}
            >
              <span>{drawerOpen ? 'סגור ארון' : 'פתח ארון'}</span>
              <ChevronDown
                className={`w-4 h-4 stroke-[3.5] transition-transform duration-300 ${
                  drawerOpen ? 'rotate-180' : 'rotate-0'
                }`}
                aria-hidden="true"
              />
            </button>

            <div
              className={`w-full grid transition-[grid-template-rows,opacity] duration-[300ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                drawerOpen ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0'
              }`}
              aria-hidden={!drawerOpen}
            >
              <div className="overflow-hidden pt-3 pb-1">
                {wardrobeDrawerContent}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* OTHER PLAYERS: ENLARGED PLAYER CARD + PROPORTIONALLY ENLARGED GLOSSY BLUE SOCIAL ACTION DOCK */
        <div
          dir="ltr"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[390px] sm:max-w-[755px] lg:max-w-[875px] my-auto flex flex-col sm:flex-row items-center sm:items-stretch justify-center gap-3 sm:gap-4 lg:gap-5"
        >
          {playerCardElement}

          <div
            dir="rtl"
            className="w-full max-w-[360px] sm:max-w-[320px] lg:max-w-[360px] rounded-[28px] lg:rounded-[32px] border-[4px] border-[#00349C] p-3.5 sm:p-4 lg:p-5 flex flex-col justify-between gap-3 lg:gap-4 shadow-[0_20px_42px_rgba(2,20,70,0.65)]"
            style={{
              background: 'linear-gradient(180deg, #1CC4FF 0%, #0084FF 38%, #0058E0 100%)',
              boxShadow:
                'inset 0 3px 0 rgba(255,255,255,0.65), inset 0 -5px 0 rgba(0,30,115,0.55), 0 20px 42px rgba(2,20,70,0.65)',
            }}
          >
            {/* Header summary strip */}
            <div className="rounded-2xl border-[2.5px] border-[#0040B8] bg-[#E8F6FF]/95 px-3.5 lg:px-4 py-2 lg:py-2.5 text-[#08245E] flex items-center justify-between gap-2 shadow-inner">
              <div className="min-w-0">
                <div className="text-[11px] lg:text-xs font-bold text-[#0284C7] leading-tight">
                  {isBlocked
                    ? 'שחקן חסום'
                    : isAcceptedFriend
                      ? 'חבר שלך ברשימה'
                      : isIncomingPending
                        ? 'שלח לך בקשת חברות'
                        : isOutgoingPending
                          ? 'בקשת חברות נשלחה'
                          : 'שחקן בעולם'}
                </div>
                <div className="font-display font-black text-base lg:text-lg truncate leading-tight" dir="auto">
                  {player.username}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="סגור"
                className="sm:hidden w-8 h-8 rounded-full bg-[#0066E5] border-2 border-[#00349C] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>

            {/* 5 REQUIRED CORE ACTIONS */}
            <div className="flex flex-col gap-2 lg:gap-2.5">
              {isBlocked ? (
                <div className="rounded-2xl border-[2.5px] border-[#7F1D1D] bg-rose-100 text-rose-900 px-3 py-2.5 text-xs lg:text-sm font-black text-center">
                  חסמת את השחקן הזה
                </div>
              ) : isAcceptedFriend ? (
                confirmRemove ? (
                  <div className="rounded-2xl border-[2.5px] border-[#7F1D1D] bg-white p-2.5 flex items-center justify-between gap-2 shadow">
                    <span className="text-xs lg:text-sm font-black text-rose-800 pr-1">להסיר חבר?</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyAction === 'friend'}
                        onClick={() => void handleRemoveFriend()}
                        className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-black cursor-pointer disabled:opacity-50"
                      >
                        הסר
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(false)}
                        className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        לא
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#00349C] bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] hover:from-[#FFF1F2] hover:to-[#FFE4E6] text-[#08245E] hover:text-rose-800 px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-between gap-2 shadow-[0_3px_0_#00349C] active:translate-y-0.5 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <UserMinus className="w-4 h-4 lg:w-5 lg:h-5 text-rose-600" aria-hidden="true" />
                      הסרת חבר
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] lg:text-[11px] font-black text-emerald-700 bg-emerald-100 rounded-full px-2 py-0.5">
                      <Check className="w-3 h-3" strokeWidth={3} />
                      חבר
                    </span>
                  </button>
                )
              ) : isIncomingPending ? (
                <button
                  type="button"
                  disabled={busyAction === 'friend'}
                  onClick={() => void handleAcceptFriend()}
                  className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#064E3B] bg-gradient-to-b from-[#6EE7B7] to-[#059669] hover:brightness-105 text-white px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 shadow-[0_3px_0_#064E3B] active:translate-y-0.5 transition cursor-pointer disabled:opacity-60"
                >
                  <UserCheck className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                  אשר בקשת חברות
                </button>
              ) : isOutgoingPending ? (
                <button
                  type="button"
                  disabled={busyAction === 'friend' || !friendship || !onRemoveFriend}
                  onClick={() => void handleRemoveFriend()}
                  className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#0C4A6E] bg-gradient-to-b from-[#7DD3FC] to-[#0284C7] text-white px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-between gap-2 shadow-[0_3px_0_#0C4A6E] cursor-pointer disabled:cursor-default"
                >
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                    בקשה נשלחה
                  </span>
                  {friendship && onRemoveFriend && (
                    <span className="text-[10px] lg:text-[11px] bg-white/25 rounded-full px-2 py-0.5">בטל</span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === 'friend'}
                  onClick={() => void handleAddFriend()}
                  className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#064E3B] bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#059669] hover:brightness-105 text-white px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 shadow-[0_3px_0_#064E3B] active:translate-y-0.5 transition cursor-pointer disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                  הוספת חבר
                </button>
              )}

              <button
                type="button"
                disabled={isBlocked}
                onClick={() => {
                  onOpenDM(player.uid, player.username);
                  onClose();
                }}
                className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#00349C] bg-gradient-to-b from-[#FFFFFF] to-[#DBEAFE] hover:brightness-105 disabled:opacity-45 text-[#08245E] px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 shadow-[0_3px_0_#00349C] active:translate-y-0.5 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4 lg:w-5 lg:h-5 text-[#0284C7]" aria-hidden="true" />
                שליחת הודעה
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onViewProfile) {
                    onViewProfile(player.uid);
                    onClose();
                  } else {
                    onVisitCave(player.uid);
                    onClose();
                  }
                }}
                className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#00349C] bg-gradient-to-b from-[#FDE047] to-[#F59E0B] hover:brightness-105 text-[#3B1F00] px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 shadow-[0_3px_0_#00349C] active:translate-y-0.5 transition cursor-pointer"
              >
                <Eye className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                צפייה בפרופיל
              </button>

              <button
                type="button"
                disabled={isBlocked}
                onClick={() => {
                  onOpenTrade(player.uid, player.username);
                  onClose();
                }}
                className="w-full min-h-[46px] lg:min-h-[54px] rounded-2xl border-[3px] border-[#4C1D95] bg-gradient-to-b from-[#C084FC] to-[#7E22CE] hover:brightness-105 disabled:opacity-45 text-white px-4 lg:px-5 py-2 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 shadow-[0_3px_0_#4C1D95] active:translate-y-0.5 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Repeat2 className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                החלפה
              </button>

              {confirmBlock ? (
                <div className="rounded-2xl border-[2.5px] border-[#7F1D1D] bg-white p-2.5 flex items-center justify-between gap-2 shadow">
                  <span className="text-xs lg:text-sm font-black text-rose-800 pr-1">
                    לחסום את <span dir="ltr">{player.username}</span>?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyAction === 'block'}
                      onClick={() => void handleBlockToggle()}
                      className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-black cursor-pointer"
                    >
                      כן, חסום
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBlock(false)}
                      className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      לא
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === 'block'}
                  onClick={() => {
                    if (isBlocked) void handleBlockToggle();
                    else setConfirmBlock(true);
                  }}
                  className={`w-full min-h-[44px] lg:min-h-[50px] rounded-2xl border-[3px] px-4 lg:px-5 py-1.5 text-sm lg:text-[15px] font-black flex items-center justify-center gap-2 transition cursor-pointer active:translate-y-0.5 ${
                    isBlocked
                      ? 'border-[#064E3B] bg-emerald-100 hover:bg-emerald-200 text-emerald-900 shadow-[0_3px_0_#064E3B]'
                      : 'border-[#7F1D1D] bg-gradient-to-b from-[#FB7185] to-[#DC2626] hover:brightness-105 text-white shadow-[0_3px_0_#7F1D1D]'
                  }`}
                >
                  {isBlocked ? (
                    <>
                      <ShieldCheck className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                      בטל חסימה
                    </>
                  ) : (
                    <>
                      <Ban className="w-4 h-4 lg:w-5 lg:h-5" aria-hidden="true" />
                      חסימה
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="pt-2.5 border-t-2 border-white/25 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={isBlocked}
                onClick={() => {
                  onVisitCave(player.uid);
                  onClose();
                }}
                className="flex-1 min-w-[88px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#00349C] bg-[#E8F6FF]/95 hover:bg-white disabled:opacity-45 text-[#08245E] px-3 py-2 text-xs font-black cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#0284C7]" aria-hidden="true" />
                מערה
              </button>
              <button
                type="button"
                disabled={isBlocked}
                onClick={() => {
                  onChallengePlayer(player.uid);
                  onClose();
                }}
                className="flex-1 min-w-[88px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#00349C] bg-[#E8F6FF]/95 hover:bg-white disabled:opacity-45 text-[#08245E] px-3 py-2 text-xs font-black cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-amber-600" aria-hidden="true" />
                קרב
              </button>
              {isAcceptedFriend && onOpenGift && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenGift(player.uid, player.username);
                    onClose();
                  }}
                  className="flex-1 min-w-[88px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#00349C] bg-[#E8F6FF]/95 hover:bg-white text-[#08245E] px-3 py-2 text-xs font-black cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-violet-600" aria-hidden="true" />
                  מתנה
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
