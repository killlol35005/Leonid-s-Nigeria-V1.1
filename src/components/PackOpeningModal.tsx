import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  ChevronLeft,
  Crown,
  Eye,
  FastForward,
  Music,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  RARITY_LABELS,
  type CatalogCard,
  type CatalogPack,
  type Rarity,
} from '../types';
import {
  getAudioSettings,
  setAudioSettings,
  sfx,
  startPackAmbience,
  stopPackAmbience,
  subscribeAudioSettings,
  unlockAudio,
  type AudioSettings,
} from '../lib/sound';
import { CardVisual } from './CardVisual';
import { ElementBadge } from './ElementBadge';
import {
  ExactCardBack,
  STORYBOOK_RARITY_THEME,
  getPackArtwork,
  getPackTornArtwork,
} from './storybookTheme';

interface PackOpeningModalProps {
  pack: CatalogPack;
  cards: CatalogCard[];
  onClose: () => void;
  onGoToCollection: () => void;
}

type OpeningStage =
  | 'sealed'
  | 'anticipation'
  | 'shaking'
  | 'tearing'
  | 'torn'
  | 'releasing'
  | 'reveal_one'
  | 'summary';

type ParticleShape = 'orb' | 'diamond' | 'star' | 'ribbon';

interface BurstParticle {
  id: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
  delay: number;
  rot: number;
  shape: ParticleShape;
}

const PACK_OPENING_BG_URL = '/assets/aistudio/image_c9f1e1c6.png';

// Clip path mirroring a jagged cartoon foil tear along the top ~22% of the pack artwork
const PACK_TOP_TEAR_CLIP =
  'polygon(0% 0%, 100% 0%, 100% 21%, 87% 25%, 73% 19%, 58% 25%, 43% 19%, 29% 25%, 15% 20%, 0% 24%)';

const RARITY_FX: Record<
  Rarity,
  {
    ringColor: string;
    secondaryRing: string;
    glowBg: string;
    backPulseGlow: string;
    particleColors: string[];
    particleCount: number;
    flashBg: string;
    dropShadow: string;
    bannerText: string;
    bannerStyle: string;
    preFlipDelayMs: number;
    showBanner: boolean;
  }
> = {
  common: {
    ringColor: 'rgba(226, 232, 240, 0.56)',
    secondaryRing: 'rgba(248, 250, 252, 0.36)',
    glowBg:
      'radial-gradient(circle, rgba(241,245,249,0.34) 0%, rgba(168,85,247,0.12) 48%, transparent 74%)',
    backPulseGlow: 'rgba(226,232,240,0.22)',
    particleColors: ['#F8FAFC', '#E2E8F0', '#CBD5E1'],
    particleCount: 10,
    flashBg: 'transparent',
    dropShadow: 'drop-shadow(0 0 18px rgba(226,232,240,0.32))',
    bannerText: 'נפוץ',
    bannerStyle:
      'from-slate-600 via-slate-500 to-slate-600 border-slate-200/75 text-white shadow-[0_6px_18px_rgba(15,23,42,0.55)]',
    preFlipDelayMs: 0,
    showBanner: false,
  },
  rare: {
    ringColor: 'rgba(56, 189, 248, 0.95)',
    secondaryRing: 'rgba(125, 211, 252, 0.78)',
    glowBg:
      'radial-gradient(circle, rgba(56,189,248,0.68) 0%, rgba(37,99,235,0.28) 46%, transparent 74%)',
    backPulseGlow: 'rgba(56,189,248,0.52)',
    particleColors: ['#38BDF8', '#7DD3FC', '#C084FC', '#BAE6FD', '#FFFFFF'],
    particleCount: 20,
    flashBg:
      'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.34) 0%, rgba(124,58,237,0.14) 28%, transparent 56%)',
    dropShadow: 'drop-shadow(0 0 26px rgba(56,189,248,0.62))',
    bannerText: 'נדיר!',
    bannerStyle:
      'from-sky-500 via-cyan-400 to-blue-600 border-sky-100 text-white shadow-[0_0_24px_rgba(56,189,248,0.72),0_4px_14px_rgba(0,0,0,0.65)]',
    preFlipDelayMs: 90,
    showBanner: true,
  },
  epic: {
    ringColor: 'rgba(192, 132, 252, 0.98)',
    secondaryRing: 'rgba(244, 63, 94, 0.88)',
    glowBg:
      'radial-gradient(circle, rgba(192,132,252,0.8) 0%, rgba(225,29,72,0.36) 44%, transparent 74%)',
    backPulseGlow: 'rgba(192,132,252,0.78)',
    particleColors: ['#E9D5FF', '#A855F7', '#F43F5E', '#F0ABFC', '#FDE68A', '#FFFFFF'],
    particleCount: 30,
    flashBg:
      'radial-gradient(circle at 50% 50%, rgba(192,132,252,0.56) 0%, rgba(225,29,72,0.28) 30%, transparent 58%)',
    dropShadow: 'drop-shadow(0 0 32px rgba(168,85,247,0.82))',
    bannerText: 'אפי!',
    bannerStyle:
      'from-fuchsia-600 via-purple-500 to-rose-500 border-fuchsia-100 text-white shadow-[0_0_28px_rgba(192,132,252,0.85),0_4px_16px_rgba(0,0,0,0.7)]',
    preFlipDelayMs: 220,
    showBanner: true,
  },
  legendary: {
    ringColor: 'rgba(251, 191, 36, 1)',
    secondaryRing: 'rgba(244, 63, 94, 0.9)',
    glowBg:
      'radial-gradient(circle, rgba(254,249,195,0.94) 0%, rgba(245,158,11,0.56) 36%, rgba(225,29,72,0.28) 56%, transparent 76%)',
    backPulseGlow: 'rgba(251,191,36,0.95)',
    particleColors: ['#FEF08A', '#FBBF24', '#F59E0B', '#F43F5E', '#C084FC', '#FFFFFF'],
    particleCount: 44,
    flashBg:
      'radial-gradient(circle at 50% 50%, rgba(254,249,195,0.88) 0%, rgba(245,158,11,0.48) 26%, rgba(168,85,247,0.24) 44%, transparent 64%)',
    dropShadow: 'drop-shadow(0 0 36px rgba(251,191,36,0.92))',
    bannerText: 'אגדי!',
    bannerStyle:
      'from-amber-400 via-yellow-300 to-orange-500 border-[#FFFBEB] text-[#3B1D00] shadow-[0_0_34px_rgba(251,191,36,0.95),0_4px_18px_rgba(0,0,0,0.7)]',
    preFlipDelayMs: 360,
    showBanner: true,
  },
};

// Keep ambient sparks inside the dark central lightning portal (left: 28%..72%)
const AMBIENT_MOTES = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: `${29 + ((i * 7.3) % 42)}%`,
  bottom: `${8 + ((i * 11.7) % 68)}%`,
  size: 2.6 + (i % 3) * 1.5,
  duration: 5.4 + (i % 5) * 1.2,
  delay: (i * 0.52) % 5.2,
  drift: `${(i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 6)}px`,
  color: i % 3 === 0 ? '#FDE047' : i % 3 === 1 ? '#C084FC' : '#FB7185',
}));

function buildParticles(
  count: number,
  colors: string[],
  seed: number,
  maxDist = 195,
  allowRibbons = true,
): BurstParticle[] {
  const list: BurstParticle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + ((seed * 13 + i * 7) % 10) * 0.048;
    const dist = 78 + ((seed * 19 + i * 31) % Math.max(42, maxDist - 78));
    const mod = i % 4;
    const shape: ParticleShape =
      mod === 0 ? 'star' : mod === 1 ? 'diamond' : mod === 2 && allowRibbons ? 'ribbon' : 'orb';
    list.push({
      id: i,
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist),
      size: shape === 'star' ? 10 + ((i * 3 + seed) % 8) : shape === 'ribbon' ? 9 + ((i * 2 + seed) % 6) : 5 + ((i * 5 + seed) % 7),
      color: colors[i % colors.length],
      delay: (i % 6) * 20,
      rot: (i % 2 === 0 ? 1 : -1) * (160 + ((i * 37) % 220)),
      shape,
    });
  }
  return list;
}

