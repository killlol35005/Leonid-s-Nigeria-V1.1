export type WardrobeTabId = 'shirts' | 'hats' | 'glasses' | 'bags' | 'special';
export type AdminCategoryTabId = WardrobeTabId | 'avatar';

export interface WardrobeTabDef {
  id: WardrobeTabId;
  label: string;
  shortLabel: string;
  defaultSlot: 'shirt' | 'hat' | 'glasses' | 'accessory' | 'costume';
  /** Built-in avatar slots that belong to this tab by default. */
  defaultSlots: string[];
  borderHex: string;
  activeBg: string;
  idleBg: string;
  ribbonBg: string;
  ribbonBorder: string;
  glowRgba: string;
  accentHex: string;
}

/**
 * Single source of truth for the Player Card's real wardrobe tabs.
 * Used identically by OtherPlayerCardModal, AdminCategoryManager, AdminItemManager, and the server.
 */
export const WARDROBE_TABS: WardrobeTabDef[] = [
  {
    id: 'shirts',
    label: 'חולצות ובגדים',
    shortLabel: 'חולצות',
    defaultSlot: 'shirt',
    defaultSlots: ['shirt', 'outfit'],
    borderHex: '#00328F',
    activeBg: 'linear-gradient(180deg, #5CE1FF 0%, #0EA5E9 45%, #0066E5 100%)',
    idleBg: 'linear-gradient(180deg, #32B8F8 0%, #0284C7 55%, #004EB8 100%)',
    ribbonBg: 'linear-gradient(180deg, #2ECBFF 0%, #0077F5 100%)',
    ribbonBorder: '#0038A8',
    glowRgba: 'rgba(14, 165, 233, 0.45)',
    accentHex: '#38BDF8',
  },
  {
    id: 'hats',
    label: 'כובעים',
    shortLabel: 'כובעים',
    defaultSlot: 'hat',
    defaultSlots: ['hat'],
    borderHex: '#92400E',
    activeBg: 'linear-gradient(180deg, #FFF08A 0%, #FBBF24 45%, #D97706 100%)',
    idleBg: 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 55%, #B45309 100%)',
    ribbonBg: 'linear-gradient(180deg, #FCD34D 0%, #D97706 100%)',
    ribbonBorder: '#92400E',
    glowRgba: 'rgba(245, 158, 11, 0.45)',
    accentHex: '#FBBF24',
  },
  {
    id: 'glasses',
    label: 'משקפיים',
    shortLabel: 'משקפיים',
    defaultSlot: 'glasses',
    defaultSlots: ['glasses'],
    borderHex: '#115E59',
    activeBg: 'linear-gradient(180deg, #99F6E4 0%, #2DD4BF 42%, #0D9488 100%)',
    idleBg: 'linear-gradient(180deg, #5EEAD4 0%, #14B8A6 55%, #0F766E 100%)',
    ribbonBg: 'linear-gradient(180deg, #2DD4BF 0%, #0F766E 100%)',
    ribbonBorder: '#115E59',
    glowRgba: 'rgba(20, 184, 166, 0.45)',
    accentHex: '#2DD4BF',
  },
  {
    id: 'bags',
    label: 'תיקים ואביזרים',
    shortLabel: 'תיקים ואביזרים',
    defaultSlot: 'accessory',
    defaultSlots: ['accessory', 'pants', 'shoes'],
    borderHex: '#9F1239',
    activeBg: 'linear-gradient(180deg, #FECDD3 0%, #FB7185 42%, #E11D48 100%)',
    idleBg: 'linear-gradient(180deg, #FDA4AF 0%, #F43F5E 55%, #BE123C 100%)',
    ribbonBg: 'linear-gradient(180deg, #FB7185 0%, #BE123C 100%)',
    ribbonBorder: '#9F1239',
    glowRgba: 'rgba(244, 63, 94, 0.45)',
    accentHex: '#FB7185',
  },
  {
    id: 'special',
    label: 'פריטים מיוחדים',
    shortLabel: 'מיוחדים',
    defaultSlot: 'costume',
    defaultSlots: ['costume'],
    borderHex: '#4C1D95',
    activeBg: 'linear-gradient(180deg, #F0ABFC 0%, #A855F7 44%, #7E22CE 100%)',
    idleBg: 'linear-gradient(180deg, #D8B4FE 0%, #9333EA 56%, #6B21A8 100%)',
    ribbonBg: 'linear-gradient(180deg, #C084FC 0%, #7E22CE 100%)',
    ribbonBorder: '#4C1D95',
    glowRgba: 'rgba(168, 85, 247, 0.48)',
    accentHex: '#C084FC',
  },
];

