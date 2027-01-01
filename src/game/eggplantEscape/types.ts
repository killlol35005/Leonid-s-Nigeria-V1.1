export type EggplantScreenState =
  | 'title'
  | 'prep'
  | 'characters'
  | 'shop'
  | 'statue'
  | 'missions'
  | 'achievements'
  | 'treasures'
  | 'leaderboard'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'caught'
  | 'results';

export type TempleZoneId = 'statues' | 'corridor' | 'lava' | 'crystal' | 'exit';

export interface TempleZoneMeta {
  id: TempleZoneId;
  name: string;
  accent: string;
  fogHex: number;
  skyHex: number;
  floorTint: number;
  wallTint: number;
  pillarTint: number;
  ambientHex: number;
  torchHex: number;
}

export const TEMPLE_ZONES: TempleZoneMeta[] = [
  {
    id: 'statues',
    name: 'אולם הפסלים',
    accent: '#A855F7',
    fogHex: 0x241038,
    skyHex: 0x1b0b2d,
    floorTint: 0x6f5a4a,
    wallTint: 0x4e355e,
    pillarTint: 0x7a604f,
    ambientHex: 0xb697e8,
    torchHex: 0xffa83b,
  },
  {
    id: 'corridor',
    name: 'מסדרון המלך',
    accent: '#EAB308',
    fogHex: 0x2b1236,
    skyHex: 0x220c2c,
    floorTint: 0x7a6354,
    wallTint: 0x5c2b69,
    pillarTint: 0x9c7b43,
    ambientHex: 0xdfc18c,
    torchHex: 0xffb74d,
  },
  {
    id: 'lava',
    name: 'מערת הלבה',
    accent: '#F97316',
    fogHex: 0x3b120c,
    skyHex: 0x2c0a07,
    floorTint: 0x4b4244,
    wallTint: 0x3a2626,
    pillarTint: 0x593d38,
    ambientHex: 0xf4a261,
    torchHex: 0xff5a1f,
  },
  {
    id: 'crystal',
    name: 'אולם הקריסטלים',
    accent: '#22D3EE',
    fogHex: 0x122244,
    skyHex: 0x0c1733,
    floorTint: 0x465878,
    wallTint: 0x2e2e5c,
    pillarTint: 0x526d96,
    ambientHex: 0x7dd3fc,
    torchHex: 0x38bdf8,
  },
  {
    id: 'exit',
    name: 'יציאת החירום',
    accent: '#22C55E',
    fogHex: 0x274036,
    skyHex: 0x3b6e66,
    floorTint: 0x867b63,
    wallTint: 0x556b52,
    pillarTint: 0x7c725e,
    ambientHex: 0xfff3c4,
    torchHex: 0xfde047,
  },
];

export type ObstacleKind =
  | 'boulder'
  | 'spikes'
  | 'pendulum'
  | 'pillar'
  | 'flame'
  | 'low_gate'
  | 'pit'
  | 'moving_block';

export type PowerUpKind = 'shield' | 'magnet' | 'wings' | 'double';

export type ChestTier = 'common' | 'magic' | 'legendary' | 'secret';

export const CHEST_TIER_META: Record<
  ChestTier,
  { name: string; color: string; coinMin: number; coinMax: number; crystals: number; relicChance: number }
> = {
  common: { name: 'תיבה רגילה', color: '#D97706', coinMin: 20, coinMax: 35, crystals: 0, relicChance: 0.08 },
  magic: { name: 'תיבה קסומה', color: '#A855F7', coinMin: 45, coinMax: 75, crystals: 1, relicChance: 0.25 },
  legendary: { name: 'תיבה אגדית', color: '#FACC15', coinMin: 90, coinMax: 140, crystals: 2, relicChance: 0.5 },
  secret: { name: 'תיבה סודית', color: '#22D3EE', coinMin: 130, coinMax: 200, crystals: 3, relicChance: 0.85 },
};

export const KING_ELAD_CHASE_SHOUTS = [
  'אופיר! תחזיר לי את החציל הזה מיד!',
  'הכתר שלי מתעצבן — וזה אף פעם לא נגמר טוב!',
  'עצור בשם החצילים העתיקים!',
  'אתה לא רציני! אף אחד לא בורח מהמלך אלעד!',
  'תזהר לא להפיל אותו, הוא מוזהב בעבודת יד!',
  'אני מתקרב! אני כבר מריח את הפדורה שלך!',
  'מה זה החוצפה הזאת?! לפחות תבקש סלפי!',
];

