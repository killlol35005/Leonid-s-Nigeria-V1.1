import { BOMB_IT_SPAWNS, buildMapGrid, pickRandomMapId } from './maps';
import {
  BOMB_IT_COLS,
  BOMB_IT_MODE_META,
  BOMB_IT_ROWS,
  BOMB_IT_SLOT_ACCENTS,
  EMPTY_BOMB_IT_INPUT,
  type BombItAppearance,
  type BombItBombState,
  type BombItBotDifficulty,
  type BombItBurstEffect,
  type BombItDir,
  type BombItFighterState,
  type BombItGameMode,
  type BombItMapId,
  type BombItPlayerInput,
  type BombItSimState,
  type BombItSnapshot,
} from './types';

export const BOMB_FUSE_MS = 2450;
export const EXPLOSION_TTL_MS = 480;
export const LOADING_DURATION_MS = 1150;
export const BOMB_KICK_SPEED = 7.8; // tiles/sec
export const BOMB_ARC_MS = 260;
/**
 * Unified footprint collision radius in tile units.
 * A corridor is 1.00 tile wide; radius 0.30 => footprint diameter 0.60 => generous 0.40 clearance
 * so entering open tiles feels effortless from every direction while matching the enlarged character silhouette.
 */
export const PLAYER_RADIUS = 0.30;
export const TILE_EPS = 1e-4;
export const POWERUP_GRACE_MS = 560;
export const MAX_BOMB_LIMIT = 6;
export const MAX_LIVES = 4;
export const RESPAWN_DELAY_MS = 1400;
export const GREEN_ZONE_CAPTURE_MS = 1500;
export const SKY_BOMB_WARN_MS = 1950;
export const LIGHTNING_RANGE = 5;
export const MEGAHAMMER_CHARGES = 3;
export const LIGHTNING_CHARGES = 2;

export function isRespawnMode(mode: BombItGameMode): boolean {
  return mode === 'battle_royale' || mode === 'green_zone' || mode === 'treasure_trail';
}

export function isScoreRaceMode(mode: BombItGameMode): boolean {
  return mode === 'battle_royale' || mode === 'green_zone' || mode === 'treasure_trail';
}

export function computeModePlacements(state: BombItSimState): Map<number, number> {
  const map = new Map<number, number>();
  if (isScoreRaceMode(state.mode)) {
    const sorted = state.fighters.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.cratesBroken !== a.cratesBroken) return b.cratesBroken - a.cratesBroken;
      return a.slot - b.slot;
    });
    sorted.forEach((f, idx) => {
      map.set(f.slot, idx + 1);
    });
  } else {
    for (const f of state.fighters) {
      map.set(f.slot, f.alive ? 1 : f.placement ?? 4);
    }
  }
  return map;
}

const DIR_DELTAS: Record<BombItDir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const ALL_DIRS: BombItDir[] = ['up', 'down', 'left', 'right'];

/** Single source of truth: convert any ground-contact coordinate into its exact tile index */
export function tileOf(x: number, y: number): { col: number; row: number } {
  return { col: Math.floor(x), row: Math.floor(y) };
}

export interface CreateFighterSpec {
  slot: number;
  id: string;
  username: string;
  isBot: boolean;
  botDifficulty?: BombItBotDifficulty;
  appearance: BombItAppearance;
}

function pickOpenTile(
  state: BombItSimState,
  avoidPredicate?: (col: number, row: number) => boolean,
): { col: number; row: number } | null {
  const candidates: Array<{ col: number; row: number }> = [];
  for (let r = 1; r < BOMB_IT_ROWS - 1; r += 1) {
    for (let c = 1; c < BOMB_IT_COLS - 1; c += 1) {
      if (state.grid[r][c] !== 'floor') continue;
      if (avoidPredicate && avoidPredicate(c, r)) continue;
      candidates.push({ col: c, row: r });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function spawnGreenZone(state: BombItSimState): void {
  const tile = pickOpenTile(state, (c, r) => {
    if (state.greenZones.some((z) => z.col === c && z.row === r)) return true;
    // Keep zones spread out nicely
    return state.greenZones.some((z) => Math.abs(z.col - c) + Math.abs(z.row - r) < 3);
  }) ?? pickOpenTile(state, (c, r) => state.greenZones.some((z) => z.col === c && z.row === r));
  if (!tile) return;
  state.greenZones.push({
    id: nextId(state, 'gz'),
    col: tile.col,
    row: tile.row,
    progress: 0,
    ownerSlot: null,
  });
}

function spawnCoinAt(state: BombItSimState, col: number, row: number): void {
  if (!inBounds(col, row) || state.grid[row][col] !== 'floor') return;
  if (state.coins.some((c) => c.col === col && c.row === row)) return;
  state.coins.push({
    id: nextId(state, 'cn'),
    col,
    row,
    spawnedAt: state.elapsedMs,
  });
}

function spawnRandomCoin(state: BombItSimState): void {
  const tile = pickOpenTile(state, (c, r) =>
    state.coins.some((cn) => cn.col === c && cn.row === r) ||
    state.bombs.some((b) => b.col === c && b.row === r),
  );
  if (tile) spawnCoinAt(state, tile.col, tile.row);
}

function spawnSkyBomb(state: BombItSimState): void {
  const alive = state.fighters.filter((f) => f.alive);
  let chosen: { col: number; row: number } | null = null;
  // 55% chance to target near a random alive fighter for thrilling dodges!
  if (alive.length > 0 && Math.random() < 0.55) {
    const f = alive[Math.floor(Math.random() * alive.length)];
    const fc = Math.floor(f.x);
    const fr = Math.floor(f.y);
    const near: Array<{ col: number; row: number }> = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const c = fc + dc;
        const r = fr + dr;
        if (inBounds(c, r) && state.grid[r][c] === 'floor' && !state.skyBombs.some((s) => s.col === c && s.row === r)) {
          near.push({ col: c, row: r });
        }
      }
    }
    if (near.length > 0) chosen = near[Math.floor(Math.random() * near.length)];
  }
  if (!chosen) {
    chosen = pickOpenTile(state, (c, r) => state.skyBombs.some((s) => s.col === c && s.row === r));
  }
  if (!chosen) return;
  state.skyBombs.push({
    id: nextId(state, 'sky'),
    col: chosen.col,
    row: chosen.row,
    timerMs: SKY_BOMB_WARN_MS,
    maxTimerMs: SKY_BOMB_WARN_MS,
  });
}

export function createBombItMatch(
  matchId: string,
  fightersSpec: CreateFighterSpec[],
  preferredMapId?: BombItMapId,
  skipLoading = false,
  mode: BombItGameMode = 'arcade',
): BombItSimState {
  const mapId = preferredMapId ?? pickRandomMapId();
  const { grid, hiddenPowerUps } = buildMapGrid(mapId);
  const startingLives = mode === 'survive' ? 3 : 1;
  const modeTarget = BOMB_IT_MODE_META[mode]?.target ?? 0;

  const fighters: BombItFighterState[] = fightersSpec.slice(0, 4).map((spec, idx) => {
    const slot = spec.slot ?? idx;
    const spawn = BOMB_IT_SPAWNS[slot % BOMB_IT_SPAWNS.length];
    return {
      slot,
      id: spec.id,
      username: spec.username,
      isBot: spec.isBot,
      botDifficulty: spec.botDifficulty,
      accent: BOMB_IT_SLOT_ACCENTS[slot % BOMB_IT_SLOT_ACCENTS.length],
      appearance: spec.appearance,
      x: spawn.col + 0.5,
      y: spawn.row + 0.5,
      dir: 'down',
      facing: spawn.facing,
      moving: false,
      alive: true,
      eliminatedAt: null,
      placement: null,
      bombLimit: 1,
      blastRange: 2,
      speedTier: 1,
      canKick: false,
      canPunch: false,
      lives: startingLives,
      maxLives: startingLives,
      hasShield: false,
      invulnMs: 0,
      respawnMs: 0,
      weapon: null,
      weaponCharges: 0,
      stunMs: 0,
      action: 'idle',
      actionTimerMs: 0,
      kickCooldownMs: 0,
      punchCooldownMs: 0,
      kills: 0,
      cratesBroken: 0,
      itemsCollected: 0,
      zonesCaptured: 0,
      coinsCollected: 0,
      score: 0,
      botThinkMs: 90 + slot * 45,
      botLastBombAt: -5000,
      botLastPosX: spawn.col + 0.5,
      botLastPosY: spawn.row + 0.5,
      botStuckMs: 0,
    };
  });

  const sim: BombItSimState = {
    matchId,
    mapId,
    mode,
    modeTarget,
    phase: skipLoading ? 'playing' : 'loading',
    loadingMs: skipLoading ? 0 : LOADING_DURATION_MS,
    elapsedMs: 0,
    grid,
    hiddenPowerUps,
    fighters,
    bombs: [],
    explosions: [],
    powerUps: [],
    effects: [],
    greenZones: [],
    coins: [],
    skyBombs: [],
    beams: [],
    nextSkyBombMs: 2500,
    nextCoinSpawnMs: 3200,
    winnerSlot: null,
    isDraw: false,
    finishedAt: null,
    nextEntityId: 1,
    shakeIntensity: 0,
  };

  if (mode === 'green_zone') {
    for (let i = 0; i < 3; i += 1) spawnGreenZone(sim);
  } else if (mode === 'treasure_trail') {
    for (let i = 0; i < 4; i += 1) spawnRandomCoin(sim);
  }

  return sim;
}

function nextId(state: BombItSimState, prefix: string): string {
  const id = `${prefix}_${state.nextEntityId}`;
  state.nextEntityId += 1;
  return id;
}

function inBounds(col: number, row: number): boolean {
  return col >= 0 && row >= 0 && col < BOMB_IT_COLS && row < BOMB_IT_ROWS;
}

function getFighterSpeed(speedTier: number): number {
  return 3.45 + (Math.min(5, Math.max(1, speedTier)) - 1) * 0.55;
}

function getActiveBombCountForSlot(state: BombItSimState, slot: number): number {
  let count = 0;
  for (const b of state.bombs) {
    if (b.ownerSlot === slot) count += 1;
  }
  return count;
}

function findBombAtTile(
  state: BombItSimState,
  col: number,
  row: number,
  excludeId?: string,
): BombItBombState | undefined {
  return state.bombs.find(
    (b) => b.id !== excludeId && b.arcProgress === undefined && b.col === col && b.row === row,
  );
}

function isTileBlockedForFighter(
  state: BombItSimState,
  col: number,
  row: number,
  slot: number,
): boolean {
  if (!inBounds(col, row)) return true;
  const tile = state.grid[row][col];
  if (tile === 'solid' || tile === 'crate') return true;
  const bomb = findBombAtTile(state, col, row);
  if (bomb && !bomb.passThroughSlots.includes(slot)) {
    return true;
  }
  return false;
}

/**
 * Exact AABB-vs-grid collision test using TILE_EPS so grazing an exact boundary
 * like x + r === col + 1.0 never registers a false wall collision against col + 1.
 */
export function canFighterStandAt(
  state: BombItSimState,
  x: number,
  y: number,
  slot: number,
): boolean {
  const r = PLAYER_RADIUS;
  const minCol = Math.floor(x - r + TILE_EPS);
  const maxCol = Math.floor(x + r - TILE_EPS);
  const minRow = Math.floor(y - r + TILE_EPS);
  const maxRow = Math.floor(y + r - TILE_EPS);
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      if (isTileBlockedForFighter(state, col, row, slot)) return false;
    }
  }
  return true;
}

