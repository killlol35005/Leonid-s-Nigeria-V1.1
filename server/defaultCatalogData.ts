export const SEED_DAILY_REWARDS = [50, 75, 100, 125, 150, 200, 250];

export const DAILY_MISSION_TEMPLATES = [
  {
    id: 'play_2_battles',
    title: 'לוחם זירה יומי',
    description: 'השתתף ב-2 קרבות אונליין בזירת הקרבות.',
    target: 2,
    rewardCoins: 90,
    rewardXp: 70,
  },
  {
    id: 'win_1_battle',
    title: 'ניצחון מכריע',
    description: 'נצח בקרב אונליין אחד מול שחקן אחר.',
    target: 1,
    rewardCoins: 140,
    rewardXp: 100,
  },
  {
    id: 'win_3_rounds',
    title: 'שליטה ביסודות',
    description: 'נצח ב-3 סיבובי קלפים מצטברים היום.',
    target: 3,
    rewardCoins: 80,
    rewardXp: 60,
  },
  {
    id: 'open_1_pack',
    title: 'חיזוק האוסף',
    description: 'פתח חבילת קלפים אחת בחנות החבילות.',
    target: 1,
    rewardCoins: 75,
    rewardXp: 55,
  },
] as const;

export const SEED_CARDS: Array<{
  id: string;
  name: string;
  rarity: string;
  coinValue: number;
  description: string;
  imageUrl?: string;
  element: 'fire' | 'water' | 'snow';
  power: number;
  active: boolean;
}> = [];

export const SEED_PACKS = [
  {
    id: 'pack_basic',
    name: 'חבילה בסיסית',
    description: 'חבילת פתיחה מאוזנת של יסודות אש, מים ושלג. כוללת 5 קלפים אקראיים.',
    tier: 'basic',
    price: 100,
    cardCount: 5,
    accentColor: '#3B82F6',
    oddsCommon: 62,
    oddsRare: 28,
    oddsEpic: 8,
    oddsLegendary: 2,
    active: true,
  },
  {
    id: 'pack_rare',
    name: 'חבילה נדירה',
    description: 'סיכוי מוגבר לקלפים נדירים עם יכולות מיוחדות. 5 קלפים אקראיים בכל חבילה.',
    tier: 'rare',
    price: 300,
    cardCount: 5,
    accentColor: '#60A5FA',
    oddsCommon: 35,
    oddsRare: 42,
    oddsEpic: 18,
    oddsLegendary: 5,
    active: true,
  },
  {
    id: 'pack_epic',
    name: 'חבילה אפית',
    description: 'מרוכזת בלוחמים אפיים ויכולות טקטיות מתקדמות לכל אחד משלושת היסודות.',
    tier: 'epic',
    price: 600,
    cardCount: 5,
    accentColor: '#8B5CF6',
    oddsCommon: 15,
    oddsRare: 35,
    oddsEpic: 36,
    oddsLegendary: 14,
    active: true,
  },
  {
    id: 'pack_legendary',
    name: 'חבילה אגדית',
    description: 'המהדורה הגבוהה ביותר ב-GAMEZONE. סיכוי עצום לשליטי האש, המים והשלג.',
    tier: 'legendary',
    price: 1000,
    cardCount: 5,
    accentColor: '#D4A853',
    oddsCommon: 0,
    oddsRare: 25,
    oddsEpic: 45,
    oddsLegendary: 30,
    active: true,
  },
];
