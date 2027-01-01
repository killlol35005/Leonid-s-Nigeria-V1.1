import type {
  AttackDirection,
  FighterAnimState,
  SpecialVisualTheme,
  WeaponId,
} from './types';

export type ArenaMpSide = 'a' | 'b';

export type ArenaMpRoomStatus = 'lobby' | 'countdown' | 'fighting' | 'finished';

export type ArenaMpRoomMode = 'random' | 'invite';

export interface ArenaMpControlInput {
  moveLeft: boolean;
  moveRight: boolean;
  up: boolean;
  crouch: boolean;
  jump: boolean;
  attack: boolean;
  dodge: boolean;
  special: boolean;
  pickup: boolean;
  /** Monotonic counters so rapid taps are never missed between network ticks. */
  jumpSeq: number;
  attackSeq: number;
  dodgeSeq: number;
  specialSeq: number;
  pickupSeq: number;
}

export interface ArenaMpPlayerMeta {
  uid: string;
  username: string;
  heroId: string;
  ready: boolean;
  connected: boolean;
  rematch: boolean;
}

export interface ArenaMpOnlineUser {
  uid: string;
  username: string;
  inMatch: boolean;
}

export interface ArenaMpActiveAttackView {
  weaponId: WeaponId;
  direction: AttackDirection;
  isSpecial: boolean;
  startup: number;
  active: number;
}

export interface ArenaMpFighterSnapshot {
  side: ArenaMpSide;
  uid: string;
  username: string;
  heroId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  damagePercent: number;
  stocks: number;
  kos: number;
  special: number;
  weaponId: WeaponId;
  state: FighterAnimState;
  stateTime: number;
  stateDuration: number;
  onGround: boolean;
  wallSlideDir: -1 | 0 | 1;
  flipAngle: number;
  invulnTimer: number;
  hitFlashTimer: number;
  pickupPopTimer: number;
  comboCount: number;
  activeAttack: ArenaMpActiveAttackView | null;
}

export interface ArenaMpWeaponDropSnapshot {
  id: number;
  weaponId: WeaponId;
  x: number;
  y: number;
  landed: boolean;
  bobPhase: number;
  spawnAnim: number;
}

export interface ArenaMpPlayerStats {
  hitsLanded: number;
  dodgesSuccess: number;
  specialsUsed: number;
  weaponsPicked: number;
  damageDealt: number;
  maxCombo: number;
  kos: number;
  stocksLeft: number;
  score: number;
  coinsAwarded: number;
}

export interface ArenaMpRoomSnapshot {
  roomId: string;
  code: string;
  mode: ArenaMpRoomMode;
  status: ArenaMpRoomStatus;
  stageId: string;
  hostUid: string;
  playerA: ArenaMpPlayerMeta;
  playerB: ArenaMpPlayerMeta | null;
  countdownSec: number;
  roundTimeSec: number;
  maxRoundTimeSec: number;
  bannerText: string | null;
  bannerTone: 'gold' | 'red' | 'cyan' | null;
  winnerSide: ArenaMpSide | 'draw' | null;
  winReason: 'ko' | 'timeout' | 'forfeit' | 'disconnect' | null;
  disconnectedUid: string | null;
  disconnectGraceSec: number;
  elapsedSec: number;
  statsA: ArenaMpPlayerStats;
  statsB: ArenaMpPlayerStats;
  /** Server monotonic tick used to order snapshots cleanly. */
  tick: number;
  fighters: ArenaMpFighterSnapshot[];
  drops: ArenaMpWeaponDropSnapshot[];
  hitstopTimer: number;
  specialFlashTimer: number;
}

export type ArenaMpEvent =
  | {
      kind: 'slash';
      x: number;
      y: number;
      facing: 1 | -1;
      radius: number;
      color: string;
      glow: string;
      angleStart: number;
      angleEnd: number;
      life: number;
      heavy: boolean;
      style: 'arc' | 'heavy_slam' | 'thrust' | 'flurry';
    }
  | {
      kind: 'shockwave';
      x: number;
      y: number;
      maxRadius: number;
      color: string;
      life: number;
      theme: SpecialVisualTheme;
    }
  | {
      kind: 'burst';
      x: number;
      y: number;
      count: number;
      color: string;
      shape: 'circle' | 'spark' | 'star';
      speed: number;
    }
  | {
      kind: 'ring';
      x: number;
      y: number;
      size: number;
      color: string;
    }
  | {
      kind: 'dust';
      x: number;
      y: number;
      count: number;
    }
  | {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      color: string;
      stroke: string;
      size: number;
    }
  | {
      kind: 'blast';
      edge: 'left' | 'right' | 'top' | 'bottom';
      x: number;
      y: number;
      color: string;
    }
  | {
      kind: 'shake';
      strength: number;
      duration: number;
    }
  | {
      kind: 'sfx';
      sound: 'jump' | 'air_jump' | 'dodge' | 'whoosh' | 'hit' | 'heavy_hit' | 'special' | 'pickup' | 'ko' | 'win' | 'loss';
      weaponId?: WeaponId;
      damagePercent?: number;
    };

export interface ArenaMpFramePayload {
  roomId: string;
  tick: number;
  roundTimeSec: number;
  bannerText: string | null;
  bannerTone: 'gold' | 'red' | 'cyan' | null;
  hitstopTimer: number;
  specialFlashTimer: number;
  fighters: ArenaMpFighterSnapshot[];
  drops: ArenaMpWeaponDropSnapshot[];
  events: ArenaMpEvent[];
}

export interface ArenaMpInvitePayload {
  inviteId: string;
  roomId: string;
  code: string;
  fromUid: string;
  fromUsername: string;
  stageId: string;
  heroId: string;
  expiresAt: number;
}

export interface ArenaMpQueueStatus {
  inQueue: boolean;
  queueCount: number;
}

export type ArenaMpServerMessage =
  | { event: 'arena:queue_status'; payload: ArenaMpQueueStatus }
  | { event: 'arena:room_state'; payload: ArenaMpRoomSnapshot | null }
  | { event: 'arena:frame'; payload: ArenaMpFramePayload }
  | { event: 'arena:online_players'; payload: { players: ArenaMpOnlineUser[] } }
  | { event: 'arena:invite_incoming'; payload: ArenaMpInvitePayload }
  | { event: 'arena:invite_declined'; payload: { inviteId: string; byUsername: string } }
  | { event: 'arena:invite_sent'; payload: { targetUsername: string; roomId: string; code: string } }
  | { event: 'arena:error'; payload: { error: string } };
