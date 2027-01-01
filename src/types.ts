import type { ClothingTransform } from './data/worldCatalog';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type CardElement = 'fire' | 'water' | 'snow';

export type PageId =
  | 'dashboard'
  | 'arena'
  | 'packs'
  | 'collection'
  | 'leaderboard'
  | 'friends'
  | 'admin';

export type TransactionType =
  | 'starter'
  | 'daily'
  | 'battle_win'
  | 'battle_loss'
  | 'battle_draw'
  | 'level_up'
  | 'mission'
  | 'pack'
  | 'product'
  | 'gift_sent'
  | 'gift_received'
  | 'trade_sent'
  | 'trade_completed'
  | 'pet'
  | 'pet_feed';

export interface CatalogCard {
  id: string;
  name: string;
  rarity: Rarity;
  coinValue: number;
  description: string;
  imageUrl?: string;
  element: CardElement;
  power: number;
  active: boolean;
  archivedAt?: number | null;
}

export interface CatalogPack {
  id: string;
  name: string;
  description: string;
  tier: 'basic' | 'rare' | 'epic' | 'legendary' | 'custom';
  price: number;
  cardCount: number;
  accentColor: string;
  oddsCommon: number;
  oddsRare: number;
  oddsEpic: number;
  oddsLegendary: number;
  imageUrl?: string;
  tornImageUrl?: string;
  cardPool?: string[];
  isSpecialOffer?: boolean;
  originalPrice?: number | null;
  badgeText?: string;
  active: boolean;
  archivedAt?: number | null;
}

export interface PermanentlyDeletedCatalogItem {
  type: 'item' | 'card' | 'pack' | 'pet';
  id: string;
  deletedAt: number;
}

export interface AdminCurrencyLog {
  id: string;
  adminUid: string;
  adminUsername: string;
  targetUid: string;
  targetUsername: string;
  action: 'add' | 'remove' | 'set';
  previousBalance: number;
  newBalance: number;
  amountChanged: number;
  reason: string;
  createdAt: number;
}