function spawnEffect(
  state: BombItSimState,
  x: number,
  y: number,
  kind: BombItBurstEffect['kind'],
  ttlMs: number,
  color?: string,
): void {
  if (state.effects.length > 60) {
    state.effects.shift();
  }
  state.effects.push({
    id: nextId(state, 'fx'),
    x,
    y,
    kind,
    color,
    ttlMs,
    maxTtlMs: ttlMs,
  });
}

function spawnBeam(
  state: BombItSimState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: 'lightning' | 'hammer',
  color: string,
  ttlMs: number,
): void {
  if (state.beams.length > 24) {
    state.beams.shift();
  }
  state.beams.push({
    id: nextId(state, 'bm'),
    x1,
    y1,
    x2,
    y2,
    kind,
    color,
    ttlMs,
    maxTtlMs: ttlMs,
  });
}

function awardScoreAndCheckWin(state: BombItSimState, f: BombItFighterState): void {
  if (state.phase === 'finished') return;
  if (!isScoreRaceMode(state.mode) || state.modeTarget <= 0) return;
  if (f.score >= state.modeTarget) {
    state.phase = 'finished';
    state.finishedAt = state.elapsedMs;
    state.winnerSlot = f.slot;
    state.isDraw = false;
    f.action = 'win';
    f.actionTimerMs = 99999;
    const placements = computeModePlacements(state);
    for (const fighter of state.fighters) {
      fighter.placement = placements.get(fighter.slot) ?? 4;
    }
    spawnEffect(state, f.x, f.y - 0.3, 'confetti', 2200, f.accent);
  }
}

function breakCrateAt(state: BombItSimState, col: number, row: number, owner?: BombItFighterState): void {
  if (!inBounds(col, row) || state.grid[row][col] !== 'crate') return;
  state.grid[row][col] = 'floor';
  if (owner) owner.cratesBroken += 1;
  spawnEffect(state, col + 0.5, row + 0.5, 'crate', 420);

  const key = `${col},${row}`;
  const hiddenKind = state.hiddenPowerUps[key];
  if (hiddenKind) {
    delete state.hiddenPowerUps[key];
    state.powerUps.push({
      id: nextId(state, 'pu'),
      col,
      row,
      kind: hiddenKind,
      graceMs: POWERUP_GRACE_MS,
      spawnedAt: state.elapsedMs,
    });
  } else if (state.mode === 'treasure_trail' && Math.random() < 0.55) {
    spawnCoinAt(state, col, row);
  }
}

function applyDamageToFighter(
  state: BombItSimState,
  victim: BombItFighterState,
  attackerSlot: number,
  eliminatedThisTick: number[],
): void {
  if (!victim.alive || victim.respawnMs > 0 || victim.invulnMs > 0) return;

  // 1. Star Shield absorbs 1 full hit!
  if (victim.hasShield) {
    victim.hasShield = false;
    victim.invulnMs = 1100;
    victim.action = 'hit';
    victim.actionTimerMs = 340;
    spawnEffect(state, victim.x, victim.y - 0.1, 'shield_pop', 460, '#38BDF8');
    return;
  }

  // 2. Extra hearts absorb a hit before elimination
  if (victim.lives > 1) {
    victim.lives -= 1;
    victim.invulnMs = 1400;
    victim.stunMs = 320;
    victim.action = 'hit';
    victim.actionTimerMs = 450;
    spawnEffect(state, victim.x, victim.y, 'ko', 520, '#F43F5E');
    return;
  }

  // Award killer credit
  if (attackerSlot !== victim.slot && attackerSlot >= 0) {
    const killer = state.fighters.find((k) => k.slot === attackerSlot);
    if (killer) {
      killer.kills += 1;
      if (state.mode === 'battle_royale') {
        killer.score += 1;
        awardScoreAndCheckWin(state, killer);
      }
    }
  }

  // 3. Respawn modes keep action nonstop!
  if (isRespawnMode(state.mode)) {
    victim.moving = false;
    victim.action = 'hit';
    victim.actionTimerMs = 550;
    victim.respawnMs = RESPAWN_DELAY_MS;
    victim.stunMs = 0;
    spawnEffect(state, victim.x, victim.y, 'ko', 680, victim.accent);
    return;
  }

  // 4. Classic elimination (Arcade / Survive)
  const aliveCountBefore = state.fighters.filter((f) => f.alive).length;
  victim.lives = 0;
  victim.alive = false;
  victim.moving = false;
  victim.action = 'hit';
  victim.actionTimerMs = 9999;
  victim.eliminatedAt = state.elapsedMs;
  victim.placement = aliveCountBefore;
  eliminatedThisTick.push(victim.slot);
  spawnEffect(state, victim.x, victim.y, 'ko', 780, victim.accent);
}

function respawnFighterAtSafeCorner(state: BombItSimState, f: BombItFighterState): void {
  const enemies = state.fighters.filter((o) => o.slot !== f.slot && o.alive && o.respawnMs <= 0);
  let best = BOMB_IT_SPAWNS[f.slot % BOMB_IT_SPAWNS.length];
  let bestDist = -1;
  for (const s of BOMB_IT_SPAWNS) {
    const sx = s.col + 0.5;
    const sy = s.row + 0.5;
    if (state.grid[s.row]?.[s.col] !== 'floor') continue;
    const minD = enemies.length
      ? Math.min(...enemies.map((e) => Math.hypot(e.x - sx, e.y - sy)))
      : 10;
    if (minD > bestDist) {
      bestDist = minD;
      best = s;
    }
  }
  f.x = best.col + 0.5;
  f.y = best.row + 0.5;
  f.facing = best.facing;
  f.respawnMs = 0;
  f.invulnMs = 1600;
  f.stunMs = 0;
  f.action = 'idle';
  f.actionTimerMs = 0;
  f.lives = Math.max(1, f.maxLives);
  spawnEffect(state, f.x, f.y, 'pickup', 420, f.accent);
}

