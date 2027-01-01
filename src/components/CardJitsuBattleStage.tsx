import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Flame,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import type { ActiveBattleSnapshot } from '../types';
import {
  BELT_MAP,
  fallbackCardColor,
  SENSEI_IMAGE_SRC,
  type CardJitsuCardRef,
  type CardJitsuColor,
  type CardJitsuElement,
  type CardJitsuMatchSnapshot,
  type CardJitsuRoundRecord,
  type CardJitsuWonCard,
} from '../game/cardJitsu/rules';
import { DOJO_ASSETS } from '../game/cardJitsu/assets';
import { dojoSfx, setDojoMusicMode } from '../game/cardJitsu/soundEngine';
import { getAudioSettings, setAudioSettings } from '../lib/sound';
import { WorldAvatar } from './WorldAvatar';
import { CardJitsuCard, ElementEmblem } from './CardJitsuCard';
import { DojoBeltGraphic, WonCardsRack } from './CardJitsuBeltVisual';
import { ExactCardBack } from './storybookTheme';

export type BattleStageSnapshot = ActiveBattleSnapshot | CardJitsuMatchSnapshot;

type RevealPhase = 'idle' | 'fly' | 'flip' | 'attack' | 'result';

interface CardJitsuBattleStageProps {
  battle: BattleStageSnapshot;
  onSelectCard: (cardId: string) => void;
  onForfeit: () => void;
  onCloseFinished: () => void;
  onPlayAgain?: () => void;
  onOpenBeltCeremony?: (prevBelt: string, nextBelt: string) => void;
  onOpenNinjaCeremony?: () => void;
  busySelecting?: boolean;
  reduceMotion?: boolean;
}

function getCardColor(card: { id: string; color?: CardJitsuColor }): CardJitsuColor {
  return card.color || fallbackCardColor(card.id);
}

function toWonCardsFallback(
  wonCards: CardJitsuWonCard[] | undefined,
  history: BattleStageSnapshot['history'],
  side: 'me' | 'opp',
): CardJitsuWonCard[] {
  if (wonCards) return wonCards;
  const derived: CardJitsuWonCard[] = [];
  for (const r of history) {
    if (r.winner !== side) continue;
    const c = side === 'me' ? r.myCard : r.oppCard;
    derived.push({
      round: r.round,
      cardId: c.id,
      name: c.name,
      element: c.element,
      color: getCardColor(c),
      power: c.power,
      imageUrl: c.imageUrl,
      rarity: c.rarity,
    });
  }
  return derived;
}

/* Illustrated Club Penguin wooden battle stool / yellow cushion pedestal */
const DojoFighterPedestal: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <svg
    viewBox="0 0 180 76"
    className="pointer-events-none h-auto w-[clamp(112px,14vw,176px)] shrink-0 drop-shadow-[0_10px_10px_rgba(24,14,6,0.45)]"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`cpCush${side}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFE173" />
        <stop offset="55%" stopColor="#F4B936" />
        <stop offset="100%" stopColor="#CE8818" />
      </linearGradient>
    </defs>
    {/* Wooden support post */}
    <rect x="78" y="34" width="24" height="44" rx="2" fill="#8C837A" stroke="#1E140E" strokeWidth="4" />
    <rect x="81" y="36" width="6" height="40" fill="#B5ADA4" opacity="0.55" />
    {/* Floor shadow ellipse */}
    <ellipse cx="90" cy="70" rx="56" ry="6" fill="#2A190E" opacity="0.32" />
    {/* Cushion underside skirt */}
    <path
      d="M16 24 C16 40 46 48 90 48 C134 48 164 40 164 24 L156 14 L24 14 Z"
      fill="#C98014"
      stroke="#1E140E"
      strokeWidth="4.5"
      strokeLinejoin="round"
    />
    {/* Plush golden-yellow pillow top */}
    <path
      d="M12 20 C12 7 48 3 90 3 C132 3 168 7 168 20 C168 33 134 40 90 40 C46 40 12 33 12 20 Z"
      fill={`url(#cpCush${side})`}
      stroke="#1E140E"
      strokeWidth="4.5"
      strokeLinejoin="round"
    />
    {/* Soft pillow highlight & crease */}
    <path
      d="M34 14 C56 9 112 9 142 14"
      fill="none"
      stroke="#FFF4BC"
      strokeWidth="3.5"
      strokeLinecap="round"
      opacity="0.72"
    />
    <ellipse cx="90" cy="21" rx="48" ry="9" fill="#B87010" opacity="0.22" />
  </svg>
);

