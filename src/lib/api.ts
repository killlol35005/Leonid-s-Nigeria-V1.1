import type {
  ClothingTransform,
  CosmeticItem,
  CosmeticOverrideRecord,
} from '../data/worldCatalog';
import type {
  AchievementItem,
  AdminCurrencyLog,
  AvatarAppearancePatch,
  CatalogCard,
  CatalogPack,
  CatalogPet,
  DirectMessage,
  FashionCatalogResponse,
  FullGameState,
  GiftWrapOptions,
  LeaderboardEntry,
  PetFoodDefinition,
  PetFriendshipConfig,
  PlacedHomeItem,
  PublicProfile,
  UserPet,
  UserPrivate,
} from '../types';
import type { CatalogLayoutsConfig } from './catalogLayouts';
import type { ItemCategoryDef } from './itemCategories';

export type UploadCategory = 'clothing' | 'cards' | 'packs' | 'items' | 'pets' | 'other';

export class ApiError extends Error {
  status: number;
  outOfFood?: boolean;
  data?: Record<string, unknown>;
  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.outOfFood = Boolean(data?.outOfFood);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GAMEZONE',
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      'החיבור לשרת נקטע או שהבקשה הייתה גדולה מדי. הטיוטה שלך שמורה — ניתן לנסות שוב.',
      0,
    );
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; outOfFood?: boolean } & T;
  if (!res.ok) {
    const fallbackError =
      res.status === 413
        ? 'גודל הבקשה גדול מדי עבור השרת. נסה להקטין תמונות (עד 4MB לתמונה) ולשמור שוב.'
        : 'אירעה שגיאה בתקשורת עם השרת.';
    throw new ApiError(
      data.error || fallbackError,
      res.status,
      data as Record<string, unknown>,
    );
  }
  return data;
}

