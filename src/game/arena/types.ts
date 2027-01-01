export type ArenaGameScreen = 'TITLE' | 'FIGHTING' | 'PAUSED' | 'RESULTS';

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'land'
  | 'wallslide'
  | 'attack'
  | 'air_attack'
  | 'block'
  | 'dodge'
  | 'hit'
  | 'tumble'
  | 'knockdown'
  | 'special'
  | 'respawn'
  | 'victory'
  | 'defeat';

export type FightingStyle = 'balanced' | 'rusher' | 'tank' | 'striker';

export type FighterDifficulty = 'easy' | 'medium' | 'hard' | 'champion';

export type SpecialVisualTheme = 'solar_slash' | 'crimson_fury' | 'royal_surge' | 'lucha_meteor';

export type WeaponId = 'unarmed' | 'sword' | 'hammer' | 'spear' | 'gauntlets';

export type AttackDirection = 'neutral' | 'side' | 'up' | 'down' | 'air' | 'dair';

export interface ArenaPlatform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Solid islands block from sides & bottom and allow wall-slides/wall-jumps. Semi-solid platforms can be jumped through from below and dropped through with Down. */
  solid: boolean;
  /** Visual style hint for the stage renderer. */
  variant?: 'main' | 'floating' | 'bridge' | 'crystal';
}

export interface ArenaStageDef {
  id: string;
  name: string;
  subtitle: string;
  bgUrl: string;
  platforms: ArenaPlatform[];
  /** Blast zones outside the logical stage (1280x720) — crossing any zone triggers a KO Ring-Out! */
  blastLeft: number;
  blastRight: number;
  blastTop: number;
  blastBottom: number;
  playerSpawn: { x: number; y: number };
  opponentSpawn: { x: number; y: number };
  weaponDropXs: number[];
  ambientType: 'clouds' | 'embers' | 'snow' | 'gold';
  theme: {
    topColor: string;
    midColor: string;
    bottomColor: string;
    trimColor: string;
    glowColor: string;
    inkColor: string;
    bannerColor: string;
    bannerAccent: string;
  };
}

export interface WeaponAttackSpec {
  damage: number;
  baseKnockback: number;
  knockbackScaling: number;
  /** Launch angle in degrees relative to facing direction (0 = right, 90 = straight up, -90 = spike down). */
  launchAngleDeg: number;
  reachX: number;
  reachY: number;
  offsetX: number;
  offsetY: number;
  startup: number;
  active: number;
  recovery: number;
  lungeX: number;
  lungeY: number;
}

export interface ArenaWeaponDef {
  id: WeaponId;
  name: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  glowColor: string;
  swingColor: string;
  slashStyle: 'arc' | 'heavy_slam' | 'thrust' | 'flurry';
  light: WeaponAttackSpec;
  sideLight: WeaponAttackSpec;
  downLight: WeaponAttackSpec;
  airLight: WeaponAttackSpec;
  downAir: WeaponAttackSpec;
  special: WeaponAttackSpec & {
    kind: 'slash_dash' | 'meteor_slam' | 'pierce_lunge' | 'uppercut_flurry' | 'hero_sig';
    chargeTime: number;
  };
}

/**
 * Declarative fighter definition — adding any future uploaded character is a single entry
 * in ARENA_FIGHTERS with its own sprite, stats, style, special attack, and difficulty.
 */
export interface ArenaFighterDef {
  id: string;
  name: string;
  title: string;
  spriteUrl: string;
  /** Width / Height ratio of the character PNG for crisp undistorted rendering. */
  aspectRatio: number;
  /** Relative vertical scale multiplier (1.0 = standard gladiator height). */
  heightScale: number;
  /** Normalized horizontal center offset inside the sprite (0 = exact center). */
  anchorOffsetX?: number;
  /** Whether the original artwork naturally faces right (false = faces front/left). */
  naturalFacing: 'front' | 'right' | 'left';
  maxHp: number;
  speed: number;
  /** Weight factor for platform-fighter knockback scaling (1.0 = standard, >1 = harder to launch). */
  weight: number;
  airJumps: number;
  attackPower: number;
  specialPower: number;
  defenseMult: number;
  style: FightingStyle;
  difficulty: FighterDifficulty;
  specialName: string;
  specialTheme: SpecialVisualTheme;
  accentColor: string;
  glowColor: string;
}

export interface ArenaFighterHud {
  id: string;
  name: string;
  spriteUrl: string;
  damagePercent: number;
  stocks: number;
  maxStocks: number;
  kos: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponAccent: string;
  special: number; // 0..100
  animState: FighterAnimState;
  comboCount: number;
  jumpsRemaining: number;
  accentColor: string;
  facing: 1 | -1;
}

export interface ArenaHudSnapshot {
  stageId: string;
  stageName: string;
  player: ArenaFighterHud;
  opponent: ArenaFighterHud;
  roundTimeSec: number;
  maxRoundTimeSec: number;
  bannerText: string | null;
  bannerTone: 'gold' | 'red' | 'cyan' | null;
  hitsLanded: number;
  blocksSuccess: number;
  dodgesSuccess: number;
  specialsUsed: number;
  weaponsPicked: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
  score: number;
  winner: 'player' | 'opponent' | 'draw' | null;
}

export interface ArenaMatchResult {
  outcome: 'win' | 'loss' | 'draw';
  opponentId: string;
  heroId: string;
  stageId: string;
  elapsedSec: number;
  score: number;
  hitsLanded: number;
  blocksSuccess: number;
  dodgesSuccess: number;
  specialsUsed: number;
  weaponsPicked: number;
  playerKos: number;
  opponentKos: number;
  playerStocksLeft: number;
  maxCombo: number;
  damageDealt: number;
  playerHpRemaining: number;
}

export interface ArenaProgressData {
  wins: number;
  losses: number;
  bestScore: number;
  totalMatches: number;
  skillXp: number;
  skillLevel: number;
}

export interface ArenaLeaderboardRow {
  uid: string;
  username: string;
  wins: number;
  bestScore: number;
  skillLevel: number;
}

export interface ArenaCompleteResponse {
  alreadyClaimed: boolean;
  coinsAwarded: number;
  levelUpBonus: number;
  scoreAwarded: number;
  xpAwarded: number;
  isNewBest: boolean;
  progress: ArenaProgressData;
}

export const ARENA_STAGE_BG_URL = '/src/assets/images/tournament_arena_sky_stadium_1798462222339.jpg';
export const ARENA_LOGICAL_W = 1280;
export const ARENA_LOGICAL_H = 720;
export const ARENA_FLOOR_Y = 530;
export const ARENA_TOTAL_STOCKS = 3;
export const ARENA_ROUND_SECONDS = 180;