export const KING_ELAD_CAUGHT_LINE =
  'תפסתי אותך, אופיר! אף אחד לא גונב את החציל של המלך אלעד ויוצא מזה נקי!';

export const OFIR_CAUGHT_LINE =
  'אאוץ׳! הוא מהיר יותר ממה שהוא נראה עם הגלימה הזאת...';

export const OFIR_PORTRAIT_SRC = '/assets/aistudio/image_29ea98f0.png';
export const OFIR_BACK_SRC = '/assets/aistudio/image_53b64b24.png';
export const ELAD_PORTRAIT_SRC = '/assets/aistudio/image_c5c93de0.png';

export interface EggplantUpgrades {
  magnet: number;
  shield: number;
  wings: number;
  coinBonus: number;
  crystalBonus: number;
}

export interface EggplantProgressData {
  crystals: number;
  relics: number;
  statueLevel: number;
  bestDistance: number;
  bestScore: number;
  totalRuns: number;
  totalCoins: number;
  totalCrystalsEarned: number;
  totalChestsOpened: number;
  totalCaught: number;
  upgrades: EggplantUpgrades;
  unlockedCosmetics: string[];
  selectedCharacter: string;
  selectedHat: string;
  selectedGlasses: string;
  selectedTrail: string;
  unlockedAchievements: string[];
  skillXp: number;
  skillLevel: number;
  weeklyBestScore: number;
  weeklyBestDistance: number;
  canClaimWeeklyReward: boolean;
  weeklyRewardRank: number | null;
}

export interface DailyMissionStatus {
  id: string;
  title: string;
  metric: 'distance' | 'coins' | 'chests' | 'crystals' | 'runs';
  target: number;
  progress: number;
  rewardCoins: number;
  rewardCrystals: number;
  completed: boolean;
  claimed: boolean;
}

export interface EggplantLeaderboardRow {
  rank: number;
  uid: string;
  username: string;
  bestScore: number;
  bestDistance: number;
  statueLevel: number;
  skillLevel: number;
}

export interface EggplantHudSnapshot {
  distance: number;
  score: number;
  coins: number;
  crystals: number;
  relics: number;
  chests: number;
  combo: number;
  coinCombo: number;
  coinComboTimeLeft: number; // 0..4 sec remaining in rolling streak window
  coinComboExiting: boolean;
  coinComboExitValue: number;
  speed: number;
  zone: TempleZoneId;
  zoneName: string;
  chaseGap: number; // 0 (caught) .. 100 (safe far)
  shieldActive: boolean;
  magnetTime: number;
  wingsTime: number;
  doubleTime: number;
  eladShout: string | null;
  chestToast: { tier: ChestTier; coins: number; crystals: number; relic: boolean } | null;
  zoneToast: string | null;
  forkWarning: string | null;
  muted: boolean;
  introStep: number;
  introCaption: string | null;
  lives: number;
  maxLives: number;
  livesLost: number;
  hitFlash: number; // 0..1 visual impact pulse when losing a life
}

export interface EggplantRunStats {
  distance: number;
  score: number;
  coins: number;
  crystals: number;
  relics: number;
  chests: number;
  powerUps: number;
  maxCombo: number;
  elapsedSec: number;
  zoneReached: TempleZoneId;
  chestsByTier: Record<ChestTier, number>;
  endReason: 'caught' | 'quit';
  livesLost: number;
  maxLives: number;
}

export interface EggplantCompleteResponse {
  alreadyClaimed: boolean;
  coinsAwarded: number;
  crystalsAwarded: number;
  relicsAwarded: number;
  xpAwarded: number;
  levelUpBonus: number;
  scoreAwarded: number;
  distanceAwarded: number;
  isNewBestScore: boolean;
  isNewBestDistance: boolean;
  newAchievements: string[];
  progress: EggplantProgressData;
  dailyMissions: DailyMissionStatus[];
  allTimeLeaderboard: EggplantLeaderboardRow[];
  weeklyLeaderboard: EggplantLeaderboardRow[];
}

export const CLIENT_UPGRADE_DEFS = [
  { id: 'magnet' as const, name: 'מגנט המטבעות', desc: 'מאריך משך וטווח משיכת מטבעות', maxLevel: 5, baseCoins: 180, baseCrystals: 2, coinStep: 190, crystalStep: 2 },
  { id: 'shield' as const, name: 'מגן המלך', desc: 'מגן מפגיעה ומאריך משך הגנה', maxLevel: 5, baseCoins: 220, baseCrystals: 3, coinStep: 220, crystalStep: 2 },
  { id: 'wings' as const, name: 'כנפי מהירות', desc: 'מאריך תעופה ומרחיק את אלעד', maxLevel: 5, baseCoins: 240, baseCrystals: 3, coinStep: 240, crystalStep: 3 },
  { id: 'coinBonus' as const, name: 'ברכת הזהב', desc: 'מגדיל ערך כל מטבע בריצה', maxLevel: 5, baseCoins: 200, baseCrystals: 2, coinStep: 250, crystalStep: 3 },
  { id: 'crystalBonus' as const, name: 'עיני קריסטל', desc: 'יותר קריסטלים ותיבות נדירות', maxLevel: 5, baseCoins: 260, baseCrystals: 4, coinStep: 280, crystalStep: 3 },
];

