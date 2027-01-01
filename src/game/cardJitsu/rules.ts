export type CardJitsuElement = 'fire' | 'water' | 'snow';

export type CardJitsuColor = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple';

export type CardJitsuBeltId =
  | 'none'
  | 'white'
  | 'yellow'
  | 'orange'
  | 'green'
  | 'blue'
  | 'red'
  | 'purple'
  | 'brown'
  | 'black';

export type CardJitsuMatchMode = 'ranked' | 'friend' | 'mat' | 'practice' | 'sensei';

export type CardJitsuDifficulty = 'easy' | 'medium' | 'hard';

export type CardJitsuWinCondition = 'three_elements' | 'same_element';

export interface CardJitsuCardRef {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  coinValue: number;
  description: string;
  imageUrl?: string;
  element: CardJitsuElement;
  power: number;
  active: boolean;
  /** Deterministically assigned Card-Jitsu color without modifying the DB catalog */
  color: CardJitsuColor;
}

export interface CardJitsuWonCard {
  round: number;
  cardId: string;
  name: string;
  element: CardJitsuElement;
  color: CardJitsuColor;
  power: number;
  imageUrl?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface CardJitsuColorMeta {
  id: CardJitsuColor;
  label: string;
  hex: string;
  borderHex: string;
  lightHex: string;
  darkHex: string;
  textHex: string;
  glowRgba: string;
}

export const CARD_JITSU_COLOR_ORDER: CardJitsuColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'orange',
  'purple',
];

export const CARD_JITSU_COLORS: Record<CardJitsuColor, CardJitsuColorMeta> = {
  red: {
    id: 'red',
    label: 'אדום',
    hex: '#DC2626',
    borderHex: '#991B1B',
    lightHex: '#FCA5A5',
    darkHex: '#7F1D1D',
    textHex: '#FFFFFF',
    glowRgba: 'rgba(220, 38, 38, 0.5)',
  },
  blue: {
    id: 'blue',
    label: 'כחול',
    hex: '#2563EB',
    borderHex: '#1E40AF',
    lightHex: '#93C5FD',
    darkHex: '#1E3A8A',
    textHex: '#FFFFFF',
    glowRgba: 'rgba(37, 99, 235, 0.5)',
  },
  yellow: {
    id: 'yellow',
    label: 'צהוב',
    hex: '#EAB308',
    borderHex: '#A16207',
    lightHex: '#FEF08A',
    darkHex: '#713F12',
    textHex: '#1E1B18',
    glowRgba: 'rgba(234, 179, 8, 0.55)',
  },
  green: {
    id: 'green',
    label: 'ירוק',
    hex: '#16A34A',
    borderHex: '#166534',
    lightHex: '#86EFAC',
    darkHex: '#14532D',
    textHex: '#FFFFFF',
    glowRgba: 'rgba(22, 163, 74, 0.5)',
  },
  orange: {
    id: 'orange',
    label: 'כתום',
    hex: '#EA580C',
    borderHex: '#9A3412',
    lightHex: '#FDBA74',
    darkHex: '#7C2D12',
    textHex: '#FFFFFF',
    glowRgba: 'rgba(234, 88, 12, 0.5)',
  },
  purple: {
    id: 'purple',
    label: 'סגול',
    hex: '#9333EA',
    borderHex: '#6B21A8',
    lightHex: '#D8B4FE',
    darkHex: '#4C1D95',
    textHex: '#FFFFFF',
    glowRgba: 'rgba(147, 51, 234, 0.5)',
  },
};

export const ELEMENT_BEATS_MAP: Record<CardJitsuElement, CardJitsuElement> = {
  fire: 'snow',
  snow: 'water',
  water: 'fire',
};

export const ELEMENT_NAMES_HE: Record<CardJitsuElement, string> = {
  fire: 'אש',
  water: 'מים',
  snow: 'שלג',
};

