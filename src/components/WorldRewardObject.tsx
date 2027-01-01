import { useEffect, useState } from 'react';

export interface WorldRewardBurst {
  spotId?: string;
  target?: string;
  coins?: number;
  xp?: number;
  itemName?: string;
  seq: number;
}

export interface RewardObjectVisualDef {
  src: string;
  alt: string;
  widthPct: number;
  minPx: number;
  maxPx: number;
  anchorY: string; // CSS translateY offset so sprite sits grounded on spot.x/spot.y
  auraColor: string;
  auraSoft: string;
  shadowColor: string;
  badgeBorder: string;
  badgeBg: string;
  badgeText: string;
  idle: 'breathe' | 'float' | 'glow';
  zIndex?: number;
  overrideX?: number;
  overrideY?: number;
}

export const REWARD_OBJECT_VISUALS: Record<string, RewardObjectVisualDef> = {
  // Adventure Island — existing hand-illustrated chest
  island_treasure: {
    src: '/assets/adventure_island/treasure_chest.png',
    alt: 'תיבת אוצר',
    widthPct: 6.6,
    minPx: 54,
    maxPx: 96,
    anchorY: '-68%',
    auraColor: 'rgba(254,240,138,0.58)',
    auraSoft: 'rgba(245,158,11,0.26)',
    shadowColor: 'rgba(62,36,11,0.48)',
    badgeBorder: '#FCD34D',
    badgeBg: 'rgba(42,24,8,0.94)',
    badgeText: '#FEF3C7',
    idle: 'breathe',
  },
  // Warm Café — ornate brass reward bell & cream-gold gift box seated on the counter bar
  cafe_daily: {
    src: '/assets/rewards/cafe_daily.png',
    alt: 'פרס יומי בבית הקפה',
    widthPct: 6.4,
    minPx: 52,
    maxPx: 88,
    anchorY: '-82%',
    auraColor: 'rgba(254,240,138,0.56)',
    auraSoft: 'rgba(217,119,6,0.24)',
    shadowColor: 'rgba(30,14,5,0.45)',
    badgeBorder: '#FCD34D',
    badgeBg: 'rgba(46,24,8,0.95)',
    badgeText: '#FEF3C7',
    idle: 'breathe',
    zIndex: 99,
    overrideX: 50.5,
    overrideY: 64.2,
  },
  // Snow Town Plaza — frosted winter detective clue envelope + magnifying glass
  plaza_secret_detective: {
    src: '/assets/rewards/plaza_secret_detective.png',
    alt: 'רמז קפוא מסתורי',
    widthPct: 6.8,
    minPx: 52,
    maxPx: 92,
    anchorY: '-74%',
    auraColor: 'rgba(165,180,252,0.58)',
    auraSoft: 'rgba(99,102,241,0.26)',
    shadowColor: 'rgba(15,23,42,0.42)',
    badgeBorder: '#A5B4FC',
    badgeBg: 'rgba(22,20,58,0.94)',
    badgeText: '#E0E7FF',
    idle: 'float',
  },
  // Oren's Clothing Boutique — quirky taped cardboard box with glowing eyes
  cloth_secret_box: {
    src: '/assets/rewards/cloth_secret_box.png',
    alt: 'קופסת קרטון חשודה',
    widthPct: 7.4,
    minPx: 58,
    maxPx: 102,
    anchorY: '-86%',
    auraColor: 'rgba(253,224,71,0.46)',
    auraSoft: 'rgba(217,119,6,0.22)',
    shadowColor: 'rgba(44,24,10,0.45)',
    badgeBorder: '#FBBF24',
    badgeBg: 'rgba(48,26,8,0.95)',
    badgeText: '#FEF3C7',
    idle: 'breathe',
  },
  // Ice Kingdom — carved frost-blue ice chest
  ice_chest: {
    src: '/assets/rewards/ice_chest.png',
    alt: 'תיבת הקרח',
    widthPct: 7.2,
    minPx: 58,
    maxPx: 100,
    anchorY: '-80%',
    auraColor: 'rgba(125,211,252,0.6)',
    auraSoft: 'rgba(14,165,233,0.28)',
    shadowColor: 'rgba(12,42,74,0.44)',
    badgeBorder: '#7DD3FC',
    badgeBg: 'rgba(10,32,62,0.94)',
    badgeText: '#E0F2FE',
    idle: 'breathe',
  },
  // Ice Kingdom — mystical aurora hanging lantern
  ice_secret: {
    src: '/assets/rewards/ice_secret.png',
    alt: 'פנס האורורה',
    widthPct: 4.5,
    minPx: 38,
    maxPx: 66,
    anchorY: '-84%',
    auraColor: 'rgba(167,243,208,0.6)',
    auraSoft: 'rgba(139,92,246,0.32)',
    shadowColor: 'rgba(15,32,62,0.38)',
    badgeBorder: '#C4B5FD',
    badgeBg: 'rgba(24,18,62,0.94)',
    badgeText: '#EDE9FE',
    idle: 'float',
  },
  // Monster Forest — mossy hollow tree-trunk chest
  forest_chest: {
    src: '/assets/rewards/forest_chest.png',
    alt: 'שלל היער',
    widthPct: 7.4,
    minPx: 58,
    maxPx: 102,
    anchorY: '-78%',
    auraColor: 'rgba(134,239,172,0.52)',
    auraSoft: 'rgba(22,163,74,0.24)',
    shadowColor: 'rgba(14,34,18,0.5)',
    badgeBorder: '#86EFAC',
    badgeBg: 'rgba(12,40,20,0.94)',
    badgeText: '#DCFCE7',
    idle: 'breathe',
  },
  // Monster Forest — bioluminescent glowing mushrooms
  forest_secret: {
    src: '/assets/rewards/forest_secret.png',
    alt: 'פטריית הזוהר',
    widthPct: 6.6,
    minPx: 52,
    maxPx: 92,
    anchorY: '-82%',
    auraColor: 'rgba(103,232,249,0.58)',
    auraSoft: 'rgba(14,165,233,0.26)',
    shadowColor: 'rgba(12,34,42,0.46)',
    badgeBorder: '#67E8F9',
    badgeBg: 'rgba(8,36,48,0.94)',
    badgeText: '#CFFAFE',
    idle: 'glow',
  },
  // Volcano Island — volcanic obsidian & molten lava treasure cache
  volcano_chest: {
    src: '/assets/rewards/volcano_chest.png',
    alt: 'מטמון הלבה',
    widthPct: 8.0,
    minPx: 62,
    maxPx: 112,
    anchorY: '-78%',
    auraColor: 'rgba(253,186,116,0.62)',
    auraSoft: 'rgba(234,88,12,0.32)',
    shadowColor: 'rgba(28,8,4,0.6)',
    badgeBorder: '#FB923C',
    badgeBg: 'rgba(46,16,6,0.95)',
    badgeText: '#FFEDD5',
    idle: 'glow',
  },
  // Volcano Island — ancient carved dragon seal medallion
  volcano_secret: {
    src: '/assets/rewards/volcano_secret.png',
    alt: 'חותם הדרקון',
    widthPct: 6.8,
    minPx: 54,
    maxPx: 94,
    anchorY: '-76%',
    auraColor: 'rgba(252,165,165,0.55)',
    auraSoft: 'rgba(220,38,38,0.32)',
    shadowColor: 'rgba(32,8,4,0.58)',
    badgeBorder: '#FCA5A5',
    badgeBg: 'rgba(54,12,10,0.95)',
    badgeText: '#FEE2E2',
    idle: 'glow',
  },
  // Crystal Island — glowing turquoise crystal pool basin
  crystal_chest: {
    src: '/assets/rewards/crystal_chest.png',
    alt: 'בריכת הזוהר',
    widthPct: 8.2,
    minPx: 64,
    maxPx: 114,
    anchorY: '-68%',
    auraColor: 'rgba(103,232,249,0.62)',
    auraSoft: 'rgba(6,182,212,0.28)',
    shadowColor: 'rgba(6,42,56,0.46)',
    badgeBorder: '#67E8F9',
    badgeBg: 'rgba(6,38,54,0.94)',
    badgeText: '#CFFAFE',
    idle: 'glow',
  },
  // Crystal Island — hovering amethyst moon prism crystal
  crystal_secret: {
    src: '/assets/rewards/crystal_secret.png',
    alt: 'מנסרת הירח',
    widthPct: 5.4,
    minPx: 46,
    maxPx: 78,
    anchorY: '-82%',
    auraColor: 'rgba(216,180,254,0.64)',
    auraSoft: 'rgba(168,85,247,0.3)',
    shadowColor: 'rgba(28,12,56,0.42)',
    badgeBorder: '#D8B4FE',
    badgeBg: 'rgba(34,14,62,0.94)',
    badgeText: '#F3E8FF',
    idle: 'float',
  },
  // Mystery Island — stepped indigo rune altar chest
  mystery_chest: {
    src: '/assets/rewards/mystery_chest.png',
    alt: 'מזבח הרונות',
    widthPct: 7.4,
    minPx: 58,
    maxPx: 102,
    anchorY: '-74%',
    auraColor: 'rgba(147,197,253,0.6)',
    auraSoft: 'rgba(79,70,229,0.3)',
    shadowColor: 'rgba(18,16,46,0.52)',
    badgeBorder: '#A5B4FC',
    badgeBg: 'rgba(20,18,58,0.94)',
    badgeText: '#E0E7FF',
    idle: 'float',
  },
  // Mystery Island — secret glowing stone shrine alcove
  mystery_secret: {
    src: '/assets/rewards/mystery_secret.png',
    alt: 'הגומחה הסודית',
    widthPct: 6.8,
    minPx: 54,
    maxPx: 96,
    anchorY: '-76%',
    auraColor: 'rgba(216,180,254,0.62)',
    auraSoft: 'rgba(124,58,237,0.32)',
    shadowColor: 'rgba(22,12,48,0.5)',
    badgeBorder: '#C4B5FD',
    badgeBg: 'rgba(28,14,56,0.95)',
    badgeText: '#EDE9FE',
    idle: 'glow',
  },
  // Mystery Temple — ceremonial offering altar with golden chalice
  temple_altar: {
    src: '/assets/rewards/temple_altar.png',
    alt: 'מזבח המקדש',
    widthPct: 7.0,
    minPx: 56,
    maxPx: 98,
    anchorY: '-78%',
    auraColor: 'rgba(233,213,255,0.58)',
    auraSoft: 'rgba(147,51,234,0.28)',
    shadowColor: 'rgba(24,12,44,0.5)',
    badgeBorder: '#E9D5FF',
    badgeBg: 'rgba(32,14,58,0.94)',
    badgeText: '#F3E8FF',
    idle: 'breathe',
  },
  // Hidden Cave — circular celestial moon vault seal door
  mcave_vault_secret: {
    src: '/assets/rewards/mcave_vault_secret.png',
    alt: 'כספת הירח הסודית',
    widthPct: 8.4,
    minPx: 66,
    maxPx: 118,
    anchorY: '-52%',
    auraColor: 'rgba(125,211,252,0.62)',
    auraSoft: 'rgba(124,58,237,0.3)',
    shadowColor: 'rgba(10,16,42,0.56)',
    badgeBorder: '#BAE6FD',
    badgeBg: 'rgba(14,20,56,0.95)',
    badgeText: '#E0F2FE',
    idle: 'glow',
  },
  // Secret Beach — coastal driftwood & rope-lashed treasure bundle
  beach_treasure: {
    src: '/assets/rewards/beach_treasure.png',
    alt: 'מטמון מדורת החוף',
    widthPct: 8.0,
    minPx: 62,
    maxPx: 110,
    anchorY: '-72%',
    auraColor: 'rgba(254,240,138,0.58)',
    auraSoft: 'rgba(245,158,11,0.26)',
    shadowColor: 'rgba(42,24,8,0.48)',
    badgeBorder: '#FDE047',
    badgeBg: 'rgba(44,26,8,0.94)',
    badgeText: '#FEF9C3',
    idle: 'breathe',
  },
};