export interface AdminCategoryTabDef {
  id: AdminCategoryTabId;
  label: string;
  shortLabel: string;
  defaultSlot: string;
  isPlayerCardTab: boolean;
  borderHex: string;
  activeBg: string;
  idleBg: string;
  ribbonBg: string;
  ribbonBorder: string;
  glowRgba: string;
  accentHex: string;
}

export const ADMIN_AVATAR_TAB_DEF: AdminCategoryTabDef = {
  id: 'avatar',
  label: 'עיצוב דמות ומפלצת',
  shortLabel: 'עיצוב דמות',
  defaultSlot: 'species',
  isPlayerCardTab: false,
  borderHex: '#065F46',
  activeBg: 'linear-gradient(180deg, #A7F3D0 0%, #34D399 44%, #059669 100%)',
  idleBg: 'linear-gradient(180deg, #6EE7B7 0%, #10B981 55%, #047857 100%)',
  ribbonBg: 'linear-gradient(180deg, #34D399 0%, #059669 100%)',
  ribbonBorder: '#065F46',
  glowRgba: 'rgba(16, 185, 129, 0.42)',
  accentHex: '#34D399',
};

export const ADMIN_CATEGORY_TABS: AdminCategoryTabDef[] = [
  ...WARDROBE_TABS.map((t) => ({ ...t, isPlayerCardTab: true })),
  ADMIN_AVATAR_TAB_DEF,
];

export const WARDROBE_TAB_ID_SET = new Set<string>(WARDROBE_TABS.map((t) => t.id));
export const ADMIN_CATEGORY_TAB_ID_SET = new Set<string>(ADMIN_CATEGORY_TABS.map((t) => t.id));

export function isWardrobeTabId(raw: unknown): raw is WardrobeTabId {
  return typeof raw === 'string' && WARDROBE_TAB_ID_SET.has(raw);
}

export function sanitizeAdminCategoryTab(
  raw: unknown,
  fallback: AdminCategoryTabId = 'shirts',
): AdminCategoryTabId {
  if (typeof raw === 'string' && ADMIN_CATEGORY_TAB_ID_SET.has(raw)) {
    return raw as AdminCategoryTabId;
  }
  return fallback;
}

export function getWardrobeTabMeta(id: WardrobeTabId): WardrobeTabDef {
  return WARDROBE_TABS.find((t) => t.id === id) || WARDROBE_TABS[0];
}

export function getAdminCategoryTabMeta(id: AdminCategoryTabId): AdminCategoryTabDef {
  return ADMIN_CATEGORY_TABS.find((t) => t.id === id) || ADMIN_CATEGORY_TABS[0];
}

export function getDefaultSlotForTab(tab: AdminCategoryTabId): string {
  return getAdminCategoryTabMeta(tab).defaultSlot;
}

export function inferParentTabForSlot(slot: string): AdminCategoryTabId {
  switch (slot) {
    case 'shirt':
    case 'outfit':
      return 'shirts';
    case 'hat':
      return 'hats';
    case 'glasses':
      return 'glasses';
    case 'accessory':
    case 'pants':
    case 'shoes':
      return 'bags';
    case 'costume':
      return 'special';
    case 'species':
    case 'color':
    case 'eyeColor':
    case 'eyes':
    case 'expression':
      return 'avatar';
    default:
      return 'special';
  }
}

export function itemEffectiveCategoryId(item: { slot: string; categoryId?: string | null }): string {
  const cid = typeof item.categoryId === 'string' ? item.categoryId.trim() : '';
  return cid || item.slot;
}