export const ELEMENT_COLORS_MAP: Record<CardJitsuElement, { primary: string; secondary: string; bg: string }> = {
  fire: { primary: '#EA580C', secondary: '#FACC15', bg: '#431407' },
  water: { primary: '#0284C7', secondary: '#38BDF8', bg: '#082F49' },
  snow: { primary: '#7DD3FC', secondary: '#F8FAFC', bg: '#0F172A' },
};

/**
 * Deterministic Card-Jitsu color assignment for existing catalog cards.
 * Never alters DB rows, images, names, powers, or prices.
 * Sorts each element's cards by ID and cycles through the 6 classic colors so
 * every element has evenly distributed, distinct colors (e.g., all 3 Snow cards
 * receive 3 distinct colors, making both Card-Jitsu win conditions achievable).
 */
export function assignCardJitsuColors<T extends { id: string; element: string }>(
  cards: T[],
): Map<string, CardJitsuColor> {
  const byElement: Record<CardJitsuElement, T[]> = {
    fire: [],
    water: [],
    snow: [],
  };
  for (const card of cards) {
    const el: CardJitsuElement =
      card.element === 'fire' || card.element === 'snow' || card.element === 'water'
        ? card.element
        : 'water';
    byElement[el].push(card);
  }
  const result = new Map<string, CardJitsuColor>();
  // Offset starting color per element so elements feel visually rich and distinct
  const elementOffsets: Record<CardJitsuElement, number> = {
    fire: 0, // red, blue, yellow, green, orange, purple
    water: 1, // blue, yellow, green, orange, purple, red
    snow: 3, // green, orange, purple, red, blue, yellow
  };
  for (const el of ['fire', 'water', 'snow'] as CardJitsuElement[]) {
    const sorted = [...byElement[el]].sort((a, b) => a.id.localeCompare(b.id, 'en'));
    const offset = elementOffsets[el];
    sorted.forEach((c, idx) => {
      result.set(c.id, CARD_JITSU_COLOR_ORDER[(idx + offset) % CARD_JITSU_COLOR_ORDER.length]);
    });
  }
  return result;
}

export function fallbackCardColor(cardId: string): CardJitsuColor {
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) >>> 0;
  }
  return CARD_JITSU_COLOR_ORDER[hash % CARD_JITSU_COLOR_ORDER.length];
}

export function resolveCardJitsuRound(
  cardA: { element: CardJitsuElement; power: number },
  cardB: { element: CardJitsuElement; power: number },
): { winnerSide: 'a' | 'b' | 'draw'; reason: string } {
  if (cardA.element !== cardB.element) {
    if (ELEMENT_BEATS_MAP[cardA.element] === cardB.element) {
      return {
        winnerSide: 'a',
        reason: `${ELEMENT_NAMES_HE[cardA.element]} מנצח ${ELEMENT_NAMES_HE[cardB.element]}`,
      };
    }
    return {
      winnerSide: 'b',
      reason: `${ELEMENT_NAMES_HE[cardB.element]} מנצח ${ELEMENT_NAMES_HE[cardA.element]}`,
    };
  }
  if (cardA.power !== cardB.power) {
    return {
      winnerSide: cardA.power > cardB.power ? 'a' : 'b',
      reason: `אותו יסוד (${ELEMENT_NAMES_HE[cardA.element]}) · חוזק ${Math.max(cardA.power, cardB.power)} מול ${Math.min(cardA.power, cardB.power)}`,
    };
  }
  return {
    winnerSide: 'draw',
    reason: `תיקו ב${ELEMENT_NAMES_HE[cardA.element]} (חוזק ${cardA.power})`,
  };
}

export interface CardJitsuWinResult {
  won: boolean;
  condition: CardJitsuWinCondition | null;
  winningCards: CardJitsuWonCard[];
}

/**
 * Checks BOTH authentic Club Penguin Card-Jitsu victory conditions:
 * 1) Three different elements (fire, water, snow), each of a DIFFERENT color.
 * 2) Three cards of the SAME element, each of a DIFFERENT color.
 */
