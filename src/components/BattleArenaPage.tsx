import React, { useEffect, useMemo, useState } from 'react';
import { GameCoinIcon } from './GameCoinIcon';
import { ExactCardBack } from './storybookTheme';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Crown,
  Eye,
  Flame,
  Flag,
  History,
  Loader2,
  Shield,
  Snowflake,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Users,
  Waves,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BATTLE_ARENA_IMAGE } from '../data/defaultCatalog';
import { WORLD_ROOM_IMAGES } from '../data/worldCatalog';
import {
  xpForLevel,
  type ActiveBattleSnapshot,
  type BattleChallenge,
  type BattleHistoryItem,
  type CardElement,
  type CatalogCard,
  type PublicProfile,
  type UserPrivate,
} from '../types';
import { CardVisual } from './CardVisual';
import { DojoSnowButton } from './DojoSnowButton';
import { ELEMENT_STYLES, ElementBadge, ElementRulesLegend } from './ElementBadge';
import { RARITY_STYLES } from './TradingCard';
import { WorldAvatar } from './WorldAvatar';
import { GlossySapphireHeader } from './gameShellTheme';

const DOJO_LOBBY_IMAGE = WORLD_ROOM_IMAGES.dojo;

const DOJO_SNOW = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: (i * 37 + 7) % 98,
  size: 3 + (i % 3) * 1.4,
  delay: (i * 0.8) % 9,
  duration: 7 + (i % 4) * 2.2,
  opacity: 0.35 + (i % 4) * 0.14,
}));

export interface BattleArenaPageProps {
  userData: UserPrivate;
  profile: PublicProfile;
  cardsCount: number;
  ownedUniqueCount: number;
  ownedTotalCount: number;
  wsConnected: boolean;
  onlineCount: number;
  queueCount: number;
  inQueue: boolean;
  activeBattle: ActiveBattleSnapshot | null;
  challenges: BattleChallenge[];
  battleHistory: BattleHistoryItem[];
  friendNames?: { uid: string; username: string }[];
  onlineUids?: string[];
  onChallengeFriend?: (uid: string) => void | Promise<void>;
  onJoinQueue: () => void;
  onLeaveQueue: () => void;
  onSelectCard: (cardId: string) => void;
  onForfeit: () => void;
  onLeaveSummary: () => void;
  onRespondChallenge: (challengeId: string, accept: boolean) => Promise<void>;
  onViewCollection: (uid: string) => void;
  onGoToFriends: () => void;
  onGoToPacks: () => void;
  onReturnToTown?: () => void;
  embedded?: boolean;
}

function ElementalClashBurst({ element }: { element: CardElement }) {
  const color = element === 'fire' ? '#FB923C' : element === 'water' ? '#38BDF8' : '#E0F2FE';
  const ring = element === 'fire' ? '#FDE047' : element === 'water' ? '#0EA5E9' : '#67E8F9';
  const Icon = element === 'fire' ? Flame : element === 'water' ? Waves : Snowflake;

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30" aria-hidden="true">
      <motion.span
        initial={{ scale: 0.25, opacity: 0.95 }}
        animate={{ scale: 2.8, opacity: 0 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        className="w-24 h-24 rounded-full border-[5px]"
        style={{ borderColor: ring, boxShadow: `0 0 36px 8px ${color}` }}
      />
      {Array.from({ length: 10 }).map((_, idx) => {
        const ang = (idx / 10) * Math.PI * 2;
        return (
          <motion.span
            key={idx}
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{
              x: Math.cos(ang) * 95,
              y: Math.sin(ang) * 68,
              scale: 0.2,
              opacity: 0,
            }}
            transition={{ duration: 0.58, ease: 'easeOut' }}
            className="absolute w-3.5 h-3.5 rounded-full"
            style={{ backgroundColor: idx % 2 === 0 ? ring : color, boxShadow: `0 0 12px ${color}` }}
          />
        );
      })}
      <motion.div
        initial={{ scale: 0.4, opacity: 0, rotate: -18 }}
        animate={{ scale: [0.4, 1.35, 1], opacity: [0, 1, 0], rotate: 0 }}
        transition={{ duration: 0.72 }}
        className="absolute flex items-center justify-center w-16 h-16 rounded-full border-2 border-white shadow-2xl"
        style={{ backgroundColor: ring }}
      >
        <Icon className="w-8 h-8 text-slate-950" />
      </motion.div>
    </div>
  );
}

function CardBackSlot({ label, accent }: { label: string; accent: 'blue' | 'purple' }) {
  const pillClass =
    accent === 'blue'
      ? 'bg-sky-900/90 border-cyan-300/70 text-cyan-100'
      : 'bg-purple-900/90 border-fuchsia-300/70 text-fuchsia-100';
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="w-[86px] sm:w-[116px] aspect-[1056/1489] flex items-center justify-center">
        <ExactCardBack alt="גב קלף" />
      </div>
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] sm:text-[11px] font-black shadow ${pillClass}`}
      >
        <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
        {label}
      </span>
    </div>
  );
}

function BattleCardFace({
  card,
  selected = false,
  disabled = false,
  highlight = 'none',
  compact = false,
  onClick,
}: {
  card: CatalogCard;
  selected?: boolean;
  disabled?: boolean;
  highlight?: 'none' | 'win' | 'loss' | 'draw';
  compact?: boolean;
  onClick?: () => void;
}) {
  const rs = RARITY_STYLES[card.rarity];
  const el = ELEMENT_STYLES[card.element] || ELEMENT_STYLES.water;

  const ringClass =
    highlight === 'win'
      ? 'border-emerald-300 ring-4 ring-emerald-400/70 shadow-[0_0_32px_rgba(16,185,129,0.55)]'
      : highlight === 'loss'
        ? 'border-red-400/75 opacity-80'
        : highlight === 'draw'
          ? 'border-amber-300 ring-2 ring-amber-300/60'
          : selected
            ? 'border-cyan-300 ring-4 ring-cyan-300/75 -translate-y-3 shadow-[0_20px_38px_rgba(34,211,238,0.4)]'
            : `${rs.border} hover:-translate-y-2.5 hover:shadow-[0_18px_30px_rgba(15,23,42,0.65)]`;

  if (card.imageUrl) {
    const bareHighlightClass =
      highlight === 'win'
        ? 'ring-4 ring-emerald-400/80 rounded-xl shadow-[0_0_28px_rgba(16,185,129,0.55)]'
        : highlight === 'loss'
          ? 'opacity-70'
          : highlight === 'draw'
            ? 'ring-2 ring-amber-300/75 rounded-xl'
            : selected
              ? 'ring-4 ring-cyan-300/80 rounded-xl -translate-y-3 shadow-[0_18px_36px_rgba(34,211,238,0.4)]'
              : 'hover:-translate-y-2.5';
    return (
      <button
        type="button"
        disabled={disabled || !onClick}
        onClick={onClick}
        aria-pressed={onClick ? selected : undefined}
        aria-label={`${card.name}, חוזק ${card.power}`}
        className={`group relative w-full aspect-[1056/1489] flex items-center justify-center bg-transparent border-0 p-0 transition-all duration-200 select-none ${bareHighlightClass} ${
          onClick && !disabled ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <CardVisual card={card} cleanFrame />
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      className={`group relative w-full text-right rounded-2xl border-[2.5px] bg-gradient-to-b ${rs.surface} ${ringClass} overflow-hidden transition-all duration-200 ${
        onClick && !disabled ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-[3px] z-20"
        style={{ backgroundColor: el.solid }}
      />
      <div className={`relative w-full overflow-hidden bg-[#07090F] ${compact ? 'aspect-[3/3.6]' : 'aspect-[3/3.9]'}`}>
        <CardVisual card={card} />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#090D16] via-[#090D16]/75 to-transparent z-[5]"
        />
        <div className="absolute top-1.5 right-1.5 z-10">
          <ElementBadge element={card.element} size="xs" />
        </div>
        <div className="absolute bottom-1 right-1.5 left-1.5 z-10">
          <div className="text-[10px] sm:text-xs font-extrabold text-white truncate drop-shadow">{card.name}</div>
        </div>
      </div>

      <div className="px-2 py-1.5 bg-[#0B1020] flex items-center justify-center text-[11px] font-num">
        <span className="inline-flex items-center gap-1 text-white font-black">
          <Sword className="w-3 h-3 text-amber-300" aria-hidden="true" />
          חוזק {card.power}
        </span>
      </div>
    </button>
  );
}

function CrystalScoreGems({ score, target, color }: { score: number; target: number; color: 'cyan' | 'purple' }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${score} מתוך ${target} ניצחונות`}>
      {Array.from({ length: target }).map((_, idx) => {
        const filled = idx < score;
        return (
          <span
            key={idx}
            className={`w-4 h-4 rotate-45 rounded-[3px] border-2 transition-all duration-300 ${
              filled
                ? color === 'cyan'
                  ? 'bg-cyan-300 border-white shadow-[0_0_12px_rgba(34,211,238,0.9)] scale-110'
                  : 'bg-fuchsia-300 border-white shadow-[0_0_12px_rgba(232,121,249,0.9)] scale-110'
                : 'bg-slate-900/80 border-amber-200/35'
            }`}
          />
        );
      })}
    </div>
  );
}

function WoodPanel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-3xl border-[4px] border-[#1E141B] text-white shadow-[0_20px_50px_rgba(15,23,42,0.58)] ${className}`}
      style={{
        background: 'linear-gradient(180deg, rgba(114,59,24,0.96) 0%, rgba(76,37,14,0.97) 100%)',
        boxShadow:
          'inset 0 2px 0 rgba(255,220,170,0.38), inset 0 -4px 0 rgba(32,12,4,0.55), 0 22px 54px rgba(15,23,42,0.65)',
      }}
    >
      {children}
    </div>
  );
}

