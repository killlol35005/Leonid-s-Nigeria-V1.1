import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GameCoinIcon } from './GameCoinIcon';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crown,
  Gift,
  Home,
  LogOut,
  MessageCircle,
  Music,
  PawPrint,
  Send,
  Settings,
  Shield,
  Shirt,
  Smile,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BASE_ROOMS,
  clampLocalPos,
  EMOTE_META_MAP,
  ISLAND_SECRETS,
  isOnFrozenLake,
  MYSTERY_ISLAND_ZONES,
  MYSTERY_ZONE_ID_SET,
  OREN_BUILDER_PLAYER,
  OREN_BUILDER_ROOM_ID,
  ROOM_HOTSPOTS,
  SAFE_CHAT_PRESETS,
  SECRET_WORLD_OBJECTS,
  SNOW_TOWN_BUILDINGS,
  TOWN_CENTER_BUILDINGS,
  WORLD_EMOTES,
  WORLD_NPCS,
  WORLD_ROOM_IMAGES,
  type BuildingHitZone,
  type EmoteCategory,
  type RoomHotspot,
  type WorldNpcDef,
} from '../data/worldCatalog';
import { AccessibilityMenu, type AccessibilityPrefs } from './AccessibilityMenu';
import { HomeInterior } from './HomeInterior';
import { HiddenCaveScene } from './HiddenCaveScene';
import { SecretBeachScene } from './SecretBeachScene';
import { WhisperingForestScene } from './WhisperingForestScene';
import { MonsterForestScene } from './MonsterForestScene';
import { TournamentArenaScene } from './TournamentArenaScene';
import { VolcanoIslandScene } from './VolcanoIslandScene';
import { CrystalIslandScene } from './CrystalIslandScene';
import { AdventureIslandScene } from './AdventureIslandScene';
import { DojoScene } from './DojoScene';
import { CardShopScene } from './CardShopScene';
import { PetShopScene } from './PetShopScene';
import { REWARD_OBJECT_VISUALS, WorldRewardObject, type WorldRewardBurst } from './WorldRewardObject';
import type { DojoMatPresence } from '../game/cardJitsu/rules';
import { MysteryIslandScene } from './MysteryIslandScene';
import { ToyShopScene } from './ToyShopScene';
import { SnowCafeFurniture, SnowCafeScene } from './SnowCafeScene';
import {
  EGGPLANT_KING_EMBLEM,
  EGGPLANT_KING_IMAGE,
  EggplantTempleScene,
  KING_ELAD_DECREES,
} from './EggplantTempleScene';
import { CursedEggplantShrine } from './CursedEggplantShrine';
import { SnowfallOverlay } from './SnowfallOverlay';
import { OtherPlayerCardModal } from './OtherPlayerCardModal';
import { PetSprite } from './PetSprite';
import { STORYBOOK_ASSETS } from './storybookTheme';
import { WorldAvatar } from './WorldAvatar';
import {
  getAudioSettings,
  setAudioSettings,
  subscribeAudioSettings,
  unlockAudio,
} from '../lib/sound';
import type {
  ActivePetPresence,
  CatalogPet,
  Friendship,
  PlacedHomeItem,
  UserPet,
  UserPrivate,
  WorldPlayerPresence,
} from '../types';

export interface WorldCanvasProps {
  user: UserPrivate;
  isAdmin: boolean;
  overlayOpen?: boolean;
  wsConnected: boolean;
  onlineCount: number;
  currentRoomId: string;
  roomPlayers: WorldPlayerPresence[];
  roomCounts: Record<string, number>;
  homeData: {
    ownerUid: string;
    ownerUsername: string;
    roomTheme: string;
    items: PlacedHomeItem[];
    ownerPets?: UserPet[];
    isOwner: boolean;
  } | null;
  userPets?: UserPet[];
  petFedMap?: Record<string, number>;
  ownedCosmetics: string[];
  ownedCosmeticQuantities?: Record<string, number>;
  seenCosmetics?: string[];
  unreadSocialCount: number;
  dailyReady: boolean;
  islandReady: boolean;
  islandClaims: Record<string, number>;
  discoveredSecrets: string[];
  claimedSpecialMissions: string[];
  friendUidSet: Set<string>;
  friendships?: Friendship[];
  blockedUidSet?: Set<string>;
  onlineUidSet?: Set<string>;
  soundOn: boolean;
  a11yPrefs: AccessibilityPrefs;
  onChangeA11y: (prefs: AccessibilityPrefs) => void;
  onToggleSound: () => void;
  onSignOut: () => void;
  onJoinRoom: (roomId: string) => void;
  onMove: (x: number, y: number, facing: 'left' | 'right') => void;
  onSendChat: (text: string, presetId?: string) => void;
  onSendEmote: (emote: string) => void;
  onOpenOverlay: (
    overlay:
      | 'map'
      | 'clothing_catalog'
      | 'character_select'
      | 'arena'
      | 'packs'
      | 'collection'
      | 'leaderboard'
      | 'friends'
      | 'daily'
      | 'admin'
      | 'pet_shop'
      | 'surf_game'
      | 'whos_there'
      | 'arena_champion'
      | 'eggplant_escape'
      | 'lava_escape_game'
      | 'bomb_it',
  ) => void;
  onClaimIsland: (islandId: string) => void;
  onDiscoverSecret: (secretId: string) => void;
  onDiscoverSecretObject?: (objectId: string) => void;
  rewardBurst?: WorldRewardBurst | null;
  onClaimMasterExplorer: () => Promise<void>;
  onOpenDM: (uid: string, username: string) => void;
  onOpenTrade?: (uid: string, username: string) => void;
  onOpenGift?: (uid: string, username: string) => void;
  onChallengePlayer: (uid: string) => void;
  onViewCollection: (uid: string) => void;
  onAddFriend: (username: string) => void | Promise<void>;
  onRespondFriend?: (f: Friendship, accept: boolean) => void | Promise<void>;
  onRemoveFriend?: (friendshipId: string) => void | Promise<void>;
  onBlockUser?: (uid: string, username: string) => void | Promise<void>;
  onUnblockUser?: (uid: string) => void | Promise<void>;
  onSaveHome: (theme: string, items: PlacedHomeItem[]) => Promise<boolean | void>;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onEquipAvatar?: (patch: {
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
  onGiftFurniture?: (itemId: string, recipientUid: string) => Promise<void>;
  friends?: Array<{ uid: string; username: string }>;
  onUpdateHomeDraft: (theme: string, items: PlacedHomeItem[]) => void;
  catalogPets?: CatalogPet[];
  onOpenPetShop?: (initialPetId?: string) => void;
  onOpenPets?: () => void;
  onClickWorldPet?: (ownerUid: string, ownerUsername: string, pet: ActivePetPresence | UserPet) => void;
  dojoMats?: DojoMatPresence[];
  onJoinDojoMat?: (matId: 'mat_1' | 'mat_2' | 'mat_3') => void;
  onLeaveDojoMat?: () => void;
  onOpenDojoSensei?: () => void;
}

const ISLAND_COOLDOWN_MS = 12 * 60 * 60 * 1000;

const AMBIENT_MOTES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: (i * 37 + 9) % 94,
  top: 12 + ((i * 29) % 74),
  size: 5 + (i % 4) * 2.2,
  delay: (i * 0.7) % 6,
  duration: 4.5 + (i % 5) * 1.3,
}));

const TWINKLE_LIGHTS = [
  { id: 'l1', x: 30, y: 29, color: '#FEF08A', delay: 0 },
  { id: 'l2', x: 35, y: 31, color: '#7DD3FC', delay: 0.5 },
  { id: 'l3', x: 40, y: 32, color: '#FDE047', delay: 1.0 },
  { id: 'l4', x: 56, y: 30, color: '#FDA4AF', delay: 0.3 },
  { id: 'l5', x: 61, y: 32, color: '#FEF08A', delay: 0.9 },
  { id: 'l6', x: 66, y: 29, color: '#6EE7B7', delay: 1.4 },
  { id: 'l7', x: 9.0, y: 55.2, color: '#FDE68A', delay: 0.2 },
  { id: 'l8', x: 37, y: 47, color: '#FDE68A', delay: 0.7 },
  { id: 'l9', x: 59, y: 46, color: '#FDE68A', delay: 1.2 },
  { id: 'l10', x: 85, y: 47, color: '#FDE68A', delay: 0.4 },
  // Fountain sparkles
  { id: 'f1', x: 64.5, y: 61, color: '#BAE6FD', delay: 0.1 },
  { id: 'f2', x: 67.5, y: 65, color: '#FFFFFF', delay: 0.8 },
  { id: 'f3', x: 62.5, y: 67, color: '#7DD3FC', delay: 1.5 },
  // Frozen lake sparkles
  { id: 'i1', x: 24, y: 84, color: '#FFFFFF', delay: 0.2 },
  { id: 'i2', x: 38, y: 89, color: '#BAE6FD', delay: 1.1 },
  { id: 'i3', x: 45, y: 84, color: '#FFFFFF', delay: 0.6 },
];

const BOUTIQUE_LIGHTS: Array<{ id: string; x: number; y: number; size: number; color: string; delay: number }> = [
  // Chandelier crystal glow
  { id: 'bl_ch1', x: 50, y: 7, size: 12, color: '#FEF08A', delay: 0.1 },
  { id: 'bl_ch2', x: 46.5, y: 9.5, size: 7, color: '#FDE68A', delay: 0.8 },
  { id: 'bl_ch3', x: 53.5, y: 9.5, size: 7, color: '#FDE68A', delay: 1.4 },
  // Ceiling fairy lights
  { id: 'bl_f1', x: 18, y: 7.5, size: 6, color: '#FDE68A', delay: 0.2 },
  { id: 'bl_f2', x: 27, y: 11.2, size: 6, color: '#FBCFE8', delay: 0.9 },
  { id: 'bl_f3', x: 37, y: 11.5, size: 6, color: '#FEF08A', delay: 1.5 },
  { id: 'bl_f4', x: 63, y: 11.5, size: 6, color: '#FEF08A', delay: 0.5 },
  { id: 'bl_f5', x: 73, y: 11.2, size: 6, color: '#FBCFE8', delay: 1.2 },
  { id: 'bl_f6', x: 82, y: 7.5, size: 6, color: '#FDE68A', delay: 1.9 },
  // Hollywood vanity mirror bulbs
  { id: 'bl_m1', x: 29.8, y: 36, size: 5.5, color: '#FEF9C3', delay: 0.3 },
  { id: 'bl_m2', x: 29.8, y: 47, size: 5.5, color: '#FEF9C3', delay: 1.1 },
  { id: 'bl_m3', x: 29.8, y: 58, size: 5.5, color: '#FEF9C3', delay: 1.7 },
  { id: 'bl_m4', x: 35.8, y: 36, size: 5.5, color: '#FEF9C3', delay: 0.6 },
  { id: 'bl_m5', x: 35.8, y: 47, size: 5.5, color: '#FEF9C3', delay: 1.3 },
  { id: 'bl_m6', x: 35.8, y: 58, size: 5.5, color: '#FEF9C3', delay: 0.1 },
  // Right accessories cabinet spots
  { id: 'bl_a1', x: 89, y: 20, size: 8, color: '#FDE68A', delay: 0.7 },
  { id: 'bl_a2', x: 94.5, y: 19, size: 7, color: '#FBCFE8', delay: 1.6 },
];

const OREN_DIVA_QUOTES = [
  'דארלינג, שלג בחוץ — קוטור בפנים!',
  'דרמטי מדי? לא במילון של אורן לה-שיק!',
  'תנשום, תחייך, תוסיף נצנצים.',
  'אקססוריז קודם, תירוצים אחר כך!',
  'רק שיק מושלם יוצא מהבוטיק שלי.',
  'המסלול פתוח — תן להם הופעה!',
];

const BOUTIQUE_SPARKLES = Array.from({ length: 14 }, (_, i) => ({
  id: `bsp_${i}`,
  left: 14 + ((i * 23) % 72),
  top: 16 + ((i * 19) % 52),
  size: 4 + (i % 3) * 2,
  color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#F9A8D4' : '#DDD6FE',
  delay: (i * 0.55) % 4.2,
  duration: 3.4 + (i % 4) * 0.85,
}));

const BOUTIQUE_STATIONS: Array<{
  id: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
}> = [
  {
    id: 'station_racks_mirror',
    label: 'קטלוג בגדים',
    left: 14,
    top: 22,
    width: 24,
    height: 46,
  },
  {
    id: 'station_accessories_counter',
    label: 'אקססוריז ודלפק',
    left: 76,
    top: 19,
    width: 23,
    height: 55,
  },
];

// Hotspots already covered by full-building / bridge hit zones so there is a single seamless hitbox per destination
const HOTSPOTS_COVERED_BY_BUILDINGS: Record<string, Set<string>> = {
  plaza: new Set(['to_card_shop', 'to_dojo', 'to_clothing', 'to_island_path']),
  town_center: new Set([
    'tc_to_pet_shop',
    'tc_to_cafe',
    'tc_to_clothing',
    'tc_to_toy_shop',
    'tc_back_to_plaza',
  ]),
};

type HoverArrowDir = 'up' | 'down' | 'left' | 'right';

interface HoverDestination {
  id: string;
  label: string;
  hint: string;
  direction: HoverArrowDir;
  kind: 'building' | 'transition' | 'action' | 'treasure' | 'secret';
  isTouchPreview?: boolean;
  anchorX: number;
  anchorY: number;
}

function getBuildingArrowDir(b: BuildingHitZone): HoverArrowDir {
  if (b.id === 'bldg_island_bridge') return 'right';
  if (b.id === 'bldg_tc_plaza_bridge') return 'down';
  return 'up';
}

function getBuildingKind(b: BuildingHitZone): HoverDestination['kind'] {
  if (b.id === 'bldg_island_bridge' || b.id === 'bldg_tc_plaza_bridge') return 'transition';
  return 'building';
}

function getHotspotArrowDir(spot: RoomHotspot): HoverArrowDir {
  if (spot.kind === 'room') {
    if (spot.y >= 82) return 'down';
    if (spot.x <= 24) return 'left';
    if (spot.x >= 76) return 'right';
  }
  return 'up';
}

function getHotspotHitSize(spot: RoomHotspot): { width: number; height: number } {
  if (spot.id === 'arena_to_volcano') {
    return { width: 11.5, height: 22 };
  }
  if (spot.id === 'arena_to_map') {
    return { width: 10, height: 19 };
  }
  if (spot.id === 'volcano_back') {
    return { width: 82, height: 14 };
  }
  if (spot.id === 'cafe_back') {
    return { width: 11.5, height: 54 };
  }
  if (spot.id === 'toy_shop_back') {
    return { width: 11.5, height: 64 };
  }
  if (spot.id === 'toy_shop_packs') {
    return { width: 20, height: 48 };
  }
  if (spot.id === 'toy_shop_collection') {
    return { width: 11, height: 22 };
  }
  if (spot.kind === 'treasure' || spot.kind === 'secret' || spot.kind === 'secret_object') {
    return { width: 12, height: 12 };
  }
  if (spot.kind === 'room' && spot.y >= 82) {
    return { width: 22, height: 14 };
  }
  if (spot.kind === 'room' && (spot.x <= 22 || spot.x >= 78)) {
    return { width: 16, height: 16 };
  }
  return { width: 16, height: 14 };
}

interface IceSparkle {
  id: number;
  x: number;
  y: number;
  kind: 'ice' | 'snow';
}