export function checkCardJitsuWin(wonCards: CardJitsuWonCard[]): CardJitsuWinResult {
  const byEl: Record<CardJitsuElement, CardJitsuWonCard[]> = {
    fire: [],
    water: [],
    snow: [],
  };
  for (const wc of wonCards) {
    byEl[wc.element].push(wc);
  }

  // Condition 2: 3 same-element cards of 3 distinct colors
  for (const el of ['fire', 'water', 'snow'] as CardJitsuElement[]) {
    const distinctColorCards: CardJitsuWonCard[] = [];
    const seenColors = new Set<CardJitsuColor>();
    for (const c of byEl[el]) {
      if (!seenColors.has(c.color)) {
        seenColors.add(c.color);
        distinctColorCards.push(c);
        if (distinctColorCards.length === 3) {
          return {
            won: true,
            condition: 'same_element',
            winningCards: distinctColorCards,
          };
        }
      }
    }
  }

  // Condition 1: 1 Fire + 1 Water + 1 Snow of 3 distinct colors
  for (const f of byEl.fire) {
    for (const w of byEl.water) {
      if (w.color === f.color) continue;
      for (const s of byEl.snow) {
        if (s.color !== f.color && s.color !== w.color) {
          return {
            won: true,
            condition: 'three_elements',
            winningCards: [f, w, s],
          };
        }
      }
    }
  }

  return { won: false, condition: null, winningCards: [] };
}

/**
 * Returns which elements can immediately win a match if won with a valid color.
 * Used by AI / Sensei strategy and subtle UI readiness highlights.
 */
export function findWinningElementThreats(
  wonCards: CardJitsuWonCard[],
): Array<{ element: CardJitsuElement; forbiddenColors: CardJitsuColor[]; condition: CardJitsuWinCondition }> {
  const threats: Array<{
    element: CardJitsuElement;
    forbiddenColors: CardJitsuColor[];
    condition: CardJitsuWinCondition;
  }> = [];

  const byEl: Record<CardJitsuElement, Set<CardJitsuColor>> = {
    fire: new Set(),
    water: new Set(),
    snow: new Set(),
  };
  for (const c of wonCards) {
    byEl[c.element].add(c.color);
  }

  for (const el of ['fire', 'water', 'snow'] as CardJitsuElement[]) {
    if (byEl[el].size >= 2) {
      threats.push({
        element: el,
        forbiddenColors: Array.from(byEl[el]),
        condition: 'same_element',
      });
    }
  }

  const els: CardJitsuElement[] = ['fire', 'water', 'snow'];
  for (const missing of els) {
    const [e1, e2] = els.filter((e) => e !== missing);
    for (const c1 of byEl[e1]) {
      for (const c2 of byEl[e2]) {
        if (c1 !== c2) {
          threats.push({
            element: missing,
            forbiddenColors: [c1, c2],
            condition: 'three_elements',
          });
        }
      }
    }
  }

  return threats;
}

export function cardWouldWinMatch(wonCards: CardJitsuWonCard[], candidate: CardJitsuWonCard): boolean {
  return checkCardJitsuWin([...wonCards, candidate]).won;
}

/**
 * Classic Club Penguin Card-Jitsu Belt System
 * Cumulative total win milestones: 5, 13, 21, 30, 40, 52, 64, 76, 88
 * Represented as Belt XP Points (5 pts per win, 2 pts per draw, 1 pt consolation per loss):
 *   White: 25  | Yellow: 65  | Orange: 105 | Green: 150 | Blue: 200
 *   Red: 260   | Purple: 320 | Brown: 380  | Black: 440
 */
export interface CardJitsuBeltDef {
  id: CardJitsuBeltId;
  order: number;
  label: string;
  shortLabel: string;
  requiredWins: number;
  requiredPoints: number;
  colorHex: string;
  accentHex: string;
  knotHex: string;
  textHex: string;
  description: string;
}

