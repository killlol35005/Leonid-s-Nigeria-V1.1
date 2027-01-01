import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ORAN_SURFBOARD_SRC, SURFBOARD_MAP } from '../game/surf/boards';
import { SurfGameEngine } from '../game/surf/engine';
import { surfSound } from '../game/surf/soundEngine';
import { drawAnimatedSurfer, preloadOranSurfAssets } from '../game/surf/spriteRenderer';
import {
  SURF_MODES,
  SURF_TRICK_ORDER,
  SURF_TRICKS,
  type SurfAvatarProfile,
  type SurfboardId,
  type SurfCompleteResponse,
  type SurfHudSnapshot,
  type SurfLeaderboardRow,
  type SurfMode,
  type SurfProgressData,
  type SurfRunResult,
  type SurfScreenState,
} from '../game/surf/types';
import { api } from '../lib/api';
import { getAudioSettings, setAudioSettings, subscribeAudioSettings } from '../lib/sound';
import type { FullGameState, UserPrivate } from '../types';
import { GameCoinIcon } from './GameCoinIcon';
import { SurfTitleScreen } from './SurfTitleScreen';

interface SurfMinigameModalProps {
  user: UserPrivate;
  reduceMotion?: boolean;
  onGameStateUpdate: (state: FullGameState) => void;
  onClose: () => void;
}

const DEFAULT_PROGRESS: SurfProgressData = {
  bestScorePractice: 0,
  bestScoreNormal: 0,
  bestScoreAdvanced: 0,
  totalRuns: 0,
  totalTricks: 0,
  maxCombo: 0,
  skillXp: 0,
  skillLevel: 1,
  unlockedBoards: ['classic_teal'],
  selectedBoard: 'classic_teal',
};

function SurfboardMiniCanvas({ boardId, width = 108, height = 34 }: { boardId: SurfboardId; width?: number; height?: number }) {
  const board = SURFBOARD_MAP[boardId];
  return (
    <div
      style={{ width, height }}
      className="relative flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      {board?.sparkleTrail && (
        <span
          className="absolute inset-0 rounded-full blur-md opacity-45 pointer-events-none"
          style={{ background: board.id === 'aurora_legend' ? '#2DD4BF' : '#A78BFA' }}
        />
      )}
      <img
        src={ORAN_SURFBOARD_SRC}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="relative w-full h-full object-contain select-none pointer-events-none"
      />
    </div>
  );
}

