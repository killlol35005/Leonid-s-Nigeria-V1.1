import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { GameCoinIcon } from './components/GameCoinIcon';
import {
  AlertCircle,
  CheckCircle2,
  Gift,
  Info,
  Layers,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  applyA11yPrefs,
  loadA11yPrefs,
  type AccessibilityPrefs,
} from './components/AccessibilityMenu';
import { AdminPage, type AdminExitHandler } from './components/AdminPage';
import { AuthGate } from './components/AuthGate';
import { SiteTopNav } from './components/SiteTopNav';
import { BattleArenaPage } from './components/BattleArenaPage';
import { SurfMinigameModal } from './components/SurfMinigameModal';
import { LavaEscapeMinigameModal } from './components/LavaEscapeMinigameModal';
import { WhosThereMinigameModal } from './components/WhosThereMinigameModal';
import { ArenaChampionModal } from './components/ArenaChampionModal';
import { emitArenaMpMessage } from './game/arena/mpClient';
import type { ArenaMpInvitePayload } from './game/arena/mpTypes';
import { EggplantEscapeModal } from './components/EggplantEscapeModal';
import { BombItModal } from './components/BombItModal';
import { emitBombItMpMessage } from './game/bombIt/mpClient';
import { CardDetailModal } from './components/CardDetailModal';
import {
  CharacterSelectScreen,
  type AvatarSelectionPatch,
} from './components/CharacterSelectScreen';
import { ClothingCatalogModal } from './components/ClothingCatalogModal';
import { CollectionPage } from './components/CollectionPage';
import {
  GAME_SCREEN_BACKDROPS,
  GAME_SCREEN_THEMES,
  GlossyCornerBolt,
  type UnifiedScreenId,
} from './components/gameShellTheme';
import { FriendsPage } from './components/FriendsPage';
import { LeaderboardPage } from './components/LeaderboardPage';
import { PackOpeningModal } from './components/PackOpeningModal';
import { PackShopPage } from './components/PackShopPage';
import { PetCollectionModal } from './components/PetCollectionModal';
import { PetInteractionModal, type PetInteractionTarget } from './components/PetInteractionModal';
import { PetShopModal } from './components/PetShopModal';
import { PlayerCollectionModal } from './components/PlayerCollectionModal';
import { WorldCanvas } from './components/WorldCanvas';
import type { WorldRewardBurst } from './components/WorldRewardObject';
import { WorldMapModal } from './components/WorldMapModal';
import { CardJitsuBattleStage } from './components/CardJitsuBattleStage';
import { CardJitsuTutorialModal } from './components/CardJitsuTutorialModal';
import { BeltProgressBar } from './components/CardJitsuBeltVisual';
import {
  BeltPromotionCeremonyModal,
  BeltProgressionModal,
  CardJitsuDeckViewerModal,
  DojoGameModeModal,
  DojoWaitingOverlay,
  NinjaGraduationModal,
  SenseiChallengeIntroModal,
  SenseiDialogueModal,
} from './components/DojoHubModals';
import { setDojoMusicMode, stopDojoMusic } from './game/cardJitsu/soundEngine';
import {
  DOJO_BATTLE_MATS,
  NINJA_MASK_ITEM_ID,
  type CardJitsuBeltId,
  type CardJitsuDifficulty,
  type CardJitsuMatchSnapshot,
  type DojoMatPresence,
  type DojoProgressData,
} from './game/cardJitsu/rules';
import { DEFAULT_CARDS, DEFAULT_PACKS } from './data/defaultCatalog';
import type { ClothingTransform, CosmeticOverrideRecord } from './data/worldCatalog';
import { api, ApiError } from './lib/api';
import type { CatalogLayoutsConfig } from './lib/catalogLayouts';
import { setCatalogLayouts } from './lib/catalogLayoutsStore';
import type { ItemCategoryDef } from './lib/itemCategories';
import { setItemCategories } from './lib/itemCategoriesStore';
import {
  removeClothingTransform,
  removeMonsterClothingTransform,
  setClothingPermissions,
  setClothingTransforms,
  setMonsterClothingTransforms,
  setMyPersonalTransforms,
  syncCosmeticOverrides,
  upsertClothingPermission,
  upsertClothingTransform,
  upsertMonsterClothingTransform,
} from './lib/clothingTransforms';
import {
  isSoundEnabled,
  setActiveRoomMusic,
  setSoundEnabled,
  sfx,
  subscribeAudioSettings,
  unlockAudio,
} from './lib/sound';
import type {
  ActiveBattleSnapshot,
  ActivePetPresence,
  BattleChallenge,
  CardGift,
  CardTrade,
  CatalogCard,
  CatalogPack,
  CatalogPet,
  DirectMessage,
  Friendship,
  FullGameState,
  GiftWrapOptions,
  HomePrivacy,
  PetToyId,
  PlacedHomeItem,
  ToastMessage,
  UserPet,
  WorldPlayerPresence,
} from './types';

type WorldOverlay =
  | null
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
  | 'bomb_it';

