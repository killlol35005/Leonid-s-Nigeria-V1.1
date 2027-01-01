export type LavaEscapeScreenState =
  | 'title'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'game_over';

export type PlatformKind =
  | 'solid'
  | 'crumble'
  | 'moving'
  | 'magma'
  | 'bounce'
  | 'vanish';

export interface Platform {
  id: number;
  kind: PlatformKind;
  x: number; // left edge in world units
  y: number; // landing surface Y in world units (more negative = higher)
  width: number;
  height: number; // visual height derived from sprite aspect ratio
  // Moving platform state
  baseX: number;
  moveRange: number;
  moveSpeed: number;
  movePhase: number;
  // Crumble / vanish state
  state: 'idle' | 'triggered' | 'gone';
  stateTimer: number;
  shakeAmount: number;
  opacity: number;
  // Magma heat timer (burns after standing briefly)
  heatTimer: number;
  // Bounce animation kick
  bounceAnim: number;
  // Vanish periodic cycle
  vanishPeriod: number;
  vanishPhase: number;
  // Visual landing dip when player touches down
  landingDip: number;
}

export type HazardKind = 'boulder' | 'fire_burst';

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  warnTimer: number; // > 0 while telegraphing before falling/erupting
  active: boolean;
  hitDone: boolean;
  height: number;
}

export type PickupKind = 'gem' | 'shield';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  radius: number;
  bobPhase: number;
  collected: boolean;
  collectAnim: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  gravity: number;
  kind: 'spark' | 'dust' | 'rock' | 'ember' | 'smoke' | 'ring' | 'splash';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LavaEscapeHudSnapshot {
  score: number;
  heightM: number;
  gemsCollected: number;
  combo: number;
  maxCombo: number;
  shieldActive: boolean;
  lavaDanger: number; // 0..1 proximity danger factor
  elapsedSec: number;
  stageLabel: string;
}

export interface LavaEscapeAvatarPose {
  visible: boolean;
  screenX: number;
  screenY: number;
  scale: number;
  facing: 'left' | 'right';
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  moving: boolean;
  falling: boolean;
  shielded: boolean;
  heatRatio: number; // 0..1 standing on magma platform
  hitFlash: number; // 0..1
  inLava: boolean;
}

export interface LavaEscapeRunResult {
  score: number;
  heightM: number;
  gemsCollected: number;
  maxCombo: number;
  elapsedSec: number;
  deathReason: 'lava' | 'boulder' | 'fire';
  isLocalNewBest: boolean;
}

export interface LavaEscapeProgressData {
  bestScore: number;
  bestHeight: number;
  totalRuns: number;
  totalGems: number;
  maxCombo: number;
  skillXp: number;
  skillLevel: number;
}

export interface LavaEscapeLeaderboardRow {
  uid: string;
  username: string;
  bestScore: number;
  bestHeight: number;
  skillLevel: number;
  avatarSpecies: string;
  avatarColor: string;
}

export interface LavaEscapeCompleteResponse {
  alreadyClaimed: boolean;
  coinsAwarded: number;
  levelUpBonus: number;
  scoreAwarded: number;
  xpAwarded: number;
  isNewBest: boolean;
  progress: LavaEscapeProgressData;
  leaderboard: LavaEscapeLeaderboardRow[];
}

export interface PlatformGuideItem {
  kind: PlatformKind;
  name: string;
  desc: string;
  sprite: string;
  accent: string;
}

export const PLATFORM_GUIDE_ITEMS: PlatformGuideItem[] = [
  {
    kind: 'solid',
    name: 'סלע בזלת יציב',
    desc: 'מדרגת מנוחה בטוחה לכל נחיתה.',
    sprite: '/assets/lava_escape/plat_solid.png',
    accent: '#F59E0B',
  },
  {
    kind: 'moving',
    name: 'מדרגת אובסידיאן נעה',
    desc: 'מחליקה מצד לצד – תזמן את הקפיצה.',
    sprite: '/assets/lava_escape/plat_moving.png',
    accent: '#38BDF8',
  },
  {
    kind: 'crumble',
    name: 'אבן מתפוררת',
    desc: 'רועדת ונשברת מיד אחרי הנחיתה!',
    sprite: '/assets/lava_escape/plat_crumble.png',
    accent: '#FB923C',
  },
  {
    kind: 'bounce',
    name: 'קריסטל קפיצי',
    desc: 'משגר אותך גבוה למעלה בזינוק על.',
    sprite: '/assets/lava_escape/plat_bounce.png',
    accent: '#2DD4BF',
  },
  {
    kind: 'magma',
    name: 'מדרגת מגמה לוהטת',
    desc: 'חמה במיוחד – קפוץ מהר לפני שתבעיר!',
    sprite: '/assets/lava_escape/plat_magma.png',
    accent: '#EF4444',
  },
  {
    kind: 'vanish',
    name: 'אבן אפר נעלמת',
    desc: 'מופיעה ונעלמת בענן עשן וולקני.',
    sprite: '/assets/lava_escape/plat_vanish.png',
    accent: '#C4B5FD',
  },
];