export const CARD_JITSU_BELTS: CardJitsuBeltDef[] = [
  {
    id: 'none',
    order: 0,
    label: 'חניך חדש',
    shortLabel: 'חניך',
    requiredWins: 0,
    requiredPoints: 0,
    colorHex: '#64748B',
    accentHex: '#94A3B8',
    knotHex: '#475569',
    textHex: '#F8FAFC',
    description: 'ראשית הדרך בדוג׳ו. נצח בקרבות כדי לזכות בחגורה הלבנה!',
  },
  {
    id: 'white',
    order: 1,
    label: 'חגורה לבנה',
    shortLabel: 'לבנה',
    requiredWins: 5,
    requiredPoints: 25,
    colorHex: '#F8FAFC',
    accentHex: '#CBD5E1',
    knotHex: '#E2E8F0',
    textHex: '#0F172A',
    description: 'צעד ראשון בדרך הלוחם — למדת את יסודות האש, המים והשלג.',
  },
  {
    id: 'yellow',
    order: 2,
    label: 'חגורה צהובה',
    shortLabel: 'צהובה',
    requiredWins: 13,
    requiredPoints: 65,
    colorHex: '#FACC15',
    accentHex: '#FEF08A',
    knotHex: '#CA8A04',
    textHex: '#1C1917',
    description: 'אור השחר מאיר את תבונתך. התחלת לקרוא את מהלכי היריב.',
  },
  {
    id: 'orange',
    order: 3,
    label: 'חגורה כתומה',
    shortLabel: 'כתומה',
    requiredWins: 21,
    requiredPoints: 105,
    colorHex: '#F97316',
    accentHex: '#FDBA74',
    knotHex: '#C2410C',
    textHex: '#FFFFFF',
    description: 'ניצוץ הלהבה בוער בך. המהלכים שלך חדים ומהירים.',
  },
  {
    id: 'green',
    order: 4,
    label: 'חגורה ירוקה',
    shortLabel: 'ירוקה',
    requiredWins: 30,
    requiredPoints: 150,
    colorHex: '#22C55E',
    accentHex: '#86EFAC',
    knotHex: '#15803D',
    textHex: '#FFFFFF',
    description: 'יציב כצמחי הבמבוק, יודע מתי לתקוף ומתי להמתין.',
  },
  {
    id: 'blue',
    order: 5,
    label: 'חגורה כחולה',
    shortLabel: 'כחולה',
    requiredWins: 40,
    requiredPoints: 200,
    colorHex: '#2563EB',
    accentHex: '#93C5FD',
    knotHex: '#1D4ED8',
    textHex: '#FFFFFF',
    description: 'זורם כזרמי האוקיינוס — מתאים את עצמך לכל יריב.',
  },
  {
    id: 'red',
    order: 6,
    label: 'חגורה אדומה',
    shortLabel: 'אדומה',
    requiredWins: 52,
    requiredPoints: 260,
    colorHex: '#DC2626',
    accentHex: '#FCA5A5',
    knotHex: '#991B1B',
    textHex: '#FFFFFF',
    description: 'עוצמת הלוחם בשיאה. רק מנוסים מעיזים להתייצב מולך.',
  },
  {
    id: 'purple',
    order: 7,
    label: 'חגורה סגולה',
    shortLabel: 'סגולה',
    requiredWins: 64,
    requiredPoints: 320,
    colorHex: '#9333EA',
    accentHex: '#D8B4FE',
    knotHex: '#6B21A8',
    textHex: '#FFFFFF',
    description: 'שליטה עמוקה בצבעים וביסודות — הסוד של הנינג׳ות נחשף.',
  },
  {
    id: 'brown',
    order: 8,
    label: 'חגורה חומה',
    shortLabel: 'חומה',
    requiredWins: 76,
    requiredPoints: 380,
    colorHex: '#78350F',
    accentHex: '#D97706',
    knotHex: '#451A03',
    textHex: '#FEF3C7',
    description: 'ממש לפני הפסגה! עוד צעד אחד אל החגורה השחורה.',
  },
  {
    id: 'black',
    order: 9,
    label: 'חגורה שחורה',
    shortLabel: 'שחורה',
    requiredWins: 88,
    requiredPoints: 440,
    colorHex: '#0F172A',
    accentHex: '#F59E0B',
    knotHex: '#1E293B',
    textHex: '#FEF3C7',
    description: 'אלוף הדוג׳ו! כעת תוכל לאתגר את סנסיי טאקשי שינג׳ירו להב השלישי!',
  },
];

