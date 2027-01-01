import type { ClothingTransform } from '../../data/worldCatalog';

export const BOMB_IT_COLS = 13;
export const BOMB_IT_ROWS = 11;
export const BOMB_IT_MAX_PLAYERS = 4;

export type BombItTile = 'floor' | 'solid' | 'crate';

export type BombItDir = 'up' | 'down' | 'left' | 'right';

export type BombItPowerUpKind =
  | 'range'
  | 'speed'
  | 'bombs'
  | 'kick'
  | 'punch'
  | 'shield'
  | 'heart'
  | 'megahammer'
  | 'lightning';

export type BombItWeaponKind = 'megahammer' | 'lightning';

export type BombItGameMode =
  | 'arcade'
  | 'battle_royale'
  | 'green_zone'
  | 'survive'
  | 'treasure_trail';

export type BombItBotDifficulty = 'easy' | 'medium' | 'hard';

export type BombItPlayerAction = 'idle' | 'place' | 'punch' | 'kick' | 'hit' | 'win' | 'weapon';

export type BombItMapId =
  | 'excavation_ruins'
  | 'crystal_vault'
  | 'jungle_courtyard'
  | 'lava_forge'
  | 'neon_bazaar';

export interface BombItAppearance {
  level: number;
  avatarSpecies: string;
  avatarColor: string;
  avatarEyeColor: string;
  avatarEyes: string;
  avatarExpression: string;
  avatarHat: string;
  avatarOutfit: string;
  avatarShirt: string;
  avatarPants: string;
  avatarShoes: string;
  avatarGlasses: string;
  avatarCostume: string;
  avatarAccessory: string;
  personalTransforms?: Record<string, ClothingTransform>;
}

export interface BombItPlayerInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  placeBomb: boolean;
  punch: boolean;
  kick: boolean;
}

export const EMPTY_BOMB_IT_INPUT: BombItPlayerInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  placeBomb: false,
  punch: false,
  kick: false,
};

export interface BombItFighterState {
  slot: number; // 0..3
  id: string; // uid or bot_<slot>
  username: string;
  isBot: boolean;
  botDifficulty?: BombItBotDifficulty;
  accent: string;
  appearance: BombItAppearance;
  x: number; // tile-space float (col + 0.5 is center of col)
  y: number; // tile-space float (row + 0.5 is center of row)
  dir: BombItDir;
  facing: 'left' | 'right';
  moving: boolean;
  alive: boolean;
  eliminatedAt: number | null;
  placement: number | null; // 1..4 (null while alive)
  // Current-match upgrades (reset every new match)
  bombLimit: number;
  blastRange: number;
  speedTier: number;
  canKick: boolean;
  canPunch: boolean;
  lives: number;
  maxLives: number;
  hasShield: boolean;
  invulnMs: number;
  respawnMs: number;
  weapon: BombItWeaponKind | null;
  weaponCharges: number;
  // Runtime combat timers (ms remaining)
  stunMs: number;
  action: BombItPlayerAction;
  actionTimerMs: number;
  kickCooldownMs: number;
  punchCooldownMs: number;
  // Tracking
  kills: number;
  cratesBroken: number;
  itemsCollected: number;
  zonesCaptured: number;
  coinsCollected: number;
  score: number;
  // Bot-internal state (stripped from snapshots sent over WS)
  botTargetX?: number;
  botTargetY?: number;
  botThinkMs?: number;
  botLastBombAt?: number;
  botLastPosX?: number;
  botLastPosY?: number;
  botStuckMs?: number;
}

export interface BombItBombState {
  id: string;
  ownerSlot: number;
  col: number;
  row: number;
  x: number; // float tile center
  y: number;
  fuseMs: number;
  maxFuseMs: number;
  range: number;
  /** Players who started on top of this bomb and can walk off it once */
  passThroughSlots: number[];
  /** Sliding velocity when kicked (tiles/sec) */
  vx: number;
  vy: number;
  /** Arcing animation when punched */
  arcFromX?: number;
  arcFromY?: number;
  arcToCol?: number;
  arcToRow?: number;
  arcProgress?: number; // 0..1
  chainTriggered?: boolean;
}