function placeBombForFighter(state: BombItSimState, f: BombItFighterState): boolean {
  if (!f.alive || f.respawnMs > 0 || f.stunMs > 0) return false;
  if (getActiveBombCountForSlot(state, f.slot) >= f.bombLimit) return false;
  const { col, row } = tileOf(f.x, f.y);
  if (!inBounds(col, row) || state.grid[row][col] !== 'floor') return false;
  if (findBombAtTile(state, col, row)) return false;

  // All alive fighters whose footprint currently touches this bomb tile get pass-through once
  const passThroughSlots: number[] = [];
  for (const other of state.fighters) {
    if (!other.alive || other.respawnMs > 0) continue;
    const minCol = Math.floor(other.x - PLAYER_RADIUS + TILE_EPS);
    const maxCol = Math.floor(other.x + PLAYER_RADIUS - TILE_EPS);
    const minRow = Math.floor(other.y - PLAYER_RADIUS + TILE_EPS);
    const maxRow = Math.floor(other.y + PLAYER_RADIUS - TILE_EPS);
    if (col >= minCol && col <= maxCol && row >= minRow && row <= maxRow) {
      passThroughSlots.push(other.slot);
    }
  }

  state.bombs.push({
    id: nextId(state, 'b'),
    ownerSlot: f.slot,
    col,
    row,
    x: col + 0.5,
    y: row + 0.5,
    fuseMs: BOMB_FUSE_MS,
    maxFuseMs: BOMB_FUSE_MS,
    range: f.blastRange,
    passThroughSlots,
    vx: 0,
    vy: 0,
  });

  f.action = 'place';
  f.actionTimerMs = 190;
  f.botLastBombAt = state.elapsedMs;
  return true;
}

function kickBomb(state: BombItSimState, f: BombItFighterState, bomb: BombItBombState, dir: BombItDir): boolean {
  if (bomb.arcProgress !== undefined) return false;
  const d = DIR_DELTAS[dir];
  const nextCol = bomb.col + d.dx;
  const nextRow = bomb.row + d.dy;
  if (!inBounds(nextCol, nextRow)) return false;
  if (state.grid[nextRow][nextCol] !== 'floor') return false;
  if (findBombAtTile(state, nextCol, nextRow, bomb.id)) return false;

  bomb.vx = d.dx * BOMB_KICK_SPEED;
  bomb.vy = d.dy * BOMB_KICK_SPEED;
  bomb.passThroughSlots = [];
  f.action = 'kick';
  f.actionTimerMs = 210;
  f.kickCooldownMs = 240;
  spawnEffect(state, bomb.x, bomb.y, 'kick', 280, f.accent);
  return true;
}

function tryKickAction(state: BombItSimState, f: BombItFighterState): boolean {
  if (!f.alive || f.respawnMs > 0 || !f.canKick || f.stunMs > 0 || f.kickCooldownMs > 0) return false;
  const d = DIR_DELTAS[f.dir];
  const { col: selfCol, row: selfRow } = tileOf(f.x, f.y);
  const bomb =
    findBombAtTile(state, selfCol + d.dx, selfRow + d.dy) ||
    findBombAtTile(state, selfCol, selfRow);
  if (!bomb) return false;
  return kickBomb(state, f, bomb, f.dir);
}

function tryPunchAction(
  state: BombItSimState,
  f: BombItFighterState,
  eliminatedThisTick: number[],
): boolean {
  if (!f.alive || f.respawnMs > 0 || f.stunMs > 0 || f.punchCooldownMs > 0) return false;
  const d = DIR_DELTAS[f.dir];
  const { col: selfCol, row: selfRow } = tileOf(f.x, f.y);

  // Special Weapon 1: MEGAHAMMER — smashing shockwave ring around player (Chebyshev dist 1)
  if (f.weapon === 'megahammer' && f.weaponCharges > 0) {
    f.weaponCharges -= 1;
    if (f.weaponCharges <= 0) f.weapon = null;
    f.action = 'weapon';
    f.actionTimerMs = 310;
    f.punchCooldownMs = 460;
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.52);
    spawnBeam(state, f.x, f.y, f.x, f.y, 'hammer', '#C084FC', 420);
    spawnEffect(state, f.x, f.y, 'punch', 340, '#FDE047');

    // Smash all adjacent crates (8 surrounding tiles)
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const c = selfCol + dc;
        const r = selfRow + dr;
        if (inBounds(c, r) && state.grid[r][c] === 'crate') {
          breakCrateAt(state, c, r, f);
        }
      }
    }
    // Hit & stun nearby enemies within Chebyshev distance 1 (plus slight padding)
    for (const other of state.fighters) {
      if (!other.alive || other.respawnMs > 0 || other.slot === f.slot) continue;
      if (Math.abs(other.x - f.x) <= 1.48 && Math.abs(other.y - f.y) <= 1.48) {
        const pushX = Math.sign(other.x - f.x);
        const pushY = Math.sign(other.y - f.y);
        for (let s = 0; s < 3; s += 1) {
          const nx = other.x + pushX * 0.28;
          const ny = other.y + pushY * 0.28;
          if (canFighterStandAt(state, nx, ny, other.slot)) {
            other.x = nx;
            other.y = ny;
          }
        }
        other.stunMs = 850;
        applyDamageToFighter(state, other, f.slot, eliminatedThisTick);
      }
    }
    finalizeMatchIfEnded(state);
    return true;
  }

  // Special Weapon 2: LIGHTNING BLASTER — 5-tile crackling ray beam!
  if (f.weapon === 'lightning' && f.weaponCharges > 0) {
    f.weaponCharges -= 1;
    if (f.weaponCharges <= 0) f.weapon = null;
    f.action = 'weapon';
    f.actionTimerMs = 280;
    f.punchCooldownMs = 420;
    state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.34);

    let endCol = selfCol;
    let endRow = selfRow;
    const hitCells = new Set<string>();
    for (let step = 1; step <= LIGHTNING_RANGE; step += 1) {
      const c = selfCol + d.dx * step;
      const r = selfRow + d.dy * step;
      if (!inBounds(c, r)) break;
      const tile = state.grid[r][c];
      if (tile === 'solid') break;
      endCol = c;
      endRow = r;
      hitCells.add(`${c},${r}`);
      if (tile === 'crate') {
        breakCrateAt(state, c, r, f);
        break;
      }
    }
    spawnBeam(state, f.x, f.y, endCol + 0.5, endRow + 0.5, 'lightning', '#38BDF8', 360);

    for (const other of state.fighters) {
      if (!other.alive || other.respawnMs > 0 || other.slot === f.slot) continue;
      const oc = Math.floor(other.x);
      const or = Math.floor(other.y);
      if (hitCells.has(`${oc},${or}`)) {
        other.stunMs = 720;
        applyDamageToFighter(state, other, f.slot, eliminatedThisTick);
      }
    }
    finalizeMatchIfEnded(state);
    return true;
  }

  // Classic Punch power-up fallback
  if (!f.canPunch) return false;
  f.action = 'punch';
  f.actionTimerMs = 230;
  f.punchCooldownMs = 360;
  spawnEffect(state, f.x + d.dx * 0.65, f.y + d.dy * 0.65, 'punch', 260, f.accent);

  // 1. Punch a bomb flying 3 tiles over obstacles!
  const bomb =
    findBombAtTile(state, selfCol + d.dx, selfRow + d.dy) ||
    findBombAtTile(state, selfCol, selfRow);
  if (bomb) {
    let targetCol = Math.max(1, Math.min(BOMB_IT_COLS - 2, bomb.col + d.dx * 3));
    let targetRow = Math.max(1, Math.min(BOMB_IT_ROWS - 2, bomb.row + d.dy * 3));
    let attempts = 0;
    while (
      attempts < 6 &&
      (!inBounds(targetCol, targetRow) ||
        state.grid[targetRow][targetCol] !== 'floor' ||
        (targetCol === bomb.col && targetRow === bomb.row))
    ) {
      targetCol -= d.dx;
      targetRow -= d.dy;
      if (targetCol < 1 || targetCol > BOMB_IT_COLS - 2 || targetRow < 1 || targetRow > BOMB_IT_ROWS - 2) {
        targetCol = ((bomb.col + d.dx * 2 - 1 + (BOMB_IT_COLS - 2)) % (BOMB_IT_COLS - 2)) + 1;
        targetRow = ((bomb.row + d.dy * 2 - 1 + (BOMB_IT_ROWS - 2)) % (BOMB_IT_ROWS - 2)) + 1;
        break;
      }
      attempts += 1;
    }
    if (inBounds(targetCol, targetRow) && state.grid[targetRow][targetCol] === 'floor') {
      bomb.vx = 0;
      bomb.vy = 0;
      bomb.arcFromX = bomb.x;
      bomb.arcFromY = bomb.y;
      bomb.arcToCol = targetCol;
      bomb.arcToRow = targetRow;
      bomb.arcProgress = 0;
      bomb.passThroughSlots = [];
      return true;
    }
  }

  // 2. Or knock back an adjacent opponent with a brief dizzy stun!
  for (const other of state.fighters) {
    if (!other.alive || other.slot === f.slot) continue;
    const dx = other.x - f.x;
    const dy = other.y - f.y;
    const dist = Math.hypot(dx, dy);
    const aligned = dx * d.dx + dy * d.dy;
    if (dist <= 1.38 && aligned >= 0.15) {
      for (let s = 0; s < 4; s += 1) {
        const nx = other.x + d.dx * 0.32;
        const ny = other.y + d.dy * 0.32;
        if (canFighterStandAt(state, nx, ny, other.slot)) {
          other.x = nx;
          other.y = ny;
        } else {
          break;
        }
      }
      other.stunMs = 680;
      other.action = 'hit';
      other.actionTimerMs = 450;
      spawnEffect(state, other.x, other.y, 'punch', 340, '#FDE047');
      return true;
    }
  }
  return false;
}