export const CLIENT_STATUE_LEVELS = [
  { level: 1, name: 'חציל זהב עתיק', perkText: '1.0x ניקוד · בסיס', scoreMult: 1.0, coinMult: 1.0, costCoins: 0, costCrystals: 0, requiredRelics: 0 },
  { level: 2, name: 'חציל משובץ אחלמה', perkText: 'אבני חציל סגולות · +15% ניקוד · +10% מטבעות', scoreMult: 1.15, coinMult: 1.1, costCoins: 300, costCrystals: 5, requiredRelics: 1 },
  { level: 3, name: 'חציל הכתר המלכותי', perkText: 'כתר מוזהב · +30% ניקוד · +20% מטבעות', scoreMult: 1.3, coinMult: 1.2, costCoins: 650, costCrystals: 10, requiredRelics: 3 },
  { level: 4, name: 'חציל הפאר המלכותי', perkText: 'עיטורי כנפיים · +50% ניקוד · +30% מטבעות', scoreMult: 1.5, coinMult: 1.3, costCoins: 1100, costCrystals: 18, requiredRelics: 6 },
  { level: 5, name: 'חציל השלמות האלוהי', perkText: 'הילה מסתובבת · +75% ניקוד · +50% מטבעות', scoreMult: 1.75, coinMult: 1.5, costCoins: 1800, costCrystals: 28, requiredRelics: 10 },
];

export const CLIENT_COSMETICS = [
  { id: 'ofir', slot: 'character' as const, name: 'אינדיאנה אופיר ג׳ונסון', desc: 'הגיבור המקורי של המקדש', costCoins: 0, costCrystals: 0, accent: '#B45309', free: true },
  { id: 'prof_eggplant', slot: 'character' as const, name: 'פרופ׳ חצילו', desc: 'חוקר מסתורי בגלימה סגולה', costCoins: 450, costCrystals: 6, accent: '#7E22CE' },
  { id: 'liora_explorer', slot: 'character' as const, name: 'ליאורה הארכיאולוגית', desc: 'מומחית מלכודות וזריזות', costCoins: 650, costCrystals: 10, accent: '#0D9488' },
  { id: 'golden_gladiator', slot: 'character' as const, name: 'גלדיאטור הזהב', desc: 'אלוף המקדש בשריון זהוב', costCoins: 1100, costCrystals: 16, accent: '#EAB308' },
  { id: 'cosmic_runner', slot: 'character' as const, name: 'הנוסע הקוסמי', desc: 'שורד בין ממדים ואור כוכבים', costCoins: 1500, costCrystals: 24, accent: '#3B82F6' },

  { id: 'fedora', slot: 'hat' as const, name: 'כובע הרפתקנים', desc: 'הפדורה הקלאסית של אופיר', costCoins: 0, costCrystals: 0, accent: '#78350F', free: true },
  { id: 'mini_crown', slot: 'hat' as const, name: 'כתר חצילים קטן', desc: 'להרגיז את אלעד בסטייל', costCoins: 300, costCrystals: 4, accent: '#FACC15' },
  { id: 'crystal_helm', slot: 'hat' as const, name: 'קסדת קריסטל', desc: 'מנצנצת במערת הלבה', costCoins: 520, costCrystals: 8, accent: '#06B6D4' },
  { id: 'viking_helm', slot: 'hat' as const, name: 'קסדת ויקינגים', desc: 'קרניים מוזהבות ואופי עקשן', costCoins: 700, costCrystals: 10, accent: '#94A3B8' },
  { id: 'none_hat', slot: 'hat' as const, name: 'ללא כובע', desc: 'אוורור מלא לריצה', costCoins: 0, costCrystals: 0, accent: '#64748B', free: true },

  { id: 'none_glasses', slot: 'glasses' as const, name: 'ללא משקפיים', desc: 'מראה טבעי', costCoins: 0, costCrystals: 0, accent: '#64748B', free: true },
  { id: 'gold_round', slot: 'glasses' as const, name: 'משקפי אלעד מוזהבים', desc: 'חיקוי חצוף למלך', costCoins: 240, costCrystals: 3, accent: '#EAB308' },
  { id: 'cool_shades', slot: 'glasses' as const, name: 'משקפי שמש מגניבים', desc: 'קור רוח גם מול לבה', costCoins: 380, costCrystals: 5, accent: '#1E293B' },
  { id: 'crystal_goggles', slot: 'glasses' as const, name: 'משקפות מגן קסומות', desc: 'ראיית רנטגן לאוצרות', costCoins: 600, costCrystals: 9, accent: '#A855F7' },

  { id: 'none_trail', slot: 'trail' as const, name: 'ללא שובל', desc: 'ריצה שקטה', costCoins: 0, costCrystals: 0, accent: '#64748B', free: true },
  { id: 'gold_dust', slot: 'trail' as const, name: 'אבק זהב', desc: 'ניצוצות מהפסל המוזהב', costCoins: 260, costCrystals: 4, accent: '#FBBF24' },
  { id: 'violet_sparks', slot: 'trail' as const, name: 'ברקי חציל סגולים', desc: 'שובל מלכותי זוהר', costCoins: 420, costCrystals: 7, accent: '#A855F7' },
  { id: 'lava_embers', slot: 'trail' as const, name: 'גחלי לבה', desc: 'להבות קלות מאחורי הנעליים', costCoins: 640, costCrystals: 10, accent: '#F97316' },
  { id: 'rainbow_prism', slot: 'trail' as const, name: 'פריזמת קשת', desc: 'שובל קריסטלים רב-צבעוני', costCoins: 980, costCrystals: 15, accent: '#EC4899' },
];

