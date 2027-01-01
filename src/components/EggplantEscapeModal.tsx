import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Flame,
  Gift,
  Heart,
  HeartCrack,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { EggplantEscapeEngine } from '../game/eggplantEscape/engine';
import {
  CHEST_TIER_META,
  CLIENT_ACHIEVEMENTS,
  CLIENT_STATUE_LEVELS,
  CLIENT_UPGRADE_DEFS,
  DEFAULT_EGGPLANT_PROGRESS,
  ELAD_PORTRAIT_SRC,
  KING_ELAD_CAUGHT_LINE,
  OFIR_CAUGHT_LINE,
  OFIR_PORTRAIT_SRC,
  TEMPLE_ZONES,
  type DailyMissionStatus,
  type EggplantCompleteResponse,
  type EggplantHudSnapshot,
  type EggplantLeaderboardRow,
  type EggplantProgressData,
  type EggplantRunStats,
  type EggplantScreenState,
} from '../game/eggplantEscape/types';
import { api, ApiError } from '../lib/api';
import type { FullGameState, UserPrivate } from '../types';
import { EggplantEscapeTitleScreen } from './EggplantEscapeTitleScreen';
import {
  EggplantEscapeMenus,
  type EggplantCelebration,
  type EggplantCosmeticSlot,
} from './EggplantEscapeMenus';
import {
  AchievementMedalArt,
  StatueLevelArt,
  TempleCoinArt,
  TempleCrystalArt,
} from './EggplantEscapeArt';
import { EggplantEscapeResultsModal } from './EggplantEscapeResultsModal';

interface EggplantEscapeModalProps {
  user: UserPrivate;
  reduceMotion?: boolean;
  onGameStateUpdate: (state: FullGameState) => void;
  onClose: () => void;
}

const INITIAL_HUD: EggplantHudSnapshot = {
  distance: 0,
  score: 0,
  coins: 0,
  crystals: 0,
  relics: 0,
  chests: 0,
  combo: 0,
  coinCombo: 0,
  coinComboTimeLeft: 0,
  coinComboExiting: false,
  coinComboExitValue: 0,
  speed: 17.5,
  zone: 'statues',
  zoneName: TEMPLE_ZONES[0].name,
  chaseGap: 62,
  shieldActive: false,
  magnetTime: 0,
  wingsTime: 0,
  doubleTime: 0,
  eladShout: null,
  chestToast: null,
  zoneToast: null,
  forkWarning: null,
  muted: false,
  introStep: 0,
  introCaption: null,
  lives: 3,
  maxLives: 3,
  livesLost: 0,
  hitFlash: 0,
};

type CosmeticSlot = EggplantCosmeticSlot;

const COIN_COMBO_SPARK_ANGLES = [
  0, 60, 120, 180, 240, 300,
  30, 150, 270, 90, 210, 330,
  15, 105, 195, 285,
];

