export type SurfMode = 'practice' | 'normal' | 'advanced';

export type SurfScreenState = 'title' | 'playing' | 'paused' | 'results';

export type SurfboardId =
  | 'classic_teal'
  | 'sunset_coral'
  | 'gold_lightning'
  | 'crystal_prism'
  | 'aurora_legend';

export type SurferAnimState =
  | 'idle'
  | 'lean_left'
  | 'lean_right'
  | 'crouch'
  | 'jump_launch'
  | 'jump_apex'
  | 'trick_frontflip'
  | 'trick_backflip'
  | 'trick_spin'
  | 'trick_grab'
  | 'tube_ride'
  | 'land_absorb'
  | 'wobble'
  | 'wipeout'
  | 'recover'
  | 'celebrate';

export type TrickId =
  | 'frontflip'
  | 'backflip'
  | 'spin'
  | 'grab';

export interface SurfboardDef {
  id: SurfboardId;
  name: string;
  subtitle: string;
  unlockLabel: string;
  primary: string;
  secondary: string;
  accent: string;
  stripe: string;
  outline: string;
  speedBonus: number;
  jumpBonus: number;
  stabilityBonus: number;
  trickScoreMult: number;
  sparkleTrail?: boolean;
}

export interface SurfAvatarProfile {
  username: string;
  avatarSpecies: string;
  avatarColor: string;
  avatarEyeColor: string;
  avatarEyes: string;
  avatarExpression: string;
  avatarHat: string;
  avatarAccessory: string;
}

export interface SurfHudSnapshot {
  score: number;
  distanceM: number;
  timeRemainingSec: number;
  elapsedSec: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimerFrac: number;
  stability: number; // 0..100
  lives: number;
  maxLives: number;
  waveHeightLabel: 'רגוע' | 'בינוני' | 'גבוה' | 'ענק';
  speedKmh: number;
  chargeFrac: number; // 0..1 crouch jump charge
  animState: SurferAnimState;
  activeTrickLabel: string | null;
  lastLandingLabel: string | null;
  inAir: boolean;
  canTrick: boolean;
  inTube: boolean;
  starsCollected: number;
  bestScoreForMode: number;
  mode: SurfMode;
  hintText: string | null;
}

export interface SurfRunResult {
  mode: SurfMode;
  score: number;
  distanceM: number;
  elapsedSec: number;
  tricksLanded: number;
  perfectLandings: number;
  highWaveJumps: number;
  maxCombo: number;
  starsCollected: number;
  wipeouts: number;
  completedFullRun: boolean;
  rank: 'S' | 'A' | 'B' | 'C';
  trickBreakdown: Record<TrickId, number>;
}

export interface SurfProgressData {
  bestScorePractice: number;
  bestScoreNormal: number;
  bestScoreAdvanced: number;
  totalRuns: number;
  totalTricks: number;
  maxCombo: number;
  skillXp: number;
  skillLevel: number;
  unlockedBoards: SurfboardId[];
  selectedBoard: SurfboardId;
}

export interface SurfLeaderboardRow {
  uid: string;
  username: string;
  bestScore: number;
  selectedBoard: SurfboardId;
  skillLevel: number;
}

export interface SurfCompleteResponse {
  coinsAwarded: number;
  levelUpBonus?: number;
  scoreAwarded?: number;
  alreadyClaimed?: boolean;
  xpAwarded: number;
  isNewBest: boolean;
  newlyUnlockedBoards: SurfboardId[];
  progress: SurfProgressData;
}

export interface SurfModeConfig {
  id: SurfMode;
  name: string;
  subtitle: string;
  durationSec: number;
  maxLives: number;
  baseSpeed: number;
  waveScale: number;
  hazardRate: number;
  coinMultiplier: number;
  theme: 'day' | 'sunset';
}

export const SURF_MODES: Record<SurfMode, SurfModeConfig> = {
  practice: {
    id: 'practice',
    name: 'אימון',
    subtitle: 'גלים רגועים ללא הגבלת נפילות',
    durationSec: 0, // unlimited until player presses Finish
    maxLives: 99,
    baseSpeed: 295,
    waveScale: 0.78,
    hazardRate: 0,
    coinMultiplier: 1.0,
    theme: 'day',
  },
  normal: {
    id: 'normal',
    name: 'אתגר רגיל',
    subtitle: '90 שניות של גלי טורקיז ומכשולים',
    durationSec: 90,
    maxLives: 3,
    baseSpeed: 345,
    waveScale: 1.0,
    hazardRate: 1.0,
    coinMultiplier: 1.0,
    theme: 'day',
  },
  advanced: {
    id: 'advanced',
    name: 'אתגר מתקדם',
    subtitle: 'גלי שקיעה ענקיים · בונוס מרבי',
    durationSec: 105,
    maxLives: 3,
    baseSpeed: 405,
    waveScale: 1.28,
    hazardRate: 1.45,
    coinMultiplier: 1.0,
    theme: 'sunset',
  },
};

export interface TrickDef {
  id: TrickId;
  name: string;
  shortName: string;
  keyLabel: string;
  points: number;
  durationSec: number;
  minAirHeight: number;
  animState: SurferAnimState;
}

export const SURF_TRICKS: Record<TrickId, TrickDef> = {
  frontflip: {
    id: 'frontflip',
    name: 'סלטה קדמית',
    shortName: 'קדמית',
    keyLabel: 'Z / 1',
    points: 220,
    durationSec: 0.56,
    minAirHeight: 28,
    animState: 'trick_frontflip',
  },
  backflip: {
    id: 'backflip',
    name: 'סלטה אחורית',
    shortName: 'אחורית',
    keyLabel: 'X / 2',
    points: 240,
    durationSec: 0.58,
    minAirHeight: 30,
    animState: 'trick_backflip',
  },
  spin: {
    id: 'spin',
    name: 'סיבוב 360°',
    shortName: '360°',
    keyLabel: 'C / 3',
    points: 200,
    durationSec: 0.50,
    minAirHeight: 24,
    animState: 'trick_spin',
  },
  grab: {
    id: 'grab',
    name: 'אחיזת אוויר',
    shortName: 'אחיזה',
    keyLabel: 'V / 4',
    points: 180,
    durationSec: 0.44,
    minAirHeight: 22,
    animState: 'trick_grab',
  },
};

export const SURF_TRICK_ORDER: TrickId[] = ['frontflip', 'backflip', 'spin', 'grab'];