/* Special card radiant spark burst (epic/legendary cards — never adds a border around the card image) */
const SpecialCardSparks: React.FC<{ rarity: 'epic' | 'legendary' }> = ({ rarity }) => {
  const isLeg = rarity === 'legendary';
  const color = isLeg ? '#FDE047' : '#D8B4FE';
  const glow = isLeg ? 'rgba(250, 204, 21, 0.72)' : 'rgba(192, 132, 252, 0.65)';
  return (
    <div className="pointer-events-none absolute -inset-6 z-10 overflow-visible" aria-hidden="true">
      <div
        className="cj-special-aura absolute inset-2 rounded-full"
        style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 72%)` }}
      />
      {[
        { left: '8%', top: '12%', delay: '0s', s: 12 },
        { left: '88%', top: '10%', delay: '0.18s', s: 14 },
        { left: '92%', top: '58%', delay: '0.32s', s: 11 },
        { left: '4%', top: '66%', delay: '0.24s', s: 13 },
        { left: '48%', top: '2%', delay: '0.12s', s: 15 },
        { left: '50%', top: '92%', delay: '0.4s', s: 12 },
      ].map((sp, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className="cj-spark-pop absolute"
          style={{
            left: sp.left,
            top: sp.top,
            width: sp.s,
            height: sp.s,
            animationDelay: sp.delay,
          }}
        >
          <path
            d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z"
            fill={color}
            stroke="#24160C"
            strokeWidth="1.2"
          />
        </svg>
      ))}
    </div>
  );
};

/* Rich element clash effect burst (Fire / Water / Snow) */
const ElementalClashBurst: React.FC<{ element: CardJitsuElement }> = ({ element }) => {
  const palette =
    element === 'fire'
      ? {
          grad: 'radial-gradient(circle, rgba(254,240,138,0.92) 0%, rgba(249,115,22,0.78) 42%, rgba(185,28,28,0.22) 68%, transparent 76%)',
          spark: '#FDE047',
          ring: '#FB923C',
        }
      : element === 'water'
        ? {
            grad: 'radial-gradient(circle, rgba(224,242,254,0.92) 0%, rgba(14,165,233,0.72) 45%, rgba(29,78,216,0.22) 70%, transparent 78%)',
            spark: '#BAE6FD',
            ring: '#38BDF8',
          }
        : {
            grad: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.72) 46%, rgba(56,189,248,0.2) 70%, transparent 78%)',
            spark: '#FFFFFF',
            ring: '#E0F2FE',
          };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="cj-attack-wave relative flex h-[clamp(220px,30vw,340px)] w-[clamp(220px,30vw,340px)] items-center justify-center rounded-full"
        style={{ background: palette.grad }}
      >
        <div
          className="cj-attack-ring absolute inset-5 rounded-full border-[5px] opacity-80"
          style={{ borderColor: palette.ring }}
        />
        {element === 'fire' ? (
          <Flame className="h-[46%] w-[46%] text-yellow-100 drop-shadow-[0_0_24px_rgba(234,88,12,0.95)]" />
        ) : element === 'water' ? (
          <Waves className="h-[46%] w-[46%] text-sky-50 drop-shadow-[0_0_24px_rgba(2,132,199,0.95)]" />
        ) : (
          <Snowflake className="h-[46%] w-[46%] text-white drop-shadow-[0_0_24px_rgba(125,211,252,0.98)]" />
        )}
        {/* Radial element particles (outer wrapper preserves radial offset while inner span animates scale/opacity) */}
        {Array.from({ length: 8 }).map((_, idx) => {
          const angle = idx * 45;
          return (
            <span
              key={idx}
              className="pointer-events-none absolute"
              style={{
                transform: `rotate(${angle}deg) translateY(-108px)`,
              }}
            >
              <span
                className="cj-burst-particle block h-3 w-3 rounded-full"
                style={{
                  backgroundColor: palette.spark,
                  boxShadow: `0 0 8px ${palette.ring}`,
                }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const CardJitsuBattleStage: React.FC<CardJitsuBattleStageProps> = ({
  battle,
  onSelectCard,
  onForfeit,
  onCloseFinished,
  onPlayAgain,
  onOpenBeltCeremony,
  onOpenNinjaCeremony,
  busySelecting = false,
  reduceMotion = false,
}) => {
  const isSensei = Boolean(battle.isSenseiOpponent || battle.mode === 'sensei');
  const isBot = Boolean(battle.isBotOpponent || battle.mode === 'practice');

  const [muted, setMuted] = useState(() => getAudioSettings().muted);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showRulesHelp, setShowRulesHelp] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [timerProgress, setTimerProgress] = useState(1);
  const [revealPhase, setRevealPhase] = useState<RevealPhase>('idle');
  const [displayedRound, setDisplayedRound] = useState<CardJitsuRoundRecord | null>(null);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [pendingCardIdx, setPendingCardIdx] = useState<number | null>(null);

  const lastAnimatedRoundRef = useRef<number>(0);
  const lastTickSecRef = useRef<number>(99);
  const turnTotalMsRef = useRef<number>(20000);
  const turnKeyRef = useRef<string>('');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  // Switch Dojo music mode cleanly for battle / Sensei
  useEffect(() => {
    setDojoMusicMode(isSensei ? 'sensei' : 'battle');
  }, [isSensei]);

  // Smooth countdown timer synced to server turnDeadlineMs
  useEffect(() => {
    if (battle.status !== 'selecting' || revealPhase !== 'idle') return;

    const key = `${battle.battleId}_${battle.round}_${battle.turnDeadlineMs}`;
    if (turnKeyRef.current !== key) {
      turnKeyRef.current = key;
      const initial = battle.turnDeadlineMs - Date.now();
      turnTotalMsRef.current = Math.max(1000, initial);
    }

    let rafId = 0;
    const tick = () => {
      const remMs = Math.max(0, battle.turnDeadlineMs - Date.now());
      const remSec = Math.ceil(remMs / 1000);
      setSecondsLeft(remSec);
      setTimerProgress(Math.max(0, Math.min(1, remMs / turnTotalMsRef.current)));
      if (remSec > 0 && remSec <= 5 && remSec < lastTickSecRef.current) {
        lastTickSecRef.current = remSec;
        dojoSfx.timerTick();
      }
      if (remSec > 5) lastTickSecRef.current = remSec;
      if (remMs > 0) rafId = window.requestAnimationFrame(tick);
    };

    if (reduceMotion) {
      const update = () => {
        const remMs = Math.max(0, battle.turnDeadlineMs - Date.now());
        const remSec = Math.ceil(remMs / 1000);
        setSecondsLeft(remSec);
        setTimerProgress(Math.max(0, Math.min(1, remMs / turnTotalMsRef.current)));
      };
      update();
      const iv = window.setInterval(update, 250);
      return () => window.clearInterval(iv);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [battle.battleId, battle.round, battle.status, battle.turnDeadlineMs, revealPhase, reduceMotion]);

  // Reset pending card when a new round begins or when a local request finishes without locking in
  useEffect(() => {
    if (
      battle.status === 'selecting' &&
      !battle.mySelectedCardId &&
      revealPhase === 'idle' &&
      !busySelecting
    ) {
      setPendingCardId(null);
      setPendingCardIdx(null);
    }
  }, [battle.status, battle.mySelectedCardId, revealPhase, busySelecting]);

  // Close rules help popover on Escape
  useEffect(() => {
    if (!showRulesHelp) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRulesHelp(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showRulesHelp]);

  // Drive the 6-step Card-Jitsu reveal sequence whenever a new round result arrives
  useEffect(() => {
    const lr = battle.lastRound;
    if (!lr) return;
    if (lr.round <= lastAnimatedRoundRef.current) return;

    lastAnimatedRoundRef.current = lr.round;
    clearTimers();

    const normalized: CardJitsuRoundRecord = {
      round: lr.round,
      myCard: {
        ...lr.myCard,
        color: getCardColor(lr.myCard),
      } as CardJitsuCardRef,
      oppCard: {
        ...lr.oppCard,
        color: getCardColor(lr.oppCard),
      } as CardJitsuCardRef,
      winner: lr.winner,
      reason: lr.reason,
      winningCondition: lr.winningCondition ?? null,
      winningCards: lr.winningCards ?? [],
    };

    setDisplayedRound(normalized);
    setPendingCardId(null);
    setPendingCardIdx(null);
    setShowResultsModal(false);
    setShowRulesHelp(false);

    if (reduceMotion) {
      setRevealPhase('result');
      const tEnd = window.setTimeout(() => {
        if (battle.status === 'finished') {
          if (battle.settlement?.didWin) dojoSfx.matchWin();
          else if (!battle.settlement?.isDraw) dojoSfx.matchLose();
          setShowResultsModal(true);
        } else {
          setRevealPhase('idle');
        }
      }, 1500);
      timersRef.current.push(tEnd);
      return;
    }

    // Step 1-2: Card flies to center (opponent card starts face-down showing ExactCardBack)
    setRevealPhase('fly');
    dojoSfx.cardSlide();

    // Step 3: Smooth 3D flip from ExactCardBack to frameless front card
    timersRef.current.push(
      window.setTimeout(() => {
        setRevealPhase('flip');
        dojoSfx.cardFlip();
      }, 420),
    );

    // Step 4: Fighter animations & Element Attack VFX
    timersRef.current.push(
      window.setTimeout(() => {
        setRevealPhase('attack');
        const winningEl: CardJitsuElement | null =
          normalized.winner === 'me'
            ? normalized.myCard.element
            : normalized.winner === 'opp'
              ? normalized.oppCard.element
              : null;
        if (winningEl === 'fire') dojoSfx.attackFire();
        else if (winningEl === 'water') dojoSfx.attackWater();
        else if (winningEl === 'snow') dojoSfx.attackSnow();
      }, 920),
    );

    // Step 5: Round outcome banner
    timersRef.current.push(
      window.setTimeout(() => {
        setRevealPhase('result');
        if (normalized.winner === 'me') dojoSfx.roundWin();
        else if (normalized.winner === 'opp') dojoSfx.roundLose();
        else dojoSfx.roundDraw();
      }, 1720),
    );

    // Step 6: Finish reveal → next round OR match results
    timersRef.current.push(
      window.setTimeout(() => {
        if (battle.status === 'finished') {
          if (battle.settlement?.didWin) dojoSfx.matchWin();
          else if (!battle.settlement?.isDraw) dojoSfx.matchLose();
          setShowResultsModal(true);
        } else {
          setRevealPhase('idle');
        }
      }, 3150),
    );

    return () => clearTimers();
  }, [battle.lastRound, battle.status, battle.settlement, reduceMotion]);

  // If match finished by forfeit without a new lastRound
  useEffect(() => {
    if (battle.status === 'finished' && !battle.lastRound) {
      setShowResultsModal(true);
    }
  }, [battle.status, battle.lastRound]);

  useEffect(() => () => clearTimers(), []);

  const myWonCards = useMemo(
    () => toWonCardsFallback(battle.myWonCards, battle.history, 'me'),
    [battle.myWonCards, battle.history],
  );
  const oppWonCards = useMemo(
    () => toWonCardsFallback(battle.oppWonCards, battle.history, 'opp'),
    [battle.oppWonCards, battle.history],
  );

  const winningCardKeySet = useMemo(() => {
    const s = new Set<string>();
    const list = battle.settlement?.winningCards || [];
    for (const c of list) s.add(`${c.round}_${c.cardId}`);
    return s;
  }, [battle.settlement?.winningCards]);

  // Fighter animation state class (player LEFT facing right, opponent RIGHT facing left)
  const myAnimClass = (() => {
    if (reduceMotion) return '';
    if (showResultsModal) {
      return battle.settlement?.didWin ? 'cj-victory' : 'cj-defeat';
    }
    if (revealPhase === 'attack' || revealPhase === 'result') {
      if (displayedRound?.winner === 'me') return 'cj-lunge-right';
      if (displayedRound?.winner === 'opp') return 'cj-hit-left';
      return 'cj-recoil-left';
    }
    if (pendingCardId || battle.mySelectedCardId) return 'cj-focus';
    return 'cj-idle';
  })();

  const oppAnimClass = (() => {
    if (reduceMotion) return '';
    if (showResultsModal) {
      return battle.settlement?.didWin ? 'cj-defeat' : 'cj-victory';
    }
    if (revealPhase === 'attack' || revealPhase === 'result') {
      if (displayedRound?.winner === 'opp') return 'cj-lunge-left';
      if (displayedRound?.winner === 'me') return 'cj-hit-right';
      return 'cj-recoil-right';
    }
    if (battle.oppLockedIn) return 'cj-focus';
    return 'cj-idle';
  })();

  const attackElement: CardJitsuElement | null =
    revealPhase === 'attack' && displayedRound && displayedRound.winner !== 'draw'
      ? displayedRound.winner === 'me'
        ? displayedRound.myCard.element
        : displayedRound.oppCard.element
      : null;

  const canSelect =
    battle.status === 'selecting' &&
    revealPhase === 'idle' &&
    !battle.mySelectedCardId &&
    !pendingCardId &&
    !busySelecting;

  const handleCardPick = (cardId: string, cardIdx: number) => {
    if (!canSelect) return;
    dojoSfx.cardSelect();
    setPendingCardId(cardId);
    setPendingCardIdx(cardIdx);
    onSelectCard(cardId);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setAudioSettings({ muted: next });
  };

  const myBelt = battle.me.beltId || 'none';
  const oppBelt = battle.opponent.beltId || (isSensei ? 'black' : 'none');
  const arenaBg = isSensei ? DOJO_ASSETS.senseiArena : DOJO_ASSETS.battleStage;

  // Center circular timer colors & radial sweep
  const isTimerActive = revealPhase === 'idle' && battle.status === 'selecting';
  const timerColor = !isTimerActive
    ? '#6E5A44'
    : secondsLeft <= 5
      ? '#C9382E'
      : secondsLeft <= 10
        ? '#D99422'
        : '#359449';
  const timerRingRadius = 38;
  const timerCircumference = 2 * Math.PI * timerRingRadius;
  const timerDashOffset = timerCircumference * (1 - (isTimerActive ? timerProgress : 1));

  // Status text shown concisely above the timer/tray
  const statusLine =
    revealPhase !== 'idle'
      ? 'חשיפת הקלפים!'
      : pendingCardId || battle.mySelectedCardId
        ? isBot || isSensei
          ? 'היריב בוחר מהלך...'
          : battle.oppLockedIn
            ? 'שני הצדדים מוכנים!'
            : 'ממתין לבחירת היריב...'
        : 'תורך — בחר קלף משמאל';

  // Always show 5 secret card back slots for opponent (never leaks card identity or count details)
  const opponentBackSlots = [0, 1, 2, 3, 4];

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-[#2C1C11] select-none"
      style={{
        /* Outer beveled cedar timber frame enclosing the whole Club Penguin battle window */
        border: 'clamp(5px, 0.7vw, 10px) solid #6E4A30',
        boxShadow: 'inset 0 0 0 3px #1C130C',
      }}
    >
      <style>{`
        @keyframes cjIdle {
          0%, 100% { transform: translateY(0) scaleY(1); }
          50% { transform: translateY(-5px) scaleY(1.018); }
        }
        @keyframes cjFocus {
          0%, 100% { transform: translateY(-2px) scale(1.02); }
          50% { transform: translateY(-8px) scale(1.045); }
        }
        @keyframes cjLungeRight {
          0% { transform: translateX(0) scale(1); }
          32% { transform: translateX(58px) scale(1.1); }
          68% { transform: translateX(24px) scale(1.04); }
          100% { transform: translateX(0) scale(1); }
        }
        @keyframes cjLungeLeft {
          0% { transform: translateX(0) scale(1); }
          32% { transform: translateX(-58px) scale(1.1); }
          68% { transform: translateX(-24px) scale(1.04); }
          100% { transform: translateX(0) scale(1); }
        }
        @keyframes cjHitLeft {
          0%, 100% { transform: translateX(0); filter: brightness(1); }
          22% { transform: translateX(-30px) rotate(-5deg); filter: brightness(1.45); }
          48% { transform: translateX(-14px) rotate(3deg); }
          74% { transform: translateX(-20px) rotate(-2deg); }
        }
        @keyframes cjHitRight {
          0%, 100% { transform: translateX(0); filter: brightness(1); }
          22% { transform: translateX(30px) rotate(5deg); filter: brightness(1.45); }
          48% { transform: translateX(14px) rotate(-3deg); }
          74% { transform: translateX(20px) rotate(2deg); }
        }
        @keyframes cjVictoryBounce {
          0%, 100% { transform: translateY(0) scale(1.04); }
          50% { transform: translateY(-16px) scale(1.08); }
        }
        @keyframes cjAttackWave {
          0% { opacity: 0; transform: scale(0.45); }
          28% { opacity: 0.96; transform: scale(1.05); }
          100% { opacity: 0; transform: scale(1.42); }
        }
        @keyframes cjAttackRing {
          0% { opacity: 0.9; transform: scale(0.5); }
          100% { opacity: 0; transform: scale(1.55); }
        }
        @keyframes cjBurstParticle {
          0% { opacity: 0; transform: scale(0.4); }
          35% { opacity: 1; transform: scale(1.15); }
          100% { opacity: 0; transform: scale(0.3); }
        }
        @keyframes cjSpecialAura {
          0%, 100% { opacity: 0.45; transform: scale(0.95); }
          50% { opacity: 0.85; transform: scale(1.12); }
        }
        @keyframes cjSparkPop {
          0%, 100% { opacity: 0.35; transform: scale(0.6) rotate(0deg); }
          50% { opacity: 1; transform: scale(1.22) rotate(28deg); }
        }
        @keyframes cjCardFlyLeft {
          0% { transform: translate(-110px, 160px) scale(0.62) rotate(-10deg); opacity: 0.3; }
          100% { transform: translate(0, 0) scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes cjCardFlyRight {
          0% { transform: translate(110px, 160px) scale(0.62) rotate(10deg); opacity: 0.3; }
          100% { transform: translate(0, 0) scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes cjDustMote {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.22; }
          50% { transform: translate3d(10px, -14px, 0); opacity: 0.65; }
        }
        .cj-idle { animation: cjIdle 2.9s ease-in-out infinite; }
        .cj-focus { animation: cjFocus 1.1s ease-in-out infinite; }
        .cj-lunge-right { animation: cjLungeRight 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .cj-lunge-left { animation: cjLungeLeft 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .cj-hit-left { animation: cjHitLeft 0.65s ease-in-out forwards; }
        .cj-hit-right { animation: cjHitRight 0.65s ease-in-out forwards; }
        .cj-recoil-left { animation: cjHitLeft 0.38s ease-out forwards; }
        .cj-recoil-right { animation: cjHitRight 0.38s ease-out forwards; }
        .cj-victory { animation: cjVictoryBounce 1.15s ease-in-out infinite; }
        .cj-defeat { opacity: 0.74; filter: grayscale(0.4); transform: translateY(8px) scale(0.95); transition: all 0.35s ease; }
        .cj-attack-wave { animation: cjAttackWave 0.85s ease-out forwards; }
        .cj-attack-ring { animation: cjAttackRing 0.82s ease-out forwards; }
        .cj-burst-particle { animation: cjBurstParticle 0.8s ease-out forwards; }
        .cj-special-aura { animation: cjSpecialAura 1.4s ease-in-out infinite; }
        .cj-spark-pop { animation: cjSparkPop 1.15s ease-in-out infinite; }
        .cj-fly-me { animation: cjCardFlyLeft 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .cj-fly-opp { animation: cjCardFlyRight 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .cj-dust-mote { animation: cjDustMote 5.8s ease-in-out infinite; }
        .cj-flip-scene { perspective: 1100px; }
        .cj-flip-inner {
          position: relative;
          transform-style: preserve-3d;
          transition: transform 0.46s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
        }
        .cj-flip-inner.is-flipped { transform: rotateY(180deg); }
        .cj-flip-inner.no-motion { transition: none; }
        .cj-flip-face {
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .cj-flip-face-front {
          position: absolute;
          inset: 0;
          transform: rotateY(180deg);
        }
        @media (prefers-reduced-motion: reduce) {
          .cj-idle, .cj-focus, .cj-victory, .cj-special-aura, .cj-spark-pop, .cj-dust-mote {
            animation: none !important;
          }
        }
      `}</style>

      {/* Inner framed Dojo world */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#3A2516]">
        {/* 1. Authentic GAMEZONE Dojo Arena Backdrop with warm lantern light */}
        <img
          src={arenaBg}
          alt={isSensei ? 'זירת סנסיי' : 'זירת Card-Jitsu'}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          referrerPolicy="no-referrer"
        />
        {/* Warm sunlit Dojo atmosphere tint matching Club Penguin reference */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isSensei
              ? 'linear-gradient(180deg, rgba(44,24,14,0.34) 0%, rgba(120,76,34,0.08) 44%, rgba(36,22,12,0.38) 100%)'
              : 'linear-gradient(180deg, rgba(66,40,20,0.2) 0%, rgba(255,226,158,0.12) 48%, rgba(62,38,18,0.28) 100%)',
          }}
        />
        {/* Warm tatami floor band matching the bright lower training deck in the reference */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%]"
          style={{
            background: isSensei
              ? 'linear-gradient(180deg, transparent 0%, rgba(108,74,42,0.28) 45%, rgba(44,26,14,0.72) 100%)'
              : 'linear-gradient(180deg, transparent 0%, rgba(244,218,154,0.26) 42%, rgba(212,174,104,0.52) 100%)',
          }}
        />
        {/* Subtle floating golden dust motes */}
        {!reduceMotion &&
          [
            { left: '18%', top: '26%', delay: '0s', s: 4 },
            { left: '34%', top: '18%', delay: '1.2s', s: 3 },
            { left: '52%', top: '28%', delay: '2.4s', s: 4 },
            { left: '68%', top: '20%', delay: '0.7s', s: 3 },
            { left: '82%', top: '30%', delay: '3.1s', s: 4 },
          ].map((m, idx) => (
            <span
              key={idx}
              className="cj-dust-mote pointer-events-none absolute rounded-full bg-[#FFF6C8]"
              style={{
                left: m.left,
                top: m.top,
                width: m.s,
                height: m.s,
                animationDelay: m.delay,
              }}
            />
          ))}

        {/* 2. Top Hanging Wooden Beam with '?' Rules Tab & Circular (X) Close Button */}
        <header className="relative z-30 flex items-start justify-between px-2 pt-0 sm:px-4">
          {/* Left Won Cards Rack (Player's collected cards) */}
          <div className="mt-2 sm:mt-2.5">
            <WonCardsRack
              wonCards={myWonCards}
              winningCardIds={winningCardKeySet}
              side="me"
              align="left"
              theme="dojo"
            />
          </div>

          {/* Center Club Penguin Hanging Wooden Beam + '?' Help Tab */}
          <div className="relative flex flex-col items-center">
            <div
              className="hidden sm:block h-3 w-[clamp(220px,34vw,440px)] rounded-b-[2px]"
              style={{
                background: 'linear-gradient(180deg, #A87C56 0%, #7C5538 62%, #553823 100%)',
                borderLeft: '3px solid #1C130C',
                borderRight: '3px solid #1C130C',
                borderBottom: '3px solid #1C130C',
                boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.32), 0 4px 8px rgba(0,0,0,0.3)',
              }}
            />
            <div className="flex items-center gap-2 -mt-0.5 sm:-mt-1">
              <button
                type="button"
                onClick={() => setShowRulesHelp((v) => !v)}
                aria-label="חוקי המשחק"
                aria-expanded={showRulesHelp}
                className="flex h-9 min-w-[48px] sm:h-10 sm:min-w-[60px] cursor-pointer items-center justify-center rounded-b-lg px-2.5 font-display text-lg sm:text-xl text-[#FFF3D1] transition-transform duration-150 hover:brightness-110 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-300"
                style={{
                  background: 'linear-gradient(180deg, #9C724E 0%, #6D482E 70%, #4E311E 100%)',
                  border: '3px solid #1C130C',
                  borderTop: 'none',
                  boxShadow: 'inset 0 1px 0 rgba(255,228,196,0.28), 0 4px 8px rgba(0,0,0,0.35)',
                  textShadow: '0 2px 0 #1C130C',
                }}
              >
                ?
              </button>
              <span
                dir="rtl"
                className="hidden min-[440px]:inline-block rounded-b-md px-2.5 py-1 text-[11px] sm:text-xs font-black text-[#FFF5DD] tabular-nums"
                style={{
                  background: 'linear-gradient(180deg, #7C5538 0%, #4F321E 100%)',
                  border: '2.5px solid #1C130C',
                  borderTop: 'none',
                  boxShadow: '0 3px 6px rgba(0,0,0,0.32)',
                }}
              >
                סיבוב {battle.round}
              </span>
            </div>

            {/* Compact rules popover anchored to '?' tab */}
            {showRulesHelp && (
              <div
                dir="rtl"
                role="region"
                aria-label="חוקי Card-Jitsu"
                className="absolute top-12 left-1/2 z-50 w-[min(92vw,320px)] -translate-x-1/2 rounded-xl border-[3px] border-[#1C130C] bg-gradient-to-b from-[#FAF5E8] to-[#E9DFC8] p-3.5 text-center text-[#261910] shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
              >
                <div className="font-display text-sm text-[#6B3A14] mb-2">כללי הקרב</div>
                <div className="flex items-center justify-center gap-2 text-xs font-bold mb-2">
                  <span className="flex items-center gap-1">
                    <ElementEmblem element="fire" className="h-3.5 w-3.5" /> אש &gt; שלג
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1">
                    <ElementEmblem element="snow" className="h-3.5 w-3.5" /> שלג &gt; מים
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1">
                    <ElementEmblem element="water" className="h-3.5 w-3.5" /> מים &gt; אש
                  </span>
                </div>
                <p className="text-[11.5px] leading-snug text-[#4E3A28]">
                  באותו יסוד — המספר הגבוה מנצח. לניצחון בקרב: 3 יסודות שונים ב-3 צבעים, או 3 קלפים מאותו יסוד ב-3 צבעים.
                </p>
                <button
                  type="button"
                  onClick={() => setShowRulesHelp(false)}
                  className="mt-2.5 cursor-pointer rounded-md border-2 border-[#261910] bg-[#E8C56A] px-3 py-1 text-[11px] font-black text-[#261910] hover:brightness-105"
                >
                  הבנתי
                </button>
              </div>
            )}
          </div>

          {/* Right side: Opponent Won Cards + Mute + Circular Brown Club Penguin (X) Close Button */}
          <div className="mt-2 sm:mt-2.5 flex items-start gap-1.5 sm:gap-2">
            <WonCardsRack
              wonCards={oppWonCards}
              winningCardIds={winningCardKeySet}
              side="opp"
              align="right"
              theme="dojo"
            />
            <div className="flex flex-col gap-1.5">
              {!showResultsModal && (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  aria-label="צא מהקרב"
                  className="flex h-10 w-10 sm:h-11 sm:w-11 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-300"
                  style={{
                    background: 'linear-gradient(180deg, #B98E66 0%, #81593A 60%, #5B3C25 100%)',
                    border: '3px solid #1C130C',
                    boxShadow: 'inset 0 2px 0 rgba(255,232,202,0.35), 0 3px 6px rgba(0,0,0,0.4)',
                  }}
                >
                  <X className="h-5 w-5 stroke-[3.2] text-[#22150D]" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'בטל השתקה' : 'השתק צליל'}
                className="flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-300"
                style={{
                  background: 'linear-gradient(180deg, #EDE3CC 0%, #CFC1A2 100%)',
                  border: '2.5px solid #261910',
                  boxShadow: '0 3px 5px rgba(0,0,0,0.32)',
                }}
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-[#4C3422]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#4C3422]" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* 3. Main Battle Arena Stage: Player LEFT facing right, Opponent RIGHT facing left */}
        <main className="relative z-10 flex min-h-0 flex-1 items-end justify-center overflow-visible">
          {/* LEFT Fighter: Current Player (ALWAYS on LEFT, facing RIGHT) */}
          <div
            className={`pointer-events-none absolute left-[4%] sm:left-[12%] lg:left-[19%] bottom-[26px] sm:bottom-[34px] flex flex-col items-center ${myAnimClass}`}
            style={{ transformOrigin: 'center bottom' }}
          >
            <div className="relative z-20 flex items-end justify-center -mb-[18px] sm:-mb-[24px] scale-[0.76] sm:scale-[0.98] lg:scale-[1.18] origin-bottom">
              <WorldAvatar
                username={battle.me.username}
                level={battle.me.level}
                facing="right"
                size="xl"
                showLabel={false}
                avatarSpecies={battle.me.avatarSpecies}
                avatarColor={battle.me.avatarColor}
                avatarEyeColor={battle.me.avatarEyeColor}
                avatarEyes={battle.me.avatarEyes}
                avatarExpression={battle.me.avatarExpression}
                avatarHat={battle.me.avatarHat}
                avatarOutfit={battle.me.avatarOutfit}
                avatarShirt={battle.me.avatarShirt}
                avatarPants={battle.me.avatarPants}
                avatarShoes={battle.me.avatarShoes}
                avatarGlasses={battle.me.avatarGlasses}
                avatarCostume={battle.me.avatarCostume}
                avatarAccessory={battle.me.avatarAccessory}
              />
            </div>
            <DojoFighterPedestal side="left" />
          </div>

          {/* RIGHT Fighter: Opponent (ALWAYS on RIGHT, facing LEFT / authentic Sensei sprite) */}
          <div
            className={`pointer-events-none absolute right-[4%] sm:right-[12%] lg:right-[19%] bottom-[26px] sm:bottom-[34px] flex flex-col items-center ${oppAnimClass}`}
            style={{ transformOrigin: 'center bottom' }}
          >
            {isSensei ? (
              <div className="relative z-20 flex items-end justify-center -mb-[18px] sm:-mb-[24px]">
                <img
                  src={battle.opponent.imageSrc || SENSEI_IMAGE_SRC}
                  alt={battle.opponent.username}
                  referrerPolicy="no-referrer"
                  className="h-[clamp(140px,22vw,248px)] w-auto object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.52)]"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="relative z-20 flex items-end justify-center -mb-[18px] sm:-mb-[24px] scale-[0.76] sm:scale-[0.98] lg:scale-[1.18] origin-bottom">
                <WorldAvatar
                  username={battle.opponent.username}
                  level={battle.opponent.level}
                  facing="left"
                  size="xl"
                  showLabel={false}
                  avatarSpecies={battle.opponent.avatarSpecies}
                  avatarColor={battle.opponent.avatarColor}
                  avatarEyeColor={battle.opponent.avatarEyeColor}
                  avatarEyes={battle.opponent.avatarEyes}
                  avatarExpression={battle.opponent.avatarExpression}
                  avatarHat={battle.opponent.avatarHat}
                  avatarOutfit={battle.opponent.avatarOutfit}
                  avatarShirt={battle.opponent.avatarShirt}
                  avatarPants={battle.opponent.avatarPants}
                  avatarShoes={battle.opponent.avatarShoes}
                  avatarGlasses={battle.opponent.avatarGlasses}
                  avatarCostume={battle.opponent.avatarCostume}
                  avatarAccessory={battle.opponent.avatarAccessory}
                />
              </div>
            )}
            <DojoFighterPedestal side="right" />
          </div>

          {/* Center Elemental Clash VFX (Fire / Water / Snow) */}
          {attackElement && !reduceMotion && <ElementalClashBurst element={attackElement} />}

          {/* Center Reveal Arena: Player frameless card LEFT, Opponent secret back → 3D flip to frameless card RIGHT */}
          {revealPhase !== 'idle' && displayedRound && (
            <div className="relative z-30 mb-[clamp(48px,7vh,76px)] flex flex-col items-center gap-2.5 px-2">
              <div dir="ltr" className="flex items-center justify-center gap-4 sm:gap-10">
                {/* Player revealed card (LEFT) */}
                <div key={`me_${displayedRound.round}`} className="relative cj-fly-me">
                  {(displayedRound.myCard.rarity === 'legendary' ||
                    displayedRound.myCard.rarity === 'epic') &&
                    !reduceMotion && <SpecialCardSparks rarity={displayedRound.myCard.rarity} />}
                  <CardJitsuCard
                    id={displayedRound.myCard.id}
                    name={displayedRound.myCard.name}
                    imageUrl={displayedRound.myCard.imageUrl}
                    element={displayedRound.myCard.element}
                    power={displayedRound.myCard.power}
                    color={displayedRound.myCard.color}
                    rarity={displayedRound.myCard.rarity}
                    size="lg"
                    frameless
                    highlighted={revealPhase === 'result' && displayedRound.winner === 'me'}
                  />
                </div>

                {/* VS emblem in Dojo wood style */}
                <div
                  className="flex h-11 w-11 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-full font-display text-sm sm:text-lg text-[#FFF3D1] shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                  style={{
                    background: 'linear-gradient(180deg, #9C724E 0%, #5F3D25 100%)',
                    border: '3px solid #1C130C',
                  }}
                >
                  VS
                </div>

                {/* Opponent revealed card (RIGHT) — smooth 3D flip from official ExactCardBack */}
                <div key={`opp_${displayedRound.round}`} className="relative cj-fly-opp">
                  {revealPhase !== 'fly' &&
                    (displayedRound.oppCard.rarity === 'legendary' ||
                      displayedRound.oppCard.rarity === 'epic') &&
                    !reduceMotion && <SpecialCardSparks rarity={displayedRound.oppCard.rarity} />}
                  <div className="cj-flip-scene">
                    <div
                      className={`cj-flip-inner ${revealPhase !== 'fly' ? 'is-flipped' : ''} ${
                        reduceMotion ? 'no-motion' : ''
                      }`}
                    >
                      <div className="cj-flip-face">
                        <CardJitsuCard
                          id={displayedRound.oppCard.id}
                          name={displayedRound.oppCard.name}
                          element={displayedRound.oppCard.element}
                          power={displayedRound.oppCard.power}
                          color={displayedRound.oppCard.color}
                          rarity={displayedRound.oppCard.rarity}
                          size="lg"
                          frameless
                          faceDown
                        />
                      </div>
                      <div className="cj-flip-face cj-flip-face-front">
                        <CardJitsuCard
                          id={displayedRound.oppCard.id}
                          name={displayedRound.oppCard.name}
                          imageUrl={displayedRound.oppCard.imageUrl}
                          element={displayedRound.oppCard.element}
                          power={displayedRound.oppCard.power}
                          color={displayedRound.oppCard.color}
                          rarity={displayedRound.oppCard.rarity}
                          size="lg"
                          frameless
                          highlighted={revealPhase === 'result' && displayedRound.winner === 'opp'}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {revealPhase === 'result' && (
                <div
                  dir="rtl"
                  className="rounded-xl border-[3px] border-[#1C130C] px-5 py-2 text-center shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                  style={{
                    background:
                      displayedRound.winner === 'me'
                        ? 'linear-gradient(180deg, #4FB06B 0%, #2E7B46 100%)'
                        : displayedRound.winner === 'opp'
                          ? 'linear-gradient(180deg, #D95B50 0%, #9E2E26 100%)'
                          : 'linear-gradient(180deg, #9C7A58 0%, #6A4E34 100%)',
                  }}
                >
                  <div className="font-display text-base sm:text-lg text-[#FFFDF5] drop-shadow-[0_1px_0_#1C130C]">
                    {displayedRound.winner === 'me'
                      ? 'ניצחת בסיבוב!'
                      : displayedRound.winner === 'opp'
                        ? 'היריב ניצח בסיבוב'
                        : 'תיקו! אין נקודה בסיבוב'}
                  </div>
                  <div className="text-xs font-bold text-[#FFF3D8]">{displayedRound.reason}</div>
                </div>
              )}
            </div>
          )}

          {/* Opponent locked-in secret card preview floating subtly in center-right (ALWAYS face-down!) */}
          {revealPhase === 'idle' && !showResultsModal && battle.oppLockedIn && (
            <div className="pointer-events-none relative z-20 mb-[clamp(56px,9vh,92px)] flex flex-col items-center gap-1.5">
              <div className="cj-fly-opp h-[116px] w-[78px] sm:h-[146px] sm:w-[98px] drop-shadow-[0_10px_18px_rgba(0,0,0,0.48)]">
                <ExactCardBack alt="קלף סגור של היריב" />
              </div>
              <span
                dir="rtl"
                className="rounded-md border-2 border-[#1C130C] bg-[#FAF4E4] px-2.5 py-0.5 text-[11px] font-black text-[#261910] shadow"
              >
                היריב בחר קלף!
              </span>
            </div>
          )}

          {/* Quiet concise status banner above center timer when selecting */}
          {revealPhase === 'idle' && !showResultsModal && !battle.oppLockedIn && (
            <div
              dir="rtl"
              className="pointer-events-none relative z-20 mb-[clamp(48px,7vh,68px)] rounded-lg border-2 border-[#1C130C]/85 bg-[#FAF4E4]/95 px-3 py-1 text-[11px] sm:text-xs font-black text-[#2B1D12] shadow-md"
            >
              {statusLine}
            </div>
          )}

          {/* 4. Iconic Club Penguin Center Circular Countdown Timer overlapping top rail of the bottom card tray */}
          <div
            className="pointer-events-none absolute -bottom-[28px] sm:-bottom-[clamp(34px,3.8vw,44px)] left-1/2 z-40 -translate-x-1/2"
            aria-label={`זמן נותר: ${isTimerActive ? secondsLeft : 0} שניות`}
          >
            <div
              className={`relative flex h-[clamp(66px,7.5vw,92px)] w-[clamp(66px,7.5vw,92px)] items-center justify-center rounded-full shadow-[0_6px_14px_rgba(0,0,0,0.48)] ${
                isTimerActive && secondsLeft <= 5 && !reduceMotion ? 'animate-pulse' : ''
              }`}
              style={{
                background: 'linear-gradient(180deg, #9F744F 0%, #6D482E 65%, #4A2F1C 100%)',
                border: '4px solid #1C130C',
              }}
            >
              <svg viewBox="0 0 92 92" className="absolute inset-0 h-full w-full -rotate-90 p-[5px]">
                {/* Inner colored dial disc */}
                <circle
                  cx="46"
                  cy="46"
                  r={timerRingRadius}
                  fill={timerColor}
                  stroke="#1C130C"
                  strokeWidth="3.5"
                />
                {/* Smooth draining progress arc */}
                <circle
                  cx="46"
                  cy="46"
                  r={timerRingRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={timerCircumference}
                  strokeDashoffset={timerDashOffset}
                />
              </svg>
              <span
                className="relative z-10 font-num text-[clamp(24px,3vw,36px)] font-black leading-none text-white tabular-nums"
                style={{
                  textShadow:
                    '-1.5px -1.5px 0 #1C130C, 1.5px -1.5px 0 #1C130C, -1.5px 1.5px 0 #1C130C, 1.5px 1.5px 0 #1C130C, 0 3px 0 #1C130C',
                }}
              >
                {isTimerActive ? secondsLeft : '—'}
              </span>
            </div>
          </div>
        </main>

        {/* 5. Bottom Wooden-Framed Parchment Card Tray (Player cards LEFT, Opponent secret backs RIGHT) */}
        <footer
          dir="ltr"
          className="relative z-30 shrink-0 px-1.5 sm:px-4 pb-1 sm:pb-2"
        >
          {/* Overhanging wooden top plank rail */}
          <div
            className="relative z-20 -mx-1 h-3 sm:h-4 rounded-[2px]"
            style={{
              background: 'linear-gradient(180deg, #AD8360 0%, #7C5538 60%, #523622 100%)',
              border: '3px solid #1C130C',
              boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.34), 0 3px 0 rgba(28,19,12,0.28)',
            }}
          />

          {/* Recessed Warm Rice-Paper Parchment Panel with side wood posts */}
          <div className="relative flex items-stretch">
            {/* Left vertical wood post */}
            <div
              className="w-2.5 sm:w-3.5 shrink-0"
              style={{
                background: 'linear-gradient(90deg, #523622 0%, #835B3D 50%, #63422B 100%)',
                borderLeft: '3px solid #1C130C',
                borderRight: '2.5px solid #1C130C',
              }}
            />

            {/* Two-Zone Parchment Hand Tray */}
            <div
              className="relative grid flex-1 grid-cols-1 gap-2 px-2 pb-2.5 pt-8 sm:grid-cols-[1.22fr_auto_0.92fr] sm:items-end sm:gap-3 sm:px-4 sm:pb-3 sm:pt-4 lg:gap-5 lg:px-6"
              style={{
                background: 'linear-gradient(180deg, #F5F1E6 0%, #ECE6D6 68%, #DFD6BF 100%)',
                boxShadow:
                  'inset 0 5px 10px rgba(74,52,32,0.16), inset 0 -4px 8px rgba(74,52,32,0.12)',
              }}
            >
              {/* LEFT ZONE: Player Name + Player's 5 Frameless Playable Cards */}
              <div className="flex min-w-0 flex-col items-start gap-1.5">
                <div className="flex w-full items-center justify-between gap-2 px-0.5">
                  <div className="flex min-w-0 items-center justify-start gap-1.5">
                    <DojoBeltGraphic beltId={myBelt} size="xs" isNinja={battle.me.isNinja} />
                    <span className="truncate font-display text-sm sm:text-base md:text-lg text-[#1F160F] leading-none">
                      {battle.me.username}
                    </span>
                    <span
                      dir="rtl"
                      className="hidden md:inline text-[11px] font-bold text-[#6E563F] whitespace-nowrap"
                    >
                      · {battle.me.isNinja ? 'נינג׳ה מאסטר' : BELT_MAP[myBelt].label}
                    </span>
                  </div>
                  <span
                    dir="rtl"
                    className="hidden sm:inline text-[11px] font-bold text-[#5C442E] tabular-nums whitespace-nowrap"
                  >
                    בחפיסה: {battle.deckRemaining}
                  </span>
                </div>

                {/* Player's 5 frameless cards */}
                <div className="flex w-full items-end justify-start gap-1.5 sm:gap-2.5 md:gap-3 overflow-x-auto pb-0.5 pt-2">
                  {battle.myHand.map((card, idx) => {
                    const firstServerSelectedIdx = battle.mySelectedCardId
                      ? battle.myHand.findIndex((c) => c.id === battle.mySelectedCardId)
                      : -1;
                    const isChosen =
                      pendingCardIdx !== null
                        ? pendingCardIdx === idx
                        : firstServerSelectedIdx === idx;
                    return (
                      <CardJitsuCard
                        key={`${card.id}_${idx}`}
                        id={card.id}
                        name={card.name}
                        imageUrl={card.imageUrl}
                        element={card.element}
                        power={card.power}
                        color={getCardColor(card)}
                        rarity={card.rarity}
                        size="md"
                        frameless
                        selected={isChosen}
                        disabled={!canSelect && !isChosen}
                        onClick={() => handleCardPick(card.id, idx)}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Subtle Vertical Divider separating Player's cards from Opponent's cards */}
              <div
                aria-hidden="true"
                className="hidden sm:block self-stretch my-1 w-[2px] rounded-full bg-[#3E2A1A]/20"
              />

              {/* RIGHT ZONE: Opponent Name + Opponent's 5 Secret Face-Down Cards */}
              <div className="flex min-w-0 flex-col items-end gap-1.5">
                <div className="flex w-full items-center justify-end gap-1.5 px-0.5">
                  {!battle.opponentConnected && !isBot && !isSensei && (
                    <span className="flex items-center gap-1 text-[10px] font-black text-[#A32B23] whitespace-nowrap">
                      <WifiOff className="h-3 w-3" />
                      מנותק
                    </span>
                  )}
                  {(isBot || isSensei) && (
                    <span
                      dir="rtl"
                      className="hidden md:inline text-[11px] font-bold text-[#6E563F] whitespace-nowrap"
                    >
                      {isSensei ? 'מאסטר הדוג׳ו' : 'יריב מחשב'} ·
                    </span>
                  )}
                  <span className="truncate font-display text-sm sm:text-base md:text-lg text-[#1F160F] leading-none">
                    {battle.opponent.username}
                  </span>
                  <DojoBeltGraphic
                    beltId={oppBelt}
                    size="xs"
                    isNinja={battle.opponent.isNinja}
                  />
                </div>

                {/* Opponent's 5 secret face-down card backs (never shows card identity before reveal!) */}
                <div className="flex w-full items-end justify-end gap-1 sm:gap-1.5 md:gap-2 pb-0.5 pt-2">
                  {opponentBackSlots.map((slotIdx) => {
                    const lifted = battle.oppLockedIn && slotIdx === 2;
                    return (
                      <div
                        key={slotIdx}
                        className={`relative w-[clamp(36px,5.6vw,78px)] aspect-[2/3] shrink-0 transition-transform duration-200 ${
                          lifted ? '-translate-y-2.5 scale-[1.06]' : ''
                        }`}
                      >
                        <ExactCardBack alt="קלף סודי של היריב" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right vertical wood post */}
            <div
              className="w-2.5 sm:w-3.5 shrink-0"
              style={{
                background: 'linear-gradient(90deg, #63422B 0%, #835B3D 50%, #523622 100%)',
                borderLeft: '2.5px solid #1C130C',
                borderRight: '3px solid #1C130C',
              }}
            />
          </div>

          {/* Bottom overhanging wooden rail */}
          <div
            className="relative z-20 -mx-1 h-3 sm:h-3.5 rounded-[2px]"
            style={{
              background: 'linear-gradient(180deg, #946B49 0%, #63412A 58%, #41291A 100%)',
              border: '3px solid #1C130C',
              boxShadow: 'inset 0 2px 0 rgba(255,228,196,0.24)',
            }}
          />
        </footer>

        {/* Inline Forfeit Confirmation Modal (Club Penguin Dojo wood-and-parchment style) */}
        {confirmLeave && (
          <div
            dir="rtl"
            className="absolute inset-0 z-50 flex items-center justify-center bg-[#1C120B]/65 p-4 backdrop-blur-[2px]"
            onClick={() => setConfirmLeave(false)}
          >
            <div
              className="w-full max-w-sm rounded-xl border-[4px] border-[#1C130C] bg-gradient-to-b from-[#FAF5E8] to-[#E6DCC3] p-6 text-center text-[#24160C] shadow-[0_14px_30px_rgba(0,0,0,0.5)]"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-display text-xl text-[#5F3314]">לצאת מהקרב?</h3>
              <p className="mt-2 text-sm font-medium text-[#4E3B29]">
                יציאה לפני סיום הקרב תיחשב כהפסד טכני.
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  className="cursor-pointer rounded-lg border-[2.5px] border-[#261910] bg-gradient-to-b from-[#FAF6EB] to-[#E4D8BE] px-4 py-2 text-sm font-bold text-[#261910] shadow-[0_3px_0_#261910] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                >
                  המשך לשחק
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmLeave(false);
                    onForfeit();
                  }}
                  className="cursor-pointer rounded-lg border-[2.5px] border-[#3B1612] bg-gradient-to-b from-[#DE675B] to-[#B13B30] px-4 py-2 text-sm font-bold text-[#FFF8F3] shadow-[0_3px_0_#3B1612] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                >
                  פרוש מהקרב
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Match Results Modal (Club Penguin Dojo wood-and-parchment style with frameless winning cards) */}
        {showResultsModal && battle.settlement && (
          <div
            dir="rtl"
            className="absolute inset-0 z-50 flex items-center justify-center bg-[#1C120B]/70 p-4 backdrop-blur-[3px]"
          >
            <div className="w-full max-w-lg rounded-xl border-[4px] border-[#1C130C] bg-gradient-to-b from-[#FAF5E8] to-[#E5DAC0] p-6 text-center text-[#24160C] shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
              <div
                className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-xl border-[3px] border-[#1C130C] shadow-[0_3px_0_#1C130C]"
                style={{
                  background: battle.settlement.didWin
                    ? 'linear-gradient(180deg, #F9D26B 0%, #DE9528 100%)'
                    : battle.settlement.isDraw
                      ? 'linear-gradient(180deg, #7DC2EE 0%, #3A89C4 100%)'
                      : 'linear-gradient(180deg, #E27A70 0%, #B44137 100%)',
                }}
              >
                {battle.settlement.didWin ? (
                  <Trophy className="h-9 w-9 text-[#2A190C]" />
                ) : battle.settlement.isDraw ? (
                  <Sparkles className="h-9 w-9 text-white" />
                ) : (
                  <Award className="h-9 w-9 text-white" />
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-3xl text-[#4E280E]">
                {battle.settlement.didWin
                  ? isSensei
                    ? 'הבסת את סנסיי!'
                    : 'ניצחון בקרב Card-Jitsu!'
                  : battle.settlement.isDraw
                    ? 'הקרב הסתיים בתיקו!'
                    : isSensei
                      ? 'סנסיי ניצח — נסה שוב!'
                      : 'היריב ניצח הפעם'}
              </h2>

              {battle.settlement.winCondition && (
                <p className="mt-1 text-sm font-bold text-[#7A4B1A]">
                  {battle.settlement.winCondition === 'three_elements'
                    ? 'השגת שלישיית יסודות (אש, מים ושלג) בשלושה צבעים שונים!'
                    : 'השגת שלישייה מאותו יסוד בשלושה צבעים שונים!'}
                </p>
              )}

              {/* Winning 3 cards showcase (frameless, preserving element & power badge) */}
              {battle.settlement.winningCards && battle.settlement.winningCards.length > 0 && (
                <div className="mt-4 flex items-center justify-center gap-3">
                  {battle.settlement.winningCards.map((wc, idx) => (
                    <CardJitsuCard
                      key={`${wc.round}_${wc.cardId}_${idx}`}
                      id={wc.cardId}
                      name={wc.name}
                      imageUrl={wc.imageUrl}
                      element={wc.element}
                      power={wc.power}
                      color={wc.color}
                      rarity={wc.rarity}
                      size="sm"
                      frameless
                      highlighted
                    />
                  ))}
                </div>
              )}

              {/* Rewards summary */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-lg border-2 border-[#2A1E15]/35 bg-[#EFE6D0] p-3 shadow-inner">
                <div>
                  <div className="text-[11px] font-bold text-[#6A5138]">מטבעות</div>
                  <div className="font-num text-lg font-black text-[#A15E0C] tabular-nums">
                    +{battle.settlement.coinsEarned}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[#6A5138]">XP</div>
                  <div className="font-num text-lg font-black text-[#1E6091] tabular-nums">
                    +{battle.settlement.xpEarned}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[#6A5138]">נק׳ חגורה</div>
                  <div className="font-num text-lg font-black text-[#266E3C] tabular-nums">
                    +{battle.settlement.beltPointsEarned || 0}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {battle.settlement.ninjaUnlocked && onOpenNinjaCeremony ? (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseFinished();
                      onOpenNinjaCeremony();
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border-[2.5px] border-[#24160C] bg-gradient-to-b from-[#F6C85F] to-[#DE9629] px-5 py-2.5 text-sm font-bold text-[#23150B] shadow-[0_3px_0_#24160C] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                  >
                    <Sparkles className="h-4 w-4" />
                    טקס קבלת מסכת הנינג׳ה!
                  </button>
                ) : battle.settlement.beltPromoted &&
                  battle.settlement.previousBeltId &&
                  battle.settlement.newBeltId &&
                  onOpenBeltCeremony ? (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseFinished();
                      onOpenBeltCeremony(
                        battle.settlement!.previousBeltId!,
                        battle.settlement!.newBeltId!,
                      );
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border-[2.5px] border-[#24160C] bg-gradient-to-b from-[#F6C85F] to-[#DE9629] px-5 py-2.5 text-sm font-bold text-[#23150B] shadow-[0_3px_0_#24160C] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                  >
                    <Award className="h-4 w-4" />
                    טקס עליית חגורה!
                  </button>
                ) : null}

                {onPlayAgain && (
                  <button
                    type="button"
                    onClick={() => {
                      onCloseFinished();
                      onPlayAgain();
                    }}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border-[2.5px] border-[#172B3A] bg-gradient-to-b from-[#5AA9DB] to-[#2D78AB] px-5 py-2.5 text-sm font-bold text-[#FFFDF7] shadow-[0_3px_0_#172B3A] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                  >
                    <RotateCcw className="h-4 w-4" />
                    שחק שוב
                  </button>
                )}

                <button
                  type="button"
                  onClick={onCloseFinished}
                  className="cursor-pointer rounded-lg border-[2.5px] border-[#2A1E15] bg-gradient-to-b from-[#FAF6EB] to-[#E4D8BE] px-5 py-2.5 text-sm font-bold text-[#261910] shadow-[0_3px_0_#2A1E15] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
                >
                  חזרה לדוג׳ו
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