function CelebratorySurferCanvas({
  avatar,
  boardId,
  mode = 'celebrate',
  width = 168,
  height = 148,
}: {
  avatar: SurfAvatarProfile;
  boardId: SurfboardId;
  mode?: 'idle' | 'celebrate';
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    preloadOranSurfAssets();
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * dpr;
    c.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      // Soft turquoise foam base
      ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
      ctx.beginPath();
      ctx.ellipse(width / 2, height - 18, width * 0.38, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      drawAnimatedSurfer(
        ctx,
        width / 2,
        height - 24,
        SURFBOARD_MAP[boardId],
        avatar,
        mode,
        (t * 1.1) % 1,
        0,
        t,
        mode === 'celebrate' ? 0.96 : 1.02,
      );
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [avatar, boardId, mode, width, height]);
  return <canvas ref={ref} style={{ width, height }} className="mx-auto block" aria-hidden="true" />;
}

export function SurfMinigameModal({
  user,
  reduceMotion = false,
  onGameStateUpdate,
  onClose,
}: SurfMinigameModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SurfGameEngine | null>(null);

  const [screen, setScreen] = useState<SurfScreenState>('title');
  const [selectedMode, setSelectedMode] = useState<SurfMode>('normal');
  const [progress, setProgress] = useState<SurfProgressData>(DEFAULT_PROGRESS);
  const [leaderboard, setLeaderboard] = useState<SurfLeaderboardRow[]>([]);
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [audio, setAudio] = useState(() => getAudioSettings());

  const [hud, setHud] = useState<SurfHudSnapshot>({
    score: 0,
    distanceM: 0,
    timeRemainingSec: 90,
    elapsedSec: 0,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimerFrac: 0,
    stability: 100,
    lives: 3,
    maxLives: 3,
    waveHeightLabel: 'רגוע',
    speedKmh: 30,
    chargeFrac: 0,
    animState: 'idle',
    activeTrickLabel: null,
    lastLandingLabel: null,
    inAir: false,
    canTrick: false,
    inTube: false,
    starsCollected: 0,
    bestScoreForMode: 0,
    mode: 'normal',
    hintText: null,
  });

  const [lastResult, setLastResult] = useState<SurfRunResult | null>(null);
  const [rewardResp, setRewardResp] = useState<SurfCompleteResponse | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const sessionPromiseRef = useRef<Promise<string | null> | null>(null);
  const currentSessionIdRef = useRef<string | null>(null);
  const submittedSessionsRef = useRef<Set<string>>(new Set());

  const submitRunResult = async (result: SurfRunResult, explicitSessionId?: string | null) => {
    setSubmitting(true);
    setRewardError(null);
    try {
      const sessionId =
        explicitSessionId ??
        (sessionPromiseRef.current ? await sessionPromiseRef.current : currentSessionIdRef.current);
      if (!sessionId) {
        setRewardError('לא ניתן לאמת את הסשן מול השרת. נסה שוב.');
        return;
      }
      if (submittedSessionsRef.current.has(sessionId)) {
        return;
      }
      submittedSessionsRef.current.add(sessionId);
      currentSessionIdRef.current = sessionId;
      const res = await api.surfCompleteRun({
        sessionId,
        score: result.score,
        tricksLanded: result.tricksLanded,
        maxCombo: result.maxCombo,
        elapsedSec: Math.max(1, result.elapsedSec),
        starsCollected: result.starsCollected,
      });
      setRewardResp(res);
      setProgress(res.progress);
      if (res.leaderboard) setLeaderboard(res.leaderboard);
      if (res.state) onGameStateUpdate(res.state);
    } catch {
      // Allow retrying safely with the exact same server-issued sessionId
      const sid = currentSessionIdRef.current;
      if (sid) submittedSessionsRef.current.delete(sid);
      setRewardError('אירעה שגיאה בשמירת המטבעות. לחץ כדי לנסות שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  const avatar = useMemo<SurfAvatarProfile>(
    () => ({
      username: user.username,
      avatarSpecies: user.avatarSpecies || 'species_fluff',
      avatarColor: user.avatarColor || 'color_sky',
      avatarEyeColor: user.avatarEyeColor || 'eyecolor_ink',
      avatarEyes: user.avatarEyes || 'eyes_happy',
      avatarExpression: user.avatarExpression || 'expr_smile',
      avatarHat: user.avatarHat || 'hat_none',
      avatarAccessory: user.avatarAccessory || 'acc_none',
    }),
    [user],
  );

  // Sync global audio preferences
  useEffect(() => {
    return subscribeAudioSettings((s) => setAudio(s));
  }, []);

  // Load persisted surfing progress & high scores from server
  useEffect(() => {
    let cancelled = false;
    api
      .surfProgress()
      .then((res) => {
        if (cancelled) return;
        setProgress(res.progress);
        setLeaderboard(res.leaderboard || []);
      })
      .catch(() => {
        // Keep defaults cleanly if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Mount dedicated game engine on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SurfGameEngine(
      canvas,
      avatar,
      {
        onHudUpdate: (snap) => setHud(snap),
        onRunComplete: (result) => {
          setLastResult(result);
          setScreen('results');
          void submitRunResult(result);
        },
      },
      reduceMotion,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    engineRef.current?.setAvatar(avatar);
  }, [avatar]);

  // Keyboard controls isolated while minigame is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (screen !== 'playing') {
        if (e.code === 'Escape' && screen === 'paused') {
          e.preventDefault();
          eng.setPaused(false);
          setScreen('playing');
        }
        return;
      }

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        e.stopPropagation();
        eng.setControl('left', true);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        e.stopPropagation();
        eng.setControl('right', true);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        e.stopPropagation();
        eng.setControl('jump', true);
      } else if (e.code === 'KeyZ' || e.code === 'Digit1') {
        e.preventDefault();
        e.stopPropagation();
        eng.triggerTrick('frontflip');
      } else if (e.code === 'KeyX' || e.code === 'Digit2') {
        e.preventDefault();
        e.stopPropagation();
        eng.triggerTrick('backflip');
      } else if (e.code === 'KeyC' || e.code === 'Digit3') {
        e.preventDefault();
        e.stopPropagation();
        eng.triggerTrick('spin');
      } else if (e.code === 'KeyV' || e.code === 'Digit4') {
        e.preventDefault();
        e.stopPropagation();
        eng.triggerTrick('grab');
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        eng.setPaused(true);
        setScreen('paused');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.stopPropagation();
        eng.setControl('left', false);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.stopPropagation();
        eng.setControl('right', false);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.stopPropagation();
        eng.setControl('jump', false);
      }
    };

    const onBlur = () => {
      if (screen === 'playing' && engineRef.current) {
        engineRef.current.setPaused(true);
        setScreen('paused');
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen]);

  const getBestForMode = (mode: SurfMode) =>
    mode === 'practice'
      ? progress.bestScorePractice
      : mode === 'advanced'
        ? progress.bestScoreAdvanced
        : progress.bestScoreNormal;

  const handleStartGame = (mode = selectedMode) => {
    setSelectedMode(mode);
    setRewardResp(null);
    setRewardError(null);
    setLastResult(null);
    setShowAudioMenu(false);
    currentSessionIdRef.current = null;
    sessionPromiseRef.current = api
      .surfStartRun(mode, progress.selectedBoard)
      .then((res) => {
        currentSessionIdRef.current = res.sessionId;
        return res.sessionId;
      })
      .catch(() => null);
    setScreen('playing');
    engineRef.current?.startRun(mode, progress.selectedBoard, getBestForMode(mode));
  };

  const handleSelectBoard = async (boardId: SurfboardId) => {
    if (!progress.unlockedBoards.includes(boardId)) return;
    setProgress((prev) => ({ ...prev, selectedBoard: boardId }));
    try {
      const res = await api.surfSelectBoard(boardId);
      setProgress(res.progress);
    } catch {
      // Keep selection visually active locally
    }
  };

  const handlePauseToggle = () => {
    if (screen === 'playing') {
      engineRef.current?.setPaused(true);
      setScreen('paused');
    } else if (screen === 'paused') {
      engineRef.current?.setPaused(false);
      setScreen('playing');
    }
  };

  const handleExit = () => {
    engineRef.current?.stop();
    surfSound.stopAll();
    onClose();
  };

  const stabilityState =
    hud.stability < 30 ? 'קריטי!' : hud.stability < 58 ? 'זהירות' : 'יציב';
  const stabilityBarColor =
    hud.stability < 30 ? 'bg-rose-500' : hud.stability < 58 ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#052942] overflow-hidden select-none"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="תופסי הגלים - משחק גלישה"
    >
      {/* Live Full-Viewport HTML5 Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* TITLE SCREEN — Animated Club Penguin / Flash-era Arcade Splash Screen */}
      {screen === 'title' && (
        <SurfTitleScreen
          username={user.username}
          userUid={user.uid}
          coins={user.coins}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onStart={(m) => handleStartGame(m)}
          onSelectBoard={(bid) => void handleSelectBoard(bid)}
          progress={progress}
          leaderboard={leaderboard}
          muted={audio.muted}
          onToggleMute={() => setAudioSettings({ muted: !audio.muted })}
          onExit={handleExit}
          reduceMotion={reduceMotion}
        />
      )}

      {/* ACTIVE GAMEPLAY HUD (Unobtrusive slim top bar + bottom touch/click trick controls) */}
      {(screen === 'playing' || screen === 'paused') && (
        <>
          <header className="absolute top-0 inset-x-0 z-20 flex items-start justify-between gap-2 px-3 sm:px-5 pt-3 pointer-events-none">
            {/* Score + Combo + Timer */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pointer-events-auto">
              <div className="rounded-2xl bg-[#052942]/82 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-white shadow-lg flex items-center gap-3">
                <div>
                  <div className="text-[10px] font-bold text-cyan-200 leading-none">ניקוד</div>
                  <div className="text-lg sm:text-xl font-black font-num leading-tight">
                    {hud.score.toLocaleString('he-IL')}
                  </div>
                </div>
                <span className="h-7 w-px bg-white/20" aria-hidden="true" />
                <div>
                  <div className="text-[10px] font-bold text-cyan-200 leading-none">מרחק</div>
                  <div className="text-sm sm:text-base font-black font-num leading-tight">
                    {hud.distanceM} מ׳
                  </div>
                </div>
                <span className="h-7 w-px bg-white/20" aria-hidden="true" />
                <div>
                  <div className="text-[10px] font-bold text-cyan-200 leading-none">
                    {hud.mode === 'practice' ? 'זמן' : 'נותר'}
                  </div>
                  <div className="text-sm sm:text-base font-black font-num leading-tight">
                    {hud.mode === 'practice'
                      ? `${hud.elapsedSec}ש׳`
                      : `${hud.timeRemainingSec}ש׳`}
                  </div>
                </div>
              </div>

              {hud.comboCount >= 1 && (
                <div className="rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-2 border-white shadow-lg px-3 py-1">
                  <div className="text-xs sm:text-sm font-black font-num leading-none">
                    קומבו x{hud.comboMultiplier} · {hud.comboCount}
                  </div>
                  <div className="mt-1 h-1.5 w-20 rounded-full bg-amber-950/25 overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-75"
                      style={{ width: `${Math.round(hud.comboTimerFrac * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Balance Meter + Lives + Controls */}
            <div className="flex items-center gap-2 pointer-events-auto">
              {/* Explicit text+icon Balance Gauge */}
              <div className="hidden sm:flex flex-col rounded-2xl bg-[#052942]/82 backdrop-blur-md border border-white/25 px-3 py-1.5 min-w-[118px] text-white">
                <div className="flex items-center justify-between text-[10px] font-black">
                  <span>שיווי משקל</span>
                  <span className={hud.stability < 30 ? 'text-rose-300' : hud.stability < 58 ? 'text-amber-200' : 'text-emerald-300'}>
                    {stabilityState}
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${stabilityBarColor}`}
                    style={{ width: `${hud.stability}%` }}
                  />
                </div>
              </div>

              {/* Lives (only in Challenge modes) */}
              {hud.mode !== 'practice' ? (
                <div
                  className="flex items-center gap-0.5 rounded-2xl bg-[#052942]/82 backdrop-blur-md border border-white/25 px-2.5 py-2"
                  aria-label={`חיים שנותרו: ${hud.lives} מתוך ${hud.maxLives}`}
                >
                  {Array.from({ length: hud.maxLives }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-4 h-4 ${i < hud.lives ? 'fill-rose-500 text-rose-200' : 'text-white/25'}`}
                    />
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => engineRef.current?.finishEarly()}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white px-3 py-2 text-xs font-black cursor-pointer whitespace-nowrap"
                >
                  סיים אימון
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAudioMenu((v) => !v)}
                aria-label="בקרת שמע"
                className="w-9 h-9 rounded-xl bg-[#052942]/82 hover:bg-[#083B5E] text-white border border-white/25 flex items-center justify-center cursor-pointer"
              >
                {audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
              </button>

              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label="השהה משחק"
                className="w-9 h-9 rounded-xl bg-[#052942]/82 hover:bg-[#083B5E] text-white border border-white/25 flex items-center justify-center cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Compact Volume Popover */}
          {showAudioMenu && screen === 'playing' && (
            <div className="absolute top-16 left-4 z-30 w-56 rounded-2xl bg-[#052942]/95 border border-cyan-300/45 p-3.5 text-white shadow-2xl space-y-2.5 text-xs font-bold">
              <div className="flex items-center justify-between">
                <span>מוזיקת איים</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.music}
                  onChange={(e) => setAudioSettings({ music: Number(e.target.value), muted: false })}
                  className="w-24 accent-cyan-400"
                />
              </div>
              <div className="flex items-center justify-between">
                <span>גלים ואפקטים</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.sfx}
                  onChange={(e) => setAudioSettings({ sfx: Number(e.target.value), muted: false })}
                  className="w-24 accent-amber-400"
                />
              </div>
              <button
                type="button"
                onClick={() => setAudioSettings({ muted: !audio.muted })}
                className="w-full rounded-lg bg-white/15 hover:bg-white/25 py-1.5 font-black cursor-pointer"
              >
                {audio.muted ? 'בטל השתקה' : 'השתק הכל'}
              </button>
            </div>
          )}

          {/* Optional subtle Practice Mode live tip */}
          {hud.hintText && screen === 'playing' && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-none rounded-xl bg-slate-950/65 text-amber-100 border border-white/20 px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap">
              {hud.hintText}
            </div>
          )}

          {/* Touch & Click Action Bar (Bottom Edges, leaving center ocean completely open!) */}
          <div className="absolute bottom-3 inset-x-3 z-20 flex items-end justify-between gap-2 pointer-events-none">
            {/* Steer + Jump */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                aria-label="הטיה ימינה והאצה"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineRef.current?.setControl('right', true);
                }}
                onPointerUp={() => engineRef.current?.setControl('right', false)}
                onPointerLeave={() => engineRef.current?.setControl('right', false)}
                onPointerCancel={() => engineRef.current?.setControl('right', false)}
                className="w-12 h-12 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/88 text-white border-2 border-white/35 flex items-center justify-center active:scale-95 touch-none cursor-pointer"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="הטיה שמאלה ובלימה"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineRef.current?.setControl('left', true);
                }}
                onPointerUp={() => engineRef.current?.setControl('left', false)}
                onPointerLeave={() => engineRef.current?.setControl('left', false)}
                onPointerCancel={() => engineRef.current?.setControl('left', false)}
                className="w-12 h-12 rounded-2xl bg-[#052942]/72 hover:bg-[#083B5E]/88 text-white border-2 border-white/35 flex items-center justify-center active:scale-95 touch-none cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="התכופף וקפוץ"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineRef.current?.setControl('jump', true);
                }}
                onPointerUp={() => engineRef.current?.setControl('jump', false)}
                onPointerLeave={() => engineRef.current?.setControl('jump', false)}
                onPointerCancel={() => engineRef.current?.setControl('jump', false)}
                className="h-12 px-5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-2 border-white font-black text-sm shadow-lg active:scale-95 touch-none cursor-pointer whitespace-nowrap"
              >
                קפיצה
              </button>
            </div>

            {/* Trick Triggers (lit up brightly when airborne!) */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {SURF_TRICK_ORDER.map((id) => {
                const tr = SURF_TRICKS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      engineRef.current?.triggerTrick(id);
                    }}
                    className={`h-11 px-2.5 sm:px-3.5 rounded-2xl border-2 text-xs font-black transition-all active:scale-95 touch-none cursor-pointer whitespace-nowrap flex flex-col items-center justify-center leading-none ${
                      hud.canTrick
                        ? 'bg-cyan-400 hover:bg-cyan-300 border-white text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.65)]'
                        : 'bg-[#052942]/68 border-white/25 text-white/80'
                    }`}
                  >
                    <span>{tr.shortName}</span>
                    <span className="text-[9px] font-num opacity-80 mt-0.5 hidden sm:inline">{tr.keyLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* PAUSED OVERLAY */}
      {screen === 'paused' && (
        <div className="absolute inset-0 z-30 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF7] text-slate-900 border-[3px] border-sky-500 shadow-2xl p-6 text-center space-y-4">
            <h2 className="text-2xl font-black text-sky-950">המשחק מושהה</h2>
            <div className="space-y-2 rounded-2xl bg-sky-50 border border-sky-200 p-3 text-xs font-bold text-slate-700">
              <div className="flex items-center justify-between">
                <span>מוזיקת איים</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.music}
                  onChange={(e) => setAudioSettings({ music: Number(e.target.value), muted: false })}
                  className="w-32 accent-sky-600"
                />
              </div>
              <div className="flex items-center justify-between">
                <span>צלילי גלים ואפקטים</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.sfx}
                  onChange={(e) => setAudioSettings({ sfx: Number(e.target.value), muted: false })}
                  className="w-32 accent-amber-500"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-black cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                המשך לגלוש
              </button>
              <button
                type="button"
                onClick={() => handleStartGame(selectedMode)}
                className="w-full rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 py-2.5 text-sm font-black cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                התחל מחדש
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.stop();
                  setScreen('title');
                }}
                className="w-full rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 py-2 text-sm font-extrabold cursor-pointer"
              >
                מסך ראשי
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 py-2 text-sm font-extrabold cursor-pointer"
              >
                חזרה לחוף הסודי
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS SCREEN */}
      {screen === 'results' && lastResult && (
        <div className="absolute inset-0 z-30 bg-[#042136]/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl bg-[#FFFDF7] text-slate-900 border-[3px] border-amber-400 shadow-2xl p-5 sm:p-6 space-y-4 my-auto">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="shrink-0">
                <CelebratorySurferCanvas avatar={avatar} boardId={progress.selectedBoard} />
              </div>
              <div className="flex-1 text-center sm:text-right space-y-1">
                <div className="text-xs font-extrabold text-sky-700">
                  {SURF_MODES[lastResult.mode].name} · {lastResult.distanceM} מ׳ · {lastResult.elapsedSec} שניות
                </div>
                <h2 className="text-3xl font-black text-sky-950">
                  {rewardResp?.isNewBest ? 'שיא אישי חדש!' : 'גלישה נהדרת!'}
                </h2>
                <div className="flex items-center justify-center sm:justify-start gap-3 pt-1">
                  <span className="text-3xl font-black font-num text-amber-600">
                    {lastResult.score.toLocaleString('he-IL')} נק׳
                  </span>
                  <span className="text-sm font-black px-2.5 py-1 rounded-xl bg-sky-950 text-amber-300">
                    דירוג {lastResult.rank}
                  </span>
                </div>
              </div>
            </div>

            {/* Rewards Row (Existing GAMEZONE Coins — exact 1 point = 1 coin!) */}
            <div className="rounded-2xl bg-gradient-to-l from-amber-50 to-sky-50 border border-amber-200 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-black text-amber-950">
                  <GameCoinIcon className="w-6 h-6" />
                  <span>
                    {submitting
                      ? 'מאמת תוצאות ומעביר מטבעות לחשבון...'
                      : rewardError
                        ? rewardError
                        : rewardResp
                          ? `+${rewardResp.coinsAwarded.toLocaleString('he-IL')} מטבעות GAMEZONE${
                              rewardResp.levelUpBonus ? ` (+${rewardResp.levelUpBonus.toLocaleString('he-IL')} בונוס רמה!)` : ''
                            }`
                          : `${lastResult.score.toLocaleString('he-IL')} מטבעות ממתינים לאישור`}
                  </span>
                </div>
                {rewardResp && (
                  <div className="text-xs font-extrabold text-sky-800">
                    +{rewardResp.xpAwarded} נק׳ ניסיון · רמת גלישה {rewardResp.progress.skillLevel}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
                <span>
                  יחס המרה: 1 נקודה = 1 מטבע · יתרה עדכנית:{' '}
                  <strong className="font-num text-amber-800">{user.coins.toLocaleString('he-IL')}</strong> מטבעות
                </span>
                {rewardResp?.alreadyClaimed && (
                  <span className="text-emerald-700 font-extrabold">הפרס כבר נרשם בחשבונך</span>
                )}
                {rewardError && !submitting && (
                  <button
                    type="button"
                    onClick={() => void submitRunResult(lastResult, currentSessionIdRef.current)}
                    className="rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 px-2.5 py-1 text-[11px] font-black cursor-pointer"
                  >
                    נסה שוב
                  </button>
                )}
              </div>
            </div>

            {/* Newly Unlocked Surfboards */}
            {rewardResp && rewardResp.newlyUnlockedBoards.length > 0 && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-3 space-y-2">
                <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  פתחת גלשן חדש!
                </div>
                <div className="flex flex-wrap gap-3">
                  {rewardResp.newlyUnlockedBoards.map((bid) => (
                    <div key={bid} className="flex items-center gap-2 bg-white rounded-xl px-2.5 py-1.5 border border-emerald-200">
                      <SurfboardMiniCanvas boardId={bid} width={74} height={24} />
                      <span className="text-xs font-black text-emerald-950">{SURFBOARD_MAP[bid].name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Run Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {[
                { label: 'תרגילים שנחתו', value: lastResult.tricksLanded },
                { label: 'נחיתות מושלמות', value: lastResult.perfectLandings },
                { label: 'קומבו מקסימלי', value: `x${lastResult.maxCombo}` },
                { label: 'כוכבי ים', value: lastResult.starsCollected, icon: true },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">{stat.label}</div>
                  <div className="text-lg font-black font-num text-slate-900 flex items-center justify-center gap-1">
                    {stat.icon && <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden="true" />}
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleStartGame(lastResult.mode)}
                className="rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 hover:brightness-105 text-white py-3 text-sm font-black shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                שחק שוב
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.stop();
                  setScreen('title');
                }}
                className="rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 py-3 text-sm font-black cursor-pointer"
              >
                בחר מצב / גלשן
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 py-3 text-sm font-extrabold cursor-pointer"
              >
                חזרה לחוף הסודי
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
