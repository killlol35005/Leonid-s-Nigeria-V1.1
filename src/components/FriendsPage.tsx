import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Bell,
  Check,
  Compass,
  Eye,
  Gift,
  Home,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  PawPrint,
  Search,
  Send,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BASE_ROOMS,
  CATALOG_FURNITURE_ITEMS,
  HOME_DECOR_MAP,
  SAFE_CHAT_PRESETS,
} from '../data/worldCatalog';
import { api } from '../lib/api';
import { CardVisual } from './CardVisual';

const GIFT_ATELIER_BG = '/src/assets/images/gift_atelier_bg_1798496782668.jpg';
import {
  GIFT_WRAP_COLORS,
  GIFT_WRAP_PATTERNS,
  GIFT_WRAP_STYLES,
  RARITY_LABELS,
  type BattleChallenge,
  type BlockedUserEntry,
  type CardGift,
  type CardTrade,
  type CatalogCard,
  type DirectMessage,
  type Friendship,
  type GiftWrapColor,
  type GiftWrapOptions,
  type GiftWrapPattern,
  type GiftWrapStyle,
  type HomePrivacy,
  type NotificationItem,
  type PublicProfile,
  type UserCardEntry,
  type UserPrivate,
} from '../types';
import { GiftOpenModal, GiftWrapVisual } from './GiftOpenModal';
import { PetSprite } from './PetSprite';
import { WorldAvatar } from './WorldAvatar';
import { GlossySapphireHeader } from './gameShellTheme';

export interface FriendsPageProps {
  userData?: UserPrivate;
  profile: PublicProfile;
  cards: CatalogCard[];
  userCards: Record<string, UserCardEntry>;
  ownedCosmetics?: string[];
  ownedCosmeticQuantities?: Record<string, number>;
  friendships: Friendship[];
  friendProfiles: Record<string, PublicProfile>;
  friendLocations?: Record<string, string>;
  gifts: CardGift[];
  trades: CardTrade[];
  notifications: NotificationItem[];
  challenges: BattleChallenge[];
  onlineUids: string[];
  blockedUsers?: BlockedUserEntry[];
  preselectedGiftCard?: CatalogCard | null;
  onClearPreselectedGiftCard?: () => void;
  onAddFriend: (username: string) => Promise<void>;
  onRespondFriend: (f: Friendship, accept: boolean) => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onBlockUser?: (uid: string, username: string) => Promise<void>;
  onUnblockUser?: (uid: string) => Promise<void>;
  onJoinFriend?: (friendUid: string) => Promise<void>;
  onChallengeFriend: (targetUid: string) => Promise<void>;
  onRespondChallenge: (challengeId: string, accept: boolean) => Promise<void>;
  onViewCollection: (uid: string) => void;
  onSendGift: (
    friendUid: string,
    friendUsername: string,
    card: CatalogCard,
    msg: string,
    wrap?: Partial<GiftWrapOptions>,
  ) => Promise<void>;
  onSendOwnedFurnitureGift?: (
    friendUid: string,
    itemId: string,
    msg: string,
    wrap?: Partial<GiftWrapOptions>,
  ) => Promise<void>;
  onRespondGift: (gift: CardGift, action: 'accept' | 'reject' | 'reclaim') => Promise<boolean | void>;
  onSendTrade: (
    friendUid: string,
    friendUsername: string,
    offerCard: CatalogCard,
    requestCard: CatalogCard,
    msg: string,
  ) => Promise<void>;
  onRespondTrade: (trade: CardTrade, action: 'accept' | 'reject' | 'reclaim' | 'complete') => Promise<void>;
  onMarkRead: (notifId: string) => Promise<void>;
  onDeleteNotif: (notifId: string) => Promise<void>;
  onVisitHome?: (uid: string) => void;
  onJoinRoom?: (roomId: string) => void;
  onInviteFriendActivity?: (targetUid: string, activity: string) => Promise<void>;
  onUpdateFriendsSettings?: (patch: {
    homePrivacy?: HomePrivacy;
    allowFriendRequests?: boolean;
    allowInvites?: boolean;
  }) => Promise<void>;
  onClose?: () => void;
  embedded?: boolean;
  initialTab?: 'friends' | 'messages' | 'gifts' | 'trades' | 'notifications' | 'requests' | 'settings';
  initialDMTarget?: { uid: string; username: string } | null;
  initialTradeTarget?: { uid: string; username: string } | null;
  onClearInitialTradeTarget?: () => void;
  initialGiftTarget?: { uid: string; username: string } | null;
  onClearInitialGiftTarget?: () => void;
  latestDM?: DirectMessage | null;
  onDMRead?: () => void;
}

type MainTab = 'friends' | 'gifts' | 'requests' | 'settings';

const ACTIVITY_OPTIONS = [
  { id: 'dojo', label: 'דוג׳ו הקלפים', glyph: '⚔️' },
  { id: 'home', label: 'המערה שלי', glyph: '🏠' },
  { id: 'island', label: 'אי ההרפתקאות', glyph: '🧭' },
  { id: 'ice_kingdom', label: 'ממלכת הקרח', glyph: '❄️' },
  { id: 'monster_forest', label: 'יער המפלצות', glyph: '🌲' },
  { id: 'volcano_island', label: 'אי הר הגעש', glyph: '🌋' },
  { id: 'crystal_island', label: 'אי הקריסטל', glyph: '💎' },
  { id: 'mystery_island', label: 'אי המסתורין', glyph: '✨' },
];

const ROOM_NAME_LOOKUP: Record<string, string> = Object.fromEntries(
  BASE_ROOMS.map((r) => [r.id, r.name]),
);

function formatLocationLabel(roomId?: string): string | null {
  if (!roomId) return null;
  if (roomId === 'home') return 'במערה שלו';
  if (roomId === 'home_visit') return 'מבקר במערה';
  return ROOM_NAME_LOOKUP[roomId] || 'בעולם המשחק';
}

/* ---------- Custom SVG Decorations matching the user's uploaded Friends concept ---------- */

function IceCrystalCluster({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 80 76"
      aria-hidden="true"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <ellipse cx="42" cy="42" rx="28" ry="18" fill="#22D3EE" opacity="0.32" />
      <polygon points="18,64 6,28 22,16 34,62" fill="#0284C7" stroke="#18223A" strokeWidth="4" strokeLinejoin="round" />
      <polygon points="50,64 60,20 74,30 62,66" fill="#0369A1" stroke="#18223A" strokeWidth="4" strokeLinejoin="round" />
      <polygon points="28,68 42,6 58,68" fill="#22D3EE" stroke="#18223A" strokeWidth="4.2" strokeLinejoin="round" />
      <polygon points="42,10 31,62 42,62" fill="#CFFAFE" opacity="0.88" />
      <polygon points="11,30 22,20 20,54" fill="#7DD3FC" opacity="0.72" />
    </svg>
  );
}

function SnowCapSvg({ className, variant = 'a' }: { className?: string; variant?: 'a' | 'b' | 'c' }) {
  if (variant === 'b') {
    return (
      <svg viewBox="0 0 140 50" aria-hidden="true" className={className}>
        <path
          d="M6 20 C22 6, 48 6, 72 8 C96 10, 122 18, 134 32 C136 37, 126 42, 114 36 C100 29, 86 24, 70 28 C62 30, 58 46, 52 46 C46 46, 48 30, 38 26 C26 22, 14 26, 6 20 Z"
          fill="#F0FAFF"
          stroke="#18223A"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <path
          d="M14 20 C36 22, 46 24, 52 41 C56 39, 60 26, 74 24 C90 22, 108 28, 124 34 C108 33, 94 26, 74 27 C60 28, 56 44, 52 44 C48 44, 48 27, 38 24 C28 21, 20 23, 14 20 Z"
          fill="#93D5FA"
          opacity="0.75"
        />
        <ellipse cx="66" cy="14" rx="28" ry="5" fill="#FFFFFF" opacity="0.95" />
      </svg>
    );
  }
  if (variant === 'c') {
    return (
      <svg viewBox="0 0 100 32" aria-hidden="true" className={className}>
        <path
          d="M5 18 C14 4, 38 2, 58 8 C74 12, 92 14, 95 22 C96 27, 82 28, 66 25 C48 22, 26 28, 8 24 Z"
          fill="#F0FAFF"
          stroke="#18223A"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M12 22 C28 25, 50 19, 86 22" fill="none" stroke="#93D5FA" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 130 44" aria-hidden="true" className={className}>
      <path
        d="M5 34 C4 14, 24 2, 48 6 C66 8, 80 15, 96 15 C112 15, 124 21, 126 27 C127 32, 114 34, 98 30 C80 26, 64 25, 48 29 C32 33, 14 41, 5 34 Z"
        fill="#F0FAFF"
        stroke="#18223A"
        strokeWidth="4.2"
        strokeLinejoin="round"
      />
      <path
        d="M10 31 C24 35, 40 27, 54 24 C70 21, 88 26, 116 28 C102 31, 84 29, 66 27 C48 26, 28 37, 10 31 Z"
        fill="#93D5FA"
        opacity="0.72"
      />
      <ellipse cx="46" cy="14" rx="24" ry="5" fill="#FFFFFF" opacity="0.95" />
    </svg>
  );
}

function TwinFriendsHeaderIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 76" className={className} aria-hidden="true">
      <g>
        <path
          d="M42 66 C42 46, 78 46, 78 66 C78 68, 76 70, 72 70 L46 70 Z"
          fill="url(#gzFrHeadPink)"
          stroke="#1D1318"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="60" cy="36" r="12.5" fill="url(#gzFrHeadPink)" stroke="#1D1318" strokeWidth="4" />
        <ellipse cx="55" cy="31" rx="4" ry="2.5" fill="#FFFFFF" opacity="0.7" transform="rotate(-18 55 31)" />
      </g>
      <g>
        <path
          d="M8 70 C8 44, 54 44, 54 70 C54 72, 52 74, 48 74 L14 74 C10 74, 8 72, 8 70 Z"
          fill="url(#gzFrHeadBlue)"
          stroke="#1D1318"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <ellipse cx="24" cy="58" rx="9" ry="4" fill="#E0F2FE" opacity="0.45" transform="rotate(-14 24 58)" />
        <circle cx="31" cy="32" r="15" fill="url(#gzFrHeadBlue)" stroke="#1D1318" strokeWidth="4.2" />
        <ellipse cx="25" cy="26" rx="5.5" ry="3.2" fill="#FFFFFF" opacity="0.8" transform="rotate(-22 25 26)" />
      </g>
      <defs>
        <linearGradient id="gzFrHeadBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="gzFrHeadPink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F0ABFC" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6B21A8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SearchFriendBadgeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 68" className={className} aria-hidden="true">
      <g fill="#FACC15" stroke="#1D1318" strokeWidth="2.8" strokeLinejoin="round">
        <path d="M58 10 L62 24 L53 26 L50 13 Z" />
        <path d="M68 24 L66 36 L58 32 L61 21 Z" />
        <path d="M44 6 L50 12 L42 20 L38 14 Z" />
      </g>
      <path
        d="M12 60 C12 40, 48 40, 48 60 C48 62, 46 64, 43 64 L17 64 C14 64, 12 62, 12 60 Z"
        fill="url(#gzSearchBlue)"
        stroke="#1D1318"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="30" r="12" fill="url(#gzSearchBlue)" stroke="#1D1318" strokeWidth="3.8" />
      <ellipse cx="26" cy="26" rx="4" ry="2.2" fill="#FFFFFF" opacity="0.8" transform="rotate(-18 26 26)" />
      {/* Mini magnifying glass */}
      <circle cx="48" cy="50" r="9.5" fill="#E0F2FE" stroke="#1D1318" strokeWidth="3.5" />
      <line x1="55" y1="57" x2="63" y2="64" stroke="#1D1318" strokeWidth="5.5" strokeLinecap="round" />
      <line x1="55" y1="57" x2="63" y2="64" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      <defs>
        <linearGradient id="gzSearchBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const OUTLINE_TEXT_STYLE = {
  WebkitTextStroke: '5px #181326',
  paintOrder: 'stroke fill' as const,
  textShadow: '0 3px 0 #181326',
};