export function WorldCanvas({
  user,
  isAdmin,
  overlayOpen = false,
  wsConnected,
  onlineCount,
  currentRoomId,
  roomPlayers,
  roomCounts,
  homeData,
  ownedCosmetics,
  ownedCosmeticQuantities = {},
  seenCosmetics = [],
  unreadSocialCount,
  dailyReady,
  islandReady,
  islandClaims,
  discoveredSecrets,
  claimedSpecialMissions: _claimedSpecialMissions,
  friendUidSet,
  friendships = [],
  blockedUidSet,
  onlineUidSet,
  soundOn,
  a11yPrefs,
  onChangeA11y,
  onToggleSound,
  onSignOut,
  onJoinRoom,
  onMove,
  onSendChat,
  onSendEmote,
  onOpenOverlay,
  onClaimIsland,
  onDiscoverSecret,
  onDiscoverSecretObject,
  rewardBurst = null,
  onClaimMasterExplorer: _onClaimMasterExplorer,
  onOpenDM,
  onOpenTrade,
  onOpenGift,
  onChallengePlayer,
  onViewCollection,
  onAddFriend,
  onRespondFriend,
  onRemoveFriend,
  onBlockUser,
  onUnblockUser,
  onSaveHome,
  onBuyCosmetic,
  onEquipAvatar,
  onGiftFurniture,
  friends = [],
  onUpdateHomeDraft,
  userPets = [],
  petFedMap = {},
  catalogPets = [],
  onOpenPetShop,
  onOpenPets,
  onClickWorldPet,
  dojoMats = [],
  onJoinDojoMat,
  onLeaveDojoMat,
  onOpenDojoSensei,
}: WorldCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const selfWrapperRef = useRef<HTMLDivElement | null>(null);
  const walkLineRef = useRef<SVGLineElement | null>(null);
  const mysteryBoatFloatRef = useRef<HTMLSpanElement | null>(null);
  const mysteryBoatShadowRef = useRef<HTMLSpanElement | null>(null);
  const arenaBoatFloatRef = useRef<HTMLSpanElement | null>(null);
  const arenaBoatShadowRef = useRef<HTMLSpanElement | null>(null);
  const adventureBoatTargets = useMemo(
    () => ({
      mysteryFloatRef: mysteryBoatFloatRef,
      mysteryShadowRef: mysteryBoatShadowRef,
      arenaFloatRef: arenaBoatFloatRef,
      arenaShadowRef: arenaBoatShadowRef,
    }),
    [],
  );
  const [selfPos, setSelfPos] = useState<{ x: number; y: number }>({ x: 58, y: 78 });
  const [selfFacing, setSelfFacing] = useState<'left' | 'right'>('right');
  const [isWalking, setIsWalking] = useState(false);
  const [walkTarget, setWalkTarget] = useState<{ x: number; y: number } | null>(null);
  const [cafeDoorPulse, setCafeDoorPulse] = useState(false);

  useEffect(() => {
    if (currentRoomId !== 'snow_cafe') {
      setCafeDoorPulse(false);
      return;
    }
    setCafeDoorPulse(true);
    const t = window.setTimeout(() => setCafeDoorPulse(false), 1700);
    return () => window.clearTimeout(t);
  }, [currentRoomId]);
  const [homeEditing, setHomeEditing] = useState(false);
  const [activeHover, setActiveHover] = useState<HoverDestination | null>(null);
  const [iceSparkles, setIceSparkles] = useState<IceSparkle[]>([]);
  const cursorIndicatorRef = useRef<HTMLDivElement | null>(null);
  const cursorCoordsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPointerTypeRef = useRef<string>('mouse');

  const mobileDirRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const lastUiSyncRef = useRef(0);

  const [chatInput, setChatInput] = useState('');
  const [showPresets, setShowPresets] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [emoteTab, setEmoteTab] = useState<'all' | EmoteCategory>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [audioSettings, setAudioSettingsState] = useState(() => getAudioSettings());
  useEffect(() => {
    return subscribeAudioSettings((next) => setAudioSettingsState(next));
  }, []);
  const [selectedPlayer, setSelectedPlayer] = useState<WorldPlayerPresence | null>(null);
  const [activeNpc, setActiveNpc] = useState<WorldNpcDef | null>(null);
  const [kingDecreeIndex, setKingDecreeIndex] = useState<number | null>(null);
  const [kingBowed, setKingBowed] = useState(false);
  const [templeVeilKey, setTempleVeilKey] = useState(0);
  const prevRoomRef = useRef(currentRoomId);
  const [tick, setTick] = useState(0);

  const selfPosRef = useRef(selfPos);
  const selfFacingRef = useRef(selfFacing);
  const walkTargetRef = useRef(walkTarget);
  const keysRef = useRef<Set<string>>(new Set());
  const lastEmitRef = useRef(0);
  const lastSparkleRef = useRef(0);
  const walkingRef = useRef(false);
  const sparkleIdRef = useRef(0);

  // Smoothly following companion pet state per player uid
  const petPosRef = useRef<
    Record<string, { x: number; y: number; facing: 'left' | 'right'; moving: boolean }>
  >({});
  const [petPositions, setPetPositions] = useState<
    Record<string, { x: number; y: number; facing: 'left' | 'right'; moving: boolean }>
  >({});
  const roomPlayersRef = useRef<WorldPlayerPresence[]>(roomPlayers);
  roomPlayersRef.current = roomPlayers;
  const selfActivePet = useMemo(
    () => userPets.find((p) => p.status === 'following') || null,
    [userPets],
  );
  const selfActivePetRef = useRef<UserPet | null>(selfActivePet);
  selfActivePetRef.current = selfActivePet;

  // Reset local spawn position when room changes
  useEffect(() => {
    const prevRoom = prevRoomRef.current;
    prevRoomRef.current = currentRoomId;
    const isTempleTransition =
      (prevRoom === 'mystery_temple' && currentRoomId === 'mystery_temple_interior') ||
      (prevRoom === 'mystery_temple_interior' && currentRoomId === 'mystery_temple');
    let veilTimer: number | undefined;
    if (isTempleTransition && !a11yPrefs.reduceMotion) {
      setTempleVeilKey((k) => k + 1);
      veilTimer = window.setTimeout(() => setTempleVeilKey(0), 740);
    }
    setHomeEditing(false);
    setSelectedPlayer(null);
    setActiveNpc(null);
    setKingDecreeIndex(null);
    setKingBowed(false);
    setActiveHover(null);
    setWalkTarget(null);
    walkTargetRef.current = null;
    setIceSparkles([]);
    const mine = roomPlayers.find((p) => p.uid === user.uid);
    const defaultSpawn =
      currentRoomId === 'plaza'
        ? { x: 58, y: 78 }
        : currentRoomId === 'town_center'
          ? { x: 26, y: 80 }
          : currentRoomId === 'clothing_shop'
            ? { x: 50, y: 84 }
            : currentRoomId === 'mystery_temple'
              ? { x: 58, y: 66 }
              : currentRoomId === 'mystery_temple_interior'
                ? { x: 50, y: 84 }
                : { x: 50, y: 78 };
    const spawn = mine ? { x: mine.x, y: mine.y } : defaultSpawn;
    selfPosRef.current = spawn;
    setSelfPos(spawn);
    if (selfWrapperRef.current) {
      selfWrapperRef.current.style.left = `${spawn.x}%`;
      selfWrapperRef.current.style.top = `${spawn.y}%`;
      selfWrapperRef.current.style.zIndex = String(20 + Math.round(spawn.y));
    }
    if (mine) {
      selfFacingRef.current = mine.facing;
      setSelfFacing(mine.facing);
    }
    return () => {
      if (veilTimer !== undefined) window.clearTimeout(veilTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRoomId]);

  const isMysteryZone = MYSTERY_ZONE_ID_SET.has(currentRoomId);

  // Expire speech bubbles / emotes periodically
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Clear held world movement keys whenever an overlay/minigame opens
  useEffect(() => {
    if (overlayOpen) {
      keysRef.current.clear();
      setActiveHover(null);
    }
  }, [overlayOpen]);

  // Keyboard movement listeners using e.code so WASD works in BOTH Hebrew & English keyboard layouts!
  useEffect(() => {
    const mapCodeToDir = (code: string, key: string): string | null => {
      if (code === 'ArrowUp' || code === 'KeyW' || key === 'arrowup') return 'up';
      if (code === 'ArrowDown' || code === 'KeyS' || key === 'arrowdown') return 'down';
      if (code === 'ArrowLeft' || code === 'KeyA' || key === 'arrowleft') return 'left';
      if (code === 'ArrowRight' || code === 'KeyD' || key === 'arrowright') return 'right';
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (overlayOpen || e.defaultPrevented) return;
      const el = document.activeElement;
      const isTyping =
        el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
      if (isTyping) return;
      const dir = mapCodeToDir(e.code, e.key.toLowerCase());
      if (dir) {
        e.preventDefault();
        keysRef.current.add(dir);
        walkTargetRef.current = null;
        setWalkTarget(null);
      } else if (e.code === 'Escape' || e.key === 'Escape') {
        setShowSettings(false);
        setShowPresets(false);
        setShowEmotes(false);
        setSelectedPlayer(null);
        setActiveNpc(null);
        setActiveHover(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (overlayOpen) return;
      const dir = mapCodeToDir(e.code, e.key.toLowerCase());
      if (dir) keysRef.current.delete(dir);
    };
    const onBlur = () => {
      keysRef.current.clear();
      setActiveHover(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Smooth 60fps direct-DOM walking loop (no zoom, zero teleporting, zero React thrashing!)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const syncSelfDom = (x: number, y: number) => {
      const el = selfWrapperRef.current;
      if (el) {
        el.style.left = `${x.toFixed(3)}%`;
        el.style.top = `${y.toFixed(3)}%`;
        el.style.zIndex = String(20 + Math.round(y));
      }
      const line = walkLineRef.current;
      const target = walkTargetRef.current;
      if (line && target) {
        line.setAttribute('x1', x.toFixed(2));
        line.setAttribute('y1', y.toFixed(2));
        line.setAttribute('x2', target.x.toFixed(2));
        line.setAttribute('y2', target.y.toFixed(2));
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!homeEditing) {
        const keys = keysRef.current;
        let dx = mobileDirRef.current.dx;
        let dy = mobileDirRef.current.dy;
        if (dx === 0 && dy === 0) {
          if (keys.has('left')) dx -= 1;
          if (keys.has('right')) dx += 1;
          if (keys.has('up')) dy -= 1;
          if (keys.has('down')) dy += 1;
        }

        const onIce = isOnFrozenLake(currentRoomId, selfPosRef.current.x, selfPosRef.current.y);
        // Natural, clearly visible walking pace (slightly faster when gliding on the frozen lake)
        const speed = onIce ? 26 : 16;
        let moved = false;
        let nextX = selfPosRef.current.x;
        let nextY = selfPosRef.current.y;
        let nextFacing = selfFacingRef.current;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          nextX += (dx / len) * speed * dt;
          nextY += (dy / len) * (speed * 0.78) * dt;
          if (dx < 0) nextFacing = 'left';
          else if (dx > 0) nextFacing = 'right';
          moved = true;
        } else if (walkTargetRef.current) {
          const tdx = walkTargetRef.current.x - selfPosRef.current.x;
          const tdy = walkTargetRef.current.y - selfPosRef.current.y;
          const dist = Math.hypot(tdx, tdy);
          if (dist < 0.7) {
            nextX = walkTargetRef.current.x;
            nextY = walkTargetRef.current.y;
            walkTargetRef.current = null;
            setWalkTarget(null);
            selfPosRef.current = { x: nextX, y: nextY };
            syncSelfDom(nextX, nextY);
            setSelfPos({ x: nextX, y: nextY });
          } else {
            const stepLen = Math.min(dist, speed * dt);
            nextX += (tdx / dist) * stepLen;
            nextY += (tdy / dist) * stepLen;
            if (Math.abs(tdx) > 0.25) {
              nextFacing = tdx < 0 ? 'left' : 'right';
            }
            moved = true;
          }
        }

        if (moved) {
          const clamped = clampLocalPos(currentRoomId, nextX, nextY);
          selfPosRef.current = clamped;
          syncSelfDom(clamped.x, clamped.y);

          if (nextFacing !== selfFacingRef.current) {
            selfFacingRef.current = nextFacing;
            setSelfFacing(nextFacing);
          }
          if (!walkingRef.current) {
            walkingRef.current = true;
            setIsWalking(true);
          }
          // Throttle React state updates (~10Hz) so hotspots/ice HUD stay accurate without frame drops
          if (now - lastUiSyncRef.current > 100) {
            lastUiSyncRef.current = now;
            setSelfPos(clamped);
          }
          // Spawn ice ripples on the Frozen Lake or soft snow puffs behind footsteps
          if (!a11yPrefs.reduceMotion && now - lastSparkleRef.current > (onIce ? 140 : 220)) {
            lastSparkleRef.current = now;
            const id = ++sparkleIdRef.current;
            const kind: 'ice' | 'snow' = onIce ? 'ice' : 'snow';
            setIceSparkles((prev) => [...prev.slice(-10), { id, x: clamped.x, y: clamped.y, kind }]);
            window.setTimeout(() => {
              setIceSparkles((prev) => prev.filter((s) => s.id !== id));
            }, onIce ? 950 : 650);
          }
          if (now - lastEmitRef.current > 85) {
            lastEmitRef.current = now;
            onMove(clamped.x, clamped.y, nextFacing);
          }
        } else if (walkingRef.current) {
          walkingRef.current = false;
          setIsWalking(false);
          setSelfPos({ ...selfPosRef.current });
          onMove(selfPosRef.current.x, selfPosRef.current.y, selfFacingRef.current);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentRoomId, homeEditing, onMove, a11yPrefs.reduceMotion]);

  // Smooth companion pet following loop for ALL players in the room (self + remote)
  useEffect(() => {
    if (homeEditing) return;
    let rafId = 0;
    let lastTime = performance.now();
    let lastCommit = 0;

    const tickPets = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      const targets: Array<{
        uid: string;
        ownerX: number;
        ownerY: number;
        ownerFacing: 'left' | 'right';
      }> = [];

      if (selfActivePetRef.current) {
        targets.push({
          uid: user.uid,
          ownerX: selfPosRef.current.x,
          ownerY: selfPosRef.current.y,
          ownerFacing: selfFacingRef.current,
        });
      }
      for (const p of roomPlayersRef.current) {
        if (p.uid === user.uid || !p.activePet) continue;
        targets.push({
          uid: p.uid,
          ownerX: p.x,
          ownerY: p.y,
          ownerFacing: p.facing,
        });
      }

      if (targets.length > 0) {
        const smoothing = 1 - Math.exp(-5.4 * dt);
        let changed = false;
        const activeSet = new Set<string>();
        for (const t of targets) {
          activeSet.add(t.uid);
          const offsetX = t.ownerFacing === 'right' ? -7.8 : 7.8;
          const goalX = Math.max(4, Math.min(96, t.ownerX + offsetX));
          const goalY = Math.max(18, Math.min(95, t.ownerY + 1.4));
          const cur = petPosRef.current[t.uid];
          if (!cur) {
            petPosRef.current[t.uid] = {
              x: goalX,
              y: goalY,
              facing: t.ownerFacing,
              moving: false,
            };
            changed = true;
            continue;
          }
          const dx = goalX - cur.x;
          const dy = goalY - cur.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.35) {
            const nx = cur.x + dx * smoothing;
            const ny = cur.y + dy * smoothing;
            const nextFacing = Math.abs(dx) > 0.15 ? (dx < 0 ? 'left' : 'right') : cur.facing;
            petPosRef.current[t.uid] = { x: nx, y: ny, facing: nextFacing, moving: dist > 0.85 };
            changed = true;
          } else if (cur.moving || cur.facing !== t.ownerFacing) {
            petPosRef.current[t.uid] = { ...cur, facing: t.ownerFacing, moving: false };
            changed = true;
          }
        }
        for (const key of Object.keys(petPosRef.current)) {
          if (!activeSet.has(key)) {
            delete petPosRef.current[key];
            changed = true;
          }
        }
        if (changed && now - lastCommit >= 38) {
          lastCommit = now;
          setPetPositions({ ...petPosRef.current });
        }
      }
      rafId = window.requestAnimationFrame(tickPets);
    };

    rafId = window.requestAnimationFrame(tickPets);
    return () => window.cancelAnimationFrame(rafId);
  }, [homeEditing, user.uid, currentRoomId]);

  const isPlaza = currentRoomId === 'plaza';
  const isTownCenter = currentRoomId === 'town_center';
  const isClothingShop = currentRoomId === 'clothing_shop';
  const isHome = currentRoomId.startsWith('home_');
  const activeOrenQuote = OREN_DIVA_QUOTES[Math.floor(tick / 6) % OREN_DIVA_QUOTES.length];
  const selfOnIce = isOnFrozenLake(currentRoomId, selfPos.x, selfPos.y);
  const hotspots = ROOM_HOTSPOTS[currentRoomId] || [];

  const nearbyHotspot = useMemo(() => {
    let best: RoomHotspot | null = null;
    let bestDist = 11.5;
    for (const h of hotspots) {
      const d = Math.hypot(h.x - selfPos.x, h.y - selfPos.y);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }, [hotspots, selfPos.x, selfPos.y]);

  const triggerBuildingAction = (action: BuildingHitZone['action']) => {
    if (action === 'open_packs') onJoinRoom('card_shop');
    else if (action === 'open_arena') onJoinRoom('dojo');
    else if (action === 'open_avatar') onJoinRoom('clothing_shop');
    else if (action === 'open_map') onJoinRoom('island');
    else if (action === 'open_town_center') onJoinRoom('town_center');
    else if (action === 'open_pet_shop') onJoinRoom('pet_shop');
    else if (action === 'open_snow_cafe') onJoinRoom('snow_cafe');
    else if (action === 'open_toy_shop') onJoinRoom('toy_shop');
    else if (action === 'open_plaza') onJoinRoom('plaza');
    else if (action === 'my_home') onJoinRoom(`home_${user.uid}`);
  };

  const triggerHotspot = (spot: RoomHotspot) => {
    if (spot.kind === 'room') {
      onJoinRoom(spot.target);
    } else if (spot.kind === 'treasure') {
      onClaimIsland(spot.target || currentRoomId);
    } else if (spot.kind === 'secret') {
      onDiscoverSecret(spot.target);
    } else if (spot.kind === 'secret_object') {
      onDiscoverSecretObject?.(spot.target);
    } else if (spot.target === 'my_home') {
      onJoinRoom(`home_${user.uid}`);
    } else if (spot.target === 'open_map') {
      onOpenOverlay('map');
    } else if (spot.target === 'open_arena') {
      onOpenOverlay('arena');
    } else if (spot.target === 'open_packs') {
      onOpenOverlay('packs');
    } else if (spot.target === 'open_pet_shop') {
      if (onOpenPetShop) onOpenPetShop();
      else onOpenOverlay('pet_shop');
    } else if (spot.target === 'open_collection') {
      onOpenOverlay('collection');
    } else if (spot.target === 'open_avatar') {
      if (currentRoomId === 'clothing_shop') {
        onOpenOverlay('clothing_catalog');
      } else {
        const selfPresence = renderPlayers.find((rp) => rp.uid === user.uid);
        if (selfPresence) setSelectedPlayer(selfPresence);
      }
    } else if (spot.target === 'open_friends') {
      onOpenOverlay('friends');
    } else if (spot.target === 'open_daily') {
      onOpenOverlay('daily');
    } else if (spot.target === 'open_leaderboard') {
      onOpenOverlay('leaderboard');
    } else if (spot.target === 'open_surf_game') {
      onOpenOverlay('surf_game');
    } else if (spot.target === 'open_whos_there') {
      onOpenOverlay('whos_there');
    } else if (spot.target === 'open_arena_champion') {
      onOpenOverlay('arena_champion');
    } else if (spot.target === 'open_lava_escape_game') {
      onOpenOverlay('lava_escape_game');
    } else if (spot.target === 'open_bomb_it') {
      onOpenOverlay('bomb_it');
    } else if (spot.target === 'claim_island') {
      onClaimIsland('island');
    }
  };

  const positionCursorIndicator = (clientX: number, clientY: number) => {
    cursorCoordsRef.current = { x: clientX, y: clientY };
    const el = cursorIndicatorRef.current;
    if (!el) return;
    const width = el.offsetWidth || 168;
    const height = el.offsetHeight || 52;
    const stageRect = stageRef.current?.getBoundingClientRect();
    const originX = stageRect ? stageRect.left : 0;
    const originY = stageRect ? stageRect.top : 0;
    const vw = stageRect ? stageRect.width : window.innerWidth;
    const vh = stageRect ? stageRect.height : window.innerHeight;
    const localX = clientX - originX;
    const localY = clientY - originY;
    let x = localX + 18;
    let y = localY - height - 10;
    if (x + width > vw - 10) x = localX - width - 16;
    if (x < 10) x = 10;
    if (y < 10) y = localY + 22;
    if (y + height > vh - 10) y = vh - height - 10;
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  };

  useEffect(() => {
    if (!activeHover || activeHover.isTouchPreview) return;
    const raf = window.requestAnimationFrame(() => {
      positionCursorIndicator(cursorCoordsRef.current.x, cursorCoordsRef.current.y);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeHover]);

  const handleHotspotPointerDown = (e: React.PointerEvent) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse';
  };

  const handleHotspotEnter = (e: React.PointerEvent, dest: HoverDestination) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse';
    if (e.pointerType === 'touch') return;
    cursorCoordsRef.current = { x: e.clientX, y: e.clientY };
    setActiveHover(dest);
    positionCursorIndicator(e.clientX, e.clientY);
  };

  const handleHotspotMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    positionCursorIndicator(e.clientX, e.clientY);
  };

  const handleHotspotLeave = (e: React.PointerEvent, id: string) => {
    if (e.pointerType === 'touch') return;
    setActiveHover((prev) => (prev?.id === id && !prev.isTouchPreview ? null : prev));
  };

  const handleHotspotClick = (
    e: React.MouseEvent,
    dest: HoverDestination,
    actionFn: () => void,
  ) => {
    e.stopPropagation();
    setSelectedPlayer(null);
    setActiveNpc(null);
    setShowPresets(false);
    setShowEmotes(false);
    setShowSettings(false);
    if (lastPointerTypeRef.current === 'touch') {
      if (activeHover?.isTouchPreview && activeHover.id === dest.id) {
        setActiveHover(null);
        actionFn();
      } else {
        const touchHint =
          dest.kind === 'transition'
            ? 'הקש שוב למעבר'
            : dest.kind === 'treasure'
              ? dest.hint === 'נפתח שוב בקרוב'
                ? 'נפתח שוב בקרוב'
                : 'הקש שוב לאיסוף'
              : dest.kind === 'secret'
                ? dest.hint === 'התגלה ✓'
                  ? 'התגלה ✓'
                  : 'הקש שוב לגילוי'
                : dest.kind === 'action'
                  ? 'הקש שוב לפתיחה'
                  : 'הקש שוב לכניסה';
        setActiveHover({
          ...dest,
          isTouchPreview: true,
          hint: touchHint,
        });
      }
      return;
    }
    setActiveHover(null);
    actionFn();
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (homeEditing || !stageRef.current) return;
    setSelectedPlayer(null);
    setActiveNpc(null);
    setActiveHover(null);
    setShowPresets(false);
    setShowEmotes(false);
    setShowSettings(false);
    const rect = stageRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const target = clampLocalPos(currentRoomId, rawX, rawY);
    const dx = target.x - selfPosRef.current.x;
    if (Math.abs(dx) > 0.25) {
      const nextFacing = dx < 0 ? 'left' : 'right';
      selfFacingRef.current = nextFacing;
      setSelfFacing(nextFacing);
    }
    walkTargetRef.current = target;
    setWalkTarget(target);
    if (!walkingRef.current) {
      walkingRef.current = true;
      setIsWalking(true);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatInput('');
  };

  const roomMeta = BASE_ROOMS.find((r) => r.id === currentRoomId);
  const roomNpcs = useMemo(() => WORLD_NPCS.filter((n) => n.roomId === currentRoomId), [currentRoomId]);
  const secretSet = useMemo(() => new Set(discoveredSecrets), [discoveredSecrets]);
  const discoveredCount = useMemo(
    () => ISLAND_SECRETS.filter((s) => secretSet.has(s.id)).length,
    [secretSet],
  );
  const bgImg = !isHome
    ? WORLD_ROOM_IMAGES[currentRoomId as keyof typeof WORLD_ROOM_IMAGES] || WORLD_ROOM_IMAGES.plaza
    : null;
  const ambient = isHome ? 'none' : roomMeta?.ambient || 'none';
  const showSnow = ambient === 'snow';

  const isChestReady = (islandId: string) => {
    if (islandId === 'island') {
      return islandReady || Date.now() - (islandClaims.island || 0) >= ISLAND_COOLDOWN_MS;
    }
    return Date.now() - (islandClaims[islandId] || 0) >= ISLAND_COOLDOWN_MS;
  };

  const selfServerRecord = roomPlayers.find((p) => p.uid === user.uid);
  const renderPlayers = useMemo(() => {
    const others = roomPlayers.filter((p) => p.uid !== user.uid);
    const selfEntry: WorldPlayerPresence = {
      uid: user.uid,
      username: user.username,
      roomId: currentRoomId,
      x: selfPos.x,
      y: selfPos.y,
      facing: selfFacing,
      level: user.level,
      rating: user.rating,
      avatarSpecies: user.avatarSpecies || 'species_fluff',
      avatarColor: user.avatarColor || 'color_sky',
      avatarEyeColor: user.avatarEyeColor || 'eyecolor_ink',
      avatarEyes: user.avatarEyes || 'eyes_happy',
      avatarExpression: user.avatarExpression || 'expr_smile',
      avatarHat: user.avatarHat || 'hat_none',
      avatarOutfit: user.avatarOutfit || 'outfit_scarf',
      avatarShirt: user.avatarShirt || 'shirt_none',
      avatarPants: user.avatarPants || 'pants_none',
      avatarShoes: user.avatarShoes || 'shoes_none',
      avatarGlasses: user.avatarGlasses || 'glasses_none',
      avatarCostume: user.avatarCostume || 'costume_none',
      avatarAccessory: user.avatarAccessory || 'acc_none',
      chatText: selfServerRecord?.chatText,
      chatAt: selfServerRecord?.chatAt,
      emote: selfServerRecord?.emote,
      emoteAt: selfServerRecord?.emoteAt,
      activePet: selfActivePet
        ? {
            instanceId: selfActivePet.id,
            petId: selfActivePet.petId,
            name: selfActivePet.customName,
            speciesName: selfActivePet.speciesName,
            imageUrl: selfActivePet.imageUrl,
            rarity: selfActivePet.rarity,
            moveStyle: selfActivePet.moveStyle,
            happiness: selfActivePet.happiness,
            hunger: selfActivePet.hunger,
            lastFedAt: selfActivePet.lastFedAt,
          }
        : null,
    };
    const scenePlayers =
      currentRoomId === OREN_BUILDER_ROOM_ID && !others.some((p) => p.uid === OREN_BUILDER_PLAYER.uid)
        ? [...others, OREN_BUILDER_PLAYER]
        : others;
    return [...scenePlayers, selfEntry].sort((a, b) => a.y - b.y);
  }, [roomPlayers, user, currentRoomId, selfPos.x, selfPos.y, selfFacing, selfServerRecord, selfActivePet]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky-200 select-none" dir="rtl">
      {/* Main Interactive World Stage — isolated stacking context so Y-sorted players/pets/NPCs never leak above HUD/modals */}
      <div
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setActiveHover(null);
        }}
        className="relative z-0 isolate w-full h-full overflow-hidden"
        aria-label={`עולם משחק: ${isHome ? `המערה של ${homeData?.ownerUsername || ''}` : roomMeta?.name || currentRoomId}`}
      >
        {/* World Stage (stationary full-viewport view across all locations) */}
        <div
          ref={stageRef}
          onClick={handleStageClick}
          className={`absolute inset-0 w-full h-full ${homeEditing ? '' : 'cursor-pointer'}`}
        >
          {isHome && homeData ? (
            <HomeInterior
              ownerUsername={homeData.ownerUsername}
              isOwner={homeData.isOwner}
              roomTheme={homeData.roomTheme}
              items={homeData.items}
              ownerPets={homeData.ownerPets || []}
              petFedMap={petFedMap}
              ownedCosmetics={ownedCosmetics}
              ownedCosmeticQuantities={ownedCosmeticQuantities}
              coins={user.coins}
              editing={homeEditing}
              friends={friends}
              onToggleEditing={setHomeEditing}
              onChangeDraft={onUpdateHomeDraft}
              onSaveHome={onSaveHome}
              onBuyCosmetic={onBuyCosmetic}
              onGiftFurniture={onGiftFurniture}
              onClickPet={(pet) => onClickWorldPet?.(homeData.ownerUid, homeData.ownerUsername, pet)}
              onBackToPlaza={() => onJoinRoom('plaza')}
              reduceMotion={a11yPrefs.reduceMotion}
            />
          ) : (
            bgImg && (
              <img
                src={bgImg}
                alt={roomMeta?.name || 'עיירת השלג'}
                draggable={false}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              />
            )
          )}

          {/* Living animated ocean, shoreline foam, tidepool & ambience for Secret Beach (strictly behind characters/hotspots) */}
          {currentRoomId === 'mystery_beach' && (
            <>
              <SecretBeachScene reduceMotion={a11yPrefs.reduceMotion} />
              {/* Illustrated Surfboard Rental Station ("תופסי הגלים") on the Secret Beach sand */}
              {(() => {
                const surfDest: HoverDestination = {
                  id: 'beach_surf_game',
                  label: 'תופסי הגלים',
                  hint: 'לחץ להתחיל לגלוש',
                  direction: 'up',
                  kind: 'action',
                  anchorX: 41,
                  anchorY: 66,
                };
                const isNearSurf = nearbyHotspot?.id === 'beach_surf_game';
                return (
                  <button
                    type="button"
                    aria-label="תופסי הגלים - עמדת גלישה"
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, surfDest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, surfDest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, surfDest.id)}
                    onClick={(e) => handleHotspotClick(e, surfDest, () => onOpenOverlay('surf_game'))}
                    style={{
                      left: '41%',
                      top: '75.5%',
                      transform: 'translate(-50%, -94%)',
                    }}
                    className="group absolute z-[18] w-[124px] sm:w-[162px] md:w-[186px] bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-2xl"
                  >
                    {/* Grounded twilight sand contact shadow */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[92%] h-[16%] rounded-full bg-slate-950/50 blur-[5px]"
                    />
                    {/* Warm pulsing lantern halo matching the Secret Beach campfire & ship */}
                    {!a11yPrefs.reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="gz-aura-pulse pointer-events-none absolute left-[52%] top-[52%] -translate-x-1/2 -translate-y-1/2 w-[36%] h-[36%] rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(251,191,36,0.44) 0%, rgba(249,115,22,0.12) 55%, transparent 78%)',
                          animationDuration: '2.7s',
                        }}
                      />
                    )}
                    <img
                      src="/assets/surf/surf_rental_shack.png"
                      alt="עמדת השכרת גלשנים - תופסי הגלים"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-auto block drop-shadow-[0_6px_12px_rgba(4,24,42,0.45)] brightness-[0.89] contrast-[1.04] transition-transform duration-200 group-hover:scale-[1.05]"
                    />
                    {/* Painted Hebrew signboard caption aligned onto the wooden blank sign */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-20 left-[51%] top-[24%] -translate-x-1/2 w-[34%] text-center text-[9px] sm:text-[11px] font-black text-[#3B1E08] leading-none whitespace-nowrap drop-shadow-[0_1px_0_rgba(255,236,179,0.7)]"
                    >
                      תופסי הגלים
                    </span>
                    {/* Subtle existing-style interaction indicator when player walks right up to the station */}
                    {isNearSurf && !activeHover && (
                      <span
                        aria-live="polite"
                        className="pointer-events-none absolute z-30 -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#4A2E1B] shadow-md px-2.5 py-1 text-[11px] font-black text-[#3A2418] gz-cp-badge-in"
                      >
                        תופסי הגלים · לחץ או E
                      </span>
                    )}
                  </button>
                );
              })()}
            </>
          )}

          {/* Living animated dual waterfalls, underground lagoon, splashes & crystal glows for Hidden Cave (strictly behind characters/hotspots) */}
          {currentRoomId === 'mystery_cave' && (
            <HiddenCaveScene reduceMotion={a11yPrefs.reduceMotion} />
          )}

          {/* Living dark enchanted forest fog, mushrooms, spores, fireflies, spooky eyes & mist for Whispering Forest */}
          {currentRoomId === 'mystery_forest' && (
            <>
              <WhisperingForestScene reduceMotion={a11yPrefs.reduceMotion} />
              {/* Illustrated Haunted Tree Arcade Booth ("מי שם?!") in Whispering Forest */}
              {(() => {
                const whosThereDest: HoverDestination = {
                  id: 'mforest_whos_there_game',
                  label: 'מי שם?!',
                  hint: 'לחץ לפתוח את המשחק',
                  direction: 'up',
                  kind: 'action',
                  anchorX: 32,
                  anchorY: 64,
                };
                const isNearWhosThere = nearbyHotspot?.id === 'mforest_whos_there_game';
                return (
                  <button
                    type="button"
                    aria-label="מי שם?! - משחק ארקייד ביער הלחישות"
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, whosThereDest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, whosThereDest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, whosThereDest.id)}
                    onClick={(e) =>
                      handleHotspotClick(e, whosThereDest, () => onOpenOverlay('whos_there'))
                    }
                    style={{
                      left: '32%',
                      top: '76.5%',
                      transform: 'translate(-50%, -94%)',
                    }}
                    className="group absolute z-[18] w-[124px] sm:w-[156px] md:w-[178px] bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-300 rounded-2xl"
                  >
                    {/* Grounded mossy forest contact shadow */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[88%] h-[14%] rounded-full bg-slate-950/65 blur-[6px]"
                    />
                    {/* Pulsing arcane teal/violet glow inside the hollow arcade screen */}
                    {!a11yPrefs.reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="gz-aura-pulse pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-[48%] h-[42%] rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(45,212,191,0.44) 0%, rgba(168,85,247,0.18) 54%, transparent 78%)',
                          animationDuration: '2.9s',
                        }}
                      />
                    )}
                    <img
                      src="/assets/whos_there/forest_booth.png"
                      alt="עמדת משחק מי שם?! ביער הלחישות"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-auto block drop-shadow-[0_8px_16px_rgba(3,6,18,0.62)] brightness-[0.94] contrast-[1.06] transition-transform duration-200 group-hover:scale-[1.05]"
                    />
                    {/* Painted Hebrew signboard aligned cleanly on the wooden hanging sign */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-20 left-1/2 top-[25%] -translate-x-1/2 w-[44%] text-center text-[11px] sm:text-[13px] md:text-[15px] font-black text-[#2B1506] leading-none whitespace-nowrap drop-shadow-[0_1px_0_rgba(255,232,174,0.8)]"
                    >
                      מי שם?!
                    </span>
                    {isNearWhosThere && !activeHover && (
                      <span
                        aria-live="polite"
                        className="pointer-events-none absolute z-30 -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#0F1328]/95 border-2 border-purple-300/70 shadow-md px-2.5 py-1 text-[11px] font-black text-amber-200 gz-cp-badge-in"
                      >
                        מי שם?! · לחץ או E
                      </span>
                    )}
                  </button>
                );
              })()}
            </>
          )}

          {/* Living wildwood waterfall, pond ripples, fog, sunbeams, glowing mushrooms, spores & fireflies for Monster Forest */}
          {currentRoomId === 'monster_forest' && (
            <MonsterForestScene reduceMotion={a11yPrefs.reduceMotion} />
          )}

          {/* Living grand colosseum Tournament Arena: fluttering flags, spectators, flames, spotlights, platform energy, confetti & dust */}
          {currentRoomId === 'arena' && (
            <>
              <TournamentArenaScene reduceMotion={a11yPrefs.reduceMotion} />
              {/* Illustrated Gladiator Challenge Board ("לוח האתגרים של הגלדיאטורים" — "אלוף הזירה") */}
              {(() => {
                const arenaBoardDest: HoverDestination = {
                  id: 'arena_champion_game',
                  label: 'היכנס לאלוף הזירה',
                  hint: 'לחץ לכניסה למשחק הלחימה',
                  direction: 'up',
                  kind: 'action',
                  anchorX: 26,
                  anchorY: 59,
                };
                const isNearArenaBoard = nearbyHotspot?.id === 'arena_champion_game';
                const boardSparkles = [
                  { left: '54.5%', top: '9.5%', size: 'w-3 h-3 sm:w-3.5 sm:h-3.5', delay: '0s', dur: '2.7s' },
                  { left: '36.5%', top: '12.5%', size: 'w-2.5 h-2.5 sm:w-3 sm:h-3', delay: '0.9s', dur: '3.1s' },
                  { left: '72.0%', top: '13.5%', size: 'w-2.5 h-2.5 sm:w-3 sm:h-3', delay: '1.6s', dur: '2.9s' },
                  { left: '18.5%', top: '65.0%', size: 'w-2.5 h-2.5 sm:w-3 sm:h-3', delay: '0.5s', dur: '3.3s' },
                  { left: '90.0%', top: '61.5%', size: 'w-2.5 h-2.5 sm:w-3 sm:h-3', delay: '1.9s', dur: '2.6s' },
                ];
                return (
                  <button
                    type="button"
                    aria-label="היכנס לאלוף הזירה - לוח האתגרים של הגלדיאטורים"
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, arenaBoardDest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, arenaBoardDest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, arenaBoardDest.id)}
                    onClick={(e) =>
                      handleHotspotClick(e, arenaBoardDest, () => onOpenOverlay('arena_champion'))
                    }
                    style={{
                      left: '26%',
                      top: '68.5%',
                      transform: 'translate(-50%, -94%)',
                    }}
                    className="group absolute z-[16] w-[114px] sm:w-[136px] md:w-[154px] lg:w-[168px] bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                  >
                    {/* Grounded afternoon contact shadows aligned beneath both stone plinth feet */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[0.5%] left-[21%] -translate-x-1/2 w-[32%] h-[8%] rounded-full bg-[#3A220A]/55 blur-[5px] transition-opacity duration-200 group-hover:bg-[#3A220A]/70"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[8.5%] left-[86%] -translate-x-1/2 w-[26%] h-[7%] rounded-full bg-[#3A220A]/48 blur-[5px] transition-opacity duration-200 group-hover:bg-[#3A220A]/62"
                    />
                    {/* Soft golden ambient aura behind the board frame */}
                    {!a11yPrefs.reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="gz-board-glow pointer-events-none absolute left-[52%] top-[44%] w-[94%] h-[76%] rounded-full blur-[10px]"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, rgba(253,224,71,0.34) 0%, rgba(245,158,11,0.12) 55%, transparent 80%)',
                        }}
                      />
                    )}
                    {/* Subtle golden halo pulsing behind the blank bronze-and-gold title plaque */}
                    {!a11yPrefs.reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="gz-board-glow pointer-events-none absolute left-[54.5%] top-[34%] w-[54%] h-[20%] rounded-full blur-[6px]"
                        style={{
                          animationDelay: '1.1s',
                          background:
                            'radial-gradient(ellipse at center, rgba(254,240,138,0.52) 0%, rgba(245,158,11,0.16) 62%, transparent 86%)',
                        }}
                      />
                    )}
                    {/* Main hand-illustrated Gladiator Challenge Board asset */}
                    <img
                      src="/assets/arena/gladiator_challenge_board.png"
                      alt="לוח האתגרים של הגלדיאטורים - אלוף הזירה"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-auto block drop-shadow-[0_10px_14px_rgba(32,18,6,0.40)] brightness-[0.98] contrast-[1.03] transition-all duration-200 group-hover:scale-[1.045] group-hover:brightness-[1.07] group-hover:drop-shadow-[0_12px_20px_rgba(245,158,11,0.42)]"
                    />
                    {/* Crisp engraved Hebrew inscription aligned onto the curved dark-bronze plaque */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-20 left-[54.5%] top-[34.2%] w-[44%] text-center text-[9.5px] sm:text-[11px] md:text-[12.5px] lg:text-[13.5px] font-black text-[#FFF7D6] leading-none whitespace-nowrap transition-transform duration-200 group-hover:scale-[1.05]"
                      style={{
                        transform: 'translate(-50%, -50%) perspective(240px) rotateY(14deg) rotate(1deg)',
                        textShadow:
                          '0 1.5px 0 #3B1F06, 0 -1px 0 rgba(69,26,3,0.88), 0 0 8px rgba(253,224,71,0.68)',
                      }}
                    >
                      אלוף הזירה
                    </span>
                    {/* Subtle golden diamond sparkles on the helmet, swords, and twin trophies */}
                    {!a11yPrefs.reduceMotion && (
                      <>
                        {boardSparkles.map((sp, idx) => (
                          <span
                            key={`board_sp_${idx}`}
                            aria-hidden="true"
                            className={`gz-board-sparkle pointer-events-none absolute z-20 ${sp.size}`}
                            style={{
                              left: sp.left,
                              top: sp.top,
                              animationDelay: sp.delay,
                              animationDuration: sp.dur,
                            }}
                          >
                            <svg viewBox="0 0 24 24" className="w-full h-full drop-shadow-[0_0_5px_rgba(253,224,71,0.9)]">
                              <path
                                d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z"
                                fill="#FFFBEB"
                              />
                            </svg>
                          </span>
                        ))}
                      </>
                    )}
                    {/* In-world proximity indicator when the player approaches the challenge board */}
                    {isNearArenaBoard && !activeHover && (
                      <span
                        aria-live="polite"
                        className="pointer-events-none absolute z-30 -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#2A1808]/95 border-2 border-amber-300/85 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3 py-1 text-[11px] sm:text-xs font-black text-amber-200 gz-cp-badge-in"
                      >
                        היכנס לאלוף הזירה
                      </span>
                    )}
                  </button>
                );
              })()}
            </>
          )}

          {/* Living Volcano Island: flowing lava rivers/waterfalls, bubbling pools, pulsing cracks, crater smoke, mini eruptions, crystals, embers & ash */}
          {/* Interactive "פוצץ אותה!" (Bomb It) Portal Barrel inside Excavation Site */}
          {currentRoomId === 'mystery_excavation' &&
            (() => {
              const bombItDest: HoverDestination = {
                id: 'excav_bomb_it',
                label: 'פוצץ אותה!',
                hint: 'לחץ לכניסה למשחק הפצצות',
                direction: 'up',
                kind: 'action',
                anchorX: 34,
                anchorY: 64,
              };
              const isNearBombIt = nearbyHotspot?.id === 'excav_bomb_it';
              return (
                <button
                  type="button"
                  aria-label="כניסה למשחק פוצץ אותה"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, bombItDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, bombItDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, bombItDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, bombItDest, () => onOpenOverlay('bomb_it'))
                  }
                  style={{
                    left: '34%',
                    top: '74%',
                    transform: 'translate(-50%, -86%)',
                  }}
                  className="group absolute z-[17] w-[76px] sm:w-[92px] md:w-[104px] bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                >
                  {/* Grounded desert contact shadow */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[78%] h-[13%] rounded-full bg-[#3A220A]/55 blur-[5px]"
                  />
                  {/* Warm inviting amber aura */}
                  {!a11yPrefs.reduceMotion && (
                    <span
                      aria-hidden="true"
                      className="gz-board-glow pointer-events-none absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 w-[112%] h-[96%] rounded-full blur-[11px]"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(251,146,60,0.42) 0%, rgba(253,224,71,0.18) 55%, transparent 80%)',
                      }}
                    />
                  )}
                  <img
                    src="/assets/bomb_it/excav_bomb_barrel.png"
                    alt="פוצץ אותה!"
                    draggable={false}
                    className="relative z-[2] block w-full h-auto object-contain transition-transform duration-200 group-hover:scale-108 group-active:scale-95 drop-shadow-[0_6px_12px_rgba(30,15,5,0.45)]"
                  />
                  <span
                    className={`pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-[4] whitespace-nowrap rounded-full border-2 border-amber-200 bg-gradient-to-b from-orange-500 to-red-600 px-2.5 py-0.5 text-[11px] font-black text-white shadow-lg transition-all duration-200 ${
                      isNearBombIt
                        ? 'opacity-100 -translate-y-1 scale-105'
                        : 'opacity-90 group-hover:opacity-100 group-hover:-translate-y-1'
                    }`}
                  >
                    פוצץ אותה!
                  </span>
                </button>
              );
            })()}

          {currentRoomId === 'volcano_island' && (
            <>
              <VolcanoIslandScene reduceMotion={a11yPrefs.reduceMotion} />
              {(() => {
                const lavaEscapeDest: HoverDestination = {
                  id: 'volcano_lava_escape',
                  label: 'בריחה מהלבה',
                  hint: 'לחץ להתחיל טיפוס וולקני',
                  direction: 'up',
                  kind: 'action',
                  anchorX: 31.5,
                  anchorY: 47,
                };
                const isNearEscapePortal = nearbyHotspot?.id === 'volcano_lava_escape';
                return (
                  <button
                    type="button"
                    aria-label="בריחה מהלבה - משחק טיפוס וולקני באי הר הגעש"
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, lavaEscapeDest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, lavaEscapeDest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, lavaEscapeDest.id)}
                    onClick={(e) =>
                      handleHotspotClick(e, lavaEscapeDest, () => onOpenOverlay('lava_escape_game'))
                    }
                    style={{
                      left: '31.5%',
                      top: '53.5%',
                      transform: 'translate(-50%, -62%)',
                    }}
                    className="group absolute z-[17] w-[108px] sm:w-[128px] md:w-[144px] bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                  >
                    {/* Warm molten glow halo beneath floating volcanic stones */}
                    {!a11yPrefs.reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-[64%] -translate-x-1/2 -translate-y-1/2 w-[112%] h-[68%] rounded-full blur-[10px] animate-pulse"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, rgba(254,240,138,0.52) 0%, rgba(249,115,22,0.42) 48%, transparent 80%)',
                        }}
                      />
                    )}

                    {/* Illustrated floating basalt platforms over rising lava portal badge */}
                    <div
                      className={`relative z-10 flex flex-col items-center transition-transform duration-200 group-hover:scale-[1.06] ${
                        !a11yPrefs.reduceMotion ? 'gz-lava-escape-float' : ''
                      }`}
                    >
                      <span
                        className="mb-[-6px] z-20 whitespace-nowrap rounded-xl border-[3px] border-[#451A03] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#C2410C] px-2.5 py-0.5 text-[11px] sm:text-xs font-black text-[#451A03] shadow-[0_3px_0_#78350F,0_6px_12px_rgba(0,0,0,0.45)]"
                        style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
                      >
                        בריחה מהלבה
                      </span>
                      <img
                        src="/assets/lava_escape/portal_badge.png"
                        alt="בריחה מהלבה באי הר הגעש"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-[96px] sm:w-[116px] md:w-[132px] h-auto object-contain drop-shadow-[0_10px_14px_rgba(28,8,4,0.72)]"
                      />
                    </div>

                    {/* Proximity badge */}
                    {isNearEscapePortal && !activeHover && (
                      <span
                        aria-live="polite"
                        className="pointer-events-none absolute z-30 -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#2A1008]/95 border-2 border-amber-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3 py-1 text-[11px] sm:text-xs font-black text-amber-200 gz-cp-badge-in"
                      >
                        התחל בריחה מהלבה
                      </span>
                    )}
                  </button>
                );
              })()}
              {selfPos.y >= 84 && !activeHover && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJoinRoom('arena');
                  }}
                  style={{ left: `${Math.max(16, Math.min(84, selfPos.x))}%`, bottom: '6%' }}
                  className="absolute z-[28] -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#2A1008]/95 hover:bg-[#431407] border-2 border-amber-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3.5 py-1.5 text-xs font-black text-amber-200 inline-flex items-center gap-1.5 cursor-pointer gz-cp-badge-in"
                >
                  <span aria-hidden="true">↓</span>
                  <span>חזור לזירת הטורנירים</span>
                </button>
              )}
            </>
          )}

          {/* Living Crystal Island: pulsing crystals, light beams, sparkles, 3 waterfalls, splashes, lagoon ripples, stream flow, mist, swaying flora & magic motes */}
          {currentRoomId === 'crystal_island' && (
            <CrystalIslandScene reduceMotion={a11yPrefs.reduceMotion} />
          )}

          {/* Redesigned Gift Shop: vaulted oak hall, clipped winter window/door snow, pendant lanterns, grounded illustrated props, central special-gift podium & crimson exit door */}
          {currentRoomId === 'toy_shop' && (() => {
            const packsDest: HoverDestination = {
              id: 'toy_shop_packs',
              label: 'חבילות הפתעה',
              hint: 'חבילות קלפים ואספנות',
              direction: 'up',
              kind: 'action',
              anchorX: 50,
              anchorY: 46,
            };
            const collectionDest: HoverDestination = {
              id: 'toy_shop_collection',
              label: 'האוסף שלי',
              hint: 'צפה בכל הפריטים שלך',
              direction: 'left',
              kind: 'action',
              anchorX: 22.5,
              anchorY: 70,
            };
            const nearPacks =
              !activeHover &&
              Math.hypot(selfPos.x - 50, selfPos.y - 76) < 16;
            const nearCollection =
              !activeHover &&
              !nearPacks &&
              Math.hypot(selfPos.x - 22.5, selfPos.y - 78) < 14;
            const nearExitDoor =
              !activeHover &&
              selfPos.x >= 78 &&
              selfPos.y >= 54 &&
              selfPos.y <= 90;

            return (
              <>
                <ToyShopScene reduceMotion={a11yPrefs.reduceMotion} />

                {/* Decorative foreground wrapping basket & teddy bear on the herringbone oak floor */}
                <div
                  aria-hidden="true"
                  style={{ left: '9.5%', top: '96.5%', transform: 'translate(-50%, -100%)' }}
                  className="pointer-events-none absolute z-[13] w-[8.2%] min-w-[58px] max-w-[116px]"
                >
                  <span className="block absolute bottom-[4%] left-1/2 -translate-x-1/2 w-[82%] h-[14%] rounded-full bg-[#241309]/45 blur-[4px]" />
                  <img
                    src="/assets/gift_shop/gift_wrap_basket.png"
                    alt=""
                    draggable={false}
                    className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_10px_rgba(32,16,8,0.38)]"
                  />
                </div>

                {/* Decorative wrapped parcels & brass door chime tucked between the counter and crimson exit door */}
                <div
                  aria-hidden="true"
                  style={{ left: '82.8%', top: '89.5%', transform: 'translate(-50%, -100%)' }}
                  className="pointer-events-none absolute z-[11] w-[7.4%] min-w-[52px] max-w-[104px]"
                >
                  <span className="block absolute bottom-[4%] left-1/2 -translate-x-1/2 w-[84%] h-[16%] rounded-full bg-[#241309]/45 blur-[4px]" />
                  <img
                    src="/assets/gift_shop/gift_door_parcels.png"
                    alt=""
                    draggable={false}
                    className="relative z-10 w-full h-auto block select-none drop-shadow-[0_5px_9px_rgba(32,16,8,0.36)]"
                  />
                </div>

                {/* Decorative stacked surprise-pack tower resting on the front-left edge of the central burgundy rug */}
                <div
                  aria-hidden="true"
                  style={{ left: '39.6%', top: '82.5%', transform: 'translate(-50%, -100%)' }}
                  className="pointer-events-none absolute z-[12] w-[6.6%] min-w-[46px] max-w-[96px]"
                >
                  <span className="block absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[80%] h-[14%] rounded-full bg-[#241309]/48 blur-[4px]" />
                  <img
                    src="/assets/gift_shop/gift_packs_tower.png"
                    alt=""
                    draggable={false}
                    className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_11px_rgba(32,16,8,0.4)]"
                  />
                </div>

                {/* Interactive Collector Vitrine Cabinet — opens "האוסף שלי" */}
                <button
                  type="button"
                  aria-label="האוסף שלי"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, collectionDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, collectionDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, collectionDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, collectionDest, () => onOpenOverlay('collection'))
                  }
                  style={{ left: '22.5%', top: '85.5%', transform: 'translate(-50%, -100%)' }}
                  className="group absolute z-[12] w-[7.8%] min-w-[56px] max-w-[112px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none block absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[86%] h-[11%] rounded-full bg-[#241309]/48 blur-[4px]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    style={{
                      background:
                        'radial-gradient(ellipse at center, rgba(96,165,250,0.28) 0%, transparent 72%)',
                    }}
                  />
                  <img
                    src="/assets/gift_shop/gift_collector_vitrine.png"
                    alt="ארון אספנות - האוסף שלי"
                    draggable={false}
                    className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_12px_rgba(30,16,8,0.42)] transition-transform duration-200 group-hover:scale-[1.05] group-hover:brightness-[1.06]"
                  />
                </button>

                {/* Interactive Central Special-Gift Carousel Podium — opens "חבילות הפתעה" */}
                <button
                  type="button"
                  aria-label="חבילות הפתעה"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, packsDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, packsDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, packsDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, packsDest, () => onOpenOverlay('packs'))
                  }
                  style={{
                    left: '50%',
                    top: '52%',
                    width: '20%',
                    height: '48%',
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="group absolute z-[12] rounded-[28px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[28px] opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    style={{
                      background:
                        'radial-gradient(ellipse at 50% 58%, rgba(253,224,71,0.22) 0%, rgba(251,191,36,0.08) 46%, transparent 74%)',
                    }}
                  />
                </button>

                {/* Proximity label badges */}
                {nearPacks && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenOverlay('packs');
                    }}
                    style={{ left: '50%', top: '36%' }}
                    className="absolute z-[28] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl bg-[#2A140B]/95 hover:bg-[#3F1E10] border-2 border-amber-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.5)] px-3.5 py-1.5 text-xs font-black text-amber-100 inline-flex items-center gap-1.5 cursor-pointer gz-cp-badge-in"
                  >
                    <Gift className="w-3.5 h-3.5 text-amber-300" />
                    <span>חבילות הפתעה</span>
                  </button>
                )}

                {nearCollection && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenOverlay('collection');
                    }}
                    style={{ left: '22.5%', top: '57%' }}
                    className="absolute z-[28] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl bg-[#111E35]/95 hover:bg-[#192D4E] border-2 border-sky-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.5)] px-3.5 py-1.5 text-xs font-black text-sky-100 inline-flex items-center gap-1.5 cursor-pointer gz-cp-badge-in"
                  >
                    <span>האוסף שלי</span>
                  </button>
                )}

                {nearExitDoor && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onJoinRoom('town_center');
                    }}
                    style={{ right: '2%', top: '42%' }}
                    className="absolute z-[28] -translate-y-1/2 whitespace-nowrap rounded-xl bg-[#1E120A]/95 hover:bg-[#331E10] border-2 border-sky-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3.5 py-1.5 text-xs font-black text-sky-100 inline-flex items-center gap-1.5 cursor-pointer gz-cp-badge-in"
                  >
                    <span aria-hidden="true">→</span>
                    <span>חזור למרכז העיירה</span>
                  </button>
                )}
              </>
            );
          })()}

          {/* Living Layered Snow Cafe: animated fireplace, clock hands, window snowfall, swaying curtains/plants, dust motes & Y-sorted interactive furniture */}
          {currentRoomId === 'snow_cafe' && (
            <>
              <SnowCafeScene reduceMotion={a11yPrefs.reduceMotion} doorPulse={cafeDoorPulse} />
              <SnowCafeFurniture
                reduceMotion={a11yPrefs.reduceMotion}
                onClickCounter={() => onOpenOverlay('daily')}
                onWalkToSeat={(x, y) => {
                  const clamped = clampLocalPos('snow_cafe', x, y);
                  walkTargetRef.current = clamped;
                  setWalkTarget(clamped);
                }}
              />
              {selfPos.x >= 78 && selfPos.y >= 56 && selfPos.y <= 86 && !activeHover && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJoinRoom('town_center');
                  }}
                  style={{ right: '2%', top: '42%' }}
                  className="absolute z-[28] -translate-y-1/2 whitespace-nowrap rounded-xl bg-[#1E120A]/95 hover:bg-[#331E10] border-2 border-sky-300/90 shadow-[0_6px_16px_rgba(0,0,0,0.55)] px-3.5 py-1.5 text-xs font-black text-sky-100 inline-flex items-center gap-1.5 cursor-pointer gz-cp-badge-in"
                >
                  <span aria-hidden="true">→</span>
                  <span>חזור למרכז העיירה</span>
                </button>
              )}
            </>
          )}

          {/* Living Classic Japanese Dojo: sunbeams, window snow, glowing lanterns, Sensei aura & 3 live interactive battle mats */}
          {currentRoomId === 'dojo' && (
            <DojoScene
              reduceMotion={a11yPrefs.reduceMotion}
              mats={dojoMats}
              currentUserId={user.uid}
              onJoinMat={(matId) => onJoinDojoMat?.(matId)}
              onLeaveMat={() => onLeaveDojoMat?.()}
              nearSensei={Math.hypot(selfPos.x - 69, selfPos.y - 59) < 20}
            />
          )}

          {/* Traditional Japanese Ninja Card Shop: glowing lanterns, doorway snow, elemental banners, foil glints & clickable counter/shelves/showcase */}
          {currentRoomId === 'card_shop' && (
            <CardShopScene
              reduceMotion={a11yPrefs.reduceMotion}
              onOpenPacks={() => onOpenOverlay('packs')}
              onOpenCollection={() => onOpenOverlay('collection')}
              onExitToPlaza={() => onJoinRoom('plaza')}
            />
          )}

          {/* Underground Black-Market Pet Bazaar ("דוגי סטייל"): real GAMEZONE pets inside varied metal & wooden cages, with חציל אדיר centered on the untouched VIP pedestal */}
          {currentRoomId === 'pet_shop' && (
            <PetShopScene
              reduceMotion={a11yPrefs.reduceMotion}
              catalogPets={catalogPets}
              onOpenPetShop={(petId) => {
                if (onOpenPetShop) onOpenPetShop(petId);
                else onOpenOverlay('pet_shop');
              }}
            />
          )}

          {/* Adventure Island Harbor with Snowy Hillside: living sea, clouds, birds, lighthouse beam, winter snow & wind, bobbing boats & chest */}
          {currentRoomId === 'island' && (() => {
            const chestReady = isChestReady('island');
            const mysterySpot = hotspots.find((h) => h.id === 'island_to_mystery');
            const arenaSpot = hotspots.find((h) => h.id === 'island_arena');
            const chestSpot = hotspots.find((h) => h.id === 'island_treasure');
            const backSpot = hotspots.find((h) => h.id === 'island_back');

            const mysteryDest: HoverDestination = {
              id: 'island_to_mystery',
              label: mysterySpot?.label || 'אי המסתורין',
              hint: 'לחץ להפלגה',
              direction: 'up',
              kind: 'transition',
              anchorX: 58.5,
              anchorY: 50,
            };
            const arenaDest: HoverDestination = {
              id: 'island_arena',
              label: arenaSpot?.label || 'זירת הטורנירים',
              hint: 'לחץ להפלגה',
              direction: 'right',
              kind: 'transition',
              anchorX: 72.5,
              anchorY: 46,
            };
            const chestDest: HoverDestination = {
              id: 'island_treasure',
              label: chestSpot?.label || 'תיבת אוצר',
              hint: chestReady ? 'לחץ לאיסוף' : 'נפתח שוב בקרוב',
              direction: 'down',
              kind: 'treasure',
              anchorX: 27.5,
              anchorY: 68,
            };

            const isNearMystery = !activeHover && Math.hypot(selfPos.x - 58.5, selfPos.y - 68) < 17;
            const isNearArena = !activeHover && !isNearMystery && Math.hypot(selfPos.x - 72.5, selfPos.y - 65) < 17;
            const isNearChest = !activeHover && Math.hypot(selfPos.x - 27.5, selfPos.y - 74) < 15;
            const isNearBack = !activeHover && backSpot && Math.hypot(selfPos.x - backSpot.x, selfPos.y - backSpot.y) < 14;

            return (
              <>
                <AdventureIslandScene
                  reduceMotion={a11yPrefs.reduceMotion}
                  boatTargets={adventureBoatTargets}
                />

                {/* Interactive Floating Explorer Boat — sails to Mystery Island */}
                <button
                  type="button"
                  aria-label="הפלגה לאי המסתורין"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, mysteryDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, mysteryDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, mysteryDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, mysteryDest, () => onJoinRoom('mystery_island'))
                  }
                  style={{
                    left: '58.5%',
                    top: '61.5%',
                    transform: 'translate(-50%, -82%)',
                  }}
                  className="group absolute z-[12] w-[9.6%] min-w-[74px] max-w-[138px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-2xl"
                >
                  {/* Dynamic hull reflection shadow synced to passing lagoon waves */}
                  <span
                    ref={mysteryBoatShadowRef}
                    aria-hidden="true"
                    style={{ transform: 'translate(-50%, 0)', willChange: 'transform, opacity' }}
                    className="pointer-events-none absolute -bottom-[2.5%] left-1/2 w-[84%] h-[15%] rounded-full bg-[#063A52]/48 blur-[4px]"
                  />
                  {/* Subtle aqua-white waterline foam seam seating hull into the sea */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[1%] left-1/2 -translate-x-1/2 w-[78%] h-[6%] rounded-full bg-[#E0FFFF]/30 blur-[2.5px]"
                  />
                  {/* Wave-synced floating hull & bow lantern pivoting naturally at the waterline */}
                  <span
                    ref={mysteryBoatFloatRef}
                    style={{ transformOrigin: '50% 82%', willChange: 'transform' }}
                    className="relative z-10 block w-full"
                  >
                    {/* Soft turquoise bow lantern aura */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-[6%] top-[69%] -translate-x-1/2 -translate-y-1/2 w-[28%] h-[28%] rounded-full ${
                        a11yPrefs.reduceMotion ? '' : 'gz-torch-flicker'
                      }`}
                      style={{
                        background:
                          'radial-gradient(circle, rgba(103,232,249,0.58) 0%, rgba(45,212,191,0.16) 52%, transparent 78%)',
                      }}
                    />
                    <img
                      src="/assets/adventure_island/boat_mystery.png"
                      alt="סירת מסע לאי המסתורין"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_12px_rgba(4,42,60,0.42)] transition-transform duration-200 group-hover:scale-[1.06] group-hover:brightness-[1.06]"
                    />
                  </span>
                  {isNearMystery && (
                    <span
                      aria-live="polite"
                      className="pointer-events-none absolute z-30 -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#312E81] shadow-lg px-2.5 py-1 text-[11px] font-black text-[#1E1B4B] gz-cp-badge-in inline-flex items-center gap-1"
                    >
                      <span aria-hidden="true">↑</span>
                      <span>אי המסתורין · לחץ להפלגה</span>
                    </span>
                  )}
                </button>

                {/* Interactive Floating Tournament Boat — sails to Tournament Arena */}
                <button
                  type="button"
                  aria-label="הפלגה לזירת הטורנירים"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, arenaDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, arenaDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, arenaDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, arenaDest, () => onJoinRoom('arena'))
                  }
                  style={{
                    left: '72.5%',
                    top: '57.5%',
                    transform: 'translate(-50%, -82%)',
                  }}
                  className="group absolute z-[12] w-[9.6%] min-w-[74px] max-w-[138px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                >
                  {/* Dynamic hull reflection shadow synced to passing lagoon waves */}
                  <span
                    ref={arenaBoatShadowRef}
                    aria-hidden="true"
                    style={{ transform: 'translate(-50%, 0)', willChange: 'transform, opacity' }}
                    className="pointer-events-none absolute -bottom-[2.5%] left-1/2 w-[84%] h-[15%] rounded-full bg-[#063A52]/48 blur-[4px]"
                  />
                  {/* Subtle aqua-white waterline foam seam seating hull into the sea */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[1%] left-1/2 -translate-x-1/2 w-[78%] h-[6%] rounded-full bg-[#E0FFFF]/30 blur-[2.5px]"
                  />
                  {/* Wave-synced floating hull & bow lantern pivoting naturally at the waterline */}
                  <span
                    ref={arenaBoatFloatRef}
                    style={{ transformOrigin: '50% 82%', willChange: 'transform' }}
                    className="relative z-10 block w-full"
                  >
                    {/* Warm golden prow lantern aura */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-[5%] top-[63%] -translate-x-1/2 -translate-y-1/2 w-[26%] h-[26%] rounded-full ${
                        a11yPrefs.reduceMotion ? '' : 'gz-torch-flicker'
                      }`}
                      style={{
                        background:
                          'radial-gradient(circle, rgba(254,240,138,0.62) 0%, rgba(251,146,60,0.2) 52%, transparent 78%)',
                        animationDelay: '0.6s',
                      }}
                    />
                    <img
                      src="/assets/adventure_island/boat_arena.png"
                      alt="ספינת טורנירים לזירת הטורנירים"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_12px_rgba(4,42,60,0.42)] transition-transform duration-200 group-hover:scale-[1.06] group-hover:brightness-[1.06]"
                    />
                  </span>
                  {isNearArena && (
                    <span
                      aria-live="polite"
                      className="pointer-events-none absolute z-30 -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#9A3412] shadow-lg px-2.5 py-1 text-[11px] font-black text-[#431407] gz-cp-badge-in inline-flex items-center gap-1"
                    >
                      <span aria-hidden="true">→</span>
                      <span>זירת הטורנירים · לחץ להפלגה</span>
                    </span>
                  )}
                </button>

                {/* Grounded Daily Adventure Treasure Chest in the golden sandy cove */}
                <WorldRewardObject
                  spotId="island_treasure"
                  label={chestReady ? 'תיבת אוצר · לחץ לאיסוף' : 'תיבת אוצר · נפתח שוב בקרוב'}
                  sublabel="לחץ לאיסוף"
                  x={27.5}
                  y={74}
                  isReady={chestReady}
                  isNear={isNearChest}
                  isHovered={activeHover?.id === 'island_treasure'}
                  reduceMotion={a11yPrefs.reduceMotion}
                  burst={
                    rewardBurst && (rewardBurst.spotId === 'island_treasure' || rewardBurst.target === 'island')
                      ? rewardBurst
                      : null
                  }
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, chestDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, chestDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, chestDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, chestDest, () => onClaimIsland('island'))
                  }
                />

                {/* Club-Penguin-style proximity indicator at the wooden boardwalk return to town */}
                {isNearBack && backSpot && (
                  <div
                    aria-live="polite"
                    style={{ left: `${backSpot.x}%`, top: `${backSpot.y - 11}%`, transform: 'translateX(-50%)' }}
                    className="pointer-events-none absolute z-30 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#075985] shadow-lg px-2.5 py-1 text-[11px] font-black text-[#0C4A6E] gz-cp-badge-in inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">↓</span>
                    <span>{backSpot.label} · לחץ למעבר</span>
                  </div>
                )}
              </>
            );
          })()}

          {/* Mystery Island Gate Plaza: living animations, shared Adventure Island ship & proximity hints */}
          {currentRoomId === 'mystery_island' && (() => {
            const shipDest: HoverDestination = {
              id: 'mystery_back',
              label: 'ספינה לאי ההרפתקאות',
              hint: 'לחץ לעלייה לספינה',
              direction: 'left',
              kind: 'transition',
              anchorX: 12.5,
              anchorY: 74,
            };

            const isNearShip = !activeHover && Math.hypot(selfPos.x - 24, selfPos.y - 83) < 18;

            // Show at most ONE Club-Penguin-style proximity indicator at a time (closest POI within range)
            const proximityCandidates = !activeHover && !isNearShip
              ? hotspots
                  .filter((h) => h.id !== 'mystery_back')
                  .map((spot) => {
                    const dist = Math.hypot(selfPos.x - spot.x, selfPos.y - spot.y);
                    return { spot, dist };
                  })
                  .filter(({ dist }) => dist < 16)
                  .sort((a, b) => a.dist - b.dist)
              : [];
            const nearestPoi = proximityCandidates[0]?.spot ?? null;
            const nearestDir = nearestPoi ? getHotspotArrowDir(nearestPoi) : 'up';
            const nearestArrow =
              nearestDir === 'left'
                ? '←'
                : nearestDir === 'right'
                  ? '→'
                  : nearestDir === 'down'
                    ? '↓'
                    : '↑';
            const nearestAction =
              nearestPoi?.kind === 'treasure'
                ? isChestReady(nearestPoi.target)
                  ? 'לחץ לאיסוף'
                  : 'נפתח בקרוב'
                : nearestPoi?.kind === 'secret' || nearestPoi?.kind === 'secret_object'
                  ? secretSet.has(nearestPoi.target)
                    ? 'התגלה ✓'
                    : 'לחץ לגילוי'
                  : nearestPoi?.kind === 'room'
                    ? 'לחץ למעבר'
                    : 'לחץ לפתיחה';

            return (
              <>
                <MysteryIslandScene reduceMotion={a11yPrefs.reduceMotion} />

                {/* Interactive Bobbing Shared Explorer Ship — exact same vessel as Adventure Island, sails back to 'island' */}
                <button
                  type="button"
                  aria-label="עלייה לספינה חזרה לאי ההרפתקאות"
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, shipDest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, shipDest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, shipDest.id)}
                  onClick={(e) =>
                    handleHotspotClick(e, shipDest, () => onJoinRoom('island'))
                  }
                  style={{
                    left: '12.5%',
                    top: '94%',
                    transform: 'translate(-50%, -82%)',
                  }}
                  className={`group absolute z-[13] w-[15%] min-w-[112px] max-w-[215px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-2xl ${
                    a11yPrefs.reduceMotion ? '' : 'gz-boat-bob'
                  }`}
                >
                  {/* Soft hull reflection shadow on the harbor cove water */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[3%] left-1/2 -translate-x-1/2 w-[84%] h-[14%] rounded-full bg-[#062E3F]/52 blur-[4px]"
                  />
                  {/* Soft turquoise bow lantern aura matching Adventure Island ship */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-[6%] top-[69%] -translate-x-1/2 -translate-y-1/2 w-[28%] h-[28%] rounded-full ${
                      a11yPrefs.reduceMotion ? '' : 'gz-torch-flicker'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle, rgba(103,232,249,0.62) 0%, rgba(45,212,191,0.18) 52%, transparent 78%)',
                    }}
                  />
                  <img
                    src="/assets/adventure_island/boat_mystery.png"
                    alt="ספינת מסע חזרה לאי ההרפתקאות"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="relative z-10 w-full h-auto block select-none drop-shadow-[0_8px_14px_rgba(3,28,42,0.5)] transition-transform duration-200 group-hover:scale-[1.06] group-hover:brightness-[1.08]"
                  />
                  {isNearShip && (
                    <span
                      aria-live="polite"
                      className="pointer-events-none absolute z-30 -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#0F766E] shadow-lg px-2.5 py-1 text-[11px] font-black text-[#134E4A] gz-cp-badge-in inline-flex items-center gap-1"
                    >
                      <span aria-hidden="true">←</span>
                      <span>אי ההרפתקאות · לחץ לעלייה לספינה</span>
                    </span>
                  )}
                </button>

                {/* Club-Penguin-style proximity indicator (shown ONLY when player walks close to a POI) */}
                {nearestPoi && (
                  <div
                    aria-live="polite"
                    style={{
                      left: `${nearestPoi.x}%`,
                      top: `${Math.max(12, nearestPoi.y - 10)}%`,
                      transform: 'translateX(-50%)',
                    }}
                    className="pointer-events-none absolute z-30 whitespace-nowrap rounded-xl bg-[#FFFDF5]/96 border-2 border-[#1E293B] shadow-lg px-2.5 py-1 text-[11px] font-black text-[#0F172A] gz-cp-badge-in inline-flex items-center gap-1"
                  >
                    <span aria-hidden="true">{nearestArrow}</span>
                    <span>
                      {nearestPoi.label} · {nearestAction}
                    </span>
                  </div>
                )}
              </>
            );
          })()}

          {/* Ancient Eggplant Temple Interior: ambient torchlight, moonlight shafts, rune glows, dust motes, King Elad on throne & exit */}
          {currentRoomId === 'mystery_temple_interior' && (
            <>
              <EggplantTempleScene reduceMotion={a11yPrefs.reduceMotion} />

              {/* King Elad seated naturally atop the grand royal throne */}
              {(() => {
                const kingNpc = roomNpcs.find((n) => n.id === 'npc_eggplant_king_elad');
                if (!kingNpc) return null;
                return (
                  <button
                    type="button"
                    aria-label={`דבר עם ${kingNpc.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlayer(null);
                      setActiveHover(null);
                      setKingDecreeIndex(null);
                      setKingBowed(false);
                      setActiveNpc((prev) => (prev?.id === kingNpc.id ? null : kingNpc));
                    }}
                    style={{
                      left: '50%',
                      top: '55.5%',
                      transform: 'translate(-50%, -94%)',
                      zIndex: 19,
                    }}
                    className="group absolute w-[13.5%] min-w-[82px] max-w-[172px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                  >
                    {/* Soft royal halo visible on hover / focus */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-2 rounded-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-300"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, rgba(250,204,21,0.34) 0%, rgba(168,85,247,0.22) 52%, transparent 76%)',
                      }}
                    />
                    {/* Grounding contact shadow pressing King Elad onto the throne cushion */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 w-[78%] h-[11%] rounded-full bg-[#12041C]/72 blur-[4px]"
                    />
                    <img
                      src={kingNpc.imageSrc || EGGPLANT_KING_IMAGE}
                      alt={kingNpc.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className={`relative z-10 w-full h-auto block select-none drop-shadow-[0_6px_14px_rgba(32,6,48,0.62)] brightness-[0.96] contrast-[1.03] transition-transform duration-200 group-hover:scale-[1.05] group-hover:brightness-[1.06] ${
                        a11yPrefs.reduceMotion ? '' : 'gz-king-elad-idle'
                      }`}
                    />
                    {/* Subtle royal nameplate on hover / focus so the artwork stays clean */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#F2C94C] bg-[#2C0B3F]/95 px-2.5 py-0.5 text-[11px] font-black text-[#FEF08A] shadow-lg opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-all duration-200 inline-flex items-center gap-1"
                    >
                      <Crown className="w-3 h-3 text-[#F2C94C]" />
                      {kingNpc.name}
                    </span>
                  </button>
                );
              })()}

              {/* Interactive Cursed Eggplant Shrine — entry point to "הבריחה ממקדש החצילים" */}
              <CursedEggplantShrine
                isNear={Math.hypot(selfPos.x - 21.5, selfPos.y - 76) < 22}
                reduceMotion={a11yPrefs.reduceMotion}
                onPointerDown={handleHotspotPointerDown}
                onOpenGame={() => {
                  setActiveHover(null);
                  setActiveNpc(null);
                  onOpenOverlay('eggplant_escape');
                }}
              />

              {/* Exit threshold button returning directly to exterior temple */}
              <button
                type="button"
                aria-label="יציאה למקדש החיצוני"
                onPointerDown={handleHotspotPointerDown}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveHover(null);
                  onJoinRoom('mystery_temple');
                }}
                style={{
                  left: '50%',
                  bottom: '10.5%',
                  transform: 'translateX(-50%)',
                  zIndex: 18,
                }}
                className="group absolute inline-flex items-center gap-1.5 rounded-full border-2 border-[#F2C94C]/85 bg-[#2A0B3E]/90 hover:bg-[#3B1157] px-3.5 py-1.5 text-[11px] sm:text-xs font-black text-[#FEF3C7] shadow-[0_8px_24px_rgba(18,4,28,0.68)] cursor-pointer transition-all hover:scale-105 whitespace-nowrap"
              >
                <ArrowDown className="w-3.5 h-3.5 text-[#F2C94C] transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
                <span>יציאה למקדש החיצוני</span>
              </button>
            </>
          )}

          {/* Subtle royal entrance doorway button over the exterior temple arch (preserves exterior artwork) */}
          {currentRoomId === 'mystery_temple' && (() => {
            const enterSpot = hotspots.find((h) => h.id === 'temple_enter_interior');
            if (!enterSpot) return null;
            const dest: HoverDestination = {
              id: enterSpot.id,
              label: enterSpot.label,
              hint: 'לחץ לכניסה',
              direction: 'up',
              kind: 'transition',
              anchorX: enterSpot.x,
              anchorY: enterSpot.y,
            };
            const isNear = Math.hypot(enterSpot.x - selfPos.x, enterSpot.y - selfPos.y) < 16;
            return (
              <button
                type="button"
                aria-label="כניסה למקדש החצילים העתיק"
                onPointerDown={handleHotspotPointerDown}
                onPointerEnter={(e) => handleHotspotEnter(e, dest)}
                onPointerMove={handleHotspotMove}
                onPointerLeave={(e) => handleHotspotLeave(e, dest.id)}
                onPointerCancel={(e) => handleHotspotLeave(e, dest.id)}
                onClick={(e) => handleHotspotClick(e, dest, () => onJoinRoom('mystery_temple_interior'))}
                style={{
                  left: '62%',
                  top: '47%',
                  width: '10.5%',
                  height: '16%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 18,
                }}
                className="group absolute rounded-t-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-t-full opacity-55 group-hover:opacity-100 transition-opacity duration-200"
                  style={{
                    background:
                      'radial-gradient(ellipse at center 65%, rgba(192,132,252,0.38) 0%, rgba(250,204,21,0.18) 48%, transparent 78%)',
                    boxShadow: 'inset 0 0 18px rgba(216,180,254,0.35)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#F2C94C]/90 bg-[#2C0B3F]/92 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-black text-[#FEF08A] shadow-[0_6px_16px_rgba(24,4,38,0.65)] inline-flex items-center gap-1 transition-all duration-200 ${
                    isNear ? 'opacity-100 scale-100' : 'opacity-80 group-hover:opacity-100 group-hover:scale-105'
                  }`}
                >
                  <Crown className="w-3 h-3 text-[#F2C94C]" />
                  <span>כניסה למקדש</span>
                </span>
              </button>
            );
          })()}

          {/* Snow Town Atmospheric Effects: warm Card Shop lanterns/glow & twinkling lights */}
          {isPlaza && !a11yPrefs.reduceMotion && (
            <div className="absolute inset-0 pointer-events-none z-[6]" aria-hidden="true">
              {/* Warm pulsing halos on the Japanese Card Shop porch paper lanterns */}
              {[
                { id: 'cs_lantern_l', left: '20.6%', top: '53.0%', size: '6.8%', delay: '0s', duration: '3.2s' },
                { id: 'cs_lantern_r', left: '29.8%', top: '50.8%', size: '6.4%', delay: '1.1s', duration: '3.5s' },
              ].map((l) => (
                <span
                  key={l.id}
                  className="gz-aura-pulse absolute rounded-full -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: l.left,
                    top: l.top,
                    width: l.size,
                    height: '11.5%',
                    background:
                      'radial-gradient(circle, rgba(254,240,138,0.42) 0%, rgba(251,146,60,0.18) 46%, transparent 74%)',
                    animationDelay: l.delay,
                    animationDuration: l.duration,
                  }}
                />
              ))}
              {/* Gentle warm amber glow from the arched shoji entrance & card showcase window */}
              <span
                className="gz-aura-pulse absolute rounded-t-full -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: '25.0%',
                  top: '56.5%',
                  width: '8.2%',
                  height: '13%',
                  background:
                    'radial-gradient(ellipse at center, rgba(253,224,71,0.26) 0%, rgba(245,158,11,0.10) 52%, transparent 76%)',
                  animationDuration: '4.2s',
                }}
              />
              <span
                className="gz-aura-pulse absolute rounded-xl -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: '13.7%',
                  top: '56.5%',
                  width: '9.2%',
                  height: '8.5%',
                  background:
                    'radial-gradient(ellipse at center, rgba(254,243,199,0.28) 0%, rgba(251,191,36,0.09) 55%, transparent 78%)',
                  animationDelay: '1.6s',
                  animationDuration: '4.8s',
                }}
              />
              {TWINKLE_LIGHTS.map((l) => (
                <span
                  key={l.id}
                  className="gz-twinkle absolute rounded-full -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${l.x}%`,
                    top: `${l.y}%`,
                    width: 9,
                    height: 9,
                    backgroundColor: l.color,
                    boxShadow: `0 0 12px 4px ${l.color}`,
                    animationDelay: `${l.delay}s`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Mystery Island Zone-Specific Atmospheric Lighting & Waterfall Mist (compositor-only) */}
          {isMysteryZone && !a11yPrefs.reduceMotion && (
            <div className="absolute inset-0 pointer-events-none z-[6] overflow-hidden" aria-hidden="true">
              {currentRoomId === 'mystery_temple' && (
                <>
                  {[38, 70].map((bx) => (
                    <div
                      key={`brazier_${bx}`}
                      className="gz-aura-pulse absolute rounded-full"
                      style={{
                        left: `${bx}%`,
                        top: '62%',
                        width: '10%',
                        height: '18%',
                        transform: 'translate(-50%, -50%)',
                        background:
                          'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(249,115,22,0.12) 50%, transparent 75%)',
                      }}
                    />
                  ))}
                  {[24, 52, 78].map((rx, idx) => (
                    <span
                      key={`trune_${idx}`}
                      className="gz-twinkle absolute rounded-full bg-teal-300/80 shadow-[0_0_16px_6px_rgba(45,212,191,0.55)]"
                      style={{ left: `${rx}%`, top: '44%', width: 7, height: 7, animationDelay: `${idx * 0.7}s` }}
                    />
                  ))}
                  {/* Subtle glowing royal purple-gold aura inside the exterior temple arch doorway */}
                  <div
                    className="gz-aura-pulse absolute rounded-t-full"
                    style={{
                      left: '62%',
                      top: '47%',
                      width: '10%',
                      height: '15%',
                      transform: 'translate(-50%, -50%)',
                      background:
                        'radial-gradient(ellipse at center, rgba(192,132,252,0.44) 0%, rgba(250,204,21,0.18) 52%, transparent 78%)',
                    }}
                  />
                </>
              )}

              {currentRoomId === 'mystery_cave' && (
                <div
                  className="gz-aura-pulse absolute rounded-full"
                  style={{
                    left: '20.5%',
                    top: '46.5%',
                    width: '19%',
                    height: '36%',
                    transform: 'translate(-50%, -50%)',
                    background:
                      'radial-gradient(circle, rgba(34,211,238,0.30) 0%, rgba(168,85,247,0.14) 55%, transparent 75%)',
                  }}
                />
              )}

              {currentRoomId === 'mystery_excavation' && (
                <div
                  className="gz-aura-pulse absolute inset-x-0 bottom-[18%] h-[30%]"
                  style={{
                    background:
                      'radial-gradient(ellipse 52% 55% at 52% 52%, rgba(251,191,36,0.16) 0%, transparent 74%)',
                  }}
                />
              )}

              {currentRoomId === 'mystery_beach' && (
                <>
                  <div
                    className="gz-aura-pulse absolute rounded-full"
                    style={{
                      left: '70%',
                      top: '78%',
                      width: '14%',
                      height: '22%',
                      transform: 'translate(-50%, -50%)',
                      background:
                        'radial-gradient(circle, rgba(251,146,60,0.40) 0%, rgba(251,191,36,0.14) 50%, transparent 75%)',
                    }}
                  />
                  <div
                    className="gz-aura-pulse absolute rounded-full"
                    style={{
                      left: '84%',
                      top: '39%',
                      width: '14%',
                      height: '24%',
                      transform: 'translate(-50%, -50%)',
                      background:
                        'radial-gradient(circle, rgba(45,212,191,0.34) 0%, rgba(56,189,248,0.12) 55%, transparent 75%)',
                      animationDelay: '1s',
                    }}
                  />
                </>
              )}
            </div>
          )}

          {/* Invisible Interactive Building & Bridge Hotspots in Snow Town & Central District */}
          {(isPlaza || isTownCenter) &&
            (isTownCenter ? TOWN_CENTER_BUILDINGS : SNOW_TOWN_BUILDINGS).map((b) => {
              const kind = getBuildingKind(b);
              const dest: HoverDestination = {
                id: b.id,
                label: b.label,
                hint: kind === 'transition' ? 'לחץ למעבר' : 'לחץ לכניסה',
                direction: getBuildingArrowDir(b),
                kind,
                anchorX: b.left + b.width / 2,
                anchorY: b.top + Math.min(b.height * 0.42, 18),
              };
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-label={b.label}
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, dest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, dest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, dest.id)}
                  onClick={(e) => handleHotspotClick(e, dest, () => triggerBuildingAction(b.action))}
                  style={{
                    left: `${b.left}%`,
                    top: `${b.top}%`,
                    width: `${b.width}%`,
                    height: `${b.height}%`,
                  }}
                  className="absolute z-[11] rounded-3xl bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <span className="sr-only">{b.label}</span>
                </button>
              );
            })}

          {/* Crisp Hebrew signboard lettering ("דוגי סטייל") painted onto the blank gable plaque in Snow Town Center */}
          {isTownCenter && (
            <div
              aria-hidden="true"
              dir="rtl"
              className="pointer-events-none absolute z-[12] flex items-center justify-center text-center whitespace-nowrap font-display font-black tracking-tight text-[#3A1F0C]"
              style={{
                left: '21.1%',
                top: '37.3%',
                width: '7.8%',
                fontSize: 'clamp(7px, 0.96vw, 14px)',
                lineHeight: 1,
                transform: 'translate(-50%, -50%) perspective(280px) rotateY(-4deg) rotate(0.4deg)',
                textShadow: '0 1px 0 rgba(255, 248, 224, 0.85)',
              }}
            >
              דוגי סטייל
            </div>
          )}

          {/* Oren Le Chic Glamorous Boutique Lighting, Spotlight Stage & Clickable Stations */}
          {isClothingShop && (
            <>
              {/* Warm golden floor spotlight pool directly under Oren's VIP stage */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-[7] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: '50%',
                  top: '65.8%',
                  width: '26%',
                  height: '7.5%',
                  background:
                    'radial-gradient(ellipse at center, rgba(254,240,138,0.55) 0%, rgba(244,114,182,0.22) 52%, transparent 75%)',
                }}
              />

              {/* Subtle animated chandelier shimmer, vanity mirror bulbs & floating couture sparkles */}
              {!a11yPrefs.reduceMotion && (
                <div className="absolute inset-0 pointer-events-none z-[8]" aria-hidden="true">
                  {BOUTIQUE_LIGHTS.map((l) => (
                    <span
                      key={l.id}
                      className="gz-twinkle absolute rounded-full -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${l.x}%`,
                        top: `${l.y}%`,
                        width: l.size,
                        height: l.size,
                        backgroundColor: l.color,
                        boxShadow: `0 0 12px 4px ${l.color}`,
                        animationDelay: `${l.delay}s`,
                      }}
                    />
                  ))}
                  {BOUTIQUE_SPARKLES.map((s) => (
                    <span
                      key={s.id}
                      className="gz-twinkle absolute rounded-full -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${s.left}%`,
                        top: `${s.top}%`,
                        width: s.size,
                        height: s.size,
                        backgroundColor: s.color,
                        boxShadow: `0 0 8px 2px ${s.color}`,
                        animationDuration: `${s.duration}s`,
                        animationDelay: `${s.delay}s`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Invisible clickable hit-zones on the clothing racks/mirror and accessories/counter */}
              {BOUTIQUE_STATIONS.map((st) => {
                const dest: HoverDestination = {
                  id: st.id,
                  label: st.label,
                  hint: 'לחץ לפתיחה',
                  direction: 'up',
                  kind: 'action',
                  anchorX: st.left + st.width / 2,
                  anchorY: st.top + st.height * 0.35,
                };
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-label={st.label}
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, dest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, dest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, dest.id)}
                    onClick={(e) =>
                      handleHotspotClick(e, dest, () => onOpenOverlay('clothing_catalog'))
                    }
                    style={{
                      left: `${st.left}%`,
                      top: `${st.top}%`,
                      width: `${st.width}%`,
                      height: `${st.height}%`,
                    }}
                    className="absolute z-[11] rounded-3xl bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                  >
                    <span className="sr-only">{st.label}</span>
                  </button>
                );
              })}

              {/* Subtle rotating fashion-diva speech bubble tucked beside Oren's stage arch */}
              {!activeNpc && (
                <div
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute z-[85] max-w-[180px]"
                  style={{ left: '58.5%', top: '26%' }}
                >
                  <div className="relative rounded-2xl border-2 border-[#D4A017] bg-[#FFF8FB]/94 px-3 py-1.5 text-[11px] font-black text-[#4A1238] shadow-[0_6px_18px_rgba(74,18,56,0.22)] leading-snug text-center">
                    {activeOrenQuote}
                    <span className="absolute -bottom-1.5 right-4 w-3 h-3 rotate-45 bg-[#FFF8FB]/94 border-b-2 border-r-2 border-[#D4A017]" />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Live Pet Showcase inside pet_shop is rendered directly in PetShopScene with real cages & untouched center pedestal */}

          {/* Ice-Skating Sparkle Trail & Snow Footstep Puffs */}
          {iceSparkles.map((sp) => (
            <span
              key={sp.id}
              aria-hidden="true"
              className={
                sp.kind === 'ice'
                  ? 'gz-ice-sparkle absolute z-[13] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-100 bg-white/60 pointer-events-none'
                  : 'gz-ice-sparkle absolute z-[13] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/75 pointer-events-none'
              }
              style={{
                left: `${sp.x}%`,
                top: `${sp.y}%`,
                width: sp.kind === 'ice' ? 22 : 12,
                height: sp.kind === 'ice' ? 10 : 7,
              }}
            />
          ))}

          {/* Live Dotted Walking Path + Destination Ring */}
          {walkTarget && !homeEditing && (
            <>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-[14]"
                aria-hidden="true"
              >
                <line
                  ref={walkLineRef}
                  x1={selfPosRef.current.x}
                  y1={selfPosRef.current.y}
                  x2={walkTarget.x}
                  y2={walkTarget.y}
                  stroke="#FDE047"
                  strokeWidth="0.45"
                  strokeDasharray="1.4 1.4"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>
              <div
                className="absolute z-[15] pointer-events-none -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${walkTarget.x}%`, top: `${walkTarget.y}%` }}
                aria-hidden="true"
              >
                <span className="block w-12 h-5 rounded-full border-2 border-amber-300 bg-white/35 animate-ping" />
                <span className="block absolute inset-0 w-12 h-5 rounded-full border-2 border-white/90 bg-amber-300/25" />
              </div>
            </>
          )}

          {/* Invisible Club Penguin-Style Hotspots for Map Transitions, Interiors & Secrets */}
          {!isHome &&
            hotspots.map((spot) => {
              if (HOTSPOTS_COVERED_BY_BUILDINGS[currentRoomId]?.has(spot.id)) return null;
              if (currentRoomId === 'mystery_beach' && spot.id === 'beach_surf_game') return null;
              if (currentRoomId === 'volcano_island' && spot.id === 'volcano_lava_escape') return null;
              if (currentRoomId === 'mystery_forest' && spot.id === 'mforest_whos_there_game') return null;
              if (currentRoomId === 'arena' && spot.id === 'arena_champion_game') return null;
              if (currentRoomId === 'mystery_excavation' && spot.id === 'excav_bomb_it') return null;
              if (currentRoomId === 'mystery_temple' && spot.id === 'temple_enter_interior') return null;
              if (currentRoomId === 'mystery_temple_interior' && spot.id === 'temple_interior_exit') return null;
              if (
                currentRoomId === 'island' &&
                (spot.id === 'island_treasure' ||
                  spot.id === 'island_to_mystery' ||
                  spot.id === 'island_arena')
              ) {
                return null;
              }
              if (currentRoomId === 'mystery_island' && spot.id === 'mystery_back') {
                return null;
              }
              if (
                currentRoomId === 'card_shop' &&
                (spot.id === 'shop_packs' ||
                  spot.id === 'shop_collection' ||
                  spot.id === 'shop_back')
              ) {
                return null;
              }
              if (
                currentRoomId === 'toy_shop' &&
                (spot.id === 'toy_shop_packs' || spot.id === 'toy_shop_collection')
              ) {
                return null;
              }
              const isTreasure = spot.kind === 'treasure';
              const isSecret = spot.kind === 'secret';
              const isSecretObject = spot.kind === 'secret_object';
              const secretObjDef = isSecretObject
                ? SECRET_WORLD_OBJECTS.find((o) => o.objectId === spot.target)
                : undefined;
              const secretObjOwned = Boolean(
                secretObjDef && ownedCosmetics.includes(secretObjDef.itemId),
              );
              const chestReady = isTreasure && isChestReady(spot.target);
              const secretFound = (isSecret && secretSet.has(spot.target)) || secretObjOwned;
              const hit = getHotspotHitSize(spot);
              const kind: HoverDestination['kind'] = isTreasure
                ? 'treasure'
                : isSecret || isSecretObject
                  ? 'secret'
                  : spot.kind === 'room'
                    ? 'transition'
                    : 'action';
              const hint = isTreasure
                ? chestReady
                  ? 'לחץ לאיסוף'
                  : 'נפתח שוב בקרוב'
                : isSecret || isSecretObject
                  ? secretFound
                    ? 'התגלה ✓'
                    : 'לחץ לגילוי'
                  : spot.kind === 'room'
                    ? 'לחץ למעבר'
                    : 'לחץ לפתיחה';
              const dest: HoverDestination = {
                id: spot.id,
                label: spot.label,
                hint,
                direction: getHotspotArrowDir(spot),
                kind,
                anchorX: spot.x,
                anchorY: spot.y,
              };

              if (REWARD_OBJECT_VISUALS[spot.id]) {
                const isDailySpot = spot.id === 'cafe_daily';
                const rewardReady = isDailySpot ? dailyReady : isTreasure ? chestReady : !secretFound;
                const spotBurst =
                  rewardBurst &&
                  (rewardBurst.spotId === spot.id ||
                    (!rewardBurst.spotId && rewardBurst.target === spot.target))
                    ? rewardBurst
                    : null;
                return (
                  <WorldRewardObject
                    key={spot.id}
                    spotId={spot.id}
                    label={spot.label}
                    sublabel={hint}
                    x={spot.x}
                    y={spot.y}
                    isReady={rewardReady}
                    isFound={isSecret || isSecretObject ? secretFound : false}
                    isNear={nearbyHotspot?.id === spot.id}
                    isHovered={activeHover?.id === spot.id}
                    reduceMotion={a11yPrefs.reduceMotion}
                    burst={spotBurst}
                    onPointerDown={handleHotspotPointerDown}
                    onPointerEnter={(e) => handleHotspotEnter(e, dest)}
                    onPointerMove={handleHotspotMove}
                    onPointerLeave={(e) => handleHotspotLeave(e, dest.id)}
                    onPointerCancel={(e) => handleHotspotLeave(e, dest.id)}
                    onClick={(e) => handleHotspotClick(e, dest, () => triggerHotspot(spot))}
                  />
                );
              }

              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-label={spot.label}
                  onPointerDown={handleHotspotPointerDown}
                  onPointerEnter={(e) => handleHotspotEnter(e, dest)}
                  onPointerMove={handleHotspotMove}
                  onPointerLeave={(e) => handleHotspotLeave(e, dest.id)}
                  onPointerCancel={(e) => handleHotspotLeave(e, dest.id)}
                  onClick={(e) => handleHotspotClick(e, dest, () => triggerHotspot(spot))}
                  style={{
                    left: `${spot.x}%`,
                    top: `${spot.y}%`,
                    width: `${hit.width}%`,
                    height: `${hit.height}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute z-[17] rounded-3xl bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
                >
                  <span className="sr-only">{spot.label}</span>
                </button>
              );
            })}

          {/* Island NPC Characters */}
          {!isHome &&
            roomNpcs.map((npc) => {
              if (npc.id === 'npc_eggplant_king_elad') return null;
              return (
              <div
                key={npc.id}
                className={
                  npc.imageSrc
                    ? 'absolute'
                    : currentRoomId === 'mystery_island'
                      ? 'absolute scale-[0.94] sm:scale-[1.12] origin-bottom'
                      : 'absolute scale-[0.84] sm:scale-100 origin-bottom'
                }
                style={{
                  left: `${npc.x}%`,
                  top: `${npc.y}%`,
                  transform: npc.imageSrc ? 'translate(-50%, -100%)' : 'translate(-50%, -94%)',
                  zIndex: 19 + Math.round(npc.y),
                }}
              >
                {npc.imageSrc ? (
                  npc.nonInteractive ? (
                    <div
                      aria-hidden="true"
                      className="relative flex flex-col items-center pointer-events-none select-none"
                    >
                      <div className={`relative ${npc.sizeClass || 'w-32 h-32 sm:w-40 sm:h-40'} flex items-end justify-center`}>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-slate-950/42 blur-[3px]"
                        />
                        <img
                          src={npc.imageSrc}
                          alt=""
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="relative z-10 w-full h-full object-contain object-bottom"
                        />
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlayer(null);
                        setActiveHover(null);
                        setActiveNpc(npc);
                      }}
                      aria-label={`דבר עם ${npc.name}`}
                      className="group relative flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
                    >
                      {!npc.hideName && npc.name && (
                        <div className="mb-1 flex flex-col items-center gap-0.5 pointer-events-none">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border-[1.5px] px-2.5 py-0.5 text-[11px] font-black shadow-md whitespace-nowrap ${
                              npc.id === 'npc_clothing_merchant'
                                ? 'bg-[#3B1037]/95 border-[#F2C94C] text-[#FFE8F3]'
                                : 'bg-[#FFF8E6]/95 border-[#4A2E1B] text-[#3A2006]'
                            }`}
                          >
                            {npc.name}
                          </span>
                        </div>
                      )}
                      <div className={`relative ${npc.sizeClass || 'w-28 h-28 sm:w-32 sm:h-32'} flex items-end justify-center`}>
                        {/* Tight elliptical shadow pressed right underneath the shoes */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-slate-950/42 blur-[3px]"
                        />
                        <img
                          src={npc.imageSrc}
                          alt={npc.name}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="relative z-10 w-full h-full object-contain object-bottom transition-transform duration-150 group-hover:scale-105"
                        />
                      </div>
                    </button>
                  )
                ) : (
                  <WorldAvatar
                    username={npc.name}
                    level={99}
                    avatarSpecies={npc.avatarSpecies}
                    avatarColor={npc.avatarColor}
                    avatarEyes={npc.avatarEyes}
                    avatarExpression={npc.avatarExpression}
                    avatarHat={npc.avatarHat}
                    avatarOutfit={npc.avatarOutfit}
                    avatarAccessory={npc.avatarAccessory}
                    facing={npc.facing}
                    isNpc
                    npcBadge="דבר"
                    size="lg"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlayer(null);
                      setActiveHover(null);
                      setActiveNpc(npc);
                    }}
                  />
                )}
              </div>
              );
            })}

          {/* Y-Sorted Real-Time Multiplayer Monsters */}
          {!homeEditing &&
            renderPlayers.map((p) => {
              const isSelf = p.uid === user.uid;
              const liveX = isSelf ? selfPosRef.current.x : p.x;
              const liveY = isSelf ? selfPosRef.current.y : p.y;
              const playerOnIce = isOnFrozenLake(currentRoomId, liveX, liveY);
              return (
                <div
                  key={p.uid}
                  ref={isSelf ? selfWrapperRef : undefined}
                  className={
                    isSelf
                      ? `absolute will-change-[left,top] origin-bottom ${
                          currentRoomId === 'mystery_island'
                            ? 'scale-[0.94] sm:scale-[1.12]'
                            : 'scale-[0.84] sm:scale-100'
                        }`
                      : `absolute transition-[left,top] duration-100 ease-linear origin-bottom ${
                          currentRoomId === 'mystery_island'
                            ? 'scale-[0.94] sm:scale-[1.12]'
                            : 'scale-[0.84] sm:scale-100'
                        }`
                  }
                  style={{
                    left: `${liveX}%`,
                    top: `${liveY}%`,
                    transform: 'translate(-50%, -94%)',
                    zIndex: 20 + Math.round(liveY),
                  }}
                >
                  <WorldAvatar
                    username={p.username}
                    level={p.level}
                    avatarSpecies={p.avatarSpecies}
                    avatarColor={p.avatarColor}
                    avatarEyeColor={p.avatarEyeColor}
                    avatarEyes={p.avatarEyes}
                    avatarExpression={p.avatarExpression}
                    avatarHat={p.avatarHat}
                    avatarOutfit={p.avatarOutfit}
                    avatarShirt={p.avatarShirt}
                    avatarPants={p.avatarPants}
                    avatarShoes={p.avatarShoes}
                    avatarGlasses={p.avatarGlasses}
                    avatarCostume={p.avatarCostume}
                    avatarAccessory={p.avatarAccessory}
                    facing={p.facing}
                    walking={isSelf && isWalking && !playerOnIce}
                    skating={playerOnIce && (isSelf ? isWalking : true)}
                    isSelf={isSelf}
                    personalTransforms={isSelf ? undefined : p.personalClothingTransforms}
                    chatText={p.chatText}
                    chatAt={p.chatAt}
                    emote={p.emote}
                    emoteAt={p.emoteAt}
                    emoteSeq={p.emoteSeq}
                    emoteDurationMs={p.emoteDurationMs}
                    size="lg"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveNpc(null);
                      setActiveHover(null);
                      // Open the unified player card for both self and other players
                      setSelectedPlayer(p);
                    }}
                  />
                </div>
              );
            })}

          {/* Smoothly Following Active Companion Pets (self + all other players) */}
          {!homeEditing &&
            renderPlayers.map((p) => {
              const pet = p.activePet;
              if (!pet) return null;
              const isSelf = p.uid === user.uid;
              const ownerX = isSelf ? selfPosRef.current.x : p.x;
              const ownerY = isSelf ? selfPosRef.current.y : p.y;
              const fallbackX = Math.max(4, Math.min(96, ownerX + (p.facing === 'right' ? -7.8 : 7.8)));
              const fallbackY = Math.max(18, Math.min(95, ownerY + 1.4));
              const pos = petPositions[p.uid] || {
                x: fallbackX,
                y: fallbackY,
                facing: p.facing,
                moving: false,
              };
              const fullPetOrPresence = isSelf && selfActivePet ? selfActivePet : pet;
              const ownerEmoteDef = p.emote ? EMOTE_META_MAP.get(p.emote) : undefined;
              const ownerEmoteDur = p.emoteDurationMs || ownerEmoteDef?.durationMs || 3400;
              return (
                <button
                  key={`pet_${p.uid}_${pet.instanceId}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPlayer(null);
                    setActiveNpc(null);
                    setActiveHover(null);
                    onClickWorldPet?.(p.uid, p.username, fullPetOrPresence);
                  }}
                  aria-label={`חיית מחמד ${pet.name} של ${p.username}`}
                  className={`absolute focus:outline-none cursor-pointer transition-transform origin-bottom ${
                    currentRoomId === 'mystery_island'
                      ? 'scale-[1.12] hover:scale-[1.18]'
                      : 'hover:scale-105'
                  }`}
                  style={{
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: 'translate(-50%, -95%)',
                    zIndex: 19 + Math.round(pos.y),
                  }}
                >
                  <PetSprite
                    name={pet.name}
                    imageUrl={pet.imageUrl}
                    moveStyle={pet.moveStyle}
                    facing={pos.facing}
                    isMoving={pos.moving}
                    size={currentRoomId === 'mystery_island' ? 'md' : 'sm'}
                    fedAt={petFedMap[pet.instanceId] || 0}
                    reaction={ownerEmoteDef?.petReaction || null}
                    reactionAt={p.emoteAt || 0}
                    reactionDurationMs={ownerEmoteDur}
                  />
                </button>
              );
            })}
        </div>

        {/* Viewport-space Ambient Falling Snow */}
        {showSnow && !a11yPrefs.reduceMotion && (
          <SnowfallOverlay zClassName="z-[14]" variant="town" />
        )}

        {/* Island-Specific Ambient Effects (Fireflies, Embers, Crystals, Stars) */}
        {ambient === 'fireflies' && !a11yPrefs.reduceMotion && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[14]" aria-hidden="true">
            {AMBIENT_MOTES.map((m) => (
              <span
                key={m.id}
                className="gz-firefly absolute rounded-full bg-lime-200 shadow-[0_0_12px_4px_rgba(163,230,53,0.75)]"
                style={{
                  left: `${m.left}%`,
                  top: `${m.top}%`,
                  width: m.size,
                  height: m.size,
                  animationDuration: `${m.duration}s`,
                  animationDelay: `${m.delay}s`,
                }}
              />
            ))}
          </div>
        )}

        {ambient === 'embers' && !a11yPrefs.reduceMotion && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[14]" aria-hidden="true">
            {AMBIENT_MOTES.map((m) => (
              <span
                key={m.id}
                className="gz-ember absolute -bottom-3 rounded-full bg-orange-400 shadow-[0_0_10px_3px_rgba(251,146,60,0.8)]"
                style={{
                  left: `${m.left}%`,
                  width: Math.max(4, m.size - 1),
                  height: Math.max(4, m.size - 1),
                  animationDuration: `${m.duration + 1.5}s`,
                  animationDelay: `${m.delay}s`,
                }}
              />
            ))}
          </div>
        )}

        {ambient === 'crystals' && !a11yPrefs.reduceMotion && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[14]" aria-hidden="true">
            {AMBIENT_MOTES.map((m) => (
              <span
                key={m.id}
                className="gz-crystal absolute bg-cyan-200 shadow-[0_0_12px_4px_rgba(34,211,238,0.75)]"
                style={{
                  left: `${m.left}%`,
                  top: `${m.top}%`,
                  width: Math.max(5, m.size),
                  height: Math.max(5, m.size),
                  animationDuration: `${m.duration - 0.8}s`,
                  animationDelay: `${m.delay}s`,
                }}
              />
            ))}
          </div>
        )}

        {ambient === 'stars' && !a11yPrefs.reduceMotion && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-[14]" aria-hidden="true">
            {AMBIENT_MOTES.map((m) => (
              <span
                key={m.id}
                className="gz-twinkle absolute rounded-full bg-indigo-100 shadow-[0_0_12px_4px_rgba(165,180,252,0.85)]"
                style={{
                  left: `${m.left}%`,
                  top: `${m.top}%`,
                  width: Math.max(4, m.size - 1),
                  height: Math.max(4, m.size - 1),
                  animationDuration: `${m.duration - 1.5}s`,
                  animationDelay: `${m.delay}s`,
                }}
              />
            ))}
          </div>
        )}
      </div>

        {/* NPC Dialogue & Mystery Master Mission Modal (portaled above world & HUD) */}
        {activeNpc && typeof document !== 'undefined' && (() => {
          const isOrenNpc = activeNpc.id === 'npc_clothing_merchant';
          const isKingEladNpc = activeNpc.id === 'npc_eggplant_king_elad';
          const kingMessage = kingBowed
            ? 'קום, קום, נתין מצטיין! העיניים שלך מזהירות מרוב כבוד. אני, מלך החצילים האדיר ביותר אלעד, מעניק לך בזאת את ברכת החציל המוזהב ואת הרשות הרשמית להתלהב שפגשת אותי!'
            : kingDecreeIndex !== null
              ? KING_ELAD_DECREES[kingDecreeIndex]
              : activeNpc.greeting;
          return createPortal(
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className={`fixed bottom-[86px] left-1/2 -translate-x-1/2 z-[50] w-[min(94vw,460px)] rounded-3xl backdrop-blur-md border-[3px] shadow-2xl p-4 gz-pop-in ${
              isKingEladNpc
                ? 'bg-gradient-to-b from-[#2C0B3F]/98 via-[#3E1157]/98 to-[#220731]/98 text-[#FFF8E6] border-[#EAB308] shadow-[0_22px_54px_rgba(34,7,49,0.72)]'
                : isOrenNpc
                  ? 'bg-gradient-to-b from-[#3B1037]/97 via-[#4B1646]/97 to-[#2B0A29]/98 text-[#FFF5FA] border-[#EAB308] shadow-[0_20px_50px_rgba(43,10,41,0.65)]'
                  : 'bg-white/98 text-slate-900 border-amber-400'
            }`}
            role="dialog"
            aria-label={`שיחה עם ${activeNpc.name}`}
          >
            {isOrenNpc && (
              <img
                src={STORYBOOK_ASSETS.orenBoutiqueEmblem}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute -top-5 -left-4 w-12 h-12 rounded-full border-2 border-[#F2C94C] object-cover shadow-lg"
              />
            )}
            {isKingEladNpc && (
              <img
                src={EGGPLANT_KING_EMBLEM}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute -top-5 -left-4 w-12 h-12 rounded-full border-2 border-[#F2C94C] object-cover shadow-[0_6px_18px_rgba(168,85,247,0.6)]"
              />
            )}
            <div className="flex items-start gap-3">
              <div
                className={`shrink-0 flex items-center justify-center overflow-hidden p-1 rounded-2xl border-2 ${
                  isKingEladNpc
                    ? 'w-20 h-22 sm:w-22 sm:h-24 bg-[radial-gradient(circle_at_50%_75%,rgba(250,204,21,0.42),rgba(147,51,234,0.36)_55%,rgba(34,7,49,0.95)_100%)] border-[#F2C94C] shadow-inner'
                    : isOrenNpc
                      ? 'w-20 h-22 bg-[radial-gradient(circle_at_50%_75%,rgba(254,240,138,0.45),rgba(219,39,119,0.28)_55%,rgba(43,10,41,0.92)_100%)] border-[#F2C94C] shadow-inner'
                      : 'w-16 h-18 bg-gradient-to-b from-amber-50 to-sky-50 border-amber-200'
                }`}
              >
                {activeNpc.imageSrc ? (
                  <img
                    src={activeNpc.imageSrc}
                    alt={activeNpc.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-bottom"
                  />
                ) : (
                  <WorldAvatar
                    username={activeNpc.name}
                    level={99}
                    avatarSpecies={activeNpc.avatarSpecies}
                    avatarColor={activeNpc.avatarColor}
                    avatarEyes={activeNpc.avatarEyes}
                    avatarExpression={activeNpc.avatarExpression}
                    avatarHat={activeNpc.avatarHat}
                    avatarOutfit={activeNpc.avatarOutfit}
                    avatarAccessory={activeNpc.avatarAccessory}
                    size="sm"
                    showLabel={false}
                  />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3
                      className={`text-sm sm:text-base font-black ${
                        isKingEladNpc
                          ? 'text-[#FEF08A]'
                          : isOrenNpc
                            ? 'text-[#FFE8F3]'
                            : 'text-slate-900'
                      }`}
                    >
                      {activeNpc.name}
                    </h3>
                    <p
                      className={`text-[11px] font-bold ${
                        isKingEladNpc
                          ? 'text-[#E9D5FF]'
                          : isOrenNpc
                            ? 'text-[#FCD34D]'
                            : 'text-amber-700'
                      }`}
                    >
                      {activeNpc.role}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNpc(null);
                      setKingDecreeIndex(null);
                      setKingBowed(false);
                    }}
                    aria-label="סגור שיחה"
                    className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      isKingEladNpc || isOrenNpc
                        ? 'bg-white/15 hover:bg-white/25 text-[#FFF8E6]'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p
                  key={isKingEladNpc ? `king_${kingBowed}_${kingDecreeIndex}` : activeNpc.id}
                  className={`text-xs sm:text-sm leading-snug ${
                    isKingEladNpc
                      ? 'text-[#FAF5FF] gz-pop-in'
                      : isOrenNpc
                        ? 'text-[#FCE7F3]'
                        : 'text-slate-800'
                  }`}
                >
                  {isKingEladNpc ? kingMessage : activeNpc.greeting}
                </p>
                <p
                  className={`text-[11px] font-bold rounded-xl px-2.5 py-1.5 leading-snug border ${
                    isKingEladNpc
                      ? 'text-[#FEF3C7] bg-[#581C87]/75 border-[#F2C94C]/50'
                      : isOrenNpc
                        ? 'text-[#FEF3C7] bg-[#6D1B5C]/70 border-[#F2C94C]/45'
                        : 'text-indigo-700 bg-indigo-50 border-indigo-100'
                  }`}
                >
                  {activeNpc.tip}
                </p>
              </div>
            </div>

            {activeNpc.actionLabel && activeNpc.actionTarget && (
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveNpc(null)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                    isOrenNpc
                      ? 'bg-white/14 hover:bg-white/22 text-[#FCE7F3]'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  להתראות
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = activeNpc.actionTarget;
                    setActiveNpc(null);
                    if (target === 'open_dojo_sensei' && onOpenDojoSensei) onOpenDojoSensei();
                    else if (target === 'open_arena') onOpenOverlay('arena');
                    else if (target === 'open_packs') onOpenOverlay('packs');
                    else if (target === 'open_pet_shop') {
                      if (onOpenPetShop) onOpenPetShop();
                      else onOpenOverlay('pet_shop');
                    }
                    else if (target === 'open_collection') onOpenOverlay('collection');
                    else if (target === 'open_avatar') {
                      if (currentRoomId === 'clothing_shop') onOpenOverlay('clothing_catalog');
                      else onJoinRoom('clothing_shop');
                    }
                    else if (target === 'open_friends') onOpenOverlay('friends');
                    else if (target === 'open_daily') onOpenOverlay('daily');
                    else if (target === 'open_leaderboard') onOpenOverlay('leaderboard');
                    else if (target === 'open_map') onOpenOverlay('map');
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-black cursor-pointer transition-transform hover:scale-[1.02] ${
                    isOrenNpc
                      ? 'bg-gradient-to-b from-[#FDE68A] via-[#F5B935] to-[#D97706] text-[#3B1037] border border-[#FFF8DC] shadow-md'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  {activeNpc.actionLabel}
                </button>
              </div>
            )}
            {isKingEladNpc && (
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveNpc(null);
                    setKingDecreeIndex(null);
                    setKingBowed(false);
                  }}
                  className="rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-colors bg-white/14 hover:bg-white/22 text-[#FAF5FF]"
                >
                  להתראות
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKingBowed(false);
                    setKingDecreeIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % KING_ELAD_DECREES.length,
                    );
                  }}
                  className="rounded-full px-3.5 py-1.5 text-xs font-black cursor-pointer transition-colors bg-[#6B21A8] hover:bg-[#7E22CE] text-[#FEF3C7] border border-[#F2C94C]/60"
                >
                  משפט מלכותי נוסף
                </button>
                <button
                  type="button"
                  onClick={() => setKingBowed(true)}
                  className="rounded-full px-4 py-1.5 text-xs font-black cursor-pointer transition-transform hover:scale-[1.03] bg-gradient-to-b from-[#FDE68A] via-[#F5B935] to-[#D97706] text-[#2C0B3F] border border-[#FFF8DC] shadow-md inline-flex items-center gap-1"
                >
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{kingBowed ? 'השתחווית בכבוד' : 'השתחווה בכבוד'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveNpc(null);
                    setKingDecreeIndex(null);
                    setKingBowed(false);
                    onOpenOverlay('eggplant_escape');
                  }}
                  className="rounded-full px-4 py-1.5 text-xs font-black cursor-pointer transition-transform hover:scale-[1.03] bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#26093A] border-2 border-[#FFF8DC] shadow-md inline-flex items-center gap-1"
                >
                  <span>שחק: הבריחה מהמקדש!</span>
                </button>
              </div>
            )}
          </div>,
          document.body,
          );
        })()}

        {/* Theatrical royal purple-gold transition veil when entering/exiting the Ancient Eggplant Temple (portaled above world, HUD & modals) */}
        {templeVeilKey > 0 && typeof document !== 'undefined' && createPortal(
          <div
            key={templeVeilKey}
            dir="rtl"
            aria-hidden="true"
            className="gz-temple-veil fixed inset-0 z-[85] pointer-events-none flex items-center justify-center"
            style={{
              background:
                'radial-gradient(circle at center, rgba(126,34,206,0.92) 0%, rgba(59,7,100,0.97) 52%, rgba(20,4,34,0.99) 100%)',
            }}
          >
            <div className="flex flex-col items-center gap-3">
              <img
                src={EGGPLANT_KING_EMBLEM}
                alt=""
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full border-[3px] border-[#F2C94C] object-cover shadow-[0_0_48px_rgba(250,204,21,0.55)]"
              />
              <span className="text-sm sm:text-base font-black text-[#FEF08A] tracking-wide drop-shadow">
                {currentRoomId === 'mystery_temple_interior'
                  ? 'מקדש החצילים העתיק'
                  : 'המקדש החיצוני'}
              </span>
            </div>
          </div>,
          document.body,
        )}

        {/* Unified Player Card (same frame for self and others; embedded wardrobe panel is self-only) */}
        {selectedPlayer && (() => {
          const activeCardPlayer =
            selectedPlayer.uid === user.uid
              ? renderPlayers.find((rp) => rp.uid === user.uid) || selectedPlayer
              : selectedPlayer;
          const isSelfCard = activeCardPlayer.uid === user.uid;
          return (
            <OtherPlayerCardModal
              player={activeCardPlayer}
              currentUserUid={user.uid}
              currentUserCoins={isSelfCard ? user.coins : undefined}
              friendship={
                isSelfCard
                  ? null
                  : friendships.find(
                      (f) =>
                        (f.requesterUid === user.uid && f.recipientUid === activeCardPlayer.uid) ||
                        (f.recipientUid === user.uid && f.requesterUid === activeCardPlayer.uid),
                    ) || null
              }
              isBlocked={isSelfCard ? false : (blockedUidSet?.has(activeCardPlayer.uid) ?? false)}
              isOnline={isSelfCard ? true : (onlineUidSet ? onlineUidSet.has(activeCardPlayer.uid) : true)}
              ownedCosmetics={isSelfCard ? ownedCosmetics : undefined}
              seenCosmetics={isSelfCard ? seenCosmetics : undefined}
              onEquipAvatar={isSelfCard ? onEquipAvatar : undefined}
              onClose={() => setSelectedPlayer(null)}
              onAddFriend={(username) => onAddFriend(username)}
              onRespondFriend={onRespondFriend}
              onRemoveFriend={onRemoveFriend}
              onBlockUser={onBlockUser}
              onUnblockUser={onUnblockUser}
              onViewProfile={(uid) => onViewCollection(uid)}
              onVisitCave={(uid) => onJoinRoom(`home_${uid}`)}
              onOpenTrade={(uid, username) => onOpenTrade?.(uid, username)}
              onOpenDM={(uid, username) => onOpenDM(uid, username)}
              onOpenGift={(uid, username) => onOpenGift?.(uid, username)}
              onChallengePlayer={(uid) => onChallengePlayer(uid)}
            />
          );
        })()}

      {/* MINIMAL CLEAN TOP GAME BAR */}
      <header className="fixed top-2.5 inset-x-3 z-30 flex items-start justify-between gap-2 pointer-events-none">
        {/* Right: Compact Avatar + Username + Coins + Room Location */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => onOpenOverlay('daily')}
            className="inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white backdrop-blur-md text-slate-900 border-2 border-sky-300 shadow-lg pl-3 pr-1.5 py-0.5 cursor-pointer transition-transform hover:scale-[1.02]"
            title="פרופיל ופרס יומי"
          >
            <div className="w-9 h-9 rounded-full bg-sky-100 border border-sky-200 flex items-center justify-center overflow-hidden shrink-0">
              <WorldAvatar
                username={user.username}
                level={user.level}
                avatarSpecies={user.avatarSpecies}
                avatarColor={user.avatarColor}
                avatarEyeColor={user.avatarEyeColor}
                avatarEyes={user.avatarEyes}
                avatarExpression={user.avatarExpression}
                avatarHat={user.avatarHat}
                avatarOutfit={user.avatarOutfit}
                avatarShirt={user.avatarShirt}
                avatarPants={user.avatarPants}
                avatarShoes={user.avatarShoes}
                avatarGlasses={user.avatarGlasses}
                avatarCostume={user.avatarCostume}
                avatarAccessory={user.avatarAccessory}
                size="xs"
                showLabel={false}
                isSelf
              />
            </div>
            <div className="flex flex-col items-start leading-tight">
              <span className="text-xs font-black" dir="ltr">
                {user.username}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-700">
                <GameCoinIcon className="w-4 h-4" />
                <span className="font-num">{user.coins.toLocaleString('he-IL')}</span>
              </span>
            </div>
            {dailyReady && (
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse"
                title="פרס יומי מוכן!"
              />
            )}
          </button>

          {!isHome && (
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-900/72 backdrop-blur-md text-white border border-white/25 shadow px-3 py-1 text-[11px] font-extrabold">
              <span
                className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}
                aria-hidden="true"
              />
              <span>{roomMeta?.name || 'עיירת השלג'}</span>
              <span className="text-white/45">·</span>
              <Users className="w-3 h-3 text-sky-300" aria-hidden="true" />
              <span className="font-num">{onlineCount || 1}</span>
              <span className="text-white/45">·</span>
              <Sparkles className="w-3 h-3 text-amber-300" aria-hidden="true" />
              <span className="font-num">{discoveredCount}/{ISLAND_SECRETS.length} סודות</span>
              {selfOnIce && (
                <>
                  <span className="text-white/45">·</span>
                  <span className="text-cyan-200">מחליק על הקרח! ⛸️</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Left: Back to Town (in cave), Custom Friends Button, Custom Map Button & Settings */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {isHome && (
            <button
              type="button"
              onClick={() => {
                setHomeEditing(false);
                onJoinRoom('plaza');
              }}
              aria-label="חזרה לעיירה"
              title="חזרה לעיירה"
              className="group relative shrink-0 inline-flex items-center justify-center p-0 bg-transparent border-0 rounded-2xl cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <img
                src="/assets/aistudio/image_5dc2e3fe.png"
                alt="חזרה לעיירה"
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-16 sm:h-[82px] md:h-[96px] w-auto object-contain pointer-events-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.38)] transition-all duration-150 group-hover:drop-shadow-[0_6px_12px_rgba(251,191,36,0.5)] group-active:drop-shadow-[0_2px_4px_rgba(15,23,42,0.4)]"
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenOverlay('friends')}
            aria-label="חברים והודעות"
            title="חברים והודעות"
            className="group relative shrink-0 inline-flex items-center justify-center p-0 bg-transparent border-0 rounded-2xl cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <img
              src="/assets/aistudio/image_9d851944.png"
              alt="חברים"
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-14 sm:h-16 md:h-[72px] w-auto object-contain pointer-events-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.38)] transition-all duration-150 group-hover:drop-shadow-[0_6px_12px_rgba(14,165,233,0.45)] group-active:drop-shadow-[0_2px_4px_rgba(15,23,42,0.4)]"
            />
            {unreadSocialCount > 0 && (
              <span className="absolute top-0.5 right-1 sm:right-1.5 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center px-1 border border-white shadow">
                {unreadSocialCount > 9 ? '9+' : unreadSocialCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenOverlay('map')}
            aria-label="מפת האיים"
            title="מפת האיים"
            className="group relative shrink-0 inline-flex items-center justify-center p-0 bg-transparent border-0 rounded-2xl cursor-pointer select-none transition-transform duration-150 ease-out hover:scale-110 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <img
              src="/assets/aistudio/image_3bd2fbd1.png"
              alt="מפה"
              draggable={false}
              referrerPolicy="no-referrer"
              className="h-14 sm:h-16 md:h-[72px] w-auto object-contain pointer-events-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.38)] transition-all duration-150 group-hover:drop-shadow-[0_6px_12px_rgba(14,165,233,0.45)] group-active:drop-shadow-[0_2px_4px_rgba(15,23,42,0.4)]"
            />
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label="הגדרות"
            aria-expanded={showSettings}
            className="gz-hud-btn bg-white/95 hover:bg-white text-slate-800 border-slate-300"
            title="הגדרות"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Compact Settings Popover */}
          {showSettings && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-[48px] left-0 z-50 w-56 rounded-3xl bg-white/98 backdrop-blur-md text-slate-900 border-2 border-sky-300 shadow-2xl p-2.5 flex flex-col gap-1"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenOverlay('daily');
                  setShowSettings(false);
                }}
                className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-amber-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Gift className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  פרס יומי ופרופיל
                </span>
                {dailyReady && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenOverlay('character_select');
                  setShowSettings(false);
                }}
                className="flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-amber-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
                החלף / עצב מפלצת
              </button>
              <button
                type="button"
                onClick={() => {
                  const selfPresence = renderPlayers.find((rp) => rp.uid === user.uid);
                  if (selfPresence) setSelectedPlayer(selfPresence);
                  setShowSettings(false);
                }}
                className="flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-violet-50 cursor-pointer"
              >
                <Shirt className="w-4 h-4 text-violet-600" aria-hidden="true" />
                ארון הבגדים שלי
              </button>
              {onOpenPets && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPets();
                    setShowSettings(false);
                  }}
                  className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-amber-50 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <PawPrint className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    חיות המחמד שלי
                  </span>
                  <span className="text-[11px] font-num text-amber-700">{userPets.length}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenOverlay('leaderboard');
                  setShowSettings(false);
                }}
                className="flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-amber-50 cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-600" aria-hidden="true" />
                דירוג ומשימות
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold hover:bg-sky-50 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {soundOn ? <Volume2 className="w-4 h-4 text-sky-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                  צלילי משחק
                </span>
                <span className="text-[11px] text-slate-500">{soundOn ? 'פעיל' : 'כבוי'}</span>
              </button>
              <div className="flex flex-col gap-1 rounded-2xl px-3 py-1.5 text-xs font-extrabold">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <Music className="w-4 h-4 text-purple-600" aria-hidden="true" />
                    עוצמת מוזיקה
                  </span>
                  <span className="text-[11px] font-num text-slate-500">
                    {audioSettings.muted ? 'כבוי' : `${Math.round(audioSettings.music * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label="עוצמת מוזיקה"
                  value={Math.round(audioSettings.music * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    unlockAudio();
                    setAudioSettings({
                      music: val,
                      ...(val > 0 && audioSettings.muted ? { muted: false } : {}),
                    });
                  }}
                  className="w-full h-1.5 accent-purple-600 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl px-3 py-1.5 text-xs font-extrabold">
                <span>נגישות</span>
                <AccessibilityMenu prefs={a11yPrefs} onChange={onChangeA11y} />
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenOverlay('admin');
                  setShowSettings(false);
                }}
                className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold cursor-pointer ${
                  isAdmin
                    ? 'hover:bg-amber-50 text-amber-700'
                    : 'hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Shield
                  className={`w-4 h-4 ${isAdmin ? 'text-amber-600' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                {isAdmin ? 'לוח ניהול' : 'כניסת מנהל'}
              </button>
              <div className="my-1 border-t border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onSignOut();
                }}
                className="flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                התנתק מהחשבון
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Mobile Touch D-Pad */}
      {!homeEditing && (
        <div
          className="md:hidden fixed bottom-[80px] right-3 z-30 grid grid-cols-3 gap-1 w-[116px] pointer-events-auto opacity-85"
          aria-label="בקרי תנועה למובייל"
        >
          <span />
          <button
            type="button"
            aria-label="זוז למעלה"
            onPointerDown={(e) => { e.preventDefault(); keysRef.current.add('up'); mobileDirRef.current.dy = -1; walkTargetRef.current = null; setWalkTarget(null); }}
            onPointerUp={() => { keysRef.current.delete('up'); mobileDirRef.current.dy = 0; }}
            onPointerLeave={() => { keysRef.current.delete('up'); mobileDirRef.current.dy = 0; }}
            onPointerCancel={() => { keysRef.current.delete('up'); mobileDirRef.current.dy = 0; }}
            className="w-9 h-9 rounded-full bg-white/90 border-2 border-sky-300 shadow flex items-center justify-center text-sky-800 active:bg-sky-200 touch-none"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <span />
          <button
            type="button"
            aria-label="זוז ימינה"
            onPointerDown={(e) => { e.preventDefault(); keysRef.current.add('right'); mobileDirRef.current.dx = 1; walkTargetRef.current = null; setWalkTarget(null); }}
            onPointerUp={() => { keysRef.current.delete('right'); mobileDirRef.current.dx = 0; }}
            onPointerLeave={() => { keysRef.current.delete('right'); mobileDirRef.current.dx = 0; }}
            onPointerCancel={() => { keysRef.current.delete('right'); mobileDirRef.current.dx = 0; }}
            className="w-9 h-9 rounded-full bg-white/90 border-2 border-sky-300 shadow flex items-center justify-center text-sky-800 active:bg-sky-200 touch-none"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="זוז למטה"
            onPointerDown={(e) => { e.preventDefault(); keysRef.current.add('down'); mobileDirRef.current.dy = 1; walkTargetRef.current = null; setWalkTarget(null); }}
            onPointerUp={() => { keysRef.current.delete('down'); mobileDirRef.current.dy = 0; }}
            onPointerLeave={() => { keysRef.current.delete('down'); mobileDirRef.current.dy = 0; }}
            onPointerCancel={() => { keysRef.current.delete('down'); mobileDirRef.current.dy = 0; }}
            className="w-9 h-9 rounded-full bg-white/90 border-2 border-sky-300 shadow flex items-center justify-center text-sky-800 active:bg-sky-200 touch-none"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="זוז שמאלה"
            onPointerDown={(e) => { e.preventDefault(); keysRef.current.add('left'); mobileDirRef.current.dx = -1; walkTargetRef.current = null; setWalkTarget(null); }}
            onPointerUp={() => { keysRef.current.delete('left'); mobileDirRef.current.dx = 0; }}
            onPointerLeave={() => { keysRef.current.delete('left'); mobileDirRef.current.dx = 0; }}
            onPointerCancel={() => { keysRef.current.delete('left'); mobileDirRef.current.dx = 0; }}
            className="w-9 h-9 rounded-full bg-white/90 border-2 border-sky-300 shadow flex items-center justify-center text-sky-800 active:bg-sky-200 touch-none"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Club Penguin-Style Cursor / Touch Preview Indicator (ONLY visible while hovering or tapping a hotspot) */}
      {activeHover && !homeEditing && (() => {
        const ArrowIcon =
          activeHover.direction === 'down'
            ? ArrowDown
            : activeHover.direction === 'left'
              ? ArrowLeft
              : activeHover.direction === 'right'
                ? ArrowRight
                : ArrowUp;
        const nudgeClass =
          activeHover.direction === 'down'
            ? 'gz-cp-nudge-down'
            : activeHover.direction === 'left'
              ? 'gz-cp-nudge-left'
              : activeHover.direction === 'right'
                ? 'gz-cp-nudge-right'
                : 'gz-cp-nudge-up';
        const isTransition = activeHover.kind === 'transition';
        const badgeStyle = isTransition
          ? 'bg-gradient-to-b from-[#7DD3FC] to-[#0284C7] text-white border-[#0C3554]'
          : activeHover.kind === 'secret' || activeHover.kind === 'treasure'
            ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#3A2006] border-[#4A2E1B]'
            : 'bg-gradient-to-b from-[#FFE066] to-[#F59E0B] text-[#3A2006] border-[#4A2E1B]';

        return (
          <div
            ref={activeHover.isTouchPreview ? undefined : cursorIndicatorRef}
            aria-live="polite"
            style={
              activeHover.isTouchPreview
                ? {
                    left: `${Math.max(16, Math.min(84, activeHover.anchorX))}%`,
                    top: `${Math.max(12, Math.min(78, activeHover.anchorY - 6))}%`,
                    transform: 'translate(-50%, -100%)',
                  }
                : { left: 0, top: 0 }
            }
            className={`fixed z-[45] pointer-events-none select-none gz-cp-badge-in ${
              activeHover.isTouchPreview ? '' : 'will-change-transform'
            }`}
          >
            <div className="flex items-center gap-2 rounded-2xl bg-[#FFFDF5]/96 backdrop-blur-md border-[2.5px] border-[#4A2E1B] shadow-[0_6px_0_rgba(74,46,27,0.3),0_12px_24px_rgba(15,23,42,0.28)] px-2.5 py-1.5">
              <span
                className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 shadow-sm ${badgeStyle}`}
                aria-hidden="true"
              >
                <ArrowIcon className={`w-4 h-4 stroke-[3] ${nudgeClass}`} />
              </span>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-xs sm:text-[13px] font-black text-[#3A2418] whitespace-nowrap">
                  {activeHover.label}
                </span>
                <span className="text-[10px] font-bold text-[#7A5638] whitespace-nowrap">
                  {activeHover.hint}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SLIM FROSTED BOTTOM CHAT & EMOTE BAR */}
      <footer className="fixed bottom-2.5 inset-x-3 z-30 flex flex-col items-center gap-2 pointer-events-none">
        {showPresets && (
          <div className="pointer-events-auto w-[min(94vw,520px)] rounded-3xl bg-white/95 backdrop-blur-md border-2 border-sky-300 shadow-2xl p-3">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-xs font-black text-sky-900">הודעות מהירות ובטוחות</span>
              <button
                type="button"
                onClick={() => setShowPresets(false)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="סגור הודעות מהירות"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAFE_CHAT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSendChat(preset.text, preset.id);
                    setShowPresets(false);
                  }}
                  className="rounded-full bg-sky-50 hover:bg-sky-100 text-slate-900 border border-sky-200 px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors"
                >
                  {preset.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {showEmotes && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto w-[min(94vw,440px)] rounded-3xl bg-[#FFFDF7]/98 backdrop-blur-md border-[2.5px] border-[#D4A853] shadow-2xl p-3 space-y-2.5 gz-pop-in"
            dir="rtl"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#4A2E1B]">
                <Smile className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                <span>אנימציות ותגובות</span>
              </div>
              <button
                type="button"
                onClick={() => setShowEmotes(false)}
                aria-label="סגור תפריט אנימציות"
                className="w-6 h-6 rounded-full hover:bg-[#F3E5C2] text-[#5C3F28] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1 text-[11px] font-black">
              {(
                [
                  { id: 'all', label: 'הכל' },
                  { id: 'actions', label: 'פעולות' },
                  { id: 'moods', label: 'רגשות' },
                  { id: 'funny', label: 'מצחיקים' },
                  { id: 'elements', label: 'יסודות' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEmoteTab(cat.id)}
                  className={`py-1 rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    emoteTab === cat.id
                      ? 'bg-[#6B3E1B] text-[#FFF8E6] border-[#3E2410]'
                      : 'bg-[#FBF4E2] text-[#5C3A21] border-[#D8C5A0] hover:bg-[#F3E5C2]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-52 overflow-y-auto px-0.5">
              {WORLD_EMOTES.filter((em) => emoteTab === 'all' || em.category === emoteTab).map((em) => (
                <button
                  key={em.id}
                  type="button"
                  title={em.label}
                  aria-label={em.label}
                  onClick={() => {
                    onSendEmote(em.id);
                    setShowEmotes(false);
                  }}
                  className="group rounded-2xl border border-[#DFCEAB] bg-white hover:bg-[#FEF3C7] hover:border-[#D97706] p-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all hover:-translate-y-0.5 shadow-sm"
                >
                  <span className="text-xl leading-none transition-transform duration-150 group-hover:scale-125">
                    {em.glyph}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#4A2E1B] truncate w-full text-center">
                    {em.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isMysteryZone && !homeEditing && !showPresets && !showEmotes && (
          <nav
            aria-label="אזורי אי המסתורין"
            className="pointer-events-auto max-w-[96vw] overflow-x-auto rounded-full bg-slate-950/78 backdrop-blur-md border border-cyan-300/45 shadow-xl px-1.5 py-1 flex items-center gap-1 flex-nowrap"
          >
            {MYSTERY_ISLAND_ZONES.map((zone) => {
              const active =
                currentRoomId === zone.id ||
                (zone.id === 'mystery_temple' && currentRoomId === 'mystery_temple_interior');
              const count = roomCounts[zone.id] || 0;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    if (!active) onJoinRoom(zone.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer border ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-white shadow-sm'
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? '#0F172A' : zone.color }}
                    aria-hidden="true"
                  />
                  <span>{zone.shortName}</span>
                  {count > 0 && (
                    <span
                      className={`font-num text-[10px] rounded-full px-1 ${
                        active ? 'bg-slate-950/15 text-slate-950' : 'bg-black/30 text-cyan-200'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onJoinRoom('island')}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black bg-amber-400/90 hover:bg-amber-300 text-slate-950 border border-white/70 cursor-pointer transition-colors"
            >
              <span>חזרה לים</span>
            </button>
          </nav>
        )}

        <div className="pointer-events-auto w-[min(95vw,660px)] rounded-full bg-white/92 backdrop-blur-md border-2 border-sky-300/90 shadow-2xl px-2 py-1.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowPresets((v) => !v);
              setShowEmotes(false);
            }}
            aria-label="הודעות מהירות"
            className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              showPresets ? 'bg-sky-600 text-white' : 'bg-sky-100 hover:bg-sky-200 text-sky-700'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowEmotes((v) => !v);
              setShowPresets(false);
            }}
            aria-label="אימוג׳ים"
            className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              showEmotes ? 'bg-amber-500 text-slate-950' : 'bg-amber-100 hover:bg-amber-200 text-amber-700'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          <form onSubmit={handleChatSubmit} className="flex-1 flex items-center gap-1.5 min-w-0">
            <input
              type="text"
              value={chatInput}
              maxLength={80}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="שלח הודעה בעיירת השלג... (WASD / חצים / לחיצה לתזוזה)"
              aria-label="הודעת צ׳אט בחדר"
              className="flex-1 min-w-0 bg-slate-100/90 focus:bg-white text-slate-900 placeholder:text-slate-500 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold border border-slate-200 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              aria-label="שלח הודעה"
              className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {onOpenPets && (
            <button
              type="button"
              onClick={onOpenPets}
              title="חיות המחמד שלי"
              aria-label="פתח את חיות המחמד שלי"
              className="hidden sm:inline-flex shrink-0 items-center justify-center w-9 h-9 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 cursor-pointer transition-colors"
            >
              <PawPrint className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onJoinRoom(`home_${user.uid}`)}
            title="המערה שלי"
            aria-label="עבור למערה שלי"
            className="hidden sm:inline-flex shrink-0 items-center justify-center w-9 h-9 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>

          <span className="hidden md:inline text-[10px] font-bold text-slate-500 pl-2 whitespace-nowrap">
            {roomCounts[currentRoomId] || 1} כאן
          </span>
        </div>
      </footer>
    </div>
  );
}