function detonateBomb(state: BombItSimState, bomb: BombItBombState): void {
  state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.42);
  const owner = state.fighters.find((f) => f.slot === bomb.ownerSlot);

  const pushExplosion = (col: number, row: number, dir: 'center' | BombItDir, isEnd: boolean) => {
    state.explosions.push({
      col,
      row,
      dir,
      isEnd,
      ttlMs: EXPLOSION_TTL_MS,
      maxTtlMs: EXPLOSION_TTL_MS,
      ownerSlot: bomb.ownerSlot,
    });

    for (const other of state.bombs) {
      if (other.id === bomb.id || other.chainTriggered) continue;
      if (other.arcProgress !== undefined) continue;
      if (other.col === col && other.row === row) {
        other.chainTriggered = true;
        other.fuseMs = Math.min(other.fuseMs, 65);
      }
    }

    state.powerUps = state.powerUps.filter(
      (p) => !(p.col === col && p.row === row && p.graceMs <= 0),
    );
  };

  pushExplosion(bomb.col, bomb.row, 'center', false);

  for (const dir of ALL_DIRS) {
    const d = DIR_DELTAS[dir];
    for (let step = 1; step <= bomb.range; step += 1) {
      const c = bomb.col + d.dx * step;
      const r = bomb.row + d.dy * step;
      if (!inBounds(c, r)) break;

      const tile = state.grid[r][c];
      if (tile === 'solid') break;

      if (tile === 'crate') {
        breakCrateAt(state, c, r, owner);
        pushExplosion(c, r, dir, true);
        break;
      }

      pushExplosion(c, r, dir, step === bomb.range);
    }
  }
}

function detonateSkyBomb(state: BombItSimState, col: number, row: number): void {
  state.shakeIntensity = Math.min(1, state.shakeIntensity + 0.36);
  const fakeBomb: BombItBombState = {
    id: `sky_det_${state.nextEntityId++}`,
    ownerSlot: -1,
    col,
    row,
    x: col + 0.5,
    y: row + 0.5,
    fuseMs: 0,
    maxFuseMs: SKY_BOMB_WARN_MS,
    range: 2,
    passThroughSlots: [],
    vx: 0,
    vy: 0,
  };
  detonateBomb(state, fakeBomb);
}

function finalizeMatchIfEnded(state: BombItSimState): void {
  if (state.phase === 'finished') return;
  if (isScoreRaceMode(state.mode)) return; // Score-race modes end via awardScoreAndCheckWin

  const alive = state.fighters.filter((f) => f.alive);
  if (alive.length <= 1) {
    state.phase = 'finished';
    state.finishedAt = state.elapsedMs;
    if (alive.length === 1) {
      const winner = alive[0];
      winner.placement = 1;
      winner.action = 'win';
      winner.actionTimerMs = 99999;
      state.winnerSlot = winner.slot;
      state.isDraw = false;
      spawnEffect(state, winner.x, winner.y - 0.3, 'confetti', 2200, winner.accent);
    } else {
      state.winnerSlot = null;
      state.isDraw = true;
    }
  }
}

/**
 * Smooth axis movement with TRUE flush clamping and corridor-magnet corner sliding.
 * Guarantees entering ANY open adjacent tile the moment the player reaches its edge.
 */
function moveFighterAxis(
  state: BombItSimState,
  f: BombItFighterState,
  axis: 'x' | 'y',
  delta: number,
  maxSlide: number,
): void {
  if (delta === 0) return;

  const isX = axis === 'x';
  const curPrimary = isX ? f.x : f.y;
  const curSec = isX ? f.y : f.x;
  const nextPrimary = curPrimary + delta;

  const testX = isX ? nextPrimary : curSec;
  const testY = isX ? curSec : nextPrimary;

  if (canFighterStandAt(state, testX, testY, f.slot)) {
    if (isX) f.x = nextPrimary;
    else f.y = nextPrimary;
    return;
  }

  // Try smooth corner-slide magnet into the nearest open lane along the perpendicular axis
  const targetDir = Math.sign(delta);
  const { col: baseCol, row: baseRow } = tileOf(f.x, f.y);
  const aheadIdx = (isX ? baseCol : baseRow) + targetDir;
  const secBaseIdx = isX ? baseRow : baseCol;

  // Candidate lanes: current row/col first, then immediate perpendicular neighbors within 0.56 tile
  const laneOffsets = [0, -1, 1];
  let bestLaneCenter: number | null = null;
  let bestDist = Infinity;

  for (const off of laneOffsets) {
    const laneIdx = secBaseIdx + off;
    const laneCenter = laneIdx + 0.5;
    const dist = Math.abs(laneCenter - curSec);
    if (dist > 0.56) continue;
    const checkCol = isX ? aheadIdx : laneIdx;
    const checkRow = isX ? laneIdx : aheadIdx;
    if (!isTileBlockedForFighter(state, checkCol, checkRow, f.slot)) {
      if (dist < bestDist) {
        bestDist = dist;
        bestLaneCenter = laneCenter;
      }
    }
  }

  if (bestLaneCenter !== null) {
    const diff = bestLaneCenter - curSec;
    const slideAmt = Math.sign(diff) * Math.min(Math.abs(diff), maxSlide);
    const slidSec = curSec + slideAmt;

    const sx = isX ? curPrimary : slidSec;
    const sy = isX ? slidSec : curPrimary;
    if (canFighterStandAt(state, sx, sy, f.slot)) {
      if (isX) f.y = slidSec;
      else f.x = slidSec;

      // After sliding, advance forward as far as clearance allows
      const advanceX = isX ? nextPrimary : slidSec;
      const advanceY = isX ? slidSec : nextPrimary;
      if (canFighterStandAt(state, advanceX, advanceY, f.slot)) {
        if (isX) f.x = nextPrimary;
        else f.y = nextPrimary;
        return;
      }
    }
  }

  // Otherwise clamp strictly flush against the solid edge so there is zero phantom gap
  const curEdgeTile = isX ? Math.floor(curPrimary + targetDir * (PLAYER_RADIUS - TILE_EPS)) : Math.floor(curPrimary + targetDir * (PLAYER_RADIUS - TILE_EPS));
  const flushPos =
    targetDir > 0
      ? curEdgeTile + 1 - PLAYER_RADIUS - TILE_EPS
      : curEdgeTile + PLAYER_RADIUS + TILE_EPS;
  const clamped = targetDir > 0 ? Math.max(curPrimary, Math.min(nextPrimary, flushPos)) : Math.min(curPrimary, Math.max(nextPrimary, flushPos));
  const cx = isX ? clamped : f.x;
  const cy = isX ? f.y : clamped;
  if (canFighterStandAt(state, cx, cy, f.slot)) {
    if (isX) f.x = clamped;
    else f.y = clamped;
  }
}

// =========================================================================
// UPGRADED SMART HUMAN-LIKE BOT AI
// - Time-aware danger map (chain reactions + sliding bombs)
// - Unstuck detector & recovery
// - Predictive enemy targeting & ambush bombing
// - Active kick-toward-enemy & punch-bomb/knockback tactics
// - Difficulty scaling: easy / medium / hard
// =========================================================================