const SPARKLE_POSITIONS = [
  { left: '16%', top: '14%', size: 10, delay: '0s' },
  { left: '84%', top: '18%', size: 8, delay: '0.7s' },
  { left: '72%', top: '54%', size: 7, delay: '1.35s' },
];

interface WorldRewardObjectProps {
  spotId: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  isReady: boolean;
  isFound?: boolean;
  isNear: boolean;
  isHovered: boolean;
  reduceMotion?: boolean;
  burst?: WorldRewardBurst | null;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerEnter: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerLeave: (e: React.PointerEvent) => void;
  onPointerCancel: (e: React.PointerEvent) => void;
  onClick: (e: React.MouseEvent) => void;
}

export function WorldRewardObject({
  spotId,
  label,
  sublabel,
  x,
  y,
  isReady,
  isFound = false,
  isNear,
  isHovered,
  reduceMotion = false,
  burst,
  onPointerDown,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  onClick,
}: WorldRewardObjectProps) {
  const visual = REWARD_OBJECT_VISUALS[spotId];
  const [popSeq, setPopSeq] = useState(0);
  const [localBurst, setLocalBurst] = useState<WorldRewardBurst | null>(null);

  useEffect(() => {
    if (!burst || !burst.seq) return;
    setPopSeq(burst.seq);
    setLocalBurst(burst);
    const t = window.setTimeout(() => {
      setLocalBurst((prev) => (prev?.seq === burst.seq ? null : prev));
    }, 1750);
    return () => window.clearTimeout(t);
  }, [burst]);

  if (!visual) return null;

  const posX = visual.overrideX ?? x;
  const posY = visual.overrideY ?? y;
  const activeSparkles = isReady && !isFound;
  const idleClass =
    reduceMotion || !activeSparkles
      ? ''
      : visual.idle === 'float'
        ? 'gz-reward-float'
        : visual.idle === 'glow'
          ? 'gz-reward-glow'
          : 'gz-reward-breathe';

  const statusText = isFound ? 'התגלה ✓' : !isReady ? 'נפתח בקרוב' : sublabel || 'לחץ לאיסוף';

  return (
    <button
      type="button"
      aria-label={`${label} — ${statusText}`}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onClick={(e) => {
        if (isReady && !isFound) {
          setPopSeq((n) => n + 1);
        }
        onClick(e);
      }}
      style={{
        left: `${posX}%`,
        top: `${posY}%`,
        width: `${visual.widthPct}%`,
        minWidth: `${visual.minPx}px`,
        maxWidth: `${visual.maxPx}px`,
        transform: `translate(-50%, ${visual.anchorY})`,
        zIndex: visual.zIndex ?? 15,
      }}
      className="group absolute bg-transparent border-0 p-0 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
    >
      {/* Grounded contact shadow anchoring the illustrated object into the scene */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[88%] h-[16%] rounded-full blur-[5px]"
        style={{ backgroundColor: visual.shadowColor }}
      />

      {/* Ambient environment-matched glow aura */}
      {(activeSparkles || isNear || isHovered) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[-22%] rounded-full transition-opacity duration-200 ${
            !reduceMotion && activeSparkles ? 'gz-aura-pulse' : ''
          }`}
          style={{
            opacity: isNear || isHovered ? 1 : 0.72,
            background: `radial-gradient(circle, ${visual.auraColor} 0%, ${visual.auraSoft} 46%, transparent 74%)`,
          }}
        />
      )}

      {/* Expanding celebratory light burst ring when claimed */}
      {localBurst && !reduceMotion && (
        <span
          key={`ring_${localBurst.seq}`}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 w-[130%] h-[130%] rounded-full gz-reward-ring"
          style={{
            border: `4px solid ${visual.badgeBorder}`,
            boxShadow: `0 0 22px ${visual.auraColor}`,
          }}
        />
      )}

      {/* Main unique hand-illustrated transparent sprite */}
      <span
        key={popSeq > 0 ? `pop_${popSeq}` : 'idle'}
        className={`relative z-10 block w-full ${
          popSeq > 0 && !reduceMotion ? 'gz-reward-pop' : ''
        }`}
      >
        <img
          src={visual.src}
          alt={visual.alt}
          draggable={false}
          referrerPolicy="no-referrer"
          className={`w-full h-auto block select-none transition-all duration-200 ${idleClass} ${
            activeSparkles
              ? 'brightness-[1.04] drop-shadow-[0_8px_12px_rgba(15,10,5,0.48)] group-hover:scale-[1.1] group-hover:brightness-[1.12]'
              : 'grayscale-[0.34] opacity-85 drop-shadow-[0_5px_9px_rgba(15,10,5,0.36)] group-hover:scale-[1.05]'
          } ${isNear ? 'scale-[1.07] brightness-[1.1]' : ''}`}
        />
      </span>

      {/* Gentle twinkling diamond sparkles when reward is ready / undiscovered */}
      {activeSparkles && !reduceMotion && (
        <>
          {SPARKLE_POSITIONS.map((sp, i) => (
            <span
              key={`sp_${spotId}_${i}`}
              aria-hidden="true"
              className="pointer-events-none absolute z-20 gz-reward-sparkle"
              style={{
                left: sp.left,
                top: sp.top,
                width: sp.size,
                height: sp.size,
                animationDelay: sp.delay,
              }}
            >
              <svg viewBox="0 0 24 24" className="w-full h-full drop-shadow-[0_0_4px_rgba(255,255,255,0.9)]">
                <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" fill="#FFFBEB" />
              </svg>
            </span>
          ))}
        </>
      )}

      {/* Floating server-confirmed Coins + XP burst pills after claiming */}
      {localBurst && (
        <span
          key={`burst_${localBurst.seq}`}
          aria-live="polite"
          className="pointer-events-none absolute z-40 left-1/2 -top-2 flex flex-col items-center gap-1 whitespace-nowrap"
        >
          {typeof localBurst.coins === 'number' && localBurst.coins > 0 && (
            <span className="gz-reward-coin-fly inline-flex items-center gap-1 rounded-full border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 px-2.5 py-0.5 text-xs font-black text-amber-950 shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              <span>+{localBurst.coins}</span>
              <span aria-hidden="true">🪙</span>
            </span>
          )}
          {typeof localBurst.xp === 'number' && localBurst.xp > 0 && (
            <span className="gz-reward-xp-fly inline-flex items-center gap-1 rounded-full border-2 border-sky-200 bg-gradient-to-b from-sky-400 to-indigo-600 px-2.5 py-0.5 text-xs font-black text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              <span>+{localBurst.xp} XP</span>
              <span aria-hidden="true">✨</span>
            </span>
          )}
          {localBurst.itemName && (
            <span className="gz-reward-xp-fly inline-flex items-center gap-1 rounded-full border-2 border-fuchsia-200 bg-gradient-to-b from-purple-500 to-indigo-700 px-2.5 py-0.5 text-[11px] font-black text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              <span>🎁 {localBurst.itemName}</span>
            </span>
          )}
        </span>
      )}

      {/* Proximity prompt badge matching GAMEZONE's existing world indicator style */}
      {isNear && !isHovered && !localBurst && (
        <span
          aria-live="polite"
          className="pointer-events-none absolute z-30 -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl border-2 shadow-[0_6px_16px_rgba(0,0,0,0.5)] px-3 py-1 text-[11px] sm:text-xs font-black gz-cp-badge-in inline-flex items-center gap-1.5"
          style={{
            borderColor: visual.badgeBorder,
            backgroundColor: visual.badgeBg,
            color: visual.badgeText,
          }}
        >
          <span>{label}</span>
          {!isFound && isReady && <span aria-hidden="true">✦</span>}
        </span>
      )}
    </button>
  );
}
