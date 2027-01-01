import { CUSTOM_CLOTHING_ITEMS } from './customClothesData';

export type WorldRoomBaseId =
  | 'plaza'
  | 'town_center'
  | 'pet_shop'
  | 'snow_cafe'
  | 'toy_shop'
  | 'dojo'
  | 'card_shop'
  | 'clothing_shop'
  | 'island'
  | 'arena'
  | 'ice_kingdom'
  | 'monster_forest'
  | 'volcano_island'
  | 'crystal_island'
  | 'mystery_island'
  | 'mystery_temple'
  | 'mystery_temple_interior'
  | 'mystery_forest'
  | 'mystery_cave'
  | 'mystery_excavation'
  | 'mystery_beach';

export type CosmeticRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'special';

export type AvatarSlot =
  | 'species'
  | 'color'
  | 'eyeColor'
  | 'eyes'
  | 'expression'
  | 'hat'
  | 'outfit'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'glasses'
  | 'costume'
  | 'accessory';

export type CosmeticSource = 'starter' | 'shop' | 'rotating' | 'event' | 'secret';

export type SecretUnlockMethod =
  | 'riddle'
  | 'quest'
  | 'world_object'
  | 'challenge'
  | 'achievement';

export interface CosmeticItem {
  id: string;
  slot: AvatarSlot;
  name: string;
  description?: string;
  priceCoins: number;
  swatch?: string;
  secondary?: string;
  rarity: CosmeticRarity;
  freeStarter?: boolean;
  source?: CosmeticSource;
  eventId?: string;
  iconKey?: string;
  secretHint?: string;
  secretMethod?: SecretUnlockMethod;
  limitedLabel?: string;
  /** Optional path to the user's exact original PNG clothing/accessory asset. */
  imageSrc?: string;
  /** Rendering depth relative to the avatar body. */
  layer?: 'back' | 'body' | 'front';
  /** Fitted placement box inside the 120x134 avatar SVG coordinate space. */
  overlayRect?: { x: number; y: number; w: number; h: number; rotate?: number };
  /** Optional custom or explicit category ID assigned in the Admin Panel (keeps equip `slot` intact). */
  categoryId?: string;
  /** True when disabled/archived from shops by an admin (preserves ownership). */
  archived?: boolean;
  /** True when created dynamically from the Admin Panel. */
  isCustom?: boolean;
}

export interface FashionEventDef {
  id: string;
  name: string;
  subtitle: string;
  themeColor: string;
  badgeText: string;
  isActiveNow: boolean;
  seasonMonths?: number[];
  startsLabel: string;
  endsLabel: string;
}

export interface SecretRiddleDef {
  itemId: string;
  title: string;
  clues: string[];
  acceptedAnswers: string[];
  rewardXp: number;
}

export interface SecretWorldObjectDef {
  objectId: string;
  itemId: string;
  roomId: string;
  name: string;
  hint: string;
  rewardXp: number;
}

export const SHOP_ROTATION_MS = 6 * 60 * 60 * 1000; // 6-hour live rotating catalog cycle

export const COSMETIC_RARITY_META: Record<
  CosmeticRarity,
  {
    label: string;
    rank: number;
    border: string;
    bg: string;
    text: string;
    badgeBg: string;
    glow: string;
  }
> = {
  common: {
    label: 'רגיל',
    rank: 1,
    border: '#CBD5E1',
    bg: '#F8FAFC',
    text: '#475569',
    badgeBg: '#E2E8F0',
    glow: 'none',
  },
  rare: {
    label: 'נדיר',
    rank: 2,
    border: '#38BDF8',
    bg: '#F0F9FF',
    text: '#0369A1',
    badgeBg: '#BAE6FD',
    glow: '0 0 0 2px rgba(56,189,248,0.22)',
  },
  epic: {
    label: 'אפי',
    rank: 3,
    border: '#A855F7',
    bg: '#FAF5FF',
    text: '#6B21A8',
    badgeBg: '#E9D5FF',
    glow: '0 0 12px rgba(168,85,247,0.28)',
  },
  legendary: {
    label: 'אגדי',
    rank: 4,
    border: '#F59E0B',
    bg: '#FFFBEB',
    text: '#92400E',
    badgeBg: '#FDE68A',
    glow: '0 0 16px rgba(245,158,11,0.42)',
  },
  special: {
    label: 'מיוחד',
    rank: 5,
    border: '#EC4899',
    bg: '#FDF2F8',
    text: '#9D174D',
    badgeBg: '#FBCFE8',
    glow: '0 0 18px rgba(236,72,153,0.45)',
  },
};

export const FASHION_EVENTS: FashionEventDef[] = [
  {
    id: 'winter_fest',
    name: 'פסטיבל חורף הקסם',
    subtitle: 'פריטי שלג, קרח ואורורה חמים לעיירת השלג',
    themeColor: '#0EA5E9',
    badgeText: 'פעיל עכשיו',
    isActiveNow: true,
    startsLabel: 'דצמבר',
    endsLabel: 'פברואר',
  },
  {
    id: 'special_celebration',
    name: 'חגיגת הכוכבים של GAMEZONE',
    subtitle: 'מהדורת חגיגה מוגבלת עם ז׳קט מסיבה וכובע חגיגי',
    themeColor: '#7C3AED',
    badgeText: 'פעיל עכשיו',
    isActiveNow: true,
    startsLabel: 'אירוע השקה',
    endsLabel: 'זמן מוגבל',
  },
  {
    id: 'halloween_night',
    name: 'ליל כל הקדושים',
    subtitle: 'תחפושות רוח, כנפי עטלף וכובע מכשפה',
    themeColor: '#EA580C',
    badgeText: 'אירוע עונתי',
    isActiveNow: true,
    startsLabel: 'אוקטובר',
    endsLabel: 'מהדורת אספנים',
  },
  {
    id: 'summer_splash',
    name: 'קיץ באיים הטרופיים',
    subtitle: 'חולצות חוף, כפכפים וכובע שמש צבעוני',
    themeColor: '#14B8A6',
    badgeText: 'בקרוב בקיץ',
    isActiveNow: false,
    startsLabel: 'יוני',
    endsLabel: 'אוגוסט',
  },
];

export const SECRET_RIDDLES: SecretRiddleDef[] = [
  {
    itemId: 'hat_lost_king_crown',
    title: 'חידת המלך האבוד',
    clues: [
      'אינני עשוי מאבן, ובכל זאת אני שובר את הקרח והשתיקה.',
      'השמש מזינה אותי, הגשם מכבה אותי, ובקרב הדוג׳ו אני מנצח את השלג.',
      'מי אני? (רמז: מילה אחת בעברית — אחד משלושת היסודות)',
    ],
    acceptedAnswers: ['אש', 'האש', 'fire', 'להבה'],
    rewardXp: 180,
  },
];

export const SECRET_WORLD_OBJECTS: SecretWorldObjectDef[] = [
  {
    objectId: 'obj_cardboard_box',
    itemId: 'costume_cardboard',
    roomId: 'clothing_shop',
    name: 'קופסת קרטון חשודה',
    hint: 'בתוך אורן לה-שיק (חנות בגדים אהובה) מתחבאת קופסת קרטון מסתורית בפינה הימנית...',
    rewardXp: 140,
  },
  {
    objectId: 'obj_secret_detective_note',
    itemId: 'hat_secret_detective',
    roomId: 'plaza',
    name: 'מזרקת הרמזים הסודית',
    hint: 'בדוק את הפינה הקפואה שמאלית למעלה בעיירת השלג ליד חנות הקלפים!',
    rewardXp: 120,
  },
];

export type FurnitureCategory =
  | 'beds'
  | 'seating'
  | 'tables'
  | 'storage'
  | 'kitchen'
  | 'bath'
  | 'lighting'
  | 'rugs'
  | 'plants'
  | 'wall'
  | 'pets'
  | 'decor';

export const FURNITURE_CATEGORIES: Array<{ id: FurnitureCategory | 'all'; label: string }> = [
  { id: 'all', label: 'הכל' },
  { id: 'beds', label: 'מיטות' },
  { id: 'seating', label: 'ישיבה' },
  { id: 'tables', label: 'שולחנות' },
  { id: 'storage', label: 'אחסון' },
  { id: 'kitchen', label: 'מטבח' },
  { id: 'bath', label: 'אמבטיה' },
  { id: 'lighting', label: 'תאורה ואח' },
  { id: 'rugs', label: 'שטיחים' },
  { id: 'plants', label: 'עציצים' },
  { id: 'wall', label: 'קיר וחלונות' },
  { id: 'pets', label: 'חיות מחמד' },
  { id: 'decor', label: 'קישוטים' },
];

export const HOME_BACKGROUND_IMAGE = '/assets/aistudio/image_cf73dcdc.png';

export interface HomeDecorItem {
  id: string;
  name: string;
  priceCoins: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  kind:
    | 'sofa'
    | 'rug'
    | 'bonsai'
    | 'lantern'
    | 'bookshelf'
    | 'trophy'
    | 'fireplace'
    | 'aquarium'
    | 'snowglobe'
    | 'throne'
    | 'poster'
    | 'table';
  category: FurnitureCategory;
  image: string;
  widthPx: number;
  isWallItem?: boolean;
  isRug?: boolean;
  legacy?: boolean;
  color: string;
  freeStarter?: boolean;
}

export interface HomeThemeItem {
  id: string;
  name: string;
  priceCoins: number;
  freeStarter?: boolean;
  wallTop: string;
  wallBottom: string;
  floorTop: string;
  floorBottom: string;
  trim: string;
}

export interface PlacedHomeItem {
  uid: string;
  itemId: string;
  x: number; // 10..90
  y: number; // 45..90
}

export interface IslandCollectibleDef {
  islandId: WorldRoomBaseId;
  name: string;
  minCoins: number;
  maxCoins: number;
  xp: number;
  cooldownMs: number;
}

export interface IslandSecretDef {
  id: string;
  islandId: WorldRoomBaseId;
  name: string;
  rewardCoins: number;
  rewardXp: number;
}