export interface BombItExplosionCell {
  col: number;
  row: number;
  dir: 'center' | BombItDir;
  isEnd: boolean;
  ttlMs: number;
  maxTtlMs: number;
  ownerSlot: number;
}

export interface BombItPowerUpItem {
  id: string;
  col: number;
  row: number;
  kind: BombItPowerUpKind;
  graceMs: number; // protects freshly revealed upgrade from the blast that uncovered it
  spawnedAt: number;
}

export interface BombItBurstEffect {
  id: string;
  x: number;
  y: number;
  kind: 'crate' | 'pickup' | 'punch' | 'kick' | 'ko' | 'confetti' | 'shield_pop' | 'coin' | 'zone';
  color?: string;
  ttlMs: number;
  maxTtlMs: number;
}

export interface BombItGreenZone {
  id: string;
  col: number;
  row: number;
  progress: number; // 0..1 capture progress
  ownerSlot: number | null; // fighter currently holding the zone
}

export interface BombItCoinItem {
  id: string;
  col: number;
  row: number;
  spawnedAt: number;
}

export interface BombItSkyBomb {
  id: string;
  col: number;
  row: number;
  timerMs: number;
  maxTimerMs: number;
}

export interface BombItBeamEffect {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'lightning' | 'hammer';
  color: string;
  ttlMs: number;
  maxTtlMs: number;
}

export interface BombItSimState {
  matchId: string;
  mapId: BombItMapId;
  mode: BombItGameMode;
  modeTarget: number;
  phase: 'loading' | 'playing' | 'finished';
  loadingMs: number;
  elapsedMs: number;
  grid: BombItTile[][]; // [row][col]
  hiddenPowerUps: Record<string, BombItPowerUpKind>; // key "col,row"
  fighters: BombItFighterState[];
  bombs: BombItBombState[];
  explosions: BombItExplosionCell[];
  powerUps: BombItPowerUpItem[];
  effects: BombItBurstEffect[];
  greenZones: BombItGreenZone[];
  coins: BombItCoinItem[];
  skyBombs: BombItSkyBomb[];
  beams: BombItBeamEffect[];
  nextSkyBombMs: number;
  nextCoinSpawnMs: number;
  winnerSlot: number | null;
  isDraw: boolean;
  finishedAt: number | null;
  nextEntityId: number;
  shakeIntensity: number;
}

export interface BombItFighterSnapshot {
  slot: number;
  id: string;
  username: string;
  isBot: boolean;
  botDifficulty?: BombItBotDifficulty;
  accent: string;
  appearance: BombItAppearance;
  x: number;
  y: number;
  dir: BombItDir;
  facing: 'left' | 'right';
  moving: boolean;
  alive: boolean;
  placement: number | null;
  bombLimit: number;
  activeBombs: number;
  blastRange: number;
  speedTier: number;
  canKick: boolean;
  canPunch: boolean;
  lives: number;
  maxLives: number;
  hasShield: boolean;
  invulnMs: number;
  respawnMs: number;
  weapon: BombItWeaponKind | null;
  weaponCharges: number;
  stunMs: number;
  action: BombItPlayerAction;
  kills: number;
  cratesBroken: number;
  itemsCollected: number;
  zonesCaptured: number;
  coinsCollected: number;
  score: number;
}

export interface BombItSnapshot {
  matchId: string;
  mapId: BombItMapId;
  mode: BombItGameMode;
  modeTarget: number;
  phase: 'loading' | 'playing' | 'finished';
  loadingMs: number;
  elapsedMs: number;
  grid: BombItTile[][];
  fighters: BombItFighterSnapshot[];
  bombs: BombItBombState[];
  explosions: BombItExplosionCell[];
  powerUps: BombItPowerUpItem[];
  effects: BombItBurstEffect[];
  greenZones: BombItGreenZone[];
  coins: BombItCoinItem[];
  skyBombs: BombItSkyBomb[];
  beams: BombItBeamEffect[];
  winnerSlot: number | null;
  isDraw: boolean;
  shakeIntensity: number;
}

