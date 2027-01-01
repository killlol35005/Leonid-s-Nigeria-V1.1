import type { CatalogCard, CatalogPack } from '../types';
import {
  SEED_DAILY_REWARDS,
  SEED_PACKS,
} from '../../server/defaultCatalogData';

export const DAILY_REWARD_AMOUNTS: number[] = [...SEED_DAILY_REWARDS];

export const HERO_ARENA_IMAGE = '/src/assets/images/gamezone_hero_arena_1798305989912.jpg';
export const BATTLE_ARENA_IMAGE = '/src/assets/images/snowy_card_dojo_arena_1798313073412.jpg';

export const CARD_IMAGES = {
  cyberDragon: '/src/assets/images/card_cyber_dragon_1798305991625.jpg',
  neonPhoenix: '/src/assets/images/card_neon_phoenix_1798305992333.jpg',
} as const;

export const DEFAULT_CARDS: CatalogCard[] = [];
export const DEFAULT_PACKS: CatalogPack[] = SEED_PACKS as CatalogPack[];