export interface UserPrivate {
  uid: string;
  username: string;
  usernameLower: string;
  role: 'user' | 'admin';
  coins: number;
  totalEarned: number;
  totalSpent: number;
  packsOpened: number;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  xp: number;
  level: number;
  rating: number;
  winStreak: number;
  bestWinStreak: number;
  dailyStreak: number;
  lastDailyClaimAt?: number | null;
  lastIslandClaimAt?: number | null;
  avatarColor?: string;
  avatarHat?: string;
  avatarOutfit?: string;
  avatarShirt?: string;
  avatarPants?: string;
  avatarShoes?: string;
  avatarGlasses?: string;
  avatarCostume?: string;
  avatarAccessory?: string;
  avatarSpecies?: string;
  avatarEyeColor?: string;
  avatarEyes?: string;
  avatarExpression?: string;
  hasSelectedCharacter?: boolean;
  roomTheme?: string;
  homePrivacy?: HomePrivacy;
  allowFriendRequests?: boolean;
  allowInvites?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type HomePrivacy = 'everyone' | 'friends' | 'private';

export interface PublicProfile {
  uid: string;
  username: string;
  usernameLower: string;
  avatarKey: string;
  backgroundKey: string;
  skinKey: string;
  decorationKey: string;
  effectKey: string;
  totalCards: number;
  uniqueCards: number;
  packsOpened: number;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  level: number;
  xp: number;
  rating: number;
  coins?: number;
  bestWinStreak: number;
  avatarColor?: string;
  avatarHat?: string;
  avatarOutfit?: string;
  avatarShirt?: string;
  avatarPants?: string;
  avatarShoes?: string;
  avatarGlasses?: string;
  avatarCostume?: string;
  avatarAccessory?: string;
  avatarSpecies?: string;
  avatarEyeColor?: string;
  avatarEyes?: string;
  avatarExpression?: string;
  roomTheme?: string;
  homePrivacy?: HomePrivacy;
  activePet?: ActivePetPresence | null;
  createdAt?: number;
  updatedAt?: number;
}

export interface UserCardEntry {
  cardId: string;
  ownerId: string;
  count: number;
  firstAcquiredAt?: number;
  updatedAt?: number;
}

export interface TransactionRecord {
  txId: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  description: string;
  refId?: string;
  createdAt?: number;
}

export interface Friendship {
  id: string;
  userIds: string[];
  requesterUid: string;
  recipientUid: string;
  requesterUsername: string;
  recipientUsername: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt?: number;
  updatedAt?: number;
}

export type GiftWrapStyle =
  | 'classic_box'
  | 'royal_ribbon'
  | 'starlight_bag'
  | 'snow_parcel'
  | 'crystal_chest';

export type GiftWrapColor = 'blue' | 'red' | 'gold' | 'purple' | 'emerald' | 'pink';

export type GiftWrapPattern = 'solid' | 'stripes' | 'stars' | 'hearts' | 'snowflakes';

export interface GiftWrapOptions {
  isWrapped: boolean;
  wrapStyle: GiftWrapStyle;
  wrapColor: GiftWrapColor;
  wrapPattern: GiftWrapPattern;
}

export const GIFT_WRAP_STYLES: Array<{ id: GiftWrapStyle; label: string }> = [
  { id: 'classic_box', label: 'קופסה קלאסית' },
  { id: 'royal_ribbon', label: 'סרט מלכותי' },
  { id: 'starlight_bag', label: 'שקית כוכבים' },
  { id: 'snow_parcel', label: 'חבילת שלג' },
  { id: 'crystal_chest', label: 'תיבת קריסטל' },
];

export const GIFT_WRAP_COLORS: Array<{
  id: GiftWrapColor;
  label: string;
  primary: string;
  secondary: string;
  ribbon: string;
  border: string;
}> = [
  { id: 'blue', label: 'כחול קרח', primary: '#0EA5E9', secondary: '#0369A1', ribbon: '#FDE047', border: '#0C4A6E' },
  { id: 'red', label: 'אדום חגיגי', primary: '#EF4444', secondary: '#B91C1C', ribbon: '#FBBF24', border: '#7F1D1D' },
  { id: 'gold', label: 'זהב מלכותי', primary: '#F59E0B', secondary: '#B45309', ribbon: '#FFFBEB', border: '#78350F' },
  { id: 'purple', label: 'סגול קסום', primary: '#A855F7', secondary: '#6B21A8', ribbon: '#FDE047', border: '#4C1D95' },
  { id: 'emerald', label: 'ירוק יער', primary: '#10B981', secondary: '#047857', ribbon: '#FEF08A', border: '#064E3B' },
  { id: 'pink', label: 'ורוד מתוק', primary: '#EC4899', secondary: '#BE185D', ribbon: '#FDE68A', border: '#831843' },
];

export const GIFT_WRAP_PATTERNS: Array<{ id: GiftWrapPattern; label: string }> = [
  { id: 'solid', label: 'חלק' },
  { id: 'stripes', label: 'פסים' },
  { id: 'stars', label: 'כוכבים' },
  { id: 'hearts', label: 'לבבות' },
  { id: 'snowflakes', label: 'פתיתי שלג' },
];

export interface CardGift {
  id: string;
  participantIds: string[];
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  itemType?: 'card' | 'furniture';
  cardId: string;
  cardName: string;
  rarity: Rarity;
  status: 'pending' | 'accepted' | 'rejected' | 'reclaimed';
  message?: string;
  isWrapped?: boolean;
  wrapStyle?: GiftWrapStyle;
  wrapColor?: GiftWrapColor;
  wrapPattern?: GiftWrapPattern;
  openedAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}

export interface BlockedUserEntry {
  uid: string;
  username: string;
  createdAt: number;
}

export type PetFoodId =
  | 'food_kibble'
  | 'food_berry'
  | 'food_meat_jerky'
  | 'food_cookie'
  | 'food_fish'
  | 'food_aurora_nectar'
  | 'food_cake'
  | 'food_golden_truffle';

export type PetFoodCategory = 'regular' | 'snack' | 'treat' | 'special' | 'rare';

export type PetFoodEffectType =
  | 'crumb_party'
  | 'hearts'
  | 'stars'
  | 'energy_aura'
  | 'heal_glow'
  | 'rainbow_burst';

export interface PetFoodDefinition {
  id: PetFoodId;
  category: PetFoodCategory;
  name: string;
  description: string;
  emoji: string;
  price: number;
  hungerRestore: number;
  happinessBoost: number;
  energyRestore: number;
  healthBoost: number;
  friendshipPoints: number;
  starterQty: number;
  accent: string;
  effectType: PetFoodEffectType;
  effectLabel?: string;
  recommended?: boolean;
}

export const PET_FOOD_CATEGORY_LABELS: Record<'all' | PetFoodCategory, string> = {
  all: 'הכול',
  regular: 'אוכל רגיל',
  snack: 'חטיפים',
  treat: 'פינוקים',
  special: 'אוכל מיוחד',
  rare: 'נדיר',
};

export interface PetFoodItem extends PetFoodDefinition {
  quantity: number;
}

export const PET_FOOD_CATALOG: PetFoodDefinition[] = [
  {
    id: 'food_kibble',
    category: 'regular',
    name: 'קערת גרגירים מזינה',
    description: 'מנה מאוזנת ויומיומית ששומרת על החיה שבעה ובריאה.',
    emoji: '🥣',
    price: 12,
    hungerRestore: 35,
    happinessBoost: 10,
    energyRestore: 14,
    healthBoost: 8,
    friendshipPoints: 14,
    starterQty: 2,
    accent: '#B45309',
    effectType: 'crumb_party',
    recommended: true,
  },
  {
    id: 'food_berry',
    category: 'snack',
    name: 'פירות יער קסומים',
    description: 'חטיף טרי ומתוק שנותן אנרגיה מהירה וניצוץ בעיניים.',
    emoji: '🍓',
    price: 15,
    hungerRestore: 28,
    happinessBoost: 14,
    energyRestore: 18,
    healthBoost: 6,
    friendshipPoints: 18,
    starterQty: 3,
    accent: '#F43F5E',
    effectType: 'hearts',
    recommended: true,
  },
  {
    id: 'food_meat_jerky',
    category: 'snack',
    name: 'חטיף אנרגיה פריך',
    description: 'מעלה אנרגיה ומצב רוח לפני סיבוב משחקים סוער!',
    emoji: '🍖',
    price: 22,
    hungerRestore: 34,
    happinessBoost: 18,
    energyRestore: 32,
    healthBoost: 5,
    friendshipPoints: 22,
    starterQty: 0,
    accent: '#EA580C',
    effectType: 'energy_aura',
    effectLabel: 'פרץ אנרגיה',
  },
  {
    id: 'food_cookie',
    category: 'treat',
    name: 'עוגיית כוכבים',
    description: 'אפויה באהבה עם אבקת כוכבים — החיות עפות עליה!',
    emoji: '🍪',
    price: 25,
    hungerRestore: 45,
    happinessBoost: 24,
    energyRestore: 20,
    healthBoost: 8,
    friendshipPoints: 28,
    starterQty: 2,
    accent: '#D97706',
    effectType: 'stars',
    effectLabel: 'מטר כוכבים',
    recommended: true,
  },
  {
    id: 'food_fish',
    category: 'special',
    name: 'דגיג קריסטל',
    description: 'מעדן קפוא ומנצנץ מהים הצפוני שמרענן ומחזק.',
    emoji: '🐟',
    price: 35,
    hungerRestore: 60,
    happinessBoost: 30,
    energyRestore: 26,
    healthBoost: 16,
    friendshipPoints: 36,
    starterQty: 1,
    accent: '#0284C7',
    effectType: 'heal_glow',
    effectLabel: 'זוהר מרענן',
  },
  {
    id: 'food_aurora_nectar',
    category: 'special',
    name: 'צוף האורורה',
    description: 'שיקוי פירות זוהר שמרפא עייפות וממלא את הבריאות והאנרגיה.',
    emoji: '🧪',
    price: 45,
    hungerRestore: 50,
    happinessBoost: 34,
    energyRestore: 55,
    healthBoost: 38,
    friendshipPoints: 40,
    starterQty: 0,
    accent: '#06B6D4',
    effectType: 'energy_aura',
    effectLabel: 'הילת מרפא',
  },
  {
    id: 'food_cake',
    category: 'treat',
    name: 'עוגת חגיגה מלכותית',
    description: 'ארוחת חלומות שממלאת שובע ל-100% ומקפיצה מצב רוח!',
    emoji: '🎂',
    price: 60,
    hungerRestore: 100,
    happinessBoost: 45,
    energyRestore: 40,
    healthBoost: 24,
    friendshipPoints: 55,
    starterQty: 0,
    accent: '#9333EA',
    effectType: 'rainbow_burst',
    effectLabel: 'חגיגת לבבות',
  },
  {
    id: 'food_golden_truffle',
    category: 'rare',
    name: 'כמהין הזהב הנדירות',
    description: 'אוצר קולינרי נדיר שממלא את כל המדדים ומעניק קפיצת חברות אדירה!',
    emoji: '✨',
    price: 85,
    hungerRestore: 100,
    happinessBoost: 60,
    energyRestore: 100,
    healthBoost: 50,
    friendshipPoints: 80,
    starterQty: 0,
    accent: '#CA8A04',
    effectType: 'rainbow_burst',
    effectLabel: 'אפקט זהב מלכותי',
  },
];

export type PetToyId = 'ball' | 'feather' | 'rope' | 'frisbee';

export type PetMoodState = 'ecstatic' | 'happy' | 'hungry' | 'sleepy' | 'normal';

export interface CardTrade {
  id: string;
  participantIds: string[];
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  offerCardId: string;
  offerCardName: string;
  offerRarity: Rarity;
  requestCardId: string;
  requestCardName: string;
  requestRarity: Rarity;
  status: 'pending' | 'accepted' | 'rejected' | 'reclaimed' | 'completed';
  message?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  senderUid: string;
  type:
    | 'friend_request'
    | 'friend_accepted'
    | 'gift'
    | 'trade'
    | 'trade_accepted'
    | 'battle_challenge'
    | 'activity_invite'
    | 'system';
  title: string;
  body: string;
  read: boolean;
  refId?: string;
  createdAt?: number;
}

export interface BattleMission {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
  dateKey: string;
}

export interface BattleChallenge {
  id: string;
  challengerUid: string;
  challengerUsername: string;
  targetUid: string;
  targetUsername: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  battleId?: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface BattlePlayerSummary {
  uid: string;
  username: string;
  level: number;
  rating: number;
  winsCount: number;
  lossesCount: number;
  avatarKey: string;
  skinKey: string;
  backgroundKey: string;
  decorationKey: string;
  effectKey: string;
  avatarColor?: string;
  avatarHat?: string;
  avatarOutfit?: string;
  avatarShirt?: string;
  avatarPants?: string;
  avatarShoes?: string;
  avatarGlasses?: string;
  avatarCostume?: string;
  avatarAccessory?: string;
  avatarSpecies?: string;
  avatarEyeColor?: string;
  avatarEyes?: string;
  avatarExpression?: string;
  totalCards: number;
  uniqueCards: number;
  beltId?: import('./game/cardJitsu/rules').CardJitsuBeltId;
  isNinja?: boolean;
  title?: string;
  imageSrc?: string;
}

export interface BattleRoundResult {
  round: number;
  myCard: CatalogCard & { color?: import('./game/cardJitsu/rules').CardJitsuColor };
  oppCard: CatalogCard & { color?: import('./game/cardJitsu/rules').CardJitsuColor };
  myEffectivePower: number;
  oppEffectivePower: number;
  winner: 'me' | 'opp' | 'draw';
  reason: string;
  myScoreAfter: number;
  oppScoreAfter: number;
  winningCondition?: import('./game/cardJitsu/rules').CardJitsuWinCondition | null;
  winningCards?: import('./game/cardJitsu/rules').CardJitsuWonCard[];
}

export interface BattleSettlement {
  winnerUid: string | null;
  isDraw: boolean;
  didWin: boolean;
  forfeitByUid?: string | null;
  winCondition?: import('./game/cardJitsu/rules').CardJitsuWinCondition | null;
  winningCards?: import('./game/cardJitsu/rules').CardJitsuWonCard[];
  coinsEarned: number;
  xpEarned: number;
  beltPointsEarned?: number;
  ratingDelta: number;
  newRating: number;
  newLevel: number;
  leveledUp: boolean;
  levelUpBonusCoins: number;
  streakBonus: number;
  previousBeltId?: import('./game/cardJitsu/rules').CardJitsuBeltId;
  newBeltId?: import('./game/cardJitsu/rules').CardJitsuBeltId;
  beltPromoted?: boolean;
  ninjaUnlocked?: boolean;
  newAchievements?: string[];
  dojoProgress?: import('./game/cardJitsu/rules').DojoProgressData;
}

export interface ActiveBattleSnapshot {
  battleId: string;
  mode: 'ranked' | 'friend' | 'mat' | 'practice' | 'sensei';
  status: 'selecting' | 'revealing' | 'finished';
  round: number;
  targetWins: number;
  myScore: number;
  oppScore: number;
  myWonCards?: import('./game/cardJitsu/rules').CardJitsuWonCard[];
  oppWonCards?: import('./game/cardJitsu/rules').CardJitsuWonCard[];
  isBotOpponent?: boolean;
  isSenseiOpponent?: boolean;
  turnDeadlineMs: number;
  myHand: Array<CatalogCard & { color?: import('./game/cardJitsu/rules').CardJitsuColor }>;
  deckRemaining: number;
  mySelectedCardId: string | null;
  oppLockedIn: boolean;
  opponent: BattlePlayerSummary;
  me: BattlePlayerSummary;
  opponentConnected: boolean;
  lastRound: BattleRoundResult | null;
  history: BattleRoundResult[];
  settlement: BattleSettlement | null;
}

export interface BattleHistoryItem {
  id: string;
  mode: 'ranked' | 'friend';
  opponentUid: string;
  opponentUsername: string;
  myScore: number;
  oppScore: number;
  result: 'win' | 'loss' | 'draw';
  createdAt: number;
  finishedAt?: number | null;
}

export interface LeaderboardEntry {
  rank: number;
  uid: string;
  username: string;
  avatarKey: string;
  decorationKey: string;
  level: number;
  xp: number;
  rating: number;
  winsCount: number;
  lossesCount: number;
  drawsCount: number;
  bestWinStreak: number;
  uniqueCards: number;
  totalCards: number;
  isFriend: boolean;
  online: boolean;
}

export type PetMoveStyle = 'hop' | 'flutter' | 'wobble';
export type PetRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythical';

export const PET_RARITY_ORDER: PetRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythical',
];

export const PET_RARITY_LABELS: Record<PetRarity, string> = {
  common: 'נפוץ',
  uncommon: 'לא נפוץ',
  rare: 'נדיר',
  epic: 'אפי',
  legendary: 'אגדי',
  mythical: 'מיתי',
};

export const PET_RARITY_META: Record<
  PetRarity,
  { label: string; text: string; bg: string; border: string; bar: string }
> = {
  common: {
    label: 'נפוץ',
    text: 'text-[#57534E]',
    bg: 'bg-[#F5F5F4]',
    border: 'border-[#A8A29E]',
    bar: 'from-[#78716C] to-[#A8A29E]',
  },
  uncommon: {
    label: 'לא נפוץ',
    text: 'text-[#15803D]',
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#4ADE80]',
    bar: 'from-[#16A34A] to-[#4ADE80]',
  },
  rare: {
    label: 'נדיר',
    text: 'text-[#0369A1]',
    bg: 'bg-[#F0F9FF]',
    border: 'border-[#38BDF8]',
    bar: 'from-[#0284C7] to-[#38BDF8]',
  },
  epic: {
    label: 'אפי',
    text: 'text-[#6D28D9]',
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#A78BFA]',
    bar: 'from-[#7C3AED] to-[#A78BFA]',
  },
  legendary: {
    label: 'אגדי',
    text: 'text-[#B45309]',
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#F59E0B]',
    bar: 'from-[#D97706] to-[#FBBF24]',
  },
  mythical: {
    label: 'מיתי',
    text: 'text-[#BE185D]',
    bg: 'bg-[#FDF2F8]',
    border: 'border-[#EC4899]',
    bar: 'from-[#BE185D] via-[#9333EA] to-[#F59E0B]',
  },
};

export interface PetFriendshipConfig {
  feedPoints: number;
  playPoints: number;
  interactPoints: number;
  walkPoints: number;
  timePoints: number;
  playCooldownSec: number;
  interactCooldownSec: number;
  walkCooldownSec: number;
  timeCooldownSec: number;
  dailyCapPerPet: number;
}

export const DEFAULT_PET_FRIENDSHIP_CONFIG: PetFriendshipConfig = {
  feedPoints: 25,
  playPoints: 20,
  interactPoints: 12,
  walkPoints: 8,
  timePoints: 5,
  playCooldownSec: 0,
  interactCooldownSec: 0,
  walkCooldownSec: 45,
  timeCooldownSec: 120,
  dailyCapPerPet: 180,
};

export const PET_FEED_COST_COINS = 20;
export const PET_FEED_COOLDOWN_MS = 0;

export interface CatalogPet {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  rarity: PetRarity;
  moveStyle: PetMoveStyle;
  allowDuplicates: boolean;
  active: boolean;
  baseStatPower?: number;
  baseStatCharm?: number;
  baseStatEnergy?: number;
  friendshipXpPerLevel?: number;
  friendshipMaxLevel?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface UserPet {
  id: string;
  userId: string;
  petId: string;
  speciesName: string;
  description: string;
  imageUrl: string;
  rarity: PetRarity;
  moveStyle: PetMoveStyle;
  customName: string;
  status: 'following' | 'home';
  hunger: number;
  happiness: number;
  energy?: number;
  health?: number;
  moodState?: PetMoodState;
  lastFedAt: number | null;
  lastEnergyAt?: number | null;
  lastRestAt?: number | null;
  feedCount: number;
  friendshipPoints: number;
  friendshipLevel: number;
  friendshipXpPerLevel: number;
  friendshipMaxLevel: number;
  friendshipXpInLevel: number;
  friendshipXpForNext: number;
  lastPlayAt: number | null;
  lastInteractAt: number | null;
  lastWalkCreditAt: number | null;
  playCount: number;
  interactCount: number;
  timeTogetherMs: number;
  dailyFriendshipPoints: number;
  homeX: number;
  homeY: number;
  acquiredAt: number;
  updatedAt: number;
}

export interface ActivePetPresence {
  instanceId: string;
  petId: string;
  name: string;
  speciesName: string;
  imageUrl: string;
  rarity: PetRarity;
  moveStyle: PetMoveStyle;
  happiness: number;
  hunger: number;
  energy?: number;
  health?: number;
  moodState?: PetMoodState;
  lastFedAt: number | null;
  friendshipLevel?: number;
}

export interface PlacedHomeItem {
  uid: string;
  itemId: string;
  x: number;
  y: number;
}

export interface WorldPlayerPresence {
  uid: string;
  username: string;
  roomId: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  level: number;
  rating: number;
  coins?: number;
  avatarColor: string;
  avatarHat: string;
  avatarOutfit: string;
  avatarShirt?: string;
  avatarPants?: string;
  avatarShoes?: string;
  avatarGlasses?: string;
  avatarCostume?: string;
  avatarAccessory: string;
  avatarSpecies?: string;
  avatarEyeColor?: string;
  avatarEyes?: string;
  avatarExpression?: string;
  personalClothingTransforms?: Record<string, ClothingTransform>;
  activePet?: ActivePetPresence | null;
  chatText?: string;
  chatAt?: number;
  emote?: string;
  emoteAt?: number;
  emoteSeq?: number;
  emoteDurationMs?: number;
}

export interface AvatarAppearancePatch {
  species?: string;
  color?: string;
  eyeColor?: string;
  eyes?: string;
  expression?: string;
  hat?: string;
  outfit?: string;
  shirt?: string;
  pants?: string;
  shoes?: string;
  glasses?: string;
  costume?: string;
  accessory?: string;
}

export interface SavedOutfit {
  id: string;
  name: string;
  data: AvatarAppearancePatch;
  createdAt: number;
  updatedAt: number;
}

export interface SecretChallengeStatus {
  itemId: string;
  unlocked: boolean;
  canClaim: boolean;
  progressLabel: string;
  progressCurrent: number;
  progressTarget: number;
  method: 'riddle' | 'quest' | 'world_object' | 'challenge' | 'achievement';
  hint: string;
}

export interface PublicRiddleInfo {
  itemId: string;
  title: string;
  clues: string[];
  solved: boolean;
  rewardXp: number;
}

export interface FashionCatalogResponse {
  rotation: {
    rotationId: string;
    rotationIndex: number;
    nextRotationAt: number;
    serverNow: number;
    rotatingItemIds: string[];
  };
  events: Array<{
    id: string;
    name: string;
    subtitle: string;
    themeColor: string;
    badgeText: string;
    isActiveNow: boolean;
    startsLabel: string;
    endsLabel: string;
  }>;
  secrets: SecretChallengeStatus[];
  riddles: PublicRiddleInfo[];
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  accent: string;
  icon: 'crown' | 'sparkles' | 'trophy' | 'compass' | 'layers' | 'shirt';
}

export interface DirectMessage {
  id: string;
  senderUid: string;
  recipientUid: string;
  body: string;
  read: boolean;
  createdAt: number;
}

export interface FullGameState {
  user: UserPrivate;
  profile: PublicProfile;
  userCards: Record<string, UserCardEntry>;
  transactions: TransactionRecord[];
  friendships: Friendship[];
  friendProfiles: Record<string, PublicProfile>;
  gifts: CardGift[];
  trades: CardTrade[];
  notifications: NotificationItem[];
  missions: BattleMission[];
  battleHistory: BattleHistoryItem[];
  challenges: BattleChallenge[];
  ownedCosmetics: string[];
  ownedCosmeticQuantities?: Record<string, number>;
  seenCosmetics?: string[];
  savedOutfits?: SavedOutfit[];
  userPets?: UserPet[];
  homeItems: PlacedHomeItem[];
  unreadMessagesCount: number;
  islandClaims: Record<string, number>;
  discoveredSecrets: string[];
  claimedSpecialMissions: string[];
  friendLocations?: Record<string, string>;
  blockedUsers?: BlockedUserEntry[];
  petFoodInventory?: PetFoodItem[];
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'נפוץ',
  rare: 'נדיר',
  epic: 'אפי',
  legendary: 'אגדי',
};

export const ELEMENT_LABELS: Record<CardElement, string> = {
  fire: 'אש',
  water: 'מים',
  snow: 'שלג',
};

export const ELEMENT_BEATS: Record<CardElement, CardElement> = {
  fire: 'snow',
  snow: 'water',
  water: 'fire',
};

export function xpForLevel(level: number): number {
  return Math.max(150, level * 150);
}