export interface BombItLobbyMember {
  slot: number;
  uid: string;
  username: string;
  isHost: boolean;
  isReady: boolean;
  isBot: boolean;
  botDifficulty?: BombItBotDifficulty;
  accent: string;
  appearance: BombItAppearance;
}

export interface BombItLobbySnapshot {
  roomId: string;
  code: string;
  isPrivate: boolean;
  hostUid: string;
  fillBots: boolean;
  status: 'waiting' | 'loading' | 'playing' | 'finished';
  members: BombItLobbyMember[];
  mapId?: BombItMapId;
  mode: BombItGameMode;
}

export interface BombItRewardPayload {
  matchId: string;
  placement: number;
  isDraw: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  newCoins: number;
  newXp: number;
  newLevel?: number;
}

export const BOMB_IT_SLOT_ACCENTS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'] as const;

export const BOMB_IT_REWARDS: Record<
  'win' | 'draw' | '2nd' | '3rd' | '4th',
  { coins: number; xp: number }
> = {
  win: { coins: 140, xp: 70 },
  draw: { coins: 80, xp: 45 },
  '2nd': { coins: 75, xp: 40 },
  '3rd': { coins: 50, xp: 30 },
  '4th': { coins: 35, xp: 25 },
};

export function getBombItReward(placement: number, isDraw: boolean): { coins: number; xp: number } {
  if (isDraw) return BOMB_IT_REWARDS.draw;
  if (placement === 1) return BOMB_IT_REWARDS.win;
  if (placement === 2) return BOMB_IT_REWARDS['2nd'];
  if (placement === 3) return BOMB_IT_REWARDS['3rd'];
  return BOMB_IT_REWARDS['4th'];
}

export const BOMB_IT_MODE_IDS: BombItGameMode[] = [
  'arcade',
  'battle_royale',
  'green_zone',
  'survive',
  'treasure_trail',
];

export const BOMB_IT_MODE_META: Record<
  BombItGameMode,
  {
    id: BombItGameMode;
    name: string;
    english: string;
    short: string;
    desc: string;
    target: number;
    scoreLabel: string;
    gradient: string;
    border: string;
    badgeBg: string;
    shadow: string;
    icon: 'trophy' | 'swords' | 'flag' | 'heart' | 'coins';
  }
> = {
  arcade: {
    id: 'arcade',
    name: 'ארקייד',
    english: 'Arcade',
    short: 'האחרון ששורד',
    desc: 'פוצץ את כל היריבים והיה האחרון שנשאר בזירה!',
    target: 0,
    scoreLabel: 'הריגות',
    gradient: 'from-[#facc15] via-[#f59e0b] to-[#ea580c]',
    border: '#fef08a',
    badgeBg: '#9a3412',
    shadow: '#7c2d12',
    icon: 'trophy',
  },
  battle_royale: {
    id: 'battle_royale',
    name: 'באטל רויאל',
    english: 'Battle Royale',
    short: '5 הריגות',
    desc: 'קרב אקשן עם חזרה מהירה! הראשון שמשיג 5 הריגות מנצח.',
    target: 5,
    scoreLabel: 'הריגות',
    gradient: 'from-[#fb7185] via-[#f43f5e] to-[#be123c]',
    border: '#fecdd3',
    badgeBg: '#881337',
    shadow: '#881337',
    icon: 'swords',
  },
  green_zone: {
    id: 'green_zone',
    name: 'אזור ירוק',
    english: 'Green Zone',
    short: '6 אזורים',
    desc: 'תפוס והחזק את האזורים הירוקים המוארים! הראשון ל-6 מנצח.',
    target: 6,
    scoreLabel: 'אזורים',
    gradient: 'from-[#4ade80] via-[#22c55e] to-[#059669]',
    border: '#bbf7d0',
    badgeBg: '#065f46',
    shadow: '#064e3b',
    icon: 'flag',
  },
  survive: {
    id: 'survive',
    name: 'הישרדות',
    english: 'Survive',
    short: '3 חיים',
    desc: 'התחל עם 3 לבבות ושרוד גם את פצצות השמיים הנופלות!',
    target: 0,
    scoreLabel: 'חיים',
    gradient: 'from-[#c084fc] via-[#9333ea] to-[#6d28d9]',
    border: '#f5d0fe',
    badgeBg: '#4c1d95',
    shadow: '#3b0764',
    icon: 'heart',
  },
  treasure_trail: {
    id: 'treasure_trail',
    name: 'שביל האוצר',
    english: 'Treasure Trail',
    short: '10 מטבעות',
    desc: 'שבור ארגזים ואסוף מטבעות זהב מנצנצים! הראשון ל-10 מנצח.',
    target: 10,
    scoreLabel: 'מטבעות',
    gradient: 'from-[#38bdf8] via-[#0ea5e9] to-[#0284c7]',
    border: '#bae6fd',
    badgeBg: '#075985',
    shadow: '#0c4a6e',
    icon: 'coins',
  },
};