function buildDangerTimeMap(state: BombItSimState): Map<string, number> {
  const danger = new Map<string, number>();
  const bombTimes = new Map<string, number>();

  for (const ex of state.explosions) {
    danger.set(`${ex.col},${ex.row}`, 0);
  }

  // Initialize fuse times for every active bomb
  for (const b of state.bombs) {
    bombTimes.set(b.id, Math.max(0, b.fuseMs));
  }

  // Propagate chain-reaction minimum detonation times
  let changed = true;
  let guard = 0;
  while (changed && guard < 10) {
    changed = false;
    guard += 1;

    for (const b of state.bombs) {
      const t = bombTimes.get(b.id) ?? b.fuseMs;
      const startCol = b.arcToCol ?? b.col;
      const startRow = b.arcToRow ?? b.row;

      const markCell = (c: number, r: number, timeMs: number) => {
        const key = `${c},${r}`;
        const prev = danger.get(key);
        if (prev === undefined || timeMs < prev) {
          danger.set(key, timeMs);
        }
      };

      markCell(startCol, startRow, t);

      // Threaten along sliding kick path
      if (b.vx !== 0 || b.vy !== 0) {
        const sx = Math.sign(b.vx);
        const sy = Math.sign(b.vy);
        for (let k = 1; k < 11; k += 1) {
          const c = startCol + sx * k;
          const r = startRow + sy * k;
          if (!inBounds(c, r) || state.grid[r][c] !== 'floor') break;
          markCell(c, r, t);
        }
      }

      for (const dir of ALL_DIRS) {
        const d = DIR_DELTAS[dir];
        for (let step = 1; step <= b.range; step += 1) {
          const c = startCol + d.dx * step;
          const r = startRow + d.dy * step;
          if (!inBounds(c, r)) break;
          if (state.grid[r][c] === 'solid') break;
          markCell(c, r, t);
          if (state.grid[r][c] === 'crate') break;

          const hitBomb = findBombAtTile(state, c, r, b.id);
          if (hitBomb) {
            const chainT = t + 65;
            const prevBT = bombTimes.get(hitBomb.id) ?? hitBomb.fuseMs;
            if (chainT < prevBT) {
              bombTimes.set(hitBomb.id, chainT);
              changed = true;
            }
          }
        }
      }
    }
  }

  // Threaten sky-bombs in Survive mode so bots smartly dodge warning reticles!
  for (const sky of state.skyBombs) {
    const t = Math.max(0, sky.timerMs);
    const markCell = (c: number, r: number) => {
      const key = `${c},${r}`;
      const prev = danger.get(key);
      if (prev === undefined || t < prev) danger.set(key, t);
    };
    markCell(sky.col, sky.row);
    for (const dir of ALL_DIRS) {
      const d = DIR_DELTAS[dir];
      for (let step = 1; step <= 2; step += 1) {
        const c = sky.col + d.dx * step;
        const r = sky.row + d.dy * step;
        if (!inBounds(c, r) || state.grid[r][c] === 'solid') break;
        markCell(c, r);
        if (state.grid[r][c] === 'crate') break;
      }
    }
  }

  return danger;
}

function canEscapeFromHypotheticalBomb(
  state: BombItSimState,
  startCol: number,
  startRow: number,
  range: number,
  slot: number,
  minSafeDist = 1,
): boolean {
  const danger = new Map(buildDangerTimeMap(state));
  danger.set(`${startCol},${startRow}`, Math.min(danger.get(`${startCol},${startRow}`) ?? Infinity, BOMB_FUSE_MS));

  for (const dir of ALL_DIRS) {
    const d = DIR_DELTAS[dir];
    for (let step = 1; step <= range; step += 1) {
      const c = startCol + d.dx * step;
      const r = startRow + d.dy * step;
      if (!inBounds(c, r)) break;
      if (state.grid[r][c] === 'solid' || state.grid[r][c] === 'crate') break;
      const key = `${c},${r}`;
      danger.set(key, Math.min(danger.get(key) ?? Infinity, BOMB_FUSE_MS));
    }
  }

  const visited = new Set<string>([`${startCol},${startRow}`]);
  const q: Array<{ col: number; row: number; dist: number }> = [
    { col: startCol, row: startRow, dist: 0 },
  ];

  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.dist >= minSafeDist && !danger.has(`${cur.col},${cur.row}`)) return true;
    if (cur.dist >= 6) continue;
    for (const dir of ALL_DIRS) {
      const d = DIR_DELTAS[dir];
      const nc = cur.col + d.dx;
      const nr = cur.row + d.dy;
      const key = `${nc},${nr}`;
      if (visited.has(key)) continue;
      if (isTileBlockedForFighter(state, nc, nr, slot)) continue;
      // Avoid walking through active flames (0ms)
      if ((danger.get(key) ?? Infinity) <= 220) continue;
      visited.add(key);
      q.push({ col: nc, row: nr, dist: cur.dist + 1 });
    }
  }
  return false;
}

function findBestEscapeStep(
  state: BombItSimState,
  startCol: number,
  startRow: number,
  slot: number,
  danger: Map<string, number>,
): { col: number; row: number } | null {
  const visited = new Set<string>([`${startCol},${startRow}`]);
  const q: Array<{ col: number; row: number; firstCol: number; firstRow: number; dist: number }> = [];
  let bestFallback: { col: number; row: number; score: number } | null = null;

  for (const dir of ALL_DIRS) {
    const d = DIR_DELTAS[dir];
    const nc = startCol + d.dx;
    const nr = startRow + d.dy;
    const key = `${nc},${nr}`;
    if (isTileBlockedForFighter(state, nc, nr, slot)) continue;
    const cellDanger = danger.get(key);
    if (cellDanger === undefined) return { col: nc, row: nr };
    if (cellDanger <= 180) continue; // Don't step directly into an active explosion!
    visited.add(key);
    const fbScore = cellDanger;
    if (!bestFallback || fbScore > bestFallback.score) {
      bestFallback = { col: nc, row: nr, score: fbScore };
    }
    q.push({ col: nc, row: nr, firstCol: nc, firstRow: nr, dist: 1 });
  }

  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.dist >= 10) continue;
    for (const dir of ALL_DIRS) {
      const d = DIR_DELTAS[dir];
      const nc = cur.col + d.dx;
      const nr = cur.row + d.dy;
      const key = `${nc},${nr}`;
      if (visited.has(key)) continue;
      if (isTileBlockedForFighter(state, nc, nr, slot)) continue;
      const cellDanger = danger.get(key);
      if (cellDanger === undefined) return { col: cur.firstCol, row: cur.firstRow };
      if (cellDanger <= cur.dist * 190) continue; // Too risky to cross before blast!
      visited.add(key);
      if (cellDanger > (bestFallback?.score ?? -1)) {
        bestFallback = { col: cur.firstCol, row: cur.firstRow, score: cellDanger };
      }
      q.push({ col: nc, row: nr, firstCol: cur.firstCol, firstRow: cur.firstRow, dist: cur.dist + 1 });
    }
  }

  return bestFallback ? { col: bestFallback.col, row: bestFallback.row } : null;
}

function findNextStepBfs(
  state: BombItSimState,
  startCol: number,
  startRow: number,
  slot: number,
  isGoal: (c: number, r: number) => boolean,
  avoidDanger: Map<string, number> | null,
  maxDist = 14,
): { col: number; row: number; dist: number } | null {
  const visited = new Set<string>([`${startCol},${startRow}`]);
  const q: Array<{ col: number; row: number; firstCol: number; firstRow: number; dist: number }> = [];

  for (const dir of ALL_DIRS) {
    const d = DIR_DELTAS[dir];
    const nc = startCol + d.dx;
    const nr = startRow + d.dy;
    const key = `${nc},${nr}`;
    if (isTileBlockedForFighter(state, nc, nr, slot)) continue;
    if (avoidDanger && avoidDanger.has(key)) continue;
    if (isGoal(nc, nr)) return { col: nc, row: nr, dist: 1 };
    visited.add(key);
    q.push({ col: nc, row: nr, firstCol: nc, firstRow: nr, dist: 1 });
  }

  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.dist >= maxDist) continue;
    for (const dir of ALL_DIRS) {
      const d = DIR_DELTAS[dir];
      const nc = cur.col + d.dx;
      const nr = cur.row + d.dy;
      const key = `${nc},${nr}`;
      if (visited.has(key)) continue;
      if (isTileBlockedForFighter(state, nc, nr, slot)) continue;
      if (avoidDanger && avoidDanger.has(key)) continue;
      if (isGoal(nc, nr)) return { col: cur.firstCol, row: cur.firstRow, dist: cur.dist + 1 };
      visited.add(key);
      q.push({ col: nc, row: nr, firstCol: cur.firstCol, firstRow: cur.firstRow, dist: cur.dist + 1 });
    }
  }
  return null;
}

function predictEnemyTile(
  enemy: BombItFighterState,
  lookAheadTiles: number,
): { col: number; row: number } {
  const d = DIR_DELTAS[enemy.dir];
  const dist = enemy.moving ? lookAheadTiles : 0;
  return {
    col: Math.max(1, Math.min(BOMB_IT_COLS - 2, Math.floor(enemy.x + d.dx * dist))),
    row: Math.max(1, Math.min(BOMB_IT_ROWS - 2, Math.floor(enemy.y + d.dy * dist))),
  };
}

function isLineClearOfWalls(
  state: BombItSimState,
  c1: number,
  r1: number,
  c2: number,
  r2: number,
): boolean {
  if (c1 !== c2 && r1 !== r2) return false;
  const dc = Math.sign(c2 - c1);
  const dr = Math.sign(r2 - r1);
  let c = c1 + dc;
  let r = r1 + dr;
  while (c !== c2 || r !== r2) {
    if (!inBounds(c, r) || state.grid[r][c] !== 'floor') return false;
    c += dc;
    r += dr;
  }
  return true;
}

