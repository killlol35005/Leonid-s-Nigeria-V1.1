import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WhosThereEngine } from '../game/whosThere/engine';
import { whosThereSound } from '../game/whosThere/soundEngine';
import {
  MAX_LIVES,
  ROUND_DURATION_SEC,
  WHOS_THERE_CHARACTERS,
  type WhosThereGameState,
  type WhosThereHudSnapshot,
  type WhosThereLeaderboardRow,
  type WhosThereProgressData,
  type WhosThereRunResult,
} from '../game/whosThere/types';
import { api } from '../lib/api';
import { getAudioSettings, setAudioSettings, subscribeAudioSettings } from '../lib/sound';
import type { FullGameState, UserPrivate } from '../types';
import { WhosThereTitleScreen } from './WhosThereTitleScreen';

interface WhosThereMinigameModalProps {
  user: UserPrivate;
  reduceMotion?: boolean;
  onGameStateUpdate: (state: FullGameState) => void;
  onClose: () => void;
}

const INITIAL_HUD: WhosThereHudSnapshot = {
  score: 0,
  lives: MAX_LIVES,
  maxLives: MAX_LIVES,
  timeRemainingSec: ROUND_DURATION_SEC,
  bonusEarned: 0,
  streak: 0,
  activeHatters: 0,
  caughtTotal: 0,
  caughtBreakdown: { troll: 0, ghost: 0, hatter: 0, golden_hatter: 0 },
  mistakes: 0,
  pointsLost: 0,
};

