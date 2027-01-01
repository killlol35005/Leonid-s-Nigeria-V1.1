export type WhosThereCharacterType =
  | 'troll'
  | 'ghost'
  | 'hatter'
  | 'golden_hatter'
  | 'snow_white';

export type WhosThereGameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface WhosThereCharacterMeta {
  type: WhosThereCharacterType;
  label: string;
  shortRule: string;
  spriteUrl: string;
  aspectRatio: number; // width / height of trimmed sprite
  catchPoints: number;
  pointPenaltyPerSec: number;
  lifeLossEverySec: number;
  staysUntilClicked: boolean;
  isForbidden: boolean;
  glowColor: string;
  accentHex: string;
}

export const WHOS_THERE_BACKDROP_URL = '/src/assets/images/whos_there_backdrop_1798471704222.jpg';
export const WHOS_THERE_TITLE_BG_URL = '/src/assets/images/whos_there_title_bg_1798471705435.jpg';

export const ROUND_DURATION_SEC = 75;
export const MAX_LIVES = 4;
export const STAGE_W = 1280;
export const STAGE_H = 720;
export const COINS_PER_POINT = 1;
export const STREAK_BONUS_EVERY = 5;
export const STREAK_BONUS_POINTS = 25;

export const WHOS_THERE_CHARACTERS: Record<WhosThereCharacterType, WhosThereCharacterMeta> = {
  troll: {
    type: 'troll',
    label: 'פופ טרול',
    shortRule: '+25 נק׳ רגיל',
    spriteUrl: '/assets/whos_there/troll.png',
    aspectRatio: 503 / 560,
    catchPoints: 25,
    pointPenaltyPerSec: 0,
    lifeLossEverySec: 0,
    staysUntilClicked: false,
    isForbidden: false,
    glowColor: 'rgba(134, 239, 172, 0.55)',
    accentHex: '#4ADE80',
  },
  ghost: {
    type: 'ghost',
    label: 'פופ רוח רפאים',
    shortRule: '+50 נק׳ (כפול!)',
    spriteUrl: '/assets/whos_there/ghost.png',
    aspectRatio: 445 / 560,
    catchPoints: 50,
    pointPenaltyPerSec: 0,
    lifeLossEverySec: 0,
    staysUntilClicked: false,
    isForbidden: false,
    glowColor: 'rgba(125, 211, 252, 0.72)',
    accentHex: '#38BDF8',
  },
  hatter: {
    type: 'hatter',
    label: 'הכובען המשוגע',
    shortRule: 'נשאר בחוץ · -15/ש׳ · חיים כל 5ש׳',
    spriteUrl: '/assets/whos_there/hatter.png',
    aspectRatio: 450 / 560,
    catchPoints: 45,
    pointPenaltyPerSec: 15,
    lifeLossEverySec: 5,
    staysUntilClicked: true,
    isForbidden: false,
    glowColor: 'rgba(244, 63, 94, 0.72)',
    accentHex: '#F43F5E',
  },
  golden_hatter: {
    type: 'golden_hatter',
    label: 'הכובען המוזהב',
    shortRule: 'נדיר · -35/ש׳ · +200 בונוס!',
    spriteUrl: '/assets/whos_there/golden_hatter.png',
    aspectRatio: 429 / 560,
    catchPoints: 200,
    pointPenaltyPerSec: 35,
    lifeLossEverySec: 5,
    staysUntilClicked: true,
    isForbidden: false,
    glowColor: 'rgba(250, 204, 21, 0.85)',
    accentHex: '#FACC15',
  },
  snow_white: {
    type: 'snow_white',
    label: 'פופ שלגיה',
    shortRule: 'אסור ללחוץ! -1 חיים',
    spriteUrl: '/assets/whos_there/snow_white.png',
    aspectRatio: 484 / 560,
    catchPoints: 0,
    pointPenaltyPerSec: 0,
    lifeLossEverySec: 0,
    staysUntilClicked: false,
    isForbidden: true,
    glowColor: 'rgba(251, 146, 60, 0.45)',
    accentHex: '#FB7185',
  },
};

export interface TreeHoleDef {
  id: number;
  cx: number; // horizontal center of hole on 1280x720 stage
  cy: number; // vertical center of hole opening on 1280x720 stage
  rx: number; // inner hollow horizontal radius
  ry: number; // inner hollow vertical radius
  scale: number;
  row: 'back' | 'front';
  variant: 0 | 1 | 2;
  unlockAtSec: number; // progressive pacing: all holes become active as match ramps
}

export const TREE_HOLES: ReadonlyArray<TreeHoleDef> = [
  // Back row (higher & slightly smaller)
  { id: 0, cx: 292, cy: 368, rx: 66, ry: 58, scale: 0.88, row: 'back', variant: 0, unlockAtSec: 0 },
  { id: 1, cx: 640, cy: 334, rx: 72, ry: 62, scale: 0.94, row: 'back', variant: 1, unlockAtSec: 0 },
  { id: 2, cx: 988, cy: 368, rx: 66, ry: 58, scale: 0.88, row: 'back', variant: 2, unlockAtSec: 8 },
  // Front row (larger & closer to the viewer)
  { id: 3, cx: 188, cy: 554, rx: 74, ry: 62, scale: 1.0, row: 'front', variant: 2, unlockAtSec: 16 },
  { id: 4, cx: 472, cy: 572, rx: 80, ry: 66, scale: 1.06, row: 'front', variant: 0, unlockAtSec: 0 },
  { id: 5, cx: 808, cy: 572, rx: 80, ry: 66, scale: 1.06, row: 'front', variant: 1, unlockAtSec: 4 },
  { id: 6, cx: 1092, cy: 554, rx: 74, ry: 62, scale: 1.0, row: 'front', variant: 0, unlockAtSec: 22 },
];

export interface WhosThereCaughtBreakdown {
  troll: number;
  ghost: number;
  hatter: number;
  golden_hatter: number;
}

export interface WhosThereHudSnapshot {
  score: number;
  lives: number;
  maxLives: number;
  timeRemainingSec: number;
  bonusEarned: number;
  streak: number;
  activeHatters: number;
  caughtTotal: number;
  caughtBreakdown: WhosThereCaughtBreakdown;
  mistakes: number;
  pointsLost: number;
  endedReason?: 'time_up' | 'no_lives';
}

export interface WhosThereRunResult {
  score: number;
  coinsEstimate: number;
  timeSurvivedSec: number;
  bonusEarned: number;
  caughtTotal: number;
  caughtBreakdown: WhosThereCaughtBreakdown;
  mistakes: number;
  pointsLost: number;
  endedReason: 'time_up' | 'no_lives';
}

export interface WhosThereProgressData {
  bestScore: number;
  totalRuns: number;
  totalCaught: number;
  totalMistakes: number;
  skillXp: number;
  skillLevel: number;
}

export interface WhosThereLeaderboardRow {
  uid: string;
  username: string;
  bestScore: number;
  skillLevel: number;
}

export interface WhosThereCompleteResponse {
  alreadyClaimed: boolean;
  coinsAwarded: number;
  levelUpBonus: number;
  scoreAwarded: number;
  xpAwarded: number;
  isNewBest: boolean;
  progress: WhosThereProgressData;
}