export const BELT_MAP: Record<CardJitsuBeltId, CardJitsuBeltDef> = Object.fromEntries(
  CARD_JITSU_BELTS.map((b) => [b.id, b]),
) as Record<CardJitsuBeltId, CardJitsuBeltDef>;

export const BELT_POINTS_REWARD = {
  multiplayerWin: 5,
  multiplayerDraw: 2,
  multiplayerLoss: 1,
  practiceEasyWin: 3,
  practiceMediumWin: 4,
  practiceHardWin: 5,
  practiceDraw: 1,
  practiceLoss: 1,
} as const;

export function getBeltForPoints(points: number): {
  current: CardJitsuBeltDef;
  next: CardJitsuBeltDef | null;
  progressPct: number;
  pointsInTier: number;
  pointsNeededForTier: number;
} {
  const safePts = Math.max(0, Math.floor(points));
  let current = CARD_JITSU_BELTS[0];
  for (const belt of CARD_JITSU_BELTS) {
    if (safePts >= belt.requiredPoints) {
      current = belt;
    } else {
      break;
    }
  }
  const next = CARD_JITSU_BELTS[current.order + 1] ?? null;
  if (!next) {
    return {
      current,
      next: null,
      progressPct: 100,
      pointsInTier: safePts - current.requiredPoints,
      pointsNeededForTier: 0,
    };
  }
  const tierSpan = Math.max(1, next.requiredPoints - current.requiredPoints);
  const inTier = Math.max(0, safePts - current.requiredPoints);
  return {
    current,
    next,
    progressPct: Math.min(100, Math.round((inTier / tierSpan) * 100)),
    pointsInTier: inTier,
    pointsNeededForTier: tierSpan,
  };
}

export interface CardJitsuBotPersona {
  difficulty: CardJitsuDifficulty;
  name: string;
  title: string;
  beltId: CardJitsuBeltId;
  description: string;
  avatarSpecies: string;
  avatarColor: string;
  avatarHat: string;
  avatarOutfit: string;
  avatarEyes: string;
  avatarExpression: string;
  avatarAccessory: string;
  coinRewardWin: number;
  beltPointsWin: number;
}

export const CARD_JITSU_BOTS: Record<CardJitsuDifficulty, CardJitsuBotPersona> = {
  easy: {
    difficulty: 'easy',
    name: 'רובו-חניך קלי',
    title: 'יריב מחשב · רמה קלה',
    beltId: 'white',
    description: 'מתאים לאימון ראשוני וללימוד יסודות האש, המים והשלג.',
    avatarSpecies: 'species_fluff',
    avatarColor: 'color_sky',
    avatarHat: 'hat_beanie',
    avatarOutfit: 'outfit_gi_snow',
    avatarEyes: 'eyes_happy',
    avatarExpression: 'expr_smile',
    avatarAccessory: 'acc_none',
    coinRewardWin: 25,
    beltPointsWin: BELT_POINTS_REWARD.practiceEasyWin,
  },
  medium: {
    difficulty: 'medium',
    name: 'לוחם-מחשב קאי',
    title: 'יריב מחשב · רמה בינונית',
    beltId: 'blue',
    description: 'קורא את הקלפים שניצחת ומנסה לחסום לך שלישייה מנצחת.',
    avatarSpecies: 'species_aqua',
    avatarColor: 'color_crystal',
    avatarHat: 'hat_dojo',
    avatarOutfit: 'outfit_gi_snow',
    avatarEyes: 'eyes_cool',
    avatarExpression: 'expr_smirk',
    avatarAccessory: 'acc_none',
    coinRewardWin: 40,
    beltPointsWin: BELT_POINTS_REWARD.practiceMediumWin,
  },
  hard: {
    difficulty: 'hard',
    name: 'אלוף-מחשב טארו',
    title: 'יריב מחשב · רמה קשה',
    beltId: 'red',
    description: 'משחק בצורה מחושבת, מנצל חוזקים ומתכנן שילובי צבעים.',
    avatarSpecies: 'species_horned',
    avatarColor: 'color_ember',
    avatarHat: 'hat_dojo',
    avatarOutfit: 'outfit_lava_armor',
    avatarEyes: 'eyes_fierce',
    avatarExpression: 'expr_smirk',
    avatarAccessory: 'acc_orb',
    coinRewardWin: 60,
    beltPointsWin: BELT_POINTS_REWARD.practiceHardWin,
  },
};