export const POWER_UP_META: Record<
  BombItPowerUpKind,
  { name: string; short: string; desc: string; bg: string; border: string; glow: string }
> = {
  bombs: {
    name: 'כמות פצצות',
    short: 'פצצה +1',
    desc: 'מאפשר להניח עד 6 פצצות במקביל (שדרוג נפוץ!)',
    bg: '#334155',
    border: '#FDE047',
    glow: 'rgba(250,204,21,0.6)',
  },
  range: {
    name: 'טווח פיצוץ',
    short: 'טווח +1',
    desc: 'מגדיל את מרחק הפיצוץ לארבעת הכיוונים',
    bg: '#EA580C',
    border: '#FEF08A',
    glow: 'rgba(251,146,60,0.65)',
  },
  speed: {
    name: 'מהירות',
    short: 'מהירות',
    desc: 'מגדיל את מהירות התנועה בזירה',
    bg: '#0284C7',
    border: '#BAE6FD',
    glow: 'rgba(56,189,248,0.65)',
  },
  kick: {
    name: 'בעיטת פצצה',
    short: 'בעיטה',
    desc: 'בעיטה בפצצה שגורמת לה להחליק על גבי המשבצות',
    bg: '#059669',
    border: '#A7F3D0',
    glow: 'rgba(52,211,153,0.65)',
  },
  punch: {
    name: 'אגרוף',
    short: 'אגרוף',
    desc: 'הודף פצצות מעל מכשולים או מרחיק יריבים קרובים',
    bg: '#9333EA',
    border: '#F5D0FE',
    glow: 'rgba(192,132,252,0.65)',
  },
  shield: {
    name: 'מגן כוכב',
    short: 'מגן',
    desc: 'בועת הגנה זוהרת שסופגת פגיעת פיצוץ אחת ומצילה אותך!',
    bg: '#0EA5E9',
    border: '#7DD3FC',
    glow: 'rgba(56,189,248,0.75)',
  },
  heart: {
    name: 'לב חיים',
    short: 'חיים +1',
    desc: 'מוסיף לב חיים נוסף (עד 4 לבבות) שמציל מהדחה!',
    bg: '#E11D48',
    border: '#FECDD3',
    glow: 'rgba(244,63,94,0.7)',
  },
  megahammer: {
    name: 'פטיש מגה',
    short: 'נשק: פטיש (3)',
    desc: 'לחץ על מקש אגרוף כדי להכות סביבך, לנפץ ארגזים ולהמם יריבים!',
    bg: '#7C3AED',
    border: '#FDE047',
    glow: 'rgba(192,132,252,0.8)',
  },
  lightning: {
    name: 'רובה ברק',
    short: 'נשק: ברק (2)',
    desc: 'יורה קרן ברק מהירה ישר קדימה (עד 5 משבצות) ופוגע ביריבים וארגזים!',
    bg: '#0284C7',
    border: '#FEF08A',
    glow: 'rgba(250,204,21,0.82)',
  },
};