function BurstParticleNode({ p, delayOffset = 0, yOffset = 0 }: { p: BurstParticle; delayOffset?: number; yOffset?: number }) {
  const sharedStyle = {
    animationDelay: `${delayOffset + p.delay}ms`,
    '--dx': `${p.dx}px`,
    '--dy': `${p.dy + yOffset}px`,
    '--rot': `${p.rot}deg`,
  } as CSSProperties;

  if (p.shape === 'star') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width={p.size}
        height={p.size}
        className="pointer-events-none absolute top-1/2 left-1/2 gz-particle-burst"
        style={{
          ...sharedStyle,
          filter: `drop-shadow(0 0 8px ${p.color})`,
        }}
      >
        <path
          d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z"
          fill={p.color}
        />
      </svg>
    );
  }

  if (p.shape === 'ribbon') {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 rounded-full gz-particle-burst"
        style={{
          ...sharedStyle,
          width: `${Math.max(4, Math.round(p.size * 0.42))}px`,
          height: `${p.size + 4}px`,
          backgroundColor: p.color,
          boxShadow: `0 0 10px ${p.color}`,
        }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-1/2 left-1/2 gz-particle-burst ${
        p.shape === 'diamond' ? 'rounded-[2px]' : 'rounded-full'
      }`}
      style={{
        ...sharedStyle,
        width: `${p.size}px`,
        height: `${p.size}px`,
        backgroundColor: p.color,
        boxShadow: `0 0 12px ${p.color}`,
      }}
    />
  );
}

function getPackArenaHalo(tier: CatalogPack['tier'], active: boolean): string {
  if (active) {
    return 'radial-gradient(circle, rgba(254,240,138,0.58) 0%, rgba(225,29,72,0.34) 38%, rgba(126,34,206,0.28) 62%, transparent 78%)';
  }
  switch (tier) {
    case 'legendary':
      return 'radial-gradient(circle, rgba(251,191,36,0.48) 0%, rgba(192,132,252,0.26) 44%, rgba(225,29,72,0.16) 64%, transparent 78%)';
    case 'epic':
      return 'radial-gradient(circle, rgba(168,85,247,0.5) 0%, rgba(225,29,72,0.24) 46%, transparent 76%)';
    case 'rare':
      return 'radial-gradient(circle, rgba(56,189,248,0.4) 0%, rgba(147,51,234,0.28) 46%, transparent 76%)';
    default:
      return 'radial-gradient(circle, rgba(244,63,94,0.32) 0%, rgba(147,51,234,0.3) 44%, rgba(251,191,36,0.16) 64%, transparent 78%)';
  }
}

export function PackOpeningModal({
  pack,
  cards,
  onClose,
  onGoToCollection,
}: PackOpeningModalProps) {
  const [stage, setStage] = useState<OpeningStage>('sealed');
  const [activeIndex, setActiveIndex] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isAnticipatingFlip, setIsAnticipatingFlip] = useState(false);
  const [fxActive, setFxActive] = useState(false);
  const [glintKey, setGlintKey] = useState(0);
  const [showTornDuringTear, setShowTornDuringTear] = useState(false);
  const [burstSeed, setBurstSeed] = useState(0);
  const [shakeState, setShakeState] = useState<{ key: number; soft: boolean }>({ key: 0, soft: false });
  const [flash, setFlash] = useState<{ key: number; bg: string } | null>(null);
  const [audio, setAudio] = useState<AudioSettings>(() => getAudioSettings());
  const [mixerOpen, setMixerOpen] = useState(false);
  const [packTilt, setPackTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const timersRef = useRef<number[]>([]);
  const mixerRef = useRef<HTMLDivElement | null>(null);
  const openingLockRef = useRef(false);
  const advanceLockRef = useRef(false);

  const sealedImg = getPackArtwork(pack);
  const tornImg = getPackTornArtwork(pack);
  const displayTornImg = tornImg || sealedImg;
  const currentCard = cards[activeIndex];
  const currentRarity: Rarity = currentCard?.rarity || 'common';
  const currentFx = RARITY_FX[currentRarity] || RARITY_FX.common;
  const isEnergizedPack = stage !== 'sealed';
  const arenaHaloBg = getPackArenaHalo(pack.tier, isEnergizedPack);

  const totalValue = useMemo(
    () => cards.reduce((acc, c) => acc + (c.coinValue || 0), 0),
    [cards],
  );

  const rarityCounts = useMemo(() => {
    const counts: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (const c of cards) {
      if (counts[c.rarity] !== undefined) counts[c.rarity] += 1;
    }
    return counts;
  }, [cards]);

  const revealParticles = useMemo(
    () =>
      buildParticles(
        currentFx.particleCount,
        currentFx.particleColors,
        burstSeed,
        currentRarity === 'legendary' ? 235 : currentRarity === 'epic' ? 210 : 175,
        currentRarity !== 'common',
      ),
    [currentFx.particleCount, currentFx.particleColors, currentRarity, burstSeed],
  );

  const tearSparks = useMemo(
    () =>
      buildParticles(
        38,
        ['#FEF08A', '#FBBF24', '#F43F5E', '#C084FC', '#38BDF8', '#FFFFFF', pack.accentColor || '#A855F7'],
        burstSeed + 17,
        228,
        true,
      ),
    [burstSeed, pack.accentColor],
  );

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const triggerShake = useCallback((soft = false) => {
    setShakeState((prev) => ({ key: prev.key + 1, soft }));
  }, []);

  const triggerFlash = useCallback(
    (bg: string) => {
      if (bg === 'transparent') return;
      const key = Date.now() + Math.floor(Math.random() * 1000);
      setFlash({ key, bg });
      schedule(() => {
        setFlash((prev) => (prev && prev.key === key ? null : prev));
      }, 600);
    },
    [schedule],
  );

  // Subscribe to global persistent audio settings & start ambient pack music bed
  useEffect(() => {
    const unsubscribe = subscribeAudioSettings(setAudio);
    unlockAudio();
    startPackAmbience();
    return () => {
      unsubscribe();
      clearTimers();
      stopPackAmbience();
    };
  }, [clearTimers]);

  // Close audio mixer popover when clicking outside it
  useEffect(() => {
    if (!mixerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (mixerRef.current && !mixerRef.current.contains(e.target as Node)) {
        setMixerOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [mixerOpen]);

  const handleSafeClose = useCallback(() => {
    clearTimers();
    stopPackAmbience();
    onClose();
  }, [clearTimers, onClose]);

  const handleSafeGoToCollection = useCallback(() => {
    clearTimers();
    stopPackAmbience();
    onGoToCollection();
  }, [clearTimers, onGoToCollection]);

  const handleSealedPointerMove = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setPackTilt({
      rx: Math.max(-9, Math.min(9, -ny * 16)),
      ry: Math.max(-9, Math.min(9, nx * 16)),
    });
  }, []);

  const handleSealedPointerLeave = useCallback(() => {
    setPackTilt({ rx: 0, ry: 0 });
  }, []);

  const revealCurrentCard = useCallback(
    (index: number, instant = false) => {
      clearTimers();
      const card = cards[index];
      if (!card) {
        setStage('summary');
        return;
      }
      const fx = RARITY_FX[card.rarity] || RARITY_FX.common;
      setStage('reveal_one');
      setIsFlipped(false);
      setIsAnticipatingFlip(false);
      setFxActive(false);
      unlockAudio();

      const executeFlip = () => {
        setIsAnticipatingFlip(false);
        setIsFlipped(true);
        sfx.cardFlip();

        // Sync landing + rarity reveal FX when the front face sweeps into view
        schedule(() => {
          setRevealedCount((prev) => Math.max(prev, index + 1));
          setBurstSeed((s) => s + 1);
          setGlintKey((k) => k + 1);
          setFxActive(true);
          sfx.cardLand(card.rarity);
          sfx.reveal(card.rarity);

          if (card.rarity === 'epic') {
            triggerShake(true);
            triggerFlash(RARITY_FX.epic.flashBg);
          } else if (card.rarity === 'legendary') {
            triggerShake(false);
            triggerFlash(RARITY_FX.legendary.flashBg);
          }
        }, 185);
      };

      if (!instant && fx.preFlipDelayMs > 0) {
        setIsAnticipatingFlip(true);
        if (card.rarity === 'legendary' || card.rarity === 'epic') {
          sfx.packAnticipation();
        }
        schedule(executeFlip, fx.preFlipDelayMs);
      } else {
        schedule(executeFlip, 36);
      }
    },
    [cards, clearTimers, schedule, triggerFlash, triggerShake],
  );

  const releaseCardAtIndex = useCallback(
    (index: number) => {
      clearTimers();
      if (index >= cards.length) {
        setStage('summary');
        return;
      }
      setActiveIndex(index);
      setIsFlipped(false);
      setIsAnticipatingFlip(false);
      setFxActive(false);
      setStage('releasing');
      unlockAudio();
      sfx.cardEmerge();

      schedule(() => {
        revealCurrentCard(index);
      }, 640);
    },
    [cards.length, clearTimers, revealCurrentCard, schedule],
  );

  const handleStartOpening = useCallback(() => {
    // Hard synchronous lock prevents double-opening via rapid clicks before re-render
    if (openingLockRef.current || stage !== 'sealed') return;
    openingLockRef.current = true;
    setPackTilt({ rx: 0, ry: 0 });
    clearTimers();
    unlockAudio();
    setShowTornDuringTear(false);

    // Phase 1: Cartoon squash-and-stretch anticipation & energy pull
    setStage('anticipation');
    sfx.packAnticipation();

    // Phase 2: Escalating shake tension + glowing light leak across the top seam
    schedule(() => {
      setStage('shaking');
      sfx.packShake(0.95);
      schedule(() => {
        sfx.packShake(1.38);
      }, 310);
      schedule(() => {
        sfx.packShake(1.72);
      }, 590);

      // Phase 3: Dramatic foil peel tear + upward beam + crossfade to torn pack image
      schedule(() => {
        setBurstSeed((s) => s + 1);
        setStage('tearing');
        sfx.packTear();

        // Mid-tear explosion & swap to torn pack image
        schedule(() => {
          setShowTornDuringTear(true);
          triggerShake(false);
          triggerFlash(
            'radial-gradient(circle at 50% 45%, rgba(255,251,235,0.92) 0%, rgba(251,191,36,0.48) 24%, rgba(225,29,72,0.28) 42%, rgba(147,51,234,0.22) 54%, transparent 70%)',
          );
          sfx.packBurst();
        }, 160);

        // Phase 4: Torn pack rests glowing before first card launches smoothly
        schedule(() => {
          setShowTornDuringTear(true);
          setStage('torn');
          schedule(() => {
            releaseCardAtIndex(0);
          }, 520);
        }, 760);
      }, 820);
    }, 520);
  }, [clearTimers, releaseCardAtIndex, schedule, stage, triggerFlash, triggerShake]);

  const handleAdvanceFromReveal = useCallback(() => {
    if (advanceLockRef.current) return;
    advanceLockRef.current = true;
    window.setTimeout(() => {
      advanceLockRef.current = false;
    }, 140);

    unlockAudio();
    if (stage === 'torn') {
      releaseCardAtIndex(0);
      return;
    }
    if (stage === 'releasing') {
      revealCurrentCard(activeIndex, true);
      return;
    }
    if (stage === 'reveal_one') {
      if (!isFlipped) {
        revealCurrentCard(activeIndex, true);
        return;
      }
      if (activeIndex + 1 < cards.length) {
        releaseCardAtIndex(activeIndex + 1);
      } else {
        clearTimers();
        setStage('summary');
      }
    }
  }, [
    activeIndex,
    cards.length,
    clearTimers,
    isFlipped,
    releaseCardAtIndex,
    revealCurrentCard,
    stage,
  ]);

  const handleJumpToRevealed = useCallback(
    (index: number) => {
      if (index < 0 || index >= revealedCount || index === activeIndex) return;
      clearTimers();
      setActiveIndex(index);
      setStage('reveal_one');
      setIsAnticipatingFlip(false);
      setIsFlipped(true);
      setFxActive(true);
      setGlintKey((k) => k + 1);
      sfx.cardFlip();
    },
    [activeIndex, clearTimers, revealedCount],
  );

  const handleSkipToSummary = useCallback(() => {
    openingLockRef.current = true;
    clearTimers();
    unlockAudio();
    setIsAnticipatingFlip(false);
    setShowTornDuringTear(true);
    setRevealedCount(cards.length);
    setFxActive(false);
    setIsFlipped(true);
    setStage('summary');
    const best: Rarity = cards.some((c) => c.rarity === 'legendary')
      ? 'legendary'
      : cards.some((c) => c.rarity === 'epic')
        ? 'epic'
        : cards.some((c) => c.rarity === 'rare')
          ? 'rare'
          : 'common';
    sfx.reveal(best);
  }, [cards, clearTimers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mixerOpen) {
          setMixerOpen(false);
          return;
        }
        handleSafeClose();
      } else if (e.key === ' ' || e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON') return;
        if (stage === 'sealed') {
          e.preventDefault();
          handleStartOpening();
        } else if (stage === 'torn' || stage === 'releasing' || stage === 'reveal_one') {
          e.preventDefault();
          handleAdvanceFromReveal();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAdvanceFromReveal, handleSafeClose, handleStartOpening, mixerOpen, stage]);

  const isLastCard = activeIndex >= cards.length - 1;
  const currentRt = STORYBOOK_RARITY_THEME[currentRarity] || STORYBOOK_RARITY_THEME.common;

  const isPackFocusStage =
    stage === 'sealed' ||
    stage === 'anticipation' ||
    stage === 'shaking' ||
    stage === 'tearing' ||
    stage === 'torn';

  const canSkip = stage !== 'sealed' && stage !== 'summary';

  const stageSubtitle = (() => {
    switch (stage) {
      case 'sealed':
        return `לחץ על החבילה לפתיחה (${cards.length} קלפים)`;
      case 'anticipation':
        return 'החבילה מתמלאת באנרגיה...';
      case 'shaking':
        return 'האור בוקע מבפנים — עוד רגע היא נקרעת!';
      case 'tearing':
        return 'קורע את החבילה!';
      case 'torn':
        return 'החבילה נפתחה! הקלף הראשון עומד לצאת...';
      case 'releasing':
        return `שולף קלף ${activeIndex + 1} מתוך ${cards.length}...`;
      case 'reveal_one':
        if (!currentCard) return '';
        if (isAnticipatingFlip) {
          return currentRarity === 'legendary'
            ? 'וואו! משהו אגדי עומד להיחשף...'
            : currentRarity === 'epic'
              ? 'מרגישים כוח אפי בפנים!'
              : `חושף קלף ${activeIndex + 1} מתוך ${cards.length}...`;
        }
        return currentCard.imageUrl
          ? `קלף ${activeIndex + 1} מתוך ${cards.length}`
          : `קלף ${activeIndex + 1} מתוך ${cards.length}: ${currentCard.name}`;
      case 'summary':
        return `כל ${cards.length} הקלפים נשמרו באוסף שלך!`;
    }
  })();

  const sealedMaskStyle: CSSProperties = {
    WebkitMaskImage: `url(${sealedImg})`,
    maskImage: `url(${sealedImg})`,
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
  };

  const bestSummaryRarity: Rarity = cards.some((c) => c.rarity === 'legendary')
    ? 'legendary'
    : cards.some((c) => c.rarity === 'epic')
      ? 'epic'
      : cards.some((c) => c.rarity === 'rare')
        ? 'rare'
        : 'common';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gz-pack-modal-title"
      dir="rtl"
      className="fixed inset-0 z-[60] overflow-hidden select-none bg-[#05010a]"
    >
      {/* Shakeable Full-Screen Scene Container */}
      <div
        key={shakeState.key}
        className={`relative w-full h-full overflow-hidden ${
          shakeState.key > 0
            ? shakeState.soft
              ? 'gz-screen-shake-soft'
              : 'gz-screen-shake'
            : ''
        }`}
      >
        {/* Seamless Ambient Edge Fill (only visible if viewport aspect ratio differs from 16:9) */}
        <img
          src={PACK_OPENING_BG_URL}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center scale-110 blur-2xl opacity-45"
        />

        {/* Subtle dark vignette strictly on far outer edge fill */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#06020d]/40"
        />

        {/* Exact User Custom Background Artwork — uncropped, full composition & both characters preserved */}
        <img
          src={PACK_OPENING_BG_URL}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 w-full h-full object-contain object-center"
        />

        {/* Mobile portrait readability veil directly behind the center arena only */}
        <div
          aria-hidden="true"
          className="pointer-events-none sm:hidden absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 92% 62% at 50% 50%, rgba(7,2,16,0.62) 0%, rgba(7,2,16,0.24) 60%, transparent 100%)',
          }}
        />

        {/* Ambient floating red/purple/gold sparks constrained to the dark central arena */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {AMBIENT_MOTES.map((m) => (
            <span
              key={m.id}
              className="absolute rounded-full gz-ambient-mote"
              style={
                {
                  left: m.left,
                  bottom: m.bottom,
                  width: `${m.size}px`,
                  height: `${m.size}px`,
                  backgroundColor: m.color,
                  boxShadow: `0 0 ${m.size * 3.2}px ${m.color}`,
                  animationDuration: `${m.duration}s`,
                  animationDelay: `${m.delay}s`,
                  '--mx': m.drift,
                } as CSSProperties
              }
            />
          ))}
        </div>

        {/* Radial Center Flash Veil (stays inside the dark arena so side characters remain visible) */}
        {flash && (
          <div
            key={flash.key}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 gz-flash-veil"
            style={{ background: flash.bg }}
          />
        )}

        {/* Central Safe Arena — strictly bounded to the dark void between the two characters */}
        <div className="relative z-20 mx-auto h-full w-full max-w-[94vw] sm:max-w-[min(44vw,78vh)] flex flex-col items-center justify-between py-3.5 sm:py-5 md:py-6">
          {/* Upper Central Title */}
          <header className="shrink-0 w-full text-center px-11 sm:px-2 flex flex-col items-center gap-1">
            <h2
              id="gz-pack-modal-title"
              className="font-display text-2xl sm:text-[1.95rem] lg:text-[2.3rem] leading-tight tracking-tight text-[#FFF8E7] truncate max-w-full"
              style={{
                textShadow:
                  '0 2px 18px rgba(168,85,247,0.72), 0 0 36px rgba(225,29,72,0.42), 0 3px 10px rgba(0,0,0,0.92)',
              }}
            >
              {stage === 'summary' ? `סיכום ${pack.name}` : `פתיחת ${pack.name}`}
            </h2>
            <p
              className="text-xs sm:text-sm font-semibold text-purple-100/95 max-w-full truncate"
              aria-live="polite"
              style={{
                textShadow: '0 2px 10px rgba(0,0,0,0.95)',
              }}
            >
              {stageSubtitle}
            </p>

            {/* Progress Dots during releasing / reveal_one */}
            {(stage === 'releasing' || stage === 'reveal_one') && (
              <div
                className="flex items-center justify-center gap-2 pt-1.5"
                aria-label={`התקדמות: קלף ${activeIndex + 1} מתוך ${cards.length}`}
              >
                {cards.map((c, idx) => {
                  const isRevealed = idx < revealedCount || (idx === activeIndex && fxActive);
                  const active = idx === activeIndex;
                  const dotColor = isRevealed
                    ? (STORYBOOK_RARITY_THEME[c.rarity] || STORYBOOK_RARITY_THEME.common).accentBg
                    : active
                      ? '#FDE047'
                      : 'rgba(255,255,255,0.22)';
                  return (
                    <span
                      key={`${c.id}_dot_${idx}`}
                      className={`rounded-full border border-white/50 transition-all duration-300 ${
                        active ? 'w-7 h-2.5' : 'w-2.5 h-2.5'
                      }`}
                      style={{
                        backgroundColor: dotColor,
                        boxShadow: isRevealed
                          ? `0 0 12px ${dotColor}`
                          : active
                            ? '0 0 10px rgba(253,224,71,0.75)'
                            : 'none',
                      }}
                    />
                  );
                })}
                <span
                  className="text-[11px] font-num font-black text-[#FDE68A] mr-1"
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
                >
                  {activeIndex + 1}/{cards.length}
                </span>
              </div>
            )}

            {/* Summary Rarity Counts & Total Value chips */}
            {stage === 'summary' && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1.5 gz-pop-in">
                {(['legendary', 'epic', 'rare', 'common'] as Rarity[])
                  .filter((r) => rarityCounts[r] > 0)
                  .map((r) => {
                    const rt = STORYBOOK_RARITY_THEME[r];
                    return (
                      <span
                        key={r}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-black shadow-md ${rt.badgeBg}`}
                      >
                        <span aria-hidden="true">{rt.mark}</span>
                        {RARITY_LABELS[r]}: <span className="font-num">{rarityCounts[r]}</span>
                      </span>
                    );
                  })}
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1a0b2e]/85 border border-amber-300/60 px-2.5 py-0.5 text-[11px] font-black text-[#FEF3C7] shadow-md backdrop-blur-sm">
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span className="font-num">{totalValue.toLocaleString('he-IL')}</span>
                </span>
              </div>
            )}
          </header>

          {/* STAGES 1–4: Sealed -> Anticipation -> Shaking -> Tearing -> Torn Pack */}
          {isPackFocusStage && (
            <main className="flex-1 w-full flex flex-col items-center justify-center gap-4 sm:gap-6 min-h-0 relative">
              {/* Central Atmospheric Crimson / Purple / Gold Lightning Halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[45%] left-1/2 rounded-full gz-arena-glow transition-all duration-500"
                style={{
                  width:
                    stage === 'sealed'
                      ? 'min(380px, 80vw)'
                      : stage === 'anticipation'
                        ? 'min(440px, 90vw)'
                        : 'min(520px, 98vw)',
                  height:
                    stage === 'sealed'
                      ? 'min(380px, 80vw)'
                      : stage === 'anticipation'
                        ? 'min(440px, 90vw)'
                        : 'min(520px, 98vw)',
                  background: arenaHaloBg,
                }}
              />

              {/* Subtle Rotating Sunburst behind sealed pack for depth & excitement */}
              {(stage === 'sealed' || stage === 'anticipation' || stage === 'shaking') && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-[45%] left-1/2 rounded-full gz-ray-spin transition-opacity duration-500 ${
                    stage === 'shaking' ? 'opacity-55' : stage === 'anticipation' ? 'opacity-40' : 'opacity-20'
                  }`}
                  style={{
                    width: 'min(440px, 92vw)',
                    height: 'min(440px, 92vw)',
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.45) 0deg 8deg, transparent 8deg 30deg)',
                    WebkitMaskImage:
                      'radial-gradient(circle, black 12%, transparent 68%)',
                    maskImage:
                      'radial-gradient(circle, black 12%, transparent 68%)',
                  }}
                />
              )}

              {/* Grounded 3D Contact Shadow & Floor Energy Pool under the pack */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-[15%] sm:bottom-[16%] left-1/2 w-[56%] max-w-[240px] h-9 rounded-full blur-lg ${
                  stage === 'sealed' ? 'gz-pack-shadow' : 'gz-floor-reflect'
                }`}
                style={{
                  background: isEnergizedPack
                    ? 'radial-gradient(ellipse, rgba(251,191,36,0.62) 0%, rgba(225,29,72,0.42) 45%, rgba(126,34,206,0.28) 72%, transparent 88%)'
                    : 'radial-gradient(ellipse, rgba(0,0,0,0.88) 0%, rgba(168,85,247,0.38) 52%, transparent 82%)',
                }}
              />

              {/* Pack Visual Core with True 3D Perspective */}
              <div className="relative h-[43vh] max-h-[390px] min-h-[210px] sm:h-[48vh] sm:max-h-[430px] aspect-[3/4] flex items-center justify-center perspective-1200">
                {/* Energy Lightning Arcs during Anticipation / Shaking */}
                {(stage === 'anticipation' || stage === 'shaking') && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 280 340"
                    className="pointer-events-none absolute -inset-12 w-[calc(100%+6rem)] h-[calc(100%+6rem)] gz-bolt-flicker"
                  >
                    <path
                      d="M40 42 L68 92 L46 116 L78 168"
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 0 10px #F43F5E)' }}
                    />
                    <path
                      d="M242 46 L212 96 L236 122 L202 174"
                      fill="none"
                      stroke="#C084FC"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 0 10px #A855F7)' }}
                    />
                    <path
                      d="M90 295 L122 252 L106 232 L138 192"
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ filter: 'drop-shadow(0 0 10px #FBBF24)' }}
                    />
                  </svg>
                )}

                {/* Anticipation Inward Energy Pull Rings (Crimson + Purple + Gold) */}
                {stage === 'anticipation' && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-64 h-64 sm:w-76 sm:h-76 rounded-full border-2 border-[#FDE047]/85 gz-energy-pull"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-72 h-72 sm:w-84 sm:h-84 rounded-full border-2 border-[#C084FC]/75 gz-energy-pull"
                      style={{ animationDelay: '120ms' }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-80 h-80 sm:w-92 sm:h-92 rounded-full border border-[#F43F5E]/75 gz-energy-pull"
                      style={{ animationDelay: '220ms' }}
                    />
                  </>
                )}

                {/* Upward Energy Beam When Torn */}
                {(stage === 'torn' || showTornDuringTear) && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-24 left-1/2 w-36 sm:w-48 h-64 rounded-full blur-2xl gz-pack-beam-erupt"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(254,249,195,0) 0%, rgba(254,240,138,0.88) 45%, rgba(255,255,255,0.95) 85%, rgba(251,191,36,0.95) 100%)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-14 left-1/2 w-44 sm:w-56 h-56 rounded-full gz-glow-rise blur-2xl"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(254,249,195,0.92) 0%, rgba(251,191,36,0.46) 36%, rgba(168,85,247,0.34) 64%, transparent 80%)',
                      }}
                    />
                  </>
                )}

                {/* Stage: Sealed (Hero Spring Entrance + 3D Hover Tilt + Masked Foil Sheen) */}
                {stage === 'sealed' && (
                  <div className="w-full h-full gz-pack-hero-in preserve-3d">
                    <button
                      type="button"
                      onClick={handleStartOpening}
                      onPointerMove={handleSealedPointerMove}
                      onPointerLeave={handleSealedPointerLeave}
                      aria-label={`פתח ${pack.name}`}
                      className="relative w-full h-full flex items-center justify-center cursor-pointer preserve-3d transition-transform duration-200 ease-out hover:scale-[1.045] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FDE047]"
                      style={{
                        transform: `rotateX(${packTilt.rx}deg) rotateY(${packTilt.ry}deg)`,
                      }}
                    >
                      <div className="relative w-full h-full gz-pack-float preserve-3d">
                        <img
                          src={sealedImg}
                          alt={pack.name}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain pointer-events-none"
                          style={{
                            filter:
                              'drop-shadow(0 28px 42px rgba(0,0,0,0.86)) drop-shadow(0 0 28px rgba(168,85,247,0.46)) drop-shadow(0 0 18px rgba(225,29,72,0.3))',
                          }}
                        />

                        {/* Glossy specular foil sheen clipped strictly to the pack PNG silhouette */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                          style={sealedMaskStyle}
                        >
                          <div
                            className="absolute inset-y-0 -left-1/2 w-2/3 gz-pack-foil-sheen"
                            style={{
                              background:
                                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 25%, rgba(254,249,195,0.58) 50%, rgba(255,255,255,0.12) 76%, transparent 100%)',
                              mixBlendMode: 'screen',
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  </div>
                )}

                {/* Stage: Anticipation Squash-and-Stretch Inhale */}
                {stage === 'anticipation' && (
                  <div className="relative w-full h-full flex items-center justify-center gz-pack-anticipate">
                    <img
                      src={sealedImg}
                      alt={pack.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain pointer-events-none"
                      style={{
                        filter:
                          'drop-shadow(0 28px 48px rgba(251,191,36,0.55)) drop-shadow(0 0 38px rgba(192,132,252,0.62))',
                      }}
                    />
                  </div>
                )}

                {/* Stage: Escalating Intense Shake + Light Leaking Out the Top Seam */}
                {stage === 'shaking' && (
                  <div className="relative w-full h-full flex items-center justify-center gz-pack-intense-shake">
                    <img
                      src={sealedImg}
                      alt={pack.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain pointer-events-none"
                      style={{
                        filter:
                          'drop-shadow(0 30px 56px rgba(254,240,138,0.7)) drop-shadow(0 0 46px rgba(244,63,94,0.58))',
                      }}
                    />
                    {/* Glowing crack leaking bright energy from the top seam before it rips */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[19%] left-[6%] right-[6%] h-2.5 rounded-full gz-pack-crack-leak"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #F43F5E 12%, #FDE047 38%, #FFFFFF 50%, #FDE047 62%, #C084FC 88%, transparent 100%)',
                        boxShadow:
                          '0 0 26px 10px rgba(254, 240, 138, 0.92), 0 0 46px 16px rgba(192, 132, 252, 0.65)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[6%] left-1/2 -translate-x-1/2 w-[78%] h-20 rounded-full blur-xl gz-pack-crack-leak"
                      style={{
                        background:
                          'radial-gradient(ellipse, rgba(255,255,255,0.92) 0%, rgba(254,240,138,0.6) 40%, transparent 74%)',
                      }}
                    />
                  </div>
                )}

                {/* Stage: Dramatic Peel-Top Tear Transition -> Exact Torn Pack Image */}
                {stage === 'tearing' && (
                  <div className="relative w-full h-full flex items-center justify-center">
                    {!showTornDuringTear ? (
                      <img
                        src={sealedImg}
                        alt={pack.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain gz-pack-tear-out pointer-events-none"
                        style={{
                          filter:
                            'drop-shadow(0 28px 48px rgba(254,240,138,0.72)) drop-shadow(0 0 36px rgba(192,132,252,0.58))',
                        }}
                      />
                    ) : (
                      <>
                        {/* Lower revealed torn pack with spring recoil */}
                        <img
                          src={displayTornImg}
                          alt={`${pack.name} פתוחה`}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain gz-pack-torn-in pointer-events-none"
                          style={{
                            filter:
                              'drop-shadow(0 28px 46px rgba(254,240,138,0.6)) drop-shadow(0 0 30px rgba(168,85,247,0.48))',
                          }}
                        />
                        {/* Peeled-off top foil strip of the ORIGINAL pack flying upward */}
                        <img
                          src={sealedImg}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="pointer-events-none absolute inset-0 w-full h-full object-contain gz-pack-top-peel"
                          style={{
                            clipPath: PACK_TOP_TEAR_CLIP,
                            filter: 'drop-shadow(0 12px 24px rgba(254,240,138,0.8))',
                          }}
                        />
                      </>
                    )}

                    {/* Bright tearing lightning seam slicing across top */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[19%] -left-8 -right-8 h-3.5 rounded-full gz-pack-tear-seam"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, #F43F5E 12%, #FFFBEB 36%, #FDE047 50%, #FFFFFF 64%, #C084FC 88%, transparent 100%)',
                        boxShadow:
                          '0 0 36px 14px rgba(254, 240, 138, 0.94), 0 0 60px 22px rgba(192, 132, 252, 0.58)',
                      }}
                    />

                    {/* Expanding triple shockwave rings on tear burst */}
                    {showTornDuringTear && (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[24%] left-1/2 w-36 h-36 rounded-full border-4 border-[#FEF08A] gz-burst-ring"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[24%] left-1/2 w-32 h-32 rounded-full border-[3px] border-[#C084FC] gz-burst-ring"
                          style={{ animationDelay: '75ms' }}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[24%] left-1/2 w-28 h-28 rounded-full border-2 border-[#F43F5E] gz-burst-ring"
                          style={{ animationDelay: '140ms' }}
                        />
                      </>
                    )}

                    {/* Cartoon Star, Diamond, Ribbon & Sparkle Burst */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-[22%] h-0"
                    >
                      {tearSparks.map((sp) => (
                        <BurstParticleNode key={sp.id} p={sp} delayOffset={110} yOffset={-26} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Stage: Torn Pack Ready */}
                {stage === 'torn' && (
                  <button
                    type="button"
                    onClick={() => releaseCardAtIndex(0)}
                    aria-label="שלוף קלף ראשון מהחבילה"
                    className="relative w-full h-full flex items-center justify-center cursor-pointer gz-pack-torn-in"
                  >
                    <img
                      src={displayTornImg}
                      alt={`${pack.name} פתוחה`}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain pointer-events-none"
                      style={{
                        filter:
                          'drop-shadow(0 28px 46px rgba(0,0,0,0.8)) drop-shadow(0 0 32px rgba(251,191,36,0.48))',
                      }}
                    />
                  </button>
                )}
              </div>

              {/* Action CTA directly over the dark obsidian floor */}
              <div className="shrink-0 flex flex-wrap items-center justify-center gap-2.5 min-h-[54px] relative z-20">
                {stage === 'sealed' && (
                  <button
                    type="button"
                    onClick={handleStartOpening}
                    className="min-h-[52px] px-10 sm:px-12 rounded-full border-2 border-[#FDE68A]/95 text-[#FFFDF5] font-black text-base sm:text-lg inline-flex items-center gap-2.5 whitespace-nowrap gz-cta-shimmer hover:brightness-110 hover:scale-[1.04] active:scale-[0.97] transition cursor-pointer"
                    style={{
                      backgroundImage:
                        'linear-gradient(120deg, #9333EA 0%, #DC2626 42%, #F59E0B 72%, #9333EA 100%)',
                      boxShadow:
                        '0 0 30px rgba(245,158,11,0.54), 0 0 48px rgba(168,85,247,0.44), inset 0 1px 0 rgba(255,255,255,0.52), 0 6px 20px rgba(0,0,0,0.72)',
                    }}
                  >
                    <Sparkles className="w-5 h-5 text-[#FEF08A]" aria-hidden="true" />
                    פתח חבילה
                  </button>
                )}

                {(stage === 'anticipation' || stage === 'shaking' || stage === 'tearing') && (
                  <div
                    className="inline-flex items-center gap-2 text-sm sm:text-base font-black text-[#FEF08A] px-2"
                    style={{
                      textShadow:
                        '0 0 18px rgba(192,132,252,0.9), 0 0 10px rgba(244,63,94,0.7), 0 2px 6px rgba(0,0,0,0.95)',
                    }}
                  >
                    <Sparkles className="w-4 h-4 text-[#FDE047] animate-pulse" aria-hidden="true" />
                    {stage === 'anticipation' && 'טוען אנרגיה...'}
                    {stage === 'shaking' && 'מתכונן לקריעה...'}
                    {stage === 'tearing' && 'נפתח!'}
                  </div>
                )}

                {stage === 'torn' && (
                  <button
                    type="button"
                    onClick={() => releaseCardAtIndex(0)}
                    className="min-h-[48px] px-9 rounded-full border-2 border-[#FDE68A]/90 text-[#FFFDF5] font-black text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap gz-cta-shimmer hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                    style={{
                      backgroundImage:
                        'linear-gradient(120deg, #7E22CE 0%, #D97706 52%, #DC2626 100%)',
                      boxShadow:
                        '0 0 26px rgba(251,191,36,0.5), 0 0 38px rgba(147,51,234,0.4), 0 6px 18px rgba(0,0,0,0.7)',
                    }}
                  >
                    <Sparkles className="w-4 h-4 text-[#FEF08A]" aria-hidden="true" />
                    שלוף קלף ראשון
                  </button>
                )}

                {/* Skip button available IMMEDIATELY once opening starts */}
                {canSkip && (
                  <button
                    type="button"
                    onClick={handleSkipToSummary}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-full bg-[#0e061d]/70 hover:bg-[#1e0e3a]/85 text-purple-100 border border-purple-200/35 backdrop-blur-md text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.52)] transition"
                  >
                    <FastForward className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                    דלג
                  </button>
                )}
              </div>
            </main>
          )}

          {/* STAGES 5–6: Individual Card Ejection & Rarity-Driven Cinematic Reveal */}
          {(stage === 'releasing' || stage === 'reveal_one') && currentCard && (
            <>
              <main className="flex-1 w-full flex flex-col items-center justify-center gap-2.5 min-h-0 relative">
                {/* Floating Cartoon Rarity Banner on Rare / Epic / Legendary */}
                <div className="shrink-0 h-8 sm:h-9 flex items-center justify-center relative z-20">
                  {stage === 'reveal_one' && fxActive && currentFx.showBanner && (
                    <div
                      key={`banner_${burstSeed}`}
                      className={`inline-flex items-center gap-1.5 px-5 py-1 rounded-full border-2 bg-gradient-to-r font-display text-sm sm:text-base tracking-wide gz-rarity-badge-pop ${currentFx.bannerStyle}`}
                    >
                      {currentRarity === 'legendary' ? (
                        <Crown className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{currentFx.bannerText}</span>
                    </div>
                  )}
                </div>

                {/* Center Spotlight + Strictly Behind-Card Rarity FX */}
                <div className="relative flex flex-col items-center justify-center">
                  {/* Small Glowing Torn Pack Anchor directly behind launch origin during releasing */}
                  {stage === 'releasing' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 w-28 sm:w-32 aspect-[3/4] opacity-90 z-0"
                    >
                      <div
                        className="absolute -top-6 left-1/2 w-28 h-28 rounded-full gz-glow-rise blur-2xl"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(254,240,138,0.88) 0%, rgba(168,85,247,0.48) 48%, transparent 78%)',
                        }}
                      />
                      <img
                        src={displayTornImg}
                        alt=""
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.8)]"
                      />
                    </div>
                  )}

                  {/* Pre-flip anticipation aura for Epic / Legendary */}
                  {stage === 'reveal_one' && isAnticipatingFlip && !isFlipped && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] rounded-full blur-2xl z-0 gz-finish-halo"
                      style={{
                        background: `radial-gradient(circle, ${currentFx.backPulseGlow} 0%, transparent 70%)`,
                      }}
                    />
                  )}

                  {/* Rarity FX Layer — strictly z-0 BEHIND the z-10 card */}
                  {stage === 'reveal_one' && fxActive && (
                    <div
                      key={`fx_${burstSeed}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0"
                    >
                      {/* Base Rarity Radial Glow */}
                      <div
                        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                          currentRarity === 'legendary'
                            ? 'w-[350px] h-[350px] sm:w-[460px] sm:h-[460px] gz-finish-halo'
                            : currentRarity === 'epic'
                              ? 'w-[310px] h-[310px] sm:w-[410px] sm:h-[410px] gz-finish-halo'
                              : currentRarity === 'rare'
                                ? 'w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] gz-finish-halo'
                                : 'w-60 h-60 sm:w-76 sm:h-76'
                        }`}
                        style={{ background: currentFx.glowBg }}
                      />

                      {/* Epic swirling purple & crimson electric vortex */}
                      {currentRarity === 'epic' && (
                        <div
                          className="absolute top-1/2 left-1/2 w-[320px] h-[320px] sm:w-[410px] sm:h-[410px] rounded-full opacity-75 gz-vortex-pulse"
                          style={{
                            background:
                              'conic-gradient(from 0deg, transparent 0deg, rgba(192,132,252,0.65) 68deg, transparent 130deg, rgba(244,63,94,0.58) 208deg, transparent 278deg, rgba(216,180,254,0.54) 330deg, transparent 360deg)',
                            WebkitMaskImage:
                              'radial-gradient(circle, transparent 18%, black 38%, transparent 74%)',
                            maskImage:
                              'radial-gradient(circle, transparent 18%, black 38%, transparent 74%)',
                          }}
                        />
                      )}

                      {/* Legendary dual counter-rotating golden starburst rays */}
                      {currentRarity === 'legendary' && (
                        <>
                          <div
                            className="absolute top-1/2 left-1/2 w-[360px] h-[360px] sm:w-[480px] sm:h-[480px] rounded-full opacity-85 gz-ray-spin"
                            style={{
                              background:
                                'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.74) 0deg 9deg, transparent 9deg 24deg)',
                              WebkitMaskImage:
                                'radial-gradient(circle, black 16%, transparent 74%)',
                              maskImage: 'radial-gradient(circle, black 16%, transparent 74%)',
                            }}
                          />
                          <div
                            className="absolute top-1/2 left-1/2 w-[310px] h-[310px] sm:w-[420px] sm:h-[420px] rounded-full opacity-60 gz-ray-spin-reverse"
                            style={{
                              background:
                                'repeating-conic-gradient(from 12deg, rgba(192,132,252,0.52) 0deg 6deg, rgba(244,63,94,0.42) 6deg 10deg, transparent 10deg 28deg)',
                              WebkitMaskImage:
                                'radial-gradient(circle, black 20%, transparent 72%)',
                              maskImage: 'radial-gradient(circle, black 20%, transparent 72%)',
                            }}
                          />
                        </>
                      )}

                      {/* Shockwave Rings (Rare: 1, Epic: 2, Legendary: 3) */}
                      {(currentRarity === 'rare' ||
                        currentRarity === 'epic' ||
                        currentRarity === 'legendary') && (
                        <div
                          className="absolute top-1/2 left-1/2 w-44 h-44 rounded-full border-4 gz-burst-ring"
                          style={{ borderColor: currentFx.ringColor }}
                        />
                      )}

                      {(currentRarity === 'epic' || currentRarity === 'legendary') && (
                        <div
                          className="absolute top-1/2 left-1/2 w-36 h-36 rounded-full border-[3px] gz-burst-ring"
                          style={{
                            borderColor: currentFx.secondaryRing,
                            animationDelay: '120ms',
                          }}
                        />
                      )}

                      {currentRarity === 'legendary' && (
                        <div
                          className="absolute top-1/2 left-1/2 w-32 h-32 rounded-full border-2 border-[#FEF08A] gz-burst-ring"
                          style={{ animationDelay: '240ms' }}
                        />
                      )}

                      {/* Cartoon Radial Particle Shower (stars, diamonds, ribbons, orbs) */}
                      {revealParticles.map((p) => (
                        <BurstParticleNode key={p.id} p={p} />
                      ))}
                    </div>
                  )}

                  {/* Individual Centered Flying & 3D Flipping Card */}
                  <div
                    key={`card_slot_${activeIndex}`}
                    className={`relative z-10 perspective-1200 ${
                      stage === 'releasing'
                        ? 'gz-card-flight-center'
                        : isAnticipatingFlip && !isFlipped
                          ? 'gz-card-anticipate-pulse'
                          : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={handleAdvanceFromReveal}
                      aria-label={
                        stage === 'releasing' || !isFlipped
                          ? `חשוף קלף ${activeIndex + 1}`
                          : isLastCard
                            ? 'הצג סיכום כל הקלפים'
                            : 'המשך לקלף הבא'
                      }
                      className="relative h-[41vh] max-h-[395px] min-h-[225px] sm:h-[46vh] sm:max-h-[420px] aspect-[1056/1489] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FDE047]"
                      style={{
                        filter:
                          stage === 'reveal_one' && fxActive
                            ? currentFx.dropShadow
                            : isAnticipatingFlip
                              ? `drop-shadow(0 0 28px ${currentFx.backPulseGlow})`
                              : 'drop-shadow(0 24px 36px rgba(0,0,0,0.82))',
                      }}
                    >
                      <div
                        className={`relative w-full h-full preserve-3d transition-transform duration-[460ms] ease-[cubic-bezier(0.22,0.92,0.28,1.12)] ${
                          stage === 'reveal_one' && isFlipped ? 'rotate-y-180' : ''
                        }`}
                      >
                        {/* Exact Uploaded Card Back */}
                        <div
                          className={`absolute inset-0 backface-hidden flex items-center justify-center ${
                            stage === 'reveal_one' && isFlipped ? 'pointer-events-none' : ''
                          }`}
                        >
                          <ExactCardBack alt="גב קלף" />
                        </div>

                        {/* Card Front: Standalone complete uploaded image OR fallback template */}
                        {currentCard.imageUrl ? (
                          <div
                            className={`absolute inset-0 backface-hidden rotate-y-180 flex items-center justify-center ${
                              stage === 'reveal_one' && isFlipped ? '' : 'pointer-events-none'
                            }`}
                          >
                            <CardVisual card={currentCard} cleanFrame />
                            {/* Diagonal shiny foil glint sweep on Rare / Epic / Legendary reveal */}
                            {fxActive && currentRarity !== 'common' && (
                              <div
                                key={`glint_${glintKey}`}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[6%]"
                              >
                                <div
                                  className="absolute inset-y-0 -left-1/2 w-2/3 gz-card-glint"
                                  style={{
                                    background:
                                      currentRarity === 'legendary'
                                        ? 'linear-gradient(90deg, transparent 0%, rgba(254,249,195,0.65) 48%, rgba(255,255,255,0.9) 55%, rgba(251,191,36,0.4) 75%, transparent 100%)'
                                        : currentRarity === 'epic'
                                          ? 'linear-gradient(90deg, transparent 0%, rgba(233,213,255,0.6) 50%, rgba(244,114,182,0.35) 75%, transparent 100%)'
                                          : 'linear-gradient(90deg, transparent 0%, rgba(186,230,253,0.58) 50%, transparent 100%)',
                                    mixBlendMode: 'screen',
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            className={`absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border-[3px] p-2 bg-gradient-to-b ${currentRt.frameBg} ${currentRt.frameBorder} ${currentRt.shadow} overflow-hidden flex flex-col ${
                              stage === 'reveal_one' && isFlipped ? '' : 'pointer-events-none'
                            }`}
                          >
                            {(currentRarity === 'epic' || currentRarity === 'legendary') && (
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 holo-sheen opacity-70 z-10 pointer-events-none"
                              />
                            )}
                            <div
                              className={`flex-1 relative rounded-xl overflow-hidden border-2 ${currentRt.frameBorder} ${currentRt.matBg}`}
                            >
                              <CardVisual card={currentCard} cleanFrame />
                            </div>
                            <div
                              className={`mt-1.5 rounded-xl border-2 ${currentRt.frameBorder} ${currentRt.matBg} px-2.5 py-2 text-right relative z-10 space-y-1`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11px] font-black ${currentRt.labelInk} inline-flex items-center gap-1`}
                                >
                                  <span aria-hidden="true">{currentRt.mark}</span>
                                  <span>{RARITY_LABELS[currentCard.rarity] || currentCard.rarity}</span>
                                </span>
                                <ElementBadge element={currentCard.element} size="sm" />
                              </div>
                              <div className="text-sm sm:text-base font-extrabold text-[#3A2418] truncate">
                                {currentCard.name}
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-num font-black pt-0.5">
                                <span className="inline-flex items-center gap-1 text-[#92400E]">
                                  <GameCoinIcon className="w-4 h-4" />
                                  {(currentCard.coinValue || 0).toLocaleString('he-IL')}
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-[#5C3F28]" title="חוזק">
                                  <Swords className="w-3 h-3 text-[#DC2626]" aria-hidden="true" />
                                  חוזק {currentCard.power}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Compact Floating Info Line — ONLY for non-uploaded fallback cards */}
                {!currentCard.imageUrl && stage === 'reveal_one' && isFlipped && (
                  <div className="max-w-xs w-full rounded-xl border border-purple-300/30 bg-[#0d061b]/75 backdrop-blur-md px-3.5 py-1.5 text-center space-y-0.5 gz-pop-in relative z-10">
                    <div className="flex items-center justify-center gap-2 text-xs font-black text-[#FDE68A]">
                      <span>{currentCard.name}</span>
                      <span className="text-purple-200/80">•</span>
                      <span className="font-num inline-flex items-center gap-0.5">
                        <GameCoinIcon className="w-3.5 h-3.5" />
                        {(currentCard.coinValue || 0).toLocaleString('he-IL')}
                      </span>
                    </div>
                  </div>
                )}

                {/* Previously Revealed Interactive Mini Strip */}
                {revealedCount > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-0.5 relative z-10">
                    {cards.slice(0, revealedCount).map((c, idx) => {
                      const rt = STORYBOOK_RARITY_THEME[c.rarity] || STORYBOOK_RARITY_THEME.common;
                      const isCurrent = idx === activeIndex;
                      const glow =
                        c.rarity === 'legendary'
                          ? 'drop-shadow(0 0 10px rgba(251,191,36,0.82))'
                          : c.rarity === 'epic'
                            ? 'drop-shadow(0 0 9px rgba(168,85,247,0.72))'
                            : c.rarity === 'rare'
                              ? 'drop-shadow(0 0 7px rgba(56,189,248,0.58))'
                              : 'drop-shadow(0 0 5px rgba(226,232,240,0.3))';

                      return (
                        <button
                          key={`${c.id}_mini_${idx}`}
                          type="button"
                          onClick={() => handleJumpToRevealed(idx)}
                          title={`${c.name} (${RARITY_LABELS[c.rarity] || c.rarity})`}
                          aria-label={`צפה בקלף ${c.name}`}
                          className={`relative w-9 sm:w-10 aspect-[1056/1489] flex items-center justify-center cursor-pointer transition-transform duration-200 ${
                            isCurrent
                              ? 'scale-110 -translate-y-1'
                              : 'opacity-80 hover:opacity-100 hover:scale-105 hover:-translate-y-0.5'
                          }`}
                          style={{ filter: glow }}
                        >
                          {c.imageUrl ? (
                            <CardVisual card={c} cleanFrame />
                          ) : (
                            <div
                              className={`w-full h-full rounded-md border-[1.5px] p-0.5 bg-gradient-to-b ${rt.frameBg} ${rt.frameBorder} shadow overflow-hidden`}
                            >
                              <CardVisual card={c} cleanFrame />
                            </div>
                          )}
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </main>

              {/* Floating Bottom Controls over the obsidian arena floor */}
              <footer className="shrink-0 w-full flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1 relative z-20">
                <button
                  type="button"
                  onClick={handleAdvanceFromReveal}
                  className="min-h-[44px] sm:min-h-[46px] inline-flex items-center gap-1.5 px-7 rounded-full border-2 border-[#FDE68A]/90 text-[#FFFDF5] text-sm font-black whitespace-nowrap gz-cta-shimmer hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                  style={{
                    backgroundImage:
                      'linear-gradient(120deg, #9333EA 0%, #DC2626 48%, #F59E0B 100%)',
                    boxShadow:
                      '0 0 22px rgba(245,158,11,0.42), 0 0 32px rgba(168,85,247,0.34), 0 6px 16px rgba(0,0,0,0.68)',
                  }}
                >
                  {stage === 'releasing' || !isFlipped
                    ? 'חשוף קלף'
                    : isLastCard
                      ? 'הצג את כל הקלפים'
                      : 'הקלף הבא'}
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleSkipToSummary}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-full bg-[#0e061d]/70 hover:bg-[#1e0e3a]/85 text-purple-100 border border-purple-200/35 backdrop-blur-md text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.5)] transition"
                >
                  <Eye className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                  דלג לסיכום ({cards.length})
                </button>
              </footer>
            </>
          )}

          {/* STAGE 7: Final Collection Showcase Summary inside the central void */}
          {stage === 'summary' && (
            <>
              <main className="flex-1 w-full min-h-0 flex items-center justify-center overflow-y-auto py-2 px-1 relative">
                {/* Ambient celebratory halo matching the best card pulled */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(460px,95vw)] h-[min(460px,95vw)] rounded-full blur-3xl opacity-45 z-0"
                  style={{ background: RARITY_FX[bestSummaryRarity].glowBg }}
                />

                <div className="relative z-10 w-full flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
                  {cards.map((card, idx) => {
                    const rt = STORYBOOK_RARITY_THEME[card.rarity] || STORYBOOK_RARITY_THEME.common;
                    const fx = RARITY_FX[card.rarity] || RARITY_FX.common;
                    const isTopTier = card.rarity === 'epic' || card.rarity === 'legendary';
                    const widthClass =
                      cards.length <= 3
                        ? 'w-[29%] max-w-[min(220px,24vh)]'
                        : cards.length <= 6
                          ? 'w-[29%] max-w-[min(205px,21vh)]'
                          : 'w-[22%] max-w-[min(140px,15vh)]';

                    if (card.imageUrl) {
                      return (
                        <div
                          key={`${card.id}_summary_${idx}`}
                          className={`relative ${widthClass} aspect-[1056/1489] flex items-center justify-center gz-summary-card-in transition-transform duration-200 hover:scale-[1.06] hover:-translate-y-1 hover:z-20`}
                          style={{ animationDelay: `${idx * 75}ms` }}
                        >
                          {/* Rarity aura strictly behind the card image */}
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute -inset-2 rounded-full blur-xl z-0 ${
                              isTopTier ? 'opacity-75 animate-pulse' : 'opacity-50'
                            }`}
                            style={{ background: fx.glowBg }}
                          />
                          <div className="relative z-10 w-full h-full flex items-center justify-center">
                            <CardVisual card={card} cleanFrame />
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={`${card.id}_summary_${idx}`}
                        style={{ animationDelay: `${idx * 75}ms` }}
                        className={`relative ${widthClass} aspect-[1056/1489] rounded-xl border-2 p-1 bg-gradient-to-b ${rt.frameBg} ${rt.frameBorder} ${rt.shadow} overflow-hidden flex flex-col gz-summary-card-in transition-transform duration-200 hover:scale-[1.06] hover:-translate-y-1 hover:z-20`}
                      >
                        {isTopTier && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 holo-sheen opacity-60 z-10 pointer-events-none"
                          />
                        )}
                        <div
                          className={`flex-1 relative rounded-lg overflow-hidden border ${rt.frameBorder} ${rt.matBg}`}
                        >
                          <CardVisual card={card} cleanFrame />
                        </div>
                        <div
                          className={`mt-1 rounded-md border ${rt.frameBorder} ${rt.matBg} px-1.5 py-1 text-right relative z-10`}
                        >
                          <div
                            className={`text-[9px] font-black ${rt.labelInk} flex items-center justify-between gap-0.5`}
                          >
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <span aria-hidden="true">{rt.mark}</span>
                              {RARITY_LABELS[card.rarity] || card.rarity}
                            </span>
                            <ElementBadge element={card.element} size="sm" />
                          </div>
                          <div className="text-[10px] font-extrabold text-[#3A2418] truncate mt-0.5">
                            {card.name}
                          </div>
                          <div className="text-[9px] font-num font-black text-[#92400E]">
                            {(card.coinValue || 0).toLocaleString('he-IL')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </main>

              {/* Floating Final Actions */}
              <footer className="shrink-0 w-full flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1 relative z-20">
                <button
                  type="button"
                  onClick={handleSafeGoToCollection}
                  className="min-h-[46px] px-7 rounded-full border-2 border-[#FDE68A]/90 text-[#FFFDF5] text-sm font-black whitespace-nowrap gz-cta-shimmer hover:brightness-110 active:scale-[0.98] cursor-pointer transition"
                  style={{
                    backgroundImage:
                      'linear-gradient(120deg, #9333EA 0%, #DC2626 48%, #F59E0B 100%)',
                    boxShadow:
                      '0 0 24px rgba(245,158,11,0.44), 0 0 34px rgba(168,85,247,0.36), 0 6px 16px rgba(0,0,0,0.68)',
                  }}
                >
                  מעבר לאוסף
                </button>
                <button
                  type="button"
                  onClick={handleSafeClose}
                  className="min-h-[46px] px-6 rounded-full bg-[#0e061d]/70 hover:bg-[#1e0e3a]/85 text-[#F1F5F9] border border-purple-200/35 backdrop-blur-md text-sm font-bold whitespace-nowrap cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.5)] transition"
                >
                  סיום וסגירה
                </button>
              </footer>
            </>
          )}
        </div>
      </div>

      {/* Unobtrusive Corner Close Control (Upper Right in RTL, stationary during shake) */}
      <button
        type="button"
        onClick={handleSafeClose}
        aria-label="סגור חלון פתיחת חבילה"
        className="fixed top-3 right-3 sm:top-4 sm:right-4 z-50 w-11 h-11 flex items-center justify-center rounded-full bg-[#0c0519]/70 hover:bg-rose-600/50 border border-purple-200/25 hover:border-rose-300/60 text-[#FFF8E7] backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Unobtrusive Corner Sound Control & Mixer (Upper Left in RTL, stationary during shake) */}
      <div ref={mixerRef} className="fixed top-3 left-3 sm:top-4 sm:left-4 z-50">
        <button
          type="button"
          onClick={() => {
            unlockAudio();
            setMixerOpen((v) => !v);
          }}
          aria-label="בקרת שמע ועוצמת קול"
          aria-expanded={mixerOpen}
          className={`w-11 h-11 flex items-center justify-center rounded-full border backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition cursor-pointer ${
            audio.muted
              ? 'bg-rose-950/75 border-rose-400/50 text-rose-200 hover:bg-rose-900/80'
              : 'bg-[#0c0519]/70 border-amber-200/30 text-[#FDE68A] hover:bg-[#1e0b38]/85 hover:border-amber-200/60'
          }`}
        >
          {audio.muted ? (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {mixerOpen && (
          <div
            className="absolute left-0 top-13 w-64 rounded-2xl border border-purple-300/30 bg-[#0d061b]/95 backdrop-blur-xl p-4 shadow-[0_18px_48px_rgba(0,0,0,0.78)] space-y-3.5 z-50"
            dir="rtl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#FFF8E7]">בקרת שמע</span>
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  setAudioSettings({ muted: !audio.muted });
                }}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border cursor-pointer ${
                  audio.muted
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-white/10 border-white/20 text-slate-200'
                }`}
              >
                {audio.muted ? 'בטל השתקה' : 'השתק הכל'}
              </button>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
                  ראשי
                </span>
                <span className="font-num">{Math.round(audio.master * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.master * 100)}
                onChange={(e) => {
                  unlockAudio();
                  setAudioSettings({ master: Number(e.target.value) / 100, muted: false });
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                  אפקטים
                </span>
                <span className="font-num">{Math.round(audio.sfx * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.sfx * 100)}
                onChange={(e) => {
                  unlockAudio();
                  setAudioSettings({ sfx: Number(e.target.value) / 100 });
                }}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                <span className="inline-flex items-center gap-1">
                  <Music className="w-3.5 h-3.5 text-purple-300" aria-hidden="true" />
                  מוזיקת אווירה
                </span>
                <span className="font-num">{Math.round(audio.music * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.music * 100)}
                onChange={(e) => {
                  unlockAudio();
                  setAudioSettings({ music: Number(e.target.value) / 100 });
                }}
                className="w-full accent-purple-400 cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
