import {
  BOMB_IT_COLS,
  BOMB_IT_ROWS,
  type BombItMapId,
  type BombItPowerUpKind,
  type BombItTile,
} from './types';

export interface BombItMapTheme {
  id: BombItMapId;
  name: string;
  subtitle: string;
  borderOuter: string;
  borderInner: string;
  floorA: string;
  floorB: string;
  floorAccent: string;
  solidTop: string;
  solidSide: string;
  solidEdge: string;
  solidHighlight: string;
  crateTop: string;
  crateSide: string;
  crateAccent: string;
  crateOutline: string;
  ambientGlow: string;
  /** Crate placement probability on eligible non-spawn tiles (0..1) */
  crateDensity: number;
  /** Pattern characters: '#' solid, '.' floor (candidate for crate), ' ' always open walkway */
  layout: string[];
}

// All 5 maps are EXACTLY 13 cols x 11 rows, symmetrical, fair, and structurally distinct!
export const BOMB_IT_MAPS: Record<BombItMapId, BombItMapTheme> = {
  excavation_ruins: {
    id: 'excavation_ruins',
    name: 'חורבות החפירות',
    subtitle: 'עמודי אבן חול וארגזי עץ עתיקים',
    borderOuter: '#4A2B15',
    borderInner: '#7B4922',
    floorA: '#E8C58E',
    floorB: '#DFB67A',
    floorAccent: '#C99B5B',
    solidTop: '#9A6F46',
    solidSide: '#6B4726',
    solidEdge: '#3D2411',
    solidHighlight: '#C99D6B',
    crateTop: '#C8803B',
    crateSide: '#8C4E1B',
    crateAccent: '#F3C178',
    crateOutline: '#4A2508',
    ambientGlow: 'rgba(251,191,36,0.22)',
    crateDensity: 0.72,
    layout: [
      '#############',
      '#... . . ...#',
      '#.#.#.#.#.#.#',
      '#..  ...  ..#',
      '#.#. # # .#.#',
      '#...  .  ...#',
      '#.#. # # .#.#',
      '#..  ...  ..#',
      '#.#.#.#.#.#.#',
      '#... . . ...#',
      '#############',
    ],
  },

  crystal_vault: {
    id: 'crystal_vault',
    name: 'כספת הקריסטל',
    subtitle: 'מעברים צרים סביב מבצר קריסטלים נוצץ',
    borderOuter: '#172554',
    borderInner: '#1E40AF',
    floorA: '#C7E6FF',
    floorB: '#B0DAFF',
    floorAccent: '#7CC0FA',
    solidTop: '#4F46E5',
    solidSide: '#312E81',
    solidEdge: '#1E1B4B',
    solidHighlight: '#A5B4FC',
    crateTop: '#06B6D4',
    crateSide: '#0E7490',
    crateAccent: '#A5F3FC',
    crateOutline: '#083344',
    ambientGlow: 'rgba(56,189,248,0.28)',
    crateDensity: 0.70,
    layout: [
      '#############',
      '#....   ....#',
      '#.#  .#.  #.#',
      '#.. .# #. ..#',
      '#  # ... #  #',
      '#..  . .  ..#',
      '#  # ... #  #',
      '#.. .# #. ..#',
      '#.#  .#.  #.#',
      '#....   ....#',
      '#############',
    ],
  },

  jungle_courtyard: {
    id: 'jungle_courtyard',
    name: 'חצר הג׳ונגל',
    subtitle: 'זירה קלאסית עם שדרה מרכזית פתוחה',
    borderOuter: '#14532D',
    borderInner: '#166534',
    floorA: '#C9E796',
    floorB: '#B6DB7B',
    floorAccent: '#94C452',
    solidTop: '#6B7280',
    solidSide: '#374151',
    solidEdge: '#1F2937',
    solidHighlight: '#D1D5DB',
    crateTop: '#B45309',
    crateSide: '#78350F',
    crateAccent: '#FCD34D',
    crateOutline: '#451A03',
    ambientGlow: 'rgba(134,239,172,0.25)',
    crateDensity: 0.76,
    layout: [
      '#############',
      '#...........#',
      '#.#.#...#.#.#',
      '#...........#',
      '#.#.  #  .#.#',
      '#...     ...#',
      '#.#.  #  .#.#',
      '#...........#',
      '#.#.#...#.#.#',
      '#...........#',
      '#############',
    ],
  },

  lava_forge: {
    id: 'lava_forge',
    name: 'כור הלבה',
    subtitle: 'מבצרי ברזל ומסדרונות לבעיטת פצצות',
    borderOuter: '#450A0A',
    borderInner: '#991B1B',
    floorA: '#57464A',
    floorB: '#4A3A3E',
    floorAccent: '#EA580C',
    solidTop: '#334155',
    solidSide: '#1E293B',
    solidEdge: '#0F172A',
    solidHighlight: '#94A3B8',
    crateTop: '#EA580C',
    crateSide: '#9A3412',
    crateAccent: '#FDE047',
    crateOutline: '#431407',
    ambientGlow: 'rgba(249,115,22,0.28)',
    crateDensity: 0.68,
    layout: [
      '#############',
      '#...  .  ...#',
      '#.## ... ##.#',
      '#..  #.#  ..#',
      '#.. ..... ..#',
      '#... .#. ...#',
      '#.. ..... ..#',
      '#..  #.#  ..#',
      '#.## ... ##.#',
      '#...  .  ...#',
      '#############',
    ],
  },

  neon_bazaar: {
    id: 'neon_bazaar',
    name: 'השוק הססגוני',
    subtitle: 'ארבע חצרות עם שדרות רחבות לאגרופים ובעיטות',
    borderOuter: '#4C1D95',
    borderInner: '#7E22CE',
    floorA: '#FDE6C4',
    floorB: '#F8D4A4',
    floorAccent: '#EAB308',
    solidTop: '#BE185D',
    solidSide: '#831843',
    solidEdge: '#500724',
    solidHighlight: '#F9A8D4',
    crateTop: '#F59E0B',
    crateSide: '#B45309',
    crateAccent: '#FEF08A',
    crateOutline: '#78350F',
    ambientGlow: 'rgba(232,121,249,0.24)',
    crateDensity: 0.66,
    layout: [
      '#############',
      '#...     ...#',
      '#..#.   .#..#',
      '#.#.. # ..#.#',
      '#   .. ..   #',
      '#   # . #   #',
      '#   .. ..   #',
      '#.#.. # ..#.#',
      '#..#.   .#..#',
      '#...     ...#',
      '#############',
    ],
  },
};