export interface DojoMatDef {
  id: 'mat_1' | 'mat_2' | 'mat_3';
  label: string;
  subtitle: string;
  x: number;
  y: number;
  accent: string;
}

/** Positioned directly over the 3 woven tatami mats in dojo_classic_hall */
export const DOJO_BATTLE_MATS: DojoMatDef[] = [
  {
    id: 'mat_1',
    label: 'מחצלת 1',
    subtitle: 'דו-קרב מהיר',
    x: 34,
    y: 72,
    accent: '#0EA5E9',
  },
  {
    id: 'mat_2',
    label: 'מחצלת 2',
    subtitle: 'קרב דוג׳ו',
    x: 56,
    y: 76,
    accent: '#EA580C',
  },
  {
    id: 'mat_3',
    label: 'מחצלת 3',
    subtitle: 'קרב דירוג',
    x: 77,
    y: 80,
    accent: '#A855F7',
  },
];

export interface DojoAchievementDef {
  id: string;
  title: string;
  description: string;
  icon: 'scroll' | 'flame' | 'water' | 'snow' | 'belt' | 'swords' | 'crown' | 'ninja';
  accent: string;
}

export const DOJO_ACHIEVEMENTS: DojoAchievementDef[] = [
  {
    id: 'cj_tutorial',
    title: 'תלמיד ממושמע',
    description: 'השלם את ההדרכה אצל סנסיי טאקשי שינג׳ירו להב השלישי',
    icon: 'scroll',
    accent: '#D97706',
  },
  {
    id: 'cj_first_win',
    title: 'הניצחון הראשון',
    description: 'נצח את קרב ה-Card-Jitsu הראשון שלך',
    icon: 'swords',
    accent: '#0EA5E9',
  },
  {
    id: 'cj_three_elements',
    title: 'שליט שלושת היסודות',
    description: 'נצח עם אש, מים ושלג בשלושה צבעים שונים',
    icon: 'flame',
    accent: '#EA580C',
  },
  {
    id: 'cj_same_element',
    title: 'מאסטר היסוד היחיד',
    description: 'נצח עם 3 קלפים מאותו יסוד בשלושה צבעים שונים',
    icon: 'water',
    accent: '#2563EB',
  },
  {
    id: 'cj_white_belt',
    title: 'חגורה לבנה',
    description: 'השג את החגורה הראשונה בדוג׳ו',
    icon: 'belt',
    accent: '#CBD5E1',
  },
  {
    id: 'cj_blue_belt',
    title: 'חגורה כחולה',
    description: 'טפס אל אמצע דרך הנינג׳ה',
    icon: 'snow',
    accent: '#2563EB',
  },
  {
    id: 'cj_black_belt',
    title: 'חגורה שחורה',
    description: 'הגע לחגורה השחורה ופתח את אתגר המאסטר',
    icon: 'crown',
    accent: '#F59E0B',
  },
  {
    id: 'cj_ninja_master',
    title: 'נינג׳ת הדוג׳ו',
    description: 'הבס את סנסיי טאקשי שינג׳ירו להב השלישי וקבל את מסכת הנינג׳ה',
    icon: 'ninja',
    accent: '#A855F7',
  },
];

export const SENSEI_NAME = "סנסיי טאקשי שינג'ירו להב השלישי";
export const SENSEI_SHORT_NAME = 'סנסיי טאקשי';
export const SENSEI_IMAGE_SRC = '/assets/aistudio/image_c5564fef.png';
export const NINJA_MASK_ITEM_ID = 'hat_ninja_mask';