export const CLIENT_ACHIEVEMENTS = [
  { id: 'first_escape', name: 'הגנב הראשון', desc: 'השלם ריצה ראשונה ממקדש החצילים', rewardCoins: 100, rewardCrystals: 2 },
  { id: 'runner_500', name: 'רץ צעיר', desc: 'הגע למרחק 500 מטר בריצה אחת', rewardCoins: 150, rewardCrystals: 3 },
  { id: 'runner_1500', name: 'אינדיאנה אמיתי', desc: 'הגע למרחק 1,500 מטר בריצה אחת', rewardCoins: 350, rewardCrystals: 6 },
  { id: 'score_5000', name: 'שיאן המקדש', desc: 'השג 5,000 נקודות בריצה אחת', rewardCoins: 300, rewardCrystals: 5 },
  { id: 'coins_1000', name: 'אוצרות בערימות', desc: 'אסוף 1,000 מטבעות בסך הכל', rewardCoins: 250, rewardCrystals: 4 },
  { id: 'chests_10', name: 'פותח התיבות', desc: 'פתח 10 תיבות אוצר', rewardCoins: 250, rewardCrystals: 5 },
  { id: 'relic_3', name: 'חוקר החציל', desc: 'מצא 3 חלקי פסל נדירים', rewardCoins: 300, rewardCrystals: 6 },
  { id: 'statue_3', name: 'אומן הזהב', desc: 'שדרג את הפסל לרמה 3', rewardCoins: 400, rewardCrystals: 8 },
  { id: 'runs_15', name: 'בלתי ניתן לעצירה', desc: 'שחק 15 ריצות במקדש', rewardCoins: 300, rewardCrystals: 5 },
  { id: 'crystals_25', name: 'לוחש הקריסטלים', desc: 'אסוף 25 קריסטלים בסך הכל', rewardCoins: 350, rewardCrystals: 7 },
];

export const DEFAULT_EGGPLANT_PROGRESS: EggplantProgressData = {
  crystals: 0,
  relics: 0,
  statueLevel: 1,
  bestDistance: 0,
  bestScore: 0,
  totalRuns: 0,
  totalCoins: 0,
  totalCrystalsEarned: 0,
  totalChestsOpened: 0,
  totalCaught: 0,
  upgrades: { magnet: 1, shield: 1, wings: 1, coinBonus: 1, crystalBonus: 1 },
  unlockedCosmetics: ['ofir', 'fedora', 'none_hat', 'none_glasses', 'none_trail'],
  selectedCharacter: 'ofir',
  selectedHat: 'fedora',
  selectedGlasses: 'none_glasses',
  selectedTrail: 'none_trail',
  unlockedAchievements: [],
  skillXp: 0,
  skillLevel: 1,
  weeklyBestScore: 0,
  weeklyBestDistance: 0,
  canClaimWeeklyReward: false,
  weeklyRewardRank: null,
};