export const BOMB_IT_MAP_IDS: BombItMapId[] = [
  'excavation_ruins',
  'crystal_vault',
  'jungle_courtyard',
  'lava_forge',
  'neon_bazaar',
];

/** Fair symmetrical 4 corner spawns */
export const BOMB_IT_SPAWNS: ReadonlyArray<{ col: number; row: number; facing: 'left' | 'right' }> = [
  { col: 1, row: 1, facing: 'right' },
  { col: BOMB_IT_COLS - 2, row: 1, facing: 'left' },
  { col: 1, row: BOMB_IT_ROWS - 2, facing: 'right' },
  { col: BOMB_IT_COLS - 2, row: BOMB_IT_ROWS - 2, facing: 'left' },
];

/** Guaranteed clear L-shaped escape tiles around every player spawn so nobody can ever be trapped */
export function isSpawnSafeTile(col: number, row: number): boolean {
  for (const s of BOMB_IT_SPAWNS) {
    const manhattan = Math.abs(col - s.col) + Math.abs(row - s.row);
    if (manhattan <= 1) return true;
  }
  return false;
}

export function pickRandomMapId(): BombItMapId {
  return BOMB_IT_MAP_IDS[Math.floor(Math.random() * BOMB_IT_MAP_IDS.length)];
}

/** Deterministic-safe seeded or Math.random grid generator with guaranteed fair spawns & hidden power-ups */
export function buildMapGrid(
  mapId: BombItMapId,
  rand: () => number = Math.random,
): { grid: BombItTile[][]; hiddenPowerUps: Record<string, BombItPowerUpKind> } {
  const theme = BOMB_IT_MAPS[mapId] || BOMB_IT_MAPS.excavation_ruins;
  const grid: BombItTile[][] = [];
  const cratePositions: Array<{ col: number; row: number }> = [];

  for (let row = 0; row < BOMB_IT_ROWS; row += 1) {
    const rowArr: BombItTile[] = [];
    const layoutLine = theme.layout[row] || '#'.repeat(BOMB_IT_COLS);
    for (let col = 0; col < BOMB_IT_COLS; col += 1) {
      const ch = layoutLine[col] ?? '#';
      if (row === 0 || row === BOMB_IT_ROWS - 1 || col === 0 || col === BOMB_IT_COLS - 1) {
        rowArr.push('solid');
        continue;
      }
      if (isSpawnSafeTile(col, row)) {
        rowArr.push('floor');
        continue;
      }
      if (ch === '#') {
        rowArr.push('solid');
      } else if (ch === '.') {
        if (rand() < theme.crateDensity) {
          rowArr.push('crate');
          cratePositions.push({ col, row });
        } else {
          rowArr.push('floor');
        }
      } else {
        // ' ' open walkway with small chance of a crate to keep arenas lively yet navigable
        if (rand() < theme.crateDensity * 0.25) {
          rowArr.push('crate');
          cratePositions.push({ col, row });
        } else {
          rowArr.push('floor');
        }
      }
    }
    grid.push(rowArr);
  }

  // Shuffle crate positions and hide a rich, balanced mix of all 5 classic power-ups
  for (let i = cratePositions.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = cratePositions[i];
    cratePositions[i] = cratePositions[j];
    cratePositions[j] = tmp;
  }

  const hiddenPowerUps: Record<string, BombItPowerUpKind> = {};
  // Interleaved weighted pool: extra-bomb ('bombs') remains #1 highest priority (~33% — 2.5x any other item!)
  // while guaranteeing ALL 9 Bomb It 6 upgrades & special weapons drop even on smaller maps!
  const pool: BombItPowerUpKind[] = [
    'bombs', 'range', 'megahammer',
    'bombs', 'speed', 'shield',
    'bombs', 'kick', 'lightning',
    'bombs', 'heart', 'range',
    'bombs', 'punch', 'shield',
    'bombs', 'speed', 'megahammer',
    'bombs', 'range', 'lightning',
    'bombs', 'heart', 'kick',
    'bombs', 'speed', 'shield',
    'bombs', 'punch', 'range',
  ];
  const targetCount = Math.min(cratePositions.length, Math.max(20, Math.round(cratePositions.length * 0.54)));
  for (let i = 0; i < targetCount; i += 1) {
    const pos = cratePositions[i];
    const kind = pool[i % pool.length];
    hiddenPowerUps[`${pos.col},${pos.row}`] = kind;
  }

  return { grid, hiddenPowerUps };
}
