export interface UpgradeDef {
  id: 'magnet' | 'shield' | 'wings' | 'coinBonus' | 'crystalBonus';
  name: string;
  desc: string;
  maxLevel: number;
  baseCoins: number;
  baseCrystals: number;
  coinStep: number;
  crystalStep: number;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'magnet',
    name: 'מגנט המטבעות',
    desc: 'מאריך את משך המשיכה והטווח של המגנט',
    maxLevel: 5,
    baseCoins: 180,
    baseCrystals: 2,
    coinStep: 190,
    crystalStep: 2,
  },
  {
    id: 'shield',
    name: 'מגן המלך',
    desc: 'מאריך את משך מגן החציל ומקטין נזק בהתנגשות',
    maxLevel: 5,
    baseCoins: 220,
    baseCrystals: 3,
    coinStep: 220,
    crystalStep: 2,
  },
  {
    id: 'wings',
    name: 'כנפי מהירות',
    desc: 'מאריך את תעופת המהירות ודוחף את אלעד רחוק יותר',
    maxLevel: 5,
    baseCoins: 240,
    baseCrystals: 3,
    coinStep: 240,
    crystalStep: 3,
  },
  {
    id: 'coinBonus',
    name: 'ברכת הזהב',
    desc: 'מגדיל את ערך כל מטבע שנאסף במקדש',
    maxLevel: 5,
    baseCoins: 200,
    baseCrystals: 2,
    coinStep: 250,
    crystalStep: 3,
  },
  {
    id: 'crystalBonus',
    name: 'עיני קריסטל',
    desc: 'מגדיל את הסיכוי למצוא קריסטלים נדירים ותיבות סודיות',
    maxLevel: 5,
    baseCoins: 260,
    baseCrystals: 4,
    coinStep: 280,
    crystalStep: 3,
  },
];

export interface StatueLevelDef {
  level: number;
  name: string;
  perkText: string;
  scoreMult: number;
  coinMult: number;
  costCoins: number;
  costCrystals: number;
  requiredRelics: number;
}

export const STATUE_LEVELS: StatueLevelDef[] = [
  {
    level: 1,
    name: 'חציל זהב עתיק',
    perkText: 'בסיס · 1.0x ניקוד',
    scoreMult: 1.0,
    coinMult: 1.0,
    costCoins: 0,
    costCrystals: 0,
    requiredRelics: 0,
  },
  {
    level: 2,
    name: 'חציל משובץ אחלמה',
    perkText: 'אבני חציל סגולות · +15% ניקוד ו-+10% מטבעות',
    scoreMult: 1.15,
    coinMult: 1.1,
    costCoins: 300,
    costCrystals: 5,
    requiredRelics: 1,
  },
  {
    level: 3,
    name: 'חציל הכתר המלכותי',
    perkText: 'כתר מוזהב · +30% ניקוד ו-+20% מטבעות',
    scoreMult: 1.3,
    coinMult: 1.2,
    costCoins: 650,
    costCrystals: 10,
    requiredRelics: 3,
  },
  {
    level: 4,
    name: 'חציל הפאר המלכותי',
    perkText: 'עיטורי כנפיים ופילגרן · +50% ניקוד ו-+30% מטבעות',
    scoreMult: 1.5,
    coinMult: 1.3,
    costCoins: 1100,
    costCrystals: 18,
    requiredRelics: 6,
  },
  {
    level: 5,
    name: 'חציל השלמות האלוהי',
    perkText: 'הילה מוזהבת מסתובבת · +75% ניקוד ו-+50% מטבעות',
    scoreMult: 1.75,
    coinMult: 1.5,
    costCoins: 1800,
    costCrystals: 28,
    requiredRelics: 10,
  },
];

export interface CosmeticDef {
  id: string;
  slot: 'character' | 'hat' | 'glasses' | 'trail';
  name: string;
  desc: string;
  costCoins: number;
  costCrystals: number;
  unlockHint: string;
  accent: string;
  free?: boolean;
}