export function computeBotInput(
  state: BombItSimState,
  bot: BombItFighterState,
  dtMs: number,
): BombItPlayerInput {
  const input: BombItPlayerInput = { ...EMPTY_BOMB_IT_INPUT };
  if (!bot.alive || bot.respawnMs > 0 || bot.stunMs > 0 || state.phase !== 'playing') return input;

  const diff = bot.botDifficulty ?? 'medium';
  const { col, row } = tileOf(bot.x, bot.y);
  const danger = buildDangerTimeMap(state);
  const inDanger = danger.has(`${col},${row}`);

  // Unstuck detector: if bot barely moved for 350ms, reset target & pick an open tile
  const movedDist = Math.hypot(bot.x - (bot.botLastPosX ?? bot.x), bot.y - (bot.botLastPosY ?? bot.y));
  if (movedDist < 0.015) {
    bot.botStuckMs = (bot.botStuckMs ?? 0) + dtMs;
  } else {
    bot.botStuckMs = 0;
  }
  bot.botLastPosX = bot.x;
  bot.botLastPosY = bot.y;

  bot.botThinkMs = (bot.botThinkMs ?? 0) - dtMs;
  const forceRethink = (bot.botStuckMs ?? 0) >= 340;

  // 1. IMMEDIATE SMART ESCAPE from danger!
  if (inDanger) {
    // Opportunistic kick out of danger if able!
    if (bot.canKick && diff !== 'easy') {
      const d = DIR_DELTAS[bot.dir];
      const frontBomb = findBombAtTile(state, col + d.dx, row + d.dy);
      if (frontBomb) {
        input.kick = true;
      }
    }
    const escape = findBestEscapeStep(state, col, row, bot.slot, danger);
    if (escape) {
      bot.botTargetX = escape.col + 0.5;
      bot.botTargetY = escape.row + 0.5;
    }
  } else if (forceRethink || (bot.botThinkMs ?? 0) <= 0) {
    const jitter = (Math.random() - 0.5) * 70;
    bot.botThinkMs = (diff === 'hard' ? 115 : diff === 'medium' ? 200 : 340) + jitter;

    const enemies = state.fighters.filter((f) => f.alive && f.respawnMs <= 0 && f.slot !== bot.slot);

    // 2. Smart Special Weapon (Megahammer / Lightning), Kick & Punch Offense!
    if (bot.weapon === 'megahammer' && bot.weaponCharges > 0) {
      const nearEnemy = enemies.some((e) => Math.abs(e.x - bot.x) <= 1.45 && Math.abs(e.y - bot.y) <= 1.45);
      const nearCrateCount = ALL_DIRS.filter((dir) => {
        const d = DIR_DELTAS[dir];
        const nc = col + d.dx;
        const nr = row + d.dy;
        return inBounds(nc, nr) && state.grid[nr][nc] === 'crate';
      }).length;
      if (nearEnemy || (diff !== 'easy' && nearCrateCount >= 2)) {
        input.punch = true;
      }
    } else if (bot.weapon === 'lightning' && bot.weaponCharges > 0 && !input.punch) {
      for (const dir of ALL_DIRS) {
        const d = DIR_DELTAS[dir];
        let seesEnemy = false;
        for (let step = 1; step <= LIGHTNING_RANGE; step += 1) {
          const c = col + d.dx * step;
          const r = row + d.dy * step;
          if (!inBounds(c, r) || state.grid[r][c] === 'solid' || state.grid[r][c] === 'crate') break;
          if (enemies.some((e) => Math.floor(e.x) === c && Math.floor(e.y) === r)) {
            seesEnemy = true;
            break;
          }
        }
        if (seesEnemy) {
          bot.dir = dir;
          input.punch = true;
          break;
        }
      }
    } else if (bot.canPunch && diff !== 'easy') {
      for (const e of enemies) {
        if (Math.hypot(e.x - bot.x, e.y - bot.y) <= 1.3) {
          const dx = e.x - bot.x;
          const dy = e.y - bot.y;
          bot.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
          input.punch = true;
          break;
        }
      }
      if (!input.punch && diff === 'hard') {
        const d = DIR_DELTAS[bot.dir];
        const nearBomb = findBombAtTile(state, col + d.dx, row + d.dy);
        if (nearBomb) {
          const targetCol = Math.max(1, Math.min(BOMB_IT_COLS - 2, nearBomb.col + d.dx * 3));
          const targetRow = Math.max(1, Math.min(BOMB_IT_ROWS - 2, nearBomb.row + d.dy * 3));
          if (enemies.some((e) => Math.hypot(e.x - (targetCol + 0.5), e.y - (targetRow + 0.5)) <= 2.2)) {
            input.punch = true;
          }
        }
      }
    }

    if (bot.canKick && !input.punch) {
      for (const dir of ALL_DIRS) {
        const d = DIR_DELTAS[dir];
        const adjBomb = findBombAtTile(state, col + d.dx, row + d.dy);
        if (!adjBomb) continue;
        // Kick toward an aligned enemy OR toward a safe distant crate cluster
        const hitsEnemy = enemies.some((e) => {
          const ec = Math.floor(e.x);
          const er = Math.floor(e.y);
          return (
            isLineClearOfWalls(state, adjBomb.col, adjBomb.row, ec, er) &&
            Math.sign(ec - adjBomb.col) === d.dx &&
            Math.sign(er - adjBomb.row) === d.dy
          );
        });
        if (hitsEnemy || diff === 'hard') {
          bot.dir = dir;
          input.kick = true;
          break;
        }
      }
    }

    // 3. Collect high-value safe power-ups & mode objectives (coins / green zones!)
    const puStep = findNextStepBfs(
      state,
      col,
      row,
      bot.slot,
      (c, r) =>
        state.powerUps.some((p) => {
          if (p.col !== c || p.row !== r) return false;
          if (diff === 'easy') return true;
          return true;
        }),
      danger,
      diff === 'hard' ? 13 : 9,
    );

    const modeObjectiveStep =
      state.mode === 'green_zone'
        ? findNextStepBfs(
            state,
            col,
            row,
            bot.slot,
            (c, r) => state.greenZones.some((z) => z.col === c && z.row === r),
            danger,
            16,
          )
        : state.mode === 'treasure_trail'
          ? findNextStepBfs(
              state,
              col,
              row,
              bot.slot,
              (c, r) => state.coins.some((cn) => cn.col === c && cn.row === r),
              danger,
              16,
            )
          : null;

    // 4. Smart Bomb Placement using predicted enemy positions & guaranteed escape!
    const bombCooldown = diff === 'hard' ? 920 : diff === 'medium' ? 1650 : 2850;
    const canDropBomb =
      state.elapsedMs - (bot.botLastBombAt ?? -5000) >= bombCooldown &&
      getActiveBombCountForSlot(state, bot.slot) < bot.bombLimit;

    const lookAhead = diff === 'hard' ? 0.72 : diff === 'medium' ? 0.45 : 0.15;
    const threatensEnemy = enemies.some((e) => {
      const pred = predictEnemyTile(e, lookAhead);
      const sameRow = pred.row === row && Math.abs(pred.col - col) <= bot.blastRange && isLineClearOfWalls(state, col, row, pred.col, pred.row);
      const sameCol = pred.col === col && Math.abs(pred.row - row) <= bot.blastRange && isLineClearOfWalls(state, col, row, pred.col, pred.row);
      return sameRow || sameCol || Math.abs(e.x - bot.x) + Math.abs(e.y - bot.y) <= 2.1;
    });

    const nearCrate = ALL_DIRS.some((dir) => {
      const d = DIR_DELTAS[dir];
      const nc = col + d.dx;
      const nr = row + d.dy;
      return inBounds(nc, nr) && state.grid[nr][nc] === 'crate';
    });

    const holdingGreenZone =
      state.mode === 'green_zone' && state.greenZones.some((z) => z.col === col && z.row === row);
    const shouldSeekUpgradeFirst = puStep && puStep.dist <= 3 && !threatensEnemy;

    if (holdingGreenZone && !threatensEnemy) {
      bot.botTargetX = col + 0.5;
      bot.botTargetY = row + 0.5;
    } else if (
      canDropBomb &&
      !shouldSeekUpgradeFirst &&
      (threatensEnemy || nearCrate) &&
      canEscapeFromHypotheticalBomb(state, col, row, bot.blastRange, bot.slot, diff === 'hard' ? 1 : 2)
    ) {
      input.placeBomb = true;
      const escape = findBestEscapeStep(state, col, row, bot.slot, danger);
      if (escape) {
        bot.botTargetX = escape.col + 0.5;
        bot.botTargetY = escape.row + 0.5;
      }
    } else if (modeObjectiveStep && (!puStep || modeObjectiveStep.dist <= puStep.dist + 2)) {
      bot.botTargetX = modeObjectiveStep.col + 0.5;
      bot.botTargetY = modeObjectiveStep.row + 0.5;
    } else if (puStep) {
      bot.botTargetX = puStep.col + 0.5;
      bot.botTargetY = puStep.row + 0.5;
    } else {
      // 5. Hunt nearest enemy's predicted tile (or crate blocking the way)
      const hunterStep = findNextStepBfs(
        state,
        col,
        row,
        bot.slot,
        (c, r) => {
          if (
            diff !== 'easy' &&
            enemies.some((e) => {
              const pred = predictEnemyTile(e, lookAhead);
              return Math.abs(pred.col - c) + Math.abs(pred.row - r) <= (diff === 'hard' ? 1 : 2);
            })
          ) {
            return true;
          }
          return ALL_DIRS.some((dir) => {
            const d = DIR_DELTAS[dir];
            return inBounds(c + d.dx, r + d.dy) && state.grid[r + d.dy][c + d.dx] === 'crate';
          });
        },
        danger,
        14,
      );

      if (hunterStep && !forceRethink) {
        bot.botTargetX = hunterStep.col + 0.5;
        bot.botTargetY = hunterStep.row + 0.5;
      } else {
        const dirs = [...ALL_DIRS].sort(() => Math.random() - 0.5);
        for (const dir of dirs) {
          const d = DIR_DELTAS[dir];
          const nc = col + d.dx;
          const nr = row + d.dy;
          if (!isTileBlockedForFighter(state, nc, nr, bot.slot) && !danger.has(`${nc},${nr}`)) {
            bot.botTargetX = nc + 0.5;
            bot.botTargetY = nr + 0.5;
            bot.botStuckMs = 0;
            break;
          }
        }
      }
    }
  }

  // Convert target into crisp directional steering
  if (bot.botTargetX !== undefined && bot.botTargetY !== undefined) {
    const dx = bot.botTargetX - bot.x;
    const dy = bot.botTargetY - bot.y;
    if (Math.abs(dx) > 0.06) {
      if (dx > 0) input.right = true;
      else input.left = true;
    }
    if (Math.abs(dy) > 0.06) {
      if (dy > 0) input.down = true;
      else input.up = true;
    }
  }

  return input;
}