function CoinComboOverlay({
  count,
  timeLeft,
  exiting,
  reduceMotion,
}: {
  count: number;
  timeLeft: number;
  exiting: boolean;
  reduceMotion: boolean;
}) {
  if (count < 50) return null;

  const tier = count >= 200 ? 4 : count >= 150 ? 3 : count >= 100 ? 2 : 1;

  const tierStyles = {
    1: {
      gradient: 'linear-gradient(180deg, #FFFDF0 0%, #FDE047 45%, #F59E0B 100%)',
      stroke: '#451A03',
      aura: 'radial-gradient(circle, rgba(250,204,21,0.42) 0%, rgba(245,158,11,0.16) 44%, transparent 72%)',
      auraSize: 'w-48 h-48 sm:w-56 sm:h-56',
      ringBorder: 'border-[#FDE047]/35',
      ringShow: false,
      doubleRing: false,
      sparkCount: 6,
      r1: 78,
      r2: 112,
      barFill: 'linear-gradient(90deg, #F59E0B 0%, #FEF08A 100%)',
      fontSize: 'text-5xl sm:text-7xl',
      dur: 1.55,
    },
    2: {
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 38%, #F59E0B 78%, #EA580C 100%)',
      stroke: '#3B1102',
      aura: 'radial-gradient(circle, rgba(254,240,138,0.52) 0%, rgba(249,115,22,0.28) 46%, transparent 74%)',
      auraSize: 'w-56 h-56 sm:w-64 sm:h-64',
      ringBorder: 'border-[#FEF08A]/55',
      ringShow: true,
      doubleRing: false,
      sparkCount: 8,
      r1: 88,
      r2: 128,
      barFill: 'linear-gradient(90deg, #EA580C 0%, #FDE047 55%, #FFFFFF 100%)',
      fontSize: 'text-6xl sm:text-[5rem]',
      dur: 1.35,
    },
    3: {
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 32%, #FB923C 72%, #DC2626 100%)',
      stroke: '#2E0A04',
      aura: 'radial-gradient(circle, rgba(254,249,195,0.6) 0%, rgba(251,146,60,0.36) 44%, rgba(220,38,38,0.14) 64%, transparent 78%)',
      auraSize: 'w-64 h-64 sm:w-72 sm:h-72',
      ringBorder: 'border-[#FDBA74]/70',
      ringShow: true,
      doubleRing: true,
      sparkCount: 12,
      r1: 98,
      r2: 146,
      barFill: 'linear-gradient(90deg, #DC2626 0%, #F59E0B 45%, #FEF08A 100%)',
      fontSize: 'text-6xl sm:text-[5.5rem]',
      dur: 1.15,
    },
    4: {
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #FEF9C3 26%, #FDE047 54%, #F97316 84%, #E879F9 100%)',
      stroke: '#220636',
      aura: 'radial-gradient(circle, rgba(255,255,255,0.62) 0%, rgba(253,224,71,0.42) 34%, rgba(249,115,22,0.28) 56%, rgba(192,132,252,0.18) 72%, transparent 82%)',
      auraSize: 'w-72 h-72 sm:w-80 sm:h-80',
      ringBorder: 'border-[#FEF08A]/80',
      ringShow: true,
      doubleRing: true,
      sparkCount: 16,
      r1: 108,
      r2: 162,
      barFill: 'linear-gradient(90deg, #E879F9 0%, #F97316 40%, #FDE047 80%, #FFFFFF 100%)',
      fontSize: 'text-[4.25rem] sm:text-[6rem]',
      dur: 0.98,
    },
  }[tier];

  const barPct = Math.max(0, Math.min(100, (timeLeft / 4) * 100));

  return (
    <div
      aria-live="polite"
      aria-label={`רצף מטבעות ${count}X`}
      className="ee-temple-scope pointer-events-none absolute inset-0 z-30 overflow-hidden"
    >
      <div className="absolute left-1/2 top-[27%] sm:top-[25%] -translate-x-1/2 -translate-y-1/2">
        <div
          className={`relative flex flex-col items-center justify-center ${
            exiting ? 'ee-coin-combo-exit' : ''
          }`}
        >
        {/* Layered glowing aura */}
        <div
          aria-hidden="true"
          className={`absolute rounded-full ${tierStyles.auraSize} ${
            !exiting && !reduceMotion ? 'ee-coin-combo-aura' : ''
          }`}
          style={{ background: tierStyles.aura }}
        />

        {/* Subtle arcade energy rings for tiers 2–4 */}
        {tierStyles.ringShow && (
          <div
            aria-hidden="true"
            className={`absolute rounded-full border-2 border-dashed ${tierStyles.ringBorder} ${
              tier >= 3 ? 'w-44 h-44 sm:w-56 sm:h-56' : 'w-40 h-40 sm:w-48 sm:h-48'
            } ${!exiting && !reduceMotion ? 'ee-coin-combo-ring' : ''}`}
          />
        )}
        {tierStyles.doubleRing && (
          <div
            aria-hidden="true"
            className={`absolute rounded-full border ${
              tier === 4 ? 'border-[#F0ABFC]/65 w-52 h-52 sm:w-64 sm:h-64' : 'border-[#FEF08A]/45 w-48 h-48 sm:w-60 sm:h-60'
            } ${!exiting && !reduceMotion ? 'ee-coin-combo-ring' : ''}`}
            style={{ animationDirection: 'reverse', animationDuration: tier === 4 ? '3.4s' : '6s' }}
          />
        )}

        {/* Sparkling orbiting coins & star flares */}
        {!exiting && !reduceMotion && (
          <div aria-hidden="true" className="absolute inset-0">
            {COIN_COMBO_SPARK_ANGLES.slice(0, tierStyles.sparkCount).map((angle, idx) => {
              const isCoin = idx % 2 === 0;
              const delay = ((idx * 0.19) % tierStyles.dur).toFixed(2);
              return (
                <span
                  key={`${tier}-${idx}`}
                  className="ee-coin-combo-spark absolute left-1/2 top-1/2 flex items-center justify-center"
                  style={
                    {
                      '--ee-ang': `${angle}deg`,
                      '--ee-r0': '28px',
                      '--ee-r1': `${tierStyles.r1 + (idx % 3) * 8}px`,
                      '--ee-r2': `${tierStyles.r2 + (idx % 3) * 10}px`,
                      '--ee-dur': `${tierStyles.dur + (idx % 3) * 0.14}s`,
                      '--ee-delay': `${delay}s`,
                    } as CSSProperties
                  }
                >
                  {isCoin ? (
                    <TempleCoinArt className={tier >= 3 ? 'w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]' : 'w-3.5 h-3.5 sm:w-4 sm:h-4 drop-shadow-[0_0_6px_rgba(253,224,71,0.85)]'} />
                  ) : (
                    <Sparkles
                      className={
                        tier === 4
                          ? 'w-4 h-4 sm:w-5 sm:h-5 text-[#FEF9C3] drop-shadow-[0_0_8px_rgba(232,121,249,0.95)]'
                          : 'w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FEF08A] drop-shadow-[0_0_6px_rgba(250,204,21,0.9)]'
                      }
                      aria-hidden="true"
                    />
                  )}
                </span>
              );
            })}
          </div>
        )}

        {/* Pop-animated bold golden arcade combo readout */}
        <div
          key={exiting ? `exit-${count}` : count}
          className={`relative flex flex-col items-center ${
            !exiting && !reduceMotion ? 'ee-coin-combo-pop' : ''
          }`}
        >
          <span
            dir="ltr"
            className={`${tierStyles.fontSize} font-black leading-none tracking-tight tabular-nums select-none`}
            style={{
              backgroundImage: tierStyles.gradient,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              WebkitTextStroke: tier >= 3 ? `3px ${tierStyles.stroke}` : `2.5px ${tierStyles.stroke}`,
              paintOrder: 'stroke fill',
              filter: `drop-shadow(0 4px 0 ${tierStyles.stroke}) drop-shadow(0 0 ${
                tier === 4 ? 24 : tier === 3 ? 18 : tier === 2 ? 14 : 10
              }px ${
                tier === 4
                  ? 'rgba(232,121,249,0.68)'
                  : tier >= 2
                    ? 'rgba(249,115,22,0.72)'
                    : 'rgba(250,204,21,0.62)'
              })`,
            }}
          >
            {count}X
          </span>

          {/* Subtle 4-second rolling window indicator bar */}
          {!exiting && (
            <div
              aria-hidden="true"
              className="mt-1.5 h-1.5 w-24 sm:w-28 overflow-hidden rounded-full bg-black/50 ring-1 ring-[#FEF08A]/45 shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-75 ease-linear"
                style={{
                  width: `${barPct}%`,
                  background: tierStyles.barFill,
                  boxShadow: '0 0 8px rgba(254,240,138,0.85)',
                }}
              />
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

export function EggplantEscapeModal({
  user,
  reduceMotion = false,
  onGameStateUpdate,
  onClose,
}: EggplantEscapeModalProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EggplantEscapeEngine | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const submittingRunRef = useRef(false);

  const [screen, setScreen] = useState<EggplantScreenState>('title');
  const [progress, setProgress] = useState<EggplantProgressData>(DEFAULT_EGGPLANT_PROGRESS);
  const [dailyMissions, setDailyMissions] = useState<DailyMissionStatus[]>([]);
  const [allTimeBoard, setAllTimeBoard] = useState<EggplantLeaderboardRow[]>([]);
  const [weeklyBoard, setWeeklyBoard] = useState<EggplantLeaderboardRow[]>([]);
  const [hud, setHud] = useState<EggplantHudSnapshot>(INITIAL_HUD);
  const [lastRunStats, setLastRunStats] = useState<EggplantRunStats | null>(null);
  const [lastComplete, setLastComplete] = useState<EggplantCompleteResponse | null>(null);

  const [cosmeticSlot, setCosmeticSlot] = useState<CosmeticSlot>('character');
  const [boardTab, setBoardTab] = useState<'all' | 'weekly'>('all');
  const [skipIntroPref, setSkipIntroPref] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  const [celebration, setCelebration] = useState<EggplantCelebration | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const triggerCelebration = useCallback((label: string, targetId?: string) => {
    setCelebration({ key: Date.now(), label, targetId });
    if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = window.setTimeout(() => setCelebration(null), 1650);
  }, []);

  const noticeTimerRef = useRef<number | null>(null);
  const showNotice = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    };
  }, []);

  // Load persisted progress on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.eggplantEscapeProgress();
        if (!active) return;
        setProgress(res.progress);
        setDailyMissions(res.dailyMissions);
        setAllTimeBoard(res.allTimeLeaderboard);
        setWeeklyBoard(res.weeklyLeaderboard);
        engineRef.current?.updateProgress(res.progress);
      } catch (err) {
        if (!active) return;
        showNotice(
          err instanceof ApiError ? err.message : 'לא הצלחנו לטעון את נתוני המשחק',
          'err',
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showNotice]);

  // Complete-run handler called by the 2D engine
  const handleRunFinished = useCallback(
    async (stats: EggplantRunStats) => {
      setLastRunStats(stats);
      setLastComplete(null);
      if (submittingRunRef.current) return;
      const sessionId = sessionIdRef.current;
      if (!sessionId) return;
      submittingRunRef.current = true;
      sessionIdRef.current = null;
      try {
        const res = await api.eggplantEscapeCompleteRun({
          sessionId,
          distance: Math.round(stats.distance),
          score: Math.round(stats.score),
          coins: Math.round(stats.coins),
          crystals: Math.round(stats.crystals),
          relics: Math.round(stats.relics),
          chests: Math.round(stats.chests),
          elapsedSec: Math.max(1, Math.round(stats.elapsedSec)),
          endReason: stats.endReason,
        });
        setLastComplete(res);
        setProgress(res.progress);
        setDailyMissions(res.dailyMissions);
        setAllTimeBoard(res.allTimeLeaderboard);
        setWeeklyBoard(res.weeklyLeaderboard);
        engineRef.current?.updateProgress(res.progress);
        onGameStateUpdate(res.state);
      } catch (err) {
        showNotice(
          err instanceof ApiError ? err.message : 'שגיאה בשמירת תוצאת הריצה',
          'err',
        );
      } finally {
        submittingRunRef.current = false;
      }
    },
    [onGameStateUpdate, showNotice],
  );

  // Keep latest callback ref for engine mount
  const handleRunFinishedRef = useRef(handleRunFinished);
  useEffect(() => {
    handleRunFinishedRef.current = handleRunFinished;
  }, [handleRunFinished]);

  // Mount isolated pure 2D Canvas engine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;
    let engine: EggplantEscapeEngine | null = null;
    try {
      engine = new EggplantEscapeEngine(container, DEFAULT_EGGPLANT_PROGRESS, {
        onHudUpdate: (snap) => setHud(snap),
        onRunFinished: (stats) => {
          void handleRunFinishedRef.current(stats);
        },
        onPhaseChange: (phase) => {
          if (phase === 'showcase') setScreen('title');
          else if (phase === 'intro') setScreen('intro');
          else if (phase === 'playing') setScreen('playing');
          else if (phase === 'paused') setScreen('paused');
          else if (phase === 'caught') setScreen('caught');
          else if (phase === 'results') setScreen('results');
        },
      });
      engineRef.current = engine;
    } catch (err) {
      setEngineError(
        err instanceof Error ? err.message : 'לא הצלחנו לאתחל את מנוע המשחק הדו־ממדי בדפדפן זה',
      );
    }
    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync progress updates into the live 2D scene (e.g. statue Lv1-5, hats, glasses, trail)
  useEffect(() => {
    engineRef.current?.updateProgress(progress);
  }, [progress]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (screen === 'playing') {
          e.preventDefault();
          engine.inputLeft();
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (screen === 'playing') {
          e.preventDefault();
          engine.inputRight();
        }
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (screen === 'playing') {
          e.preventDefault();
          engine.inputJump();
        } else if (screen === 'intro' && e.code === 'Space') {
          e.preventDefault();
          engine.skipIntro();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (screen === 'playing') {
          e.preventDefault();
          engine.inputSlide();
        }
      } else if (e.code === 'Escape') {
        if (screen === 'playing') {
          e.preventDefault();
          engine.pause();
        } else if (screen === 'paused') {
          e.preventDefault();
          engine.resume();
        } else if (
          screen !== 'intro' &&
          screen !== 'caught' &&
          screen !== 'title' &&
          screen !== 'results'
        ) {
          e.preventDefault();
          setScreen('title');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const startNewRun = useCallback(
    async (forceSkipIntro = false) => {
      const engine = engineRef.current;
      if (!engine || busyAction === 'start') return;
      setBusyAction('start');
      setLastRunStats(null);
      setLastComplete(null);
      submittingRunRef.current = false;
      try {
        const res = await api.eggplantEscapeStartRun();
        sessionIdRef.current = res.sessionId;
        engine.updateProgress(progress);
        engine.startRun(forceSkipIntro || skipIntroPref || reduceMotion);
      } catch (err) {
        showNotice(
          err instanceof ApiError ? err.message : 'לא הצלחנו להתחיל ריצה חדשה',
          'err',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, progress, reduceMotion, showNotice, skipIntroPref],
  );

  const handleUpgrade = useCallback(
    async (upgradeType: 'statue' | 'magnet' | 'shield' | 'wings' | 'coinBonus' | 'crystalBonus') => {
      if (busyAction) return;
      setBusyAction(`up_${upgradeType}`);
      try {
        const res = await api.eggplantEscapeUpgrade(upgradeType);
        setProgress(res.progress);
        setDailyMissions(res.dailyMissions);
        onGameStateUpdate(res.state);
        triggerCelebration(
          upgradeType === 'statue' ? 'הפסל המוזהב שודרג!' : 'החפץ שודרג בהצלחה!',
          upgradeType,
        );
      } catch (err) {
        showNotice(err instanceof ApiError ? err.message : 'השדרוג נכשל', 'err');
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, onGameStateUpdate, showNotice, triggerCelebration],
  );

  const handleCosmetic = useCallback(
    async (cosmeticId: string) => {
      if (busyAction) return;
      setBusyAction(`cos_${cosmeticId}`);
      try {
        const res = await api.eggplantEscapeCosmetic(cosmeticId);
        setProgress(res.progress);
        onGameStateUpdate(res.state);
        triggerCelebration('המראה שלך עודכן!', cosmeticId);
      } catch (err) {
        showNotice(err instanceof ApiError ? err.message : 'לא הצלחנו לעדכן פריט', 'err');
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, onGameStateUpdate, showNotice, triggerCelebration],
  );

  const handleClaimMission = useCallback(
    async (missionId: string) => {
      if (busyAction) return;
      setBusyAction(`mis_${missionId}`);
      try {
        const res = await api.eggplantEscapeClaimMission(missionId);
        setProgress(res.progress);
        setDailyMissions(res.dailyMissions);
        onGameStateUpdate(res.state);
        triggerCelebration('הפרס נאסף בהצלחה!', missionId);
      } catch (err) {
        showNotice(err instanceof ApiError ? err.message : 'איסוף הפרס נכשל', 'err');
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction, onGameStateUpdate, showNotice, triggerCelebration],
  );

  const handleClaimWeekly = useCallback(async () => {
    if (busyAction) return;
    setBusyAction('weekly');
    try {
      const res = await api.eggplantEscapeClaimWeekly();
      setProgress(res.progress);
      onGameStateUpdate(res.state);
      triggerCelebration('פרס הטורניר השבועי נאסף!');
    } catch (err) {
      showNotice(err instanceof ApiError ? err.message : 'לא ניתן לאסוף פרס שבועי כעת', 'err');
    } finally {
      setBusyAction(null);
    }
  }, [busyAction, onGameStateUpdate, showNotice, triggerCelebration]);

  const activeStatueMeta =
    CLIENT_STATUE_LEVELS.find((s) => s.level === progress.statueLevel) || CLIENT_STATUE_LEVELS[0];
  const nextStatueMeta = CLIENT_STATUE_LEVELS.find((s) => s.level === progress.statueLevel + 1);

  const claimableMissionsCount = useMemo(
    () => dailyMissions.filter((m) => m.completed && !m.claimed).length,
    [dailyMissions],
  );

  const isSelectedCosmetic = (id: string, slot: CosmeticSlot) => {
    if (slot === 'character') return progress.selectedCharacter === id;
    if (slot === 'hat') return progress.selectedHat === id;
    if (slot === 'glasses') return progress.selectedGlasses === id;
    return progress.selectedTrail === id;
  };

  const getUpgradeCost = (def: (typeof CLIENT_UPGRADE_DEFS)[number], currentLvl: number) => ({
    coins: def.baseCoins + (currentLvl - 1) * def.coinStep,
    crystals: def.baseCrystals + (currentLvl - 1) * def.crystalStep,
  });

  const isMenuPanelOpen =
    screen === 'prep' ||
    screen === 'characters' ||
    screen === 'shop' ||
    screen === 'statue' ||
    screen === 'missions' ||
    screen === 'achievements' ||
    screen === 'treasures' ||
    screen === 'leaderboard';

  const closeToTemple = () => {
    engineRef.current?.quitToShowcase();
    onClose();
  };

  const toggleMute = () => {
    engineRef.current?.setMuted(!hud.muted);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[60] overflow-hidden bg-[#140522] text-[#FAF5FF] select-none"
      role="dialog"
      aria-modal="true"
      aria-label="אינדיאנה אופיר ג׳ונסון והבריחה ממקדש החצילים"
    >
      {/* Isolated 2D Canvas mount — sibling overlays never share its box */}
      <div ref={canvasMountRef} className="absolute inset-0" />

      {/* Fallback if 2D Canvas unavailable */}
      {engineError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#1B082B] p-6 text-center">
          <Crown className="w-12 h-12 text-[#FACC15]" />
          <h2 className="text-xl font-black text-[#FEF3C7]">לא ניתן להפעיל את מנוע המשחק הדו־ממדי</h2>
          <p className="max-w-md text-sm text-[#E9D5FF]">{engineError}</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#FACC15] bg-[#581C87] px-5 py-2.5 text-sm font-black text-[#FEF3C7] cursor-pointer"
          >
            חזרה למקדש
          </button>
        </div>
      )}

      {/* Subtle corner notice toast */}
      {notice && (
        <div
          className={`pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-[60] rounded-xl border px-4 py-2 text-xs font-black shadow-xl ${
            notice.tone === 'ok'
              ? 'border-[#FACC15]/80 bg-[#2E1048]/95 text-[#FEF3C7]'
              : 'border-rose-400/90 bg-[#4A0D1D]/95 text-rose-100'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* ================= TITLE SCREEN (rich illustrated story chase cover) ================= */}
      {screen === 'title' && !engineError && (
        <div className="absolute inset-0 z-20">
          <EggplantEscapeTitleScreen
            coins={user.coins}
            progress={progress}
            claimableMissionsCount={claimableMissionsCount}
            muted={hud.muted}
            loading={loading}
            busyStart={busyAction === 'start'}
            reduceMotion={reduceMotion}
            onStart={() => void startNewRun(false)}
            onOpenMenu={(tab) => setScreen(tab)}
            onToggleMute={toggleMute}
            onExit={closeToTemple}
          />
        </div>
      )}

      {/* ================= SCOPED TEMPLE ADVENTURE SUB-MENUS ================= */}
      {isMenuPanelOpen && (
        <EggplantEscapeMenus
          screen={screen}
          coins={user.coins}
          uid={user.uid}
          progress={progress}
          dailyMissions={dailyMissions}
          claimableMissionsCount={claimableMissionsCount}
          allTimeBoard={allTimeBoard}
          weeklyBoard={weeklyBoard}
          boardTab={boardTab}
          setBoardTab={setBoardTab}
          cosmeticSlot={cosmeticSlot}
          setCosmeticSlot={setCosmeticSlot}
          skipIntroPref={skipIntroPref}
          setSkipIntroPref={setSkipIntroPref}
          busyAction={busyAction}
          celebration={celebration}
          activeStatueMeta={activeStatueMeta}
          nextStatueMeta={nextStatueMeta}
          isSelectedCosmetic={isSelectedCosmetic}
          getUpgradeCost={getUpgradeCost}
          onSelectTab={(tab) => setScreen(tab)}
          onClose={() => setScreen('title')}
          onStartRun={() => void startNewRun(false)}
          onCosmetic={(id) => void handleCosmetic(id)}
          onUpgrade={(id) => void handleUpgrade(id)}
          onClaimMission={(id) => void handleClaimMission(id)}
          onClaimWeekly={() => void handleClaimWeekly()}
        />
      )}

      {/* ================= INTRO CUTSCENE OVERLAY ================= */}
      {screen === 'intro' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 p-4 sm:p-6">
          {hud.introCaption && (
            <div className="max-w-xl rounded-2xl border-2 border-[#FACC15]/80 bg-[#1B082B]/92 px-5 py-3 text-center text-sm sm:text-base font-black text-[#FEF3C7] shadow-2xl">
              {hud.introCaption}
            </div>
          )}
          <button
            type="button"
            onClick={() => engineRef.current?.skipIntro()}
            className="pointer-events-auto rounded-xl border border-[#FACC15]/80 bg-[#2E1048]/95 px-5 py-2 text-xs font-black text-[#FEF08A] hover:bg-[#44186B] cursor-pointer"
          >
            דלג על הפתיחה (רווח)
          </button>
        </div>
      )}

      {/* ================= PLAYING HUD (unobtrusive center viewport) ================= */}
      {screen === 'playing' && (
        <>
          {/* Red impact flash vignette when losing a life */}
          {hud.hitFlash > 0.04 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10"
              style={{
                opacity: Math.min(0.85, hud.hitFlash * 0.8),
                background:
                  'radial-gradient(ellipse at center, transparent 42%, rgba(239,68,68,0.85) 100%)',
              }}
            />
          )}

          {/* Centered Coin Combo arcade overlay (visible only at 50X+ or during fade-out) */}
          {(hud.coinCombo >= 50 || hud.coinComboExiting) && (
            <CoinComboOverlay
              count={hud.coinCombo >= 50 ? hud.coinCombo : hud.coinComboExitValue}
              timeLeft={hud.coinComboTimeLeft}
              exiting={hud.coinCombo < 50 && hud.coinComboExiting}
              reduceMotion={reduceMotion}
            />
          )}

          <div className="ee-temple-scope pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
          {/* Top Bar: Compact Carved-Stone Adventure HUD + Chase Rail + Bronze Medallions */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            {/* Run stats — unified jewel-socketed adventure HUD gauges */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-black">
              {/* Permanent 3-Heart Crimson-Bronze Lives Bar */}
              <div
                aria-label={`חיים: ${hud.lives} מתוך ${hud.maxLives}`}
                className="ee-hud-gauge ee-hud-lives h-9 sm:h-10 gap-1 px-2.5"
                style={{
                  transform: hud.hitFlash > 0.25 ? 'scale(1.12)' : 'scale(1)',
                  transition: 'transform 120ms ease-out',
                }}
              >
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute right-0.5 top-0.5 opacity-70" />
                <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-0.5 bottom-0.5 opacity-70" />
                {Array.from({ length: hud.maxLives }).map((_, i) => {
                  const alive = i < hud.lives;
                  return alive ? (
                    <Heart
                      key={i}
                      className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#FB7185] fill-[#F43F5E] drop-shadow-[0_1.5px_4px_rgba(244,63,94,0.8)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <HeartCrack
                      key={i}
                      className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-rose-200/28"
                      aria-hidden="true"
                    />
                  );
                })}
              </div>

              {/* Score Plaque (Gold Trophy Socket) */}
              <div
                aria-label={`ניקוד: ${Math.round(hud.score).toLocaleString('he-IL')}`}
                className="ee-hud-gauge ee-hud-score h-9 sm:h-10 pr-1 pl-2.5 gap-1.5"
              >
                <span className="ee-hud-socket h-7 w-7 sm:h-[30px] sm:w-[30px] -my-0.5 rounded-full">
                  <Trophy
                    className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FDE047] drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)]"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-[#FEF08A] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                  {Math.round(hud.score).toLocaleString('he-IL')}
                  <span className="text-[10px] font-extrabold text-[#99F6E4]/90 mr-0.5">נק׳</span>
                </span>
              </div>

              {/* Distance Odometer Plaque */}
              <div
                aria-label={`מרחק: ${Math.round(hud.distance)} מטרים`}
                className="ee-hud-gauge ee-hud-distance h-9 sm:h-10 px-2.5 gap-1"
              >
                <span className="text-[#E0F2FE] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                  {Math.round(hud.distance)}
                  <span className="text-[10px] font-extrabold text-[#7DD3FC] mr-0.5">מ׳</span>
                </span>
              </div>

              {/* Coins Gauge (Matches Title Screen Socket) */}
              <div
                aria-label={`מטבעות בריצה: ${hud.coins}`}
                className="ee-hud-gauge ee-hud-coins h-9 sm:h-10 pr-1 pl-2.5 gap-1.5"
              >
                <span className="ee-hud-socket h-7 w-7 sm:h-[30px] sm:w-[30px] -my-0.5 rounded-full">
                  <TempleCoinArt className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
                </span>
                <span className="text-[#FEF08A] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">
                  {hud.coins}
                </span>
              </div>

              {/* Crystals Gauge (Matches Title Screen Diamond Socket) */}
              <div
                aria-label={`יהלומים בריצה: ${hud.crystals}`}
                className="ee-hud-gauge ee-hud-crystals h-9 sm:h-10 pr-1 pl-2.5 gap-1.5"
              >
                <span className="ee-hud-socket h-6 w-6 sm:h-[26px] sm:w-[26px] -my-0.5 rounded-[7px] rotate-45">
                  <TempleCrystalArt className="h-4 w-4 sm:h-[18px] sm:w-[18px] -rotate-45" />
                </span>
                <span className="text-[#F5D0FE] tabular-nums whitespace-nowrap drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)] mr-0.5">
                  {hud.crystals}
                </span>
              </div>

              {/* Forged Volcanic-Gold Combo Multiplier Emblem */}
              {hud.combo > 1 && (
                <div
                  key={hud.combo}
                  aria-label={`מכפיל x${hud.combo}`}
                  className="ee-hud-combo relative inline-flex h-9 sm:h-10 items-center gap-1 px-2.5 sm:px-3 text-[#FFFBEB] tabular-nums whitespace-nowrap"
                >
                  <Flame
                    className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#FEF08A] fill-[#FEF08A] drop-shadow-[0_1.5px_2px_rgba(67,20,7,0.85)]"
                    aria-hidden="true"
                  />
                  <span
                    className="text-sm sm:text-base font-black tracking-tight"
                    style={{ textShadow: '0 1.5px 0 #431407' }}
                  >
                    x{hud.combo}
                  </span>
                </div>
              )}
            </div>

            {/* King Elad Proximity Chase Rail */}
            <div className="ee-hud-chase order-3 sm:order-2 relative flex items-center gap-2 px-2 py-1.5">
              <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute right-0.5 top-0.5 opacity-70" />
              <span aria-hidden="true" className="ee-stud-sm pointer-events-none absolute left-0.5 top-0.5 opacity-70" />
              <div className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 overflow-hidden rounded-lg border-[1.5px] border-[#F0ABFC]/85 bg-[#2A0D42] shadow-inner">
                <img
                  src={ELAD_PORTRAIT_SRC}
                  alt="אלעד"
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="w-24 sm:w-32">
                <div className="flex items-baseline justify-between text-[10px] font-black text-[#F3E8FF] mb-0.5 leading-none">
                  <span>מרחק מאלעד</span>
                  <span className="tabular-nums text-[#FEF08A]">{Math.round(hud.chaseGap)}%</span>
                </div>
                <div className="relative h-2.5 overflow-hidden rounded-full border border-[#FACC15]/35 bg-[#10031C] shadow-[inset_0_2px_4px_rgba(0,0,0,0.75)]">
                  <div
                    className="relative h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.max(4, Math.min(100, hud.chaseGap))}%`,
                      background:
                        hud.chaseGap < 28
                          ? 'linear-gradient(90deg, #DC2626 0%, #FB7185 100%)'
                          : hud.chaseGap < 55
                            ? 'linear-gradient(90deg, #D97706 0%, #FDE047 100%)'
                            : 'linear-gradient(90deg, #059669 0%, #4ADE80 100%)',
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
                    }}
                  />
                </div>
              </div>
              <div className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 overflow-hidden rounded-lg border-[1.5px] border-[#FDE047]/85 bg-[#2A0D42] shadow-inner">
                <img
                  src={OFIR_PORTRAIT_SRC}
                  alt="אופיר"
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            {/* Pause & Mute Carved Bronze Medallions */}
            <div className="order-2 sm:order-3 pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                aria-label={hud.muted ? 'הפעל צליל' : 'השתק צליל'}
                onClick={toggleMute}
                className="ee-hud-medallion flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                {hud.muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>
              <button
                type="button"
                aria-label="השהה משחק"
                onClick={() => engineRef.current?.pause()}
                className="ee-hud-medallion flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A]"
              >
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 text-[#FDE047]" />
              </button>
            </div>
          </div>

          {/* Zone Header & Transient Banners (compact, never block center play lane) */}
          <div className="flex flex-col items-center gap-1.5 mt-1.5 mb-auto">
            <div className="ee-hud-gauge ee-hud-statue px-3 py-0.5 text-[10px] sm:text-[11px] font-black text-[#FEF3C7] tracking-wide">
              אזור: <span className="text-[#FEF08A] mr-1">{hud.zoneName}</span>
            </div>
            {hud.zoneToast && (
              <div className="ee-hud-gauge ee-hud-coins px-4 py-1.5 text-sm font-black text-[#FEF08A] shadow-xl">
                {hud.zoneToast}
              </div>
            )}
            {hud.forkWarning && (
              <div className="ee-hud-combo px-3.5 py-1 text-xs font-black text-[#FFFBEB]">
                {hud.forkWarning}
              </div>
            )}
            {hud.chestToast && (
              <div
                className="rounded-xl border-2 bg-gradient-to-b from-[#33114D]/95 to-[#160524]/95 px-4 py-1.5 text-xs sm:text-sm font-black shadow-[0_4px_0_#0F0319,0_10px_22px_rgba(0,0,0,0.65)]"
                style={{
                  borderColor: CHEST_TIER_META[hud.chestToast.tier].color,
                  color: CHEST_TIER_META[hud.chestToast.tier].color,
                }}
              >
                {CHEST_TIER_META[hud.chestToast.tier].name}! +{hud.chestToast.coins} מטבעות
                {hud.chestToast.crystals > 0 ? ` · +${hud.chestToast.crystals} קריסטלים` : ''}
                {hud.chestToast.relic ? ' · +שריד פסל!' : ''}
              </div>
            )}
          </div>

          {/* Bottom: Power-up timer gauges, Elad shout plaque & carved touch D-pad */}
          <div className="flex flex-col items-center gap-2">
            {hud.eladShout && (
              <div className="ee-hud-chase flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-black text-[#FEF3C7]">
                <img
                  src={ELAD_PORTRAIT_SRC}
                  alt="אלעד"
                  draggable={false}
                  className="h-8 w-8 rounded-lg border border-[#F0ABFC]/75 object-contain bg-[#180726]"
                />
                <span className="drop-shadow-[0_1.5px_0_rgba(0,0,0,0.85)]">״{hud.eladShout}״</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {hud.shieldActive && (
                <span className="ee-hud-gauge ee-hud-emerald px-2.5 py-1 gap-1.5 text-xs font-black text-[#D1FAE5]">
                  <Shield className="w-3.5 h-3.5 text-[#34D399]" /> מגן פעיל
                </span>
              )}
              {hud.magnetTime > 0 && (
                <span className="ee-hud-gauge ee-hud-distance px-2.5 py-1 gap-1.5 text-xs font-black text-[#CFFAFE] tabular-nums">
                  <Magnet className="w-3.5 h-3.5 text-[#38BDF8]" /> {Math.ceil(hud.magnetTime)}ש׳
                </span>
              )}
              {hud.wingsTime > 0 && (
                <span className="ee-hud-gauge ee-hud-coins px-2.5 py-1 gap-1.5 text-xs font-black text-[#FEF3C7] tabular-nums">
                  <Wind className="w-3.5 h-3.5 text-[#FBBF24]" /> {Math.ceil(hud.wingsTime)}ש׳
                </span>
              )}
              {hud.doubleTime > 0 && (
                <span className="ee-hud-gauge ee-hud-crystals px-2.5 py-1 gap-1.5 text-xs font-black text-[#F5D0FE] tabular-nums">
                  <Zap className="w-3.5 h-3.5 text-[#E879F9]" /> x2 · {Math.ceil(hud.doubleTime)}ש׳
                </span>
              )}
            </div>

            {/* Compact carved mobile/touch directional medallions */}
            <div className="pointer-events-auto flex sm:hidden items-center gap-2">
              <button
                type="button"
                aria-label="ימינה"
                onClick={() => engineRef.current?.inputRight()}
                className="ee-hud-medallion flex h-12 w-12 items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="קפיצה"
                onClick={() => engineRef.current?.inputJump()}
                className="ee-hud-medallion flex h-12 w-12 items-center justify-center cursor-pointer"
              >
                <ChevronUp className="w-6 h-6 text-[#FDE047]" />
              </button>
              <button
                type="button"
                aria-label="החלקה"
                onClick={() => engineRef.current?.inputSlide()}
                className="ee-hud-medallion flex h-12 w-12 items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-6 h-6 text-[#FDE047]" />
              </button>
              <button
                type="button"
                aria-label="שמאלה"
                onClick={() => engineRef.current?.inputLeft()}
                className="ee-hud-medallion flex h-12 w-12 items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            </div>
          </div>
          </div>
        </>
      )}

      {/* ================= PAUSED OVERLAY (scoped temple style) ================= */}
      {screen === 'paused' && (
        <div className="ee-temple-scope absolute inset-0 z-30 flex items-center justify-center bg-[#12041E]/80 backdrop-blur-sm p-4">
          <div className="ee-stone-frame ee-scroll-in relative w-full max-w-sm rounded-[28px] p-6 text-center space-y-4 overflow-hidden">
            <span aria-hidden="true" className="ee-rivet pointer-events-none absolute right-2.5 top-2.5" />
            <span aria-hidden="true" className="ee-rivet pointer-events-none absolute left-2.5 top-2.5" />
            <span aria-hidden="true" className="ee-rivet pointer-events-none absolute right-2.5 bottom-2.5" />
            <span aria-hidden="true" className="ee-rivet pointer-events-none absolute left-2.5 bottom-2.5" />

            <div className="flex items-center justify-center gap-3">
              <img
                src="/assets/eggplant_escape/prop_torch.png"
                alt=""
                draggable={false}
                className="ee-torch-flicker h-12 w-auto object-contain"
              />
              <StatueLevelArt
                level={progress.statueLevel}
                alt="הפסל המוזהב"
                className="h-16 w-16"
                withHalo
              />
              <img
                src="/assets/eggplant_escape/prop_torch.png"
                alt=""
                draggable={false}
                className="ee-torch-flicker h-12 w-auto object-contain"
              />
            </div>

            <h2 className="font-display text-2xl font-black text-[#FEF08A]">המשחק מושהה</h2>
            <div className="flex items-center justify-center gap-4 text-xs font-black tabular-nums">
              <span className="text-[#67E8F9]">{Math.round(hud.distance)} מ׳</span>
              <span aria-hidden="true" className="text-[#FACC15]/40">·</span>
              <span className="inline-flex items-center gap-1 text-[#FEF08A]">
                <TempleCoinArt className="h-4 w-4" />
                {hud.coins}
              </span>
              <span aria-hidden="true" className="text-[#FACC15]/40">·</span>
              <span className="inline-flex items-center gap-1 text-[#F0ABFC]">
                <TempleCrystalArt className="h-4 w-4" />
                {hud.crystals}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="ee-btn-gold ee-sheen w-full min-h-[44px] rounded-xl text-sm font-black cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>המשך בריחה</span>
              </button>
              <button
                type="button"
                onClick={() => void startNewRun(true)}
                className="ee-btn-royal ee-sheen w-full min-h-[44px] rounded-xl text-sm font-black cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                <span>התחל מחדש</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.finishEarlyAndReport()}
                className="w-full min-h-[42px] rounded-xl border-2 border-rose-400/75 bg-gradient-to-b from-[#7F1D32] to-[#3B0917] text-sm font-black text-rose-100 cursor-pointer transition hover:brightness-110"
              >
                צא ושמור את השלל
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= CAUGHT DRAMATIC OVERLAY (2D catch anim visible behind) ================= */}
      {screen === 'caught' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 p-4 sm:p-6">
          <div className="max-w-xl w-full rounded-3xl border-2 border-[#FACC15] bg-[#210A35]/94 p-4 shadow-2xl space-y-2.5">
            <div className="flex items-center gap-3">
              <img
                src={ELAD_PORTRAIT_SRC}
                alt="מלך החצילים אלעד"
                className="h-14 w-14 shrink-0 rounded-2xl border-2 border-[#FACC15] object-contain bg-[#150522]"
              />
              <div>
                <p className="text-xs font-black text-[#FACC15]">מלך החצילים האדיר אלעד</p>
                <p className="text-sm font-black text-white">״{KING_ELAD_CAUGHT_LINE}״</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3">
              <div className="text-left">
                <p className="text-xs font-black text-amber-300">אינדיאנה אופיר</p>
                <p className="text-xs font-bold text-[#E9D5FF]">״{OFIR_CAUGHT_LINE}״</p>
              </div>
              <img
                src={OFIR_PORTRAIT_SRC}
                alt="אופיר"
                className="h-12 w-12 shrink-0 rounded-2xl border-2 border-amber-400 object-contain bg-[#150522]"
              />
            </div>
          </div>
        </div>
      )}

      {/* ================= RESULTS SCREEN (redesigned temple adventure summary) ================= */}
      {screen === 'results' && (
        <EggplantEscapeResultsModal
          lastRunStats={lastRunStats}
          lastComplete={lastComplete}
          progress={progress}
          busyAction={busyAction}
          reduceMotion={reduceMotion}
          onRetry={() => void startNewRun(true)}
          onOpenShop={() => {
            engineRef.current?.quitToShowcase();
            setScreen('shop');
          }}
          onBackToTemple={closeToTemple}
        />
      )}
    </div>
  );
}