export function BattleArenaPage({
  userData,
  profile,
  cardsCount,
  ownedUniqueCount,
  ownedTotalCount,
  wsConnected,
  onlineCount,
  queueCount,
  inQueue,
  activeBattle,
  challenges,
  battleHistory,
  friendNames = [],
  onlineUids = [],
  onChallengeFriend,
  onJoinQueue,
  onLeaveQueue,
  onSelectCard,
  onForfeit,
  onLeaveSummary,
  onRespondChallenge,
  onViewCollection,
  onGoToFriends,
  onGoToPacks,
  onReturnToTown,
  embedded = false,
}: BattleArenaPageProps) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [busyChallengeId, setBusyChallengeId] = useState<string | null>(null);
  const [challengingUid, setChallengingUid] = useState<string | null>(null);
  const [lobbyModal, setLobbyModal] = useState<'none' | 'friends' | 'rules' | 'history'>('none');
  const onlineUidSet = useMemo(() => new Set(onlineUids), [onlineUids]);

  useEffect(() => {
    if (!activeBattle || activeBattle.status === 'finished') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [activeBattle?.battleId, activeBattle?.status]);

  useEffect(() => {
    setConfirmForfeit(false);
    if (activeBattle) setLobbyModal('none');
  }, [activeBattle?.battleId, Boolean(activeBattle)]);

  const secondsLeft = activeBattle
    ? Math.max(0, Math.ceil((activeBattle.turnDeadlineMs - nowMs) / 1000))
    : 0;

  const incomingChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'pending' && c.targetUid === userData.uid),
    [challenges, userData.uid],
  );
  const outgoingChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'pending' && c.challengerUid === userData.uid),
    [challenges, userData.uid],
  );

  const xpGoal = xpForLevel(userData.level || 1);
  const xpPct = Math.min(100, Math.round(((userData.xp || 0) / xpGoal) * 100));
  const totalGames = (userData.winsCount || 0) + (userData.lossesCount || 0) + (userData.drawsCount || 0);
  const winRate = totalGames > 0 ? Math.round(((userData.winsCount || 0) / totalGames) * 100) : 0;

  // =========================================================================
  // 2.5D ISOMETRIC ILLUSTRATED CARD DOJO BATTLE ROOM (ACTIVE BATTLE)
  // =========================================================================
  if (activeBattle) {
    const isSelecting = activeBattle.status === 'selecting';
    const isRevealing = activeBattle.status === 'revealing';
    const isFinished = activeBattle.status === 'finished';
    const lastRound = activeBattle.lastRound;
    const settlement = activeBattle.settlement;

    const winningElement: CardElement =
      lastRound?.winner === 'me'
        ? lastRound.myCard.element
        : lastRound?.winner === 'opp'
          ? lastRound.oppCard.element
          : 'snow';

    const mySelectedCard = activeBattle.myHand.find((c) => c.id === activeBattle.mySelectedCardId) || null;

    return (
      <div className="relative w-full h-screen overflow-hidden flex flex-col bg-[#08101E] select-none" dir="rtl">
        {/* Full-bleed 2.5D Isometric Illustrated Snowy Card Dojo Stage */}
        <img
          src={BATTLE_ARENA_IMAGE}
          alt="דוג׳ו הקלפים המושלג"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#081121]/55 via-transparent to-[#070E1A]/88 pointer-events-none"
        />

        {/* Soft drifting snow inside dojo windows */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-[2]" aria-hidden="true">
          {DOJO_SNOW.map((f) => (
            <span
              key={f.id}
              className="gz-snowflake absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
              style={{
                left: `${f.left}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
                opacity: f.opacity,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
              }}
            />
          ))}
        </div>

        {/* 1. TOP CARVED-WOOD BATTLE HUD */}
        <header className="relative z-20 px-3 sm:px-6 pt-3 flex items-start justify-between gap-2 sm:gap-4">
          {/* Right side: My Player Badge */}
          <div
            className="flex items-center gap-2.5 rounded-2xl border-[3px] border-[#1D1318] px-3 py-1.5 shadow-xl min-w-0 max-w-[38vw]"
            style={{ background: 'linear-gradient(180deg, rgba(14,116,144,0.92) 0%, rgba(12,74,110,0.95) 100%)' }}
          >
            <div className="w-11 h-11 rounded-xl bg-sky-950/70 border-2 border-cyan-300 flex items-center justify-center overflow-hidden shrink-0">
              <WorldAvatar
                username={activeBattle.me.username}
                level={activeBattle.me.level}
                avatarSpecies={activeBattle.me.avatarSpecies || userData.avatarSpecies}
                avatarColor={activeBattle.me.avatarColor || userData.avatarColor}
                avatarEyeColor={activeBattle.me.avatarEyeColor || userData.avatarEyeColor}
                avatarEyes={activeBattle.me.avatarEyes || userData.avatarEyes}
                avatarExpression={activeBattle.me.avatarExpression || userData.avatarExpression}
                avatarHat={activeBattle.me.avatarHat || userData.avatarHat}
                avatarOutfit={activeBattle.me.avatarOutfit || userData.avatarOutfit}
                avatarShirt={activeBattle.me.avatarShirt || userData.avatarShirt}
                avatarPants={activeBattle.me.avatarPants || userData.avatarPants}
                avatarShoes={activeBattle.me.avatarShoes || userData.avatarShoes}
                avatarGlasses={activeBattle.me.avatarGlasses || userData.avatarGlasses}
                avatarCostume={activeBattle.me.avatarCostume || userData.avatarCostume}
                avatarAccessory={activeBattle.me.avatarAccessory || userData.avatarAccessory}
                size="xs"
                showLabel={false}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-xs sm:text-sm font-black text-white truncate drop-shadow" dir="ltr">
                {activeBattle.me.username}
              </div>
              <CrystalScoreGems score={activeBattle.myScore} target={activeBattle.targetWins} color="cyan" />
            </div>
          </div>

          {/* Center Scoreboard Crest */}
          <div
            className="flex flex-col items-center justify-center rounded-2xl border-[3.5px] border-[#1D1318] px-4 sm:px-6 py-1.5 shadow-2xl shrink-0"
            style={{ background: 'linear-gradient(180deg, #B46326 0%, #7C3810 100%)' }}
          >
            <div className="text-[10px] sm:text-xs font-extrabold text-amber-200 tracking-wide whitespace-nowrap">
              {isFinished ? 'סיום קרב' : `סיבוב ${activeBattle.round}`}
            </div>
            <div className="font-num text-xl sm:text-2xl font-black text-white leading-none drop-shadow-[0_2px_0_#1D1318]">
              {activeBattle.myScore} : {activeBattle.oppScore}
            </div>
            {isSelecting && (
              <div
                className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-num font-black ${
                  secondsLeft <= 7 ? 'text-red-200 animate-pulse' : 'text-cyan-200'
                }`}
              >
                <Clock className="w-3 h-3" aria-hidden="true" />
                {secondsLeft}ש׳
              </div>
            )}
          </div>

          {/* Left side: Opponent Badge */}
          <div
            className="flex items-center gap-2.5 rounded-2xl border-[3px] border-[#1D1318] px-3 py-1.5 shadow-xl min-w-0 max-w-[38vw]"
            style={{ background: 'linear-gradient(180deg, rgba(126,34,206,0.92) 0%, rgba(88,28,135,0.95) 100%)' }}
          >
            <div className="min-w-0 space-y-1 text-left">
              <div className="flex items-center justify-end gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeBattle.opponentConnected ? 'bg-emerald-300' : 'bg-amber-300 animate-pulse'
                  }`}
                  title={activeBattle.opponentConnected ? 'היריב מחובר' : 'היריב מתחבר מחדש'}
                />
                <span className="text-xs sm:text-sm font-black text-white truncate drop-shadow" dir="ltr">
                  {activeBattle.opponent.username}
                </span>
              </div>
              <div className="flex justify-end">
                <CrystalScoreGems score={activeBattle.oppScore} target={activeBattle.targetWins} color="purple" />
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-950/70 border-2 border-fuchsia-300 flex items-center justify-center overflow-hidden shrink-0">
              <WorldAvatar
                username={activeBattle.opponent.username}
                level={activeBattle.opponent.level}
                avatarSpecies={activeBattle.opponent.avatarSpecies}
                avatarColor={activeBattle.opponent.avatarColor}
                avatarEyeColor={activeBattle.opponent.avatarEyeColor}
                avatarEyes={activeBattle.opponent.avatarEyes}
                avatarExpression={activeBattle.opponent.avatarExpression}
                avatarHat={activeBattle.opponent.avatarHat}
                avatarOutfit={activeBattle.opponent.avatarOutfit}
                avatarShirt={activeBattle.opponent.avatarShirt}
                avatarPants={activeBattle.opponent.avatarPants}
                avatarShoes={activeBattle.opponent.avatarShoes}
                avatarGlasses={activeBattle.opponent.avatarGlasses}
                avatarCostume={activeBattle.opponent.avatarCostume}
                avatarAccessory={activeBattle.opponent.avatarAccessory}
                facing="left"
                size="xs"
                showLabel={false}
              />
            </div>
          </div>
        </header>

        {/* Sub-HUD compact controls */}
        <div className="relative z-20 px-3 sm:px-6 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {onReturnToTown && isFinished && (
              <button
                type="button"
                onClick={onReturnToTown}
                className="inline-flex items-center gap-1 rounded-full bg-amber-900/90 hover:bg-amber-800 border-2 border-amber-300/60 text-white px-3 py-1 font-extrabold cursor-pointer shadow"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                חזור לעיירת השלג
              </button>
            )}
            <button
              type="button"
              onClick={() => onViewCollection(activeBattle.opponent.uid)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-950/70 hover:bg-slate-900 border border-white/25 text-slate-100 px-3 py-1 font-bold cursor-pointer backdrop-blur-sm"
            >
              <Eye className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              אוסף היריב
            </button>
          </div>

          {!isFinished && (
            <div className="flex items-center gap-1.5">
              {!confirmForfeit ? (
                <button
                  type="button"
                  onClick={() => setConfirmForfeit(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-red-950/80 hover:bg-red-800 border border-red-300/50 text-red-100 px-3 py-1 font-bold cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  כניעה
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmForfeit(false);
                      onForfeit();
                    }}
                    className="rounded-full bg-red-600 hover:bg-red-500 border border-white text-white px-3 py-1 font-black cursor-pointer"
                  >
                    אשר כניעה
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmForfeit(false)}
                    className="rounded-full bg-slate-800 hover:bg-slate-700 border border-white/25 text-white px-2.5 py-1 font-bold cursor-pointer"
                  >
                    בטל
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* 2. CENTER 2.5D ISOMETRIC BATTLE ARENA: TWO MONSTERS + CENTRAL CARD TABLE */}
        <main className="relative z-10 flex-1 flex items-center justify-center px-2 sm:px-6 overflow-hidden">
          {/* MY MONSTER FIGHTER (Right side of the isometric dojo) */}
          <motion.div
            animate={
              isRevealing && lastRound
                ? lastRound.winner === 'me'
                  ? { x: -24, y: -14, scale: 1.12 }
                  : lastRound.winner === 'opp'
                    ? { x: 10, y: 6, scale: 0.94 }
                    : { x: -16, y: 0, scale: 1.02 }
                : isFinished && settlement?.didWin
                  ? { y: [0, -18, 0], scale: 1.1 }
                  : { y: [0, -6, 0], scale: 1 }
            }
            transition={
              isFinished && settlement?.didWin
                ? { repeat: Infinity, duration: 0.9 }
                : isRevealing
                  ? { type: 'spring', stiffness: 280, damping: 18 }
                  : { repeat: Infinity, duration: 2.6, ease: 'easeInOut' }
            }
            className="hidden md:flex flex-col items-center justify-end absolute right-[3%] lg:right-[6%] bottom-[8%] z-10 pointer-events-none"
          >
            <div className="mb-1 rounded-full bg-sky-950/85 border-2 border-cyan-300 px-3 py-0.5 text-[11px] font-black text-white shadow-lg" dir="ltr">
              {activeBattle.me.username}
            </div>
            <div className="relative flex flex-col items-center">
              <WorldAvatar
                username={activeBattle.me.username}
                level={activeBattle.me.level}
                avatarSpecies={activeBattle.me.avatarSpecies || userData.avatarSpecies}
                avatarColor={activeBattle.me.avatarColor || userData.avatarColor}
                avatarEyeColor={activeBattle.me.avatarEyeColor || userData.avatarEyeColor}
                avatarEyes={activeBattle.me.avatarEyes || userData.avatarEyes}
                avatarExpression={activeBattle.me.avatarExpression || userData.avatarExpression}
                avatarHat={activeBattle.me.avatarHat || userData.avatarHat}
                avatarOutfit={activeBattle.me.avatarOutfit || userData.avatarOutfit}
                avatarShirt={activeBattle.me.avatarShirt || userData.avatarShirt}
                avatarPants={activeBattle.me.avatarPants || userData.avatarPants}
                avatarShoes={activeBattle.me.avatarShoes || userData.avatarShoes}
                avatarGlasses={activeBattle.me.avatarGlasses || userData.avatarGlasses}
                avatarCostume={activeBattle.me.avatarCostume || userData.avatarCostume}
                avatarAccessory={activeBattle.me.avatarAccessory || userData.avatarAccessory}
                facing="left"
                isSelf
                size="lg"
                showLabel={false}
              />
              {/* Ground isometric glowing platform */}
              <div className="w-32 h-8 -mt-4 rounded-[50%] bg-cyan-400/25 border-2 border-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.45)]" />
            </div>
          </motion.div>

          {/* OPPONENT MONSTER FIGHTER (Left side of the isometric dojo) */}
          <motion.div
            animate={
              isRevealing && lastRound
                ? lastRound.winner === 'opp'
                  ? { x: 24, y: -14, scale: 1.12 }
                  : lastRound.winner === 'me'
                    ? { x: -10, y: 6, scale: 0.94 }
                    : { x: 16, y: 0, scale: 1.02 }
                : isFinished && !settlement?.didWin && !settlement?.isDraw
                  ? { y: [0, -18, 0], scale: 1.1 }
                  : { y: [0, -6, 0], scale: 1 }
            }
            transition={
              isFinished && !settlement?.didWin && !settlement?.isDraw
                ? { repeat: Infinity, duration: 0.9 }
                : isRevealing
                  ? { type: 'spring', stiffness: 280, damping: 18 }
                  : { repeat: Infinity, duration: 2.9, ease: 'easeInOut' }
            }
            className="hidden md:flex flex-col items-center justify-end absolute left-[3%] lg:left-[6%] bottom-[8%] z-10 pointer-events-none"
          >
            <div className="mb-1 rounded-full bg-purple-950/85 border-2 border-fuchsia-300 px-3 py-0.5 text-[11px] font-black text-white shadow-lg" dir="ltr">
              {activeBattle.opponent.username}
            </div>
            <div className="relative flex flex-col items-center">
              <WorldAvatar
                username={activeBattle.opponent.username}
                level={activeBattle.opponent.level}
                avatarSpecies={activeBattle.opponent.avatarSpecies}
                avatarColor={activeBattle.opponent.avatarColor}
                avatarEyeColor={activeBattle.opponent.avatarEyeColor}
                avatarEyes={activeBattle.opponent.avatarEyes}
                avatarExpression={activeBattle.opponent.avatarExpression}
                avatarHat={activeBattle.opponent.avatarHat}
                avatarOutfit={activeBattle.opponent.avatarOutfit}
                avatarShirt={activeBattle.opponent.avatarShirt}
                avatarPants={activeBattle.opponent.avatarPants}
                avatarShoes={activeBattle.opponent.avatarShoes}
                avatarGlasses={activeBattle.opponent.avatarGlasses}
                avatarCostume={activeBattle.opponent.avatarCostume}
                avatarAccessory={activeBattle.opponent.avatarAccessory}
                facing="right"
                size="lg"
                showLabel={false}
              />
              <div className="w-32 h-8 -mt-4 rounded-[50%] bg-fuchsia-400/25 border-2 border-fuchsia-300/60 shadow-[0_0_24px_rgba(232,121,249,0.45)]" />
            </div>
          </motion.div>

          {/* 2.5D ISOMETRIC CENTRAL CARD BATTLE TABLE */}
          <div className="relative w-full max-w-[650px] flex flex-col items-center justify-center gap-3">
            {/* Table Surface (perspective 2.5D carved oak battle table) */}
            <div className="relative w-full flex items-center justify-center" style={{ perspective: '1100px' }}>
              <div
                aria-hidden="true"
                className="relative w-[min(92vw,580px)] h-[215px] sm:h-[250px] rounded-[36px] border-[6px] border-[#21151B]"
                style={{
                  transform: 'rotateX(36deg)',
                  background: 'radial-gradient(ellipse at center, #145369 0%, #0E3548 56%, #0B2536 100%)',
                  boxShadow:
                    '0 18px 0 #5C2B0C, 0 23px 0 #1E1319, 0 36px 50px rgba(0,0,0,0.68), inset 0 0 0 8px #9A4A18, inset 0 0 0 12px #3F1C07',
                }}
              >
                {/* Golden etched rune ring in table center */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[170px] h-[170px] rounded-full border-[3px] border-amber-300/45 flex items-center justify-center">
                  <div className="w-[116px] h-[116px] rounded-full border-2 border-dashed border-cyan-300/35" />
                </div>
                {/* Soft frosted snow table corners */}
                <span className="absolute -top-2.5 right-6 w-16 h-5 rounded-full bg-[#EFF9FF] border-[3px] border-[#1E293B]" />
                <span className="absolute -top-2.5 left-6 w-14 h-5 rounded-full bg-[#EFF9FF] border-[3px] border-[#1E293B]" />
              </div>

              {/* Interactive Card Slots floating cleanly above the 2.5D table */}
              <div className="absolute inset-0 flex items-center justify-center px-3">
                <AnimatePresence mode="wait">
                  {isRevealing && lastRound ? (
                    <motion.div
                      key={`reveal-${lastRound.round}`}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1, x: [0, -6, 6, -3, 3, 0] }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.42 }}
                      className="relative flex flex-col items-center gap-2 w-full"
                    >
                      <ElementalClashBurst element={winningElement} />

                      {/* Round Result Ribbon */}
                      <motion.div
                        initial={{ y: -18, opacity: 0, scale: 0.85 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        className={`rounded-full border-[3px] border-[#1D1318] px-5 py-1 text-sm sm:text-base font-black shadow-2xl ${
                          lastRound.winner === 'me'
                            ? 'bg-emerald-400 text-slate-950'
                            : lastRound.winner === 'opp'
                              ? 'bg-rose-400 text-slate-950'
                              : 'bg-amber-300 text-slate-950'
                        }`}
                      >
                        {lastRound.winner === 'me'
                          ? 'ניצחת בסיבוב!'
                          : lastRound.winner === 'opp'
                            ? 'היריב ניצח בסיבוב'
                            : 'תיקו!'}
                      </motion.div>

                      <div className="flex items-center justify-center gap-4 sm:gap-8 w-full">
                        {/* My revealed card */}
                        <motion.div
                          initial={{ rotateY: 90, x: 50, opacity: 0 }}
                          animate={{ rotateY: 0, x: 0, opacity: 1, scale: lastRound.winner === 'me' ? 1.08 : 0.96 }}
                          transition={{ duration: 0.42, ease: 'easeOut' }}
                          className="w-[122px] sm:w-[150px] space-y-1"
                        >
                          <BattleCardFace
                            card={lastRound.myCard}
                            compact
                            highlight={lastRound.winner === 'me' ? 'win' : lastRound.winner === 'opp' ? 'loss' : 'draw'}
                          />
                          <div className="text-center text-[11px] font-black text-cyan-200 drop-shadow-[0_1px_2px_#000]">
                            כוח {lastRound.myEffectivePower}
                          </div>
                        </motion.div>

                        <Swords className="w-8 h-8 text-amber-300 drop-shadow-[0_0_14px_rgba(251,191,36,0.9)] shrink-0" aria-hidden="true" />

                        {/* Opponent revealed card */}
                        <motion.div
                          initial={{ rotateY: -90, x: -50, opacity: 0 }}
                          animate={{ rotateY: 0, x: 0, opacity: 1, scale: lastRound.winner === 'opp' ? 1.08 : 0.96 }}
                          transition={{ duration: 0.42, ease: 'easeOut', delay: 0.08 }}
                          className="w-[122px] sm:w-[150px] space-y-1"
                        >
                          <BattleCardFace
                            card={lastRound.oppCard}
                            compact
                            highlight={lastRound.winner === 'opp' ? 'win' : lastRound.winner === 'me' ? 'loss' : 'draw'}
                          />
                          <div className="text-center text-[11px] font-black text-fuchsia-200 drop-shadow-[0_1px_2px_#000]">
                            כוח {lastRound.oppEffectivePower}
                          </div>
                        </motion.div>
                      </div>

                      <div className="rounded-full bg-slate-950/82 border border-white/20 px-4 py-1 text-xs font-bold text-slate-100 text-center shadow">
                        {lastRound.reason}
                      </div>
                    </motion.div>
                  ) : isFinished && settlement ? (
                    <motion.div
                      key="match-summary"
                      initial={{ opacity: 0, scale: 0.88, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      className="w-[min(92vw,460px)]"
                    >
                      <WoodPanel className="p-5 sm:p-6 text-center space-y-4">
                        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-300/20 border-2 border-amber-300 mx-auto">
                          {settlement.didWin ? (
                            <Crown className="w-8 h-8 text-amber-300" aria-hidden="true" />
                          ) : settlement.isDraw ? (
                            <Swords className="w-8 h-8 text-cyan-300" aria-hidden="true" />
                          ) : (
                            <Shield className="w-8 h-8 text-slate-300" aria-hidden="true" />
                          )}
                        </div>
                        <div>
                          <h2
                            className={`text-3xl font-black drop-shadow-[0_3px_0_#1D1318] ${
                              settlement.didWin ? 'text-amber-300' : settlement.isDraw ? 'text-cyan-200' : 'text-rose-200'
                            }`}
                          >
                            {settlement.didWin ? 'ניצחון ענק!' : settlement.isDraw ? 'תיקו!' : 'הפסד בקרב'}
                          </h2>
                          <p className="text-xs sm:text-sm text-amber-100 font-bold mt-1">
                            תוצאה סופית:{' '}
                            <span className="font-num text-white">
                              {activeBattle.myScore} : {activeBattle.oppScore}
                            </span>
                            {settlement.forfeitByUid
                              ? settlement.forfeitByUid === userData.uid
                                ? ' · פרשת מהקרב'
                                : ' · היריב פרש'
                              : ''}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-xl bg-black/30 border border-amber-200/25 p-2.5">
                            <div className="text-[10px] text-amber-200 font-bold">מטבעות</div>
                            <div className="font-num text-lg font-black text-amber-300 inline-flex items-center justify-center gap-1">
                              <GameCoinIcon className="w-4 h-4" />
                              +{settlement.coinsEarned}
                            </div>
                          </div>
                          <div className="rounded-xl bg-black/30 border border-amber-200/25 p-2.5">
                            <div className="text-[10px] text-amber-200 font-bold">ניסיון</div>
                            <div className="font-num text-lg font-black text-cyan-300">+{settlement.xpEarned}</div>
                          </div>
                          <div className="rounded-xl bg-black/30 border border-amber-200/25 p-2.5">
                            <div className="text-[10px] text-amber-200 font-bold">דירוג</div>
                            <div
                              className={`font-num text-lg font-black ${
                                settlement.ratingDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {settlement.ratingDelta >= 0 ? `+${settlement.ratingDelta}` : settlement.ratingDelta}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                          <DojoSnowButton
                            label="קרב נוסף"
                            variant="blue"
                            size="md"
                            icon="swords"
                            onClick={() => {
                              onLeaveSummary();
                              onJoinQueue();
                            }}
                          />
                          <DojoSnowButton
                            label="לובי הדוג׳ו"
                            variant="purple"
                            size="md"
                            onClick={onLeaveSummary}
                          />
                        </div>
                      </WoodPanel>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`slots-${activeBattle.round}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-center gap-2.5 w-full"
                    >
                      <div className="flex items-center justify-center gap-5 sm:gap-12">
                        {/* My Card Slot on the table */}
                        <div className="flex flex-col items-center gap-1">
                          {mySelectedCard ? (
                            <motion.div
                              initial={{ y: 90, scale: 0.85, opacity: 0 }}
                              animate={{ y: 0, scale: 1, opacity: 1 }}
                              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                            >
                              <CardBackSlot label="הקלף ננעל!" accent="blue" />
                            </motion.div>
                          ) : (
                            <div className="w-[86px] sm:w-[116px] aspect-[3/4] rounded-xl border-[3px] border-dashed border-cyan-300/70 bg-cyan-950/45 flex flex-col items-center justify-center gap-1 p-2 text-center">
                              <Sparkles className="w-5 h-5 text-cyan-300/80" aria-hidden="true" />
                              <span className="text-[10px] sm:text-[11px] font-extrabold text-cyan-100">
                                בחר קלף מהיד
                              </span>
                            </div>
                          )}
                          <span className="text-[10px] font-black text-cyan-200 drop-shadow">המקום שלך</span>
                        </div>

                        <Swords className="w-7 h-7 sm:w-8 sm:h-8 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.85)]" aria-hidden="true" />

                        {/* Opponent Card Slot on the table */}
                        <div className="flex flex-col items-center gap-1">
                          {activeBattle.oppLockedIn ? (
                            <motion.div
                              initial={{ y: -90, scale: 0.85, opacity: 0 }}
                              animate={{ y: 0, scale: 1, opacity: 1 }}
                              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                            >
                              <CardBackSlot label="היריב מוכן!" accent="purple" />
                            </motion.div>
                          ) : (
                            <div className="w-[86px] sm:w-[116px] aspect-[3/4] rounded-xl border-[3px] border-dashed border-fuchsia-300/55 bg-purple-950/45 flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                              <Loader2 className="w-5 h-5 text-fuchsia-300 animate-spin" aria-hidden="true" />
                              <span className="text-[10px] sm:text-[11px] font-extrabold text-fuchsia-100">
                                היריב בוחר...
                              </span>
                            </div>
                          )}
                          <span className="text-[10px] font-black text-fuchsia-200 drop-shadow">קלף היריב</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {!isFinished && (
              <div className="rounded-full bg-slate-950/75 border border-white/15 px-3 py-1 backdrop-blur-sm">
                <ElementRulesLegend compact />
              </div>
            )}
          </div>
        </main>

        {/* 3. BOTTOM INTERACTIVE 5-CARD HAND TRAY */}
        {!isFinished && (
          <footer className="relative z-20 px-2 sm:px-6 pb-3 pt-1">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-100 px-1 mb-1.5 drop-shadow">
                <span>
                  {activeBattle.mySelectedCardId
                    ? 'הקלף שלך על השולחן — ממתין ליריב...'
                    : 'בחר קלף כדי להניח אותו על השולחן'}
                </span>
                <span className="font-num text-cyan-200">נותרו {activeBattle.deckRemaining} בחפיסה</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
                {activeBattle.myHand.map((card) => {
                  const isSelected = activeBattle.mySelectedCardId === card.id;
                  const locked = !isSelecting || Boolean(activeBattle.mySelectedCardId);
                  return (
                    <BattleCardFace
                      key={card.id}
                      card={card}
                      compact
                      selected={isSelected}
                      disabled={locked}
                      onClick={() => onSelectCard(card.id)}
                    />
                  );
                })}
              </div>
            </div>
          </footer>
        )}
      </div>
    );
  }

  // =========================================================================
  // IN-GAME CARD DOJO BATTLE LOBBY (SNOWY CEDAR & CRIMSON DUELING HALL)
  // =========================================================================
  if (embedded) {
    return (
      <div className="space-y-6 pb-8 select-none" dir="rtl">
        <GlossySapphireHeader
          variant="sapphire"
          icon={
            <img
              src={DOJO_LOBBY_IMAGE}
              alt="סמל דוג׳ו הקלפים"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-110"
            />
          }
          title="דוג׳ו הקלפים"
          subtitle="קרבות יסודות 1 על 1 בזמן אמת · ראשון ל-3 ניצחונות"
          rightSlot={
            <div className="inline-flex flex-wrap items-center gap-2.5 rounded-2xl bg-[#002A78]/85 border-2 border-sky-300/60 px-4 min-h-[42px] text-xs sm:text-sm font-black text-white shadow-inner">
              <span className={`inline-flex items-center gap-1.5 ${wsConnected ? 'text-[#86EFAC]' : 'text-[#FDE047]'}`}>
                {wsConnected ? <Wifi className="w-4 h-4 shrink-0" aria-hidden="true" /> : <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />}
                {wsConnected ? 'מחובר' : 'מתחבר...'}
              </span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span className="font-num">{onlineCount} בדוג׳ו</span>
              <span className="opacity-45" aria-hidden="true">·</span>
              <span className="font-num text-[#FCD34D]">{queueCount} בתור</span>
            </div>
          }
        />

        <div
          className="relative rounded-[28px] border-[3px] border-[#002E8A] p-5 sm:p-8 flex flex-col items-center justify-center gap-6 overflow-hidden backdrop-blur-[2px]"
          style={{
            background: 'linear-gradient(180deg, rgba(10,38,98,0.72) 0%, rgba(6,24,68,0.82) 100%)',
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.22), 0 18px 40px rgba(4,12,38,0.5)',
          }}
        >

          {/* Player Fighter Profile on Wooden Tatami Disc */}
          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex flex-col items-center">
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
                className="relative z-10 drop-shadow-[0_14px_20px_rgba(0,0,0,0.55)]"
              >
                <WorldAvatar
                  username={profile.username}
                  level={userData.level || 1}
                  avatarSpecies={userData.avatarSpecies}
                  avatarColor={userData.avatarColor}
                  avatarEyeColor={userData.avatarEyeColor}
                  avatarEyes={userData.avatarEyes}
                  avatarExpression={userData.avatarExpression}
                  avatarHat={userData.avatarHat}
                  avatarOutfit={userData.avatarOutfit}
                  avatarShirt={userData.avatarShirt}
                  avatarPants={userData.avatarPants}
                  avatarShoes={userData.avatarShoes}
                  avatarGlasses={userData.avatarGlasses}
                  avatarCostume={userData.avatarCostume}
                  avatarAccessory={userData.avatarAccessory}
                  size="md"
                  showLabel={false}
                />
              </motion.div>
              {/* Crimson & Gold Dojo Floor Mat */}
              <div
                aria-hidden="true"
                className="-mt-3 w-32 h-6 rounded-full border-2 border-[#FCD34D]/80"
                style={{
                  background: 'radial-gradient(ellipse at center, rgba(251,191,36,0.52) 0%, rgba(185,28,28,0.45) 65%, transparent 100%)',
                  boxShadow: '0 0 18px rgba(251,191,36,0.42)',
                }}
              />
            </div>

            <div
              className="rounded-[22px] border-[3px] border-[#4A220A] px-5 py-4 text-center sm:text-right space-y-2.5 min-w-[260px] text-[#3A1E0A]"
              style={{
                background: 'linear-gradient(180deg, #FFFBF0 0%, #F4E2BE 100%)',
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.92), 0 6px 0 rgba(42,16,4,0.55)',
              }}
            >
              <div className="flex items-center justify-center sm:justify-start gap-2.5">
                <span className="font-display text-2xl font-black text-[#3A1E0A]" dir="ltr">
                  {profile.username}
                </span>
                <span className="rounded-xl bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] border-2 border-[#4A2200] text-[#3B1F00] px-2.5 py-0.5 text-xs font-black font-num shadow-sm">
                  ★ {userData.rating || 1000}
                </span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2.5 text-xs sm:text-sm font-num font-black text-[#633818]">
                <span>רמה {userData.level || 1}</span>
                <span className="text-[#C79A61]" aria-hidden="true">·</span>
                <span className="text-[#15803D]">{userData.winsCount || 0} ניצחונות</span>
                <span className="text-[#C79A61]" aria-hidden="true">·</span>
                <span className="text-[#B91C1C]">{winRate}%</span>
              </div>
              <div className="h-3.5 rounded-full bg-[#DFC394] border-2 border-[#4A220A] overflow-hidden shadow-inner">
                <div
                  className="h-full bg-gradient-to-l from-[#FBBF24] via-[#EA580C] to-[#B91C1C] rounded-full shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Oversized Primary Battle CTAs */}
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-10 pt-1">
            {inQueue ? (
              <DojoSnowButton
                label="מחפש יריב... בטל"
                variant="blue"
                size="lg"
                loading
                onClick={onLeaveQueue}
              />
            ) : (
              <DojoSnowButton
                label="חפש קרב"
                variant="blue"
                size="lg"
                icon="swords"
                disabled={!wsConnected}
                onClick={onJoinQueue}
              />
            )}

            <div className="relative">
              <DojoSnowButton
                label="אתגר חבר"
                variant="purple"
                size="lg"
                icon="friends"
                onClick={() => setLobbyModal('friends')}
              />
              {incomingChallenges.length > 0 && (
                <span className="absolute -top-3 -left-2 z-40 rounded-full bg-rose-500 border-2 border-white text-white px-2.5 py-0.5 text-xs font-black font-num shadow-lg animate-bounce">
                  {incomingChallenges.length}
                </span>
              )}
            </div>
          </div>

          {/* Live incoming challenge strip */}
          {incomingChallenges.length > 0 && (
            <div className="relative z-10 w-[min(100%,560px)] rounded-2xl border-[3px] border-[#5C2D00] bg-gradient-to-l from-[#FFF6B8] via-[#FFD84D] to-[#F59E0B] px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_5px_0_#5C2D00]">
              <span className="text-sm font-black text-[#3B1F00]">
                <span dir="ltr">{incomingChallenges[0].challengerUsername}</span> מזמין אותך לקרב!
              </span>
              <div className="flex items-center gap-2">
                <DojoSnowButton
                  label="קבל"
                  variant="emerald"
                  size="sm"
                  loading={busyChallengeId === incomingChallenges[0].id}
                  onClick={async () => {
                    const id = incomingChallenges[0].id;
                    setBusyChallengeId(id);
                    try {
                      await onRespondChallenge(id, true);
                    } finally {
                      setBusyChallengeId(null);
                    }
                  }}
                />
                <DojoSnowButton
                  label="דחה"
                  variant="wood"
                  size="sm"
                  disabled={busyChallengeId === incomingChallenges[0].id}
                  onClick={async () => {
                    const id = incomingChallenges[0].id;
                    setBusyChallengeId(id);
                    try {
                      await onRespondChallenge(id, false);
                    } finally {
                      setBusyChallengeId(null);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {/* Compact Tactical Element Triangle Scroll */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-2xl border-2 border-[#D99B58]/70 bg-[#2C0F0D]/86 px-4 py-2 text-xs font-black text-[#FFF5E0]">
            <span className="inline-flex items-center gap-1 text-orange-300">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              אש
            </span>
            <span className="text-[#FCD34D]/80" aria-hidden="true">← מנצחת ←</span>
            <span className="inline-flex items-center gap-1 text-cyan-200">
              <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              שלג
            </span>
            <span className="text-[#FCD34D]/80" aria-hidden="true">← מנצח ←</span>
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Waves className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              מים
            </span>
            <span className="text-[#FCD34D]/80" aria-hidden="true">← מנצחים ←</span>
            <span className="inline-flex items-center gap-1 text-orange-300">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              אש
            </span>
          </div>

          {/* Utility Action Bar */}
          <div className="relative z-10 w-full pt-5 border-t-2 border-[#D99B58]/35 flex flex-wrap items-center justify-center gap-3">
            <DojoSnowButton
              label="חוקי היסודות"
              variant="blue"
              size="sm"
              icon={<BookOpen className="w-4 h-4" aria-hidden="true" />}
              onClick={() => setLobbyModal('rules')}
            />
            <DojoSnowButton
              label={`קרבות אחרונים (${battleHistory.length})`}
              variant="blue"
              size="sm"
              icon={<History className="w-4 h-4" aria-hidden="true" />}
              onClick={() => setLobbyModal('history')}
            />
            <DojoSnowButton
              label="חיזוק חפיסה"
              variant="amber"
              size="sm"
              icon={<GameCoinIcon className="w-4 h-4" />}
              onClick={onGoToPacks}
            />
          </div>
        </div>

        {/* In-Dojo Cedar & Crimson Modals (Friends Challenge, Rules, History) */}
        <AnimatePresence>
          {lobbyModal !== 'none' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLobbyModal('none')}
              className="fixed inset-0 z-50 bg-[#140606]/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.92, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg rounded-[28px] border-[4px] border-[#381410] overflow-hidden"
                style={{
                  background: 'linear-gradient(180deg, #912A30 0%, #60181D 48%, #3E0F12 100%)',
                  boxShadow: 'inset 0 3px 0 rgba(255,216,158,0.45), 0 26px 64px rgba(10,4,4,0.8)',
                }}
              >
                <div className="px-5 py-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {lobbyModal === 'friends' && <Users className="w-5 h-5 text-[#FFE066]" aria-hidden="true" />}
                    {lobbyModal === 'rules' && <BookOpen className="w-5 h-5 text-[#FFE066]" aria-hidden="true" />}
                    {lobbyModal === 'history' && <History className="w-5 h-5 text-[#FFE066]" aria-hidden="true" />}
                    <h2
                      className="font-display text-xl font-black text-[#FFF7E2]"
                      style={{ textShadow: '0 2px 0 #2E0909' }}
                    >
                      {lobbyModal === 'friends' && 'אתגר חבר לקרב'}
                      {lobbyModal === 'rules' && 'חוקי היסודות'}
                      {lobbyModal === 'history' && 'קרבות אחרונים'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLobbyModal('none')}
                    aria-label="סגור"
                    className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FFF3D1] to-[#E5B85B] border-2 border-[#3E1E06] text-[#3E1E06] flex items-center justify-center cursor-pointer shadow"
                  >
                    <X className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>

                <div className="m-2 mt-0 rounded-[20px] border-[3px] border-[#002875] bg-gradient-to-b from-[#0C2669] to-[#061849] p-4 max-h-[68vh] flex flex-col gap-3">
                  <div className="flex-1 overflow-y-auto space-y-3 pl-1">
                    {lobbyModal === 'friends' && (
                      <>
                        {incomingChallenges.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-2xl bg-purple-950/80 border-2 border-fuchsia-300/80 p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="text-sm font-black text-white">
                              <span dir="ltr">{c.challengerUsername}</span> הזמין אותך!
                            </div>
                            <div className="flex items-center gap-2">
                              <DojoSnowButton
                                label="אשר"
                                variant="emerald"
                                size="sm"
                                loading={busyChallengeId === c.id}
                                onClick={async () => {
                                  setBusyChallengeId(c.id);
                                  try {
                                    await onRespondChallenge(c.id, true);
                                    setLobbyModal('none');
                                  } finally {
                                    setBusyChallengeId(null);
                                  }
                                }}
                              />
                              <DojoSnowButton
                                label="דחה"
                                variant="wood"
                                size="sm"
                                disabled={busyChallengeId === c.id}
                                onClick={async () => {
                                  setBusyChallengeId(c.id);
                                  try {
                                    await onRespondChallenge(c.id, false);
                                  } finally {
                                    setBusyChallengeId(null);
                                  }
                                }}
                              />
                            </div>
                          </div>
                        ))}

                        {outgoingChallenges.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-2xl bg-[#041236]/80 border border-sky-300/35 p-3 flex items-center justify-between text-xs font-bold text-sky-100"
                          >
                            <span>ממתין לתגובת <span dir="ltr">{c.targetUsername}</span>...</span>
                            <Loader2 className="w-4 h-4 animate-spin text-[#FFE066]" aria-hidden="true" />
                          </div>
                        ))}

                        {friendNames.length === 0 ? (
                          <div className="text-center py-8 space-y-3">
                            <p className="text-sm font-bold text-sky-100/90">עדיין לא הוספת חברים לקרב.</p>
                            <DojoSnowButton
                              label="לרשימת החברים"
                              variant="blue"
                              size="sm"
                              onClick={() => {
                                setLobbyModal('none');
                                onGoToFriends();
                              }}
                            />
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {friendNames.map((f) => {
                              const online = onlineUidSet.has(f.uid);
                              return (
                                <div
                                  key={f.uid}
                                  className="rounded-2xl bg-[#EAF6FF] border-2 border-[#00349C] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[#08245E]"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`w-2.5 h-2.5 rounded-full border border-[#08245E] shrink-0 ${
                                        online ? 'bg-emerald-500 shadow-[0_0_8px_#34D399]' : 'bg-slate-400'
                                      }`}
                                    />
                                    <span className="font-black text-sm truncate" dir="ltr">
                                      {f.username}
                                    </span>
                                  </div>
                                  <DojoSnowButton
                                    label="שלח הזמנה"
                                    variant="purple"
                                    size="sm"
                                    loading={challengingUid === f.uid}
                                    disabled={!online}
                                    onClick={async () => {
                                      if (!onChallengeFriend) return;
                                      setChallengingUid(f.uid);
                                      try {
                                        await onChallengeFriend(f.uid);
                                      } finally {
                                        setChallengingUid(null);
                                      }
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}

                    {lobbyModal === 'rules' && (
                      <div className="space-y-4">
                        <ElementRulesLegend />
                        <div className="text-xs sm:text-sm text-[#E8F7FF] leading-relaxed space-y-2 bg-[#04143B]/80 rounded-2xl p-4 border-2 border-sky-300/30">
                          <p><strong>1.</strong> בכל סיבוב כל שחקן בוחר קלף אחד בסוד מתוך האוסף שלו.</p>
                          <p><strong>2.</strong> יסוד מנצח: <span className="text-orange-300 font-black">אש</span> מנצחת <span className="text-cyan-200 font-black">שלג</span>, <span className="text-cyan-200 font-black">שלג</span> מנצח <span className="text-sky-300 font-black">מים</span>, <span className="text-sky-300 font-black">מים</span> מנצחים <span className="text-orange-300 font-black">אש</span>.</p>
                          <p><strong>3.</strong> באותו יסוד — הקלף עם הכוח הגבוה יותר מנצח!</p>
                          <p><strong>4.</strong> הראשון שמגיע ל-<strong>3 ניצחונות</strong> מוכתר לאלוף הדוג׳ו ומקבל מטבעות ו-XP.</p>
                        </div>
                      </div>
                    )}

                    {lobbyModal === 'history' && (
                      <>
                        {battleHistory.length === 0 ? (
                          <div className="text-center py-8 text-sm font-bold text-sky-100/85">
                            עדיין לא שוחקו קרבות. היכנס לקרב הראשון שלך!
                          </div>
                        ) : (
                          <ul className="space-y-2">
                            {battleHistory.slice(0, 12).map((h) => (
                              <li
                                key={h.id}
                                className="rounded-2xl bg-[#EAF6FF] border-2 border-[#00349C] px-4 py-2.5 flex items-center justify-between gap-2 text-[#08245E]"
                              >
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onViewCollection(h.opponentUid)}
                                    className="font-black text-sm hover:text-[#0284C7] truncate cursor-pointer"
                                    dir="ltr"
                                  >
                                    vs {h.opponentUsername}
                                  </button>
                                  <div className="text-[11px] font-num font-bold text-[#2A4C86]">
                                    {h.mode === 'friend' ? 'קרב חברים' : 'מדורג'} · {h.myScore}:{h.oppScore}
                                  </div>
                                </div>
                                <span
                                  className={`text-xs font-black px-2.5 py-1 rounded-xl border-2 whitespace-nowrap ${
                                    h.result === 'win'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-600'
                                      : h.result === 'loss'
                                        ? 'bg-rose-100 text-rose-800 border-rose-600'
                                        : 'bg-amber-100 text-amber-800 border-amber-600'
                                  }`}
                                >
                                  {h.result === 'win' ? 'ניצחון' : h.result === 'loss' ? 'הפסד' : 'תיקו'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen overflow-hidden flex flex-col justify-between bg-[#0E1E36] select-none" dir="rtl">
      {/* Full-bleed Illustrated Snowy Wooden Card Dojo Backdrop */}
      <img
        src={DOJO_LOBBY_IMAGE}
        alt="לובי דוג׳ו הקלפים"
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0C1D35]/42 via-[#0C1D35]/20 to-[#0B172B]/72 pointer-events-none"
      />

      {/* Gentle Ambient Snowfall */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[2]" aria-hidden="true">
        {DOJO_SNOW.map((f) => (
          <span
            key={f.id}
            className="gz-snowflake absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            style={{
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
      </div>

      {/* 1. TOP LOBBY BAR: Return to Snow Town + Live Status */}
      <header className="relative z-20 px-4 sm:px-7 pt-4 flex flex-wrap items-center justify-between gap-3">
        {onReturnToTown ? (
          <DojoSnowButton
            label="חזור לעיירת השלג"
            variant="wood"
            size="sm"
            icon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            onClick={onReturnToTown}
          />
        ) : (
          <div />
        )}

        <div
          className="inline-flex items-center gap-3 rounded-full border-[3px] border-[#1E141B] px-4 py-1.5 text-xs font-extrabold text-white shadow-xl"
          style={{ background: 'linear-gradient(180deg, rgba(15,23,42,0.84) 0%, rgba(15,23,42,0.92) 100%)' }}
        >
          <span className={`inline-flex items-center gap-1.5 ${wsConnected ? 'text-emerald-300' : 'text-amber-300'}`}>
            {wsConnected ? <Wifi className="w-3.5 h-3.5" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
            {wsConnected ? 'מחובר' : 'מתחבר...'}
          </span>
          <span className="text-slate-500">·</span>
          <span className="font-num">{onlineCount} מחוברים</span>
          <span className="text-slate-500">·</span>
          <span className="font-num text-cyan-300">{queueCount} בתור</span>
        </div>
      </header>

      {/* 2. CENTER LOBBY FOCAL AREA: Title Crest + Monster Avatar + Signature Snow-Wood Buttons */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 gap-5 sm:gap-7">
        {/* Carved Wood Dojo Title Crest */}
        <div className="text-center space-y-2">
          <h1
            className="text-4xl sm:text-6xl font-black text-white tracking-tight"
            style={{
              WebkitTextStroke: '7px #1C1420',
              paintOrder: 'stroke fill',
              textShadow: '0 6px 0 #1C1420, 0 12px 24px rgba(0,0,0,0.45)',
            }}
          >
            דוג׳ו הקלפים
          </h1>
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-950/75 border-2 border-cyan-300/65 px-4 py-1 text-xs sm:text-sm font-extrabold text-sky-100 shadow-lg backdrop-blur-sm">
            <span>קרבות יסודות 1 על 1 בזמן אמת</span>
            <span>·</span>
            <span className="text-amber-300">ראשון ל-3 ניצחונות</span>
          </div>
        </div>

        {/* Live Player Monster Pedestal */}
        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-3xl border-[3.5px] border-[#1D1318] bg-slate-950/68 backdrop-blur-md px-5 py-3 shadow-2xl">
          <div className="relative flex flex-col items-center">
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
            >
              <WorldAvatar
                username={profile.username}
                level={userData.level || 1}
                avatarSpecies={userData.avatarSpecies}
                avatarColor={userData.avatarColor}
                avatarEyeColor={userData.avatarEyeColor}
                avatarEyes={userData.avatarEyes}
                avatarExpression={userData.avatarExpression}
                avatarHat={userData.avatarHat}
                avatarOutfit={userData.avatarOutfit}
                avatarShirt={userData.avatarShirt}
                avatarPants={userData.avatarPants}
                avatarShoes={userData.avatarShoes}
                avatarGlasses={userData.avatarGlasses}
                avatarCostume={userData.avatarCostume}
                avatarAccessory={userData.avatarAccessory}
                size="md"
                showLabel={false}
              />
            </motion.div>
          </div>
          <div className="text-center sm:text-right space-y-1.5 min-w-[180px]">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className="font-display text-lg font-black text-white" dir="ltr">
                {profile.username}
              </span>
              <span className="rounded-full bg-amber-400 text-slate-950 px-2 py-0.5 text-[11px] font-black font-num">
                ★ {userData.rating || 1000}
              </span>
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-3 text-xs font-num text-slate-200 font-bold">
              <span>רמה {userData.level || 1}</span>
              <span className="text-emerald-300">{userData.winsCount || 0} ניצחונות</span>
              <span className="text-sky-200">{winRate}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full bg-gradient-to-l from-cyan-300 to-sky-500 rounded-full" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        {/* SIGNATURE CARVED-WOOD, SNOW-DRAPED, CRYSTAL-TOPPED BATTLE BUTTONS */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-7 sm:gap-10 pt-2">
          {inQueue ? (
            <DojoSnowButton
              label="מחפש יריב... בטל"
              variant="blue"
              size="lg"
              loading
              onClick={onLeaveQueue}
            />
          ) : (
            <DojoSnowButton
              label="חפש קרב"
              variant="blue"
              size="lg"
              icon="swords"
              disabled={!wsConnected}
              onClick={onJoinQueue}
            />
          )}

          <div className="relative">
            <DojoSnowButton
              label="אתגר חבר"
              variant="purple"
              size="lg"
              icon="friends"
              onClick={() => setLobbyModal('friends')}
            />
            {incomingChallenges.length > 0 && (
              <span className="absolute -top-3 -left-2 z-40 rounded-full bg-rose-500 border-2 border-white text-white px-2.5 py-0.5 text-xs font-black font-num shadow-lg animate-bounce">
                {incomingChallenges.length}
              </span>
            )}
          </div>
        </div>

        {/* Live incoming challenge strip directly in the lobby */}
        {incomingChallenges.length > 0 && (
          <div className="w-[min(92vw,520px)] rounded-2xl border-[3px] border-amber-300 bg-slate-950/88 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-2xl">
            <span className="text-sm font-black text-amber-200">
              <span dir="ltr">{incomingChallenges[0].challengerUsername}</span> מזמין אותך לקרב!
            </span>
            <div className="flex items-center gap-2">
              <DojoSnowButton
                label="קבל"
                variant="emerald"
                size="sm"
                loading={busyChallengeId === incomingChallenges[0].id}
                onClick={async () => {
                  const id = incomingChallenges[0].id;
                  setBusyChallengeId(id);
                  try {
                    await onRespondChallenge(id, true);
                  } finally {
                    setBusyChallengeId(null);
                  }
                }}
              />
              <DojoSnowButton
                label="דחה"
                variant="wood"
                size="sm"
                disabled={busyChallengeId === incomingChallenges[0].id}
                onClick={async () => {
                  const id = incomingChallenges[0].id;
                  setBusyChallengeId(id);
                  try {
                    await onRespondChallenge(id, false);
                  } finally {
                    setBusyChallengeId(null);
                  }
                }}
              />
            </div>
          </div>
        )}
      </main>

      {/* 3. BOTTOM WOODEN LOBBY UTILITIES */}
      <footer className="relative z-20 px-4 pb-5 pt-2 flex flex-wrap items-center justify-center gap-3">
        <DojoSnowButton
          label="חוקי היסודות"
          variant="wood"
          size="sm"
          icon={<BookOpen className="w-4 h-4" aria-hidden="true" />}
          onClick={() => setLobbyModal('rules')}
        />
        <DojoSnowButton
          label={`קרבות אחרונים (${battleHistory.length})`}
          variant="wood"
          size="sm"
          icon={<History className="w-4 h-4" aria-hidden="true" />}
          onClick={() => setLobbyModal('history')}
        />
        <DojoSnowButton
          label="חיזוק חפיסה"
          variant="amber"
          size="sm"
          icon={<GameCoinIcon className="w-4 h-4" />}
          onClick={onGoToPacks}
        />
      </footer>

      {/* IN-DOJO MODALS: Friends Challenge, Rules, History */}
      <AnimatePresence>
        {lobbyModal !== 'none' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLobbyModal('none')}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg"
            >
              <WoodPanel className="p-5 sm:p-6 space-y-4 max-h-[82vh] flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/20">
                  <h2 className="text-xl font-black text-white flex items-center gap-2">
                    {lobbyModal === 'friends' && (
                      <>
                        <Users className="w-5 h-5 text-fuchsia-300" aria-hidden="true" />
                        אתגר חבר לקרב
                      </>
                    )}
                    {lobbyModal === 'rules' && (
                      <>
                        <BookOpen className="w-5 h-5 text-cyan-300" aria-hidden="true" />
                        חוקי הקרב ומשולש היסודות
                      </>
                    )}
                    {lobbyModal === 'history' && (
                      <>
                        <Trophy className="w-5 h-5 text-amber-300" aria-hidden="true" />
                        קרבות אחרונים
                      </>
                    )}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setLobbyModal('none')}
                    aria-label="סגור"
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-amber-200/40 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pl-1">
                  {lobbyModal === 'friends' && (
                    <>
                      {/* Pending challenges */}
                      {incomingChallenges.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-purple-950/65 border-2 border-fuchsia-300/60 p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="text-sm font-black text-white">
                            <span dir="ltr">{c.challengerUsername}</span> מאתגר אותך!
                          </span>
                          <div className="flex gap-1.5">
                            <DojoSnowButton
                              label="קבל"
                              variant="emerald"
                              size="sm"
                              loading={busyChallengeId === c.id}
                              onClick={async () => {
                                setBusyChallengeId(c.id);
                                try {
                                  await onRespondChallenge(c.id, true);
                                } finally {
                                  setBusyChallengeId(null);
                                }
                              }}
                            />
                            <DojoSnowButton
                              label="דחה"
                              variant="wood"
                              size="sm"
                              onClick={async () => {
                                setBusyChallengeId(c.id);
                                try {
                                  await onRespondChallenge(c.id, false);
                                } finally {
                                  setBusyChallengeId(null);
                                }
                              }}
                            />
                          </div>
                        </div>
                      ))}

                      {outgoingChallenges.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl bg-black/30 border border-amber-200/25 p-3 flex items-center justify-between text-xs font-bold text-amber-100"
                        >
                          <span>
                            ממתין ל-<strong dir="ltr">{c.targetUsername}</strong> שיקבל את האתגר...
                          </span>
                          <Loader2 className="w-4 h-4 text-cyan-300 animate-spin" aria-hidden="true" />
                        </div>
                      ))}

                      {/* Accepted friends list */}
                      {friendNames.length === 0 ? (
                        <div className="py-6 text-center space-y-3">
                          <p className="text-sm font-bold text-amber-100">עדיין אין לך חברים מאושרים ברשימה.</p>
                          <DojoSnowButton label="פתח רשימת חברים" variant="purple" size="sm" onClick={onGoToFriends} />
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {friendNames.map((f) => {
                            const online = onlineUidSet.has(f.uid);
                            const busy = challengingUid === f.uid;
                            return (
                              <div
                                key={f.uid}
                                className="rounded-2xl bg-black/32 border border-amber-200/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                      online ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]' : 'bg-slate-500'
                                    }`}
                                  />
                                  <span className="text-sm font-black text-white truncate" dir="ltr">
                                    {f.username}
                                  </span>
                                  <span className="text-[11px] text-amber-200/80">
                                    {online ? 'מחובר' : 'לא מחובר'}
                                  </span>
                                </div>
                                {onChallengeFriend && (
                                  <DojoSnowButton
                                    label={busy ? 'שולח...' : 'אתגר'}
                                    variant="purple"
                                    size="sm"
                                    loading={busy}
                                    onClick={async () => {
                                      setChallengingUid(f.uid);
                                      try {
                                        await onChallengeFriend(f.uid);
                                      } finally {
                                        setChallengingUid(null);
                                      }
                                    }}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}

                  {lobbyModal === 'rules' && (
                    <div className="space-y-4">
                      <ElementRulesLegend />
                      <div className="text-xs sm:text-sm text-amber-50 leading-relaxed space-y-2 bg-black/25 rounded-2xl p-4 border border-amber-200/20">
                        <p>
                          <strong>איך מנצחים?</strong> בכל סיבוב שני השחקנים מניחים קלף אחד על השולחן בסתר. אש מנצחת שלג, שלג מנצח מים, ומים מנצחים אש!
                        </p>
                        <p>
                          <strong>שוויון יסוד:</strong> אם שני הקלפים מאותו יסוד, ההכרעה נקבעת לפי חוזק הקלף (2–12). אם גם החוזק זהה — תיקו! הראשון שמגיע ל-3 ניצחונות מנצח וזוכה במטבעות, ניסיון ודירוג.
                        </p>
                        <p className="text-cyan-200 font-bold">
                          יש לך {ownedUniqueCount}/{cardsCount} קלפים ייחודיים ({ownedTotalCount} סה״כ באוסף).
                        </p>
                      </div>
                    </div>
                  )}

                  {lobbyModal === 'history' && (
                    <>
                      {battleHistory.length === 0 ? (
                        <div className="py-8 text-center text-sm font-bold text-amber-100">
                          עדיין לא נרשמו קרבות בחשבון שלך. לחץ על &quot;חפש קרב&quot; כדי להתחיל!
                        </div>
                      ) : (
                        <ul className="space-y-2">
                          {battleHistory.slice(0, 12).map((h) => (
                            <li
                              key={h.id}
                              className="rounded-2xl bg-black/30 border border-amber-200/20 px-4 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onViewCollection(h.opponentUid)}
                                  className="text-sm font-black text-white hover:text-cyan-300 truncate cursor-pointer"
                                  dir="ltr"
                                >
                                  vs {h.opponentUsername}
                                </button>
                                <div className="text-[11px] font-num text-amber-200/80">
                                  {h.mode === 'friend' ? 'קרב חברים' : 'מדורג'} · {h.myScore}:{h.oppScore}
                                </div>
                              </div>
                              <span
                                className={`text-xs font-black px-2.5 py-1 rounded-full ${
                                  h.result === 'win'
                                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                                    : h.result === 'loss'
                                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                                      : 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                                }`}
                              >
                                {h.result === 'win' ? 'ניצחון' : h.result === 'loss' ? 'הפסד' : 'תיקו'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              </WoodPanel>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
