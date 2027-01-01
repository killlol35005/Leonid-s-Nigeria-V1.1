import type { ArenaFighterDef, FighterDifficulty, FightingStyle } from './types';

/**
 * Registry of all ORIGINAL uploaded fighters for "אלוף הזירה".
 *
 * Adding a new hero or opponent in the future only requires adding a single entry here
 * pointing to the uploaded PNG asset in /public/assets/aistudio/...
 * No generic or invented characters are used.
 */
export const ARENA_FIGHTERS: ReadonlyArray<ArenaFighterDef> = [
  {
    id: 'fighter_scar_gladiator',
    name: 'גלדיאטור חציליוס האיום',
    title: 'לוחם הזירה הראשי',
    spriteUrl: '/assets/aistudio/image_b1bf4f80.png',
    aspectRatio: 960 / 1050,
    heightScale: 1.04,
    naturalFacing: 'left',
    maxHp: 220,
    speed: 375,
    weight: 1.02,
    airJumps: 2,
    attackPower: 14,
    specialPower: 28,
    defenseMult: 0.96,
    style: 'balanced',
    difficulty: 'medium',
    specialName: 'גל הברק הסגול',
    specialTheme: 'royal_surge',
    accentColor: '#A855F7',
    glowColor: 'rgba(168, 85, 247, 0.72)',
  },
  {
    id: 'fighter_young_gladiator',
    name: 'הגלדיאטור פופ מאן',
    title: 'מהיר וחד',
    spriteUrl: '/assets/aistudio/image_d2eab959.png',
    aspectRatio: 960 / 1050,
    heightScale: 0.97,
    naturalFacing: 'front',
    maxHp: 195,
    speed: 420,
    weight: 0.92,
    airJumps: 2,
    attackPower: 12,
    specialPower: 25,
    defenseMult: 1.0,
    style: 'rusher',
    difficulty: 'easy',
    specialName: 'חיתוך השמש',
    specialTheme: 'solar_slash',
    accentColor: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.74)',
  },
  {
    id: 'fighter_crimson_champion',
    name: 'גבאיוס גלדיאטור האופל',
    title: 'תוקף מדויק',
    spriteUrl: '/assets/aistudio/image_1d24dd3b.png',
    aspectRatio: 960 / 1050,
    heightScale: 1.02,
    naturalFacing: 'left',
    maxHp: 230,
    speed: 365,
    weight: 1.08,
    airJumps: 2,
    attackPower: 15,
    specialPower: 30,
    defenseMult: 0.94,
    style: 'striker',
    difficulty: 'hard',
    specialName: 'זעם הלהבה',
    specialTheme: 'crimson_fury',
    accentColor: '#EF4444',
    glowColor: 'rgba(239, 68, 68, 0.74)',
  },
  {
    id: 'fighter_el_primo',
    name: 'אל פרימוווווו',
    title: 'ענק הזירה',
    spriteUrl: '/assets/aistudio/image_302262bb.png',
    aspectRatio: 1199 / 1312,
    heightScale: 1.08,
    naturalFacing: 'front',
    maxHp: 265,
    speed: 330,
    weight: 1.24,
    airJumps: 2,
    attackPower: 17,
    specialPower: 34,
    defenseMult: 0.88,
    style: 'tank',
    difficulty: 'champion',
    specialName: 'זינוק הכוכב הכחול',
    specialTheme: 'lucha_meteor',
    accentColor: '#3B82F6',
    glowColor: 'rgba(59, 130, 246, 0.8)',
  },
];

export const ARENA_FIGHTER_MAP: Record<string, ArenaFighterDef> = Object.fromEntries(
  ARENA_FIGHTERS.map((f) => [f.id, f]),
);

export const DIFFICULTY_LABELS: Record<FighterDifficulty, string> = {
  easy: 'קל',
  medium: 'בינוני',
  hard: 'קשה',
  champion: 'אלוף',
};

export const STYLE_LABELS: Record<FightingStyle, string> = {
  balanced: 'מאוזן',
  rusher: 'מהיר ותוקפני',
  striker: 'מכה מדויקת',
  tank: 'עוצמתי וקשיח',
};

export function getFighterById(id: string): ArenaFighterDef {
  return ARENA_FIGHTER_MAP[id] || ARENA_FIGHTERS[0];
}