export const COSMETIC_ITEMS: CosmeticItem[] = [
  // Monster Species (original fantasy creatures + user's original custom monster)
  { id: 'species_classic', slot: 'species', name: 'המפלצת המקורית', priceCoins: 0, swatch: '#7E22CE', secondary: '#FFFFFF', rarity: 'common', freeStarter: true },
  { id: 'species_fluff', slot: 'species', name: 'פלף השלג', priceCoins: 0, swatch: '#38BDF8', secondary: '#E0F2FE', rarity: 'common', freeStarter: true },
  { id: 'species_bunny', slot: 'species', name: 'ארנב העננים', priceCoins: 0, swatch: '#F472B6', secondary: '#FCE7F3', rarity: 'common', freeStarter: true },
  {
    id: 'species_horned',
    slot: 'species',
    name: 'אורנלהבזאורוס',
    description:
      'מפלצת נדירה ועוצמתית שמטילה אימה על כל מי שפוגש אותה. למרות המראה המגושם והפרצוף המצחיק שלה',
    priceCoins: 0,
    swatch: '#FDBA74',
    secondary: '#FFEDD5',
    rarity: 'rare',
    freeStarter: true,
    imageSrc: '/assets/aistudio/image_b3cd618d.png',
  },
  {
    id: 'species_elad',
    slot: 'species',
    name: 'הלורד האדיר חציל אלעד',
    description:
      'מפלצת עתיקת יומין בעלת כוח בלתי נתפס ויכולת ריקוד משגעת.\nמי שמעז לערער על שלטונו יזכה לפגוש את זעמו של החציל האגדי.',
    priceCoins: 0,
    swatch: '#FDBA74',
    secondary: '#FFEDD5',
    rarity: 'legendary',
    freeStarter: true,
    imageSrc: '/assets/aistudio/image_04e7c1f2.png',
  },
  {
    id: 'species_popgonzaur',
    slot: 'species',
    name: 'פופגונזאור-השני',
    description:
      'יצור קדום ומסתורי שהתפתח מתוך עולם היוטיוב.\nבעבר היה כוכב ילדים תמים, אך לאחר שנים של שידורי לייב בלתי פוסקים הוא הפך למפלצת שונאת אדם.\nהוא אינו ישן ואינו נח לעולם. האגדה מספרת שמי שנכנס ללייב שלו לעולם לא מצליח לצאת.',
    priceCoins: 0,
    swatch: '#FDBA74',
    secondary: '#FFEDD5',
    rarity: 'epic',
    freeStarter: true,
    imageSrc: '/assets/aistudio/image_cd5cb6fa.png',
  },
  {
    id: 'species_roygbolus',
    slot: 'species',
    name: 'רויגבולוס',
    description:
      'יצור קדום ומסתורי שהתעורר אחרי אלפי שנים של תרדמת.\nגופו החום והעגול מסתיר כוח מפלצתי, ופניו האנושיות בעלות החיוך הערמומי מטעות את כל מי שמעז להתקרב אליו.',
    priceCoins: 0,
    swatch: '#8B5A2B',
    secondary: '#C48A5A',
    rarity: 'epic',
    freeStarter: true,
    imageSrc: '/assets/aistudio/image_c9970f0d.png',
  },
  { id: 'species_aqua', slot: 'species', name: 'סנפיר הגל', priceCoins: 240, swatch: '#2DD4BF', secondary: '#CCFBF1', rarity: 'epic' },
  { id: 'species_frost', slot: 'species', name: 'פיות הכפור', priceCoins: 380, swatch: '#A5B4FC', secondary: '#E0E7FF', rarity: 'legendary' },

  // Colors (body fur/scale color)
  { id: 'color_classic_purple', slot: 'color', name: 'סגול מקורי', priceCoins: 0, swatch: '#7E22CE', secondary: '#FFFFFF', rarity: 'common', freeStarter: true },
  { id: 'color_sky', slot: 'color', name: 'כחול שמיים', priceCoins: 0, swatch: '#38BDF8', secondary: '#E0F2FE', rarity: 'common', freeStarter: true },
  { id: 'color_coral', slot: 'color', name: 'אלמוג שמח', priceCoins: 0, swatch: '#FB7185', secondary: '#FFE4E6', rarity: 'common', freeStarter: true },
  { id: 'color_mint', slot: 'color', name: 'מנטה רעננה', priceCoins: 0, swatch: '#34D399', secondary: '#D1FAE5', rarity: 'common', freeStarter: true },
  { id: 'color_sunny', slot: 'color', name: 'שמש זהובה', priceCoins: 80, swatch: '#FBBF24', secondary: '#FEF3C7', rarity: 'common' },
  { id: 'color_lavender', slot: 'color', name: 'סגול מלכותי', priceCoins: 120, swatch: '#A78BFA', secondary: '#EDE9FE', rarity: 'rare' },
  { id: 'color_frost', slot: 'color', name: 'כפור ארקטי', priceCoins: 180, swatch: '#E2E8F0', secondary: '#FFFFFF', rarity: 'rare' },
  { id: 'color_emerald', slot: 'color', name: 'יער קסום', priceCoins: 210, swatch: '#10B981', secondary: '#D1FAE5', rarity: 'rare' },
  { id: 'color_ember', slot: 'color', name: 'אש ארגמנית', priceCoins: 260, swatch: '#F97316', secondary: '#FFEDD5', rarity: 'epic' },
  { id: 'color_crystal', slot: 'color', name: 'קריסטל טורקיז', priceCoins: 310, swatch: '#06B6D4', secondary: '#CFFAFE', rarity: 'epic' },
  { id: 'color_midnight', slot: 'color', name: 'חצות קוסמי', priceCoins: 420, swatch: '#312E81', secondary: '#C7D2FE', rarity: 'legendary' },

  // Eye Colors
  { id: 'eyecolor_ink', slot: 'eyeColor', name: 'שחור קלאסי', priceCoins: 0, swatch: '#0F172A', secondary: '#475569', rarity: 'common', freeStarter: true },
  { id: 'eyecolor_sky', slot: 'eyeColor', name: 'כחול שמיים', priceCoins: 0, swatch: '#0284C7', secondary: '#7DD3FC', rarity: 'common', freeStarter: true },
  { id: 'eyecolor_emerald', slot: 'eyeColor', name: 'ירוק אזמרגד', priceCoins: 0, swatch: '#059669', secondary: '#6EE7B7', rarity: 'common', freeStarter: true },
  { id: 'eyecolor_violet', slot: 'eyeColor', name: 'סגול קוסמי', priceCoins: 0, swatch: '#7C3AED', secondary: '#C4B5FD', rarity: 'common', freeStarter: true },
  { id: 'eyecolor_amber', slot: 'eyeColor', name: 'זהב דבש', priceCoins: 0, swatch: '#D97706', secondary: '#FDE68A', rarity: 'rare', freeStarter: true },
  { id: 'eyecolor_crimson', slot: 'eyeColor', name: 'אדום אודם', priceCoins: 0, swatch: '#DC2626', secondary: '#FCA5A5', rarity: 'rare', freeStarter: true },

  // Eyes
  { id: 'eyes_happy', slot: 'eyes', name: 'עיני ניצוץ', priceCoins: 0, swatch: '#0F172A', secondary: '#FFFFFF', rarity: 'common', freeStarter: true },
  { id: 'eyes_wink', slot: 'eyes', name: 'קריצה שובבה', priceCoins: 0, swatch: '#0EA5E9', secondary: '#E0F2FE', rarity: 'common', freeStarter: true },
  { id: 'eyes_sleepy', slot: 'eyes', name: 'עיניים רגועות', priceCoins: 0, swatch: '#64748B', secondary: '#E2E8F0', rarity: 'common', freeStarter: true },
  { id: 'eyes_cool', slot: 'eyes', name: 'מבט נחוש', priceCoins: 110, swatch: '#1D4ED8', secondary: '#93C5FD', rarity: 'rare' },
  { id: 'eyes_star', slot: 'eyes', name: 'עיני כוכבים', priceCoins: 190, swatch: '#F59E0B', secondary: '#FEF08A', rarity: 'epic' },
  { id: 'eyes_fierce', slot: 'eyes', name: 'להבת קרב', priceCoins: 280, swatch: '#DC2626', secondary: '#FCA5A5', rarity: 'legendary' },

  // Expressions / Mouths
  { id: 'expr_smile', slot: 'expression', name: 'חיוך ניב חמוד', priceCoins: 0, swatch: '#FB7185', secondary: '#FFFFFF', rarity: 'common', freeStarter: true },
  { id: 'expr_cat', slot: 'expression', name: 'חיוך חתולי', priceCoins: 0, swatch: '#F472B6', secondary: '#FFE4E6', rarity: 'common', freeStarter: true },
  { id: 'expr_grin', slot: 'expression', name: 'צחוק גדול', priceCoins: 0, swatch: '#F59E0B', secondary: '#FEF3C7', rarity: 'common', freeStarter: true },
  { id: 'expr_ooh', slot: 'expression', name: 'הפתעה חמודה', priceCoins: 90, swatch: '#38BDF8', secondary: '#E0F2FE', rarity: 'rare' },
  { id: 'expr_shy', slot: 'expression', name: 'ביישן וסמוק', priceCoins: 120, swatch: '#EC4899', secondary: '#FCE7F3', rarity: 'rare' },
  { id: 'expr_smirk', slot: 'expression', name: 'חיוך אלופים', priceCoins: 200, swatch: '#7C3AED', secondary: '#DDD6FE', rarity: 'epic' },

  // Hats
  { id: 'hat_none', slot: 'hat', name: 'ללא כובע', priceCoins: 0, rarity: 'common', freeStarter: true },
  { id: 'hat_beanie', slot: 'hat', name: 'כובע צמר חורפי', priceCoins: 0, swatch: '#EF4444', secondary: '#FEF08A', rarity: 'common', freeStarter: true },
  { id: 'hat_explorer', slot: 'hat', name: 'כובע חוקר איים', priceCoins: 140, swatch: '#D97706', secondary: '#92400E', rarity: 'rare' },
  { id: 'hat_dojo', slot: 'hat', name: 'סרט ראש דוג׳ו', priceCoins: 160, swatch: '#DC2626', secondary: '#FDE047', rarity: 'rare' },
  { id: 'hat_ninja_mask', slot: 'hat', name: 'מסכת נינג׳ה שחורה', description: 'הפרס הבלעדי על ניצחון אתגר המאסטר בדוג׳ו', priceCoins: 0, swatch: '#0F172A', secondary: '#F59E0B', rarity: 'legendary', source: 'secret', secretMethod: 'challenge', secretHint: 'הגע לחגורה השחורה והבס את סנסיי טאקשי שינג׳ירו להב השלישי בדוג׳ו' },
  { id: 'hat_mushroom', slot: 'hat', name: 'כובע פטריית יער', priceCoins: 190, swatch: '#E11D48', secondary: '#FEF3C7', rarity: 'rare' },
  { id: 'hat_captain', slot: 'hat', name: 'כובע רב חובל', priceCoins: 240, swatch: '#1E3A8A', secondary: '#FBBF24', rarity: 'epic' },
  { id: 'hat_wizard', slot: 'hat', name: 'מצנפת כוכבים', priceCoins: 340, swatch: '#6D28D9', secondary: '#FDE047', rarity: 'epic' },
  { id: 'hat_crystal_tiara', slot: 'hat', name: 'נזר הקריסטל', priceCoins: 480, swatch: '#22D3EE', secondary: '#E0F2FE', rarity: 'legendary' },
  { id: 'hat_crown', slot: 'hat', name: 'כתר אלופי האי', priceCoins: 650, swatch: '#F59E0B', secondary: '#FEF08A', rarity: 'legendary' },

  // Outfits
  { id: 'outfit_none', slot: 'outfit', name: 'ללא בגד', priceCoins: 0, rarity: 'common', freeStarter: true },
  { id: 'outfit_scarf', slot: 'outfit', name: 'צעיף חם', priceCoins: 0, swatch: '#3B82F6', secondary: '#DBEAFE', rarity: 'common', freeStarter: true },
  { id: 'outfit_parka', slot: 'outfit', name: 'מעיל פארקה ירוק', priceCoins: 160, swatch: '#10B981', secondary: '#FEF9C3', rarity: 'rare' },
  { id: 'outfit_ranger', slot: 'outfit', name: 'גלימת סייר יער', priceCoins: 210, swatch: '#15803D', secondary: '#FDE047', rarity: 'rare' },
  { id: 'outfit_gi_fire', slot: 'outfit', name: 'חליפת דוג׳ו אש', priceCoins: 260, swatch: '#EA580C', secondary: '#FDE047', rarity: 'epic' },
  { id: 'outfit_gi_water', slot: 'outfit', name: 'חליפת דוג׳ו מים', priceCoins: 260, swatch: '#0284C7', secondary: '#BAE6FD', rarity: 'epic' },
  { id: 'outfit_gi_snow', slot: 'outfit', name: 'חליפת דוג׳ו שלג', priceCoins: 260, swatch: '#818CF8', secondary: '#E0E7FF', rarity: 'epic' },
  { id: 'outfit_lava_armor', slot: 'outfit', name: 'שריון הר הגעש', priceCoins: 440, swatch: '#B91C1C', secondary: '#FB923C', rarity: 'legendary' },
  { id: 'outfit_cape', slot: 'outfit', name: 'גלימת אלופים אגדית', priceCoins: 580, swatch: '#7C3AED', secondary: '#FBBF24', rarity: 'legendary' },

  // Accessories (existing preserved)
  { id: 'acc_none', slot: 'accessory', name: 'ללא אביזר', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  { id: 'acc_shades', slot: 'accessory', name: 'משקפי שמש כחולים', priceCoins: 0, swatch: '#0F172A', secondary: '#38BDF8', rarity: 'rare', freeStarter: true, source: 'starter', iconKey: 'glasses_blue' },
  { id: 'acc_backpack', slot: 'accessory', name: 'תיק מסעות', priceCoins: 130, swatch: '#B45309', secondary: '#FCD34D', rarity: 'rare', source: 'shop', iconKey: 'backpack_brown' },
  { id: 'acc_lantern', slot: 'accessory', name: 'פנס גחליליות', priceCoins: 170, swatch: '#FBBF24', secondary: '#FEF3C7', rarity: 'rare', source: 'shop', iconKey: 'lantern' },
  { id: 'acc_medal', slot: 'accessory', name: 'מדליית זהב', priceCoins: 200, swatch: '#F59E0B', secondary: '#EF4444', rarity: 'epic', source: 'shop', iconKey: 'medal' },
  { id: 'acc_orb', slot: 'accessory', name: 'כדור יסודות מרחף', priceCoins: 380, swatch: '#38BDF8', secondary: '#F97316', rarity: 'epic', source: 'rotating', limitedLabel: 'מהדורה מתחלפת', iconKey: 'orb' },
  { id: 'acc_wings', slot: 'accessory', name: 'כנפי כפור נוצצות', priceCoins: 620, swatch: '#E0E7FF', secondary: '#FDE047', rarity: 'legendary', source: 'shop', iconKey: 'angel_wings' },

  // === NEW CLUB PENGUIN-STYLE SHIRTS ===
  { id: 'shirt_none', slot: 'shirt', name: 'ללא חולצה', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  { id: 'shirt_snow_hoodie', slot: 'shirt', name: 'קפוצ׳ון פתית סגול', description: 'סווטשירט חורפי נעים עם סמל פתית השלג', priceCoins: 140, swatch: '#7C3AED', secondary: '#FFFFFF', rarity: 'rare', source: 'shop', iconKey: 'hoodie_purple' },
  { id: 'shirt_monster_tee', slot: 'shirt', name: 'חולצת המפלצת', description: 'חולצת אספנים לבנה-סגולה עם הדפס מפלצת', priceCoins: 95, swatch: '#FFFFFF', secondary: '#7C3AED', rarity: 'common', source: 'shop', iconKey: 'tee_monster' },
  { id: 'shirt_striped_sweater', slot: 'shirt', name: 'סוודר פסי שלג', description: 'סוודר כחול-תכלת מיוחד לפסטיבל החורף', priceCoins: 185, swatch: '#0EA5E9', secondary: '#E0F2FE', rarity: 'rare', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'sweater_snow' },
  { id: 'shirt_ice_tunic', slot: 'shirt', name: 'טוניקת הקוטב הנוצצת', description: 'חולצת קריסטל מרהיבה ברוטציית החנות', priceCoins: 290, swatch: '#06B6D4', secondary: '#CFFAFE', rarity: 'epic', source: 'rotating', limitedLabel: 'זמן מוגבל', iconKey: 'tunic_ice' },
  { id: 'shirt_party_jacket', slot: 'shirt', name: 'ז׳קט מסיבת הכוכבים', description: 'ז׳קט חגיגי ונוצץ למהדורת החגיגה של GAMEZONE', priceCoins: 340, swatch: '#4F46E5', secondary: '#FDE047', rarity: 'special', source: 'event', eventId: 'special_celebration', limitedLabel: 'אירוע מיוחד', iconKey: 'jacket_party' },
  { id: 'shirt_pumpkin_hoodie', slot: 'shirt', name: 'קפוצ׳ון דלעת לילי', description: 'קפוצ׳ון מפחיד ומתוק לליל כל הקדושים', priceCoins: 240, swatch: '#EA580C', secondary: '#1E1B4B', rarity: 'epic', source: 'event', eventId: 'halloween_night', limitedLabel: 'ליל כל הקדושים', iconKey: 'hoodie_pumpkin' },
  { id: 'shirt_summer_hawaiian', slot: 'shirt', name: 'חולצת חוף טרופית', description: 'זמינה באירוע הקיץ באיים הטרופיים', priceCoins: 170, swatch: '#14B8A6', secondary: '#FEF08A', rarity: 'rare', source: 'event', eventId: 'summer_splash', limitedLabel: 'אירוע קיץ', iconKey: 'shirt_hawaiian' },

  // === NEW PANTS & BOTTOMS ===
  { id: 'pants_none', slot: 'pants', name: 'ללא מכנסיים', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  { id: 'pants_snow_overalls', slot: 'pants', name: 'אוברול פתיתי שלג', description: 'אוברול ג׳ינס כחול חמוד עם פתית שלג וכפתורי זהב', priceCoins: 165, swatch: '#2563EB', secondary: '#FBBF24', rarity: 'rare', source: 'shop', iconKey: 'overalls_blue' },
  { id: 'pants_cargo_blue', slot: 'pants', name: 'מכנסי מטיילים', description: 'מכנסי הרפתקאות נוחים לכל אי במפה', priceCoins: 110, swatch: '#1D4ED8', secondary: '#93C5FD', rarity: 'common', source: 'shop', iconKey: 'pants_cargo' },
  { id: 'pants_dojo_trousers', slot: 'pants', name: 'מכנסי אלופי הדוג׳ו', description: 'מכנסי קרב רשמיים עם חגורת זהב', priceCoins: 210, swatch: '#1E293B', secondary: '#F59E0B', rarity: 'epic', source: 'rotating', limitedLabel: 'זמן מוגבל', iconKey: 'pants_dojo' },
  { id: 'pants_star_joggers', slot: 'pants', name: 'מכנסי כוכב סגולים', description: 'מכנסי ספורט נוצצים לפסטיבל החורף', priceCoins: 195, swatch: '#6D28D9', secondary: '#DDD6FE', rarity: 'rare', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'pants_stars' },
  { id: 'pants_royal_pants', slot: 'pants', name: 'מכנסי אבירות מלוכה', description: 'מכנסי שריון מוזהבים לאגדות בלבד', priceCoins: 360, swatch: '#7C3AED', secondary: '#FBBF24', rarity: 'legendary', source: 'rotating', limitedLabel: 'אגדי מתחלף', iconKey: 'pants_royal' },
  { id: 'pants_summer_shorts', slot: 'pants', name: 'מכנסי גלישה קצרים', description: 'מהדורת הקיץ של האיים', priceCoins: 120, swatch: '#0EA5E9', secondary: '#FDE047', rarity: 'common', source: 'event', eventId: 'summer_splash', limitedLabel: 'אירוע קיץ', iconKey: 'shorts_summer' },

  // === NEW SHOES & SOCKS ===
  { id: 'shoes_none', slot: 'shoes', name: 'ללא נעליים', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  { id: 'shoes_purple_sneakers', slot: 'shoes', name: 'סניקרס סגולות-לבנות', description: 'נעלי ספורט מגניבות להסתובבות בעיירה', priceCoins: 125, swatch: '#7C3AED', secondary: '#FFFFFF', rarity: 'common', source: 'shop', iconKey: 'sneakers_purple' },
  { id: 'shoes_snow_socks', slot: 'shoes', name: 'גרבי פתיתים חמות', description: 'גרביים סגולות עם פתיתי שלג לבנים', priceCoins: 95, swatch: '#9333EA', secondary: '#E9D5FF', rarity: 'common', source: 'shop', iconKey: 'socks_snow' },
  { id: 'shoes_ice_skates', slot: 'shoes', name: 'מחלקי קרח נוצצים', description: 'מושלם להחלקה על האגם הקפוא!', priceCoins: 230, swatch: '#38BDF8', secondary: '#FFFFFF', rarity: 'epic', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'skates_ice' },
  { id: 'shoes_ember_boots', slot: 'shoes', name: 'מגפי לבה בוערים', description: 'מגפי אש מחוזקים מאי הר הגעש', priceCoins: 310, swatch: '#DC2626', secondary: '#FB923C', rarity: 'epic', source: 'rotating', limitedLabel: 'זמן מוגבל', iconKey: 'boots_ember' },
  { id: 'shoes_golden_boots', slot: 'shoes', name: 'מגפי המלך המוזהבים', description: 'מגפי פאר אגדיים שמבריקים בכל צעד', priceCoins: 450, swatch: '#F59E0B', secondary: '#FEF08A', rarity: 'legendary', source: 'rotating', limitedLabel: 'אגדי מתחלף', iconKey: 'boots_gold' },
  { id: 'shoes_flip_flops', slot: 'shoes', name: 'כפכפי חוף טורקיז', description: 'כפכפי קיץ צבעוניים', priceCoins: 80, swatch: '#14B8A6', secondary: '#FDE047', rarity: 'common', source: 'event', eventId: 'summer_splash', limitedLabel: 'אירוע קיץ', iconKey: 'flip_flops' },

  // === NEW GLASSES ===
  { id: 'glasses_none', slot: 'glasses', name: 'ללא משקפיים', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  { id: 'glasses_cool_purple', slot: 'glasses', name: 'משקפי שמש סגולים', description: 'סטייל קלאסי של עיירת השלג', priceCoins: 110, swatch: '#1E1B4B', secondary: '#A855F7', rarity: 'rare', source: 'shop', iconKey: 'glasses_purple' },
  { id: 'glasses_star_shades', slot: 'glasses', name: 'משקפי כוכבים זהובים', description: 'לאלופי האופנה והחגיגות!', priceCoins: 240, swatch: '#F59E0B', secondary: '#FEF08A', rarity: 'epic', source: 'event', eventId: 'special_celebration', limitedLabel: 'אירוע מיוחד', iconKey: 'glasses_stars' },
  { id: 'glasses_nerd_round', slot: 'glasses', name: 'משקפיים עגולים חכמים', description: 'לגאונים וחובבי חידות', priceCoins: 85, swatch: '#0F172A', secondary: '#BAE6FD', rarity: 'common', source: 'shop', iconKey: 'glasses_round' },
  { id: 'glasses_snow_goggles', slot: 'glasses', name: 'משקפי סקי מקצועיים', description: 'עמידים בפני סופות שלג', priceCoins: 185, swatch: '#0284C7', secondary: '#7DD3FC', rarity: 'rare', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'goggles_snow' },
  { id: 'glasses_heart_pink', slot: 'glasses', name: 'משקפי לב ורודים', description: 'לוק מתוק ושמח במיוחד', priceCoins: 175, swatch: '#EC4899', secondary: '#FBCFE8', rarity: 'rare', source: 'rotating', limitedLabel: 'זמן מוגבל', iconKey: 'glasses_heart' },
  { id: 'glasses_cyber_visor', slot: 'glasses', name: 'ויזור קריסטל עתידני', description: 'משקפי הולוגרמה נדירים ברוטציה', priceCoins: 390, swatch: '#06B6D4', secondary: '#A855F7', rarity: 'legendary', source: 'rotating', limitedLabel: 'אגדי מתחלף', iconKey: 'glasses_visor' },

  // === NEW COSTUMES ===
  { id: 'costume_none', slot: 'costume', name: 'ללא תחפושת', priceCoins: 0, rarity: 'common', freeStarter: true, source: 'starter', iconKey: 'none' },
  {
    id: 'costume_cardboard',
    slot: 'costume',
    name: 'תחפושת הקרטון',
    description: 'פריט סודי ומצחיק! לא ניתן לקנות בחנות.',
    priceCoins: 0,
    swatch: '#D97706',
    secondary: '#FDE68A',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'world_object',
    secretHint: 'חפש קופסת קרטון חשודה בתוך אורן לה-שיק (חנות בגדים אהובה) ולחץ עליה!',
    iconKey: 'costume_cardboard',
  },
  { id: 'costume_snowman', slot: 'costume', name: 'תחפושת איש שלג', description: 'תחפושת חורף מלאה עם גזר וכובע', priceCoins: 350, swatch: '#F8FAFC', secondary: '#F97316', rarity: 'epic', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'costume_snowman' },
  { id: 'costume_ghost', slot: 'costume', name: 'תחפושת רוח שובבה', description: 'תחפושת ליל כל הקדושים שמרחפת בשמחה', priceCoins: 320, swatch: '#EDE9FE', secondary: '#7C3AED', rarity: 'epic', source: 'event', eventId: 'halloween_night', limitedLabel: 'ליל כל הקדושים', iconKey: 'costume_ghost' },
  { id: 'costume_dragon', slot: 'costume', name: 'תחפושת דרקון אש', description: 'וואנזי דרקון אפי ברוטציית החנות', priceCoins: 460, swatch: '#EF4444', secondary: '#FDE047', rarity: 'legendary', source: 'rotating', limitedLabel: 'אגדי מתחלף', iconKey: 'costume_dragon' },
  { id: 'costume_royal_knight', slot: 'costume', name: 'שריון אביר הממלכה', description: 'תחפושת מלאה עם סמל מוזהב מהדורה מוגבלת', priceCoins: 540, swatch: '#3B82F6', secondary: '#FBBF24', rarity: 'legendary', source: 'rotating', limitedLabel: 'אגדי מתחלף', iconKey: 'costume_knight' },

  // === NEW HATS (Event & Secret) ===
  { id: 'hat_winter_snowflake', slot: 'hat', name: 'כובע פונפון פתיתים', description: 'כובע תכלת חורפי עם פתית שלג לבן', priceCoins: 115, swatch: '#0EA5E9', secondary: '#FFFFFF', rarity: 'rare', source: 'event', eventId: 'winter_fest', limitedLabel: 'פסטיבל חורף', iconKey: 'beanie_blue' },
  { id: 'hat_witch_halloween', slot: 'hat', name: 'כובע מכשפת ירח', description: 'מהדורת ליל כל הקדושים המוגבלת', priceCoins: 245, swatch: '#581C87', secondary: '#FB923C', rarity: 'epic', source: 'event', eventId: 'halloween_night', limitedLabel: 'ליל כל הקדושים', iconKey: 'hat_witch' },
  { id: 'hat_party_cone', slot: 'hat', name: 'כובע יום הולדת מנצנץ', description: 'לכבוד חגיגת הכוכבים של GAMEZONE', priceCoins: 150, swatch: '#EC4899', secondary: '#FDE047', rarity: 'special', source: 'event', eventId: 'special_celebration', limitedLabel: 'אירוע מיוחד', iconKey: 'hat_party' },
  { id: 'hat_summer_sunhat', slot: 'hat', name: 'כובע קש קיצי', description: 'מגן מהשמש באיים הטרופיים', priceCoins: 130, swatch: '#FCD34D', secondary: '#14B8A6', rarity: 'common', source: 'event', eventId: 'summer_splash', limitedLabel: 'אירוע קיץ', iconKey: 'hat_sun' },
  {
    id: 'hat_lost_king_crown',
    slot: 'hat',
    name: 'כתר המלך האבוד',
    description: 'כתר אגדי עתיק שמתקבל אך ורק מפתרון חידת המלך!',
    priceCoins: 0,
    swatch: '#FBBF24',
    secondary: '#A855F7',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'riddle',
    secretHint: 'פתור את חידת המלך האבוד בלשונית הפריטים הסודיים!',
    iconKey: 'crown_lost_king',
  },
  {
    id: 'hat_volcano_horns',
    slot: 'hat',
    name: 'קרני הגעש',
    description: 'קרני להבה סודיות לאמיצים שחוקרים את אי הר הגעש.',
    priceCoins: 0,
    swatch: '#EA580C',
    secondary: '#FEF08A',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'challenge',
    secretHint: 'גלה את חותם מערת הדרקון באי הר הגעש ואסוף את מטמון הלבה!',
    iconKey: 'horns_volcano',
  },
  {
    id: 'hat_secret_detective',
    slot: 'hat',
    name: 'כובע בלש החורף',
    description: 'התגלה ליד האזור הסודי בעיירת השלג.',
    priceCoins: 0,
    swatch: '#475569',
    secondary: '#38BDF8',
    rarity: 'epic',
    source: 'secret',
    secretMethod: 'world_object',
    secretHint: 'חפש את האובייקט הנסתר ליד האגם והמזרקה בעיירת השלג!',
    iconKey: 'hat_detective',
  },

  // === NEW OUTPITS / CAPES ===
  { id: 'outfit_royal_purple_cape', slot: 'outfit', name: 'גלימת סגול מלכותית', description: 'גלימה סגולה עם סיכת זהב מבריקה', priceCoins: 290, swatch: '#9333EA', secondary: '#FBBF24', rarity: 'epic', source: 'shop', iconKey: 'cape_purple' },
  {
    id: 'outfit_crystal_cloak',
    slot: 'outfit',
    name: 'גלימת הקריסטל הסודית',
    description: 'גלימה זוהרת לחוקרי אי הקריסטל ואספני אופנה.',
    priceCoins: 0,
    swatch: '#06B6D4',
    secondary: '#E0F2FE',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'quest',
    secretHint: 'גלה את מנסרת הירח באי הקריסטל וצבור לפחות 5 פריטי אופנה!',
    iconKey: 'cloak_crystal',
  },

  // === NEW ACCESSORIES (Matching reference icons!) ===
  { id: 'acc_snow_backpack', slot: 'accessory', name: 'תיק פתית שלג סגול', description: 'תיק גב צבעוני ומרווח להרפתקאות', priceCoins: 145, swatch: '#7C3AED', secondary: '#FFFFFF', rarity: 'rare', source: 'shop', iconKey: 'backpack_purple' },
  { id: 'acc_blue_headphones', slot: 'accessory', name: 'אוזניות קרח אלחוטיות', description: 'מוזיקה צלולה גם באמצע סופת שלג', priceCoins: 195, swatch: '#0284C7', secondary: '#BAE6FD', rarity: 'epic', source: 'rotating', limitedLabel: 'זמן מוגבל', iconKey: 'headphones_blue' },
  { id: 'acc_purple_bowtie', slot: 'accessory', name: 'פפיון סגול מהודר', description: 'נגיעה אלגנטית לכל מסיבה בעיירה', priceCoins: 85, swatch: '#A855F7', secondary: '#F3E8FF', rarity: 'common', source: 'shop', iconKey: 'bowtie_purple' },
  { id: 'acc_gold_belt', slot: 'accessory', name: 'חגורת אבזם מוזהבת', description: 'חגורה אופנתית עם אבזם זהב מבריק', priceCoins: 115, swatch: '#6D28D9', secondary: '#FBBF24', rarity: 'rare', source: 'shop', iconKey: 'belt_gold' },
  { id: 'acc_fluffy_tail', slot: 'accessory', name: 'זנב פלאפי סגול-שלג', description: 'זנב פרוותי ורך עם קצה לבן', priceCoins: 155, swatch: '#9333EA', secondary: '#FFFFFF', rarity: 'rare', source: 'shop', iconKey: 'tail_fluffy' },
  { id: 'acc_star_wand', slot: 'accessory', name: 'שרביט הכוכב הקסום', description: 'מפיץ ניצוצות כחולים בכל הנפה!', priceCoins: 270, swatch: '#38BDF8', secondary: '#A855F7', rarity: 'epic', source: 'event', eventId: 'special_celebration', limitedLabel: 'אירוע מיוחד', iconKey: 'wand_star' },
  { id: 'acc_purple_balloon', slot: 'accessory', name: 'בלון סגול מרחף', description: 'בלון חגיגי שצף מעל הכתף שלך', priceCoins: 90, swatch: '#A855F7', secondary: '#DDD6FE', rarity: 'common', source: 'shop', iconKey: 'balloon_purple' },
  { id: 'acc_bat_wings', slot: 'accessory', name: 'כנפי עטלף סגולות', description: 'כנפיים מסתוריות לליל כל הקדושים', priceCoins: 340, swatch: '#6B21A8', secondary: '#1E1B4B', rarity: 'epic', source: 'event', eventId: 'halloween_night', limitedLabel: 'ליל כל הקדושים', iconKey: 'bat_wings' },
  { id: 'acc_candy_bucket', slot: 'accessory', name: 'דלי ממתקים מכושף', description: 'מלא בסוכריות צבעוניות לליל כל הקדושים', priceCoins: 140, swatch: '#F97316', secondary: '#A855F7', rarity: 'rare', source: 'event', eventId: 'halloween_night', limitedLabel: 'ליל כל הקדושים', iconKey: 'candy_bucket' },
  {
    id: 'acc_ice_wings_secret',
    slot: 'accessory',
    name: 'כנפי הקרח האגדיות',
    description: 'פריט סודי מיוחד! ניתן להשגה רק דרך משימות ממלכת הקרח.',
    priceCoins: 0,
    swatch: '#7DD3FC',
    secondary: '#FFFFFF',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'quest',
    secretHint: 'גלה את פנס האורורה בממלכת הקרח ואסוף את תיבת הקרח המלכותית!',
    iconKey: 'wings_ice_secret',
  },
  {
    id: 'acc_explorer_wand',
    slot: 'accessory',
    name: 'שרביט שליט האיים',
    description: 'פרס הישג עליון לגילוי כל 5 הסודות בארכיפלג!',
    priceCoins: 0,
    swatch: '#FDE047',
    secondary: '#EC4899',
    rarity: 'special',
    source: 'secret',
    secretMethod: 'achievement',
    secretHint: 'גלה את כל 5 הסודות החבויים באיים כדי לפתוח את השרביט המיוחד!',
    iconKey: 'wand_explorer',
  },
  ...CUSTOM_CLOTHING_ITEMS,
];

export const COSMETIC_MAP = new Map<string, CosmeticItem>(COSMETIC_ITEMS.map((i) => [i.id, i]));

/** Deterministic 6-hour rotating shop selection */
export function getActiveFashionRotation(nowMs: number = Date.now()) {
  const rotationIndex = Math.floor(nowMs / SHOP_ROTATION_MS);
  const nextRotationAt = (rotationIndex + 1) * SHOP_ROTATION_MS;
  const rotatingPool = COSMETIC_ITEMS.filter((i) => i.source === 'rotating');
  // Always keep at least 6 rotating items available, rotating order deterministically every cycle
  const targetCount = Math.min(rotatingPool.length, 6);
  const rotatingItemIds: string[] = [];
  if (rotatingPool.length > 0) {
    const start = ((rotationIndex * 3) % rotatingPool.length + rotatingPool.length) % rotatingPool.length;
    for (let k = 0; k < targetCount; k++) {
      rotatingItemIds.push(rotatingPool[(start + k) % rotatingPool.length].id);
    }
  }
  return {
    rotationId: `rot_${rotationIndex}`,
    rotationIndex,
    nextRotationAt,
    serverNow: nowMs,
    rotatingItemIds,
  };
}

export function isFashionEventActive(eventId?: string): boolean {
  if (!eventId) return false;
  const ev = FASHION_EVENTS.find((e) => e.id === eventId);
  return Boolean(ev?.isActiveNow);
}

export function canPurchaseCosmeticNow(item: CosmeticItem, nowMs: number = Date.now()): { ok: boolean; reason?: string } {
  if (item.freeStarter) return { ok: true };
  if (item.source === 'secret') {
    return { ok: false, reason: 'פריט סודי! אי אפשר לקנות אותו בחנות — השלם את המשימה או החידה כדי לפתוח אותו.' };
  }
  if (item.source === 'event') {
    if (!isFashionEventActive(item.eventId)) {
      return { ok: false, reason: 'הפריט זמין רק במהלך האירוע העונתי שלו.' };
    }
    return { ok: true };
  }
  if (item.source === 'rotating') {
    const rot = getActiveFashionRotation(nowMs);
    if (!rot.rotatingItemIds.includes(item.id)) {
      return { ok: false, reason: 'הפריט לא נמצא בקטלוג המתחלף הנוכחי. המתן להחלפת הקטלוג!' };
    }
    return { ok: true };
  }
  return { ok: true };
}

export const HOME_DECOR_ITEMS: HomeDecorItem[] = [
  // Sheet 1 — 43 exact extracted furniture assets
  { id: 'furn_s1_00', name: 'מיטת עץ כחולה', priceCoins: 180, rarity: 'rare', kind: 'sofa', category: 'beds', image: '/assets/furniture/s1_00.png', widthPx: 148, color: '#2563EB' },
  { id: 'furn_s1_01', name: 'מיטת כוכב ורודה', priceCoins: 180, rarity: 'rare', kind: 'sofa', category: 'beds', image: '/assets/furniture/s1_01.png', widthPx: 138, color: '#EC4899' },
  { id: 'furn_s1_02', name: 'ספה כחולה עם כריות', priceCoins: 220, rarity: 'rare', kind: 'sofa', category: 'seating', image: '/assets/furniture/s1_02.png', widthPx: 162, color: '#2563EB' },
  { id: 'furn_s1_03', name: 'כורסה כחולה מרופדת', priceCoins: 150, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s1_03.png', widthPx: 108, color: '#3B82F6' },
  { id: 'furn_s1_04', name: 'ספריית עץ עם עציץ', priceCoins: 190, rarity: 'rare', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s1_04.png', widthPx: 102, color: '#92400E' },
  { id: 'furn_s1_05', name: 'ארון בגדים מעץ', priceCoins: 210, rarity: 'rare', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s1_05.png', widthPx: 106, color: '#B45309' },
  { id: 'furn_s1_06', name: 'שולחן עגול עם מפה כחולה', priceCoins: 120, rarity: 'common', kind: 'table', category: 'tables', image: '/assets/furniture/s1_06.png', widthPx: 118, color: '#3B82F6' },
  { id: 'furn_s1_07', name: 'כיסא עץ עם כרית כחולה', priceCoins: 75, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s1_07.png', widthPx: 74, color: '#B45309' },
  { id: 'furn_s1_08', name: 'שולחן סלון עם מפית', priceCoins: 110, rarity: 'common', kind: 'table', category: 'tables', image: '/assets/furniture/s1_08.png', widthPx: 126, color: '#A855F7' },
  { id: 'furn_s1_09', name: 'טלוויזיה ומזנון עץ', priceCoins: 290, rarity: 'epic', kind: 'trophy', category: 'decor', image: '/assets/furniture/s1_09.png', widthPx: 136, color: '#334155' },
  { id: 'furn_s1_10', name: 'מנורת עמידה צהובה', priceCoins: 95, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s1_10.png', widthPx: 64, color: '#FBBF24' },
  { id: 'furn_s1_11', name: 'אח לבנים חמימה', priceCoins: 300, rarity: 'epic', kind: 'fireplace', category: 'lighting', image: '/assets/furniture/s1_11.png', widthPx: 138, color: '#EA580C' },
  { id: 'furn_s1_12', name: 'עציץ עלים בכלי צהוב', priceCoins: 85, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_12.png', widthPx: 88, color: '#10B981' },
  { id: 'furn_s1_13', name: 'מקרר פתיתי שלג', priceCoins: 240, rarity: 'rare', kind: 'bookshelf', category: 'kitchen', image: '/assets/furniture/s1_13.png', widthPx: 98, color: '#38BDF8' },
  { id: 'furn_s1_14', name: 'תנור גז עם סיר כחול', priceCoins: 230, rarity: 'rare', kind: 'table', category: 'kitchen', image: '/assets/furniture/s1_14.png', widthPx: 104, color: '#64748B' },
  { id: 'furn_s1_15', name: 'ארון כיור למטבח', priceCoins: 200, rarity: 'rare', kind: 'table', category: 'kitchen', image: '/assets/furniture/s1_15.png', widthPx: 132, color: '#B45309' },
  { id: 'furn_s1_16', name: 'מתלה תבלינים ומחבתות', priceCoins: 110, rarity: 'common', kind: 'poster', category: 'kitchen', image: '/assets/furniture/s1_16.png', widthPx: 92, isWallItem: true, color: '#92400E' },
  { id: 'furn_s1_17', name: 'פינת אוכל משובצת', priceCoins: 210, rarity: 'rare', kind: 'table', category: 'tables', image: '/assets/furniture/s1_17.png', widthPx: 138, color: '#EF4444' },
  { id: 'furn_s1_18', name: 'דלת עץ חמימה', priceCoins: 130, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_18.png', widthPx: 88, isWallItem: true, color: '#92400E' },
  { id: 'furn_s1_19', name: 'חלון שלג עם וילונות אדומים', priceCoins: 160, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_19.png', widthPx: 116, isWallItem: true, color: '#DC2626' },
  { id: 'furn_s1_20', name: 'מתלה מעילים עם כובע', priceCoins: 95, rarity: 'common', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s1_20.png', widthPx: 58, color: '#B45309' },
  { id: 'furn_s1_21', name: 'שידת כיור ומראה', priceCoins: 175, rarity: 'rare', kind: 'table', category: 'bath', image: '/assets/furniture/s1_21.png', widthPx: 88, color: '#0EA5E9' },
  { id: 'furn_s1_22', name: 'מדף מגבות לאמבטיה', priceCoins: 85, rarity: 'common', kind: 'poster', category: 'bath', image: '/assets/furniture/s1_22.png', widthPx: 88, isWallItem: true, color: '#38BDF8' },
  { id: 'furn_s1_23', name: 'שטיח אובאלי סגול', priceCoins: 140, rarity: 'rare', kind: 'rug', category: 'rugs', image: '/assets/furniture/s1_23.png', widthPx: 196, isRug: true, color: '#8B5CF6' },
  { id: 'furn_s1_24', name: 'שידת לילה עם מנורה כחולה', priceCoins: 125, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s1_24.png', widthPx: 64, color: '#38BDF8' },
  { id: 'furn_s1_25', name: 'שעון קיר עגול', priceCoins: 80, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_25.png', widthPx: 64, isWallItem: true, color: '#92400E' },
  { id: 'furn_s1_26', name: 'אמבטיה עם וילון כחול', priceCoins: 280, rarity: 'epic', kind: 'aquarium', category: 'bath', image: '/assets/furniture/s1_26.png', widthPx: 152, color: '#38BDF8' },
  { id: 'furn_s1_27', name: 'עציץ ירוק בכלי כחול', priceCoins: 70, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_27.png', widthPx: 64, color: '#10B981' },
  { id: 'furn_s1_28', name: 'עציץ פרחים אדומים', priceCoins: 75, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_28.png', widthPx: 60, color: '#EF4444' },
  { id: 'furn_s1_29', name: 'אסלה לבנה', priceCoins: 130, rarity: 'common', kind: 'table', category: 'bath', image: '/assets/furniture/s1_29.png', widthPx: 74, color: '#CBD5E1' },
  { id: 'furn_s1_30', name: 'עציץ לב קטן', priceCoins: 65, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_30.png', widthPx: 56, color: '#F97316' },
  { id: 'furn_s1_31', name: 'סל כביסה קלוע', priceCoins: 80, rarity: 'common', kind: 'bookshelf', category: 'bath', image: '/assets/furniture/s1_31.png', widthPx: 72, color: '#D97706' },
  { id: 'furn_s1_32', name: 'מראת עמידה מעץ', priceCoins: 115, rarity: 'common', kind: 'poster', category: 'decor', image: '/assets/furniture/s1_32.png', widthPx: 58, color: '#38BDF8' },
  { id: 'furn_s1_33', name: 'שטיח לב ורוד', priceCoins: 90, rarity: 'common', kind: 'rug', category: 'rugs', image: '/assets/furniture/s1_33.png', widthPx: 114, isRug: true, color: '#EC4899' },
  { id: 'furn_s1_34', name: 'אגרטל חיטה כחול', priceCoins: 70, rarity: 'common', kind: 'bonsai', category: 'decor', image: '/assets/furniture/s1_34.png', widthPx: 54, color: '#38BDF8' },
  { id: 'furn_s1_35', name: 'ערימת ספרי קסם', priceCoins: 60, rarity: 'common', kind: 'bookshelf', category: 'decor', image: '/assets/furniture/s1_35.png', widthPx: 68, color: '#F59E0B' },
  { id: 'furn_s1_36', name: 'פוף אדום רך', priceCoins: 110, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s1_36.png', widthPx: 74, color: '#EF4444' },
  { id: 'furn_s1_37', name: 'דובי צעצוע מתוק', priceCoins: 85, rarity: 'common', kind: 'snowglobe', category: 'decor', image: '/assets/furniture/s1_37.png', widthPx: 62, color: '#D97706' },
  { id: 'furn_s1_38', name: 'עציץ עלים צהוב-כתום', priceCoins: 70, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_38.png', widthPx: 64, color: '#F59E0B' },
  { id: 'furn_s1_39', name: 'תמונת הרים מושלגים', priceCoins: 110, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_39.png', widthPx: 74, isWallItem: true, color: '#38BDF8' },
  { id: 'furn_s1_40', name: 'מסגרת עץ קלאסית', priceCoins: 65, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_40.png', widthPx: 60, isWallItem: true, color: '#B45309' },
  { id: 'furn_s1_41', name: 'דגל כוכב כחול', priceCoins: 75, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s1_41.png', widthPx: 58, isWallItem: true, color: '#2563EB' },
  { id: 'furn_s1_42', name: 'עששית עץ זוהרת', priceCoins: 95, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s1_42.png', widthPx: 48, color: '#FBBF24' },

  // Sheet 2 — 40 exact extracted furniture assets
  { id: 'furn_s2_00', name: 'אח אבן עם נר וצמח', priceCoins: 320, rarity: 'epic', kind: 'fireplace', category: 'lighting', image: '/assets/furniture/s2_00.png', widthPx: 148, color: '#F97316' },
  { id: 'furn_s2_01', name: 'ספרייה רחבה עם מטפס', priceCoins: 250, rarity: 'rare', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s2_01.png', widthPx: 144, color: '#92400E' },
  { id: 'furn_s2_02', name: 'טלוויזיה וקונסולת משחק', priceCoins: 340, rarity: 'epic', kind: 'trophy', category: 'decor', image: '/assets/furniture/s2_02.png', widthPx: 148, color: '#334155' },
  { id: 'furn_s2_03', name: 'אקווריום דגים זוהר', priceCoins: 360, rarity: 'epic', kind: 'aquarium', category: 'pets', image: '/assets/furniture/s2_03.png', widthPx: 146, color: '#0EA5E9' },
  { id: 'furn_s2_04', name: 'כיסא נדנדה תלוי ימין', priceCoins: 260, rarity: 'epic', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_04.png', widthPx: 102, color: '#D97706' },
  { id: 'furn_s2_05', name: 'תיבת אוצר מוזהבת', priceCoins: 290, rarity: 'epic', kind: 'trophy', category: 'storage', image: '/assets/furniture/s2_05.png', widthPx: 112, color: '#F59E0B' },
  { id: 'furn_s2_06', name: 'כיסא נדנדה תלוי שמאל', priceCoins: 260, rarity: 'epic', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_06.png', widthPx: 102, color: '#D97706' },
  { id: 'furn_s2_07', name: 'ערסל כחול על עמודים', priceCoins: 240, rarity: 'rare', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_07.png', widthPx: 162, color: '#2563EB' },
  { id: 'furn_s2_08', name: 'מיטת אפריון כחולה', priceCoins: 380, rarity: 'legendary', kind: 'throne', category: 'beds', image: '/assets/furniture/s2_08.png', widthPx: 152, color: '#0284C7' },
  { id: 'furn_s2_09', name: 'כורסה כחולה מפנקת', priceCoins: 160, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_09.png', widthPx: 108, color: '#2563EB' },
  { id: 'furn_s2_10', name: 'פוף ענן כחול', priceCoins: 115, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_10.png', widthPx: 88, color: '#3B82F6' },
  { id: 'furn_s2_11', name: 'שולחן קפה עגול', priceCoins: 130, rarity: 'common', kind: 'table', category: 'tables', image: '/assets/furniture/s2_11.png', widthPx: 108, color: '#A855F7' },
  { id: 'furn_s2_12', name: 'שרפרף כחול מרופד', priceCoins: 75, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s2_12.png', widthPx: 72, color: '#3B82F6' },
  { id: 'furn_s2_13', name: 'פינת אוכל חגיגית כחולה', priceCoins: 310, rarity: 'epic', kind: 'table', category: 'tables', image: '/assets/furniture/s2_13.png', widthPx: 204, color: '#2563EB' },
  { id: 'furn_s2_14', name: 'שידה עם מנורה ועציץ', priceCoins: 155, rarity: 'rare', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s2_14.png', widthPx: 112, color: '#FBBF24' },
  { id: 'furn_s2_15', name: 'מנורת עמידה כחולה', priceCoins: 105, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s2_15.png', widthPx: 64, color: '#38BDF8' },
  { id: 'furn_s2_16', name: 'ספרייה צרה עם מטפס', priceCoins: 175, rarity: 'rare', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s2_16.png', widthPx: 90, color: '#92400E' },
  { id: 'furn_s2_17', name: 'מדף קיר עם כוכב זוהר', priceCoins: 140, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_17.png', widthPx: 120, isWallItem: true, color: '#F59E0B' },
  { id: 'furn_s2_18', name: 'ארונית צד עם פרחים', priceCoins: 150, rarity: 'common', kind: 'table', category: 'storage', image: '/assets/furniture/s2_18.png', widthPx: 88, color: '#B45309' },
  { id: 'furn_s2_19', name: 'מתלה מעילים וצעיף', priceCoins: 115, rarity: 'common', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s2_19.png', widthPx: 78, color: '#3B82F6' },
  { id: 'furn_s2_20', name: 'שטיח פתית שלג כחול', priceCoins: 150, rarity: 'rare', kind: 'rug', category: 'rugs', image: '/assets/furniture/s2_20.png', widthPx: 204, isRug: true, color: '#0284C7' },
  { id: 'furn_s2_21', name: 'שטיח פרווה לבן רך', priceCoins: 145, rarity: 'rare', kind: 'rug', category: 'rugs', image: '/assets/furniture/s2_21.png', widthPx: 164, isRug: true, color: '#E2E8F0' },
  { id: 'furn_s2_22', name: 'שטיח כף רגל כחול', priceCoins: 95, rarity: 'common', kind: 'rug', category: 'pets', image: '/assets/furniture/s2_22.png', widthPx: 108, isRug: true, color: '#38BDF8' },
  { id: 'furn_s2_23', name: 'עציץ בכלי פסים כחול', priceCoins: 80, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s2_23.png', widthPx: 68, color: '#10B981' },
  { id: 'furn_s2_24', name: 'פנס רצפה קטן', priceCoins: 85, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s2_24.png', widthPx: 54, color: '#FBBF24' },
  { id: 'furn_s2_25', name: 'אגרטל פרחים לבנים', priceCoins: 75, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s2_25.png', widthPx: 58, color: '#38BDF8' },
  { id: 'furn_s2_26', name: 'עציץ צהוב-כחול חגיגי', priceCoins: 85, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s2_26.png', widthPx: 72, color: '#F59E0B' },
  { id: 'furn_s2_27', name: 'פמוט שלושה נרות', priceCoins: 130, rarity: 'rare', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s2_27.png', widthPx: 54, color: '#FDE047' },
  { id: 'furn_s2_28', name: 'עששית ברונזה חמימה', priceCoins: 110, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s2_28.png', widthPx: 56, color: '#D97706' },
  { id: 'furn_s2_29', name: 'עציץ בכלי טורקיז', priceCoins: 75, rarity: 'common', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s2_29.png', widthPx: 68, color: '#06B6D4' },
  { id: 'furn_s2_30', name: 'תמונת הרים ממוסגרת', priceCoins: 120, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_30.png', widthPx: 92, isWallItem: true, color: '#0EA5E9' },
  { id: 'furn_s2_31', name: 'חלון קשת להרי שלג', priceCoins: 185, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_31.png', widthPx: 108, isWallItem: true, color: '#38BDF8' },
  { id: 'furn_s2_32', name: 'חלון עגול מעץ', priceCoins: 135, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_32.png', widthPx: 82, isWallItem: true, color: '#B45309' },
  { id: 'furn_s2_33', name: 'וילון כחול מהודר', priceCoins: 125, rarity: 'common', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_33.png', widthPx: 96, isWallItem: true, color: '#2563EB' },
  { id: 'furn_s2_34', name: 'דלת קשת מעץ', priceCoins: 155, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_34.png', widthPx: 88, isWallItem: true, color: '#92400E' },
  { id: 'furn_s2_35', name: 'מיטת חיות ורודה', priceCoins: 140, rarity: 'common', kind: 'rug', category: 'pets', image: '/assets/furniture/s2_35.png', widthPx: 104, color: '#EC4899' },
  { id: 'furn_s2_36', name: 'מתקן גירוד לחתול', priceCoins: 195, rarity: 'rare', kind: 'bookshelf', category: 'pets', image: '/assets/furniture/s2_36.png', widthPx: 88, color: '#3B82F6' },
  { id: 'furn_s2_37', name: 'קערת אוכל לחיות מחמד', priceCoins: 65, rarity: 'common', kind: 'snowglobe', category: 'pets', image: '/assets/furniture/s2_37.png', widthPx: 66, color: '#2563EB' },
  { id: 'furn_s2_38', name: 'מלונת עץ כחולה', priceCoins: 220, rarity: 'rare', kind: 'trophy', category: 'pets', image: '/assets/furniture/s2_38.png', widthPx: 104, color: '#2563EB' },
  { id: 'furn_s2_39', name: 'עכבר צעצוע אפור', priceCoins: 45, rarity: 'common', kind: 'snowglobe', category: 'pets', image: '/assets/furniture/s2_39.png', widthPx: 54, color: '#94A3B8' },

  // Legacy aliases so any previously placed furniture in existing DB records still renders with exact extracted artwork
  { id: 'decor_rug_blue', name: 'שטיח פתית שלג כחול', priceCoins: 150, rarity: 'common', kind: 'rug', category: 'rugs', image: '/assets/furniture/s2_20.png', widthPx: 204, isRug: true, legacy: true, color: '#3B82F6' },
  { id: 'decor_sofa_cozy', name: 'ספה כחולה עם כריות', priceCoins: 220, rarity: 'common', kind: 'sofa', category: 'seating', image: '/assets/furniture/s1_02.png', widthPx: 162, legacy: true, color: '#3B82F6' },
  { id: 'decor_lantern', name: 'עששית עץ זוהרת', priceCoins: 95, rarity: 'common', kind: 'lantern', category: 'lighting', image: '/assets/furniture/s1_42.png', widthPx: 48, legacy: true, color: '#FBBF24' },
  { id: 'decor_table', name: 'שולחן קפה עגול', priceCoins: 130, rarity: 'common', kind: 'table', category: 'tables', image: '/assets/furniture/s2_11.png', widthPx: 108, legacy: true, color: '#B45309' },
  { id: 'decor_bonsai', name: 'עציץ עלים בכלי צהוב', priceCoins: 85, rarity: 'rare', kind: 'bonsai', category: 'plants', image: '/assets/furniture/s1_12.png', widthPx: 88, legacy: true, color: '#10B981' },
  { id: 'decor_poster', name: 'תמונת הרים ממוסגרת', priceCoins: 120, rarity: 'rare', kind: 'poster', category: 'wall', image: '/assets/furniture/s2_30.png', widthPx: 92, isWallItem: true, legacy: true, color: '#6366F1' },
  { id: 'decor_bookshelf', name: 'ספריית עץ עם עציץ', priceCoins: 190, rarity: 'rare', kind: 'bookshelf', category: 'storage', image: '/assets/furniture/s1_04.png', widthPx: 102, legacy: true, color: '#92400E' },
  { id: 'decor_fireplace', name: 'אח אבן עם נר וצמח', priceCoins: 320, rarity: 'epic', kind: 'fireplace', category: 'lighting', image: '/assets/furniture/s2_00.png', widthPx: 148, legacy: true, color: '#EA580C' },
  { id: 'decor_aquarium', name: 'אקווריום דגים זוהר', priceCoins: 360, rarity: 'epic', kind: 'aquarium', category: 'pets', image: '/assets/furniture/s2_03.png', widthPx: 146, legacy: true, color: '#0EA5E9' },
  { id: 'decor_snowglobe', name: 'פמוט שלושה נרות', priceCoins: 130, rarity: 'epic', kind: 'snowglobe', category: 'lighting', image: '/assets/furniture/s2_27.png', widthPx: 54, legacy: true, color: '#A5B4FC' },
  { id: 'decor_trophy', name: 'תיבת אוצר מוזהבת', priceCoins: 290, rarity: 'legendary', kind: 'trophy', category: 'storage', image: '/assets/furniture/s2_05.png', widthPx: 112, legacy: true, color: '#F59E0B' },
  { id: 'decor_throne', name: 'מיטת אפריון כחולה', priceCoins: 380, rarity: 'legendary', kind: 'throne', category: 'beds', image: '/assets/furniture/s2_08.png', widthPx: 152, legacy: true, color: '#818CF8' },
];

export const CATALOG_FURNITURE_ITEMS: HomeDecorItem[] = HOME_DECOR_ITEMS.filter((i) => !i.legacy);

export const HOME_DECOR_MAP = new Map<string, HomeDecorItem>(HOME_DECOR_ITEMS.map((i) => [i.id, i]));

export const HOME_THEMES: HomeThemeItem[] = [
  {
    id: 'cabin_wood',
    name: 'מערת הקרח הקלאסית',
    priceCoins: 0,
    freeStarter: true,
    wallTop: '#2CA7E8',
    wallBottom: '#B8ECFF',
    floorTop: '#94A3D8',
    floorBottom: '#6A76B2',
    trim: '#38BDF8',
  },
  {
    id: 'ice_palace',
    name: 'זוהר הקוטב הצפוני',
    priceCoins: 220,
    wallTop: '#082F49',
    wallBottom: '#0E7490',
    floorTop: '#164E63',
    floorBottom: '#0F172A',
    trim: '#2DD4BF',
  },
  {
    id: 'dojo_warm',
    name: 'שקיעת השלג הזהובה',
    priceCoins: 260,
    wallTop: '#4C1D5F',
    wallBottom: '#F472B6',
    floorTop: '#FDE68A',
    floorBottom: '#F97316',
    trim: '#FBBF24',
  },
  {
    id: 'starry_loft',
    name: 'ליל קריסטל קוסמי',
    priceCoins: 380,
    wallTop: '#090F2E',
    wallBottom: '#312E81',
    floorTop: '#4338CA',
    floorBottom: '#1E1B4B',
    trim: '#A78BFA',
  },
];

export const HOME_THEME_MAP = new Map<string, HomeThemeItem>(HOME_THEMES.map((i) => [i.id, i]));

export const DEFAULT_HOME_ITEMS: PlacedHomeItem[] = [];

export const ISLAND_COLLECTIBLES: IslandCollectibleDef[] = [
  { islandId: 'island', name: 'תיבת אוצר אי ההרפתקאות', minCoins: 100, maxCoins: 175, xp: 40, cooldownMs: 12 * 60 * 60 * 1000 },
  { islandId: 'ice_kingdom', name: 'תיבת הקרח המלכותית', minCoins: 120, maxCoins: 185, xp: 50, cooldownMs: 12 * 60 * 60 * 1000 },
  { islandId: 'monster_forest', name: 'שללו של גזע העץ הקסום', minCoins: 110, maxCoins: 170, xp: 50, cooldownMs: 12 * 60 * 60 * 1000 },
  { islandId: 'volcano_island', name: 'מטמון קריסטל הלבה', minCoins: 130, maxCoins: 200, xp: 60, cooldownMs: 12 * 60 * 60 * 1000 },
  { islandId: 'crystal_island', name: 'אוצר בריכת הזוהר', minCoins: 125, maxCoins: 190, xp: 55, cooldownMs: 12 * 60 * 60 * 1000 },
  { islandId: 'mystery_island', name: 'מזבח הרונות העתיק', minCoins: 145, maxCoins: 220, xp: 75, cooldownMs: 12 * 60 * 60 * 1000 },
];

export const ISLAND_COLLECTIBLE_MAP = new Map<string, IslandCollectibleDef>(
  ISLAND_COLLECTIBLES.map((i) => [i.islandId, i]),
);

export const ISLAND_SECRETS: IslandSecretDef[] = [
  { id: 'secret_ice_aurora', islandId: 'ice_kingdom', name: 'פנס האורורה הנסתר', rewardCoins: 150, rewardXp: 80 },
  { id: 'secret_forest_shroom', islandId: 'monster_forest', name: 'פטריית הזוהר העתיקה', rewardCoins: 150, rewardXp: 80 },
  { id: 'secret_volcano_dragon', islandId: 'volcano_island', name: 'חותם מערת הדרקון', rewardCoins: 175, rewardXp: 90 },
  { id: 'secret_crystal_prism', islandId: 'crystal_island', name: 'מנסרת הירח הקדומה', rewardCoins: 175, rewardXp: 90 },
  { id: 'secret_mystery_alcove', islandId: 'mystery_island', name: 'הגומחה הסודית של השער', rewardCoins: 200, rewardXp: 120 },
];

export const ISLAND_SECRET_MAP = new Map<string, IslandSecretDef>(
  ISLAND_SECRETS.map((s) => [s.id, s]),
);

export const MASTER_EXPLORER_MISSION = {
  id: 'mystery_master_explorer',
  title: 'שליט חמשת האיים הנסתרים',
  rewardCoins: 500,
  rewardXp: 250,
} as const;

export const SAFE_CHAT_PRESETS = [
  { id: 'hi', text: 'שלום לכולם! 👋' },
  { id: 'battle', text: 'מי רוצה קרב בדוג׳ו? ⚔️' },
  { id: 'trade', text: 'מישהו רוצה להחליף קלפים?' },
  { id: 'gg', text: 'משחק מעולה! כל הכבוד! 🎉' },
  { id: 'home', text: 'בואו לבקר במערה שלי! 🏔️' },
  { id: 'island', text: 'מצאתי סוד חדש באיים! 🗺️' },
  { id: 'wow', text: 'איזה אוסף מטורף! ✨' },
  { id: 'fire', text: 'אני משחק אש היום! 🔥' },
  { id: 'water', text: 'מים מנצחים הכל! 💧' },
  { id: 'snow', text: 'קפוא כמו שלג! ❄️' },
] as const;

export const SAFE_CHAT_PRESET_MAP = new Map<string, string>(
  SAFE_CHAT_PRESETS.map((p) => [p.id, p.text]),
);

export const VALID_BASE_ROOMS: Set<string> = new Set([
  'plaza',
  'town_center',
  'pet_shop',
  'snow_cafe',
  'toy_shop',
  'dojo',
  'card_shop',
  'clothing_shop',
  'island',
  'arena',
  'ice_kingdom',
  'monster_forest',
  'volcano_island',
  'crystal_island',
  'mystery_island',
  'mystery_temple',
  'mystery_temple_interior',
  'mystery_forest',
  'mystery_cave',
  'mystery_excavation',
  'mystery_beach',
]);

export type EmoteCategory = 'actions' | 'moods' | 'funny' | 'elements';
export type PetEmoteReaction = 'dance' | 'sleep' | 'play' | 'cheer' | 'curious' | 'comfort' | 'none';

export interface WorldEmoteDef {
  id: string;
  glyph: string;
  label: string;
  category: EmoteCategory;
  durationMs: number;
  petReaction: PetEmoteReaction;
}

export const WORLD_EMOTE_DEFS: WorldEmoteDef[] = [
  // Core animated actions
  { id: 'dance', glyph: '💃', label: 'ריקוד', category: 'actions', durationMs: 4200, petReaction: 'dance' },
  { id: 'wave', glyph: '👋', label: 'נפנוף לשלום', category: 'actions', durationMs: 3000, petReaction: 'cheer' },
  { id: 'clap', glyph: '👏', label: 'מחיאות כפיים', category: 'actions', durationMs: 3200, petReaction: 'cheer' },
  { id: 'sleep', glyph: '😴', label: 'שינה', category: 'actions', durationMs: 5200, petReaction: 'sleep' },

  // Expressive moods
  { id: 'laugh', glyph: '😂', label: 'צחוק', category: 'moods', durationMs: 3400, petReaction: 'play' },
  { id: 'cry', glyph: '😢', label: 'בכי', category: 'moods', durationMs: 3800, petReaction: 'comfort' },
  { id: 'heart', glyph: '❤️', label: 'אהבה', category: 'moods', durationMs: 3000, petReaction: 'play' },
  { id: 'cheer', glyph: '🎉', label: 'חגיגה', category: 'moods', durationMs: 3600, petReaction: 'cheer' },

  // Funny exaggerated reactions
  { id: 'dizzy', glyph: '😵', label: 'סחרחורת', category: 'funny', durationMs: 3400, petReaction: 'curious' },
  { id: 'shock', glyph: '😱', label: 'הלם מוחלט', category: 'funny', durationMs: 2800, petReaction: 'curious' },
  { id: 'flex', glyph: '💪', label: 'שרירים ופוזה', category: 'funny', durationMs: 3200, petReaction: 'cheer' },
  { id: 'party', glyph: '🥳', label: 'שואו מטורף', category: 'funny', durationMs: 4000, petReaction: 'dance' },
  { id: 'silly', glyph: '🤪', label: 'שטויות', category: 'funny', durationMs: 3400, petReaction: 'play' },
  { id: 'dramatic', glyph: '🎭', label: 'עילפון דרמטי', category: 'funny', durationMs: 3800, petReaction: 'comfort' },

  // Legacy elemental emotes (kept for backward compatibility)
  { id: 'fire', glyph: '🔥', label: 'אש', category: 'elements', durationMs: 2800, petReaction: 'cheer' },
  { id: 'water', glyph: '💧', label: 'מים', category: 'elements', durationMs: 2800, petReaction: 'play' },
  { id: 'snow', glyph: '❄️', label: 'שלג', category: 'elements', durationMs: 2800, petReaction: 'curious' },
];

export const EMOTE_META_MAP = new Map<string, WorldEmoteDef>(
  WORLD_EMOTE_DEFS.map((def) => [def.id, def]),
);

export const VALID_EMOTES: Set<string> = new Set(WORLD_EMOTE_DEFS.map((def) => def.id));

// Basic profanity / unsafe-link sanitizer for optional short custom messages
const BLOCKED_WORDS = ['http://', 'https://', 'www.', '.com', '.net', 'discord.gg', 'fuck', 'shit', 'bitch', 'זונה', 'מזדיין', 'בן זונה'];

export function sanitizeChatMessage(raw: unknown): { ok: boolean; text?: string; error?: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'הודעה לא תקינה.' };
  const cleaned = raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { ok: false, error: 'ההודעה ריקה.' };
  if (cleaned.length > 80) return { ok: false, error: 'ההודעה ארוכה מדי (עד 80 תווים).' };
  const lower = cleaned.toLowerCase();
  if (BLOCKED_WORDS.some((w) => lower.includes(w))) {
    return { ok: false, error: 'ההודעה כוללת תוכן או קישור שאינו מותר בצ׳אט הבטוח.' };
  }
  return { ok: true, text: cleaned };
}

export function isValidRoomId(roomId: string): boolean {
  if (VALID_BASE_ROOMS.has(roomId)) return true;
  if (roomId.startsWith('home_') && /^home_[a-zA-Z0-9_-]{3,48}$/.test(roomId)) return true;
  return false;
}

export function getDefaultSpawnForRoom(roomId: string): { x: number; y: number } {
  if (roomId === 'town_center') return { x: 26, y: 80 };
  if (roomId === 'pet_shop') return { x: 48, y: 78 };
  if (roomId === 'snow_cafe') return { x: 50, y: 79 };
  if (roomId === 'toy_shop') return { x: 50, y: 80 };
  if (roomId === 'dojo') return { x: 50, y: 78 };
  if (roomId === 'card_shop') return { x: 50, y: 82 };
  if (roomId === 'clothing_shop') return { x: 50, y: 84 };
  if (roomId === 'island') return { x: 50, y: 78 };
  if (roomId === 'arena') return { x: 50, y: 78 };
  if (roomId === 'ice_kingdom') return { x: 50, y: 82 };
  if (roomId === 'monster_forest') return { x: 46, y: 84 };
  if (roomId === 'volcano_island') return { x: 50, y: 86 };
  if (roomId === 'crystal_island') return { x: 42, y: 74 };
  if (roomId === 'mystery_island') return { x: 50, y: 78 };
  if (roomId === 'mystery_temple') return { x: 58, y: 66 };
  if (roomId === 'mystery_temple_interior') return { x: 50, y: 84 };
  if (roomId === 'mystery_forest') return { x: 36, y: 82 };
  if (roomId === 'mystery_cave') return { x: 50, y: 89 };
  if (roomId === 'mystery_excavation') return { x: 34, y: 82 };
  if (roomId === 'mystery_beach') return { x: 46, y: 82 };
  if (roomId.startsWith('home_')) return { x: 50, y: 72 };
  return { x: 58, y: 78 };
}

/**
 * Room-specific obstacle rectangles for collision detection so players stay on real walkways/bridges.
 */
interface BlockedRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const ROOM_BLOCKED_RECTS: Record<string, BlockedRect[]> = {
  volcano_island: [
    // Only far bottom-left and bottom-right corner lava rivers beneath the wide stone stairs;
    // the entire central volcanic stone plaza, circular medallion, and side terraces are 100% open & walkable.
    { x1: 6, y1: 83, x2: 22, y2: 100 },
    { x1: 77, y1: 83, x2: 92, y2: 100 },
  ],
  crystal_island: [
    // Central glowing turquoise lagoon behind the carved crystal arch bridge
    { x1: 33, y1: 52, x2: 71, y2: 63 },
    // Foreground curving stream emerging below the arch bridge
    { x1: 50, y1: 78, x2: 88, y2: 96 },
  ],
  mystery_island: [
    // Deep lower-left water past the wooden dock
    { x1: 0, y1: 86, x2: 14, y2: 100 },
  ],
  mystery_cave: [
    // Wide underground cenote lake, central island & moored rowboat
    { x1: 19, y1: 62, x2: 76, y2: 84 },
  ],
  mystery_forest: [
    // Enchanted stream beside the mossy stone bridge
    { x1: 50, y1: 60, x2: 68, y2: 71 },
  ],
  mystery_beach: [
    // Deep turquoise bay water behind the curving sandy shoreline
    { x1: 27, y1: 54, x2: 83, y2: 71 },
    // Left rock tidepool
    { x1: 11, y1: 68, x2: 31, y2: 80 },
  ],
  monster_forest: [
    // Upper river & waterfall basin above the wooden bridge
    { x1: 49, y1: 50, x2: 61, y2: 66 },
    // Lower river emerging below the wooden bridge
    { x1: 68, y1: 72, x2: 91, y2: 83 },
  ],
  clothing_shop: [
    // Left velvet ottoman and right marble checkout counter
    { x1: 0, y1: 72, x2: 20, y2: 96 },
    { x1: 78, y1: 60, x2: 100, y2: 96 },
  ],
  card_shop: [
    // Left ornate curved wooden sales counter
    { x1: 0, y1: 58, x2: 27, y2: 83 },
    // Lower-right cozy wooden bench
    { x1: 86, y1: 84, x2: 100, y2: 100 },
  ],
};

export function clampWorldPos(roomId: string, x: number, y: number): { x: number; y: number } {
  const safeX = Number.isFinite(x) ? x : 50;
  const safeY = Number.isFinite(y) ? y : 65;

  let clampedX = safeX;
  let clampedY = safeY;

  if (roomId === 'plaza') {
    clampedX = Math.max(6, Math.min(94, safeX));
    clampedY = Math.max(57, Math.min(94, safeY));
  } else if (roomId === 'town_center') {
    clampedX = Math.max(6, Math.min(94, safeX));
    clampedY = Math.max(58, Math.min(94, safeY));
  } else if (roomId === 'pet_shop' || roomId === 'snow_cafe' || roomId === 'toy_shop') {
    clampedX = Math.max(12, Math.min(88, safeX));
    clampedY = Math.max(60, Math.min(93, safeY));
  } else if (roomId === 'clothing_shop') {
    clampedX = Math.max(16, Math.min(84, safeX));
    clampedY = Math.max(70, Math.min(93, safeY));
  } else if (roomId === 'card_shop') {
    clampedX = Math.max(14, Math.min(86, safeX));
    clampedY = Math.max(70, Math.min(93, safeY));
  } else if (roomId.startsWith('home_')) {
    clampedX = Math.max(22, Math.min(78, safeX));
    clampedY = Math.max(54, Math.min(82, safeY));
  } else if (roomId === 'ice_kingdom') {
    clampedX = Math.max(14, Math.min(86, safeX));
    clampedY = Math.max(55, Math.min(92, safeY));
  } else if (roomId === 'monster_forest') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(60, Math.min(93, safeY));
  } else if (roomId === 'volcano_island') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(50, Math.min(94, safeY));
  } else if (roomId === 'crystal_island') {
    clampedX = Math.max(10, Math.min(89, safeX));
    clampedY = Math.max(52, Math.min(90, safeY));
  } else if (roomId === 'mystery_island') {
    clampedX = Math.max(8, Math.min(94, safeX));
    clampedY = Math.max(54, Math.min(93, safeY));
  } else if (roomId === 'mystery_temple') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(58, Math.min(93, safeY));
  } else if (roomId === 'mystery_temple_interior') {
    clampedX = Math.max(14, Math.min(86, safeX));
    clampedY = Math.max(67, Math.min(93, safeY));
  } else if (roomId === 'mystery_forest') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(58, Math.min(93, safeY));
  } else if (roomId === 'mystery_cave') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(78, Math.min(94, safeY));
  } else if (roomId === 'mystery_excavation') {
    clampedX = Math.max(8, Math.min(92, safeX));
    clampedY = Math.max(58, Math.min(93, safeY));
  } else if (roomId === 'mystery_beach') {
    clampedX = Math.max(10, Math.min(90, safeX));
    clampedY = Math.max(69, Math.min(93, safeY));
  } else {
    clampedX = Math.max(10, Math.min(90, safeX));
    clampedY = Math.max(59, Math.min(92, safeY));
  }

  // Push smoothly out of any blocked terrain obstacle (lava, ocean, deep pool)
  const blocked = ROOM_BLOCKED_RECTS[roomId];
  if (blocked) {
    for (const r of blocked) {
      if (clampedX > r.x1 && clampedX < r.x2 && clampedY > r.y1 && clampedY < r.y2) {
        const dLeft = clampedX - r.x1;
        const dRight = r.x2 - clampedX;
        const dTop = clampedY - r.y1;
        const dBottom = r.y2 - clampedY;
        const minD = Math.min(dLeft, dRight, dTop, dBottom);
        if (minD === dLeft) clampedX = r.x1;
        else if (minD === dRight) clampedX = r.x2;
        else if (minD === dTop) clampedY = r.y1;
        else clampedY = r.y2;
      }
    }
  }

  return { x: clampedX, y: clampedY };
}

export type ClothingRenderLayer = 'back' | 'body' | 'front';

export interface ClothingTransform {
  itemId: string;
  speciesId?: string;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
  layer: ClothingRenderLayer;
  order: number;
  updatedAt?: number;
}

export function monsterTransformKey(itemId: string, speciesId: string): string {
  return `${itemId}::${speciesId}`;
}

export function isValidSpeciesId(speciesId: string | undefined): speciesId is string {
  if (!speciesId) return false;
  const meta = COSMETIC_MAP.get(speciesId);
  return Boolean(meta && meta.slot === 'species');
}

export function getDefaultOverlayRectForSlot(slot: AvatarSlot): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  switch (slot) {
    case 'hat':
      return { x: 26, y: 2, w: 68, h: 48 };
    case 'glasses':
      return { x: 30, y: 40, w: 60, h: 28 };
    case 'shirt':
      return { x: 26, y: 58, w: 68, h: 50 };
    case 'pants':
      return { x: 30, y: 90, w: 60, h: 36 };
    case 'shoes':
      return { x: 28, y: 108, w: 64, h: 26 };
    case 'outfit':
      return { x: 20, y: 48, w: 80, h: 72 };
    case 'costume':
      return { x: 16, y: 20, w: 88, h: 106 };
    case 'accessory':
      return { x: 64, y: 50, w: 46, h: 46 };
    default:
      return { x: 26, y: 34, w: 68, h: 68 };
  }
}

export interface CosmeticOverrideRecord {
  id: string;
  slot: AvatarSlot;
  categoryId?: string;
  name: string;
  description?: string;
  priceCoins: number;
  rarity: CosmeticRarity;
  source: CosmeticSource;
  imageSrc?: string;
  swatch?: string;
  secondary?: string;
  layer?: ClothingRenderLayer;
  overlayRect?: { x: number; y: number; w: number; h: number; rotate?: number };
  eventId?: string;
  freeStarter?: boolean;
  isCustom?: boolean;
  archived?: boolean;
  updatedAt?: number;
}

const BASE_COSMETIC_SNAPSHOT: CosmeticItem[] = COSMETIC_ITEMS.map((item) => ({
  ...item,
  overlayRect: item.overlayRect ? { ...item.overlayRect } : undefined,
}));

const BASE_COSMETIC_IDS = new Set(BASE_COSMETIC_SNAPSHOT.map((i) => i.id));

export function isBuiltInCosmeticId(id: string): boolean {
  return BASE_COSMETIC_IDS.has(id);
}

/**
 * Synchronizes the shared COSMETIC_ITEMS array and COSMETIC_MAP in-place with
 * persistent database overrides and admin-created custom items.
 */
export function applyCosmeticOverrides(
  overrides: CosmeticOverrideRecord[],
  deletedItemIds?: Iterable<string>,
): void {
  const deletedSet = deletedItemIds ? new Set(deletedItemIds) : new Set<string>();
  const byId = new Map<string, CosmeticOverrideRecord>();
  for (const ov of overrides) {
    if (deletedSet.has(ov.id)) continue;
    byId.set(ov.id, ov);
  }

  const nextList: CosmeticItem[] = [];
  for (const base of BASE_COSMETIC_SNAPSHOT) {
    if (deletedSet.has(base.id)) {
      byId.delete(base.id);
      continue;
    }
    const ov = byId.get(base.id);
    if (!ov) {
      nextList.push({
        ...base,
        overlayRect: base.overlayRect ? { ...base.overlayRect } : undefined,
      });
      continue;
    }
    byId.delete(base.id);
    nextList.push({
      ...base,
      slot: ov.slot || base.slot,
      name: ov.name || base.name,
      description: ov.description !== undefined ? ov.description : base.description,
      priceCoins: Number.isFinite(ov.priceCoins) ? ov.priceCoins : base.priceCoins,
      rarity: ov.rarity || base.rarity,
      source: ov.source || base.source,
      imageSrc: ov.imageSrc !== undefined ? (ov.imageSrc || undefined) : base.imageSrc,
      swatch: ov.swatch || base.swatch,
      secondary: ov.secondary || base.secondary,
      layer: ov.layer || base.layer,
      overlayRect:
        ov.overlayRect ||
        base.overlayRect ||
        (ov.imageSrc ? getDefaultOverlayRectForSlot(ov.slot || base.slot) : undefined),
      eventId: ov.eventId !== undefined ? (ov.eventId || undefined) : base.eventId,
      freeStarter: ov.freeStarter ?? base.freeStarter,
      categoryId: ov.categoryId !== undefined ? ov.categoryId : base.categoryId,
      archived: Boolean(ov.archived),
      isCustom: false,
    });
  }

  for (const custom of byId.values()) {
    nextList.push({
      id: custom.id,
      slot: custom.slot,
      categoryId: custom.categoryId !== undefined ? custom.categoryId : undefined,
      name: custom.name,
      description: custom.description || '',
      priceCoins: Math.max(0, Math.round(custom.priceCoins || 0)),
      rarity: custom.rarity || 'common',
      source: custom.source || 'shop',
      eventId: custom.eventId || undefined,
      swatch: custom.swatch || '#7C3AED',
      secondary: custom.secondary || '#FFFFFF',
      freeStarter: Boolean(custom.freeStarter),
      imageSrc: custom.imageSrc || undefined,
      layer: custom.layer || getDefaultClothingLayer({ id: custom.id, slot: custom.slot, name: custom.name, priceCoins: 0, rarity: 'common' }),
      overlayRect:
        custom.overlayRect ||
        (custom.imageSrc ? getDefaultOverlayRectForSlot(custom.slot) : undefined),
      archived: Boolean(custom.archived),
      isCustom: true,
    });
  }

  COSMETIC_ITEMS.length = 0;
  COSMETIC_ITEMS.push(...nextList);
  COSMETIC_MAP.clear();
  for (const item of nextList) {
    COSMETIC_MAP.set(item.id, item);
  }
}

export const CLOTHING_EDITABLE_SLOTS: readonly AvatarSlot[] = [
  'hat',
  'outfit',
  'shirt',
  'pants',
  'shoes',
  'glasses',
  'costume',
  'accessory',
];

const BACK_DEFAULT_IDS = new Set([
  'acc_wings',
  'acc_backpack',
  'acc_purple_balloon',
  'acc_ice_wings_secret',
  'acc_bat_wings',
  'acc_snow_backpack',
  'acc_fluffy_tail',
  'outfit_cape',
  'outfit_ranger',
  'outfit_royal_purple_cape',
  'outfit_crystal_cloak',
]);

export function isEditableClothingItem(item: CosmeticItem | undefined): item is CosmeticItem {
  if (!item) return false;
  if (!CLOTHING_EDITABLE_SLOTS.includes(item.slot)) return false;
  if (item.id.endsWith('_none')) return false;
  return true;
}

export function getDefaultClothingLayer(item: CosmeticItem): ClothingRenderLayer {
  if (item.layer === 'back' || item.layer === 'body' || item.layer === 'front') {
    return item.layer;
  }
  if (BACK_DEFAULT_IDS.has(item.id)) return 'back';
  if (item.slot === 'shirt' || item.slot === 'pants' || item.slot === 'outfit' || item.slot === 'costume') {
    return 'body';
  }
  return 'front';
}

export function getDefaultClothingOrder(item: CosmeticItem): number {
  const layer = getDefaultClothingLayer(item);
  if (layer === 'back') {
    if (item.slot === 'outfit') return -10;
    return 0;
  }
  if (layer === 'body') {
    if (item.slot === 'pants') return 10;
    if (item.slot === 'shirt') return 20;
    if (item.slot === 'outfit') return 30;
    if (item.slot === 'costume') return 35;
    return 25;
  }
  if (item.slot === 'outfit') return 40;
  if (item.slot === 'shoes') return 50;
  if (item.slot === 'glasses') return 60;
  if (item.slot === 'accessory') return 70;
  if (item.slot === 'hat') return 80;
  return 50;
}

export function getDefaultClothingTransform(item: CosmeticItem): ClothingTransform {
  return {
    itemId: item.id,
    offsetX: 0,
    offsetY: 0,
    width: item.overlayRect ? item.overlayRect.w : 120,
    height: item.overlayRect ? item.overlayRect.h : 134,
    scale: 1,
    rotation: item.overlayRect?.rotate ?? 0,
    layer: getDefaultClothingLayer(item),
    order: getDefaultClothingOrder(item),
  };
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeClothingTransform(
  item: CosmeticItem,
  raw: Record<string, unknown>,
): ClothingTransform {
  const def = getDefaultClothingTransform(item);
  const rawLayer = raw.layer;
  const layer: ClothingRenderLayer =
    rawLayer === 'back' || rawLayer === 'body' || rawLayer === 'front' ? rawLayer : def.layer;

  return {
    itemId: item.id,
    offsetX: Math.round(clampFinite(raw.offsetX, -160, 160, def.offsetX) * 100) / 100,
    offsetY: Math.round(clampFinite(raw.offsetY, -160, 160, def.offsetY) * 100) / 100,
    width: Math.round(clampFinite(raw.width, 4, 400, def.width) * 100) / 100,
    height: Math.round(clampFinite(raw.height, 4, 400, def.height) * 100) / 100,
    scale: Math.round(clampFinite(raw.scale, 0.1, 5, def.scale) * 1000) / 1000,
    rotation: Math.round(clampFinite(raw.rotation, -180, 180, def.rotation) * 100) / 100,
    layer,
    order: Math.round(clampFinite(raw.order, -200, 200, def.order)),
  };
}