// =========================================================================
// MAIN FIXED-TIMESTEP SIMULATION TICK (identical on server & offline mode)
// =========================================================================

export function stepBombItSim(
  state: BombItSimState,
  inputsBySlot: Record<number, BombItPlayerInput>,
  dtMsRaw: number,
): { eliminatedThisTick: number[]; pickedUpThisTick: Array<{ slot: number; kind: string }> } {
  const dtMs = Math.min(80, Math.max(1, dtMsRaw));
  const dtSec = dtMs / 1000;
  const eliminatedThisTick: number[] = [];
  const pickedUpThisTick: Array<{ slot: number; kind: string }> = [];

  state.shakeIntensity = Math.max(0, state.shakeIntensity - dtSec * 2.8);

  for (let i = state.effects.length - 1; i >= 0; i -= 1) {
    state.effects[i].ttlMs -= dtMs;
    if (state.effects[i].ttlMs <= 0) state.effects.splice(i, 1);
  }
  for (let i = state.beams.length - 1; i >= 0; i -= 1) {
    state.beams[i].ttlMs -= dtMs;
    if (state.beams[i].ttlMs <= 0) state.beams.splice(i, 1);
  }

  if (state.phase === 'loading') {
    state.loadingMs = Math.max(0, state.loadingMs - dtMs);
    if (state.loadingMs <= 0) {
      state.phase = 'playing';
    }
    return { eliminatedThisTick, pickedUpThisTick };
  }

  if (state.phase !== 'playing') {
    return { eliminatedThisTick, pickedUpThisTick };
  }

  state.elapsedMs += dtMs;

  // 1. Update fighters with unified tile-space collision, respawn, invuln & corner sliding
  for (const f of state.fighters) {
    if (!f.alive) continue;

    if (f.invulnMs > 0) f.invulnMs = Math.max(0, f.invulnMs - dtMs);

    if (f.respawnMs > 0) {
      f.respawnMs = Math.max(0, f.respawnMs - dtMs);
      f.moving = false;
      if (f.respawnMs <= 0) {
        respawnFighterAtSafeCorner(state, f);
      }
      continue;
    }

    if (f.stunMs > 0) f.stunMs = Math.max(0, f.stunMs - dtMs);
    if (f.kickCooldownMs > 0) f.kickCooldownMs = Math.max(0, f.kickCooldownMs - dtMs);
    if (f.punchCooldownMs > 0) f.punchCooldownMs = Math.max(0, f.punchCooldownMs - dtMs);
    if (f.actionTimerMs > 0) {
      f.actionTimerMs = Math.max(0, f.actionTimerMs - dtMs);
      if (f.actionTimerMs <= 0 && f.action !== 'win') f.action = 'idle';
    }

    const input = inputsBySlot[f.slot] ?? EMPTY_BOMB_IT_INPUT;
    let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (f.stunMs > 0) {
      moveX = 0;
      moveY = 0;
    }

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      const speed = getFighterSpeed(f.speedTier);
      const stepX = (moveX / len) * speed * dtSec;
      const stepY = (moveY / len) * speed * dtSec;
      const maxSlide = speed * dtSec * 1.15;

      if (Math.abs(moveX) >= Math.abs(moveY)) {
        f.dir = moveX > 0 ? 'right' : 'left';
        f.facing = moveX > 0 ? 'right' : 'left';
      } else {
        f.dir = moveY > 0 ? 'down' : 'up';
      }

      // Auto-kick when walking directly into a bomb with the Kick upgrade
      if (f.canKick && f.kickCooldownMs <= 0) {
        const d = DIR_DELTAS[f.dir];
        const ahead = tileOf(f.x + stepX + d.dx * (PLAYER_RADIUS + 0.12), f.y + stepY + d.dy * (PLAYER_RADIUS + 0.12));
        const aheadBomb = findBombAtTile(state, ahead.col, ahead.row);
        if (aheadBomb && !aheadBomb.passThroughSlots.includes(f.slot)) {
          kickBomb(state, f, aheadBomb, f.dir);
        }
      }

      moveFighterAxis(state, f, 'x', stepX, maxSlide);
      moveFighterAxis(state, f, 'y', stepY, maxSlide);
      f.moving = true;
    } else {
      f.moving = false;
    }

    // Remove pass-through grace as soon as fighter's footprint completely clears the bomb tile
    for (const bomb of state.bombs) {
      if (bomb.passThroughSlots.includes(f.slot)) {
        const minCol = Math.floor(f.x - PLAYER_RADIUS + TILE_EPS);
        const maxCol = Math.floor(f.x + PLAYER_RADIUS - TILE_EPS);
        const minRow = Math.floor(f.y - PLAYER_RADIUS + TILE_EPS);
        const maxRow = Math.floor(f.y + PLAYER_RADIUS - TILE_EPS);
        if (bomb.col < minCol || bomb.col > maxCol || bomb.row < minRow || bomb.row > maxRow) {
          bomb.passThroughSlots = bomb.passThroughSlots.filter((s) => s !== f.slot);
        }
      }
    }

    // Actions: Bomb / Weapon-or-Punch / Kick
    if (input.placeBomb) placeBombForFighter(state, f);
    if (input.punch) tryPunchAction(state, f, eliminatedThisTick);
    if (input.kick) tryKickAction(state, f);

    // Power-up & weapon pickup on the fighter's exact current tile
    const { col: fCol, row: fRow } = tileOf(f.x, f.y);
    for (let i = state.powerUps.length - 1; i >= 0; i -= 1) {
      const pu = state.powerUps[i];
      if (pu.col === fCol && pu.row === fRow) {
        state.powerUps.splice(i, 1);
        f.itemsCollected += 1;
        if (pu.kind === 'range') f.blastRange = Math.min(6, f.blastRange + 1);
        else if (pu.kind === 'speed') f.speedTier = Math.min(5, f.speedTier + 1);
        else if (pu.kind === 'bombs') f.bombLimit = Math.min(MAX_BOMB_LIMIT, f.bombLimit + 1);
        else if (pu.kind === 'kick') f.canKick = true;
        else if (pu.kind === 'punch') f.canPunch = true;
        else if (pu.kind === 'shield') f.hasShield = true;
        else if (pu.kind === 'heart') {
          f.maxLives = Math.min(MAX_LIVES, Math.max(f.maxLives, f.lives + 1));
          f.lives = Math.min(MAX_LIVES, f.lives + 1);
        } else if (pu.kind === 'megahammer') {
          f.weapon = 'megahammer';
          f.weaponCharges = MEGAHAMMER_CHARGES;
        } else if (pu.kind === 'lightning') {
          f.weapon = 'lightning';
          f.weaponCharges = LIGHTNING_CHARGES;
        }
        spawnEffect(state, f.x, f.y - 0.15, 'pickup', 420, f.accent);
        pickedUpThisTick.push({ slot: f.slot, kind: pu.kind });
      }
    }

    // Treasure Trail coin pickup
    if (state.mode === 'treasure_trail') {
      for (let i = state.coins.length - 1; i >= 0; i -= 1) {
        const cn = state.coins[i];
        if (cn.col === fCol && cn.row === fRow) {
          state.coins.splice(i, 1);
          f.coinsCollected += 1;
          f.score += 1;
          spawnEffect(state, cn.col + 0.5, cn.row + 0.35, 'coin', 420, '#FACC15');
          pickedUpThisTick.push({ slot: f.slot, kind: 'coin' });
          awardScoreAndCheckWin(state, f);
        }
      }
    }
  }

  // 2. Update power-up grace timers
  for (const pu of state.powerUps) {
    if (pu.graceMs > 0) pu.graceMs = Math.max(0, pu.graceMs - dtMs);
  }

  // 3. Update bombs (arcing punch flights, sliding kicks, fuse countdown, detonation)
  const toDetonate: BombItBombState[] = [];
  for (const b of state.bombs) {
    b.fuseMs -= dtMs;

    if (
      b.arcProgress !== undefined &&
      b.arcFromX !== undefined &&
      b.arcFromY !== undefined &&
      b.arcToCol !== undefined &&
      b.arcToRow !== undefined
    ) {
      b.arcProgress = Math.min(1, b.arcProgress + dtMs / BOMB_ARC_MS);
      b.x = b.arcFromX + (b.arcToCol + 0.5 - b.arcFromX) * b.arcProgress;
      b.y = b.arcFromY + (b.arcToRow + 0.5 - b.arcFromY) * b.arcProgress;
      if (b.arcProgress >= 1) {
        b.col = b.arcToCol;
        b.row = b.arcToRow;
        b.x = b.col + 0.5;
        b.y = b.row + 0.5;
        b.arcProgress = undefined;
        b.arcFromX = undefined;
        b.arcFromY = undefined;
        b.arcToCol = undefined;
        b.arcToRow = undefined;
      }
    } else if (b.vx !== 0 || b.vy !== 0) {
      const nx = b.x + b.vx * dtSec;
      const ny = b.y + b.vy * dtSec;
      const ahead = tileOf(nx + Math.sign(b.vx) * 0.42, ny + Math.sign(b.vy) * 0.42);
      const hitWall = !inBounds(ahead.col, ahead.row) || state.grid[ahead.row][ahead.col] !== 'floor';
      const hitBomb = findBombAtTile(state, ahead.col, ahead.row, b.id);
      const hitFighter = state.fighters.some(
        (f) => f.alive && Math.hypot(f.x - nx, f.y - ny) < 0.52 && (ahead.col !== b.col || ahead.row !== b.row),
      );
      if (hitWall || hitBomb || hitFighter) {
        b.vx = 0;
        b.vy = 0;
        b.x = b.col + 0.5;
        b.y = b.row + 0.5;
      } else {
        b.x = nx;
        b.y = ny;
        const pos = tileOf(b.x, b.y);
        b.col = pos.col;
        b.row = pos.row;
      }
    }

    if (b.fuseMs <= 0 && b.arcProgress === undefined) {
      toDetonate.push(b);
    }
  }

  if (toDetonate.length > 0) {
    const detIds = new Set(toDetonate.map((b) => b.id));
    state.bombs = state.bombs.filter((b) => !detIds.has(b.id));
    for (const b of toDetonate) {
      detonateBomb(state, b);
    }
  }

  // 4. Update active explosions & damage checks (respecting shield, hearts & respawn modes!)
  const hitThisTick: Array<{ fighter: BombItFighterState; killerSlot: number }> = [];
  for (let i = state.explosions.length - 1; i >= 0; i -= 1) {
    const ex = state.explosions[i];
    ex.ttlMs -= dtMs;
    for (const f of state.fighters) {
      if (!f.alive || f.respawnMs > 0 || f.invulnMs > 0) continue;
      if (hitThisTick.some((h) => h.fighter.slot === f.slot)) continue;
      const dx = Math.abs(f.x - (ex.col + 0.5));
      const dy = Math.abs(f.y - (ex.row + 0.5));
      if (dx < 0.44 && dy < 0.44) {
        hitThisTick.push({ fighter: f, killerSlot: ex.ownerSlot });
      }
    }
    if (ex.ttlMs <= 0) {
      state.explosions.splice(i, 1);
    }
  }

  if (hitThisTick.length > 0) {
    for (const { fighter, killerSlot } of hitThisTick) {
      applyDamageToFighter(state, fighter, killerSlot, eliminatedThisTick);
    }
    finalizeMatchIfEnded(state);
  }

  // 5. Mode-specific live world events (Green Zone capture, Sky Bombs, Treasure Coin spawns)
  if (state.phase === 'playing') {
    if (state.mode === 'green_zone') {
      for (let i = state.greenZones.length - 1; i >= 0; i -= 1) {
        const z = state.greenZones[i];
        const holders = state.fighters.filter(
          (f) => f.alive && f.respawnMs <= 0 && Math.floor(f.x) === z.col && Math.floor(f.y) === z.row,
        );
        if (holders.length === 1) {
          const holder = holders[0];
          if (z.ownerSlot === holder.slot) {
            z.progress += dtMs / GREEN_ZONE_CAPTURE_MS;
          } else {
            z.ownerSlot = holder.slot;
            z.progress = dtMs / GREEN_ZONE_CAPTURE_MS;
          }
          if (z.progress >= 1) {
            holder.zonesCaptured += 1;
            holder.score += 1;
            spawnEffect(state, z.col + 0.5, z.row + 0.4, 'zone', 560, '#22C55E');
            spawnEffect(state, z.col + 0.5, z.row + 0.4, 'confetti', 700, '#4ADE80');
            state.greenZones.splice(i, 1);
            spawnGreenZone(state);
            awardScoreAndCheckWin(state, holder);
          }
        } else {
          z.progress = Math.max(0, z.progress - dtMs / (GREEN_ZONE_CAPTURE_MS * 1.6));
          if (z.progress === 0) z.ownerSlot = null;
        }
      }
      while (state.greenZones.length < 3) spawnGreenZone(state);
    } else if (state.mode === 'survive') {
      state.nextSkyBombMs -= dtMs;
      if (state.nextSkyBombMs <= 0 && state.skyBombs.length < 4) {
        spawnSkyBomb(state);
        const speedUp = Math.min(1150, state.elapsedMs * 0.015);
        state.nextSkyBombMs = Math.max(1150, 2500 - speedUp);
      }
      for (let i = state.skyBombs.length - 1; i >= 0; i -= 1) {
        const sky = state.skyBombs[i];
        sky.timerMs -= dtMs;
        if (sky.timerMs <= 0) {
          state.skyBombs.splice(i, 1);
          detonateSkyBomb(state, sky.col, sky.row);
        }
      }
    } else if (state.mode === 'treasure_trail') {
      state.nextCoinSpawnMs -= dtMs;
      if (state.nextCoinSpawnMs <= 0) {
        if (state.coins.length < 6) {
          spawnRandomCoin(state);
        }
        state.nextCoinSpawnMs = 2800;
      }
    }
  }

  return { eliminatedThisTick, pickedUpThisTick };
}