export const COSMETIC_DEFS: CosmeticDef[] = [
  // Characters
  { id: 'ofir', slot: 'character', name: 'אינדיאנה אופיר ג׳ונסון', desc: 'גיבור המקדש המקורי', costCoins: 0, costCrystals: 0, unlockHint: 'פתוח מראש', accent: '#B45309', free: true },
  { id: 'prof_eggplant', slot: 'character', name: 'פרופ׳ חצילו', desc: 'חוקר מסתורי בגלימה סגולה', costCoins: 450, costCrystals: 6, unlockHint: '450 מטבעות + 6 קריסטלים', accent: '#7E22CE' },
  { id: 'liora_explorer', slot: 'character', name: 'ליאורה הארכיאולוגית', desc: 'מומחית מלכודות וזריזות', costCoins: 650, costCrystals: 10, unlockHint: '650 מטבעות + 10 קריסטלים', accent: '#0D9488' },
  { id: 'golden_gladiator', slot: 'character', name: 'גלדיאטור הזהב', desc: 'אלוף המקדש בשריון זהוב', costCoins: 1100, costCrystals: 16, unlockHint: '1,100 מטבעות + 16 קריסטלים', accent: '#EAB308' },
  { id: 'cosmic_runner', slot: 'character', name: 'הנוסע הקוסמי', desc: 'שורד בין ממדים ואור כוכבים', costCoins: 1500, costCrystals: 24, unlockHint: '1,500 מטבעות + 24 קריסטלים', accent: '#3B82F6' },

  // Hats
  { id: 'fedora', slot: 'hat', name: 'כובע הרפתקנים', desc: 'הפדורה הקלאסית של אופיר', costCoins: 0, costCrystals: 0, unlockHint: 'פתוח מראש', accent: '#78350F', free: true },
  { id: 'mini_crown', slot: 'hat', name: 'כתר חצילים קטן', desc: 'להרגיז את אלעד בסטייל', costCoins: 300, costCrystals: 4, unlockHint: '300 מטבעות + 4 קריסטלים', accent: '#FACC15' },
  { id: 'crystal_helm', slot: 'hat', name: 'קסדת קריסטל', desc: 'מנצנצת במערת הלבה', costCoins: 520, costCrystals: 8, unlockHint: '520 מטבעות + 8 קריסטלים', accent: '#06B6D4' },
  { id: 'viking_helm', slot: 'hat', name: 'קסדת ויקינגים', desc: 'קרניים מוזהבות ואופי עקשן', costCoins: 700, costCrystals: 10, unlockHint: '700 מטבעות + 10 קריסטלים', accent: '#94A3B8' },
  { id: 'none_hat', slot: 'hat', name: 'ללא כובע', desc: 'אוורור מלא לריצה', costCoins: 0, costCrystals: 0, unlockHint: 'פתוח מראש', accent: '#64748B', free: true },

  // Glasses
  { id: 'none_glasses', slot: 'glasses', name: 'ללא משקפיים', desc: 'מראה טבעי', costCoins: 0, costCrystals: 0, unlockHint: 'פתוח מראש', accent: '#64748B', free: true },
  { id: 'gold_round', slot: 'glasses', name: 'משקפי אלעד מוזהבים', desc: 'חיקוי חצוף למלך', costCoins: 240, costCrystals: 3, unlockHint: '240 מטבעות + 3 קריסטלים', accent: '#EAB308' },
  { id: 'cool_shades', slot: 'glasses', name: 'משקפי שמש מגניבים', desc: 'קור רוח גם מול לבה', costCoins: 380, costCrystals: 5, unlockHint: '380 מטבעות + 5 קריסטלים', accent: '#1E293B' },
  { id: 'crystal_goggles', slot: 'glasses', name: 'משקפות מגן קסומות', desc: 'ראיית רנטגן לאוצרות', costCoins: 600, costCrystals: 9, unlockHint: '600 מטבעות + 9 קריסטלים', accent: '#A855F7' },

  // Trails
  { id: 'none_trail', slot: 'trail', name: 'ללא שובל', desc: 'ריצה שקטה', costCoins: 0, costCrystals: 0, unlockHint: 'פתוח מראש', accent: '#64748B', free: true },
  { id: 'gold_dust', slot: 'trail', name: 'אבק זהב', desc: 'ניצוצות מהפסל המוזהב', costCoins: 260, costCrystals: 4, unlockHint: '260 מטבעות + 4 קריסטלים', accent: '#FBBF24' },
  { id: 'violet_sparks', slot: 'trail', name: 'ברקי חציל סגולים', desc: 'שובל מלכותי זוהר', costCoins: 420, costCrystals: 7, unlockHint: '420 מטבעות + 7 קריסטלים', accent: '#A855F7' },
  { id: 'lava_embers', slot: 'trail', name: 'גחלי לבה', desc: 'להבות קלות מאחורי הנעליים', costCoins: 640, costCrystals: 10, unlockHint: '640 מטבעות + 10 קריסטלים', accent: '#F97316' },
  { id: 'rainbow_prism', slot: 'trail', name: 'פריזמת קשת', desc: 'שובל קריסטלים רב-צבעוני', costCoins: 980, costCrystals: 15, unlockHint: '980 מטבעות + 15 קריסטלים', accent: '#EC4899' },
];

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  rewardCoins: number;
  rewardCrystals: number;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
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