export function WhosThereMinigameModal({
  user,
  reduceMotion = false,
  onGameStateUpdate,
  onClose,
}: WhosThereMinigameModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WhosThereEngine | null>(null);
  const sessionPromiseRef = useRef<Promise<string | null> | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const submittedSessionsRef = useRef<Set<string>>(new Set());
  const onGameStateUpdateRef = useRef(onGameStateUpdate);
  const onCloseRef = useRef(onClose);
  const reduceMotionRef = useRef(reduceMotion);

  onGameStateUpdateRef.current = onGameStateUpdate;
  onCloseRef.current = onClose;
  reduceMotionRef.current = reduceMotion;

  const [gameState, setGameState] = useState<WhosThereGameState>('TITLE_MENU');
  const [hud, setHud] = useState<WhosThereHudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<WhosThereProgressData>({
    bestScore: 0,
    totalRuns: 0,
    totalCaught: 0,
    totalMistakes: 0,
    skillXp: 0,
    skillLevel: 1,
  });
  const [leaderboard, setLeaderboard] = useState<WhosThereLeaderboardRow[]>([]);
  const [muted, setMuted] = useState<boolean>(() => getAudioSettings().muted);

  const [result, setResult] = useState<WhosThereRunResult | null>(null);
  const [claimState, setClaimState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [coinsAwarded, setCoinsAwarded] = useState<number>(0);
  const [levelUpBonus, setLevelUpBonus] = useState<number>(0);
  const [xpAwarded, setXpAwarded] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  // Sync mute state with global GAMEZONE audio settings
  useEffect(() => {
    return subscribeAudioSettings((s) => setMuted(s.muted));
  }, []);

  // Load initial progress & leaderboard from server
  useEffect(() => {
    let active = true;
    api
      .whosThereProgress()
      .then((res) => {
        if (!active) return;
        setProgress(res.progress);
        setLeaderboard(res.leaderboard);
      })
      .catch(() => {
        // Non-blocking: player can still play immediately
      });
    return () => {
      active = false;
    };
  }, []);

  const submitRunReward = useCallback(async (runResult: WhosThereRunResult) => {
    setClaimState('saving');
    setClaimError(null);
    try {
      let sessionId = activeSessionIdRef.current;
      if (!sessionId && sessionPromiseRef.current) {
        sessionId = await sessionPromiseRef.current;
      }
      if (!sessionId) {
        throw new Error('לא התקבל מזהה סשן מהשרת.');
      }
      if (submittedSessionsRef.current.has(sessionId)) {
        setClaimState('saved');
        return;
      }
      submittedSessionsRef.current.add(sessionId);

      const res = await api.whosThereCompleteRun({
        sessionId,
        score: runResult.score,
        caughtTotal: runResult.caughtTotal,
        mistakes: runResult.mistakes,
        elapsedSec: runResult.timeSurvivedSec,
      });

      setProgress(res.progress);
      setLeaderboard(res.leaderboard);
      setCoinsAwarded(res.coinsAwarded);
      setLevelUpBonus(res.levelUpBonus);
      setXpAwarded(res.xpAwarded);
      setIsNewBest(res.isNewBest);
      setClaimState('saved');
      onGameStateUpdateRef.current(res.state);
      whosThereSound.finishRun(res.isNewBest);
    } catch (err) {
      if (activeSessionIdRef.current) {
        submittedSessionsRef.current.delete(activeSessionIdRef.current);
      }
      setClaimState('error');
      setClaimError(err instanceof Error ? err.message : 'שגיאה בשמירת המטבעות. נסה שוב.');
      whosThereSound.finishRun(false);
    }
  }, []);

  const submitRunRewardRef = useRef(submitRunReward);
  submitRunRewardRef.current = submitRunReward;

  // Mount Canvas engine STRICTLY once for the lifetime of this modal.
  // Parent re-renders (e.g. WebSocket presence ticks, chat, online count) must NEVER tear down an active run.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new WhosThereEngine(
      canvas,
      {
        onHudUpdate: (snap) => setHud(snap),
        onRunFinished: (runResult) => {
          setResult(runResult);
          setCoinsAwarded(Math.max(0, runResult.score));
          setLevelUpBonus(0);
          setXpAwarded(0);
          setIsNewBest(false);
          setGameState('GAME_OVER');
          void submitRunRewardRef.current(runResult);
        },
      },
      reduceMotionRef.current,
    );
    engineRef.current = engine;

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => engine.resize())
        : null;
    ro?.observe(canvas);
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      engine.dispose();
      engineRef.current = null;
      whosThereSound.dispose();
    };
  }, []);

  // Update reduced motion in-place without recreating or stopping the active engine
  useEffect(() => {
    engineRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  const startGame = useCallback(() => {
    whosThereSound.unlock();
    activeSessionIdRef.current = null;
    setResult(null);
    setClaimState('idle');
    setClaimError(null);
    setHud(INITIAL_HUD);
    setGameState('PLAYING');

    // Request server-issued single-use session token immediately
    const promise = api
      .whosThereStartRun()
      .then((res) => {
        activeSessionIdRef.current = res.sessionId;
        return res.sessionId;
      })
      .catch(() => null);
    sessionPromiseRef.current = promise;

    engineRef.current?.startNewRun();
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') {
        engineRef.current?.setPaused(true);
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        engineRef.current?.setPaused(false);
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  const toggleMute = useCallback(() => {
    const curr = getAudioSettings();
    setAudioSettings({ ...curr, muted: !curr.muted });
  }, []);

  const handleClose = useCallback(() => {
    engineRef.current?.stop();
    onCloseRef.current();
  }, []);

  // Keyboard shortcuts (Escape pause/exit)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          togglePause();
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleClose, togglePause]);

  const formattedTime = `${Math.floor(hud.timeRemainingSec / 60)}:${String(
    Math.floor(hud.timeRemainingSec % 60),
  ).padStart(2, '0')}`;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="מי שם?! - משחקון יער הלחישות"
      className="fixed inset-0 z-[60] bg-[#070916] text-slate-100 select-none overflow-hidden"
    >
      {/* Full-viewport 2D Illustrated Canvas */}
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
        onPointerDown={(e) => {
          e.preventDefault();
          engineRef.current?.handlePointerDown(e.clientX, e.clientY);
        }}
        className={`absolute inset-0 w-full h-full block touch-manipulation ${
          gameState === 'PLAYING' ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {/* Minimal Top HUD during active gameplay */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <header className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-gradient-to-b from-[#070916]/90 via-[#070916]/65 to-transparent pointer-events-none">
          {/* Metrics group */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:text-base font-bold pointer-events-auto">
            <div className="flex items-center gap-1.5 text-amber-300 tabular-nums">
              <span className="text-slate-300 text-xs font-medium">ניקוד</span>
              <span className="text-lg sm:text-xl font-black tracking-tight">
                {hud.score.toLocaleString('he-IL')}
              </span>
            </div>

            <span aria-hidden="true" className="text-slate-600">·</span>

            <div className="flex items-center gap-1" aria-label={`חיים: ${hud.lives} מתוך ${hud.maxLives}`}>
              {Array.from({ length: hud.maxLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-150 ${
                    idx < hud.lives
                      ? 'text-rose-400 fill-rose-500 scale-100'
                      : 'text-slate-600 fill-slate-800/60 scale-90'
                  }`}
                />
              ))}
              <span className="sr-only">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>

            <span aria-hidden="true" className="text-slate-600">·</span>

            <div
              className={`tabular-nums font-black ${
                hud.timeRemainingSec <= 10 ? 'text-rose-300' : 'text-cyan-200'
              }`}
            >
              <span className="text-slate-300 text-xs font-medium ml-1.5">זמן</span>
              {formattedTime}
            </div>

            <span aria-hidden="true" className="hidden md:inline text-slate-600">·</span>

            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-300 tabular-nums">
              <span>שיא</span>
              <span className="font-extrabold text-amber-200">
                {Math.max(progress.bestScore, hud.score).toLocaleString('he-IL')}
              </span>
            </div>

            {hud.bonusEarned > 0 && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600">·</span>
                <div className="hidden sm:flex items-center gap-1 text-xs text-emerald-300 font-bold tabular-nums">
                  <span>בונוס +{hud.bonusEarned.toLocaleString('he-IL')}</span>
                </div>
              </>
            )}

            {hud.activeHatters > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-xs font-extrabold text-rose-300">
                  כובען פעיל ({hud.activeHatters})
                </span>
              </>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'הפעל צליל' : 'השתק צליל'}
              className="w-10 h-10 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 text-slate-100 border border-white/10 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label={gameState === 'PAUSED' ? 'המשך משחק' : 'השהה משחק'}
              className="w-10 h-10 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 text-slate-100 border border-white/10 inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="יציאה ליער הלחישות"
              className="h-10 px-3 rounded-lg bg-slate-900/75 hover:bg-rose-950/85 text-slate-100 border border-white/10 inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">יציאה</span>
            </button>
          </div>
        </header>
      )}

      {/* TITLE MENU SCREEN — Animated Whispering Forest Arcade Cover */}
      {gameState === 'TITLE_MENU' && (
        <WhosThereTitleScreen
          username={user.username}
          userUid={user.uid}
          coins={user.coins}
          progress={progress}
          leaderboard={leaderboard}
          muted={muted}
          onToggleMute={toggleMute}
          onStart={startGame}
          onClose={handleClose}
        />
      )}

      {/* PAUSED OVERLAY */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0C1022]/95 border border-white/15 p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black text-amber-200">המשחק מושהה</h2>
            <p className="mt-1.5 text-sm text-slate-300 tabular-nums">
              ניקוד נוכחי: {hud.score.toLocaleString('he-IL')} · זמן: {formattedTime}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                המשך משחק
              </button>
              <button
                type="button"
                onClick={startGame}
                className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                התחל מחדש
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-10 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-bold text-sm cursor-pointer transition-colors"
              >
                חזרה ליער הלחישות
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS SCREEN */}
      {gameState === 'GAME_OVER' && result && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060712]/80 backdrop-blur-md p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0C1022]/96 border border-white/14 p-6 sm:p-8 shadow-[0_24px_72px_rgba(0,0,0,0.75)]">
            <div className="text-center pb-5 border-b border-white/10">
              <h2 className="text-3xl sm:text-4xl font-black text-amber-200">
                {result.endedReason === 'time_up' ? 'נגמר הזמן!' : 'נגמרו החיים!'}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {isNewBest
                  ? 'שיא אישי חדש ביער הלחישות!'
                  : `שיא אישי: ${progress.bestScore.toLocaleString('he-IL')} נקודות`}
              </p>

              {/* Big final score & real GAMEZONE coins earned */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
                <div>
                  <div className="text-xs text-slate-400">ניקוד סופי</div>
                  <div className="text-4xl font-black text-slate-100 tabular-nums">
                    {result.score.toLocaleString('he-IL')}
                  </div>
                </div>
                <div className="h-10 w-px bg-white/10 hidden sm:block" aria-hidden="true" />
                <div>
                  <div className="text-xs text-amber-300 font-medium inline-flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    מטבעות GAMEZONE שהתקבלו
                  </div>
                  <div className="text-4xl font-black text-amber-300 tabular-nums">
                    +{coinsAwarded.toLocaleString('he-IL')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                    {claimState === 'saving' && 'מעדכן את הארנק בשרת...'}
                    {claimState === 'saved' &&
                      `נשמר לחשבון · +${xpAwarded} XP${levelUpBonus > 0 ? ` · בונוס עליית רמה +${levelUpBonus}` : ''}`}
                    {claimState === 'error' && (
                      <span className="text-rose-300">{claimError}</span>
                    )}
                  </div>
                </div>
              </div>
              {claimState === 'error' && (
                <button
                  type="button"
                  onClick={() => void submitRunReward(result)}
                  className="mt-3 px-4 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-xs font-bold cursor-pointer"
                >
                  נסה לשמור שוב
                </button>
              )}
            </div>

            {/* Per-character breakdown */}
            <div className="py-5 grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-white/10">
              {(['troll', 'ghost', 'hatter', 'golden_hatter'] as const).map((k) => {
                const c = WHOS_THERE_CHARACTERS[k];
                return (
                  <div
                    key={k}
                    className="flex flex-col items-center rounded-xl bg-slate-900/60 border border-white/10 p-3 text-center"
                  >
                    <img
                      src={c.spriteUrl}
                      alt={c.label}
                      referrerPolicy="no-referrer"
                      className="h-12 object-contain"
                    />
                    <div className="mt-1.5 text-[11px] text-slate-300">{c.label}</div>
                    <div className="text-xl font-black text-slate-100 tabular-nums">
                      {result.caughtBreakdown[k]}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quiet summary stats row */}
            <div className="py-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-300 tabular-nums">
              <span>סה״כ נתפסו: {result.caughtTotal}</span>
              <span aria-hidden="true">·</span>
              <span>טעויות (שלגיה): {result.mistakes}</span>
              <span aria-hidden="true">·</span>
              <span>נקודות שהורדו: -{result.pointsLost.toLocaleString('he-IL')}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300">
                בונוסים: +{result.bonusEarned.toLocaleString('he-IL')}
              </span>
            </div>

            {/* Actions */}
            <div className="mt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="h-12 px-8 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                שחק שוב
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-12 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 font-bold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                חזרה ליער הלחישות
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