export interface DojoProgressData {
  userId: string;
  beltId: CardJitsuBeltId;
  beltPoints: number;
  dojoWins: number;
  dojoLosses: number;
  dojoDraws: number;
  practiceWins: number;
  practiceLosses: number;
  practiceDraws: number;
  senseiAttempts: number;
  senseiWins: number;
  senseiProgress: number;
  isNinja: boolean;
  tutorialCompleted: boolean;
  ninjaMaskUnlocked: boolean;
  achievements: string[];
  bestStreak: number;
  currentStreak: number;
  updatedAt: number;
}

export interface DojoMatPresence {
  matId: 'mat_1' | 'mat_2' | 'mat_3';
  label: string;
  waitingUid: string | null;
  waitingUsername: string | null;
  waitingBeltId: CardJitsuBeltId | null;
  waitingAvatarSpecies?: string;
  waitingAvatarColor?: string;
  waitingAvatarHat?: string;
  waitingAvatarOutfit?: string;
  waitingSince?: number | null;
}

export interface CardJitsuRoundRecord {
  round: number;
  myCard: CardJitsuCardRef;
  oppCard: CardJitsuCardRef;
  winner: 'me' | 'opp' | 'draw';
  reason: string;
  winningCondition?: CardJitsuWinCondition | null;
  winningCards?: CardJitsuWonCard[];
}

export interface CardJitsuSettlement {
  winnerUid: string | null;
  didWin: boolean;
  isDraw: boolean;
  forfeitByUid?: string | null;
  winCondition: CardJitsuWinCondition | null;
  winningCards: CardJitsuWonCard[];
  coinsEarned: number;
  xpEarned: number;
  beltPointsEarned: number;
  ratingDelta: number;
  newRating: number;
  newLevel: number;
  leveledUp: boolean;
  levelUpBonusCoins: number;
  previousBeltId: CardJitsuBeltId;
  newBeltId: CardJitsuBeltId;
  beltPromoted: boolean;
  ninjaUnlocked: boolean;
  newAchievements: string[];
  senseiAttemptNumber?: number;
  senseiDefeated?: boolean;
  dojoProgress: DojoProgressData;
}

export interface CardJitsuMatchSnapshot {
  battleId: string;
  mode: CardJitsuMatchMode;
  difficulty?: CardJitsuDifficulty;
  status: 'selecting' | 'revealing' | 'finished';
  round: number;
  turnDeadlineMs: number;
  myHand: CardJitsuCardRef[];
  deckRemaining: number;
  mySelectedCardId: string | null;
  oppLockedIn: boolean;
  myWonCards: CardJitsuWonCard[];
  oppWonCards: CardJitsuWonCard[];
  opponentConnected: boolean;
  isBotOpponent: boolean;
  isSenseiOpponent: boolean;
  me: {
    uid: string;
    username: string;
    level: number;
    rating: number;
    beltId: CardJitsuBeltId;
    isNinja: boolean;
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
  };
  opponent: {
    uid: string;
    username: string;
    title?: string;
    level: number;
    rating: number;
    beltId: CardJitsuBeltId;
    isNinja: boolean;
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
    imageSrc?: string;
  };
  lastRound: CardJitsuRoundRecord | null;
  history: CardJitsuRoundRecord[];
  settlement: CardJitsuSettlement | null;
}

export function createEmptyDojoProgress(userId: string): DojoProgressData {
  return {
    userId,
    beltId: 'none',
    beltPoints: 0,
    dojoWins: 0,
    dojoLosses: 0,
    dojoDraws: 0,
    practiceWins: 0,
    practiceLosses: 0,
    practiceDraws: 0,
    senseiAttempts: 0,
    senseiWins: 0,
    senseiProgress: 0,
    isNinja: false,
    tutorialCompleted: false,
    ninjaMaskUnlocked: false,
    achievements: [],
    bestStreak: 0,
    currentStreak: 0,
    updatedAt: 0,
  };
}
