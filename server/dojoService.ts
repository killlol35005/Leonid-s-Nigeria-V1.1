import crypto from 'node:crypto';
import { db, withTransaction } from './db';
import { makeId } from './security';
import {
  assignCardJitsuColors,
  BELT_MAP,
  BELT_POINTS_REWARD,
  CARD_JITSU_BOTS,
  cardWouldWinMatch,
  checkCardJitsuWin,
  ELEMENT_BEATS_MAP,
  fallbackCardColor,
  findWinningElementThreats,
  getBeltForPoints,
  NINJA_MASK_ITEM_ID,
  resolveCardJitsuRound,
  SENSEI_IMAGE_SRC,
  SENSEI_NAME,
  type CardJitsuBeltId,
  type CardJitsuCardRef,
  type CardJitsuDifficulty,
  type CardJitsuElement,
  type CardJitsuMatchMode,
  type CardJitsuMatchSnapshot,
  type CardJitsuRoundRecord,
  type CardJitsuSettlement,
  type CardJitsuWinCondition,
  type CardJitsuWonCard,
  type DojoProgressData,
} from '../src/game/cardJitsu/rules';

const HAND_SIZE = 5;
export const MIN_OWNED_DECK_SIZE = 5;
const LOCAL_TURN_MS = 25_000;

interface DojoProgressRow {
  user_id: string;
  belt_id: string;
  belt_points: number;
  dojo_wins: number;
  dojo_losses: number;
  dojo_draws: number;
  practice_wins: number;
  practice_losses: number;
  practice_draws: number;
  sensei_attempts: number;
  sensei_wins: number;
  sensei_progress: number;
  is_ninja: number;
  tutorial_completed: number;
  ninja_mask_unlocked: number;
  achievements_json: string;
  best_streak: number;
  current_streak: number;
  updated_at: number;
}

interface DbUserLite {
  uid: string;
  username: string;
  coins: number;
  xp: number;
  level: number;
  rating: number;
  avatar_species?: string;
  avatar_color?: string;
  avatar_eye_color?: string;
  avatar_eyes?: string;
  avatar_expression?: string;
  avatar_hat?: string;
  avatar_outfit?: string;
  avatar_shirt?: string;
  avatar_pants?: string;
  avatar_shoes?: string;
  avatar_glasses?: string;
  avatar_costume?: string;
  avatar_accessory?: string;
}