export const BOT_PRESETS: ReadonlyArray<{
  name: string;
  difficulty: BombItBotDifficulty;
  appearance: BombItAppearance;
}> = [
  {
    name: 'זיפי החופר',
    difficulty: 'easy',
    appearance: {
      level: 4,
      avatarSpecies: 'species_fluff',
      avatarColor: 'color_coral',
      avatarEyeColor: 'eyecolor_ink',
      avatarEyes: 'eyes_happy',
      avatarExpression: 'expr_smile',
      avatarHat: 'hat_none',
      avatarOutfit: 'outfit_scarf',
      avatarShirt: 'shirt_none',
      avatarPants: 'pants_none',
      avatarShoes: 'shoes_none',
      avatarGlasses: 'glasses_none',
      avatarCostume: 'costume_none',
      avatarAccessory: 'acc_none',
    },
  },
  {
    name: 'פוצ׳י הפרוע',
    difficulty: 'medium',
    appearance: {
      level: 7,
      avatarSpecies: 'species_puff',
      avatarColor: 'color_mint',
      avatarEyeColor: 'eyecolor_ink',
      avatarEyes: 'eyes_determined',
      avatarExpression: 'expr_grin',
      avatarHat: 'hat_bandana',
      avatarOutfit: 'outfit_cape',
      avatarShirt: 'shirt_none',
      avatarPants: 'pants_none',
      avatarShoes: 'shoes_none',
      avatarGlasses: 'glasses_none',
      avatarCostume: 'costume_none',
      avatarAccessory: 'acc_none',
    },
  },
  {
    name: 'בומבי האלוף',
    difficulty: 'hard',
    appearance: {
      level: 12,
      avatarSpecies: 'species_frost',
      avatarColor: 'color_sunny',
      avatarEyeColor: 'eyecolor_ink',
      avatarEyes: 'eyes_star',
      avatarExpression: 'expr_smirk',
      avatarHat: 'hat_crown',
      avatarOutfit: 'outfit_ninja',
      avatarShirt: 'shirt_none',
      avatarPants: 'pants_none',
      avatarShoes: 'shoes_none',
      avatarGlasses: 'glasses_none',
      avatarCostume: 'costume_none',
      avatarAccessory: 'acc_none',
    },
  },
];

export const BOT_DIFFICULTY_LABEL: Record<BombItBotDifficulty, string> = {
  easy: 'קל',
  medium: 'בינוני',
  hard: 'חכם',
};

export function createBombItAppearanceFromUser(raw: {
  level?: number;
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
  personalTransforms?: Record<string, ClothingTransform>;
}): BombItAppearance {
  return {
    level: Math.max(1, Number(raw.level || 1)),
    avatarSpecies: raw.avatarSpecies || 'species_fluff',
    avatarColor: raw.avatarColor || 'color_sky',
    avatarEyeColor: raw.avatarEyeColor || 'eyecolor_ink',
    avatarEyes: raw.avatarEyes || 'eyes_happy',
    avatarExpression: raw.avatarExpression || 'expr_smile',
    avatarHat: raw.avatarHat || 'hat_none',
    avatarOutfit: raw.avatarOutfit || 'outfit_none',
    avatarShirt: raw.avatarShirt || 'shirt_none',
    avatarPants: raw.avatarPants || 'pants_none',
    avatarShoes: raw.avatarShoes || 'shoes_none',
    avatarGlasses: raw.avatarGlasses || 'glasses_none',
    avatarCostume: raw.avatarCostume || 'costume_none',
    avatarAccessory: raw.avatarAccessory || 'acc_none',
    personalTransforms: raw.personalTransforms,
  };
}