const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000;
const ISLAND_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export default function App() {
  const [booting, setBooting] = useState(true);
  const [gameState, setGameState] = useState<FullGameState | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [pendingRecoveryTitle, setPendingRecoveryTitle] = useState('שמור את קוד השחזור שלך');
  const [stagedState, setStagedState] = useState<FullGameState | null>(null);

  const [overlay, setOverlay] = useState<WorldOverlay>(null);
  const [rewardBurst, setRewardBurst] = useState<WorldRewardBurst | null>(null);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [a11yPrefs, setA11yPrefs] = useState<AccessibilityPrefs>(() => loadA11yPrefs());

  useEffect(() => {
    applyA11yPrefs(a11yPrefs);
  }, [a11yPrefs]);

  useEffect(() => {
    return subscribeAudioSettings((next) => {
      setSoundOn(!next.muted);
    });
  }, []);

  // Catalog
  const [cards, setCards] = useState<CatalogCard[]>(DEFAULT_CARDS);
  const [packs, setPacks] = useState<CatalogPack[]>(DEFAULT_PACKS);
  const [pets, setPets] = useState<CatalogPet[]>([]);

  // Real-time WebSocket state (Battles + Virtual World + DMs)
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [onlineUids, setOnlineUids] = useState<string[]>([]);
  const [inQueue, setInQueue] = useState(false);
  const [activeBattle, setActiveBattle] = useState<ActiveBattleSnapshot | null>(null);
  const activeBattleRef = useRef<ActiveBattleSnapshot | null>(null);
  activeBattleRef.current = activeBattle;
  const [incomingChallengeBanner, setIncomingChallengeBanner] = useState<BattleChallenge | null>(null);
  const [incomingArenaInvite, setIncomingArenaInvite] = useState<ArenaMpInvitePayload | null>(null);
  const [pendingArenaJoinCode, setPendingArenaJoinCode] = useState<string | null>(null);

  // Dojo & Card-Jitsu state
  const [dojoProgress, setDojoProgress] = useState<DojoProgressData | null>(null);
  const [dojoMats, setDojoMats] = useState<DojoMatPresence[]>([]);
  const [localDojoMatch, setLocalDojoMatch] = useState<CardJitsuMatchSnapshot | null>(null);
  const [dojoModal, setDojoModal] = useState<
    'none' | 'sensei' | 'tutorial' | 'modes' | 'belts' | 'deck' | 'sensei_intro'
  >('none');
  const [dojoBusy, setDojoBusy] = useState(false);
  const [lastPracticeDiff, setLastPracticeDiff] = useState<CardJitsuDifficulty>('medium');
  const [beltCeremony, setBeltCeremony] = useState<{
    prev: CardJitsuBeltId;
    next: CardJitsuBeltId;
  } | null>(null);
  const [ninjaCeremony, setNinjaCeremony] = useState(false);
  const dojoTutorialAutoCheckedRef = useRef<string | null>(null);

  // Virtual World state
  const [currentRoomId, setCurrentRoomId] = useState('plaza');
  const [roomPlayers, setRoomPlayers] = useState<WorldPlayerPresence[]>([]);
  const [roomCounts, setRoomCounts] = useState<Record<string, number>>({});
  const [homeData, setHomeData] = useState<{
    ownerUid: string;
    ownerUsername: string;
    roomTheme: string;
    items: PlacedHomeItem[];
    ownerPets?: UserPet[];
    isOwner: boolean;
  } | null>(null);
  const [petFedMap, setPetFedMap] = useState<Record<string, number>>({});
  const [petCollectionOpen, setPetCollectionOpen] = useState(false);
  const [petInteraction, setPetInteraction] = useState<PetInteractionTarget | null>(null);
  const [petShopInitialId, setPetShopInitialId] = useState<string | null>(null);
  const [petShopInitialTab, setPetShopInitialTab] = useState<'pets' | 'food'>('pets');
  const [returnToPetId, setReturnToPetId] = useState<string | null>(null);
  const [openPetToFeed, setOpenPetToFeed] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<'packs' | 'pets'>('packs');
  const currentRoomRef = useRef('plaza');
  currentRoomRef.current = currentRoomId;

  // Private messages, trade & gift targeting state
  const [dmTarget, setDmTarget] = useState<{ uid: string; username: string } | null>(null);
  const [tradeTarget, setTradeTarget] = useState<{ uid: string; username: string } | null>(null);
  const [giftTarget, setGiftTarget] = useState<{ uid: string; username: string } | null>(null);
  const [latestDM, setLatestDM] = useState<DirectMessage | null>(null);
  const [unreadDMs, setUnreadDMs] = useState(0);

  // UI action states
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [claimingMissionId, setClaimingMissionId] = useState<string | null>(null);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);
  const [authNavRequest, setAuthNavRequest] = useState<{
    view: 'start' | 'login' | 'register' | 'recover';
    nonce: number;
  } | null>(null);
  const [openingPack, setOpeningPack] = useState<{ openId: number; pack: CatalogPack; cards: CatalogCard[] } | null>(null);
  const [selectedCard, setSelectedCard] = useState<CatalogCard | null>(null);
  const [viewingPlayerUid, setViewingPlayerUid] = useState<string | null>(null);
  const [preselectedGiftCard, setPreselectedGiftCard] = useState<CatalogCard | null>(null);

  const showToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const applyCatalog = useCallback(
    (cat: {
      cards: CatalogCard[];
      packs: CatalogPack[];
      pets?: CatalogPet[];
      clothingTransforms?: Record<string, ClothingTransform>;
      clothingMonsterTransforms?: Record<string, ClothingTransform>;
      clothingPermissions?: Record<string, boolean>;
      cosmeticOverrides?: CosmeticOverrideRecord[];
      deletedCosmeticIds?: string[];
      catalogLayouts?: CatalogLayoutsConfig;
      itemCategories?: ItemCategoryDef[];
    }) => {
      if (Array.isArray(cat.cards)) setCards(cat.cards);
      if (Array.isArray(cat.packs)) setPacks(cat.packs);
      if (Array.isArray(cat.pets)) setPets(cat.pets);
      if (cat.clothingTransforms && typeof cat.clothingTransforms === 'object') {
        setClothingTransforms(cat.clothingTransforms);
      }
      if (cat.clothingMonsterTransforms && typeof cat.clothingMonsterTransforms === 'object') {
        setMonsterClothingTransforms(cat.clothingMonsterTransforms);
      }
      if (cat.clothingPermissions && typeof cat.clothingPermissions === 'object') {
        setClothingPermissions(cat.clothingPermissions);
      }
      if (Array.isArray(cat.cosmeticOverrides)) {
        syncCosmeticOverrides(cat.cosmeticOverrides, cat.deletedCosmeticIds);
      }
      if (cat.catalogLayouts && typeof cat.catalogLayouts === 'object') {
        setCatalogLayouts(cat.catalogLayouts);
      }
      if (Array.isArray(cat.itemCategories)) {
        setItemCategories(cat.itemCategories);
      }
    },
    [],
  );

  const refreshState = useCallback(async () => {
    try {
      const res = await api.state();
      setGameState(res.state);
      setUnreadDMs(res.state.unreadMessagesCount || 0);
    } catch {
      // Ignore background sync failure
    }
  }, []);

  // Boot: restore persistent session & load server catalog
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [cat, me] = await Promise.all([
          api.catalog().catch(() => null),
          api.me().catch(() => ({ authenticated: false, state: null })),
        ]);
        if (!active) return;
        if (cat) applyCatalog(cat);
        if (me.authenticated && me.state) {
          setGameState(me.state);
          setUnreadDMs(me.state.unreadMessagesCount || 0);
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyCatalog]);

  // Load authenticated player's personal clothing adjustments & permissions
  const activeUid = gameState?.user.uid ?? null;
  useEffect(() => {
    if (!activeUid) {
      setMyPersonalTransforms({});
      return;
    }
    let active = true;
    void api
      .getMyClothingTransforms()
      .then((res) => {
        if (!active) return;
        setMyPersonalTransforms(res.transforms ?? {});
        if (res.permissions) setClothingPermissions(res.permissions);
      })
      .catch(() => {
        // Ignore transient fetch failure
      });
    return () => {
      active = false;
    };
  }, [activeUid]);

  // Load room furniture whenever entering a Player Home
  useEffect(() => {
    if (!gameState || !currentRoomId.startsWith('home_')) {
      setHomeData(null);
      return;
    }
    const ownerUid = currentRoomId.slice('home_'.length);
    let active = true;
    void api
      .getHome(ownerUid)
      .then((res) => {
        if (!active) return;
        setHomeData({
          ownerUid: res.ownerUid,
          ownerUsername: res.ownerUsername,
          roomTheme: res.roomTheme,
          items: res.items,
          ownerPets: res.ownerPets || [],
          isOwner: res.isOwner,
        });
      })
      .catch((err) => {
        if (!active) return;
        showToast('error', err instanceof Error ? err.message : 'לא ניתן לטעון את המערה.');
        setCurrentRoomId('plaza');
      });
    return () => {
      active = false;
    };
  }, [currentRoomId, gameState?.user.uid, showToast]);

  // Real-time WebSocket connection for authenticated users
  useEffect(() => {
    if (!gameState) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      setInQueue(false);
      setActiveBattle(null);
      setIncomingChallengeBanner(null);
      setRoomPlayers([]);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled) {
          socket.close();
          return;
        }
        attempt = 0;
        setWsConnected(true);
        socket.send(JSON.stringify({ action: 'battle:sync' }));
        socket.send(JSON.stringify({ action: 'world:join_room', roomId: currentRoomRef.current }));
      };

      socket.onmessage = (event) => {
        let msg: { event?: string; type?: string; payload?: unknown };
        try {
          msg = JSON.parse(String(event.data)) as { event?: string; type?: string; payload?: unknown };
        } catch {
          return;
        }
        const eventName = msg.event || msg.type;
        if (!eventName) return;

        switch (eventName) {
          case 'presence:update': {
            const p = msg.payload as { onlineCount?: number; queueCount?: number; onlineUids?: string[] };
            setOnlineCount(Number(p.onlineCount || 0));
            setQueueCount(Number(p.queueCount || 0));
            setOnlineUids(Array.isArray(p.onlineUids) ? p.onlineUids : []);
            break;
          }
          case 'queue:status': {
            const p = msg.payload as { inQueue?: boolean; queueCount?: number };
            setInQueue(Boolean(p.inQueue));
            if (typeof p.queueCount === 'number') setQueueCount(p.queueCount);
            break;
          }
          case 'dojo:mats': {
            const p = msg.payload as { mats?: DojoMatPresence[] };
            if (Array.isArray(p?.mats)) setDojoMats(p.mats);
            break;
          }
          case 'battle:state': {
            const snap = msg.payload as ActiveBattleSnapshot | null;
            const prev = activeBattleRef.current;
            if (!snap) {
              activeBattleRef.current = null;
              setActiveBattle(null);
            } else {
              if ((!prev || prev.battleId !== snap.battleId || prev.status === 'finished') && snap.status !== 'finished') {
                sfx.win();
                setDojoModal('none');
                setOverlay('arena');
                setIncomingChallengeBanner(null);
              } else if (prev && prev.status === 'selecting' && snap.status === 'revealing' && snap.lastRound) {
                if (snap.lastRound.winner === 'me') sfx.win();
                else sfx.flip();
              }
              activeBattleRef.current = snap;
              setActiveBattle(snap);
              setInQueue(false);
            }
            break;
          }
          case 'battle:finished': {
            void refreshState();
            break;
          }
          case 'battle:error':
          case 'world:error': {
            const p = msg.payload as { error?: string; message?: string };
            const text = p?.error || p?.message;
            if (text) showToast('error', text);
            break;
          }
          case 'challenge:incoming': {
            const challenge = msg.payload as BattleChallenge;
            if (challenge?.id) {
              setIncomingChallengeBanner(challenge);
              sfx.click();
              void refreshState();
            }
            break;
          }
          case 'challenge:accepted': {
            setIncomingChallengeBanner(null);
            setDojoModal('none');
            setOverlay('arena');
            void refreshState();
            break;
          }
          case 'challenge:declined': {
            showToast('info', 'האתגר לקרב נדחה.');
            void refreshState();
            break;
          }

          // Virtual World Live Sync
          case 'world:room_state': {
            const p = msg.payload as { roomId: string; players: WorldPlayerPresence[]; counts?: Record<string, number> };
            if (p?.roomId) {
              setCurrentRoomId(p.roomId);
              setRoomPlayers(Array.isArray(p.players) ? p.players : []);
              if (p.counts) setRoomCounts(p.counts);
            }
            break;
          }
          case 'world:player_joined': {
            const player = msg.payload as WorldPlayerPresence;
            if (player?.uid) {
              setRoomPlayers((prev) =>
                prev.some((x) => x.uid === player.uid)
                  ? prev.map((x) => (x.uid === player.uid ? player : x))
                  : [...prev, player],
              );
            }
            break;
          }
          case 'world:player_left': {
            const p = msg.payload as { uid: string };
            if (p?.uid) {
              setRoomPlayers((prev) => prev.filter((x) => x.uid !== p.uid));
            }
            break;
          }
          case 'world:player_moved': {
            const p = msg.payload as { uid: string; x: number; y: number; facing: 'left' | 'right' };
            if (p?.uid) {
              setRoomPlayers((prev) =>
                prev.map((x) => (x.uid === p.uid ? { ...x, x: p.x, y: p.y, facing: p.facing } : x)),
              );
            }
            break;
          }
          case 'world:player_updated': {
            const player = msg.payload as WorldPlayerPresence;
            if (player?.uid) {
              setRoomPlayers((prev) =>
                prev.map((x) => (x.uid === player.uid ? { ...x, ...player } : x)),
              );
            }
            break;
          }
          case 'world:chat': {
            const p = msg.payload as { uid: string; text: string; at: number };
            if (p?.uid && p.text) {
              setRoomPlayers((prev) =>
                prev.map((x) => (x.uid === p.uid ? { ...x, chatText: p.text, chatAt: p.at } : x)),
              );
            }
            break;
          }
          case 'world:emote': {
            const p = msg.payload as {
              uid: string;
              emote: string;
              at: number;
              seq?: number;
              durationMs?: number;
            };
            if (p?.uid && p.emote) {
              setRoomPlayers((prev) =>
                prev.map((x) =>
                  x.uid === p.uid
                    ? {
                        ...x,
                        emote: p.emote,
                        emoteAt: p.at,
                        emoteSeq: p.seq,
                        emoteDurationMs: p.durationMs,
                      }
                    : x,
                ),
              );
            }
            break;
          }
          case 'world:pet_friendship': {
            const p = msg.payload as {
              petName?: string;
              source?: 'walk' | 'time';
              awarded?: number;
              leveledUp?: boolean;
              newLevel?: number;
            };
            if (p?.leveledUp && p.petName) {
              showToast('success', `רמת החברות עם ${p.petName} עלתה לרמה ${p.newLevel}!`);
              sfx.win();
            } else if (p?.awarded && p.petName && p.source === 'walk') {
              showToast('info', `+${p.awarded} נק׳ חברות עם ${p.petName} מהטיול!`);
            }
            void refreshState();
            break;
          }
          case 'world:counts': {
            const counts = msg.payload as Record<string, number>;
            if (counts && typeof counts === 'object') setRoomCounts(counts);
            break;
          }
          case 'world:home_updated': {
            const p = msg.payload as { ownerUid: string; roomTheme: string; items: PlacedHomeItem[] };
            if (p?.ownerUid) {
              setHomeData((prev) =>
                prev && prev.ownerUid === p.ownerUid
                  ? { ...prev, roomTheme: p.roomTheme, items: p.items }
                  : prev,
              );
            }
            break;
          }
          case 'world:home_pets_updated': {
            const p = msg.payload as { ownerUid: string; homePets: UserPet[] };
            if (p?.ownerUid) {
              setHomeData((prev) =>
                prev && prev.ownerUid === p.ownerUid
                  ? { ...prev, ownerPets: Array.isArray(p.homePets) ? p.homePets : [] }
                  : prev,
              );
            }
            break;
          }
          case 'world:pet_fed': {
            const p = msg.payload as { instanceId?: string; at?: number };
            if (p?.instanceId) {
              setPetFedMap((prev) => ({
                ...prev,
                [p.instanceId!]: p.at || Date.now(),
              }));
            }
            break;
          }
          case 'clothing:transform_updated': {
            const p = msg.payload as { transform?: ClothingTransform };
            if (p?.transform?.itemId) {
              upsertClothingTransform(p.transform);
            }
            break;
          }
          case 'clothing:transform_reset': {
            const p = msg.payload as { itemId?: string };
            if (p?.itemId) {
              removeClothingTransform(p.itemId);
            }
            break;
          }
          case 'clothing:monster_transform_updated': {
            const p = msg.payload as { transform?: ClothingTransform };
            if (p?.transform?.itemId && p?.transform?.speciesId) {
              upsertMonsterClothingTransform(p.transform);
            }
            break;
          }
          case 'clothing:monster_transform_reset': {
            const p = msg.payload as { itemId?: string; speciesId?: string };
            if (p?.itemId && p?.speciesId) {
              removeMonsterClothingTransform(p.itemId, p.speciesId);
            }
            break;
          }
          case 'clothing:permission_updated': {
            const p = msg.payload as { itemId?: string; allowPersonalEdit?: boolean };
            if (p?.itemId) {
              upsertClothingPermission(p.itemId, Boolean(p.allowPersonalEdit));
            }
            break;
          }
          case 'catalog:cosmetics_updated': {
            const p = msg.payload as {
              cosmeticOverrides?: CosmeticOverrideRecord[];
              deletedCosmeticIds?: string[];
            };
            if (Array.isArray(p?.cosmeticOverrides)) {
              syncCosmeticOverrides(p.cosmeticOverrides, p.deletedCosmeticIds);
            }
            break;
          }
          case 'catalog:categories_updated': {
            const p = msg.payload as {
              itemCategories?: ItemCategoryDef[];
            };
            if (Array.isArray(p?.itemCategories)) {
              setItemCategories(p.itemCategories);
            }
            break;
          }
          case 'catalog:updated': {
            const p = msg.payload as {
              catalog?: {
                cards: CatalogCard[];
                packs: CatalogPack[];
                pets?: CatalogPet[];
                clothingTransforms?: Record<string, ClothingTransform>;
                clothingMonsterTransforms?: Record<string, ClothingTransform>;
                clothingPermissions?: Record<string, boolean>;
                cosmeticOverrides?: CosmeticOverrideRecord[];
                deletedCosmeticIds?: string[];
                catalogLayouts?: CatalogLayoutsConfig;
                itemCategories?: ItemCategoryDef[];
              };
            };
            if (p?.catalog) {
              applyCatalog(p.catalog);
            }
            break;
          }
          case 'user:state_updated': {
            const p = msg.payload as { state?: FullGameState };
            if (p?.state?.user?.uid === gameState.user.uid) {
              setGameState(p.state);
            }
            break;
          }
          case 'dm:incoming': {
            const payload = msg.payload as DirectMessage | { message?: DirectMessage; senderUsername?: string };
            const dm = (payload && 'message' in payload ? payload.message : payload) as DirectMessage | undefined;
            const senderName =
              payload && 'senderUsername' in payload && payload.senderUsername
                ? payload.senderUsername
                : 'חבר';
            if (dm?.id) {
              setLatestDM(dm);
              if (dm.senderUid !== gameState.user.uid) {
                setUnreadDMs((c) => c + 1);
                sfx.click();
                showToast('info', `הודעה פרטית חדשה מאת ${senderName}!`);
              }
            }
            break;
          }
          case 'friend:location': {
            const p = msg.payload as { uid?: string; roomId?: string | null };
            if (p?.uid) {
              setGameState((prev) => {
                if (!prev) return prev;
                const nextLocs = { ...(prev.friendLocations || {}) };
                if (p.roomId) nextLocs[p.uid!] = p.roomId;
                else delete nextLocs[p.uid!];
                return { ...prev, friendLocations: nextLocs };
              });
            }
            break;
          }
          case 'friend:pet_updated': {
            const p = msg.payload as { uid?: string; activePet?: ActivePetPresence | null };
            if (p?.uid) {
              setGameState((prev) => {
                if (!prev) return prev;
                const existing = prev.friendProfiles?.[p.uid!];
                if (!existing) return prev;
                return {
                  ...prev,
                  friendProfiles: {
                    ...prev.friendProfiles,
                    [p.uid!]: { ...existing, activePet: p.activePet ?? null },
                  },
                };
              });
            }
            break;
          }
          case 'social:refresh': {
            const p = msg.payload as { kind?: string; message?: string };
            if (p?.message) {
              sfx.click();
              showToast('info', p.message);
            }
            void refreshState();
            break;
          }
          case 'invite:incoming': {
            const p = msg.payload as { fromUsername?: string; label?: string };
            if (p?.label) {
              sfx.click();
              showToast('info', `${p.fromUsername || 'חבר'} הזמין אותך אל ${p.label}!`);
            }
            void refreshState();
            break;
          }
          case 'furniture:gift': {
            const g = msg.payload as { itemName?: string; senderUsername?: string };
            sfx.coin();
            showToast(
              'success',
              `${g?.senderUsername || 'חבר'} שלח לך את "${g?.itemName || 'רהיט'}" במתנה למערה!`,
            );
            void refreshState();
            break;
          }
          default: {
            if (eventName.startsWith('arena:')) {
              emitArenaMpMessage(eventName, msg.payload);
              if (eventName === 'arena:invite_incoming') {
                const inv = msg.payload as ArenaMpInvitePayload;
                if (inv?.code) {
                  setIncomingArenaInvite(inv);
                  sfx.click();
                }
              }
            } else if (eventName.startsWith('bombit:')) {
              emitBombItMpMessage(eventName, msg.payload);
            }
            break;
          }
        }
      };

      socket.onclose = () => {
        if (wsRef.current === socket) wsRef.current = null;
        setWsConnected(false);
        if (cancelled) return;
        const delay = Math.min(12000, 1200 * Math.pow(1.6, attempt));
        attempt += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [gameState?.user.uid, refreshState, showToast]);

  const sendWsPayload = useCallback((payload: Record<string, unknown>) => {
    const socket = wsRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(payload));
    return true;
  }, []);

  const sendWsAction = useCallback(
    (action: string, cardId?: string) => {
      const ok = sendWsPayload(cardId ? { action, cardId } : { action });
      if (!ok) showToast('error', 'אין חיבור פעיל לשרת המשחק כרגע. מנסה להתחבר מחדש...');
    },
    [sendWsPayload, showToast],
  );

  const handleJoinRoom = useCallback(
    (roomId: string) => {
      sfx.click();
      setCurrentRoomId(roomId);
      sendWsPayload({ action: 'world:join_room', roomId });
      if (roomId !== 'dojo') {
        sendWsPayload({ action: 'dojo:mat_leave' });
        setDojoModal('none');
      }
    },
    [sendWsPayload],
  );

  // Load Dojo progress & auto-open interactive tutorial for first-time Dojo visitors
  useEffect(() => {
    const uid = gameState?.user?.uid;
    if (!uid || currentRoomId !== 'dojo') return;
    let active = true;
    void api
      .dojoProgress()
      .then((res) => {
        if (!active) return;
        setDojoProgress(res.progress);
        setDojoMats(res.mats);
        if (res.activeLocalMatch) setLocalDojoMatch(res.activeLocalMatch);
        if (!res.progress.tutorialCompleted && dojoTutorialAutoCheckedRef.current !== uid) {
          dojoTutorialAutoCheckedRef.current = uid;
          setDojoModal('tutorial');
        }
      })
      .catch(() => {
        // Non-fatal; room stays usable
      });
    sendWsPayload({ action: 'dojo:mats_sync' });
    return () => {
      active = false;
    };
  }, [currentRoomId, gameState?.user?.uid, sendWsPayload]);

  // Synchronize authentic Dojo Web Audio music lifecycle cleanly
  useEffect(() => {
    if (localDojoMatch) {
      setDojoMusicMode(localDojoMatch.mode === 'sensei' ? 'sensei' : 'battle');
      return;
    }
    if (activeBattle && overlay === 'arena') {
      setDojoMusicMode('battle');
      return;
    }
    if (dojoModal === 'sensei_intro') {
      setDojoMusicMode('sensei');
      return;
    }
    if (dojoModal === 'tutorial') {
      setDojoMusicMode('training');
      return;
    }
    if (currentRoomId === 'dojo') {
      setDojoMusicMode('dojo');
      return;
    }
    stopDojoMusic();
  }, [currentRoomId, dojoModal, localDojoMatch, activeBattle, overlay]);

  useEffect(() => () => stopDojoMusic(), []);

  const handleStartPracticeMatch = useCallback(
    async (difficulty: CardJitsuDifficulty) => {
      setLastPracticeDiff(difficulty);
      setDojoBusy(true);
      try {
        const res = await api.dojoStartMatch({ mode: 'practice', difficulty });
        setDojoModal('none');
        setLocalDojoMatch(res.match);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'לא ניתן להתחיל אימון.');
      } finally {
        setDojoBusy(false);
      }
    },
    [showToast],
  );

  const handleStartSenseiMatch = useCallback(async () => {
    setDojoBusy(true);
    try {
      const res = await api.dojoStartMatch({ mode: 'sensei' });
      setDojoModal('none');
      setLocalDojoMatch(res.match);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'לא ניתן להתחיל את אתגר סנסיי.');
    } finally {
      setDojoBusy(false);
    }
  }, [showToast]);

  const handleSelectLocalDojoCard = useCallback(
    async (cardId: string) => {
      setDojoBusy(true);
      try {
        const res = await api.dojoSelectCard(cardId);
        setLocalDojoMatch(res.match);
        if (res.match.settlement?.dojoProgress) {
          setDojoProgress(res.match.settlement.dojoProgress);
        }
        if (res.state) setGameState(res.state);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'לא ניתן לשחק קלף כרגע.');
      } finally {
        setDojoBusy(false);
      }
    },
    [showToast],
  );

  const handleForfeitLocalDojoMatch = useCallback(async () => {
    setDojoBusy(true);
    try {
      const res = await api.dojoForfeitMatch();
      setLocalDojoMatch(res.match);
      if (res.match.settlement?.dojoProgress) {
        setDojoProgress(res.match.settlement.dojoProgress);
      }
      setGameState(res.state);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בפרישה מהקרב.');
      setLocalDojoMatch(null);
    } finally {
      setDojoBusy(false);
    }
  }, [showToast]);

  const handleCompleteDojoTutorial = useCallback(async () => {
    setDojoModal('none');
    try {
      const res = await api.dojoCompleteTutorial();
      setDojoProgress(res.progress);
      showToast('success', 'כל הכבוד! השלמת את הדרכת הדוג׳ו.');
    } catch {
      // Allow closing gracefully
    }
  }, [showToast]);

  const handleMove = useCallback(
    (x: number, y: number, facing: 'left' | 'right') => {
      sendWsPayload({ action: 'world:move', x, y, facing });
    },
    [sendWsPayload],
  );

  const handleSendChat = useCallback(
    (text: string, presetId?: string) => {
      const ok = sendWsPayload(
        presetId ? { action: 'world:chat', presetId, text } : { action: 'world:chat', text },
      );
      if (!ok) showToast('error', 'אין חיבור פעיל לצ׳אט כרגע.');
    },
    [sendWsPayload, showToast],
  );

  const handleSendEmote = useCallback(
    (emote: string) => {
      sendWsPayload({ action: 'world:emote', emote });
    },
    [sendWsPayload],
  );

  // Subtle background refresh
  useEffect(() => {
    if (!gameState) return;
    const onFocus = () => {
      void refreshState();
      sendWsPayload({ action: 'battle:sync' });
    };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshState();
      }
    }, 18000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [Boolean(gameState), refreshState, sendWsPayload]);

  const isAdmin = gameState?.user.role === 'admin';
  const [adminDirty, setAdminDirty] = useState(false);
  const adminExitHandlerRef = useRef<AdminExitHandler | null>(null);

  const requestOverlayTransition = useCallback(
    (target: WorldOverlay) => {
      if (target === overlay) return;
      if (overlay === 'admin' && isAdmin && adminExitHandlerRef.current) {
        adminExitHandlerRef.current(() => {
          setOverlay(target);
        });
        return;
      }
      setOverlay(target);
    },
    [overlay, isAdmin],
  );

  useEffect(() => {
    if (overlay !== 'admin') {
      setAdminDirty(false);
      adminExitHandlerRef.current = null;
    }
  }, [overlay]);

  useEffect(() => {
    if (overlay !== 'admin' || !isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        requestOverlayTransition(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overlay, isAdmin, requestOverlayTransition]);

  useEffect(() => {
    if (overlay !== 'admin' || !isAdmin || !adminDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [overlay, isAdmin, adminDirty]);

  const unreadSocialCount = useMemo(() => {
    if (!gameState) return 0;
    const uid = gameState.user.uid;
    const unreadNotifs = gameState.notifications.filter((n) => !n.read).length;
    const pendingFriends = gameState.friendships.filter(
      (f) => f.status === 'pending' && f.recipientUid === uid,
    ).length;
    const pendingChallenges = gameState.challenges.filter(
      (c) => c.status === 'pending' && c.targetUid === uid,
    ).length;
    return unreadNotifs + pendingFriends + pendingChallenges + unreadDMs;
  }, [gameState, unreadDMs]);

  const ownedUniqueCount = useMemo(() => {
    if (!gameState) return 0;
    return Object.values(gameState.userCards).filter((e) => e.count > 0).length;
  }, [gameState]);

  const ownedTotalCount = useMemo(() => {
    if (!gameState) return 0;
    return Object.values(gameState.userCards).reduce((sum, e) => sum + (e.count > 0 ? e.count : 0), 0);
  }, [gameState]);

  const friendUidSet = useMemo(() => {
    if (!gameState) return new Set<string>();
    const uid = gameState.user.uid;
    const set = new Set<string>();
    for (const f of gameState.friendships) {
      if (f.status === 'accepted') {
        set.add(f.requesterUid === uid ? f.recipientUid : f.requesterUid);
      }
    }
    return set;
  }, [gameState]);

  const blockedUidSet = useMemo(
    () => new Set((gameState?.blockedUsers || []).map((b) => b.uid)),
    [gameState?.blockedUsers],
  );

  const onlineUidSet = useMemo(() => new Set(onlineUids), [onlineUids]);

  const friendNames = useMemo(() => {
    if (!gameState) return [];
    const uid = gameState.user.uid;
    return gameState.friendships
      .filter((f) => f.status === 'accepted')
      .map((f) => ({
        uid: f.requesterUid === uid ? f.recipientUid : f.requesterUid,
        username: f.requesterUid === uid ? f.recipientUsername : f.requesterUsername,
      }));
  }, [gameState]);

  const dailyReady = useMemo(() => {
    const last = gameState?.user.lastDailyClaimAt || 0;
    return Date.now() - last >= DAILY_COOLDOWN_MS;
  }, [gameState?.user.lastDailyClaimAt]);

  const islandReady = useMemo(() => {
    const last = gameState?.user.lastIslandClaimAt || 0;
    return Date.now() - last >= ISLAND_COOLDOWN_MS;
  }, [gameState?.user.lastIslandClaimAt]);

  const hasCompetingAudioOverlay =
    Boolean(openingPack) ||
    overlay === 'eggplant_escape' ||
    overlay === 'surf_game' ||
    overlay === 'lava_escape_game' ||
    overlay === 'whos_there' ||
    overlay === 'arena_champion' ||
    overlay === 'bomb_it' ||
    overlay === 'packs';

  const shouldPlayTempleMusic =
    Boolean(gameState?.user) &&
    currentRoomId === 'mystery_temple_interior' &&
    !hasCompetingAudioOverlay;

  useEffect(() => {
    setActiveRoomMusic(shouldPlayTempleMusic ? currentRoomId : null);
  }, [shouldPlayTempleMusic, currentRoomId]);

  useEffect(() => {
    return () => {
      setActiveRoomMusic(null);
    };
  }, []);

  useEffect(() => {
    if (!shouldPlayTempleMusic) return;
    const handleUnlock = () => {
      unlockAudio();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [shouldPlayTempleMusic]);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  // Auth Handlers (username + password only)
  const handleLogin = async (username: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await api.login(username, password);
      setGameState(res.state);
      setUnreadDMs(res.state.unreadMessagesCount || 0);
      setCurrentRoomId('plaza');
      sfx.coin();
      showToast('success', `ברוך הבא לכיכר העיר, ${res.state.user.username}!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'שגיאה בהתחברות.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (
    username: string,
    password: string,
    confirmPassword: string,
  ): Promise<string | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await api.register(username, password, confirmPassword);
      setStagedState(res.state);
      setPendingRecoveryTitle('שמור את קוד השחזור שלך');
      setPendingRecoveryCode(res.recoveryCode);
      sfx.win();
      return res.recoveryCode;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'שגיאה בהרשמה.');
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRecover = async (
    username: string,
    recoveryCode: string,
    newPassword: string,
    confirmPassword: string,
  ): Promise<string | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await api.recover(username, recoveryCode, newPassword, confirmPassword);
      setStagedState(res.state);
      setPendingRecoveryTitle('הסיסמה אופסה! קוד שחזור חדש');
      setPendingRecoveryCode(res.recoveryCode);
      sfx.win();
      return res.recoveryCode;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'שגיאה בשחזור הסיסמה.');
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAcknowledgeRecoveryCode = () => {
    if (stagedState) {
      setGameState(stagedState);
      setUnreadDMs(stagedState.unreadMessagesCount || 0);
      setCurrentRoomId('plaza');
      showToast('success', `ברוך הבא לעולם של GAMEZONE, ${stagedState.user.username}!`);
    }
    setPendingRecoveryCode(null);
    setStagedState(null);
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setGameState(null);
    setStagedState(null);
    setPendingRecoveryCode(null);
    setActiveBattle(null);
    setInQueue(false);
    setOverlay(null);
    setRoomPlayers([]);
    setMyPersonalTransforms({});
    showToast('info', 'התנתקת מהחשבון.');
  };

  // Economy & World Actions
  const handleClaimDaily = async () => {
    setClaimingDaily(true);
    try {
      const res = await api.claimDaily();
      setGameState(res.state);
      sfx.coin();
      showToast('success', `אספת ${res.amount} מטבעות! רצף כניסה: ${res.streak} ימים.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה באיסוף הפרס.');
    } finally {
      setClaimingDaily(false);
    }
  };

  const handleClaimIsland = async (islandId: string) => {
    try {
      const targetId = islandId || 'island';
      const res = await api.claimIsland(targetId);
      setGameState(res.state);
      sfx.win();
      setRewardBurst({ target: targetId, coins: res.amount, xp: res.xp, seq: Date.now() });
      const extra =
        res.levelUpBonus > 0 ? ` ועלית לרמה ${res.newLevel} (+${res.levelUpBonus} מטבעות)!` : '';
      showToast('success', `אספת את ${res.islandName}! +${res.amount} מטבעות ו-+${res.xp} XP${extra}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'התיבה עדיין נעולה. חזור מאוחר יותר!');
    }
  };

  const handleDiscoverSecret = async (secretId: string) => {
    try {
      const res = await api.discoverSecret(secretId);
      setGameState(res.state);
      if (res.alreadyDiscovered) {
        showToast('info', `כבר גילית את הסוד "${res.secretName}"!`);
        return;
      }
      sfx.win();
      setRewardBurst({ target: secretId, coins: res.coinsEarned, xp: res.xpEarned, seq: Date.now() });
      const extra = res.levelUpBonus > 0 ? ` (+${res.levelUpBonus} בונוס עליית רמה!)` : '';
      showToast(
        'success',
        `גילית סוד חבוי: "${res.secretName}"! +${res.coinsEarned} מטבעות ו-+${res.xpEarned} XP${extra}`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'לא ניתן לגלות את הסוד כרגע.');
    }
  };

  const handleClaimMasterExplorer = async () => {
    try {
      const res = await api.claimMasterExplorer();
      setGameState(res.state);
      sfx.win();
      const extra =
        res.levelUpBonus > 0 ? ` ועלית לרמה ${res.newLevel} (+${res.levelUpBonus} מטבעות)!` : '';
      showToast(
        'success',
        `השלמת את משימת העל "${res.title}"! +${res.coinsEarned} מטבעות ו-+${res.xpEarned} XP${extra}`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'עדיין לא גילית את כל 5 הסודות.');
    }
  };

  const handleBuyCosmetic = async (itemId: string) => {
    try {
      const res = await api.buyCosmetic(itemId);
      setGameState(res.state);
      sfx.coin();
      const qtySuffix =
        itemId.startsWith('furn_') && typeof res.quantity === 'number'
          ? ` (כמות במלאי: ${res.quantity})`
          : '';
      showToast(
        'success',
        itemId.startsWith('furn_')
          ? `הרהיט נרכש ונוסף למלאי המערה שלך!${qtySuffix}`
          : 'הפריט נרכש ונוסף לארון שלך!',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה ברכישת הפריט.');
    }
  };

  const handleGiftFurniture = async (itemId: string, recipientUid: string) => {
    try {
      const res = await api.giftFurniture(itemId, recipientUid);
      setGameState(res.state);
      sfx.coin();
      showToast('success', 'הרהיט נשלח במתנה ונוסף למלאי של החבר!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת המתנה.');
    }
  };

  const handleDiscoverSecretObject = async (objectId: string) => {
    try {
      const res = await api.discoverSecretObject(objectId);
      setGameState(res.state);
      if (res.alreadyUnlocked) {
        showToast('info', `כבר אספת את "${res.itemName}"!`);
        return;
      }
      sfx.win();
      setRewardBurst({ target: objectId, xp: res.xpEarned || 0, itemName: res.itemName, seq: Date.now() });
      showToast(
        'success',
        `מצאת פריט סודי: "${res.itemName}"!${res.xpEarned ? ` (+${res.xpEarned} XP)` : ''} הפריט נוסף לארון הבגדים!`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'לא ניתן לאסוף את הפריט הסודי כרגע.');
    }
  };

  const handleSyncState = async () => {
    try {
      const res = await api.state();
      setGameState(res.state);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בסנכרון הנתונים.');
    }
  };

  const handleEquipAvatar = async (patch: {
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
  }) => {
    try {
      const res = await api.equipAvatar(patch);
      setGameState(res.state);
      sfx.click();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בעדכון הדמות.');
    }
  };

  const handleSelectCharacter = async (patch: AvatarSelectionPatch) => {
    try {
      const isOnboarding = !gameState?.user.hasSelectedCharacter;
      const res = await api.selectCharacter(patch);
      setGameState(res.state);
      setOverlay(null);
      sfx.win();
      showToast(
        'success',
        isOnboarding
          ? 'המפלצת שלך נבחרה בהצלחה! ברוך הבא לעולם GameZone!'
          : 'המראה החדש של המפלצת שלך נשמר!',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשמירת הדמות.');
    }
  };

  const handleSaveHome = async (roomTheme: string, items: PlacedHomeItem[]): Promise<boolean> => {
    try {
      const res = await api.saveHome(roomTheme, items);
      setGameState(res.state);
      setHomeData((prev) => (prev ? { ...prev, roomTheme: res.roomTheme, items: res.items } : prev));
      sfx.win();
      showToast('success', 'עיצוב המערה שלך נשמר בהצלחה!');
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשמירת המערה.');
      return false;
    }
  };

  const handleClaimMission = async (missionId: string) => {
    setClaimingMissionId(missionId);
    try {
      const res = await api.claimMission(missionId);
      setGameState(res.state);
      sfx.win();
      const extra =
        res.levelUpBonus > 0 ? ` ועלית לרמה ${res.newLevel} (+${res.levelUpBonus} מטבעות)!` : '';
      showToast('success', `אספת +${res.rewardCoins} מטבעות ו-+${res.rewardXp} XP${extra}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה באיסוף פרס המשימה.');
    } finally {
      setClaimingMissionId(null);
    }
  };

  const handleBuyPack = async (pack: CatalogPack) => {
    if (buyingPackId !== null) return;
    const requestId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    setBuyingPackId(pack.id);
    try {
      const res = await api.openPack(pack.id, requestId);
      setGameState(res.state);
      sfx.packOpen();
      setOpeningPack({ openId: Date.now(), pack, cards: res.cards });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בפתיחת החבילה.');
    } finally {
      setBuyingPackId(null);
    }
  };

  const handleBuyPet = async (
    pet: CatalogPet,
    customName: string,
    activateNow: boolean,
  ): Promise<boolean> => {
    try {
      const res = await api.buyPet(pet.id, customName, activateNow);
      setGameState(res.state);
      sfx.win();
      showToast(
        'success',
        activateNow
          ? `אימצת את "${res.pet.customName}"! היא כבר עוקבת אחריך.`
          : `אימצת את "${res.pet.customName}"! היא מחכה לך במערה.`,
      );
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה באימוץ חיית המחמד.');
      return false;
    }
  };

  const handleActivatePet = async (instanceId: string) => {
    try {
      const res = await api.activatePet(instanceId);
      setGameState(res.state);
      sfx.click();
      showToast('success', `${res.pet.customName} עוקבת אחריך עכשיו!`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בהפעלת חיית המחמד.');
    }
  };

  const handleSendPetHome = async (instanceId: string) => {
    try {
      const res = await api.sendPetHome(instanceId);
      setGameState(res.state);
      sfx.click();
      showToast('info', `${res.pet.customName} חזרה לנוח במערה שלך.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת חיית המחמד הביתה.');
    }
  };

  const handleRenamePet = async (instanceId: string, newName: string) => {
    try {
      const res = await api.renamePet(instanceId, newName);
      setGameState(res.state);
      setPetInteraction((prev) =>
        prev && prev.mode === 'owner' && prev.pet.id === instanceId
          ? { mode: 'owner', pet: res.pet }
          : prev,
      );
      sfx.click();
      showToast('success', `השם עודכן ל־"${res.pet.customName}"!`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשינוי השם.');
    }
  };

  const handleFeedPet = async (
    instanceId: string,
    foodId?: string,
  ): Promise<{ ok: boolean; outOfFood?: boolean }> => {
    try {
      const res = await api.feedPet(instanceId, foodId);
      setGameState(res.state);
      setPetFedMap((prev) => ({ ...prev, [instanceId]: Date.now() }));
      setPetInteraction((prev) =>
        prev && prev.mode === 'owner' && prev.pet.id === instanceId
          ? { mode: 'owner', pet: res.pet }
          : prev,
      );
      sfx.coin();
      const frNote = res.friendship?.leveledUp
        ? ` רמת החברות עלתה לרמה ${res.friendship.newLevel}!`
        : res.friendship?.awarded
          ? ` (+${res.friendship.awarded} חברות)`
          : '';
      showToast('success', `האכלת את ${res.pet.customName}!${frNote}`);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.outOfFood) {
        return { ok: false, outOfFood: true };
      }
      showToast('error', err instanceof Error ? err.message : 'שגיאה בהאכלת חיית המחמד.');
      return { ok: false };
    }
  };

  const handleBuyPetFood = async (foodId: string, qty = 1): Promise<boolean> => {
    try {
      const res = await api.buyPetFood(foodId, qty);
      setGameState(res.state);
      sfx.coin();
      showToast('success', qty > 1 ? `נוספו ×${qty} פריטי אוכל למלאי שלך!` : 'האוכל נוסף למלאי שלך!');
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה ברכישת אוכל.');
      return false;
    }
  };

  const handlePlayPet = async (
    instanceId: string,
    opts?: { toyId?: PetToyId; score?: number },
  ): Promise<boolean> => {
    try {
      const res = await api.playPet(instanceId, opts);
      setGameState(res.state);
      setPetFedMap((prev) => ({ ...prev, [instanceId]: Date.now() }));
      setPetInteraction((prev) =>
        prev && prev.mode === 'owner' && prev.pet.id === instanceId
          ? { mode: 'owner', pet: res.pet }
          : prev,
      );
      sfx.win();
      const frNote = res.friendship?.leveledUp
        ? ` רמת החברות עלתה לרמה ${res.friendship.newLevel}!`
        : res.friendship?.dailyCapped
          ? ' (הגעת למגבלת החברות היומית לחיה זו)'
          : res.friendship?.awarded
            ? ` (+${res.friendship.awarded} חברות)`
            : '';
      showToast('success', `שיחקת עם ${res.pet.customName}!${frNote}`);
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה במשחק עם חיית המחמד.');
      return false;
    }
  };

  const handleInteractPet = async (instanceId: string): Promise<boolean> => {
    try {
      const res = await api.interactPet(instanceId);
      setGameState(res.state);
      setPetFedMap((prev) => ({ ...prev, [instanceId]: Date.now() }));
      setPetInteraction((prev) =>
        prev && prev.mode === 'owner' && prev.pet.id === instanceId
          ? { mode: 'owner', pet: res.pet }
          : prev,
      );
      sfx.click();
      const frNote = res.friendship?.leveledUp
        ? ` רמת החברות עלתה לרמה ${res.friendship.newLevel}!`
        : res.friendship?.dailyCapped
          ? ' (הגעת למגבלת החברות היומית לחיה זו)'
          : res.friendship?.awarded
            ? ` (+${res.friendship.awarded} חברות)`
            : '';
      showToast('success', `ליטפת את ${res.pet.customName}!${frNote}`);
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בליטוף חיית המחמד.');
      return false;
    }
  };

  const handleRestPet = async (instanceId: string): Promise<boolean> => {
    try {
      const res = await api.restPet(instanceId);
      setGameState(res.state);
      setPetInteraction((prev) =>
        prev && prev.mode === 'owner' && prev.pet.id === instanceId
          ? { mode: 'owner', pet: res.pet }
          : prev,
      );
      sfx.click();
      showToast(
        'success',
        `${res.pet.customName} נח והתרענן! (+${res.energyRestored} אנרגיה, +${res.healthRestored} בריאות)`,
      );
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'החיה כבר רעננה כרגע.');
      return false;
    }
  };

  const handleClickWorldPet = (
    ownerUid: string,
    ownerUsername: string,
    pet: ActivePetPresence | UserPet,
  ) => {
    if (!gameState) return;
    if (ownerUid === gameState.user.uid) {
      const petId = 'id' in pet ? pet.id : pet.instanceId;
      const owned = (gameState.userPets || []).find((p) => p.id === petId);
      if (owned) {
        setPetInteraction({ mode: 'owner', pet: owned });
        return;
      }
    }
    setPetInteraction({ mode: 'visitor', ownerUsername, pet });
  };

  const handleChallengeFriend = async (targetUid: string) => {
    try {
      const res = await api.sendChallenge(targetUid);
      setGameState(res.state);
      sfx.click();
      showToast('success', 'הזמנה לקרב נשלחה! ממתין לאישור החבר.');
      setViewingPlayerUid(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת האתגר.');
    }
  };

  const handleRespondChallenge = async (challengeId: string, accept: boolean) => {
    try {
      const res = await api.respondChallenge(challengeId, accept);
      setGameState(res.state);
      setIncomingChallengeBanner(null);
      if (accept) {
        setDojoModal('none');
        setOverlay('arena');
        sendWsAction('battle:sync');
      } else {
        showToast('info', 'ההזמנה לקרב נדחתה.');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בתגובה לאתגר.');
    }
  };

  const handleAddFriend = async (username: string) => {
    try {
      const res = await api.sendFriendRequest(username);
      setGameState(res.state);
      sfx.click();
      showToast(
        'success',
        res.autoAccepted
          ? res.message || `${res.username} אישר את בקשת החברות שלך!`
          : `בקשת חברות נשלחה אל ${res.username}!`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת בקשת חברות.');
    }
  };

  const handleRespondFriend = async (f: Friendship, accept: boolean) => {
    try {
      const res = await api.respondFriendRequest(f.id, accept);
      setGameState(res.state);
      showToast('success', accept ? 'החבר אושר!' : 'הבקשה נדחתה.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בעדכון הבקשה.');
    }
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    try {
      const res = await api.removeFriend(friendshipId);
      setGameState(res.state);
      showToast('info', 'החבר הוסר מהרשימה.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בהסרת החבר.');
    }
  };

  const handleJoinFriend = async (friendUid: string) => {
    try {
      const res = await api.joinFriend(friendUid);
      handleJoinRoom(res.roomId);
      setOverlay(null);
      sfx.click();
      showToast('success', 'הצטרפת לאזור של החבר!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'לא ניתן להצטרף לחבר כרגע.');
    }
  };

  const handleBlockUser = async (uid: string, username: string) => {
    try {
      const res = await api.blockUser(uid);
      setGameState(res.state);
      showToast('info', `${username} נחסם.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בחסימת השחקן.');
    }
  };

  const handleUnblockUser = async (uid: string) => {
    try {
      const res = await api.unblockUser(uid);
      setGameState(res.state);
      showToast('success', 'החסימה הוסרה.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בהסרת החסימה.');
    }
  };

  const handleSendGift = async (
    friendUid: string,
    friendUsername: string,
    card: CatalogCard,
    msg: string,
    wrap?: Partial<GiftWrapOptions>,
  ) => {
    try {
      const res = await api.sendGift(friendUid, card.id, msg, wrap);
      setGameState(res.state);
      sfx.flip();
      showToast(
        'success',
        wrap?.isWrapped
          ? `מתנה ארוזה נשלחה ל-${friendUsername}!`
          : `הקלף "${card.name}" נשלח במתנה ל-${friendUsername}!`,
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת המתנה.');
    }
  };

  const handleSendOwnedFurnitureGift = async (
    friendUid: string,
    itemId: string,
    msg: string,
    wrap?: Partial<GiftWrapOptions>,
  ) => {
    try {
      const res = await api.sendOwnedFurnitureGift(friendUid, itemId, msg, wrap);
      setGameState(res.state);
      sfx.flip();
      showToast(
        'success',
        wrap?.isWrapped
          ? 'הרהיט נשלח כמתנה ארוזה בצורה מאובטחת!'
          : 'הרהיט הועבר לחבר במתנה בצורה מאובטחת!',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בהעברת הרהיט במתנה.');
    }
  };

  const handleInviteFriendActivity = async (targetUid: string, activity: string) => {
    try {
      const res = await api.inviteFriendActivity(targetUid, activity);
      setGameState(res.state);
      sfx.click();
      showToast('success', 'ההזמנה נשלחה לחבר!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'לא ניתן לשלוח הזמנה כרגע.');
    }
  };

  const handleUpdateFriendsSettings = async (patch: {
    homePrivacy?: HomePrivacy;
    allowFriendRequests?: boolean;
    allowInvites?: boolean;
  }) => {
    try {
      const res = await api.updateFriendsSettings(patch);
      setGameState(res.state);
      showToast('success', 'הגדרות הפרטיות נשמרו!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשמירת ההגדרות.');
    }
  };

  const handleRespondGift = async (
    gift: CardGift,
    action: 'accept' | 'reject' | 'reclaim',
  ): Promise<boolean> => {
    try {
      const res = await api.respondGift(gift.id, action);
      setGameState(res.state);
      sfx.coin();
      const targetName = gift.itemType === 'furniture' ? 'מלאי המערה שלך' : 'האוסף שלך';
      showToast(
        'success',
        action === 'accept'
          ? `קיבלת את "${gift.cardName}" אל ${targetName}!`
          : action === 'reclaim'
            ? `"${gift.cardName}" הוחזר אל ${targetName}.`
            : 'המתנה נדחתה.',
      );
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בעדכון המתנה.');
      return false;
    }
  };

  const handleSendTrade = async (
    friendUid: string,
    friendUsername: string,
    offerCard: CatalogCard,
    requestCard: CatalogCard,
    msg: string,
  ) => {
    try {
      const res = await api.sendTrade(friendUid, offerCard.id, requestCard.id, msg);
      setGameState(res.state);
      sfx.flip();
      showToast('success', `הצעת ההחלפה נשלחה אל ${friendUsername}!`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בשליחת ההחלפה.');
    }
  };

  const handleRespondTrade = async (
    trade: CardTrade,
    action: 'accept' | 'reject' | 'reclaim' | 'complete',
  ) => {
    try {
      const res = await api.respondTrade(trade.id, action);
      setGameState(res.state);
      sfx.coin();
      showToast(
        'success',
        action === 'accept'
          ? 'ההחלפה הושלמה והקלפים הוחלפו בין שני החשבונות!'
          : action === 'reclaim'
            ? `הקלף "${trade.offerCardName}" הוחזר לאוסף שלך.`
            : 'ההצעה נדחתה.',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'שגיאה בעדכון ההחלפה.');
    }
  };

  if (booting) {
    return (
      <MotionConfig reducedMotion={a11yPrefs.reduceMotion ? 'always' : 'user'}>
        <div
          className="gz-cp-backdrop-world min-h-[100dvh] w-full flex flex-col overflow-x-hidden"
          role="status"
          aria-live="polite"
          dir="rtl"
        >
          <SiteTopNav isPlaying={false} reduceMotion={a11yPrefs.reduceMotion} />
          <div className="flex-1 w-full flex items-center justify-center p-0 sm:p-4 lg:p-6">
            <div className="w-full max-w-[1120px] min-h-[calc(100dvh-64px)] sm:min-h-[520px] sm:rounded-[20px] border-0 sm:border-[3px] sm:border-[#4FE0FF]/85 bg-[#0452A3]/45 shadow-[0_24px_64px_rgba(0,18,48,0.58),inset_0_1px_0_rgba(255,255,255,0.24)] flex flex-col items-center justify-center gap-4 text-white">
              <span className="font-display text-4xl sm:text-5xl tracking-[0.04em] text-white drop-shadow-[0_4px_12px_rgba(0,24,72,0.5)]">
                GAMEZONE
              </span>
              <div className="w-9 h-9 rounded-full border-4 border-sky-200/40 border-t-[#7CE8FF] animate-spin" aria-hidden="true" />
              <span className="text-sm font-bold text-sky-100">נכנסים לעולם GAMEZONE...</span>
            </div>
          </div>
        </div>
      </MotionConfig>
    );
  }

  if (!gameState || pendingRecoveryCode) {
    return (
      <MotionConfig reducedMotion={a11yPrefs.reduceMotion ? 'always' : 'user'}>
        <div
          className="gz-cp-backdrop-world min-h-[100dvh] w-full flex flex-col overflow-x-hidden"
          dir="rtl"
        >
          <SiteTopNav
            isPlaying={false}
            reduceMotion={a11yPrefs.reduceMotion}
            onPlayNow={() => setAuthNavRequest({ view: 'login', nonce: Date.now() })}
            onLogoClick={() => setAuthNavRequest({ view: 'start', nonce: Date.now() })}
          />
          <div className="flex-1 w-full flex flex-col">
            <AuthGate
              onLogin={handleLogin}
              onRegister={handleRegister}
              onRecover={handleRecover}
              pendingRecoveryCode={pendingRecoveryCode}
              pendingRecoveryTitle={pendingRecoveryTitle}
              onAcknowledgeRecoveryCode={handleAcknowledgeRecoveryCode}
              busy={authBusy}
              errorText={authError}
              onClearError={() => setAuthError(null)}
              a11yPrefs={a11yPrefs}
              onChangeA11y={setA11yPrefs}
              navRequest={authNavRequest}
            />
          </div>
        </div>
      </MotionConfig>
    );
  }

  const {
    user,
    profile,
    userCards,
    friendships,
    friendProfiles,
    friendLocations,
    gifts,
    trades,
    notifications,
    missions,
    battleHistory,
    challenges,
    ownedCosmetics,
    ownedCosmeticQuantities,
    seenCosmetics,
    islandClaims,
    discoveredSecrets,
    claimedSpecialMissions,
    userPets = [],
    blockedUsers = [],
    petFoodInventory = [],
  } = gameState;

  const isUnifiedCardWindow =
    overlay === 'packs' ||
    overlay === 'collection' ||
    overlay === 'leaderboard' ||
    overlay === 'friends' ||
    (overlay === 'arena' && !activeBattle);
  const isPanelOverlay = isUnifiedCardWindow || overlay === 'admin';

  return (
    <MotionConfig reducedMotion={a11yPrefs.reduceMotion ? 'always' : 'user'}>
      <div
        className="gz-cp-backdrop-world fixed inset-0 w-screen h-[100dvh] flex flex-col overflow-hidden"
        dir="rtl"
      >
        <SiteTopNav isPlaying reduceMotion={a11yPrefs.reduceMotion} />
        <div
          className="flex-1 min-h-0 w-full flex items-center justify-center p-0 sm:p-3 md:p-4 lg:p-5 overflow-hidden"
          dir="rtl"
        >
          <div
            id="gz-game-frame"
            className="relative w-full h-full max-w-[1460px] max-h-[860px] sm:rounded-[20px] lg:rounded-[24px] overflow-hidden border-0 sm:border-[3.5px] sm:border-[#4FE0FF]/85 bg-[#0362B5] shadow-[0_24px_64px_rgba(0,18,48,0.62),0_0_0_1px_rgba(10,58,132,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] [transform:translateZ(0)]"
            dir="rtl"
          >
          {/* LIVE 2D MULTIPLAYER VIRTUAL WORLD (PRIMARY VIEW) */}
          <WorldCanvas
          user={user}
          isAdmin={isAdmin}
          overlayOpen={Boolean(overlay || openingPack || dojoModal || viewingPlayerUid)}
          wsConnected={wsConnected}
          onlineCount={onlineCount}
          currentRoomId={currentRoomId}
          roomPlayers={roomPlayers}
          roomCounts={roomCounts}
          homeData={homeData}
          ownedCosmetics={ownedCosmetics || []}
          ownedCosmeticQuantities={ownedCosmeticQuantities || {}}
          seenCosmetics={seenCosmetics || []}
          unreadSocialCount={unreadSocialCount}
          dailyReady={dailyReady}
          islandReady={islandReady}
          islandClaims={islandClaims || {}}
          discoveredSecrets={discoveredSecrets || []}
          claimedSpecialMissions={claimedSpecialMissions || []}
          friendUidSet={friendUidSet}
          friendships={friendships}
          blockedUidSet={blockedUidSet}
          onlineUidSet={onlineUidSet}
          soundOn={soundOn}
          a11yPrefs={a11yPrefs}
          onChangeA11y={setA11yPrefs}
          onToggleSound={handleToggleSound}
          onSignOut={handleSignOut}
          onJoinRoom={handleJoinRoom}
          onMove={handleMove}
          onSendChat={handleSendChat}
          onSendEmote={handleSendEmote}
          onOpenOverlay={(ov) => {
            sfx.click();
            setOverlay(ov);
          }}
          onClaimIsland={(islandId) => void handleClaimIsland(islandId)}
          onDiscoverSecret={(secretId) => void handleDiscoverSecret(secretId)}
          onDiscoverSecretObject={(objectId) => void handleDiscoverSecretObject(objectId)}
          rewardBurst={rewardBurst}
          onClaimMasterExplorer={handleClaimMasterExplorer}
          onOpenDM={(uid, username) => {
            setDmTarget({ uid, username });
            setOverlay('friends');
          }}
          onOpenTrade={(uid, username) => {
            setTradeTarget({ uid, username });
            setOverlay('friends');
          }}
          onOpenGift={(uid, username) => {
            setGiftTarget({ uid, username });
            setOverlay('friends');
          }}
          onChallengePlayer={(uid) => void handleChallengeFriend(uid)}
          onViewCollection={(uid) => setViewingPlayerUid(uid)}
          onAddFriend={(username) => void handleAddFriend(username)}
          onRespondFriend={handleRespondFriend}
          onRemoveFriend={handleRemoveFriend}
          onBlockUser={handleBlockUser}
          onUnblockUser={handleUnblockUser}
          onSaveHome={handleSaveHome}
          onBuyCosmetic={handleBuyCosmetic}
          onEquipAvatar={handleEquipAvatar}
          onGiftFurniture={handleGiftFurniture}
          friends={friendNames}
          onUpdateHomeDraft={(roomTheme, items) =>
            setHomeData((prev) => (prev ? { ...prev, roomTheme, items } : prev))
          }
          userPets={userPets}
          petFedMap={petFedMap}
          catalogPets={pets}
          onOpenPetShop={(petId) => {
            sfx.click();
            setPetShopInitialId(petId || null);
            setOverlay('pet_shop');
          }}
          onOpenPets={() => {
            sfx.click();
            setPetCollectionOpen(true);
          }}
          onClickWorldPet={handleClickWorldPet}
          dojoMats={dojoMats}
          onJoinDojoMat={(matId) => {
            const ok = sendWsPayload({ action: 'dojo:mat_join', matId });
            if (!ok) {
              showToast('error', 'אין חיבור פעיל לשרת המשחק כרגע. מנסה להתחבר מחדש...');
            } else {
              showToast('info', 'מצטרף למחצלת הקרב...');
            }
          }}
          onLeaveDojoMat={() => {
            sendWsPayload({ action: 'dojo:mat_leave' });
          }}
          onOpenDojoSensei={() => {
            sfx.click();
            setDojoModal('sensei');
          }}
        />

        {/* Compact Floating Dojo HUD Bar (only visible inside Dojo lobby) */}
        {currentRoomId === 'dojo' && !activeBattle && !localDojoMatch && overlay === null && dojoProgress && (
          <div
            dir="rtl"
            className="fixed bottom-16 left-1/2 z-[42] flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-amber-400/65 bg-slate-950/82 px-3.5 py-2 text-amber-50 shadow-2xl backdrop-blur-md"
          >
            <BeltProgressBar beltPoints={dojoProgress.beltPoints} isNinja={dojoProgress.isNinja} compact />
            <div className="hidden sm:block h-6 w-px bg-amber-300/30" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDojoModal('sensei')}
                className="whitespace-nowrap rounded-xl border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-xs font-black text-amber-200 transition hover:bg-amber-500/35"
              >
                סנסיי
              </button>
              <button
                type="button"
                onClick={() => setDojoModal('modes')}
                className="whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow transition hover:brightness-110"
              >
                קרב Card-Jitsu
              </button>
              <button
                type="button"
                onClick={() => setDojoModal('deck')}
                className="whitespace-nowrap rounded-xl border border-amber-300/35 bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-white/20"
              >
                קלפים
              </button>
              <button
                type="button"
                onClick={() => setDojoModal('belts')}
                className="whitespace-nowrap rounded-xl border border-amber-300/35 bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-white/20"
              >
                חגורות
              </button>
            </div>
          </div>
        )}

        {/* Waiting on Mat or Queue Overlay */}
        {(() => {
          const myWaitingMat = dojoMats.find((m) => m.waitingUid === user.uid);
          if (activeBattle || localDojoMatch) return null;
          if (myWaitingMat) {
            const label = DOJO_BATTLE_MATS.find((d) => d.id === myWaitingMat.matId)?.label || 'מחצלת';
            return (
              <DojoWaitingOverlay
                label={`ממתין ליריב ב${label}`}
                onCancel={() => sendWsPayload({ action: 'dojo:mat_leave' })}
              />
            );
          }
          if (inQueue && currentRoomId === 'dojo') {
            return (
              <DojoWaitingOverlay
                label="מחפש יריב אונליין ל-Card-Jitsu"
                onCancel={() => sendWsAction('queue:leave')}
              />
            );
          }
          return null;
        })()}

        {/* Incoming Real-time Friend Challenge Toast Banner */}
        <AnimatePresence>
          {incomingChallengeBanner && !activeBattle && (
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="fixed top-20 left-1/2 -translate-x-1/2 z-[65] w-[min(94vw,460px)] rounded-3xl bg-white text-slate-900 border-3 border-amber-400 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Swords className="w-5 h-5 text-red-600" aria-hidden="true" />
                <span>
                  <strong dir="ltr">{incomingChallengeBanner.challengerUsername}</strong> מזמין אותך לקרב!
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRespondChallenge(incomingChallengeBanner.id, true)}
                  className="rounded-full bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  היכנס לקרב
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespondChallenge(incomingChallengeBanner.id, false)}
                  className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  דחה
                </button>
              </div>
            </motion.div>
          )}
          {incomingArenaInvite && (
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className="fixed top-36 left-1/2 -translate-x-1/2 z-[105] w-[min(94vw,470px)] rounded-3xl bg-slate-950/95 text-white border-2 border-cyan-400 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              dir="rtl"
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Swords className="w-5 h-5 text-amber-300" aria-hidden="true" />
                <span>
                  <strong dir="ltr" className="text-cyan-200">{incomingArenaInvite.fromUsername}</strong> מזמין אותך לאלוף הזירה אונליין!
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const code = incomingArenaInvite.code;
                    setIncomingArenaInvite(null);
                    setPendingArenaJoinCode(code);
                    setOverlay('arena_champion');
                  }}
                  className="rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 px-4 py-1.5 text-xs font-black cursor-pointer"
                >
                  הצטרף לקרב
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sendWsPayload({ action: 'arena:invite_decline', inviteId: incomingArenaInvite.inviteId });
                    setIncomingArenaInvite(null);
                  }}
                  className="rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  דחה
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* World Map Modal */}
        {overlay === 'map' && (
          <WorldMapModal
            currentRoomId={currentRoomId}
            myUid={user.uid}
            roomCounts={roomCounts}
            friendNames={friendNames}
            islandClaims={islandClaims || {}}
            discoveredSecrets={discoveredSecrets || []}
            claimedSpecialMissions={claimedSpecialMissions || []}
            onClose={() => setOverlay(null)}
            onSelectRoom={handleJoinRoom}
          />
        )}

        {/* Clothing Shop Catalog — open two-page magazine spread (opened ONLY inside the clothing shop room) */}
        {overlay === 'clothing_catalog' && (
          <ClothingCatalogModal
            user={user}
            ownedCosmetics={ownedCosmetics || []}
            onClose={() => setOverlay(null)}
            onBuyCosmetic={handleBuyCosmetic}
            onEquipAvatar={handleEquipAvatar}
            onSyncState={handleSyncState}
            onNotify={showToast}
          />
        )}

        {/* Full-Screen Character Selection & Customization Screen (onboarding & edit) */}
        {(user.hasSelectedCharacter === false || overlay === 'character_select') && (
          <CharacterSelectScreen
            user={user}
            ownedCosmetics={ownedCosmetics || []}
            mode={user.hasSelectedCharacter ? 'edit' : 'onboarding'}
            onSaveCharacter={handleSelectCharacter}
            onBuyCosmetic={handleBuyCosmetic}
            onClose={user.hasSelectedCharacter ? () => setOverlay(null) : undefined}
          />
        )}

        {/* Daily Reward & Player Quick Summary */}
        {overlay === 'daily' && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/68 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="פרס יומי ופרופיל"
            onClick={() => setOverlay(null)}
          >
            <div
              className="relative w-full max-w-md rounded-[28px] border-[4px] border-[#002670] p-2 overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #1E9BFF 0%, #0066E0 52%, #003E9E 100%)',
                boxShadow:
                  'inset 0 3px 0 rgba(255,255,255,0.58), inset 0 -5px 0 rgba(0,22,88,0.62), 0 28px 68px rgba(2,12,42,0.72)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <GlossyCornerBolt className="top-2.5 right-2.5" />
              <GlossyCornerBolt className="top-2.5 left-2.5" />
              <GlossyCornerBolt className="bottom-2.5 right-2.5" />
              <GlossyCornerBolt className="bottom-2.5 left-2.5" />

              {/* Top Banner Header */}
              <div className="px-5 pt-2 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="w-6 h-6 text-[#FFE066]" aria-hidden="true" />
                  <h2
                    className="font-display text-xl font-black text-white"
                    style={{ textShadow: '0 2px 0 #002570' }}
                  >
                    פרס יומי ופרופיל
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  aria-label="סגור"
                  className="w-9 h-9 rounded-full bg-white/90 border-2 border-[#002B82] text-[#002B82] hover:bg-white flex items-center justify-center cursor-pointer shadow"
                >
                  <X className="w-4 h-4 stroke-[3]" />
                </button>
              </div>

              {/* Clean Ice Interior */}
              <div
                className="rounded-[20px] border-[3px] border-[#00349C] p-5 space-y-4 text-[#08245E]"
                style={{
                  background: 'linear-gradient(180deg, #F4FBFF 0%, #DAEEFF 100%)',
                  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.92)',
                }}
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-20 h-20 rounded-2xl border-[3px] border-[#00349C] bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] flex items-center justify-center shadow-md">
                    <Gift className="w-10 h-10 text-[#3B1F00]" aria-hidden="true" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] border-2 border-[#5C2D00] px-3.5 py-1 text-xs font-black text-[#3B1F00] shadow-[0_2px_0_#5C2D00]">
                    <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    רצף כניסות: <span className="font-num">{user.dailyStreak}</span> ימים
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl bg-white border-2 border-sky-200 p-2.5 shadow-sm">
                    <div className="text-[11px] font-extrabold text-amber-700">מטבעות</div>
                    <div className="text-base sm:text-lg font-black font-num text-slate-900">
                      {user.coins.toLocaleString('he-IL')}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border-2 border-sky-200 p-2.5 shadow-sm">
                    <div className="text-[11px] font-extrabold text-sky-700">רמה</div>
                    <div className="text-base sm:text-lg font-black font-num text-sky-900">
                      {user.level}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border-2 border-sky-200 p-2.5 shadow-sm">
                    <div className="text-[11px] font-extrabold text-violet-700">קלפים</div>
                    <div className="text-base sm:text-lg font-black font-num text-violet-900">
                      {ownedUniqueCount}/{cards.length}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!dailyReady || claimingDaily}
                  onClick={() => void handleClaimDaily()}
                  className="w-full min-h-[48px] rounded-2xl border-[3px] border-[#0C3B1D] bg-gradient-to-b from-[#4ADE80] via-[#16A34A] to-[#15803D] hover:brightness-105 active:translate-y-0.5 disabled:from-slate-300 disabled:via-slate-300 disabled:to-slate-400 disabled:border-slate-500 disabled:text-slate-700 text-white py-2.5 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#0C3B1D,inset_0_2px_0_rgba(255,255,255,0.45)] disabled:shadow-none transition-all"
                >
                  <GameCoinIcon className="w-5 h-5" />
                  {claimingDaily
                    ? 'אוסף פרס...'
                    : dailyReady
                      ? 'אסוף פרס כניסה יומי!'
                      : `כבר אספת היום · חזור מחר!`}
                </button>

                <button
                  type="button"
                  onClick={() => setOverlay('collection')}
                  className="w-full min-h-[42px] rounded-2xl border-2 border-[#00349C] bg-white hover:bg-sky-50 text-[#08245E] py-2 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  פתח את האוסף שלי
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Full-Screen Animated Surfing Minigame ("תופסי הגלים") launched from Secret Beach */}
        {overlay === 'surf_game' && (
          <SurfMinigameModal
            user={user}
            reduceMotion={a11yPrefs.reduceMotion}
            onGameStateUpdate={(nextState) => setGameState(nextState)}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen Animated Lava Escape Arcade Minigame ("בריחה מהלבה") launched from Volcano Island */}
        {overlay === 'lava_escape_game' && (
          <LavaEscapeMinigameModal
            user={user}
            reduceMotion={a11yPrefs.reduceMotion}
            onGameStateUpdate={(nextState) => setGameState(nextState)}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen Haunted Forest Arcade Minigame ("מי שם?!") launched from Whispering Forest */}
        {overlay === 'whos_there' && (
          <WhosThereMinigameModal
            user={user}
            reduceMotion={a11yPrefs.reduceMotion}
            onGameStateUpdate={setGameState}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen 2D Fighting Game ("אלוף הזירה") launched from Tournament Arena */}
        {overlay === 'arena_champion' && (
          <ArenaChampionModal
            myUid={user.uid}
            myUsername={user.username}
            wsConnected={wsConnected}
            sendWsPayload={sendWsPayload}
            initialOnlineRoomCode={pendingArenaJoinCode}
            onClearInitialOnlineRoomCode={() => setPendingArenaJoinCode(null)}
            reduceMotion={a11yPrefs.reduceMotion}
            onGameStateUpdate={setGameState}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen 3D Temple Run ("אינדיאנה אופיר ג׳ונסון והבריחה ממקדש החצילים") */}
        {overlay === 'eggplant_escape' && (
          <EggplantEscapeModal
            user={user}
            reduceMotion={a11yPrefs.reduceMotion}
            onGameStateUpdate={setGameState}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen Bomb It ("פוצץ אותה!") launched from Excavation Site */}
        {overlay === 'bomb_it' && (
          <BombItModal
            gameState={gameState}
            wsConnected={wsConnected}
            sendWsPayload={sendWsPayload}
            onGameStateUpdate={setGameState}
            onRefreshState={refreshState}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Full-Screen Authentic Card-Jitsu Battle Stage (Multiplayer matches) */}
        {overlay === 'arena' && activeBattle && (
          <CardJitsuBattleStage
            battle={activeBattle}
            reduceMotion={a11yPrefs.reduceMotion}
            onSelectCard={(cardId) => sendWsAction('battle:select', cardId)}
            onForfeit={() => sendWsAction('battle:forfeit')}
            onCloseFinished={() => {
              if (activeBattle.settlement?.dojoProgress) {
                setDojoProgress(activeBattle.settlement.dojoProgress);
              }
              sendWsAction('battle:leave_summary');
              activeBattleRef.current = null;
              setActiveBattle(null);
              setOverlay(null);
              void refreshState();
            }}
            onOpenBeltCeremony={(prev, next) =>
              setBeltCeremony({
                prev: prev as CardJitsuBeltId,
                next: next as CardJitsuBeltId,
              })
            }
            onOpenNinjaCeremony={() => setNinjaCeremony(true)}
          />
        )}

        {/* Full-Screen Authentic Card-Jitsu Battle Stage (Practice vs Bot & Sensei Challenge) */}
        {localDojoMatch && (
          <CardJitsuBattleStage
            battle={localDojoMatch}
            busySelecting={dojoBusy}
            reduceMotion={a11yPrefs.reduceMotion}
            onSelectCard={(cardId) => void handleSelectLocalDojoCard(cardId)}
            onForfeit={() => void handleForfeitLocalDojoMatch()}
            onCloseFinished={() => {
              if (localDojoMatch.settlement?.dojoProgress) {
                setDojoProgress(localDojoMatch.settlement.dojoProgress);
              }
              setLocalDojoMatch(null);
              void refreshState();
            }}
            onPlayAgain={() => {
              if (localDojoMatch.mode === 'sensei') {
                setDojoModal('sensei_intro');
              } else {
                void handleStartPracticeMatch(lastPracticeDiff);
              }
            }}
            onOpenBeltCeremony={(prev, next) =>
              setBeltCeremony({
                prev: prev as CardJitsuBeltId,
                next: next as CardJitsuBeltId,
              })
            }
            onOpenNinjaCeremony={() => setNinjaCeremony(true)}
          />
        )}

        {/* Dojo & Card-Jitsu Interactive Modals & Ceremonies */}
        {dojoModal === 'sensei' && dojoProgress && (
          <SenseiDialogueModal
            dojoProgress={dojoProgress}
            onClose={() => setDojoModal('none')}
            onStartTutorial={() => setDojoModal('tutorial')}
            onOpenModes={() => setDojoModal('modes')}
            onOpenCollection={() => setDojoModal('deck')}
            onOpenBelts={() => setDojoModal('belts')}
            onChallengeSensei={() => setDojoModal('sensei_intro')}
          />
        )}

        {dojoModal === 'tutorial' && (
          <CardJitsuTutorialModal
            catalogCards={cards}
            onComplete={() => void handleCompleteDojoTutorial()}
            onSkip={() => void handleCompleteDojoTutorial()}
          />
        )}

        {dojoModal === 'modes' && dojoProgress && (
          <DojoGameModeModal
            dojoProgress={dojoProgress}
            mats={dojoMats}
            inQueue={inQueue}
            queueCount={queueCount}
            onClose={() => setDojoModal('none')}
            onStartPractice={(diff) => void handleStartPracticeMatch(diff)}
            onJoinQueue={() => sendWsAction('queue:join')}
            onLeaveQueue={() => sendWsAction('queue:leave')}
            onJoinMat={(matId) => {
              const ok = sendWsPayload({ action: 'dojo:mat_join', matId });
              if (!ok) {
                showToast('error', 'אין חיבור פעיל לשרת המשחק כרגע. מנסה להתחבר מחדש...');
              } else {
                showToast('info', 'מצטרף למחצלת הקרב...');
              }
            }}
            onChallengeSensei={() => setDojoModal('sensei_intro')}
          />
        )}

        {dojoModal === 'sensei_intro' && dojoProgress && (
          <SenseiChallengeIntroModal
            attempts={dojoProgress.senseiAttempts}
            onStartFight={() => void handleStartSenseiMatch()}
            onCancel={() => setDojoModal('none')}
          />
        )}

        {dojoModal === 'belts' && dojoProgress && (
          <BeltProgressionModal
            dojoProgress={dojoProgress}
            onClose={() => setDojoModal('none')}
          />
        )}

        {dojoModal === 'deck' && (
          <CardJitsuDeckViewerModal
            catalogCards={cards}
            ownedCounts={userCards}
            onClose={() => setDojoModal('none')}
          />
        )}

        {beltCeremony && (
          <BeltPromotionCeremonyModal
            previousBeltId={beltCeremony.prev}
            newBeltId={beltCeremony.next}
            onClose={() => setBeltCeremony(null)}
          />
        )}

        {ninjaCeremony && (
          <NinjaGraduationModal
            onEquipMask={() => {
              void handleEquipAvatar({ avatarHat: NINJA_MASK_ITEM_ID });
              setNinjaCeremony(false);
              showToast('success', 'ענדת את מסכת הנינג׳ה השחורה!');
            }}
            onClose={() => setNinjaCeremony(false)}
          />
        )}

        {/* WORLD-THEMED GAMEZONE WINDOWS — Each screen has its own distinct frame, texture, ornaments & atmosphere */}
        {isPanelOverlay && (() => {
          const isStoryOverlay = isUnifiedCardWindow;
          const screenId = (isStoryOverlay ? overlay : 'arena') as UnifiedScreenId;
          const screenTheme = GAME_SCREEN_THEMES[screenId];
          const screenBackdrop = GAME_SCREEN_BACKDROPS[screenId];
          const NAV_TABS = [
            { id: 'arena' as const, label: 'דוג׳ו הקלפים', icon: Swords, badge: 0 },
            { id: 'packs' as const, label: 'חנות וחבילות', icon: Layers, badge: 0 },
            { id: 'collection' as const, label: 'האוסף שלי', icon: Layers, badge: 0 },
            { id: 'leaderboard' as const, label: 'דירוג, משימות והישגים', icon: Trophy, badge: 0 },
            { id: 'friends' as const, label: 'חברים והודעות', icon: Gift, badge: unreadSocialCount },
          ];
          return (
            <div
              className={`fixed inset-0 z-[60] backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 ${
                isStoryOverlay ? screenTheme.overlayBg : 'bg-slate-950/65'
              }`}
              role="dialog"
              aria-modal="true"
              onClick={() => requestOverlayTransition(null)}
            >
              <div
                className={`relative w-full ${
                  overlay === 'admin' ? 'max-w-[1440px] gz-admin-shell gz-admin-studio-bg' : 'max-w-[1280px]'
                } max-h-[93vh] flex flex-col overflow-hidden ${
                  isStoryOverlay
                    ? 'rounded-[30px] border-[4px] p-2 sm:p-3 transition-shadow duration-300'
                    : 'rounded-[30px] border-[4px] border-[#4FE0FF]/90 shadow-[inset_0_3px_0_rgba(255,255,255,0.28),0_12px_0_#091330,0_28px_70px_rgba(0,0,0,0.72)]'
                }`}
                style={
                  isStoryOverlay
                    ? {
                        background: screenTheme.frameGradient,
                        borderColor: screenTheme.frameBorder,
                        boxShadow: screenTheme.frameShadow,
                      }
                    : undefined
                }
                onClick={(e) => e.stopPropagation()}
              >
                {(isStoryOverlay || overlay === 'admin') && (
                  <>
                    <GlossyCornerBolt className="top-2.5 right-2.5" />
                    <GlossyCornerBolt className="top-2.5 left-2.5" />
                    <GlossyCornerBolt className="bottom-2.5 right-2.5" />
                    <GlossyCornerBolt className="bottom-2.5 left-2.5" />
                  </>
                )}

                {/* Integrated Top Navigation Signposts */}
                <div
                  className={`relative z-20 shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 ${
                    isStoryOverlay
                      ? 'pt-1 pb-2.5'
                      : 'py-3 bg-gradient-to-b from-[#2A53A6] to-[#1A3779] border-b-[3px] border-[#0B183D] shadow-[inset_0_2px_0_rgba(255,255,255,0.24)]'
                  }`}
                >
                  <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="ניווט מרכז המשחק">
                    {NAV_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = overlay === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            sfx.click();
                            requestOverlayTransition(tab.id);
                          }}
                          className={`relative inline-flex items-center gap-1.5 rounded-2xl px-3.5 sm:px-4 min-h-[38px] text-xs sm:text-[13px] font-black cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                            isStoryOverlay
                              ? active
                                ? `border-[2.5px] ${screenTheme.tabActive} -translate-y-0.5`
                                : `border-2 ${screenTheme.tabInactive} shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]`
                              : active
                                ? 'bg-sky-600 text-white font-bold'
                                : 'bg-white/[0.06] text-slate-300 font-bold hover:bg-white/[0.12]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{tab.label}</span>
                          {tab.badge > 0 && (
                            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border-2 border-white text-[10px] font-black font-num text-white shadow">
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 min-h-[38px] text-xs sm:text-sm font-black font-num whitespace-nowrap shrink-0 ${
                        isStoryOverlay
                          ? screenTheme.coinBadgeClass
                          : 'bg-amber-400/15 border border-amber-400/40 text-amber-300'
                      }`}
                    >
                      <GameCoinIcon className="w-4 h-4 shrink-0" />
                      {user.coins.toLocaleString('he-IL')}
                    </span>
                    <button
                      type="button"
                      onClick={() => requestOverlayTransition(null)}
                      className={`inline-flex items-center gap-1.5 rounded-2xl px-4 min-h-[38px] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all hover:brightness-105 active:translate-y-0.5 ${
                        isStoryOverlay
                          ? screenTheme.closeBtnClass
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                      חזרה לעולם
                    </button>
                  </div>
                </div>

                {/* Inner Atmospheric World Room Viewport */}
                {isStoryOverlay ? (
                  <div
                    className="relative flex-1 min-h-0 rounded-[22px] border-[3px] overflow-hidden shadow-[inset_0_4px_18px_rgba(0,0,0,0.45)]"
                    style={{ borderColor: screenTheme.innerBorder }}
                  >
                    <img
                      src={screenBackdrop}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ background: screenTheme.backdropScrim }}
                    />
                    <div className="relative z-10 h-full max-h-[calc(93vh-92px)] overflow-y-auto px-4 sm:px-7 pt-5 sm:pt-6">
                      {overlay === 'arena' && !activeBattle && (
                        <BattleArenaPage
                          embedded
                          userData={user}
                          profile={profile}
                          cardsCount={cards.length}
                          ownedUniqueCount={ownedUniqueCount}
                          ownedTotalCount={ownedTotalCount}
                          wsConnected={wsConnected}
                          onlineCount={onlineCount}
                          queueCount={queueCount}
                          inQueue={inQueue}
                          activeBattle={activeBattle}
                          challenges={challenges}
                          battleHistory={battleHistory}
                          friendNames={friendNames}
                          onlineUids={onlineUids}
                          onChallengeFriend={handleChallengeFriend}
                          onJoinQueue={() => sendWsAction('queue:join')}
                          onLeaveQueue={() => sendWsAction('queue:leave')}
                          onSelectCard={(cardId) => sendWsAction('battle:select', cardId)}
                          onForfeit={() => sendWsAction('battle:forfeit')}
                          onLeaveSummary={() => {
                            sendWsAction('battle:leave_summary');
                            setActiveBattle(null);
                          }}
                          onRespondChallenge={handleRespondChallenge}
                          onViewCollection={(uid) => setViewingPlayerUid(uid)}
                          onGoToFriends={() => setOverlay('friends')}
                          onGoToPacks={() => setOverlay('packs')}
                          onReturnToTown={() => {
                            setOverlay(null);
                            if (currentRoomId !== 'plaza') handleJoinRoom('plaza');
                          }}
                        />
                      )}

                      {overlay === 'packs' && (
                        <PackShopPage
                          packs={packs}
                          pets={pets}
                          userPets={userPets}
                          userData={user}
                          buyingPackId={buyingPackId}
                          initialTab={shopInitialTab}
                          onBuyPack={handleBuyPack}
                          onBuyPet={handleBuyPet}
                          onOpenDedicatedPetShop={() => {
                            sfx.click();
                            setPetShopInitialId(null);
                            setOverlay('pet_shop');
                          }}
                        />
                      )}

                      {overlay === 'collection' && (
                        <CollectionPage
                          cards={cards}
                          userCards={userCards}
                          onSelectCard={setSelectedCard}
                          onGoToPacks={() => setOverlay('packs')}
                        />
                      )}

                      {overlay === 'leaderboard' && (
                        <LeaderboardPage
                          currentUserUid={user.uid}
                          userData={user}
                          cardsCount={cards.length}
                          ownedUniqueCount={ownedUniqueCount}
                          ownedCosmeticsCount={(ownedCosmetics || []).length}
                          petsCount={userPets.length}
                          friendsCount={friendUidSet.size}
                          discoveredSecretsCount={(discoveredSecrets || []).length}
                          missions={missions}
                          claimingMissionId={claimingMissionId}
                          onClaimMission={handleClaimMission}
                          onViewCollection={(uid) => setViewingPlayerUid(uid)}
                          onChallengeFriend={handleChallengeFriend}
                          onlineUids={onlineUids}
                        />
                      )}

                      {overlay === 'friends' && (
                        <FriendsPage
                          embedded
                          userData={user}
                          profile={profile}
                          cards={cards}
                          userCards={userCards}
                          ownedCosmetics={ownedCosmetics || []}
                          ownedCosmeticQuantities={ownedCosmeticQuantities || {}}
                          friendships={friendships}
                          friendProfiles={friendProfiles}
                          friendLocations={friendLocations || {}}
                          gifts={gifts}
                          trades={trades}
                          notifications={notifications}
                          challenges={challenges}
                          onlineUids={onlineUids}
                          blockedUsers={blockedUsers}
                          preselectedGiftCard={preselectedGiftCard}
                          onClearPreselectedGiftCard={() => setPreselectedGiftCard(null)}
                          onAddFriend={handleAddFriend}
                          onRespondFriend={handleRespondFriend}
                          onRemoveFriend={handleRemoveFriend}
                          onBlockUser={handleBlockUser}
                          onUnblockUser={handleUnblockUser}
                          onJoinFriend={handleJoinFriend}
                          onChallengeFriend={handleChallengeFriend}
                          onRespondChallenge={handleRespondChallenge}
                          onViewCollection={(uid) => setViewingPlayerUid(uid)}
                          onVisitHome={(uid) => {
                            handleJoinRoom(`home_${uid}`);
                            setOverlay(null);
                          }}
                          onJoinRoom={(roomId) => {
                            handleJoinRoom(roomId);
                            setOverlay(null);
                          }}
                          onInviteFriendActivity={handleInviteFriendActivity}
                          onUpdateFriendsSettings={handleUpdateFriendsSettings}
                          onClose={() => setOverlay(null)}
                          initialDMTarget={dmTarget}
                          initialTradeTarget={tradeTarget}
                          onClearInitialTradeTarget={() => setTradeTarget(null)}
                          initialGiftTarget={giftTarget}
                          onClearInitialGiftTarget={() => setGiftTarget(null)}
                          latestDM={latestDM}
                          onDMRead={() => setUnreadDMs(0)}
                          onSendGift={handleSendGift}
                          onSendOwnedFurnitureGift={handleSendOwnedFurnitureGift}
                          onRespondGift={handleRespondGift}
                          onSendTrade={handleSendTrade}
                          onRespondTrade={handleRespondTrade}
                          onMarkRead={async (id) => {
                            try {
                              const res = await api.markNotificationRead(id);
                              setGameState(res.state);
                            } catch (err) {
                              showToast('error', err instanceof Error ? err.message : 'שגיאה.');
                            }
                          }}
                          onDeleteNotif={async (id) => {
                            try {
                              const res = await api.deleteNotification(id);
                              setGameState(res.state);
                            } catch (err) {
                              showToast('error', err instanceof Error ? err.message : 'שגיאה.');
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto px-4 sm:px-8 pt-6">
                    {overlay === 'admin' && (
                      <AdminPage
                        cards={cards}
                        packs={packs}
                        isAdmin={isAdmin}
                        playerAvatar={user}
                        onStateUpdated={setGameState}
                        onCatalogUpdated={applyCatalog}
                        onToast={showToast}
                        onDirtyChange={setAdminDirty}
                        onRegisterExitHandler={(handler) => {
                          adminExitHandlerRef.current = handler;
                        }}
                        onRequestClose={() => setOverlay(null)}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {openingPack && (
          <PackOpeningModal
            key={openingPack.openId}
            pack={openingPack.pack}
            cards={openingPack.cards}
            onClose={() => setOpeningPack(null)}
            onGoToCollection={() => {
              setOpeningPack(null);
              setOverlay('collection');
            }}
          />
        )}

        {selectedCard && (
          <CardDetailModal
            card={selectedCard}
            ownedCount={userCards[selectedCard.id]?.count || 0}
            theme={isUnifiedCardWindow ? 'album' : 'dark'}
            onClose={() => setSelectedCard(null)}
            onGiftCard={(card) => {
              setPreselectedGiftCard(card);
              setOverlay('friends');
            }}
          />
        )}

        {viewingPlayerUid && (
          <PlayerCollectionModal
            uid={viewingPlayerUid}
            cards={cards}
            currentUserUid={user.uid}
            isFriend={friendUidSet.has(viewingPlayerUid)}
            onClose={() => setViewingPlayerUid(null)}
            onChallenge={handleChallengeFriend}
            onSelectCard={(card) => setSelectedCard(card)}
          />
        )}

        <PetCollectionModal
          open={petCollectionOpen}
          userPets={userPets}
          petFedMap={petFedMap}
          onClose={() => setPetCollectionOpen(false)}
          onSelectPet={(pet) => setPetInteraction({ mode: 'owner', pet })}
          onActivatePet={handleActivatePet}
          onSendPetHome={handleSendPetHome}
          onOpenPetShop={() => {
            setPetCollectionOpen(false);
            setPetShopInitialId(null);
            setOverlay('pet_shop');
          }}
        />

        <PetShopModal
          open={overlay === 'pet_shop'}
          pets={pets}
          userPets={userPets}
          userCoins={user.coins}
          initialPetId={petShopInitialId}
          initialTab={petShopInitialTab}
          petFoodInventory={petFoodInventory}
          onBuyFood={handleBuyPetFood}
          returnToPetLabel={
            returnToPetId
              ? `חזור להאכלת ${
                  userPets.find((p) => p.id === returnToPetId)?.customName || 'החיה'
                }`
              : undefined
          }
          onReturnToPet={
            returnToPetId
              ? () => {
                  const petToReturn = userPets.find((p) => p.id === returnToPetId);
                  setOverlay(null);
                  setPetShopInitialTab('pets');
                  setReturnToPetId(null);
                  if (petToReturn) {
                    setOpenPetToFeed(true);
                    setPetInteraction({ mode: 'owner', pet: petToReturn });
                  }
                }
              : undefined
          }
          onClose={() => {
            setPetShopInitialId(null);
            setPetShopInitialTab('pets');
            setReturnToPetId(null);
            setOverlay(null);
          }}
          onBuyPet={handleBuyPet}
          onOpenMyPets={() => {
            setPetShopInitialTab('pets');
            setReturnToPetId(null);
            setOverlay(null);
            setPetCollectionOpen(true);
          }}
        />

        <PetInteractionModal
          target={petInteraction}
          userCoins={user.coins}
          playerAvatar={user}
          petFoodInventory={petFoodInventory}
          openToFeed={openPetToFeed}
          fedAt={
            petInteraction
              ? petFedMap[
                  'id' in petInteraction.pet ? petInteraction.pet.id : petInteraction.pet.instanceId
                ] || 0
              : 0
          }
          onClose={() => {
            setOpenPetToFeed(false);
            setPetInteraction(null);
          }}
          onActivate={handleActivatePet}
          onSendHome={handleSendPetHome}
          onRename={handleRenamePet}
          onFeed={handleFeedPet}
          onBuyFood={handleBuyPetFood}
          onPlay={handlePlayPet}
          onInteract={handleInteractPet}
          onRest={handleRestPet}
          onOpenFoodShop={(petInstanceId) => {
            setOpenPetToFeed(false);
            setPetInteraction(null);
            setReturnToPetId(petInstanceId);
            setPetShopInitialTab('food');
            setOverlay('pet_shop');
          }}
        />

        {/* Toast Stack */}
        <div
          aria-live="polite"
          aria-relevant="additions"
          className="fixed bottom-20 left-4 right-4 sm:right-auto z-[95] flex flex-col gap-2 sm:max-w-sm pointer-events-none"
        >
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                role={t.tone === 'error' ? 'alert' : 'status'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.16 }}
                className={`pointer-events-auto rounded-2xl border-2 px-4 py-3 text-sm font-bold shadow-2xl flex items-center gap-3 backdrop-blur-md ${
                  t.tone === 'success'
                    ? 'bg-white text-slate-900 border-emerald-400'
                    : t.tone === 'error'
                      ? 'bg-red-50 text-red-900 border-red-400'
                      : 'bg-sky-50 text-sky-950 border-sky-400'
                }`}
              >
                {t.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />}
                {t.tone === 'error' && <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />}
                {t.tone === 'info' && <Info className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />}
                <span>{t.text}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