export const api = {
  // Auth
  me: () => request<{ authenticated: boolean; state: FullGameState | null }>('/api/auth/me'),
  register: (username: string, password: string, confirmPassword: string) =>
    request<{ state: FullGameState; recoveryCode: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, confirmPassword }),
    }),
  login: (username: string, password: string) =>
    request<{ state: FullGameState }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  recover: (username: string, recoveryCode: string, newPassword: string, confirmPassword: string) =>
    request<{ state: FullGameState; recoveryCode: string }>('/api/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ username, recoveryCode, newPassword, confirmPassword }),
    }),

  // Catalog & State
  catalog: () =>
    request<{
      cards: CatalogCard[];
      packs: CatalogPack[];
      pets?: CatalogPet[];
      clothingTransforms?: Record<string, ClothingTransform>;
      clothingMonsterTransforms?: Record<string, ClothingTransform>;
      cosmeticOverrides?: CosmeticOverrideRecord[];
      deletedCosmeticIds?: string[];
      catalogLayouts?: CatalogLayoutsConfig;
      itemCategories?: ItemCategoryDef[];
    }>('/api/catalog'),
  clothingTransforms: () =>
    request<{
      transforms: Record<string, ClothingTransform>;
      monsterTransforms?: Record<string, ClothingTransform>;
    }>('/api/clothing-transforms'),
  state: () => request<{ state: FullGameState }>('/api/state'),

  // Economy & Packs
  claimDaily: () =>
    request<{ amount: number; streak: number; state: FullGameState }>('/api/daily/claim', { method: 'POST' }),
  openPack: (packId: string, requestId?: string) =>
    request<{ cards: CatalogCard[]; state: FullGameState }>('/api/packs/open', {
      method: 'POST',
      body: JSON.stringify({ packId, requestId }),
    }),

  // Missions, Leaderboard & Player Collections
  claimMission: (missionId: string) =>
    request<{ rewardCoins: number; rewardXp: number; levelUpBonus: number; newLevel: number; state: FullGameState }>(
      '/api/missions/claim',
      {
        method: 'POST',
        body: JSON.stringify({ missionId }),
      },
    ),
  leaderboard: () => request<{ entries: LeaderboardEntry[] }>('/api/leaderboard'),
  playerCollection: (uid: string) =>
    request<{
      profile: PublicProfile;
      ownedCounts: Record<string, number>;
      online: boolean;
      ownedCosmeticsCount?: number;
      discoveredSecretsCount?: number;
      dojoInfo?: {
        beltId: import('../game/cardJitsu/rules').CardJitsuBeltId;
        isNinja: boolean;
        dojoWins: number;
      };
      achievements?: AchievementItem[];
    }>(`/api/players/${encodeURIComponent(uid)}/collection`),

  // Friend Battle Challenges
  sendChallenge: (targetUid: string) =>
    request<{ challengeId: string; state: FullGameState }>('/api/challenges/send', {
      method: 'POST',
      body: JSON.stringify({ targetUid }),
    }),
  respondChallenge: (challengeId: string, accept: boolean) =>
    request<{ accepted: boolean; battleId?: string; state: FullGameState }>('/api/challenges/respond', {
      method: 'POST',
      body: JSON.stringify({ challengeId, accept }),
    }),

  // Virtual World: Avatar, Cosmetics, Homes, Adventure Island & Private Messages
  buyCosmetic: (itemId: string) =>
    request<{ state: FullGameState; quantity?: number }>('/api/cosmetics/buy', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),
  giftFurniture: (itemId: string, recipientUid: string) =>
    request<{ ok: boolean; state: FullGameState }>('/api/furniture/gift', {
      method: 'POST',
      body: JSON.stringify({ itemId, recipientUid }),
    }),
  equipAvatar: (patch: {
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
  }) =>
    request<{ state: FullGameState }>('/api/avatar/equip', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  selectCharacter: (patch: {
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
  }) =>
    request<{ state: FullGameState }>('/api/avatar/select', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  markCosmeticsSeen: (itemIds: string[]) =>
    request<{ state: FullGameState }>('/api/avatar/seen', {
      method: 'POST',
      body: JSON.stringify({ itemIds }),
    }),
  fashionCatalog: () => request<FashionCatalogResponse>('/api/fashion/catalog'),
  createOutfit: (name: string, data: AvatarAppearancePatch) =>
    request<{ id: string; state: FullGameState }>('/api/outfits', {
      method: 'POST',
      body: JSON.stringify({ name, data }),
    }),
  updateOutfit: (id: string, name: string, data?: AvatarAppearancePatch) =>
    request<{ state: FullGameState }>(`/api/outfits/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ name, data }),
    }),
  deleteOutfit: (id: string) =>
    request<{ state: FullGameState }>(`/api/outfits/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  equipOutfit: (id: string) =>
    request<{ state: FullGameState }>(`/api/outfits/${encodeURIComponent(id)}/equip`, {
      method: 'POST',
    }),
  solveFashionRiddle: (itemId: string, answer: string) =>
    request<{ alreadyUnlocked?: boolean; unlocked?: boolean; itemId?: string; itemName: string; xpEarned?: number; state: FullGameState }>(
      '/api/fashion/secrets/solve-riddle',
      {
        method: 'POST',
        body: JSON.stringify({ itemId, answer }),
      },
    ),
  discoverSecretObject: (objectId: string) =>
    request<{ alreadyUnlocked?: boolean; unlocked?: boolean; itemId?: string; itemName: string; xpEarned?: number; state: FullGameState }>(
      '/api/fashion/secrets/discover-object',
      {
        method: 'POST',
        body: JSON.stringify({ objectId }),
      },
    ),
  claimSecretFashion: (itemId: string) =>
    request<{ alreadyUnlocked?: boolean; unlocked?: boolean; itemId?: string; itemName: string; xpEarned?: number; state: FullGameState }>(
      '/api/fashion/secrets/claim',
      {
        method: 'POST',
        body: JSON.stringify({ itemId }),
      },
    ),
  getHome: (uid: string) =>
    request<{
      ownerUid: string;
      ownerUsername: string;
      roomTheme: string;
      items: PlacedHomeItem[];
      ownerPets?: UserPet[];
      isOwner: boolean;
    }>(`/api/home/${encodeURIComponent(uid)}`),
  saveHome: (roomTheme: string, items: PlacedHomeItem[]) =>
    request<{ roomTheme: string; items: PlacedHomeItem[]; state: FullGameState }>('/api/home/save', {
      method: 'POST',
      body: JSON.stringify({ roomTheme, items }),
    }),
  claimIslandTreasure: () =>
    request<{ amount: number; xp?: number; islandName?: string; levelUpBonus?: number; state: FullGameState }>(
      '/api/island/claim',
      {
        method: 'POST',
      },
    ),
  claimIsland: (islandId: string) =>
    request<{
      amount: number;
      xp: number;
      islandName: string;
      levelUpBonus: number;
      newLevel: number;
      state: FullGameState;
    }>('/api/islands/claim', {
      method: 'POST',
      body: JSON.stringify({ islandId }),
    }),
  discoverSecret: (secretId: string) =>
    request<{
      alreadyDiscovered: boolean;
      secretName: string;
      coinsEarned: number;
      xpEarned: number;
      levelUpBonus: number;
      state: FullGameState;
    }>('/api/islands/discover', {
      method: 'POST',
      body: JSON.stringify({ secretId }),
    }),
  claimMasterExplorer: () =>
    request<{
      title: string;
      coinsEarned: number;
      xpEarned: number;
      levelUpBonus: number;
      newLevel: number;
      state: FullGameState;
    }>('/api/islands/claim-master', {
      method: 'POST',
    }),
  getMessages: (friendUid: string) =>
    request<{ messages: DirectMessage[] }>(`/api/messages/${encodeURIComponent(friendUid)}`),
  sendMessage: (recipientUid: string, body: string) =>
    request<{ message: DirectMessage }>('/api/messages/send', {
      method: 'POST',
      body: JSON.stringify({ recipientUid, body }),
    }),

  // Social
  sendFriendRequest: (username: string) =>
    request<{ username: string; autoAccepted?: boolean; message?: string; state: FullGameState }>('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }),
  respondFriendRequest: (friendshipId: string, accept: boolean) =>
    request<{ state: FullGameState }>('/api/friends/respond', {
      method: 'POST',
      body: JSON.stringify({ friendshipId, accept }),
    }),
  removeFriend: (friendshipId: string) =>
    request<{ state: FullGameState }>(`/api/friends/${encodeURIComponent(friendshipId)}`, {
      method: 'DELETE',
    }),
  updateFriendsSettings: (patch: {
    homePrivacy?: 'everyone' | 'friends' | 'private';
    allowFriendRequests?: boolean;
    allowInvites?: boolean;
  }) =>
    request<{ state: FullGameState }>('/api/friends/settings', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  inviteFriendActivity: (targetUid: string, activity: string) =>
    request<{ ok: boolean; state: FullGameState }>('/api/friends/invite', {
      method: 'POST',
      body: JSON.stringify({ targetUid, activity }),
    }),
  joinFriend: (friendUid: string) =>
    request<{ ok: boolean; roomId: string; safeRoomId: string }>('/api/friends/join', {
      method: 'POST',
      body: JSON.stringify({ friendUid }),
    }),
  blockUser: (targetUid: string) =>
    request<{ ok: boolean; state: FullGameState }>('/api/blocks/block', {
      method: 'POST',
      body: JSON.stringify({ targetUid }),
    }),
  unblockUser: (targetUid: string) =>
    request<{ ok: boolean; state: FullGameState }>('/api/blocks/unblock', {
      method: 'POST',
      body: JSON.stringify({ targetUid }),
    }),

  sendGift: (recipientUid: string, cardId: string, message: string, wrap?: Partial<GiftWrapOptions>) =>
    request<{ state: FullGameState }>('/api/gifts/send', {
      method: 'POST',
      body: JSON.stringify({ recipientUid, cardId, message, ...(wrap || {}) }),
    }),
  sendOwnedFurnitureGift: (
    recipientUid: string,
    itemId: string,
    message: string,
    wrap?: Partial<GiftWrapOptions>,
  ) =>
    request<{ state: FullGameState }>('/api/gifts/send-furniture', {
      method: 'POST',
      body: JSON.stringify({ recipientUid, itemId, message, ...(wrap || {}) }),
    }),
  respondGift: (giftId: string, action: 'accept' | 'reject' | 'reclaim') =>
    request<{ state: FullGameState }>('/api/gifts/respond', {
      method: 'POST',
      body: JSON.stringify({ giftId, action }),
    }),

  sendTrade: (recipientUid: string, offerCardId: string, requestCardId: string, message: string) =>
    request<{ state: FullGameState }>('/api/trades/send', {
      method: 'POST',
      body: JSON.stringify({ recipientUid, offerCardId, requestCardId, message }),
    }),
  respondTrade: (tradeId: string, action: 'accept' | 'reject' | 'reclaim' | 'complete') =>
    request<{ state: FullGameState }>('/api/trades/respond', {
      method: 'POST',
      body: JSON.stringify({ tradeId, action }),
    }),

  markNotificationRead: (id: string) =>
    request<{ state: FullGameState }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ id }),
    }),
  deleteNotification: (id: string) =>
    request<{ state: FullGameState }>(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin
  adminStatus: () => request<{ configured: boolean; isAdmin: boolean }>('/api/admin/status'),
  adminSetup: (passcode: string) =>
    request<{ isAdmin: boolean; state: FullGameState }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  adminUnlock: (passcode: string) =>
    request<{ isAdmin: boolean; state: FullGameState }>('/api/admin/unlock', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  // Admin: Users & Currency
  adminUsers: (q?: string) =>
    request<{ users: UserPrivate[] }>(
      q && q.trim() ? `/api/admin/users?q=${encodeURIComponent(q.trim())}` : '/api/admin/users',
    ),
  adminAdjustCurrency: (
    uid: string,
    payload: { mode: 'add' | 'remove' | 'set'; amount: number; reason: string },
  ) =>
    request<{
      ok: boolean;
      log: AdminCurrencyLog;
      newBalance: number;
      selfState?: FullGameState;
    }>(`/api/admin/users/${encodeURIComponent(uid)}/currency`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminCurrencyLogs: (targetUid?: string) =>
    request<{ logs: AdminCurrencyLog[] }>(
      targetUid
        ? `/api/admin/currency-logs?targetUid=${encodeURIComponent(targetUid)}`
        : '/api/admin/currency-logs',
    ),
  adminGetUserDojoBelt: (uid: string) =>
    request<{
      uid: string;
      username: string;
      progress: import('../game/cardJitsu/rules').DojoProgressData;
    }>(`/api/admin/users/${encodeURIComponent(uid)}/dojo-belt`),
  adminSetUserDojoBelt: (
    uid: string,
    beltId: import('../game/cardJitsu/rules').CardJitsuBeltId,
  ) =>
    request<{
      ok: boolean;
      uid: string;
      username: string;
      previousBeltId: import('../game/cardJitsu/rules').CardJitsuBeltId;
      beltId: import('../game/cardJitsu/rules').CardJitsuBeltId;
      progress: import('../game/cardJitsu/rules').DojoProgressData;
    }>(`/api/admin/users/${encodeURIComponent(uid)}/dojo-belt`, {
      method: 'POST',
      body: JSON.stringify({ beltId }),
    }),

  // Admin: Image Uploads
  adminUploadImage: (dataUrl: string, category: UploadCategory = 'other', nameHint?: string) =>
    request<{
      filename: string;
      category: UploadCategory;
      url: string;
      relativePath: string;
      mimeType: string;
      byteSize: number;
    }>('/api/admin/uploads', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, category, nameHint }),
    }),
  adminDeleteProjectUpload: (category: UploadCategory, filename: string) =>
    request<{ ok: boolean; category: UploadCategory; filename: string }>(
      `/api/admin/uploads/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`,
      { method: 'DELETE' },
    ),
  adminDeleteUpload: (filename: string) =>
    request<{ ok: boolean; filename: string }>(
      `/api/admin/uploads/${encodeURIComponent(filename)}`,
      { method: 'DELETE' },
    ),

  // Admin: Dynamic Item Categories
  adminCategories: () =>
    request<{ categories: ItemCategoryDef[] }>('/api/admin/categories'),
  adminCreateCategory: (payload: { label: string; icon: string; parentTab: string }) =>
    request<{ category: ItemCategoryDef; categories: ItemCategoryDef[] }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCategory: (id: string, payload: { label?: string; icon?: string; parentTab?: string }) =>
    request<{ category: ItemCategoryDef; categories: ItemCategoryDef[] }>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    ),
  adminReorderCategories: (orderedIds: string[], parentTab?: string) =>
    request<{ categories: ItemCategoryDef[] }>('/api/admin/categories/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds, parentTab }),
    }),
  adminMoveCategory: (
    id: string,
    payload: { targetTab: string; position?: number | 'start' | 'end' | 'preserve' },
  ) =>
    request<{
      ok: boolean;
      category: ItemCategoryDef;
      categories: ItemCategoryDef[];
      fromTab: string;
      toTab: string;
      newPosition: number;
      movedItemCount: number;
    }>(`/api/admin/categories/${encodeURIComponent(id)}/move`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteCategory: (id: string, moveToCategoryId?: string) =>
    request<{
      ok: boolean;
      deletedId: string;
      movedCount: number;
      moveToCategoryId: string | null;
      categories: ItemCategoryDef[];
      cosmeticOverrides: CosmeticOverrideRecord[];
    }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify(moveToCategoryId ? { moveToCategoryId } : {}),
    }),

  // Admin: Items (Cosmetics / Clothing / Monsters)
  adminItems: () =>
    request<{ items: Array<CosmeticItem & { isBuiltIn: boolean; ownerCount: number }> }>(
      '/api/admin/items',
    ),
  adminItemUsage: (itemId: string) =>
    request<{ ownerCount: number; equippedCount: number; isBuiltIn: boolean }>(
      `/api/admin/items/${encodeURIComponent(itemId)}/usage`,
    ),
  adminSaveItem: (item: Record<string, unknown>) =>
    request<{ item: CosmeticItem; cosmeticOverrides: CosmeticOverrideRecord[] }>(
      '/api/admin/items',
      {
        method: 'POST',
        body: JSON.stringify(item),
      },
    ),
  adminArchiveItem: (itemId: string, archived: boolean) =>
    request<{
      ok: boolean;
      itemId: string;
      archived: boolean;
      cosmeticOverrides: CosmeticOverrideRecord[];
    }>(`/api/admin/items/${encodeURIComponent(itemId)}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
    }),
  adminDeleteItem: (itemId: string, mode: 'archive' | 'delete' = 'archive') =>
    request<{
      ok: boolean;
      action: 'archived' | 'deleted';
      itemId: string;
      cosmeticOverrides: CosmeticOverrideRecord[];
    }>(`/api/admin/items/${encodeURIComponent(itemId)}?mode=${mode}`, {
      method: 'DELETE',
    }),

  // Admin: Cards / Packs
  adminSaveCard: (card: Record<string, unknown>) =>
    request<{
      catalog: { cards: CatalogCard[]; packs: CatalogPack[] };
    }>('/api/admin/cards', {
      method: 'POST',
      body: JSON.stringify(card),
    }),
  adminDeleteCard: (id: string) =>
    request<{
      ok: boolean;
      action: 'archived' | 'deleted';
      ownerCount: number;
      catalog: { cards: CatalogCard[]; packs: CatalogPack[] };
    }>(`/api/admin/cards/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminSavePack: (pack: Record<string, unknown>) =>
    request<{
      catalog: { cards: CatalogCard[]; packs: CatalogPack[] };
    }>('/api/admin/packs', {
      method: 'POST',
      body: JSON.stringify(pack),
    }),
  adminDeletePack: (id: string, mode: 'archive' | 'delete' = 'archive') =>
    request<{
      ok: boolean;
      action: 'archived' | 'deleted';
      catalog: { cards: CatalogCard[]; packs: CatalogPack[] };
    }>(`/api/admin/packs/${encodeURIComponent(id)}?mode=${mode}`, { method: 'DELETE' }),

  // Admin: Clothing Transforms (Global + Monster-Specific)
  adminSaveClothingTransform: (transform: ClothingTransform) =>
    request<{ transform: ClothingTransform }>(
      `/api/admin/clothing-transforms/${encodeURIComponent(transform.itemId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(transform),
      },
    ),
  adminResetClothingTransform: (itemId: string) =>
    request<{ ok: boolean; itemId: string }>(
      `/api/admin/clothing-transforms/${encodeURIComponent(itemId)}`,
      {
        method: 'DELETE',
      },
    ),
  adminSaveMonsterClothingTransform: (speciesId: string, transform: ClothingTransform) =>
    request<{ transform: ClothingTransform }>(
      `/api/admin/clothing-transforms/${encodeURIComponent(transform.itemId)}/monsters/${encodeURIComponent(speciesId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(transform),
      },
    ),
  adminResetMonsterClothingTransform: (itemId: string, speciesId: string) =>
    request<{ ok: boolean; itemId: string; speciesId: string }>(
      `/api/admin/clothing-transforms/${encodeURIComponent(itemId)}/monsters/${encodeURIComponent(speciesId)}`,
      {
        method: 'DELETE',
      },
    ),
  adminSetClothingPermission: (itemId: string, allowPersonalEdit: boolean) =>
    request<{ ok: boolean; itemId: string; allowPersonalEdit: boolean }>(
      `/api/admin/clothing-permissions/${encodeURIComponent(itemId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ allowPersonalEdit }),
      },
    ),

  // Player Personal Clothing Adjustments (owned items only, server-enforced)
  getMyClothingTransforms: () =>
    request<{ transforms: Record<string, ClothingTransform>; permissions: Record<string, boolean> }>(
      '/api/me/clothing-transforms',
    ),
  saveMyClothingTransform: (transform: ClothingTransform) =>
    request<{ transform: ClothingTransform }>(
      `/api/me/clothing-transforms/${encodeURIComponent(transform.itemId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(transform),
      },
    ),
  resetMyClothingTransform: (itemId: string) =>
    request<{ ok: boolean; itemId: string }>(
      `/api/me/clothing-transforms/${encodeURIComponent(itemId)}`,
      {
        method: 'DELETE',
      },
    ),

  // Pets (Player)
  petsCatalog: () => request<{ pets: CatalogPet[] }>('/api/pets/catalog'),
  buyPet: (petId: string, customName?: string, activateNow?: boolean) =>
    request<{ pet: UserPet; state: FullGameState }>('/api/pets/buy', {
      method: 'POST',
      body: JSON.stringify({ petId, customName, activateNow }),
    }),
  activatePet: (instanceId: string) =>
    request<{ pet: UserPet; state: FullGameState }>(
      `/api/pets/${encodeURIComponent(instanceId)}/activate`,
      { method: 'POST' },
    ),
  sendPetHome: (instanceId: string) =>
    request<{ pet: UserPet; state: FullGameState }>(
      `/api/pets/${encodeURIComponent(instanceId)}/send-home`,
      { method: 'POST' },
    ),
  renamePet: (instanceId: string, customName: string) =>
    request<{ pet: UserPet; state: FullGameState }>(
      `/api/pets/${encodeURIComponent(instanceId)}/rename`,
      {
        method: 'POST',
        body: JSON.stringify({ customName }),
      },
    ),
  buyPetFood: (foodId: string, quantity = 1) =>
    request<{ ok: boolean; foodId?: string; quantity?: number; totalCost?: number; state: FullGameState }>('/api/pets/food/buy', {
      method: 'POST',
      body: JSON.stringify({ foodId, quantity }),
    }),
  feedPet: (instanceId: string, foodId?: string) =>
    request<{
      pet: UserPet;
      cost: number;
      foodUsed?: PetFoodDefinition;
      friendship?: { awarded: number; dailyCapped: boolean; leveledUp: boolean; newLevel: number };
      state: FullGameState;
    }>(`/api/pets/${encodeURIComponent(instanceId)}/feed`, {
      method: 'POST',
      body: JSON.stringify(foodId ? { foodId } : {}),
    }),
  playPet: (instanceId: string, opts?: { toyId?: string; score?: number }) =>
    request<{
      pet: UserPet;
      toyId?: string;
      bonusPoints?: number;
      friendship?: { awarded: number; dailyCapped: boolean; leveledUp: boolean; newLevel: number };
      cooldownSec: number;
      state: FullGameState;
    }>(`/api/pets/${encodeURIComponent(instanceId)}/play`, {
      method: 'POST',
      body: JSON.stringify(opts || {}),
    }),
  interactPet: (instanceId: string) =>
    request<{
      pet: UserPet;
      friendship?: { awarded: number; dailyCapped: boolean; leveledUp: boolean; newLevel: number };
      cooldownSec: number;
      state: FullGameState;
    }>(`/api/pets/${encodeURIComponent(instanceId)}/interact`, { method: 'POST' }),
  restPet: (instanceId: string) =>
    request<{
      pet: UserPet;
      energyRestored: number;
      healthRestored: number;
      state: FullGameState;
    }>(`/api/pets/${encodeURIComponent(instanceId)}/rest`, { method: 'POST' }),

  // Admin: Pets
  adminPets: () =>
    request<{ pets: Array<CatalogPet & { ownerCount: number }> }>('/api/admin/pets'),
  adminPetFriendshipConfig: () =>
    request<{ config: PetFriendshipConfig }>('/api/admin/pet-friendship-config'),
  adminSavePetFriendshipConfig: (config: Partial<PetFriendshipConfig>) =>
    request<{ config: PetFriendshipConfig }>('/api/admin/pet-friendship-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),
  adminPetAssets: () =>
    request<{
      assets: Array<{
        url: string;
        filename: string;
        source: 'pets' | 'aistudio';
        usedByPetNames: string[];
      }>;
    }>('/api/admin/pet-assets'),
  adminSavePet: (pet: Record<string, unknown>) =>
    request<{
      pet: CatalogPet & { ownerCount: number };
      pets: Array<CatalogPet & { ownerCount: number }>;
      catalog: { pets?: CatalogPet[] };
    }>('/api/admin/pets', {
      method: 'POST',
      body: JSON.stringify(pet),
    }),
  adminSetPetActive: (id: string, active: boolean) =>
    request<{
      ok: boolean;
      id: string;
      active: boolean;
      pets: Array<CatalogPet & { ownerCount: number }>;
      catalog: { pets?: CatalogPet[] };
    }>(`/api/admin/pets/${encodeURIComponent(id)}/active`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
  adminDeletePet: (id: string) =>
    request<{
      ok: boolean;
      action: 'archived' | 'deleted';
      id: string;
      ownerCount: number;
      pets: Array<CatalogPet & { ownerCount: number }>;
      catalog: { pets?: CatalogPet[] };
    }>(`/api/admin/pets/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Admin: Unified Draft System, Atomic Commit & GitHub Export Package
  adminDraftBootstrap: () =>
    request<{
      loadedAt: number;
      cards: Array<CatalogCard & { ownerCount?: number }>;
      packs: CatalogPack[];
      pets: Array<CatalogPet & { ownerCount: number }>;
      petFriendshipConfig: PetFriendshipConfig;
      items: Array<CosmeticItem & { isBuiltIn: boolean; ownerCount: number; equippedCount: number }>;
      cosmeticOverrides: CosmeticOverrideRecord[];
      clothingTransforms: Record<string, ClothingTransform>;
      clothingMonsterTransforms: Record<string, ClothingTransform>;
      clothingPermissions: Record<string, boolean>;
      deletedCosmeticIds?: string[];
      permanentlyDeletedItems?: Array<{ type: 'item' | 'card' | 'pack' | 'pet'; id: string; deletedAt: number }>;
      catalogLayouts?: CatalogLayoutsConfig;
      itemCategories?: ItemCategoryDef[];
      users: UserPrivate[];
    }>('/api/admin/draft-bootstrap'),
  adminCommitDraft: (payload: Record<string, unknown>) =>
    request<{
      ok: boolean;
      committedAt: number;
      summary: Record<string, number | boolean>;
      catalog: {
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
      cosmeticOverrides: CosmeticOverrideRecord[];
      uploadedFiles: Array<{
        filename: string;
        category: UploadCategory;
        url: string;
        relativePath: string;
        mimeType: string;
        byteSize: number;
      }>;
      removedImagesCount?: number;
      snapshotSynced?: boolean;
      snapshotPath?: string;
      snapshotHash?: string;
      manifestPath?: string;
      pendingSyncChanges?: number;
      recordedChangeCount?: number;
      inSyncWithProjectFiles?: boolean;
      selfState?: FullGameState | null;
    }>('/api/admin/commit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminChangeManifest: (params?: {
    pendingOnly?: boolean;
    category?: string;
    operation?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.pendingOnly) qs.set('pendingOnly', '1');
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.operation && params.operation !== 'all') qs.set('operation', params.operation);
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return request<{
      manifest: {
        schemaVersion: number;
        updatedAt: string;
        aiSyncCommand: string;
        baseProjectSnapshotPath: string;
        baseProjectSnapshotHash: string | null;
        authoritativeSnapshotPath: string;
        authoritativeSnapshotHash: string;
        inSyncWithProjectFiles: boolean;
        summary: {
          totalRecordedChanges: number;
          pendingChanges: number;
          syncedChanges: number;
          pendingByCategory: Record<string, number>;
          pendingByOperation: Record<string, number>;
          stagedImageCount: number;
        };
        stagedImages: Array<{
          category: string;
          filename: string;
          relativePath: string;
          url: string;
          byteSize: number;
          existsInTrackedPublic: boolean;
        }>;
        entries: Array<{
          id: string;
          batchId: string;
          seq: number;
          timestamp: number;
          adminUid: string | null;
          adminUsername: string | null;
          operation: string;
          category: string;
          itemId: string;
          itemName: string;
          before: unknown;
          after: unknown;
          imagePaths: string[];
          configChanges: string[];
          source: string;
          synced: boolean;
          syncedAt: number | null;
          syncBatchId: string | null;
        }>;
      };
      trackedSyncState: {
        schemaVersion: number;
        lastSyncedAt: string | null;
        syncBatchId: string | null;
        syncedSnapshotHash: string | null;
        previousSnapshotHash: string | null;
        syncedChangeCount: number;
        verifiedCleanBoot: boolean;
        lastSummary: Record<string, unknown> | null;
      } | null;
    }>(`/api/admin/change-manifest${query ? `?${query}` : ''}`);
  },
  adminDownloadSyncPackage: async (): Promise<void> => {
    const res = await fetch('/api/admin/sync-package', {
      method: 'GET',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'GAMEZONE',
      },
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'לא ניתן ליצור חבילת סנכרון.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gamezone-admin-sync-package.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  adminDownloadExportPackage: async (): Promise<void> => {
    const res = await fetch('/api/admin/export-package', {
      method: 'GET',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'GAMEZONE',
      },
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'לא ניתן ליצור חבילת ייצוא ל-GitHub.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gamezone-project-changes.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },

  // Catch the Waves (תופסי הגלים) Minigame
  surfProgress: () =>
    request<{
      progress: import('../game/surf/types').SurfProgressData;
      leaderboard: import('../game/surf/types').SurfLeaderboardRow[];
    }>('/api/minigames/surf/progress'),
  surfSelectBoard: (boardId: import('../game/surf/types').SurfboardId) =>
    request<{ progress: import('../game/surf/types').SurfProgressData }>('/api/minigames/surf/board', {
      method: 'POST',
      body: JSON.stringify({ boardId }),
    }),
  surfStartRun: (mode: import('../game/surf/types').SurfMode, boardId: import('../game/surf/types').SurfboardId) =>
    request<{ sessionId: string; mode: import('../game/surf/types').SurfMode; boardId: string; startedAt: number }>(
      '/api/minigames/surf/start',
      {
        method: 'POST',
        body: JSON.stringify({ mode, boardId }),
      },
    ),
  surfCompleteRun: (payload: {
    sessionId: string;
    score: number;
    tricksLanded: number;
    maxCombo: number;
    elapsedSec: number;
    starsCollected: number;
  }) =>
    request<
      import('../game/surf/types').SurfCompleteResponse & {
        leaderboard: import('../game/surf/types').SurfLeaderboardRow[];
        state: FullGameState;
      }
    >('/api/minigames/surf/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Lava Escape (בריחה מהלבה) Minigame on Volcano Island
  lavaEscapeProgress: () =>
    request<{
      progress: import('../game/lavaEscape/types').LavaEscapeProgressData;
      leaderboard: import('../game/lavaEscape/types').LavaEscapeLeaderboardRow[];
    }>('/api/minigames/lava-escape/progress'),
  lavaEscapeStartRun: () =>
    request<{ sessionId: string; startedAt: number }>('/api/minigames/lava-escape/start', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  lavaEscapeCompleteRun: (payload: {
    sessionId: string;
    score: number;
    heightM: number;
    gemsCollected: number;
    maxCombo: number;
    elapsedSec: number;
  }) =>
    request<
      import('../game/lavaEscape/types').LavaEscapeCompleteResponse & {
        state: FullGameState;
      }
    >('/api/minigames/lava-escape/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Who's There?! (מי שם?!) Minigame in Whispering Forest
  whosThereProgress: () =>
    request<{
      progress: import('../game/whosThere/types').WhosThereProgressData;
      leaderboard: import('../game/whosThere/types').WhosThereLeaderboardRow[];
    }>('/api/minigames/whos-there/progress'),
  whosThereStartRun: () =>
    request<{ sessionId: string; startedAt: number }>('/api/minigames/whos-there/start', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  whosThereCompleteRun: (payload: {
    sessionId: string;
    score: number;
    caughtTotal: number;
    mistakes: number;
    elapsedSec: number;
  }) =>
    request<
      import('../game/whosThere/types').WhosThereCompleteResponse & {
        leaderboard: import('../game/whosThere/types').WhosThereLeaderboardRow[];
        state: FullGameState;
      }
    >('/api/minigames/whos-there/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Arena Champion (אלוף הזירה) 2D Fighting Game in Tournament Arena
  arenaChampionProgress: () =>
    request<{
      progress: import('../game/arena/types').ArenaProgressData;
      leaderboard: import('../game/arena/types').ArenaLeaderboardRow[];
    }>('/api/minigames/arena-champion/progress'),
  arenaChampionStartMatch: (payload: { heroId: string; opponentId: string }) =>
    request<{ sessionId: string; startedAt: number }>('/api/minigames/arena-champion/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  arenaChampionCompleteMatch: (payload: {
    sessionId: string;
    outcome: 'win' | 'loss' | 'draw';
    score: number;
    elapsedSec: number;
    hitsLanded: number;
    blocksSuccess: number;
    dodgesSuccess: number;
    specialsUsed: number;
  }) =>
    request<
      import('../game/arena/types').ArenaCompleteResponse & {
        leaderboard: import('../game/arena/types').ArenaLeaderboardRow[];
        state: FullGameState;
      }
    >('/api/minigames/arena-champion/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Bomb It ("פוצץ אותה!") — Excavation Site Minigame
  bombItStartMatch: (payload: { mapId: string }) =>
    request<{ sessionId: string; startedAt: number }>('/api/minigames/bombit/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bombItCompleteMatch: (payload: {
    sessionId: string;
    placement: number;
    isDraw: boolean;
  }) =>
    request<{
      alreadyClaimed: boolean;
      coinsAwarded: number;
      xpAwarded: number;
      levelUpBonus: number;
      state: FullGameState;
    }>('/api/minigames/bombit/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bombItGetControls: () =>
    request<{ controls: import('../game/bombIt/controls').BombItControlsMap }>(
      '/api/minigames/bombit/controls',
    ),
  bombItSaveControls: (controls: import('../game/bombIt/controls').BombItControlsMap) =>
    request<{ controls: import('../game/bombIt/controls').BombItControlsMap }>(
      '/api/minigames/bombit/controls',
      {
        method: 'PUT',
        body: JSON.stringify({ controls }),
      },
    ),

  // Indiana Ofir Johnson & the Eggplant Temple Escape (3D Temple Run)
  eggplantEscapeProgress: () =>
    request<{
      progress: import('../game/eggplantEscape/types').EggplantProgressData;
      dailyMissions: import('../game/eggplantEscape/types').DailyMissionStatus[];
      allTimeLeaderboard: import('../game/eggplantEscape/types').EggplantLeaderboardRow[];
      weeklyLeaderboard: import('../game/eggplantEscape/types').EggplantLeaderboardRow[];
    }>('/api/minigames/eggplant-escape/progress'),
  eggplantEscapeStartRun: () =>
    request<{ sessionId: string; startedAt: number }>('/api/minigames/eggplant-escape/start', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  eggplantEscapeCompleteRun: (payload: {
    sessionId: string;
    distance: number;
    score: number;
    coins: number;
    crystals: number;
    relics: number;
    chests: number;
    elapsedSec: number;
    endReason: 'caught' | 'quit';
  }) =>
    request<
      import('../game/eggplantEscape/types').EggplantCompleteResponse & { state: FullGameState }
    >('/api/minigames/eggplant-escape/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  eggplantEscapeUpgrade: (upgradeType: 'statue' | 'magnet' | 'shield' | 'wings' | 'coinBonus' | 'crystalBonus') =>
    request<{
      progress: import('../game/eggplantEscape/types').EggplantProgressData;
      dailyMissions: import('../game/eggplantEscape/types').DailyMissionStatus[];
      state: FullGameState;
    }>('/api/minigames/eggplant-escape/upgrade', {
      method: 'POST',
      body: JSON.stringify({ upgradeType }),
    }),
  eggplantEscapeCosmetic: (cosmeticId: string) =>
    request<{
      progress: import('../game/eggplantEscape/types').EggplantProgressData;
      state: FullGameState;
    }>('/api/minigames/eggplant-escape/cosmetic', {
      method: 'POST',
      body: JSON.stringify({ cosmeticId }),
    }),
  eggplantEscapeClaimMission: (missionId: string) =>
    request<{
      progress: import('../game/eggplantEscape/types').EggplantProgressData;
      dailyMissions: import('../game/eggplantEscape/types').DailyMissionStatus[];
      state: FullGameState;
    }>('/api/minigames/eggplant-escape/claim-mission', {
      method: 'POST',
      body: JSON.stringify({ missionId }),
    }),
  eggplantEscapeClaimWeekly: () =>
    request<{
      progress: import('../game/eggplantEscape/types').EggplantProgressData;
      state: FullGameState;
    }>('/api/minigames/eggplant-escape/claim-weekly', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  // Dojo & Card-Jitsu
  dojoProgress: () =>
    request<{
      progress: import('../game/cardJitsu/rules').DojoProgressData;
      mats: import('../game/cardJitsu/rules').DojoMatPresence[];
      activeLocalMatch: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot | null;
      cardColors: Record<string, import('../game/cardJitsu/rules').CardJitsuColor>;
    }>('/api/dojo/progress'),
  dojoCompleteTutorial: () =>
    request<{
      progress: import('../game/cardJitsu/rules').DojoProgressData;
    }>('/api/dojo/tutorial/complete', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  dojoActiveMatch: () =>
    request<{
      localMatch: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot | null;
      multiplayerMatch: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot | null;
    }>('/api/dojo/match/active'),
  dojoStartMatch: (payload: {
    mode: 'practice' | 'sensei';
    difficulty?: import('../game/cardJitsu/rules').CardJitsuDifficulty;
  }) =>
    request<{ match: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot }>('/api/dojo/match/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  dojoSelectCard: (cardId: string) =>
    request<{
      match: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot;
      state?: FullGameState;
    }>('/api/dojo/match/select', {
      method: 'POST',
      body: JSON.stringify({ cardId }),
    }),
  dojoForfeitMatch: () =>
    request<{
      match: import('../game/cardJitsu/rules').CardJitsuMatchSnapshot;
      state: FullGameState;
    }>('/api/dojo/match/forfeit', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