function parseAchievements(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function ensureDojoRow(userId: string): DojoProgressRow {
  const existing = db
    .prepare('SELECT * FROM dojo_progress WHERE user_id = ?')
    .get(userId) as unknown as DojoProgressRow | undefined;
  if (existing) return existing;

  const now = Date.now();
  db.prepare(`
    INSERT OR IGNORE INTO dojo_progress (user_id, updated_at)
    VALUES (?, ?)
  `).run(userId, now);

  return db
    .prepare('SELECT * FROM dojo_progress WHERE user_id = ?')
    .get(userId) as unknown as DojoProgressRow;
}

function rowToDojoProgress(row: DojoProgressRow): DojoProgressData {
  const beltInfo = getBeltForPoints(Number(row.belt_points || 0));
  return {
    userId: row.user_id,
    beltId: beltInfo.current.id,
    beltPoints: Number(row.belt_points || 0),
    dojoWins: Number(row.dojo_wins || 0),
    dojoLosses: Number(row.dojo_losses || 0),
    dojoDraws: Number(row.dojo_draws || 0),
    practiceWins: Number(row.practice_wins || 0),
    practiceLosses: Number(row.practice_losses || 0),
    practiceDraws: Number(row.practice_draws || 0),
    senseiAttempts: Number(row.sensei_attempts || 0),
    senseiWins: Number(row.sensei_wins || 0),
    senseiProgress: Number(row.sensei_progress || 0),
    isNinja: Boolean(row.is_ninja),
    tutorialCompleted: Boolean(row.tutorial_completed),
    ninjaMaskUnlocked: Boolean(row.ninja_mask_unlocked),
    achievements: parseAchievements(row.achievements_json),
    bestStreak: Number(row.best_streak || 0),
    currentStreak: Number(row.current_streak || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function getDojoProgress(userId: string): DojoProgressData {
  return rowToDojoProgress(ensureDojoRow(userId));
}

export function getPublicDojoBadge(userId: string): {
  beltId: CardJitsuBeltId;
  isNinja: boolean;
  dojoWins: number;
} {
  const row = db
    .prepare('SELECT belt_points, is_ninja, dojo_wins FROM dojo_progress WHERE user_id = ?')
    .get(userId) as { belt_points?: number; is_ninja?: number; dojo_wins?: number } | undefined;
  if (!row) {
    return { beltId: 'none', isNinja: false, dojoWins: 0 };
  }
  const belt = getBeltForPoints(Number(row.belt_points || 0)).current.id;
  return {
    beltId: belt,
    isNinja: Boolean(row.is_ninja),
    dojoWins: Number(row.dojo_wins || 0),
  };
}

export function completeDojoTutorial(userId: string): DojoProgressData {
  const now = Date.now();
  return withTransaction(() => {
    const row = ensureDojoRow(userId);
    const achievements = new Set(parseAchievements(row.achievements_json));
    achievements.add('cj_tutorial');
    db.prepare(`
      UPDATE dojo_progress
      SET tutorial_completed = 1,
          achievements_json = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(JSON.stringify(Array.from(achievements)), now, userId);
    return rowToDojoProgress(ensureDojoRow(userId));
  });
}

export function adminSetDojoBelt(
  userId: string,
  beltId: CardJitsuBeltId,
): { previousBeltId: CardJitsuBeltId; progress: DojoProgressData } {
  const targetBelt = Object.prototype.hasOwnProperty.call(BELT_MAP, beltId)
    ? BELT_MAP[beltId]
    : undefined;
  if (!targetBelt) {
    throw new Error('INVALID_BELT');
  }
  const now = Date.now();
  return withTransaction(() => {
    const row = ensureDojoRow(userId);
    const previousBeltId = getBeltForPoints(Number(row.belt_points || 0)).current.id;
    db.prepare(`
      UPDATE dojo_progress
      SET belt_id = ?,
          belt_points = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(targetBelt.id, targetBelt.requiredPoints, now, userId);
    return {
      previousBeltId,
      progress: rowToDojoProgress(ensureDojoRow(userId)),
    };
  });
}

/**
 * Loads active cards directly from catalog_cards (read-only) and computes
 * deterministic Card-Jitsu colors without modifying the database.
 */
export function loadCardJitsuCatalog(): Map<string, CardJitsuCardRef> {
  const rows = db
    .prepare('SELECT * FROM catalog_cards WHERE active = 1')
    .all() as Array<Record<string, unknown>>;

  const baseList = rows.map((c) => {
    const elemRaw = String(c.element || 'water');
    const element: CardJitsuElement =
      elemRaw === 'fire' || elemRaw === 'snow' || elemRaw === 'water' ? elemRaw : 'water';
    const powerRaw = Math.round(Number(c.power));
    const power = Number.isFinite(powerRaw) ? Math.max(2, Math.min(12, powerRaw)) : 7;
    return {
      id: String(c.id),
      name: String(c.name),
      rarity: String(c.rarity) as CardJitsuCardRef['rarity'],
      coinValue: Number(c.coin_value),
      description: String(c.description || ''),
      imageUrl: c.image_url ? String(c.image_url) : undefined,
      element,
      power,
      active: Boolean(c.active),
    };
  });

  const colorMap = assignCardJitsuColors(baseList);
  const map = new Map<string, CardJitsuCardRef>();
  for (const item of baseList) {
    map.set(item.id, {
      ...item,
      color: colorMap.get(item.id) || fallbackCardColor(item.id),
    });
  }
  return map;
}

export function shuffleCards<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type BuildDeckResult =
  | { ok: true; deck: CardJitsuCardRef[]; ownedCount: number }
  | { ok: false; ownedCount: number; missingCount: number; error: string };

function formatInsufficientCardsMessage(ownedCount: number, username?: string): string {
  const missing = Math.max(0, MIN_OWNED_DECK_SIZE - ownedCount);
  if (username) {
    if (ownedCount === 0) {
      return `לשחקן ${username} אין קלפים פעילים באוסף האישי. נדרשים לפחות ${MIN_OWNED_DECK_SIZE} קלפים בבעלות כדי להשתתף בקרב Card-Jitsu.`;
    }
    return `לשחקן ${username} יש ${ownedCount} קלפים פעילים בלבד באוסף האישי (חסרים ${missing}). נדרשים לפחות ${MIN_OWNED_DECK_SIZE} קלפים בבעלות כדי להשתתף בקרב Card-Jitsu.`;
  }
  if (ownedCount === 0) {
    return `אין ברשותך קלפים פעילים באוסף האישי. נדרשים לפחות ${MIN_OWNED_DECK_SIZE} קלפים בבעלותך כדי להשתתף בקרב Card-Jitsu — פתח חבילות בחנות כדי להתחיל!`;
  }
  return `יש לך ${ownedCount} קלפים פעילים בלבד באוסף האישי (חסרים ${missing}). נדרשים לפחות ${MIN_OWNED_DECK_SIZE} קלפים בבעלותך כדי להשתתף בקרב Card-Jitsu — פתח חבילות בחנות כדי להשלים את האוסף!`;
}

/**
 * Verifies against the authoritative DB tables that the player currently owns
 * at least one copy of an active catalog card.
 */
export function verifyUserOwnsActiveCard(userId: string, cardId: string): boolean {
  if (!userId || !cardId) return false;
  const row = db
    .prepare(
      `SELECT uc.count
       FROM user_cards uc
       JOIN catalog_cards cc ON cc.id = uc.card_id
       WHERE uc.user_id = ? AND uc.card_id = ? AND uc.count > 0 AND cc.active = 1`,
    )
    .get(userId, cardId) as { count?: number } | undefined;
  return Boolean(row && Math.floor(Number(row.count)) > 0);
}

/**
 * Builds a fair, randomly shuffled deck exclusively from cards the player
 * personally owns in user_cards (matched against active catalog_cards).
 * Respects exact owned copy counts and never adds unowned/fabricated cards.
 */
export function buildCardJitsuDeckForUser(
  userId: string,
  catalog: Map<string, CardJitsuCardRef>,
  options?: { username?: string },
): BuildDeckResult {
  const ownedRows = db
    .prepare('SELECT card_id, count FROM user_cards WHERE user_id = ? AND count > 0')
    .all(userId) as Array<{ card_id: string; count: number }>;

  const deck: CardJitsuCardRef[] = [];
  for (const r of ownedRows) {
    const card = catalog.get(r.card_id);
    if (!card) continue;
    const copies = Math.floor(Number(r.count));
    if (!Number.isFinite(copies) || copies <= 0) continue;
    for (let i = 0; i < copies; i++) {
      deck.push(card);
    }
  }

  if (deck.length < MIN_OWNED_DECK_SIZE) {
    return {
      ok: false,
      ownedCount: deck.length,
      missingCount: MIN_OWNED_DECK_SIZE - deck.length,
      error: formatInsufficientCardsMessage(deck.length, options?.username),
    };
  }

  return {
    ok: true,
    deck: shuffleCards(deck),
    ownedCount: deck.length,
  };
}

export function checkUserDojoDeckEligibility(
  userId: string,
  catalog?: Map<string, CardJitsuCardRef>,
  options?: { username?: string },
): { ok: boolean; ownedCount: number; missingCount: number; error?: string } {
  const activeCatalog = catalog ?? loadCardJitsuCatalog();
  if (activeCatalog.size === 0) {
    return {
      ok: false,
      ownedCount: 0,
      missingCount: MIN_OWNED_DECK_SIZE,
      error: 'אין כרגע קלפים פעילים במערכת.',
    };
  }
  const res = buildCardJitsuDeckForUser(userId, activeCatalog, options);
  if (!res.ok) {
    return {
      ok: false,
      ownedCount: res.ownedCount,
      missingCount: res.missingCount,
      error: res.error,
    };
  }
  return { ok: true, ownedCount: res.ownedCount, missingCount: 0 };
}

export function buildCardJitsuBotDeck(catalog: Map<string, CardJitsuCardRef>): CardJitsuCardRef[] {
  const allCards = Array.from(catalog.values());
  if (allCards.length === 0) return [];
  const deck = shuffleCards(allCards);
  while (deck.length < 18) {
    deck.push(...shuffleCards(allCards).slice(0, 18 - deck.length));
  }
  return deck;
}

export function settleDojoProgressTx(params: {
  userId: string;
  mode: CardJitsuMatchMode;
  difficulty?: CardJitsuDifficulty;
  outcome: 'win' | 'loss' | 'draw';
  winCondition: CardJitsuWinCondition | null;
  now?: number;
}): {
  beltPointsEarned: number;
  previousBeltId: CardJitsuBeltId;
  newBeltId: CardJitsuBeltId;
  beltPromoted: boolean;
  ninjaUnlocked: boolean;
  newAchievements: string[];
  senseiAttemptNumber?: number;
  senseiDefeated?: boolean;
  dojoProgress: DojoProgressData;
} {
  const now = params.now ?? Date.now();
  const row = ensureDojoRow(params.userId);
  const prevPoints = Number(row.belt_points || 0);
  const previousBelt = getBeltForPoints(prevPoints).current;
  const achievements = new Set(parseAchievements(row.achievements_json));
  const newlyUnlocked: string[] = [];

  const grantAchievement = (id: string) => {
    if (!achievements.has(id)) {
      achievements.add(id);
      newlyUnlocked.push(id);
    }
  };

  let beltPointsEarned = 0;
  let dojoWins = Number(row.dojo_wins || 0);
  let dojoLosses = Number(row.dojo_losses || 0);
  let dojoDraws = Number(row.dojo_draws || 0);
  let practiceWins = Number(row.practice_wins || 0);
  let practiceLosses = Number(row.practice_losses || 0);
  let practiceDraws = Number(row.practice_draws || 0);
  let senseiAttempts = Number(row.sensei_attempts || 0);
  let senseiWins = Number(row.sensei_wins || 0);
  let senseiProgress = Number(row.sensei_progress || 0);
  let isNinja = Boolean(row.is_ninja);
  let ninjaMaskUnlocked = Boolean(row.ninja_mask_unlocked);
  let currentStreak = Number(row.current_streak || 0);
  let bestStreak = Number(row.best_streak || 0);
  let ninjaUnlocked = false;
  let senseiAttemptNumber: number | undefined;
  let senseiDefeated: boolean | undefined;

  if (params.mode === 'practice') {
    if (params.outcome === 'win') {
      practiceWins += 1;
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
      beltPointsEarned =
        params.difficulty === 'hard'
          ? BELT_POINTS_REWARD.practiceHardWin
          : params.difficulty === 'medium'
            ? BELT_POINTS_REWARD.practiceMediumWin
            : BELT_POINTS_REWARD.practiceEasyWin;
    } else if (params.outcome === 'draw') {
      practiceDraws += 1;
      beltPointsEarned = BELT_POINTS_REWARD.practiceDraw;
    } else {
      practiceLosses += 1;
      currentStreak = 0;
      beltPointsEarned = BELT_POINTS_REWARD.practiceLoss;
    }
  } else if (params.mode === 'sensei') {
    senseiAttempts += 1;
    senseiAttemptNumber = senseiAttempts;
    if (params.outcome === 'win') {
      senseiWins += 1;
      senseiProgress = 100;
      dojoWins += 1;
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
      senseiDefeated = true;
      if (!isNinja) {
        isNinja = true;
        ninjaUnlocked = true;
      }
      if (!ninjaMaskUnlocked) {
        ninjaMaskUnlocked = true;
        db.prepare(
          'INSERT OR IGNORE INTO owned_cosmetics (user_id, item_id, acquired_at) VALUES (?, ?, ?)',
        ).run(params.userId, NINJA_MASK_ITEM_ID, now);
      }
      grantAchievement('cj_ninja_master');
    } else if (params.outcome === 'draw') {
      dojoDraws += 1;
      senseiProgress = Math.min(95, senseiProgress + 18);
      senseiDefeated = false;
    } else {
      dojoLosses += 1;
      currentStreak = 0;
      senseiProgress = Math.min(95, senseiProgress + 15);
      senseiDefeated = false;
    }
  } else {
    // Multiplayer (ranked, friend, mat)
    if (params.outcome === 'win') {
      dojoWins += 1;
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
      beltPointsEarned = BELT_POINTS_REWARD.multiplayerWin;
    } else if (params.outcome === 'draw') {
      dojoDraws += 1;
      beltPointsEarned = BELT_POINTS_REWARD.multiplayerDraw;
    } else {
      dojoLosses += 1;
      currentStreak = 0;
      beltPointsEarned = BELT_POINTS_REWARD.multiplayerLoss;
    }
  }

  const nextPoints = prevPoints + beltPointsEarned;
  const newBelt = getBeltForPoints(nextPoints).current;
  const beltPromoted = newBelt.order > previousBelt.order;

  if (params.outcome === 'win') {
    grantAchievement('cj_first_win');
    if (params.winCondition === 'three_elements') grantAchievement('cj_three_elements');
    if (params.winCondition === 'same_element') grantAchievement('cj_same_element');
  }
  if (newBelt.order >= 1) grantAchievement('cj_white_belt');
  if (newBelt.order >= 5) grantAchievement('cj_blue_belt');
  if (newBelt.order >= 9) grantAchievement('cj_black_belt');

  db.prepare(`
    UPDATE dojo_progress SET
      belt_id = ?,
      belt_points = ?,
      dojo_wins = ?,
      dojo_losses = ?,
      dojo_draws = ?,
      practice_wins = ?,
      practice_losses = ?,
      practice_draws = ?,
      sensei_attempts = ?,
      sensei_wins = ?,
      sensei_progress = ?,
      is_ninja = ?,
      ninja_mask_unlocked = ?,
      achievements_json = ?,
      best_streak = ?,
      current_streak = ?,
      updated_at = ?
    WHERE user_id = ?
  `).run(
    newBelt.id,
    nextPoints,
    dojoWins,
    dojoLosses,
    dojoDraws,
    practiceWins,
    practiceLosses,
    practiceDraws,
    senseiAttempts,
    senseiWins,
    senseiProgress,
    isNinja ? 1 : 0,
    ninjaMaskUnlocked ? 1 : 0,
    JSON.stringify(Array.from(achievements)),
    bestStreak,
    currentStreak,
    now,
    params.userId,
  );

  const dojoProgress = rowToDojoProgress(ensureDojoRow(params.userId));
  return {
    beltPointsEarned,
    previousBeltId: previousBelt.id,
    newBeltId: newBelt.id,
    beltPromoted,
    ninjaUnlocked,
    newAchievements: newlyUnlocked,
    senseiAttemptNumber,
    senseiDefeated,
    dojoProgress,
  };
}

function applyXpLocal(uid: string, xpGain: number, now: number) {
  const u = db
    .prepare('SELECT xp, level, coins FROM users WHERE uid = ?')
    .get(uid) as { xp: number; level: number; coins: number } | undefined;
  if (!u) return { newLevel: 1, leveledUp: false, levelUpBonusCoins: 0 };

  let level = Number(u.level || 1);
  let xp = Number(u.xp || 0) + xpGain;
  let leveledUp = false;
  let levelUpBonusCoins = 0;

  while (xp >= level * 150) {
    xp -= level * 150;
    level += 1;
    leveledUp = true;
    levelUpBonusCoins += level * 100;
  }

  db.prepare('UPDATE users SET xp = ?, level = ?, updated_at = ? WHERE uid = ?').run(
    xp,
    level,
    now,
    uid,
  );

  if (levelUpBonusCoins > 0) {
    const cur = db.prepare('SELECT coins FROM users WHERE uid = ?').get(uid) as { coins: number };
    const nextCoins = Number(cur.coins) + levelUpBonusCoins;
    db.prepare(
      'UPDATE users SET coins = ?, total_earned = total_earned + ?, updated_at = ? WHERE uid = ?',
    ).run(nextCoins, levelUpBonusCoins, now, uid);
    db.prepare(`
      INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
      VALUES (?, ?, 'level_up', ?, ?, ?, ?, ?)
    `).run(
      makeId('lvl'),
      uid,
      levelUpBonusCoins,
      nextCoins,
      `עלייה לרמה ${level}! בונוס התקדמות`,
      `level_${level}`,
      now,
    );
  }

  return { newLevel: level, leveledUp, levelUpBonusCoins };
}

function pickAiCard(params: {
  aiHand: CardJitsuCardRef[];
  aiWon: CardJitsuWonCard[];
  playerWon: CardJitsuWonCard[];
  difficulty: CardJitsuDifficulty;
  isSensei: boolean;
  senseiProgress: number;
  senseiAttempts: number;
}): CardJitsuCardRef {
  const { aiHand, aiWon, playerWon, difficulty, isSensei, senseiProgress, senseiAttempts } = params;
  if (aiHand.length === 0) throw new Error('AI hand empty');
  if (aiHand.length === 1) return aiHand[0];

  // Easy bot: mostly playful/random, occasionally spots obvious lethal move
  if (!isSensei && difficulty === 'easy') {
    if (crypto.randomInt(0, 100) < 25) {
      const lethal = aiHand.find((c) =>
        cardWouldWinMatch(aiWon, {
          round: 0,
          cardId: c.id,
          name: c.name,
          element: c.element,
          color: c.color,
          power: c.power,
          imageUrl: c.imageUrl,
          rarity: c.rarity,
        }),
      );
      if (lethal) return lethal;
    }
    return aiHand[crypto.randomInt(0, aiHand.length)];
  }

  // Determine how strategically sharp the AI is
  // Sensei starts very strong and gradually eases after repeated persistent attempts (classic CP feel)
  let strategicChance = difficulty === 'hard' ? 88 : 58;
  if (isSensei) {
    if (senseiAttempts <= 1) strategicChance = 95;
    else if (senseiAttempts === 2) strategicChance = 84;
    else if (senseiProgress >= 60) strategicChance = 62;
    else strategicChance = 76;
  }

  if (crypto.randomInt(0, 100) >= strategicChance) {
    return aiHand[crypto.randomInt(0, aiHand.length)];
  }

  const playerThreats = findWinningElementThreats(playerWon);
  const scored = aiHand.map((card) => {
    let score = card.power * 2;
    const candidateWon: CardJitsuWonCard = {
      round: 0,
      cardId: card.id,
      name: card.name,
      element: card.element,
      color: card.color,
      power: card.power,
      imageUrl: card.imageUrl,
      rarity: card.rarity,
    };

    // High priority: card wins the entire match if it wins the round
    if (cardWouldWinMatch(aiWon, candidateWon)) {
      score += 45;
    }

    // Prefer colors we don't already have for this element
    const sameElSameColor = aiWon.some((w) => w.element === card.element && w.color === card.color);
    if (!sameElSameColor) {
      score += 12;
    } else {
      score -= 8;
    }

    // Prefer filling missing elements
    if (!aiWon.some((w) => w.element === card.element)) {
      score += 10;
    }

    // Counter player's immediate winning element threats!
    for (const t of playerThreats) {
      // If player needs element X to win, playing the element that beats X counters them
      if (ELEMENT_BEATS_MAP[card.element] === t.element) {
        score += isSensei ? 28 : difficulty === 'hard' ? 22 : 12;
      } else if (card.element === t.element) {
        // Matching same element with high power can also contest it
        score += card.power >= 8 ? 10 : -5;
      }
    }

    // Small jitter so matches feel lively and non-robotic
    score += crypto.randomInt(0, isSensei ? 6 : 12);
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].card;
}

interface LocalDojoSession {
  battleId: string;
  userId: string;
  mode: 'practice' | 'sensei';
  difficulty: CardJitsuDifficulty;
  status: 'selecting' | 'revealing' | 'finished';
  round: number;
  turnDeadlineMs: number;
  playerDeck: CardJitsuCardRef[];
  playerDiscard: CardJitsuCardRef[];
  playerHand: CardJitsuCardRef[];
  aiDeck: CardJitsuCardRef[];
  aiDiscard: CardJitsuCardRef[];
  aiHand: CardJitsuCardRef[];
  playerWon: CardJitsuWonCard[];
  aiWon: CardJitsuWonCard[];
  history: CardJitsuRoundRecord[];
  lastRound: CardJitsuRoundRecord | null;
  settlement: CardJitsuSettlement | null;
  senseiProgressAtStart: number;
  senseiAttemptsAtStart: number;
  createdAt: number;
  updatedAt: number;
}

const activeLocalMatches = new Map<string, LocalDojoSession>();

function drawReplacementLocal(
  hand: CardJitsuCardRef[],
  deck: CardJitsuCardRef[],
  discard: CardJitsuCardRef[],
  playedCardId: string,
): void {
  const idx = hand.findIndex((c) => c.id === playedCardId);
  if (idx !== -1) {
    const [played] = hand.splice(idx, 1);
    discard.push(played);
  }
  if (deck.length === 0 && discard.length > 0) {
    const reshuffled = shuffleCards(discard);
    discard.length = 0;
    deck.push(...reshuffled);
  }
  if (deck.length > 0) {
    hand.push(deck.shift()!);
  }
}

function buildLocalSnapshot(session: LocalDojoSession): CardJitsuMatchSnapshot {
  const u = db
    .prepare('SELECT * FROM users WHERE uid = ?')
    .get(session.userId) as unknown as DbUserLite;
  const dojo = getDojoProgress(session.userId);
  const isSensei = session.mode === 'sensei';
  const bot = CARD_JITSU_BOTS[session.difficulty];

  return {
    battleId: session.battleId,
    mode: session.mode,
    difficulty: isSensei ? undefined : session.difficulty,
    status: session.status,
    round: session.round,
    turnDeadlineMs: session.turnDeadlineMs,
    myHand: session.playerHand,
    deckRemaining: session.playerDeck.length,
    mySelectedCardId: null,
    oppLockedIn: false,
    myWonCards: session.playerWon,
    oppWonCards: session.aiWon,
    opponentConnected: true,
    isBotOpponent: !isSensei,
    isSenseiOpponent: isSensei,
    me: {
      uid: u.uid,
      username: u.username,
      level: Number(u.level || 1),
      rating: Number(u.rating || 1000),
      beltId: dojo.beltId,
      isNinja: dojo.isNinja,
      avatarSpecies: u.avatar_species || 'species_fluff',
      avatarColor: u.avatar_color || 'color_sky',
      avatarEyeColor: u.avatar_eye_color || 'eyecolor_ink',
      avatarEyes: u.avatar_eyes || 'eyes_happy',
      avatarExpression: u.avatar_expression || 'expr_smile',
      avatarHat: u.avatar_hat || 'hat_none',
      avatarOutfit: u.avatar_outfit || 'outfit_none',
      avatarShirt: u.avatar_shirt || 'shirt_none',
      avatarPants: u.avatar_pants || 'pants_none',
      avatarShoes: u.avatar_shoes || 'shoes_none',
      avatarGlasses: u.avatar_glasses || 'glasses_none',
      avatarCostume: u.avatar_costume || 'costume_none',
      avatarAccessory: u.avatar_accessory || 'acc_none',
    },
    opponent: isSensei
      ? {
          uid: 'npc_dojo_sensei',
          username: SENSEI_NAME,
          title: 'מאסטר הדוג׳ו · אתגר הנינג׳ה',
          level: 99,
          rating: 2200,
          beltId: 'black',
          isNinja: true,
          imageSrc: SENSEI_IMAGE_SRC,
        }
      : {
          uid: `bot_${bot.difficulty}`,
          username: bot.name,
          title: bot.title,
          level: bot.difficulty === 'hard' ? 28 : bot.difficulty === 'medium' ? 14 : 5,
          rating: bot.difficulty === 'hard' ? 1320 : bot.difficulty === 'medium' ? 1080 : 880,
          beltId: bot.beltId,
          isNinja: false,
          avatarSpecies: bot.avatarSpecies,
          avatarColor: bot.avatarColor,
          avatarHat: bot.avatarHat,
          avatarOutfit: bot.avatarOutfit,
          avatarEyes: bot.avatarEyes,
          avatarExpression: bot.avatarExpression,
          avatarAccessory: bot.avatarAccessory,
        },
    lastRound: session.lastRound,
    history: session.history,
    settlement: session.settlement,
  };
}

export function getActiveLocalDojoMatch(userId: string): CardJitsuMatchSnapshot | null {
  const s = activeLocalMatches.get(userId);
  if (!s || s.status === 'finished') return null;
  return buildLocalSnapshot(s);
}

export function startLocalDojoMatch(params: {
  userId: string;
  mode: 'practice' | 'sensei';
  difficulty?: CardJitsuDifficulty;
}): { ok: boolean; error?: string; snapshot?: CardJitsuMatchSnapshot } {
  const catalog = loadCardJitsuCatalog();
  if (catalog.size === 0) {
    return { ok: false, error: 'אין כרגע קלפים פעילים במערכת.' };
  }

  const dojo = getDojoProgress(params.userId);
  if (params.mode === 'sensei' && dojo.beltId !== 'black') {
    return {
      ok: false,
      error: 'אתגר סנסיי נפתח רק לבעלי חגורה שחורה בדוג׳ו!',
    };
  }

  const difficulty: CardJitsuDifficulty =
    params.difficulty === 'hard' || params.difficulty === 'medium' || params.difficulty === 'easy'
      ? params.difficulty
      : 'medium';

  const playerDeckRes = buildCardJitsuDeckForUser(params.userId, catalog);
  if (!playerDeckRes.ok) {
    return { ok: false, error: playerDeckRes.error };
  }
  const playerDeck = playerDeckRes.deck;
  const aiDeck = buildCardJitsuBotDeck(catalog);
  const playerHand = playerDeck.splice(0, Math.min(HAND_SIZE, playerDeck.length));
  const aiHand = aiDeck.splice(0, Math.min(HAND_SIZE, aiDeck.length));

  const now = Date.now();
  const session: LocalDojoSession = {
    battleId: makeId(params.mode === 'sensei' ? 'sns' : 'prc'),
    userId: params.userId,
    mode: params.mode,
    difficulty,
    status: 'selecting',
    round: 1,
    turnDeadlineMs: now + LOCAL_TURN_MS,
    playerDeck,
    playerDiscard: [],
    playerHand,
    aiDeck,
    aiDiscard: [],
    aiHand,
    playerWon: [],
    aiWon: [],
    history: [],
    lastRound: null,
    settlement: null,
    senseiProgressAtStart: dojo.senseiProgress,
    senseiAttemptsAtStart: dojo.senseiAttempts,
    createdAt: now,
    updatedAt: now,
  };

  activeLocalMatches.set(params.userId, session);
  return { ok: true, snapshot: buildLocalSnapshot(session) };
}

function finalizeLocalSession(
  session: LocalDojoSession,
  outcome: 'win' | 'loss' | 'draw',
  winCondition: CardJitsuWinCondition | null,
  winningCards: CardJitsuWonCard[],
  forfeit = false,
): CardJitsuMatchSnapshot {
  const now = Date.now();
  session.status = 'finished';
  session.updatedAt = now;

  const bot = CARD_JITSU_BOTS[session.difficulty];
  const isSensei = session.mode === 'sensei';

  const coinsEarned =
    outcome === 'win'
      ? isSensei
        ? 300
        : bot.coinRewardWin
      : outcome === 'draw'
        ? 15
        : isSensei
          ? 35
          : 10;

  const xpEarned =
    outcome === 'win'
      ? isSensei
        ? 220
        : session.difficulty === 'hard'
          ? 65
          : session.difficulty === 'medium'
            ? 45
            : 30
      : 15;

  const settlement = withTransaction(() => {
    const uRow = db
      .prepare('SELECT coins, rating, username FROM users WHERE uid = ?')
      .get(session.userId) as { coins: number; rating: number; username: string };
    const nextCoins = Number(uRow.coins) + coinsEarned;

    db.prepare(
      'UPDATE users SET coins = ?, total_earned = total_earned + ?, updated_at = ? WHERE uid = ?',
    ).run(nextCoins, coinsEarned, now, session.userId);

    const txLabel = isSensei
      ? outcome === 'win'
        ? `ניצחון באתגר ${SENSEI_NAME}!`
        : `אימון מול ${SENSEI_NAME}`
      : outcome === 'win'
        ? `ניצחון באימון Card-Jitsu (${bot.name})`
        : `אימון Card-Jitsu (${bot.name})`;

    db.prepare(`
      INSERT INTO transactions (tx_id, user_id, type, amount, balance_after, description, ref_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      makeId('dtx'),
      session.userId,
      isSensei ? 'dojo_sensei' : 'dojo_practice',
      coinsEarned,
      nextCoins,
      txLabel,
      session.battleId,
      now,
    );

    const lvl = applyXpLocal(session.userId, xpEarned, now);
    const dojoSettle = settleDojoProgressTx({
      userId: session.userId,
      mode: session.mode,
      difficulty: session.difficulty,
      outcome,
      winCondition,
      now,
    });

    const winnerUid =
      outcome === 'win'
        ? session.userId
        : outcome === 'draw'
          ? null
          : isSensei
            ? 'npc_dojo_sensei'
            : `bot_${bot.difficulty}`;

    const fullSettlement: CardJitsuSettlement = {
      winnerUid,
      didWin: outcome === 'win',
      isDraw: outcome === 'draw',
      forfeitByUid: forfeit ? session.userId : null,
      winCondition,
      winningCards,
      coinsEarned,
      xpEarned,
      beltPointsEarned: dojoSettle.beltPointsEarned,
      ratingDelta: 0,
      newRating: Number(uRow.rating || 1000),
      newLevel: lvl.newLevel,
      leveledUp: lvl.leveledUp,
      levelUpBonusCoins: lvl.levelUpBonusCoins,
      previousBeltId: dojoSettle.previousBeltId,
      newBeltId: dojoSettle.newBeltId,
      beltPromoted: dojoSettle.beltPromoted,
      ninjaUnlocked: dojoSettle.ninjaUnlocked,
      newAchievements: dojoSettle.newAchievements,
      senseiAttemptNumber: dojoSettle.senseiAttemptNumber,
      senseiDefeated: dojoSettle.senseiDefeated,
      dojoProgress: dojoSettle.dojoProgress,
    };
    return fullSettlement;
  });

  session.settlement = settlement;
  activeLocalMatches.delete(session.userId);
  return buildLocalSnapshot(session);
}

export function submitLocalDojoCard(params: {
  userId: string;
  cardId: string;
}): { ok: boolean; error?: string; snapshot?: CardJitsuMatchSnapshot } {
  const session = activeLocalMatches.get(params.userId);
  if (!session || session.status === 'finished') {
    return { ok: false, error: 'אין קרב דוג׳ו פעיל.' };
  }

  const playerCard = session.playerHand.find((c) => c.id === params.cardId);
  if (!playerCard) {
    return { ok: false, error: 'הקלף אינו ביד שלך.' };
  }
  if (!verifyUserOwnsActiveCard(params.userId, params.cardId)) {
    return { ok: false, error: 'הקלף שנבחר אינו נמצא יותר בבעלותך באוסף האישי.' };
  }

  const aiCard = pickAiCard({
    aiHand: session.aiHand,
    aiWon: session.aiWon,
    playerWon: session.playerWon,
    difficulty: session.difficulty,
    isSensei: session.mode === 'sensei',
    senseiProgress: session.senseiProgressAtStart,
    senseiAttempts: session.senseiAttemptsAtStart,
  });

  const resolved = resolveCardJitsuRound(playerCard, aiCard);
  const winner: 'me' | 'opp' | 'draw' =
    resolved.winnerSide === 'a' ? 'me' : resolved.winnerSide === 'b' ? 'opp' : 'draw';

  let winningCondition: CardJitsuWinCondition | null = null;
  let winningCards: CardJitsuWonCard[] = [];
  let matchOutcome: 'win' | 'loss' | null = null;

  if (winner === 'me') {
    session.playerWon.push({
      round: session.round,
      cardId: playerCard.id,
      name: playerCard.name,
      element: playerCard.element,
      color: playerCard.color,
      power: playerCard.power,
      imageUrl: playerCard.imageUrl,
      rarity: playerCard.rarity,
    });
    const check = checkCardJitsuWin(session.playerWon);
    if (check.won) {
      winningCondition = check.condition;
      winningCards = check.winningCards;
      matchOutcome = 'win';
    }
  } else if (winner === 'opp') {
    session.aiWon.push({
      round: session.round,
      cardId: aiCard.id,
      name: aiCard.name,
      element: aiCard.element,
      color: aiCard.color,
      power: aiCard.power,
      imageUrl: aiCard.imageUrl,
      rarity: aiCard.rarity,
    });
    const check = checkCardJitsuWin(session.aiWon);
    if (check.won) {
      winningCondition = check.condition;
      winningCards = check.winningCards;
      matchOutcome = 'loss';
    }
  }

  const roundRecord: CardJitsuRoundRecord = {
    round: session.round,
    myCard: playerCard,
    oppCard: aiCard,
    winner,
    reason: resolved.reason,
    winningCondition,
    winningCards,
  };

  session.lastRound = roundRecord;
  session.history.push(roundRecord);
  drawReplacementLocal(
    session.playerHand,
    session.playerDeck,
    session.playerDiscard,
    playerCard.id,
  );
  drawReplacementLocal(session.aiHand, session.aiDeck, session.aiDiscard, aiCard.id);
  session.updatedAt = Date.now();

  if (matchOutcome) {
    const finalSnap = finalizeLocalSession(session, matchOutcome, winningCondition, winningCards);
    return { ok: true, snapshot: finalSnap };
  }

  // Safety cap if an extraordinarily long stalemate happens (25 rounds)
  if (session.round >= 25) {
    const outcome =
      session.playerWon.length > session.aiWon.length
        ? 'win'
        : session.aiWon.length > session.playerWon.length
          ? 'loss'
          : 'draw';
    const finalSnap = finalizeLocalSession(session, outcome, null, []);
    return { ok: true, snapshot: finalSnap };
  }

  session.round += 1;
  session.turnDeadlineMs = Date.now() + LOCAL_TURN_MS;
  session.status = 'selecting';
  return { ok: true, snapshot: buildLocalSnapshot(session) };
}

export function forfeitLocalDojoMatch(userId: string): {
  ok: boolean;
  snapshot?: CardJitsuMatchSnapshot;
} {
  const session = activeLocalMatches.get(userId);
  if (!session || session.status === 'finished') {
    return { ok: false };
  }
  const snap = finalizeLocalSession(session, 'loss', null, [], true);
  return { ok: true, snapshot: snap };
}