const OUTLINE_TEXT_SM_STYLE = {
  WebkitTextStroke: '3px #181326',
  paintOrder: 'stroke fill' as const,
  textShadow: '0 2px 0 #181326',
};

export function FriendsPage({
  userData,
  profile,
  cards,
  userCards,
  ownedCosmetics = [],
  ownedCosmeticQuantities = {},
  friendships,
  friendProfiles,
  friendLocations = {},
  gifts,
  trades,
  notifications,
  challenges,
  onlineUids,
  blockedUsers = [],
  preselectedGiftCard,
  onClearPreselectedGiftCard,
  onAddFriend,
  onRespondFriend,
  onRemoveFriend,
  onBlockUser,
  onUnblockUser,
  onJoinFriend,
  onChallengeFriend,
  onRespondChallenge,
  onViewCollection,
  onSendGift,
  onSendOwnedFurnitureGift,
  onRespondGift,
  onSendTrade,
  onRespondTrade,
  onMarkRead,
  onDeleteNotif,
  onVisitHome,
  onJoinRoom,
  onInviteFriendActivity,
  onUpdateFriendsSettings,
  onClose,
  embedded = false,
  initialTab,
  initialDMTarget,
  initialTradeTarget,
  onClearInitialTradeTarget,
  initialGiftTarget,
  onClearInitialGiftTarget,
  latestDM,
  onDMRead,
}: FriendsPageProps) {
  const mapInitialTab = (): MainTab => {
    if (initialTab === 'gifts' || initialTab === 'trades') return 'gifts';
    if (initialTab === 'notifications' || initialTab === 'requests') return 'requests';
    if (initialTab === 'settings') return 'settings';
    return 'friends';
  };

  const onlineSet = useMemo(() => new Set(onlineUids), [onlineUids]);
  const [tab, setTab] = useState<MainTab>(mapInitialTab);
  const [giftSubTab, setGiftSubTab] = useState<'gifts' | 'trades'>(initialTab === 'trades' ? 'trades' : 'gifts');
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Add-friend dialog state (also works directly from search bar)
  const [showAddModal, setShowAddModal] = useState(false);
  const [addUsername, setAddUsername] = useState('');

  // Selected Friend Profile Modal
  const [selectedFriend, setSelectedFriend] = useState<{
    friendship: Friendship;
    uid: string;
    username: string;
  } | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmBlockUid, setConfirmBlockUid] = useState<string | null>(null);
  const [joiningUid, setJoiningUid] = useState<string | null>(null);
  const [showInviteMenu, setShowInviteMenu] = useState(false);

  // Private messages drawer state
  const [dmTarget, setDmTarget] = useState<{ uid: string; username: string } | null>(
    initialDMTarget || null,
  );
  const [dmHistory, setDmHistory] = useState<DirectMessage[]>([]);
  const [dmInput, setDmInput] = useState('');
  const [dmLoading, setDmLoading] = useState(false);
  const [dmSending, setDmSending] = useState(false);
  const [dmError, setDmError] = useState<string | null>(null);

  // Quick Challenge Picker Modal (from bottom bar "אתגר חבר")
  const [showChallengePicker, setShowChallengePicker] = useState(false);

  // Send Gift Modal (supports BOTH owned cards AND transferable owned furniture + wrapping!)
  const [giftTarget, setGiftTarget] = useState<{ uid: string; username: string } | null>(null);
  const [giftKind, setGiftKind] = useState<'card' | 'furniture'>('card');
  const [giftCardId, setGiftCardId] = useState('');
  const [giftFurnitureId, setGiftFurnitureId] = useState('');
  const [giftMsg, setGiftMsg] = useState('');
  const [giftIsWrapped, setGiftIsWrapped] = useState(false);
  const [giftWrapStyle, setGiftWrapStyle] = useState<GiftWrapStyle>('classic_box');
  const [giftWrapColor, setGiftWrapColor] = useState<GiftWrapColor>('blue');
  const [giftWrapPattern, setGiftWrapPattern] = useState<GiftWrapPattern>('stars');
  const [giftFilter, setGiftFilter] = useState<'all' | 'pending' | 'received' | 'sent'>('all');
  const [openingGift, setOpeningGift] = useState<CardGift | null>(null);
  const [giftSendingAnim, setGiftSendingAnim] = useState<'idle' | 'wrapping' | 'flying'>('idle');

  // Trade Modal
  const [tradeTarget, setTradeTarget] = useState<{ uid: string; username: string } | null>(null);
  const [offerCardId, setOfferCardId] = useState('');
  const [requestCardId, setRequestCardId] = useState(cards[0]?.id || '');
  const [tradeMsg, setTradeMsg] = useState('');

  // Privacy Settings local state synced to userData
  const [homePrivacy, setHomePrivacy] = useState<HomePrivacy>(userData?.homePrivacy || 'everyone');
  const [allowFriendRequests, setAllowFriendRequests] = useState<boolean>(
    userData?.allowFriendRequests !== false,
  );
  const [allowInvites, setAllowInvites] = useState<boolean>(userData?.allowInvites !== false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (userData?.homePrivacy) setHomePrivacy(userData.homePrivacy);
    if (typeof userData?.allowFriendRequests === 'boolean') setAllowFriendRequests(userData.allowFriendRequests);
    if (typeof userData?.allowInvites === 'boolean') setAllowInvites(userData.allowInvites);
  }, [userData?.homePrivacy, userData?.allowFriendRequests, userData?.allowInvites]);

  const acceptedFriends = useMemo(
    () =>
      friendships
        .filter((f) => f.status === 'accepted')
        .map((f) => ({
          friendship: f,
          uid: f.requesterUid === profile.uid ? f.recipientUid : f.requesterUid,
          username: f.requesterUid === profile.uid ? f.recipientUsername : f.requesterUsername,
        }))
        .sort((a, b) => {
          const aOn = onlineSet.has(a.uid) ? 1 : 0;
          const bOn = onlineSet.has(b.uid) ? 1 : 0;
          if (aOn !== bOn) return bOn - aOn;
          return a.username.localeCompare(b.username);
        }),
    [friendships, profile.uid, onlineSet],
  );

  const onlineFriendsCount = useMemo(
    () => acceptedFriends.filter((f) => onlineSet.has(f.uid)).length,
    [acceptedFriends, onlineSet],
  );

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return acceptedFriends;
    return acceptedFriends.filter((f) => f.username.toLowerCase().includes(q));
  }, [acceptedFriends, searchQuery]);

  const onlineFriends = useMemo(
    () => filteredFriends.filter((f) => onlineSet.has(f.uid)),
    [filteredFriends, onlineSet],
  );
  const offlineFriends = useMemo(
    () => filteredFriends.filter((f) => !onlineSet.has(f.uid)),
    [filteredFriends, onlineSet],
  );

  const pendingIncomingFriends = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.recipientUid === profile.uid),
    [friendships, profile.uid],
  );
  const pendingOutgoingFriends = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.requesterUid === profile.uid),
    [friendships, profile.uid],
  );
  const incomingChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'pending' && c.targetUid === profile.uid),
    [challenges, profile.uid],
  );

  const ownedCardsList = useMemo(
    () => cards.filter((c) => (userCards[c.id]?.count || 0) > 0),
    [cards, userCards],
  );

  const ownedFurnitureList = useMemo(() => {
    const ownedSet = new Set(ownedCosmetics);
    return CATALOG_FURNITURE_ITEMS.filter(
      (item) => ownedSet.has(item.id) && !item.legacy && (item.priceCoins ?? 0) > 0,
    );
  }, [ownedCosmetics]);

  const filteredGifts = useMemo(() => {
    if (giftFilter === 'pending') {
      return gifts.filter((g) => g.status === 'pending' && g.recipientUid === profile.uid);
    }
    if (giftFilter === 'received') {
      return gifts.filter((g) => g.recipientUid === profile.uid && g.status === 'accepted');
    }
    if (giftFilter === 'sent') {
      return gifts.filter((g) => g.senderUid === profile.uid);
    }
    return gifts;
  }, [gifts, giftFilter, profile.uid]);

  const pendingGiftsCount = gifts.filter(
    (g) => g.status === 'pending' && g.recipientUid === profile.uid,
  ).length;
  const actionableTradesCount = trades.filter(
    (t) =>
      (t.status === 'pending' && t.recipientUid === profile.uid) ||
      (t.status === 'accepted' && t.senderUid === profile.uid),
  ).length;
  const unreadNotifsCount = notifications.filter((n) => !n.read).length;
  const requestsBadgeCount =
    pendingIncomingFriends.length + incomingChallenges.length + unreadNotifsCount;

  useEffect(() => {
    if (preselectedGiftCard && acceptedFriends.length > 0) {
      setTab('friends');
      setGiftKind('card');
      setGiftCardId(preselectedGiftCard.id);
      setGiftTarget({ uid: acceptedFriends[0].uid, username: acceptedFriends[0].username });
      onClearPreselectedGiftCard?.();
    }
  }, [preselectedGiftCard, acceptedFriends, onClearPreselectedGiftCard]);

  useEffect(() => {
    if (initialDMTarget) {
      setDmTarget(initialDMTarget);
    }
  }, [initialDMTarget]);

  useEffect(() => {
    if (initialTradeTarget) {
      setTab('gifts');
      setGiftSubTab('trades');
      setTradeTarget(initialTradeTarget);
      onClearInitialTradeTarget?.();
    }
  }, [initialTradeTarget, onClearInitialTradeTarget]);

  useEffect(() => {
    if (initialGiftTarget) {
      setTab('gifts');
      setGiftSubTab('gifts');
      openGiftModalFor(initialGiftTarget);
      onClearInitialGiftTarget?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGiftTarget]);

  // Load DM history when DM drawer is open
  useEffect(() => {
    if (!dmTarget) return;
    let active = true;
    setDmLoading(true);
    setDmError(null);
    void api
      .getMessages(dmTarget.uid)
      .then((res) => {
        if (!active) return;
        setDmHistory(res.messages || []);
        onDMRead?.();
      })
      .catch((err) => {
        if (!active) return;
        setDmError(err instanceof Error ? err.message : 'שגיאה בטעינת ההודעות.');
      })
      .finally(() => {
        if (active) setDmLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dmTarget?.uid, onDMRead]);

  // Real-time incoming DMs
  useEffect(() => {
    if (!latestDM || !dmTarget) return;
    const belongs =
      (latestDM.senderUid === dmTarget.uid && latestDM.recipientUid === profile.uid) ||
      (latestDM.senderUid === profile.uid && latestDM.recipientUid === dmTarget.uid);
    if (!belongs) return;
    setDmHistory((prev) =>
      prev.some((m) => m.id === latestDM.id) ? prev : [...prev, latestDM],
    );
  }, [latestDM, dmTarget, profile.uid]);

  // Escape closes inner modals first
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (giftTarget) setGiftTarget(null);
      else if (tradeTarget) setTradeTarget(null);
      else if (showAddModal) setShowAddModal(false);
      else if (showChallengePicker) setShowChallengePicker(false);
      else if (dmTarget) setDmTarget(null);
      else if (selectedFriend) {
        setSelectedFriend(null);
        setConfirmRemoveId(null);
        setShowInviteMenu(false);
      } else if (onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [giftTarget, tradeTarget, showAddModal, showChallengePicker, dmTarget, selectedFriend, onClose]);

  const sendDirectMessageText = async (text: string) => {
    if (!dmTarget || !text.trim()) return;
    setDmSending(true);
    setDmError(null);
    try {
      const res = await api.sendMessage(dmTarget.uid, text.trim());
      setDmHistory((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
      );
      setDmInput('');
    } catch (err) {
      setDmError(err instanceof Error ? err.message : 'לא ניתן לשלוח את ההודעה.');
    } finally {
      setDmSending(false);
    }
  };

  const handleSendDM = async (e: FormEvent) => {
    e.preventDefault();
    await sendDirectMessageText(dmInput);
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    // If user typed a name that matches no existing friend, offer to send a real friend request!
    if (filteredFriends.length === 0) {
      setBusy(true);
      try {
        await onAddFriend(trimmed);
        setSearchQuery('');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleAddFriendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = addUsername.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await onAddFriend(trimmed);
      setAddUsername('');
      setShowAddModal(false);
    } finally {
      setBusy(false);
    }
  };

  const openGiftModalFor = (target: { uid: string; username: string }) => {
    setGiftTarget(target);
    setGiftMsg('');
    setGiftIsWrapped(false);
    setGiftWrapStyle('classic_box');
    setGiftWrapColor('blue');
    setGiftWrapPattern('stars');
    if (ownedCardsList.length > 0) {
      setGiftKind('card');
      setGiftCardId(ownedCardsList[0].id);
      setGiftFurnitureId(ownedFurnitureList[0]?.id || '');
    } else if (ownedFurnitureList.length > 0) {
      setGiftKind('furniture');
      setGiftFurnitureId(ownedFurnitureList[0].id);
    } else {
      setGiftKind('card');
      setGiftCardId('');
      setGiftFurnitureId('');
    }
  };

  const handleJoinFriendClick = async (friendUid: string) => {
    if (!onJoinFriend || joiningUid) return;
    setJoiningUid(friendUid);
    try {
      await onJoinFriend(friendUid);
      setSelectedFriend(null);
      onClose?.();
    } finally {
      setJoiningUid(null);
    }
  };

  const handleGiftSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!giftTarget || giftSendingAnim !== 'idle') return;
    setBusy(true);
    setGiftSendingAnim('wrapping');
    const wrapPayload: Partial<GiftWrapOptions> | undefined = giftIsWrapped
      ? {
          isWrapped: true,
          wrapStyle: giftWrapStyle,
          wrapColor: giftWrapColor,
          wrapPattern: giftWrapPattern,
        }
      : { isWrapped: false };
    try {
      if (giftKind === 'card') {
        const card = ownedCardsList.find((c) => c.id === giftCardId);
        if (!card) {
          setGiftSendingAnim('idle');
          return;
        }
        await onSendGift(giftTarget.uid, giftTarget.username, card, giftMsg, wrapPayload);
      } else {
        if (!giftFurnitureId || !onSendOwnedFurnitureGift) {
          setGiftSendingAnim('idle');
          return;
        }
        await onSendOwnedFurnitureGift(giftTarget.uid, giftFurnitureId, giftMsg, wrapPayload);
      }
      setGiftSendingAnim('flying');
      await new Promise((resolve) => window.setTimeout(resolve, 760));
      setGiftSendingAnim('idle');
      setGiftTarget(null);
      setGiftMsg('');
      setGiftSubTab('gifts');
      setTab('gifts');
    } catch {
      setGiftSendingAnim('idle');
    } finally {
      setBusy(false);
    }
  };

  const handleTradeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tradeTarget) return;
    const offer = ownedCardsList.find((c) => c.id === offerCardId);
    const req = cards.find((c) => c.id === requestCardId);
    if (!offer || !req) return;
    setBusy(true);
    try {
      await onSendTrade(tradeTarget.uid, tradeTarget.username, offer, req, tradeMsg);
      setTradeTarget(null);
      setTradeMsg('');
      setGiftSubTab('trades');
      setTab('gifts');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrivacy = async (patch: {
    homePrivacy?: HomePrivacy;
    allowFriendRequests?: boolean;
    allowInvites?: boolean;
  }) => {
    if (!onUpdateFriendsSettings) return;
    setSavingSettings(true);
    try {
      await onUpdateFriendsSettings(patch);
    } finally {
      setSavingSettings(false);
    }
  };

  const STATUS_HE: Record<string, string> = {
    pending: 'ממתין',
    accepted: 'אושר',
    rejected: 'נדחה',
    reclaimed: 'הוחזר למלאי',
    completed: 'הושלם',
  };

  const selectedFriendProfile = selectedFriend ? friendProfiles[selectedFriend.uid] : undefined;
  const selectedFriendOnline = selectedFriend ? onlineSet.has(selectedFriend.uid) : false;
  const selectedFriendLocation = selectedFriend
    ? formatLocationLabel(friendLocations[selectedFriend.uid])
    : null;
  const selectedFriendPrivacy: HomePrivacy = selectedFriendProfile?.homePrivacy || 'everyone';

  return (
    <div
      className={
        embedded
          ? 'relative w-full space-y-5 pb-8 select-none'
          : 'relative w-full max-w-[980px] mx-auto pt-12 pb-6 px-2 sm:px-4 select-none'
      }
      dir="rtl"
    >
      {/* Top Floating Close Button (only in standalone modal mode) */}
      {!embedded && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="סגור חברים וחזור לעולם"
          className="absolute top-6 left-3 sm:left-6 z-40 w-11 h-11 rounded-full border-[3.5px] border-[#1D1318] flex items-center justify-center text-white shadow-lg cursor-pointer transition-transform hover:scale-110 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #FB7185 0%, #E11D48 55%, #9F1239 100%)',
          }}
        >
          <X className="w-6 h-6 stroke-[3]" aria-hidden="true" />
        </button>
      )}

      {/* Main Carved-Wood Frame (standalone only — omitted when embedded in unified GAMEZONE window) */}
      <div
        className={embedded ? 'relative space-y-5' : 'relative rounded-[34px] border-[5px] border-[#1D1318] px-3 sm:px-6 pt-12 pb-4'}
        style={
          embedded
            ? undefined
            : {
                background: 'linear-gradient(180deg, #DA8335 0%, #AA521B 48%, #77330C 100%)',
                boxShadow:
                  'inset 0 3px 0 rgba(255,220,170,0.5), inset 0 -6px 0 rgba(45,15,4,0.65), 0 24px 60px rgba(8,14,28,0.65)',
              }
        }
      >
        {!embedded && (
          <>
            {/* Top Shoulder Snow Caps */}
            <SnowCapSvg
              variant="a"
              className="pointer-events-none hidden sm:block absolute -top-6 right-10 w-36 z-20"
            />
            <SnowCapSvg
              variant="b"
              className="pointer-events-none hidden sm:block absolute -top-6 left-10 w-40 z-20"
            />

            {/* Bottom Corner Cyan Ice Crystals */}
            <IceCrystalCluster className="pointer-events-none absolute -bottom-2 -left-4 w-16 h-16 z-30" />
            <IceCrystalCluster flip className="pointer-events-none absolute -bottom-2 -right-4 w-16 h-16 z-30" />

            {/* Small Bottom Snow Accents */}
            <SnowCapSvg
              variant="c"
              className="pointer-events-none hidden sm:block absolute bottom-[48px] left-12 w-24 z-30"
            />
            <SnowCapSvg
              variant="c"
              className="pointer-events-none hidden sm:block absolute bottom-[48px] right-28 w-24 z-30"
            />

            {/* Top Centered Carved-Wood Header Plaque — "חברים" */}
            <div className="absolute -top-11 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center">
              <IceCrystalCluster className="pointer-events-none absolute -left-11 top-1 w-16 h-16" />
              <IceCrystalCluster flip className="pointer-events-none absolute -right-11 top-1 w-16 h-16" />
              <div
                className="relative flex items-center gap-3 px-8 sm:px-12 py-2.5 rounded-[26px] border-[4.5px] border-[#1D1318]"
                style={{
                  background: 'linear-gradient(180deg, #E28E3D 0%, #B45A1E 55%, #7C360D 100%)',
                  boxShadow:
                    'inset 0 3px 0 rgba(255,230,185,0.55), inset 0 -5px 0 rgba(45,15,4,0.55), 0 8px 18px rgba(10,16,30,0.45)',
                }}
              >
                <SnowCapSvg
                  variant="a"
                  className="pointer-events-none absolute -top-5 -right-5 w-24 z-10"
                />
                <SnowCapSvg
                  variant="b"
                  className="pointer-events-none absolute -top-5 -left-5 w-24 z-10"
                />
                <TwinFriendsHeaderIcon className="w-12 h-11 sm:w-14 sm:h-12 -my-1 shrink-0 drop-shadow-[0_3px_2px_rgba(0,0,0,0.45)]" />
                <h1
                  className="text-3xl sm:text-[42px] font-black text-white leading-none tracking-tight whitespace-nowrap"
                  style={OUTLINE_TEXT_STYLE}
                >
                  חברים
                </h1>
              </div>
            </div>
          </>
        )}

        {/* Embedded Classic Sapphire Friends Header */}
        {embedded && (
          <GlossySapphireHeader
            variant="sapphire"
            icon={
              <TwinFriendsHeaderIcon className="w-11 h-10 sm:w-12 sm:h-11 drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]" />
            }
            title="חברים והודעות"
            subtitle="מצא חברים, שלח הודעות, מתנות והצעות החלפה, והזמן לקרבות קלפים."
            rightSlot={
              <div className="inline-flex items-center gap-2 rounded-2xl bg-[#002A78]/85 border-2 border-sky-300/60 px-4 min-h-[42px] text-xs sm:text-sm font-black text-white shadow-inner whitespace-nowrap shrink-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-white/80 ${
                    onlineFriendsCount > 0 ? 'bg-[#22C55E] shadow-[0_0_8px_#22C55E]' : 'bg-[#94A3B8]'
                  }`}
                />
                <span>מחוברים כעת: <span className="font-num text-[#FFE066]">{onlineFriendsCount}</span></span>
              </div>
            }
          />
        )}

        {/* 4 Sub-Tabs */}
        <div
          role="tablist"
          aria-label="לשוניות חברים"
          className={
            embedded
              ? 'flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#002A78]/85 border-2 border-sky-300/50 w-fit shadow-inner'
              : 'relative z-20 grid grid-cols-4 gap-1.5 sm:gap-2 px-1 sm:px-3 pt-1'
          }
        >
          {[
            { id: 'friends' as MainTab, label: 'כל החברים', icon: Users, badge: 0, iconColor: 'text-white' },
            {
              id: 'gifts' as MainTab,
              label: 'מתנות',
              icon: Gift,
              badge: pendingGiftsCount + actionableTradesCount,
              iconColor: 'text-violet-200',
            },
            {
              id: 'requests' as MainTab,
              label: 'בקשות',
              icon: Mail,
              badge: requestsBadgeCount,
              iconColor: 'text-white',
            },
            { id: 'settings' as MainTab, label: 'הגדרות', icon: Shield, badge: 0, iconColor: 'text-sky-200' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={
                  embedded
                    ? `relative inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-4 min-h-[38px] text-xs sm:text-sm font-black whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#E8F8FF] to-[#BAE6FD] text-[#0C3559] border-[#0E4A75] shadow-[0_2px_0_#0E4A75]'
                          : 'bg-transparent border-transparent text-[#FCECD8] hover:bg-white/12'
                      }`
                    : `relative flex items-center justify-center gap-1.5 sm:gap-2 rounded-t-[20px] border-x-[3.5px] border-t-[3.5px] border-[#1D1318] px-2 sm:px-4 transition-all cursor-pointer ${
                        active
                          ? 'pt-3 pb-3.5 -mb-[3.5px] z-20 text-white'
                          : 'pt-2.5 pb-2.5 mt-1 text-slate-100 hover:brightness-110'
                      }`
                }
                style={
                  embedded
                    ? undefined
                    : {
                        background: active
                          ? 'linear-gradient(180deg, #5AD5FF 0%, #0EA5E9 55%, #0284C7 100%)'
                          : 'linear-gradient(180deg, #27477F 0%, #172B54 100%)',
                        boxShadow: active
                          ? 'inset 0 3px 0 rgba(255,255,255,0.55)'
                          : 'inset 0 2px 0 rgba(147,197,253,0.22)',
                      }
                }
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${embedded ? '' : `sm:w-5 sm:h-5 ${item.iconColor}`}`}
                  aria-hidden="true"
                />
                <span
                  className={embedded ? 'whitespace-nowrap' : 'text-xs sm:text-base font-black whitespace-nowrap'}
                  style={!embedded && active ? OUTLINE_TEXT_SM_STYLE : undefined}
                >
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 border-2 border-[#1D1318] text-[11px] font-black font-num text-white shadow">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Inner Content Container (frameless on cozy cabin backdrop when embedded) */}
        <div
          className={
            embedded
              ? 'relative space-y-4 flex flex-col'
              : 'relative z-10 rounded-[26px] border-[4px] border-[#1D1318] p-3 sm:p-5 min-h-[380px] max-h-[62vh] flex flex-col overflow-hidden'
          }
          style={
            embedded
              ? undefined
              : {
                  background: 'linear-gradient(180deg, #DCEFFF 0%, #BFE0FD 48%, #9ACAF5 100%)',
                  boxShadow:
                    'inset 0 4px 10px rgba(255,255,255,0.75), inset 0 -6px 14px rgba(29,78,216,0.18)',
                }
          }
        >
          {/* Search Bar + Add Friend */}
          <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 mb-2">
            {!embedded && (
              <SearchFriendBadgeIcon className="hidden sm:block w-14 h-12 shrink-0 drop-shadow-[0_2px_2px_rgba(15,23,42,0.3)]" />
            )}

            <form
              onSubmit={handleSearchSubmit}
              className={
                embedded
                  ? 'flex-1 min-w-[200px] flex items-center gap-2 rounded-2xl bg-[#FFFDF7] border-[2.5px] border-[#5E3212] pl-1.5 pr-4 py-1 shadow-[inset_0_2px_4px_rgba(62,30,10,0.12),0_3px_10px_rgba(12,24,44,0.28)]'
                  : 'flex-1 min-w-[200px] flex items-center gap-2 rounded-full bg-white border-[3px] border-[#1D1318] pl-1.5 pr-4 py-1 shadow-[inset_0_2px_5px_rgba(15,23,42,0.12)]'
              }
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="חפש חבר..."
                aria-label="חפש חבר או הוסף לפי שם משתמש"
                className="flex-1 min-w-0 bg-transparent text-slate-900 placeholder:text-slate-400 font-bold text-sm sm:text-base focus:outline-none py-1.5"
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="חפש חבר"
                className="w-10 h-10 rounded-full border-[3px] border-[#1D1318] flex items-center justify-center text-white shrink-0 cursor-pointer transition-transform hover:scale-105 active:scale-95"
                style={{
                  background: 'linear-gradient(180deg, #56CEFF 0%, #0284C7 100%)',
                  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.6)',
                }}
              >
                <Search className="w-5 h-5 stroke-[2.8]" aria-hidden="true" />
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setAddUsername(searchQuery.trim());
                setShowAddModal(true);
              }}
              className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full border-[3.5px] border-[#1D1318] px-5 sm:px-6 py-2.5 text-white cursor-pointer transition-all hover:scale-[1.03] active:scale-[0.97]"
              style={{
                background: 'linear-gradient(180deg, #74EB34 0%, #2EC415 55%, #168A0A 100%)',
                boxShadow:
                  'inset 0 3px 0 rgba(255,255,255,0.55), inset 0 -4px 0 rgba(10,60,4,0.4), 0 4px 10px rgba(15,23,42,0.28)',
              }}
            >
              <UserPlus className="w-5 h-5 stroke-[2.8] drop-shadow-[0_2px_0_#181326]" aria-hidden="true" />
              <span className="text-base sm:text-lg font-black whitespace-nowrap" style={OUTLINE_TEXT_SM_STYLE}>
                הוסף חבר
              </span>
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <div className={embedded ? 'space-y-3' : 'flex-1 overflow-y-auto pr-0.5 pl-1 space-y-3'}>
            {/* ---------- ALL FRIENDS TAB ---------- */}
            {tab === 'friends' && (
              <>
                {incomingChallenges.length > 0 && (
                  <div className="rounded-2xl border-[3px] border-[#1D1318] bg-gradient-to-l from-amber-100 to-yellow-50 p-3 space-y-2 shadow">
                    <div className="flex items-center gap-2 text-amber-950 font-black text-sm">
                      <Swords className="w-4 h-4 text-amber-600" aria-hidden="true" />
                      <span>אתגרי קרב ממתינים ({incomingChallenges.length})</span>
                    </div>
                    {incomingChallenges.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white/90 rounded-xl px-3 py-2 border border-amber-300"
                      >
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          <strong dir="ltr">{c.challengerUsername}</strong> מזמין אותך לדו־קרב בדוג׳ו!
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onRespondChallenge(c.id, true)}
                            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-black cursor-pointer"
                          >
                            היכנס לקרב
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRespondChallenge(c.id, false)}
                            className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1 text-xs font-bold cursor-pointer"
                          >
                            דחה
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {filteredFriends.length === 0 ? (
                  <div className="rounded-2xl border-[3px] border-dashed border-sky-700/40 bg-white/65 p-8 text-center space-y-3">
                    <Users className="w-10 h-10 text-sky-600 mx-auto" aria-hidden="true" />
                    <div className="text-base font-black text-slate-900">
                      {searchQuery.trim()
                        ? `לא נמצא חבר בשם "${searchQuery.trim()}" ברשימה שלך`
                        : 'רשימת החברים שלך עדיין ריקה'}
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-700">
                      {searchQuery.trim()
                        ? 'לחץ כדי לשלוח בקשת חברות ישירות לשחקן עם השם הזה.'
                        : `השם שלך לשיתוף עם חברים: ${profile.username}`}
                    </p>
                    {searchQuery.trim() && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setBusy(true);
                          void onAddFriend(searchQuery.trim()).finally(() => {
                            setBusy(false);
                            setSearchQuery('');
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#1D1318] px-5 py-2 text-xs font-black cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                        שלח בקשת חברות אל {searchQuery.trim()}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[
                      { key: 'online', label: `מחוברים כעת (${onlineFriends.length})`, items: onlineFriends, online: true },
                      { key: 'offline', label: `לא מחוברים (${offlineFriends.length})`, items: offlineFriends, online: false },
                    ].map((section) =>
                      section.items.length === 0 ? null : (
                        <div key={section.key} className="space-y-2">
                          <div className="flex items-center gap-2 px-1">
                            <span
                              className={`w-2.5 h-2.5 rounded-full border border-[#1D1318] ${
                                section.online ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]' : 'bg-slate-400'
                              }`}
                            />
                            <h2 className="text-xs sm:text-sm font-black text-slate-900">
                              {section.label}
                            </h2>
                          </div>
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {section.items.map(({ friendship, uid, username }) => {
                              const fp = friendProfiles[uid];
                              const isOnline = onlineSet.has(uid);
                              const locLabel = isOnline ? formatLocationLabel(friendLocations[uid]) : null;
                              const activePet = fp?.activePet || null;
                              const isPrivateCave = friendLocations[uid] === 'home' || friendLocations[uid]?.startsWith('home_');
                              return (
                                <div
                                  key={friendship.id}
                                  className="rounded-[22px] border-[3px] border-[#1D1318] bg-white/95 hover:bg-white p-3 flex flex-col gap-2.5 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(14,116,144,0.28)] shadow-[0_3px_0_rgba(29,19,24,0.2)]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedFriend({ friendship, uid, username });
                                      setConfirmRemoveId(null);
                                      setConfirmBlockUid(null);
                                      setShowInviteMenu(false);
                                    }}
                                    className="w-full text-right flex items-center gap-3 cursor-pointer"
                                  >
                                    {/* Monster Avatar + Real Online Green Indicator + Mini Active Pet */}
                                    <div className="relative shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-b from-sky-100 to-sky-200 border-2 border-sky-400/70 flex items-center justify-center overflow-visible">
                                      <WorldAvatar
                                        username={username}
                                        level={fp?.level || 1}
                                        avatarSpecies={fp?.avatarSpecies || 'species_fluff'}
                                        avatarColor={fp?.avatarColor || 'color_sky'}
                                        avatarEyeColor={fp?.avatarEyeColor || 'eyecolor_ink'}
                                        avatarEyes={fp?.avatarEyes || 'eyes_happy'}
                                        avatarExpression={fp?.avatarExpression || 'expr_smile'}
                                        avatarHat={fp?.avatarHat || 'hat_none'}
                                        avatarOutfit={fp?.avatarOutfit || 'outfit_scarf'}
                                        avatarShirt={fp?.avatarShirt || 'shirt_none'}
                                        avatarPants={fp?.avatarPants || 'pants_none'}
                                        avatarShoes={fp?.avatarShoes || 'shoes_none'}
                                        avatarGlasses={fp?.avatarGlasses || 'glasses_none'}
                                        avatarCostume={fp?.avatarCostume || 'costume_none'}
                                        avatarAccessory={fp?.avatarAccessory || 'acc_none'}
                                        size="sm"
                                        showLabel={false}
                                      />
                                      <span
                                        title={isOnline ? 'מחובר כעת' : 'לא מחובר'}
                                        className={`absolute -bottom-1 -left-1 w-4 h-4 rounded-full border-[2.5px] border-[#1D1318] ${
                                          isOnline
                                            ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.9)]'
                                            : 'bg-slate-400'
                                        }`}
                                      />
                                      {activePet && (
                                        <span
                                          title={`חיית מחמד פעילה: ${activePet.name}`}
                                          className="absolute -bottom-1 -right-2 w-7 h-7 rounded-full bg-amber-50 border-2 border-[#1D1318] flex items-center justify-center overflow-hidden shadow"
                                        >
                                          <img
                                            src={activePet.imageUrl}
                                            alt={activePet.name}
                                            referrerPolicy="no-referrer"
                                            className="w-6 h-6 object-contain"
                                          />
                                        </span>
                                      )}
                                    </div>

                                    {/* Friend Info */}
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                          className="font-num font-black text-base text-slate-900 truncate"
                                          dir="ltr"
                                        >
                                          {username}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                                        <span className={isOnline ? 'text-emerald-700' : 'text-slate-500'}>
                                          {isOnline ? 'מחובר כעת' : 'לא מחובר'}
                                        </span>
                                        {fp && (
                                          <span className="text-slate-400 font-num">· רמה {fp.level}</span>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1">
                                        {locLabel && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 border border-sky-300 text-sky-900 px-2 py-0.5 text-[10px] font-black max-w-full">
                                            <MapPin className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
                                            <span className="truncate">{locLabel}</span>
                                          </span>
                                        )}
                                        {activePet && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-2 py-0.5 text-[10px] font-black max-w-full">
                                            <PawPrint className="w-2.5 h-2.5 text-amber-700 shrink-0" aria-hidden="true" />
                                            <span className="truncate">{activePet.name}</span>
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </button>

                                  {/* Direct Join Friend button */}
                                  {onJoinFriend && (
                                    <button
                                      type="button"
                                      disabled={!isOnline || isPrivateCave || joiningUid === uid}
                                      onClick={() => void handleJoinFriendClick(uid)}
                                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-[11px] font-black transition-all ${
                                        isOnline && !isPrivateCave
                                          ? 'border-[#1D1318] bg-gradient-to-b from-sky-400 to-blue-600 text-white hover:brightness-105 cursor-pointer shadow-[0_2px_0_#1D1318]'
                                          : 'border-slate-300 bg-slate-100 text-slate-400 cursor-not-allowed'
                                      }`}
                                    >
                                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                                      {!isOnline
                                        ? 'לא מחובר — לא ניתן להצטרף'
                                        : isPrivateCave
                                          ? 'נמצא במערה פרטית'
                                          : joiningUid === uid
                                            ? 'מצטרף...'
                                            : `הצטרף לחבר${locLabel ? ` · ${locLabel}` : ''}`}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                )}
              </>
            )}

            {/* ---------- GIFTS & TRADES TAB ---------- */}
            {tab === 'gifts' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-sky-900/15 border-2 border-[#1D1318]/25">
                    <button
                      type="button"
                      onClick={() => setGiftSubTab('gifts')}
                      className={`px-4 py-1.5 rounded-full text-xs font-black cursor-pointer transition-colors ${
                        giftSubTab === 'gifts'
                          ? 'bg-violet-600 text-white shadow'
                          : 'text-slate-800 hover:bg-white/60'
                      }`}
                    >
                      מתנות קלפים ורהיטים ({pendingGiftsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGiftSubTab('trades')}
                      className={`px-4 py-1.5 rounded-full text-xs font-black cursor-pointer transition-colors ${
                        giftSubTab === 'trades'
                          ? 'bg-sky-600 text-white shadow'
                          : 'text-slate-800 hover:bg-white/60'
                      }`}
                    >
                      החלפות קלפים ({actionableTradesCount})
                    </button>
                  </div>

                  {acceptedFriends.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        openGiftModalFor({
                          uid: acceptedFriends[0].uid,
                          username: acceptedFriends[0].username,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white border-2 border-[#1D1318] px-4 py-1.5 text-xs font-black cursor-pointer shadow"
                    >
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      שלח מתנה חדשה
                    </button>
                  )}
                </div>

                {giftSubTab === 'gifts' ? (
                  <div className="space-y-3">
                    {/* Gift History Filter Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'all' as const, label: `הכל (${gifts.length})` },
                        { id: 'pending' as const, label: `ממתינות (${pendingGiftsCount})` },
                        {
                          id: 'received' as const,
                          label: `התקבלו (${gifts.filter((g) => g.recipientUid === profile.uid && g.status === 'accepted').length})`,
                        },
                        {
                          id: 'sent' as const,
                          label: `נשלחו (${gifts.filter((g) => g.senderUid === profile.uid).length})`,
                        },
                      ].map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setGiftFilter(chip.id)}
                          className={`rounded-full border-2 px-3 py-1 text-[11px] font-black cursor-pointer transition-colors ${
                            giftFilter === chip.id
                              ? 'bg-gradient-to-b from-[#38BDF8] to-[#0066E6] text-white border-[#002B82] shadow-[0_2px_0_#002B82]'
                              : 'bg-white/90 text-[#08245E] border-[#7FB2E5] hover:bg-white'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>

                    {filteredGifts.length === 0 ? (
                      <div className="rounded-2xl border-2 border-dashed border-sky-700/35 bg-white/70 p-10 text-center text-sm font-bold text-slate-700">
                        אין מתנות בקטגוריה זו עדיין.
                      </div>
                    ) : (
                      filteredGifts.map((gift) => {
                        const isIncoming = gift.recipientUid === profile.uid;
                        const isFurniture = gift.itemType === 'furniture';
                        const furnItem = isFurniture ? HOME_DECOR_MAP.get(gift.cardId) : undefined;
                        const hideContents = isIncoming && gift.status === 'pending' && Boolean(gift.isWrapped);
                        return (
                          <div
                            key={gift.id}
                            className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-14 h-14 rounded-xl bg-violet-50 border-2 border-violet-300 flex items-center justify-center shrink-0 overflow-hidden">
                                {gift.isWrapped && gift.status === 'pending' ? (
                                  <GiftWrapVisual
                                    size="sm"
                                    style={gift.wrapStyle || 'classic_box'}
                                    color={gift.wrapColor || 'blue'}
                                    pattern={gift.wrapPattern || 'solid'}
                                  />
                                ) : isFurniture && furnItem?.image ? (
                                  <img
                                    src={furnItem.image}
                                    alt={gift.cardName}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 object-contain"
                                  />
                                ) : (
                                  <Gift className="w-6 h-6 text-violet-600" aria-hidden="true" />
                                )}
                              </div>
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-[11px] font-bold text-slate-500">
                                  {isIncoming
                                    ? `מאת ${gift.senderUsername}`
                                    : `אל ${gift.recipientUsername}`}{' '}
                                  ·{' '}
                                  <span className="text-sky-700">
                                    {gift.isWrapped ? 'מתנה ארוזה' : isFurniture ? 'רהיט למערה' : 'קלף'}
                                  </span>{' '}
                                  · <span className="text-violet-700">{STATUS_HE[gift.status]}</span>
                                </div>
                                <div className="text-sm font-black text-slate-900 truncate">
                                  {hideContents ? '🎁 מתנה מפתיעה ארוזה!' : gift.cardName}
                                  {!hideContents && !isFurniture && (
                                    <span className="mr-1.5 text-[11px] font-bold text-violet-600">
                                      ({RARITY_LABELS[gift.rarity]})
                                    </span>
                                  )}
                                </div>
                                {gift.message && (
                                  <p className="text-xs font-semibold text-slate-600">{gift.message}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isIncoming && gift.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setOpeningGift(gift)}
                                    className="rounded-full bg-gradient-to-b from-amber-400 to-orange-500 hover:brightness-105 text-white border-2 border-[#1D1318] px-4 py-1.5 text-xs font-black cursor-pointer shadow"
                                  >
                                    {gift.isWrapped ? 'פתח מתנה ✨' : 'פתח וקבל'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void onRespondGift(gift, 'reject')}
                                    className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
                                  >
                                    דחה
                                  </button>
                                </>
                              )}
                              {!isIncoming && (gift.status === 'pending' || gift.status === 'rejected') && (
                                <button
                                  type="button"
                                  onClick={() => void onRespondGift(gift, 'reclaim')}
                                  className="rounded-full bg-amber-100 hover:bg-amber-200 border-2 border-amber-500 text-amber-900 px-3.5 py-1.5 text-xs font-black cursor-pointer"
                                >
                                  החזר למלאי שלי
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : trades.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-sky-700/35 bg-white/70 p-10 text-center text-sm font-bold text-slate-700">
                    אין הצעות החלפה פעילות או קודמות עדיין.
                  </div>
                ) : (
                  trades.map((trade) => {
                    const isIncoming = trade.recipientUid === profile.uid;
                    const hasRequestedCard = (userCards[trade.requestCardId]?.count || 0) >= 1;
                    return (
                      <div
                        key={trade.id}
                        className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-[11px] font-bold text-slate-500">
                            {isIncoming
                              ? `הצעה מאת ${trade.senderUsername}`
                              : `הצעה אל ${trade.recipientUsername}`}{' '}
                            · <span className="text-sky-700">{STATUS_HE[trade.status]}</span>
                          </div>
                          <div className="text-sm font-bold text-slate-800">
                            מוצע: <strong className="text-slate-950">{trade.offerCardName}</strong> תמורת{' '}
                            <strong className="text-violet-700">{trade.requestCardName}</strong>
                          </div>
                          {trade.message && (
                            <p className="text-xs font-semibold text-slate-600">{trade.message}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {isIncoming && trade.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={!hasRequestedCard}
                                onClick={() => void onRespondTrade(trade, 'accept')}
                                className="rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white px-3.5 py-1.5 text-xs font-black cursor-pointer"
                              >
                                אשר החלפה
                              </button>
                              <button
                                type="button"
                                onClick={() => void onRespondTrade(trade, 'reject')}
                                className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1.5 text-xs font-bold cursor-pointer"
                              >
                                דחה
                              </button>
                            </>
                          )}
                          {!isIncoming && trade.status === 'accepted' && (
                            <button
                              type="button"
                              onClick={() => void onRespondTrade(trade, 'complete')}
                              className="rounded-full bg-amber-500 hover:bg-amber-600 text-white px-3.5 py-1.5 text-xs font-black cursor-pointer"
                            >
                              אסוף את הקלף
                            </button>
                          )}
                          {!isIncoming && (trade.status === 'pending' || trade.status === 'rejected') && (
                            <button
                              type="button"
                              onClick={() => void onRespondTrade(trade, 'reclaim')}
                              className="rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-500 text-amber-900 px-3 py-1.5 text-xs font-black cursor-pointer"
                            >
                              בטל והחזר קלף
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ---------- REQUESTS, CHALLENGES & NOTIFICATIONS TAB ---------- */}
            {tab === 'requests' && (
              <div className="space-y-3">
                {/* Incoming Friend Requests */}
                {pendingIncomingFriends.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-black text-sky-950 px-1">
                      בקשות חברות נכנסות ({pendingIncomingFriends.length})
                    </div>
                    {pendingIncomingFriends.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <UserPlus className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                          <span className="text-sm font-black text-slate-900">
                            <span dir="ltr">{req.requesterUsername}</span> רוצה להיות חבר שלך!
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onRespondFriend(req, true)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-[#1D1318] px-3.5 py-1 text-xs font-black cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            אשר
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRespondFriend(req, false)}
                            className="inline-flex items-center gap-1 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 px-3 py-1 text-xs font-bold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            דחה
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Outgoing Friend Requests */}
                {pendingOutgoingFriends.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-black text-sky-950 px-1">
                      בקשות ששלחת ({pendingOutgoingFriends.length})
                    </div>
                    {pendingOutgoingFriends.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-2xl border-2 border-[#1D1318]/40 bg-white/80 p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-xs sm:text-sm font-bold text-slate-800">
                          ממתין לאישור מאת <strong dir="ltr">{req.recipientUsername}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRemoveFriend(req.id)}
                          className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1 text-xs font-bold cursor-pointer"
                        >
                          בטל בקשה
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Notifications */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-sky-950 px-1">
                    <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>התראות והזמנות ({notifications.length})</span>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-sky-700/35 bg-white/70 p-8 text-center text-sm font-bold text-slate-700">
                      אין התראות או בקשות ממתינות כרגע.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-2xl border-[2.5px] p-3 flex flex-wrap items-center justify-between gap-2 ${
                          n.read
                            ? 'border-slate-300 bg-white/75'
                            : 'border-[#1D1318] bg-white shadow'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs sm:text-sm font-black text-slate-900">{n.title}</div>
                          <div className="text-xs font-semibold text-slate-700">{n.body}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {n.type === 'activity_invite' && n.refId && onJoinRoom && (
                            <button
                              type="button"
                              onClick={() => {
                                onJoinRoom(n.refId!);
                                onClose?.();
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-sky-600 hover:bg-sky-700 text-white px-3 py-1 text-xs font-black cursor-pointer"
                            >
                              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                              הצטרף
                            </button>
                          )}
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => void onMarkRead(n.id)}
                              className="rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                            >
                              נקרא
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeleteNotif(n.id)}
                            aria-label="מחק התראה"
                            className="p-1.5 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ---------- PRIVACY & FRIENDS SETTINGS TAB ---------- */}
            {tab === 'settings' && (
              <div className="space-y-4">
                <div className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 font-black text-base">
                    <Home className="w-5 h-5 text-sky-600" aria-hidden="true" />
                    <span>מי יכול לבקר במערה שלי?</span>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {[
                      { id: 'everyone' as HomePrivacy, label: 'כולם', desc: 'כל שחקן בעולם' },
                      { id: 'friends' as HomePrivacy, label: 'חברים בלבד', desc: 'רק חברים מאושרים' },
                      { id: 'private' as HomePrivacy, label: 'פרטי', desc: 'רק אני' },
                    ].map((opt) => {
                      const active = homePrivacy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={savingSettings}
                          onClick={() => {
                            setHomePrivacy(opt.id);
                            void handleSavePrivacy({ homePrivacy: opt.id });
                          }}
                          className={`rounded-2xl border-[3px] px-3 py-3 text-right transition-all cursor-pointer ${
                            active
                              ? 'border-[#1D1318] bg-sky-500 text-white shadow'
                              : 'border-slate-300 bg-sky-50 text-slate-800 hover:bg-sky-100'
                          }`}
                        >
                          <div className="font-black text-sm flex items-center gap-1.5">
                            {opt.id === 'private' && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                            {opt.label}
                          </div>
                          <div className={`text-[11px] font-bold mt-0.5 ${active ? 'text-sky-100' : 'text-slate-500'}`}>
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 divide-y divide-slate-200 overflow-hidden">
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-black text-sm text-slate-900">קבלת בקשות חברות</div>
                      <div className="text-xs font-semibold text-slate-500">
                        אפשר לשחקנים אחרים לשלוח לך בקשת חברות לפי שם משתמש.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => {
                        const next = !allowFriendRequests;
                        setAllowFriendRequests(next);
                        void handleSavePrivacy({ allowFriendRequests: next });
                      }}
                      className={`w-14 h-8 rounded-full border-[3px] border-[#1D1318] p-0.5 transition-colors cursor-pointer shrink-0 ${
                        allowFriendRequests ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                      aria-label="הפעל או כבה קבלת בקשות חברות"
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white border-2 border-[#1D1318] transition-transform ${
                          allowFriendRequests ? 'translate-x-0' : '-translate-x-6'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-black text-sm text-slate-900">הזמנות לדוג׳ו ולפעילויות</div>
                      <div className="text-xs font-semibold text-slate-500">
                        אפשר לחברים להזמין אותך לקרבות יסודות, למערה שלהם או לאיים.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => {
                        const next = !allowInvites;
                        setAllowInvites(next);
                        void handleSavePrivacy({ allowInvites: next });
                      }}
                      className={`w-14 h-8 rounded-full border-[3px] border-[#1D1318] p-0.5 transition-colors cursor-pointer shrink-0 ${
                        allowInvites ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                      aria-label="הפעל או כבה קבלת הזמנות"
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white border-2 border-[#1D1318] transition-transform ${
                          allowInvites ? 'translate-x-0' : '-translate-x-6'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border-[3px] border-[#1D1318] bg-white/95 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-slate-900 font-black text-base">
                    <Ban className="w-5 h-5 text-rose-600" aria-hidden="true" />
                    <span>משתמשים חסומים ({blockedUsers.length})</span>
                  </div>
                  {blockedUsers.length === 0 ? (
                    <p className="text-xs font-bold text-slate-500">
                      לא חסמת אף שחקן כרגע.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {blockedUsers.map((bu) => (
                        <div
                          key={bu.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2"
                        >
                          <span className="font-num font-black text-sm text-slate-900" dir="ltr">
                            {bu.username}
                          </span>
                          {onUnblockUser && (
                            <button
                              type="button"
                              onClick={() => void onUnblockUser(bu.uid)}
                              className="rounded-full bg-white hover:bg-emerald-50 border border-slate-300 px-3 py-1 text-xs font-black text-slate-800 cursor-pointer"
                            >
                              בטל חסימה
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-sky-900/10 border border-sky-700/25 px-4 py-2.5 text-xs font-bold text-sky-950 flex items-center justify-between gap-2">
                  <span>שם המשתמש שלך לחברים:</span>
                  <strong className="font-num text-sm bg-white px-3 py-0.5 rounded-full border border-sky-400" dir="ltr">
                    {profile.username}
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Quick-Action Bar */}
        <div
          className={
            embedded
              ? 'relative flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t-2 border-sky-200/50'
              : 'relative z-20 flex flex-wrap items-center justify-between gap-2.5 pt-3.5 px-1 sm:px-2'
          }
        >
          {/* Quick Action Buttons (right side in RTL) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                if (acceptedFriends.length > 0) setShowChallengePicker(true);
                else setShowAddModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-full border-[3.5px] border-[#1D1318] px-4 sm:px-5 py-2 text-white cursor-pointer transition-all hover:scale-[1.04] active:scale-[0.97]"
              style={{
                background: 'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 60%, #1E3A8A 100%)',
                boxShadow: 'inset 0 2px 0 rgba(191,219,254,0.5), 0 4px 10px rgba(0,0,0,0.35)',
              }}
            >
              <Swords className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="text-sm sm:text-base font-black whitespace-nowrap" style={OUTLINE_TEXT_SM_STYLE}>
                אתגר חבר
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (acceptedFriends.length > 0) {
                  openGiftModalFor({
                    uid: acceptedFriends[0].uid,
                    username: acceptedFriends[0].username,
                  });
                } else {
                  setTab('gifts');
                }
              }}
              className="inline-flex items-center gap-2 rounded-full border-[3.5px] border-[#1D1318] px-4 sm:px-5 py-2 text-white cursor-pointer transition-all hover:scale-[1.04] active:scale-[0.97]"
              style={{
                background: 'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 60%, #1E3A8A 100%)',
                boxShadow: 'inset 0 2px 0 rgba(191,219,254,0.5), 0 4px 10px rgba(0,0,0,0.35)',
              }}
            >
              <Gift className="w-5 h-5 text-yellow-300 shrink-0" aria-hidden="true" />
              <span className="text-sm sm:text-base font-black whitespace-nowrap" style={OUTLINE_TEXT_SM_STYLE}>
                שלח מתנה
              </span>
            </button>
          </div>

          {/* Dark Navy Recessed Online Counter Pill (left side in RTL) */}
          <div
            className="inline-flex items-center gap-2.5 rounded-full border-[3px] border-[#1D1318] px-5 py-1.5 text-white shadow-inner"
            style={{
              background: 'linear-gradient(180deg, #10203E 0%, #19315C 100%)',
            }}
          >
            <span className="text-xs sm:text-sm font-black whitespace-nowrap">
              מחובר כעת: <span className="font-num text-emerald-300 text-base">{onlineFriendsCount}</span>
            </span>
            <span
              className={`w-3.5 h-3.5 rounded-full border border-[#1D1318] ${
                onlineFriendsCount > 0
                  ? 'bg-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.95)]'
                  : 'bg-slate-500'
              }`}
            />
          </div>
        </div>
      </div>

      {/* ================= INNER MODALS (ALL INSIDE GAMEZONE) ================= */}

      {/* 1. Friend Profile Modal */}
      {selectedFriend && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setSelectedFriend(null);
            setConfirmRemoveId(null);
            setShowInviteMenu(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`הפרופיל של ${selectedFriend.username}`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-[28px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#E0F2FE] via-[#CBE7FE] to-[#9ACBF7] p-5 space-y-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setSelectedFriend(null)}
              aria-label="סגור פרופיל חבר"
              className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white border-2 border-[#1D1318] flex items-center justify-center text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 rounded-3xl bg-white/90 border-[3px] border-[#1D1318] flex items-center justify-center shrink-0 shadow">
                <WorldAvatar
                  username={selectedFriend.username}
                  level={selectedFriendProfile?.level || 1}
                  avatarSpecies={selectedFriendProfile?.avatarSpecies || 'species_fluff'}
                  avatarColor={selectedFriendProfile?.avatarColor || 'color_sky'}
                  avatarEyeColor={selectedFriendProfile?.avatarEyeColor || 'eyecolor_ink'}
                  avatarEyes={selectedFriendProfile?.avatarEyes || 'eyes_happy'}
                  avatarExpression={selectedFriendProfile?.avatarExpression || 'expr_smile'}
                  avatarHat={selectedFriendProfile?.avatarHat || 'hat_none'}
                  avatarOutfit={selectedFriendProfile?.avatarOutfit || 'outfit_scarf'}
                  avatarShirt={selectedFriendProfile?.avatarShirt || 'shirt_none'}
                  avatarPants={selectedFriendProfile?.avatarPants || 'pants_none'}
                  avatarShoes={selectedFriendProfile?.avatarShoes || 'shoes_none'}
                  avatarGlasses={selectedFriendProfile?.avatarGlasses || 'glasses_none'}
                  avatarCostume={selectedFriendProfile?.avatarCostume || 'costume_none'}
                  avatarAccessory={selectedFriendProfile?.avatarAccessory || 'acc_none'}
                  size="md"
                  showLabel={false}
                />
                <span
                  className={`absolute -bottom-1 -left-1 w-5 h-5 rounded-full border-[3px] border-[#1D1318] ${
                    selectedFriendOnline
                      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.9)]'
                      : 'bg-slate-400'
                  }`}
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-2xl font-black font-num text-slate-900 truncate" dir="ltr">
                  {selectedFriend.username}
                </h2>
                <div className="text-xs font-black flex items-center gap-1.5">
                  <span className={selectedFriendOnline ? 'text-emerald-700' : 'text-slate-600'}>
                    {selectedFriendOnline ? 'מחובר כעת' : 'לא מחובר'}
                  </span>
                  {selectedFriendLocation && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/90 border border-sky-400 px-2 py-0.5 text-[11px] text-sky-900">
                      <MapPin className="w-3 h-3 text-sky-600" aria-hidden="true" />
                      {selectedFriendLocation}
                    </span>
                  )}
                </div>
                {selectedFriendProfile && (
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold text-slate-700 pt-0.5">
                    <span className="bg-white/80 rounded-full px-2 py-0.5 font-num">
                      רמה {selectedFriendProfile.level}
                    </span>
                    <span className="bg-white/80 rounded-full px-2 py-0.5 font-num">
                      דירוג {selectedFriendProfile.rating}
                    </span>
                    <span className="bg-white/80 rounded-full px-2 py-0.5 font-num">
                      ניצחונות {selectedFriendProfile.winsCount}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {selectedFriendProfile?.activePet && (
              <div className="rounded-2xl border-2 border-[#1D1318]/30 bg-white/90 px-3 py-2 flex items-center gap-3">
                <PetSprite
                  name={selectedFriendProfile.activePet.name}
                  imageUrl={selectedFriendProfile.activePet.imageUrl}
                  moveStyle={selectedFriendProfile.activePet.moveStyle}
                  size="sm"
                  showName={false}
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-500">חיית מחמד פעילה</div>
                  <div className="text-sm font-black text-slate-900 truncate">
                    {selectedFriendProfile.activePet.name}
                  </div>
                </div>
              </div>
            )}

            {/* Action Grid */}
            <div className="grid grid-cols-2 gap-2">
              {onJoinFriend && (
                <button
                  type="button"
                  disabled={!selectedFriendOnline || joiningUid === selectedFriend.uid}
                  onClick={() => void handleJoinFriendClick(selectedFriend.uid)}
                  className="col-span-2 rounded-2xl border-[3px] border-[#1D1318] bg-gradient-to-b from-sky-400 to-blue-600 disabled:from-slate-200 disabled:to-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white py-2.5 px-4 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow hover:brightness-105"
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {selectedFriendOnline
                      ? `הצטרף לחבר${selectedFriendLocation ? ` · ${selectedFriendLocation}` : ''}`
                      : 'החבר לא מחובר כעת'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void onChallengeFriend(selectedFriend.uid);
                  setSelectedFriend(null);
                }}
                className="col-span-2 rounded-2xl border-[3px] border-[#1D1318] bg-gradient-to-b from-amber-400 to-orange-500 text-white py-2.5 px-4 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow hover:brightness-105"
              >
                <Swords className="w-4 h-4" aria-hidden="true" />
                <span style={OUTLINE_TEXT_SM_STYLE}>הזמן לקרב בדוג׳ו הקלפים</span>
              </button>

              {onVisitHome && (
                <button
                  type="button"
                  disabled={selectedFriendPrivacy === 'private'}
                  onClick={() => {
                    onVisitHome(selectedFriend.uid);
                    setSelectedFriend(null);
                  }}
                  className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-sky-50 disabled:opacity-60 disabled:cursor-not-allowed text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {selectedFriendPrivacy === 'private' ? (
                    <Lock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  ) : (
                    <Home className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  )}
                  {selectedFriendPrivacy === 'private' ? 'מערה פרטית' : 'בקר במערה'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDmTarget({ uid: selectedFriend.uid, username: selectedFriend.username });
                  setSelectedFriend(null);
                }}
                className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-sky-50 text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                הודעה / צ׳אט בטוח
              </button>

              <button
                type="button"
                onClick={() => {
                  openGiftModalFor({ uid: selectedFriend.uid, username: selectedFriend.username });
                  setSelectedFriend(null);
                }}
                className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-violet-50 text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />
                שלח מתנה
              </button>

              <button
                type="button"
                disabled={ownedCardsList.length === 0}
                onClick={() => {
                  setTradeTarget({ uid: selectedFriend.uid, username: selectedFriend.username });
                  setOfferCardId(ownedCardsList[0]?.id || '');
                  setRequestCardId(cards[0]?.id || '');
                  setSelectedFriend(null);
                }}
                className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-sky-50 disabled:opacity-50 text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                הצעת החלפה
              </button>

              <button
                type="button"
                onClick={() => {
                  onViewCollection(selectedFriend.uid);
                  setSelectedFriend(null);
                }}
                className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-sky-50 text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                אוסף קלפים
              </button>

              {onInviteFriendActivity && (
                <button
                  type="button"
                  onClick={() => setShowInviteMenu((v) => !v)}
                  className="rounded-xl border-[2.5px] border-[#1D1318] bg-white hover:bg-emerald-50 text-slate-900 py-2 px-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  הזמן לפעילות
                </button>
              )}
            </div>

            {showInviteMenu && onInviteFriendActivity && (
              <div className="rounded-2xl border-2 border-[#1D1318] bg-white/95 p-3 space-y-2">
                <div className="text-xs font-black text-slate-800">בחר אי או מקום להזמין אליו:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACTIVITY_OPTIONS.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        void onInviteFriendActivity(selectedFriend.uid, act.id);
                        setShowInviteMenu(false);
                      }}
                      className="rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 px-2.5 py-1.5 text-xs font-bold text-slate-900 flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{act.glyph}</span>
                      <span className="truncate">{act.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Remove & Block friend (2-step confirms, no window.confirm) */}
            <div className="pt-2 border-t border-sky-900/20 flex flex-wrap items-center justify-between gap-2">
              {onBlockUser && (
                confirmBlockUid === selectedFriend.uid ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-rose-800">לחסום?</span>
                    <button
                      type="button"
                      onClick={() => {
                        void onBlockUser(selectedFriend.uid, selectedFriend.username);
                        setSelectedFriend(null);
                        setConfirmBlockUid(null);
                      }}
                      className="rounded-full bg-rose-700 text-white px-2.5 py-1 text-xs font-black cursor-pointer"
                    >
                      כן, חסום
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBlockUid(null)}
                      className="rounded-full bg-white text-slate-700 px-2.5 py-1 text-xs font-bold cursor-pointer"
                    >
                      ביטול
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmBlockUid(selectedFriend.uid)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-rose-800 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                    חסום שחקן
                  </button>
                )
              )}

              <div className="flex items-center gap-2">
                {confirmRemoveId === selectedFriend.friendship.id ? (
                  <>
                    <span className="text-xs font-black text-rose-700">בטוח להסיר חבר זה?</span>
                    <button
                      type="button"
                      onClick={() => {
                        void onRemoveFriend(selectedFriend.friendship.id);
                        setSelectedFriend(null);
                        setConfirmRemoveId(null);
                      }}
                      className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-3 py-1 text-xs font-black cursor-pointer"
                    >
                      כן, הסר
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(null)}
                      className="rounded-full bg-white text-slate-700 px-3 py-1 text-xs font-bold cursor-pointer"
                    >
                      ביטול
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveId(selectedFriend.friendship.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    הסר חבר
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Add Friend Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddFriendSubmit}
            className="w-full max-w-sm rounded-[26px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#E0F2FE] to-[#A6D4F8] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                הוסף חבר חדש
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-full bg-white/80 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs font-bold text-slate-700">
              הזן את שם המשתמש המדויק של החבר (השם שלך:{' '}
              <strong dir="ltr" className="font-num text-sky-900">
                {profile.username}
              </strong>
              ).
            </p>
            <input
              type="text"
              dir="ltr"
              autoFocus
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value)}
              placeholder="username..."
              className="w-full rounded-full border-[3px] border-[#1D1318] bg-white px-4 py-2.5 text-sm font-black text-slate-900 text-left focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy || !addUsername.trim()}
                className="flex-1 rounded-full border-[3px] border-[#1D1318] bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white py-2.5 text-sm font-black cursor-pointer"
              >
                {busy ? 'שולח...' : 'שלח בקשת חברות'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full bg-white border-2 border-[#1D1318] text-slate-800 px-4 py-2.5 text-sm font-bold cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Challenge Friend Picker Modal (from bottom button "אתגר חבר") */}
      {showChallengePicker && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowChallengePicker(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#E0F2FE] to-[#A6D4F8] p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <Swords className="w-5 h-5 text-amber-600" aria-hidden="true" />
                אתגר חבר לדוג׳ו הקלפים
              </h3>
              <button
                type="button"
                onClick={() => setShowChallengePicker(false)}
                className="p-1 rounded-full bg-white/80 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {acceptedFriends.map((f) => {
                const online = onlineSet.has(f.uid);
                return (
                  <div
                    key={f.uid}
                    className="rounded-2xl border-2 border-[#1D1318] bg-white px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-3 h-3 rounded-full shrink-0 ${
                          online ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      <span className="font-num font-black text-sm text-slate-900 truncate" dir="ltr">
                        {f.username}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void onChallengeFriend(f.uid);
                        setShowChallengePicker(false);
                      }}
                      className="rounded-full bg-amber-500 hover:bg-amber-600 text-white border-2 border-[#1D1318] px-3.5 py-1 text-xs font-black cursor-pointer"
                    >
                      אתגר
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. Real-Time Messaging + Safe Preset Chat Modal */}
      {dmTarget && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82vh] rounded-[26px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#E0F2FE] to-[#B7DCFB] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-[#172B54] text-white flex items-center justify-between gap-2 border-b-[3px] border-[#1D1318]">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-sky-300" aria-hidden="true" />
                <span className="font-num font-black text-base" dir="ltr">
                  {dmTarget.username}
                </span>
                <span className="text-[11px] font-bold text-sky-200">
                  {onlineSet.has(dmTarget.uid) ? 'מחובר כעת' : 'לא מחובר'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDmTarget(null)}
                aria-label="סגור צ׳אט"
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 p-4 space-y-2 overflow-y-auto min-h-[180px] max-h-[300px]">
              {dmLoading ? (
                <div className="text-xs font-bold text-slate-600 text-center py-8">טוען שיחה...</div>
              ) : dmHistory.length === 0 ? (
                <div className="text-xs font-bold text-slate-600 text-center py-8">
                  אין הודעות עדיין — בחר משפט מהיר או כתוב הודעה!
                </div>
              ) : (
                dmHistory.map((m) => {
                  const mine = m.senderUid === profile.uid;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl border-2 border-[#1D1318]/20 px-3.5 py-2 text-xs sm:text-sm font-bold ${
                          mine
                            ? 'bg-sky-600 text-white rounded-br-sm'
                            : 'bg-white text-slate-900 rounded-bl-sm'
                        }`}
                      >
                        {m.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Safe Preset Quick Messages */}
            <div className="px-3 py-2 border-t border-sky-700/20 bg-white/55 flex items-center gap-1.5 overflow-x-auto">
              {SAFE_CHAT_PRESETS.slice(0, 6).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={dmSending}
                  onClick={() => void sendDirectMessageText(preset.text)}
                  className="shrink-0 rounded-full bg-white hover:bg-sky-100 border border-sky-400 text-sky-950 px-3 py-1 text-[11px] font-black cursor-pointer"
                >
                  {preset.text}
                </button>
              ))}
            </div>

            {dmError && (
              <div className="px-4 py-1.5 text-xs font-bold text-rose-700 bg-rose-100">{dmError}</div>
            )}

            <form onSubmit={handleSendDM} className="p-3 bg-white/90 border-t-2 border-[#1D1318]/20 flex items-center gap-2">
              <input
                type="text"
                maxLength={200}
                value={dmInput}
                onChange={(e) => setDmInput(e.target.value)}
                placeholder="כתוב הודעה בטוחה..."
                className="flex-1 min-w-0 rounded-full border-2 border-[#1D1318] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={dmSending || !dmInput.trim()}
                aria-label="שלח הודעה"
                className="w-10 h-10 rounded-full border-2 border-[#1D1318] bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. Send Gift Modal — Illustrated Gift-Wrapping Atelier (Escrow Ownership Transfer) */}
      {giftTarget && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => giftSendingAnim === 'idle' && setGiftTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleGiftSubmit}
            className="relative w-full max-w-3xl max-h-[92vh] rounded-[28px] border-[4px] border-[#3F2312] bg-[#FFF8E6] shadow-[0_14px_0_rgba(45,25,11,0.45),0_26px_60px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-5 py-3 bg-gradient-to-l from-[#FDE68A] via-[#FCD34D] to-[#F59E0B] border-b-[3px] border-[#3F2312] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-xl text-[#3A2006] flex items-center gap-2 truncate">
                  <Gift className="w-5 h-5 text-violet-700 shrink-0" aria-hidden="true" />
                  סדנת המתנות — שליחה ל־<span dir="ltr">{giftTarget.username}</span>
                </h3>
                <p className="text-[11px] font-bold text-[#6B3E0A]">
                  עצב אריזה אישית, הוסף ברכה ושלח ישירות לתיבת החבר
                </p>
              </div>
              <button
                type="button"
                disabled={giftSendingAnim !== 'idle'}
                onClick={() => setGiftTarget(null)}
                aria-label="סגור"
                className="w-9 h-9 rounded-full bg-[#FFFDF5] border-2 border-[#3F2312] text-[#3A2418] flex items-center justify-center hover:bg-[#FEF3C7] cursor-pointer disabled:opacity-40 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* 2-Column Atelier Body */}
            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-[260px_1fr]">
              {/* Live Gift Preview Stage */}
              <div className="relative min-h-[210px] md:min-h-[360px] p-4 flex flex-col items-center justify-center border-b-[3px] md:border-b-0 md:border-l-[3px] border-[#3F2312] overflow-hidden select-none">
                <img
                  src={GIFT_ATELIER_BG}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#2A170B]/25 via-[#2A170B]/10 to-[#2A170B]/55"
                />

                <div className="relative z-10 flex flex-col items-center gap-3 text-center">
                  <div
                    className={`${
                      giftSendingAnim === 'flying'
                        ? 'gz-gift-fly-send'
                        : giftSendingAnim === 'wrapping'
                          ? 'scale-105 transition-transform duration-300'
                          : 'gz-gift-bounce'
                    }`}
                  >
                    {giftIsWrapped ? (
                      <GiftWrapVisual
                        size="lg"
                        style={giftWrapStyle}
                        color={giftWrapColor}
                        pattern={giftWrapPattern}
                      />
                    ) : giftKind === 'furniture' &&
                      HOME_DECOR_MAP.get(giftFurnitureId)?.image ? (
                      <div className="w-36 h-36 rounded-3xl bg-white/95 border-[3px] border-[#3F2312] shadow-xl p-3 flex items-center justify-center">
                        <img
                          src={HOME_DECOR_MAP.get(giftFurnitureId)?.image}
                          alt="רהיט למתנה"
                          className="w-full h-full object-contain drop-shadow"
                        />
                      </div>
                    ) : giftKind === 'card' &&
                      ownedCardsList.find((c) => c.id === giftCardId) ? (
                      <div className="w-32 drop-shadow-2xl">
                        <CardVisual card={ownedCardsList.find((c) => c.id === giftCardId)!} />
                      </div>
                    ) : (
                      <div className="w-28 h-28 rounded-3xl bg-white/90 border-[3px] border-[#3F2312] flex items-center justify-center shadow-lg">
                        <Gift className="w-12 h-12 text-violet-600" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#FFFDF5]/92 border-2 border-[#3F2312] px-3 py-1.5 shadow max-w-[220px]">
                    <div className="text-[11px] font-black text-[#3A2006] truncate">
                      {giftSendingAnim === 'flying'
                        ? 'המתנה בדרך אל החבר! ✨'
                        : giftSendingAnim === 'wrapping'
                          ? 'אורז ומאבטח את המתנה...'
                          : giftIsWrapped
                            ? 'תצוגת אריזה חיה'
                            : giftKind === 'card'
                              ? ownedCardsList.find((c) => c.id === giftCardId)?.name || 'בחר קלף'
                              : ownedFurnitureList.find((f) => f.id === giftFurnitureId)?.name ||
                                'בחר רהיט'}
                    </div>
                    {giftMsg.trim() && giftSendingAnim === 'idle' && (
                      <div className="text-[10px] font-bold text-[#6B4A31] truncate mt-0.5">
                        ״{giftMsg.trim()}״
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Controls Column */}
              <div className="p-4 space-y-3.5 bg-[#FFFDF5]">
                {/* Recipient Switcher */}
                {acceptedFriends.length > 1 && (
                  <div className="space-y-1">
                    <label className="block text-xs font-black text-[#4A2E1B]">בחר חבר מקבל</label>
                    <select
                      value={giftTarget.uid}
                      disabled={giftSendingAnim !== 'idle'}
                      onChange={(e) => {
                        const next = acceptedFriends.find((f) => f.uid === e.target.value);
                        if (next) setGiftTarget({ uid: next.uid, username: next.username });
                      }}
                      className="w-full rounded-xl border-2 border-[#3F2312] bg-white px-3 py-2 text-sm font-bold text-slate-900"
                    >
                      {acceptedFriends.map((f) => (
                        <option key={f.uid} value={f.uid}>
                          {f.username}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Gift Kind Toggle: Card vs Owned Furniture */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={giftSendingAnim !== 'idle'}
                    onClick={() => setGiftKind('card')}
                    className={`rounded-xl border-2 py-2 text-xs font-black cursor-pointer transition-colors ${
                      giftKind === 'card'
                        ? 'border-[#3F2312] bg-violet-600 text-white shadow'
                        : 'border-[#D8C5A3] bg-white text-[#5C3F28] hover:bg-[#FEF3C7]'
                    }`}
                  >
                    קלף מהאוסף ({ownedCardsList.length})
                  </button>
                  <button
                    type="button"
                    disabled={giftSendingAnim !== 'idle'}
                    onClick={() => setGiftKind('furniture')}
                    className={`rounded-xl border-2 py-2 text-xs font-black cursor-pointer transition-colors ${
                      giftKind === 'furniture'
                        ? 'border-[#3F2312] bg-sky-600 text-white shadow'
                        : 'border-[#D8C5A3] bg-white text-[#5C3F28] hover:bg-[#E0F2FE]'
                    }`}
                  >
                    רהיט בבעלותי ({ownedFurnitureList.length})
                  </button>
                </div>

                {/* Visual Item Picker */}
                {giftKind === 'card' ? (
                  ownedCardsList.length === 0 ? (
                    <div className="rounded-xl bg-[#FAF4E8] border border-[#D8C5A3] p-3 text-xs font-bold text-[#6B4A31] text-center">
                      אין לך קלפים זמינים לשליחה כרגע.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="text-xs font-black text-[#4A2E1B]">בחר קלף מהאוסף</div>
                      <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto p-1">
                        {ownedCardsList.map((c) => {
                          const selected = giftCardId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              disabled={giftSendingAnim !== 'idle'}
                              onClick={() => setGiftCardId(c.id)}
                              className={`rounded-xl border-2 p-1.5 bg-white flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                selected
                                  ? 'border-[#3F2312] ring-2 ring-violet-500 shadow -translate-y-0.5'
                                  : 'border-[#E5D5B7] hover:border-violet-400'
                              }`}
                            >
                              <div className="w-12 pointer-events-none">
                                <CardVisual card={c} />
                              </div>
                              <span className="text-[10px] font-black text-[#3A2418] line-clamp-1 w-full text-center">
                                {c.name}
                              </span>
                              <span className="text-[9px] font-bold text-[#8A6A46] font-num">
                                ×{userCards[c.id]?.count || 0}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )
                ) : ownedFurnitureList.length === 0 ? (
                  <div className="rounded-xl bg-[#FAF4E8] border border-[#D8C5A3] p-3 text-xs font-bold text-[#6B4A31] text-center">
                    אין לך רהיטים במלאי המערה להעברה כרגע. קנה רהיטים בקטלוג שבמערה!
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold text-sky-950 bg-sky-50 border border-sky-300 rounded-xl px-3 py-1.5">
                      עותק אחד מהרהיט עובר לחבר בצורה מאובטחת (לא משוכפל). אם לא נותר עותק פנוי, הוא יוסר מהמערה שלך עם השליחה.
                    </div>
                    <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto p-1">
                      {ownedFurnitureList.map((item) => {
                        const selected = giftFurnitureId === item.id;
                        const qty = ownedCosmeticQuantities[item.id] ?? 1;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={giftSendingAnim !== 'idle'}
                            onClick={() => setGiftFurnitureId(item.id)}
                            className={`relative rounded-xl border-2 p-2 bg-white flex flex-col items-center gap-1 cursor-pointer ${
                              selected
                                ? 'border-[#3F2312] ring-2 ring-sky-500 shadow'
                                : 'border-[#E5D5B7] hover:border-sky-400'
                            }`}
                          >
                            {qty > 1 && (
                              <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-black font-num leading-none">
                                ×{qty}
                              </span>
                            )}
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-11 h-11 object-contain"
                            />
                            <span className="text-[10px] font-bold text-slate-900 line-clamp-1">
                              {item.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Regular vs Wrapped Gift Toggle & Customizer */}
                <div className="rounded-2xl border-2 border-[#D8C5A3] bg-[#FFF8E6] p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={giftSendingAnim !== 'idle'}
                      onClick={() => setGiftIsWrapped(false)}
                      className={`rounded-xl border-2 py-1.5 text-xs font-black cursor-pointer ${
                        !giftIsWrapped
                          ? 'border-[#3F2312] bg-[#3F2312] text-[#FFF8E6]'
                          : 'border-[#D8C5A3] bg-white text-[#5C3F28]'
                      }`}
                    >
                      שליחה רגילה
                    </button>
                    <button
                      type="button"
                      disabled={giftSendingAnim !== 'idle'}
                      onClick={() => setGiftIsWrapped(true)}
                      className={`rounded-xl border-2 py-1.5 text-xs font-black cursor-pointer ${
                        giftIsWrapped
                          ? 'border-[#3F2312] bg-gradient-to-l from-rose-500 to-amber-500 text-white'
                          : 'border-[#D8C5A3] bg-white text-[#5C3F28]'
                      }`}
                    >
                      אריזת מתנה חגיגית
                    </button>
                  </div>

                  {giftIsWrapped && (
                    <div className="space-y-2 pt-0.5">
                      <div className="space-y-1">
                        <div className="text-[11px] font-black text-[#5C3F28]">קופסה / אריזה</div>
                        <div className="flex flex-wrap gap-1">
                          {GIFT_WRAP_STYLES.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              disabled={giftSendingAnim !== 'idle'}
                              onClick={() => setGiftWrapStyle(st.id)}
                              className={`rounded-lg border px-2.5 py-1 text-[10px] font-black cursor-pointer ${
                                giftWrapStyle === st.id
                                  ? 'border-[#3F2312] bg-violet-600 text-white'
                                  : 'border-[#D8C5A3] bg-white text-[#5C3F28]'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[11px] font-black text-[#5C3F28]">צבע נייר וסרט</div>
                        <div className="flex flex-wrap gap-1.5">
                          {GIFT_WRAP_COLORS.map((col) => (
                            <button
                              key={col.id}
                              type="button"
                              disabled={giftSendingAnim !== 'idle'}
                              onClick={() => setGiftWrapColor(col.id)}
                              title={col.label}
                              aria-label={col.label}
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                                giftWrapColor === col.id
                                  ? 'border-[#3F2312] scale-110 ring-2 ring-amber-400'
                                  : 'border-slate-400'
                              }`}
                              style={{ backgroundColor: col.primary }}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[11px] font-black text-[#5C3F28]">עיטור</div>
                        <div className="flex flex-wrap gap-1">
                          {GIFT_WRAP_PATTERNS.map((pat) => (
                            <button
                              key={pat.id}
                              type="button"
                              disabled={giftSendingAnim !== 'idle'}
                              onClick={() => setGiftWrapPattern(pat.id)}
                              className={`rounded-lg border px-2.5 py-1 text-[10px] font-black cursor-pointer ${
                                giftWrapPattern === pat.id
                                  ? 'border-[#3F2312] bg-sky-600 text-white'
                                  : 'border-[#D8C5A3] bg-white text-[#5C3F28]'
                              }`}
                            >
                              {pat.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Personal Message */}
                <input
                  type="text"
                  maxLength={180}
                  disabled={giftSendingAnim !== 'idle'}
                  value={giftMsg}
                  onChange={(e) => setGiftMsg(e.target.value)}
                  placeholder="כתוב ברכה אישית שתצורף למתנה (אופציונלי)..."
                  className="w-full rounded-xl border-2 border-[#3F2312] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-900"
                />

                {/* Submit / Cancel */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      giftSendingAnim !== 'idle' ||
                      (giftKind === 'card' && !giftCardId) ||
                      (giftKind === 'furniture' && (!giftFurnitureId || !onSendOwnedFurnitureGift))
                    }
                    className="flex-1 min-h-[44px] rounded-xl border-[2.5px] border-[#3F2312] bg-gradient-to-b from-[#A855F7] to-[#7E22CE] hover:brightness-105 disabled:opacity-50 text-white font-black text-sm shadow-[0_4px_0_rgba(88,28,135,0.45)] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-yellow-300" aria-hidden="true" />
                    {giftSendingAnim === 'flying'
                      ? 'המתנה עפה לחבר...'
                      : busy
                        ? 'אורז ושולח...'
                        : giftIsWrapped
                          ? 'ארוז ושלח מתנה!'
                          : 'שלח מתנה מאובטחת'}
                  </button>
                  <button
                    type="button"
                    disabled={giftSendingAnim !== 'idle'}
                    onClick={() => setGiftTarget(null)}
                    className="min-h-[44px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E2D0AA] text-[#3A2418] px-4 text-sm font-black cursor-pointer disabled:opacity-40"
                  >
                    ביטול
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 6. Trade Modal */}
      {tradeTarget && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTradeTarget(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleTradeSubmit}
            className="w-full max-w-md rounded-[26px] border-[4px] border-[#1D1318] bg-gradient-to-b from-[#E0F2FE] to-[#A6D4F8] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900">
                הצעת החלפה ל־<span dir="ltr">{tradeTarget.username}</span>
              </h3>
              <button
                type="button"
                onClick={() => setTradeTarget(null)}
                className="p-1 rounded-full bg-white/80 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-black text-slate-800">הקלף שאתה מציע</label>
              <select
                value={offerCardId}
                onChange={(e) => setOfferCardId(e.target.value)}
                className="w-full rounded-xl border-2 border-[#1D1318] bg-white px-3 py-2 text-sm font-bold text-slate-900"
              >
                {ownedCardsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({RARITY_LABELS[c.rarity]}) · ×{userCards[c.id]?.count || 0}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-black text-slate-800">הקלף שאתה מבקש בתמורה</label>
              <select
                value={requestCardId}
                onChange={(e) => setRequestCardId(e.target.value)}
                className="w-full rounded-xl border-2 border-[#1D1318] bg-white px-3 py-2 text-sm font-bold text-slate-900"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({RARITY_LABELS[c.rarity]})
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              maxLength={180}
              value={tradeMsg}
              onChange={(e) => setTradeMsg(e.target.value)}
              placeholder="הודעה (אופציונלי)..."
              className="w-full rounded-xl border-2 border-[#1D1318] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-900"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-full border-[3px] border-[#1D1318] bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-black cursor-pointer"
              >
                {busy ? 'שולח...' : 'שלח הצעת החלפה'}
              </button>
              <button
                type="button"
                onClick={() => setTradeTarget(null)}
                className="rounded-full border-2 border-[#1D1318] bg-white text-slate-800 px-4 py-2.5 text-sm font-bold cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 7. Wrapped Gift Reveal Modal */}
      <GiftOpenModal
        gift={openingGift}
        cards={cards}
        onClose={() => setOpeningGift(null)}
        onConfirmOpen={async (gift) => {
          const res = await onRespondGift(gift, 'accept');
          return res !== false;
        }}
      />
    </div>
  );
}