export interface DailyMissionDef {
  id: string;
  title: string;
  metric: 'distance' | 'coins' | 'chests' | 'crystals' | 'runs';
  target: number;
  rewardCoins: number;
  rewardCrystals: number;
}

export const DAILY_MISSION_POOL: DailyMissionDef[] = [
  { id: 'dm_dist_600', title: 'רוץ 600 מטר מצטבר', metric: 'distance', target: 600, rewardCoins: 140, rewardCrystals: 2 },
  { id: 'dm_dist_1400', title: 'רוץ 1,400 מטר מצטבר', metric: 'distance', target: 1400, rewardCoins: 260, rewardCrystals: 4 },
  { id: 'dm_coins_120', title: 'אסוף 120 מטבעות במקדש', metric: 'coins', target: 120, rewardCoins: 120, rewardCrystals: 2 },
  { id: 'dm_coins_280', title: 'אסוף 280 מטבעות במקדש', metric: 'coins', target: 280, rewardCoins: 220, rewardCrystals: 3 },
  { id: 'dm_chests_2', title: 'פתח 2 תיבות אוצר', metric: 'chests', target: 2, rewardCoins: 160, rewardCrystals: 3 },
  { id: 'dm_crystals_4', title: 'אסוף 4 קריסטלים', metric: 'crystals', target: 4, rewardCoins: 180, rewardCrystals: 3 },
  { id: 'dm_runs_3', title: 'השלם 3 ריצות בריחה', metric: 'runs', target: 3, rewardCoins: 150, rewardCrystals: 2 },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): { coins: number; crystals: number } {
  const step = Math.max(0, currentLevel - 1);
  return {
    coins: def.baseCoins + step * def.coinStep,
    crystals: def.baseCrystals + step * def.crystalStep,
  };
}

export function getUtcDayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function getIsoWeekKey(now = Date.now()): string {
  const d = new Date(now);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const weekNo = 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getPreviousIsoWeekKey(now = Date.now()): string {
  return getIsoWeekKey(now - 7 * 24 * 3600 * 1000);
}

export function getDailyMissionsForDay(dayKey: string): DailyMissionDef[] {
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  const distPool = DAILY_MISSION_POOL.filter((m) => m.metric === 'distance');
  const coinPool = DAILY_MISSION_POOL.filter((m) => m.metric === 'coins');
  const otherPool = DAILY_MISSION_POOL.filter((m) => m.metric !== 'distance' && m.metric !== 'coins');
  return [
    distPool[hash % distPool.length],
    coinPool[(hash >> 3) % coinPool.length],
    otherPool[(hash >> 6) % otherPool.length],
  ];
}