export function serializeBombItSnapshot(state: BombItSimState): BombItSnapshot {
  return {
    matchId: state.matchId,
    mapId: state.mapId,
    mode: state.mode,
    modeTarget: state.modeTarget,
    phase: state.phase,
    loadingMs: state.loadingMs,
    elapsedMs: state.elapsedMs,
    grid: state.grid,
    fighters: state.fighters.map((f) => ({
      slot: f.slot,
      id: f.id,
      username: f.username,
      isBot: f.isBot,
      botDifficulty: f.botDifficulty,
      accent: f.accent,
      appearance: f.appearance,
      x: Number(f.x.toFixed(3)),
      y: Number(f.y.toFixed(3)),
      dir: f.dir,
      facing: f.facing,
      moving: f.moving,
      alive: f.alive,
      placement: f.placement,
      bombLimit: f.bombLimit,
      activeBombs: getActiveBombCountForSlot(state, f.slot),
      blastRange: f.blastRange,
      speedTier: f.speedTier,
      canKick: f.canKick,
      canPunch: f.canPunch,
      lives: f.lives,
      maxLives: f.maxLives,
      hasShield: f.hasShield,
      invulnMs: Math.round(f.invulnMs),
      respawnMs: Math.round(f.respawnMs),
      weapon: f.weapon,
      weaponCharges: f.weaponCharges,
      stunMs: Math.round(f.stunMs),
      action: f.action,
      kills: f.kills,
      cratesBroken: f.cratesBroken,
      itemsCollected: f.itemsCollected,
      zonesCaptured: f.zonesCaptured,
      coinsCollected: f.coinsCollected,
      score: f.score,
    })),
    bombs: state.bombs.map((b) => ({ ...b })),
    explosions: state.explosions.map((e) => ({ ...e })),
    powerUps: state.powerUps.map((p) => ({ ...p })),
    effects: state.effects.map((fx) => ({ ...fx })),
    greenZones: state.greenZones.map((z) => ({ ...z })),
    coins: state.coins.map((c) => ({ ...c })),
    skyBombs: state.skyBombs.map((s) => ({ ...s })),
    beams: state.beams.map((bm) => ({ ...bm })),
    winnerSlot: state.winnerSlot,
    isDraw: state.isDraw,
    shakeIntensity: Number(state.shakeIntensity.toFixed(2)),
  };
}
