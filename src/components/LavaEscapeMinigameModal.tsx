import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  Coins,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LAVA_ESCAPE_ASSETS } from '../game/lavaEscape/assets';
import { LavaEscapeGameEngine } from '../game/lavaEscape/engine';
import { lavaEscapeSound } from '../game/lavaEscape/soundEngine';
import type {
  LavaEscapeAvatarPose,
  LavaEscapeCompleteResponse,
  LavaEscapeHudSnapshot,
  LavaEscapeLeaderboardRow,
  LavaEscapeProgressData,
  LavaEscapeRunResult,
  LavaEscapeScreenState,
} from '../game/lavaEscape/types';
import { api } from '../lib/api';
import { getAudioSettings, setAudioSettings, subscribeAudioSettings } from '../lib/sound';
import type { FullGameState, UserPrivate } from '../types';
import { LavaEscapeTitleScreen } from './LavaEscapeTitleScreen';
import { WorldAvatar } from './WorldAvatar';

interface LavaEscapeMinigameModalProps {
  user: UserPrivate;
  reduceMotion?: boolean;
  onGameStateUpdate: (state: FullGameState) => void;
  onClose: () => void;
}

const DEFAULT_PROGRESS: LavaEscapeProgressData = {
  bestScore: 0,
  bestHeight: 0,
  totalRuns: 0,
  totalGems: 0,
  maxCombo: 0,
  skillXp: 0,
  skillLevel: 1,
};

const INITIAL_HUD: LavaEscapeHudSnapshot = {
  score: 0,
  heightM: 0,
  gemsCollected: 0,
  combo: 0,
  maxCombo: 0,
  shieldActive: false,
  lavaDanger: 0,
  elapsedSec: 0,
  stageLabel: 'בסיס הלוע',
};

export function LavaEscapeMinigameModal({
  user,
  reduceMotion = false,
  onGameStateUpdate,
  onClose,
}: LavaEscapeMinigameModalProps) {
  const [screen, setScreen] = useState<LavaEscapeScreenState>('title');
  const [countdownText, setCountdownText] = useState<string>('');
  const [progress, setProgress] = useState<LavaEscapeProgressData>(DEFAULT_PROGRESS);
  const [leaderboard, setLeaderboard] = useState<LavaEscapeLeaderboardRow[]>([]);
  const [hud, setHud] = useState<LavaEscapeHudSnapshot>(INITIAL_HUD);
  const [lastResult, setLastResult] = useState<LavaEscapeRunResult | null>(null);
  const [reward, setReward] = useState<LavaEscapeCompleteResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => getAudioSettings().muted);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LavaEscapeGameEngine | null>(null);
  const avatarWrapRef = useRef<HTMLDivElement | null>(null);
  const avatarInnerRef = useRef<HTMLDivElement | null>(null);
  const shieldAuraRef = useRef<HTMLDivElement | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const sessionPromiseRef = useRef<Promise<string | null> | null>(null);
  const runSeqRef = useRef(0);
  const countdownTimerRef = useRef<number | null>(null);
  const onGameStateUpdateRef = useRef(onGameStateUpdate);
  onGameStateUpdateRef.current = onGameStateUpdate;
  const pendingCountdownRef = useRef(false);
  const progressBestRef = useRef(progress.bestScore);
  progressBestRef.current = progress.bestScore;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  // Keep mute button synced with global GAMEZONE audio settings
  useEffect(() => {
    const unsub = subscribeAudioSettings((s) => setMuted(s.muted));
    return unsub;
  }, []);

  // Load saved progress and leaderboard on mount
  useEffect(() => {
    let active = true;
    api
      .lavaEscapeProgress()
      .then((res) => {
        if (!active) return;
        setProgress(res.progress);
        setLeaderboard(res.leaderboard);
        engineRef.current?.setPersonalBest(res.progress.bestScore);
      })
      .catch(() => {
        // non-blocking initial fetch
      });
    return () => {
      active = false;
    };
  }, []);

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const runCountdownSequence = useCallback(() => {
    clearCountdown();
    engineRef.current?.resetWorld('countdown');
    const steps = ['3', '2', '1', 'טפס!'];
    let idx = 0;

    const tick = () => {
      if (idx >= steps.length) {
        setCountdownText('');
        setScreen('playing');
        engineRef.current?.setMode('playing');
        lavaEscapeSound.startMusic();
        return;
      }
      const label = steps[idx];
      setCountdownText(label);
      lavaEscapeSound.playCountdown(idx === steps.length - 1);
      idx += 1;
      countdownTimerRef.current = window.setTimeout(tick, idx === steps.length ? 460 : 620);
    };
    tick();
  }, [clearCountdown]);

  const submitRun = useCallback(async (result: LavaEscapeRunResult) => {
    const seq = runSeqRef.current;
    let sid = sessionIdRef.current;
    if (!sid && sessionPromiseRef.current) {
      sid = await sessionPromiseRef.current;
    }
    if (!sid || seq !== runSeqRef.current) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.lavaEscapeCompleteRun({
        sessionId: sid,
        score: result.score,
        heightM: result.heightM,
        gemsCollected: result.gemsCollected,
        maxCombo: result.maxCombo,
        elapsedSec: result.elapsedSec,
      });
      if (seq !== runSeqRef.current) return;
      setReward(res);
      setProgress(res.progress);
      setLeaderboard(res.leaderboard);
      engineRef.current?.setPersonalBest(res.progress.bestScore);
      if (res.isNewBest) {
        lavaEscapeSound.playNewBest();
      }
      if (res.state) {
        onGameStateUpdateRef.current(res.state);
      }
    } catch (err) {
      if (seq !== runSeqRef.current) return;
      setSubmitError(err instanceof Error ? err.message : 'שמירת התוצאה נכשלה. נסה שוב.');
    } finally {
      if (seq === runSeqRef.current) {
        setSubmitting(false);
      }
    }
  }, []);

  // Apply 60fps avatar transforms directly to DOM ref — zero React re-renders per frame!
  const applyAvatarPose = useCallback((pose: LavaEscapeAvatarPose) => {
    const wrap = avatarWrapRef.current;
    const inner = avatarInnerRef.current;
    const aura = shieldAuraRef.current;
    if (!wrap || !inner) return;

    if (!pose.visible) {
      wrap.style.opacity = '0';
      return;
    }
    wrap.style.opacity = '1';

    // WorldAvatar size="md" renders ~96px artwork centered inside its wrapper; anchor feet at screenY
    const avatarScale = Math.max(0.56, Math.min(1.18, pose.scale * 0.86));
    const facingFlip = pose.facing === 'left' ? -1 : 1;
    wrap.style.transform = `translate3d(${pose.screenX}px, ${pose.screenY}px, 0) translate(-50%, -88%)`;
    inner.style.transform = `scale(${(pose.scaleX * avatarScale * facingFlip).toFixed(3)}, ${(
      pose.scaleY * avatarScale
    ).toFixed(3)}) rotate(${(pose.rotationDeg * facingFlip).toFixed(2)}deg)`;
    inner.style.filter =
      pose.hitFlash > 0.1
        ? `brightness(${(1 + pose.hitFlash * 1.1).toFixed(2)}) drop-shadow(0 0 12px rgba(254,240,138,0.85))`
        : pose.heatRatio > 0.15
          ? `drop-shadow(0 0 ${Math.round(8 + pose.heatRatio * 10)}px rgba(249,115,22,0.85))`
          : 'drop-shadow(0 4px 8px rgba(10,3,4,0.65))';

    if (aura) {
      aura.style.opacity = pose.shielded ? '1' : '0';
    }
  }, []);

  const isStageMounted = screen !== 'title';

  // Mount Canvas engine once modal leaves title screen; only dispose on return to title or unmount
  useEffect(() => {
    if (!isStageMounted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new LavaEscapeGameEngine(
      canvas,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onAvatarPose: applyAvatarPose,
        onGameOver: (result) => {
          setLastResult(result);
          setScreen('game_over');
          void submitRun(result);
        },
      },
      { reduceMotion: reduceMotionRef.current, personalBestScore: progressBestRef.current },
    );
    engineRef.current = engine;
    engine.startLoop();

    if (pendingCountdownRef.current) {
      pendingCountdownRef.current = false;
      runCountdownSequence();
    }

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, [isStageMounted, applyAvatarPose, submitRun, runCountdownSequence]);

  useEffect(() => {
    engineRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    engineRef.current?.setPersonalBest(progress.bestScore);
  }, [progress.bestScore]);

  // Cleanup audio and timers on unmount
  useEffect(() => {
    return () => {
      clearCountdown();
      lavaEscapeSound.stopMusic();
    };
  }, [clearCountdown]);

  const beginRun = useCallback(() => {
    clearCountdown();
    lavaEscapeSound.unlock();
    runSeqRef.current += 1;
    const seq = runSeqRef.current;
    setLastResult(null);
    setReward(null);
    setSubmitError(null);
    setSubmitting(false);
    setHud(INITIAL_HUD);

    // Request server-authoritative session ID cleanly in the background
    sessionIdRef.current = null;
    sessionPromiseRef.current = api
      .lavaEscapeStartRun()
      .then((res) => {
        if (seq === runSeqRef.current) {
          sessionIdRef.current = res.sessionId;
        }
        return res.sessionId;
      })
      .catch(() => null);

    if (engineRef.current) {
      setScreen('countdown');
      runCountdownSequence();
    } else {
      pendingCountdownRef.current = true;
      setScreen('countdown');
    }
  }, [clearCountdown, runCountdownSequence]);

  // Keyboard controls (uses e.code so WASD/P work even when keyboard is set to Hebrew)
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused' && screen !== 'countdown') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screen === 'playing') {
          setScreen('paused');
          engineRef.current?.setPaused(true);
        } else if (screen === 'paused') {
          setScreen('playing');
          engineRef.current?.setPaused(false);
        }
        return;
      }
      if (screen !== 'playing') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engineRef.current?.setMoveKey('left', true);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engineRef.current?.setMoveKey('right', true);
      } else if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
        engineRef.current?.triggerJumpDown();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engineRef.current?.setMoveKey('left', false);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engineRef.current?.setMoveKey('right', false);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engineRef.current?.triggerJumpUp();
      }
    };

    const onBlur = () => {
      engineRef.current?.setMoveKey('left', false);
      engineRef.current?.setMoveKey('right', false);
      engineRef.current?.triggerJumpUp();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen]);

  const handleToggleMute = () => {
    const next = !getAudioSettings().muted;
    setAudioSettings({ muted: next });
    setMuted(next);
  };

  const handleTogglePause = () => {
    if (screen === 'playing') {
      setScreen('paused');
      engineRef.current?.setPaused(true);
    } else if (screen === 'paused') {
      setScreen('playing');
      engineRef.current?.setPaused(false);
    }
  };

  const handleExit = () => {
    clearCountdown();
    lavaEscapeSound.stopMusic();
    engineRef.current?.dispose();
    engineRef.current = null;
    onClose();
  };

  if (screen === 'title') {
    return (
      <LavaEscapeTitleScreen
        user={user}
        progress={progress}
        leaderboard={leaderboard}
        muted={muted}
        reduceMotion={reduceMotion}
        onToggleMute={handleToggleMute}
        onStart={beginRun}
        onClose={handleExit}
      />
    );
  }

  const deathHeadline =
    lastResult?.deathReason === 'boulder'
      ? 'סלע בוער פגע בך!'
      : lastResult?.deathReason === 'fire'
        ? 'נלכדת בפרץ הלהבה!'
        : 'הלבה השיגה אותך!';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] overflow-hidden bg-[#160504] text-white select-none touch-none"
    >
      {/* Full-viewport 60fps animated volcano canvas */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Real existing GAMEZONE player avatar overlaid directly at feet coordinates */}
      <div
        ref={avatarWrapRef}
        aria-hidden="true"
        className="pointer-events-none [&_*]:pointer-events-none absolute left-0 top-0 z-10 will-change-transform"
        style={{ opacity: 0 }}
      >
        <div ref={avatarInnerRef} className="relative origin-[50%_88%] will-change-transform">
          {/* Protective Phoenix Crystal Shield aura */}
          <div
            ref={shieldAuraRef}
            className="pointer-events-none absolute inset-[-10px] rounded-full border-2 border-cyan-300/90 transition-opacity duration-150"
            style={{
              opacity: 0,
              background:
                'radial-gradient(circle, rgba(103,232,249,0.28) 0%, rgba(34,211,238,0.12) 60%, transparent 78%)',
              boxShadow: '0 0 18px rgba(56,189,248,0.65)',
            }}
          />
          <WorldAvatar
            username={user.username}
            level={user.level}
            avatarSpecies={user.avatarSpecies}
            avatarColor={user.avatarColor}
            avatarEyeColor={user.avatarEyeColor}
            avatarEyes={user.avatarEyes}
            avatarExpression={user.avatarExpression}
            avatarHat={user.avatarHat}
            avatarOutfit={user.avatarOutfit}
            avatarShirt={user.avatarShirt}
            avatarPants={user.avatarPants}
            avatarShoes={user.avatarShoes}
            avatarGlasses={user.avatarGlasses}
            avatarCostume={user.avatarCostume}
            avatarAccessory={user.avatarAccessory}
            facing="right"
            size="md"
            showLabel={false}
            isSelf
          />
        </div>
      </div>

      {/* Minimal, uncluttered top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 sm:px-5 pt-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleExit}
            aria-label="חזרה לאי הר הגעש"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#240805]/80 hover:bg-[#3A0E08]/95 border border-amber-300/35 text-amber-100 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePause}
            aria-label={screen === 'paused' ? 'המשך משחק' : 'השהה משחק'}
            disabled={screen !== 'playing' && screen !== 'paused'}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#240805]/80 hover:bg-[#3A0E08]/95 border border-amber-300/35 text-amber-100 disabled:opacity-45 cursor-pointer"
          >
            {screen === 'paused' ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'בטל השתקה' : 'השתק צלילים'}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#240805]/80 hover:bg-[#3A0E08]/95 border border-amber-300/35 text-amber-100 cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        {/* Crisp numeric readouts (zero cluttered card boxes) */}
        <div className="flex items-center gap-3 sm:gap-5 px-3.5 py-2 rounded-2xl bg-[#240805]/72 border border-amber-300/25 backdrop-blur-xs tabular-nums">
          <div className="text-center leading-tight">
            <div className="text-[10px] font-bold text-amber-200/75">גובה</div>
            <div className="text-base sm:text-xl font-black text-orange-300">
              {hud.heightM.toLocaleString('he-IL')} מ׳
            </div>
          </div>
          <div className="w-px h-7 bg-amber-300/20" />
          <div className="text-center leading-tight">
            <div className="text-[10px] font-bold text-amber-200/75">ניקוד</div>
            <div className="text-base sm:text-xl font-black text-amber-200">
              {hud.score.toLocaleString('he-IL')}
            </div>
          </div>
          <div className="hidden sm:block w-px h-7 bg-amber-300/20" />
          <div className="hidden sm:flex items-center gap-1.5 text-yellow-200 font-black text-base">
            <img
              src={LAVA_ESCAPE_ASSETS.pickupGem}
              alt=""
              referrerPolicy="no-referrer"
              className="w-5 h-6 object-contain"
            />
            <span>{hud.gemsCollected.toLocaleString('he-IL')}</span>
          </div>
          {hud.shieldActive && (
            <Shield className="w-5 h-5 text-cyan-300 shrink-0" aria-label="מגן פעיל" />
          )}
        </div>

        {/* Right spacer for clean balance / zone indicator */}
        <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl bg-[#240805]/72 border border-amber-300/20 text-xs font-black text-amber-200">
          {hud.stageLabel}
        </div>
      </header>

      {/* Active combo streak callout */}
      {screen === 'playing' && hud.combo >= 3 && (
        <div className="pointer-events-none fixed left-4 top-20 z-20 text-left">
          <div
            className="text-xl sm:text-2xl font-black text-yellow-300 drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)] tabular-nums"
            style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
          >
            x{Math.min(4, 1 + Math.floor((hud.combo - 1) / 3))} רצף!
          </div>
        </div>
      )}

      {/* 3-2-1-Go Countdown */}
      {screen === 'countdown' && countdownText && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <span
            key={countdownText}
            className="text-7xl sm:text-8xl font-black text-amber-200 gz-pop-in"
            style={{
              fontFamily: '"Secular One", "Rubik", sans-serif',
              WebkitTextStroke: '5px #431407',
              textShadow: '0 10px 26px rgba(0,0,0,0.85)',
            }}
          >
            {countdownText}
          </span>
        </div>
      )}

      {/* Mobile & Touch Controls (large >= 48px targets) */}
      {screen === 'playing' && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:hidden pointer-events-none">
          <div className="flex items-center gap-3 pointer-events-auto" dir="ltr">
            <button
              type="button"
              aria-label="זוז שמאלה"
              onPointerDown={() => engineRef.current?.setTouchMove('left', true)}
              onPointerUp={() => engineRef.current?.setTouchMove('left', false)}
              onPointerCancel={() => engineRef.current?.setTouchMove('left', false)}
              onPointerLeave={() => engineRef.current?.setTouchMove('left', false)}
              className="w-16 h-16 rounded-2xl bg-[#2A0B06]/75 border-2 border-amber-300/50 active:bg-amber-500/40 flex items-center justify-center text-amber-100"
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              aria-label="זוז ימינה"
              onPointerDown={() => engineRef.current?.setTouchMove('right', true)}
              onPointerUp={() => engineRef.current?.setTouchMove('right', false)}
              onPointerCancel={() => engineRef.current?.setTouchMove('right', false)}
              onPointerLeave={() => engineRef.current?.setTouchMove('right', false)}
              className="w-16 h-16 rounded-2xl bg-[#2A0B06]/75 border-2 border-amber-300/50 active:bg-amber-500/40 flex items-center justify-center text-amber-100"
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
          <button
            type="button"
            aria-label="קפוץ"
            onPointerDown={() => engineRef.current?.triggerJumpDown()}
            onPointerUp={() => engineRef.current?.triggerJumpUp()}
            onPointerCancel={() => engineRef.current?.triggerJumpUp()}
            className="pointer-events-auto w-20 h-20 rounded-full bg-gradient-to-b from-amber-300/90 to-orange-600/90 border-[3px] border-[#431407] active:scale-95 flex items-center justify-center text-[#431407] shadow-[0_6px_18px_rgba(0,0,0,0.5)]"
          >
            <ArrowUp className="w-9 h-9 stroke-[3]" />
          </button>
        </div>
      )}

      {/* Pause Overlay */}
      {screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl border-2 border-amber-400/50 bg-[#240805]/95 p-6 text-center shadow-2xl space-y-4">
            <h2
              className="text-3xl font-black text-amber-300"
              style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
            >
              המשחק מושהה
            </h2>
            <button
              type="button"
              onClick={handleTogglePause}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 text-[#431407] font-black text-lg cursor-pointer"
            >
              <Play className="w-5 h-5 fill-[#431407]" />
              <span>המשך לטפס</span>
            </button>
            <button
              type="button"
              onClick={beginRun}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 hover:bg-white/20 text-amber-100 font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>התחל מחדש</span>
            </button>
            <button
              type="button"
              onClick={handleExit}
              className="w-full min-h-[44px] text-sm font-bold text-amber-200/80 hover:text-amber-100 cursor-pointer"
            >
              חזרה לאי הר הגעש
            </button>
          </div>
        </div>
      )}

      {/* Game Over / Results Screen */}
      {screen === 'game_over' && lastResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-[#2E0B06]/97 to-[#1B0604]/97 p-5 sm:p-6 shadow-2xl text-center">
            {(reward?.isNewBest || lastResult.isLocalNewBest) && (
              <div className="inline-flex items-center gap-1.5 text-sm font-black text-yellow-300 mb-1">
                <Sparkles className="w-4 h-4" />
                שיא אישי חדש!
              </div>
            )}
            <h2
              className="text-3xl font-black text-amber-300 mb-1"
              style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
            >
              {deathHeadline}
            </h2>
            <p className="text-sm font-bold text-amber-100/80 mb-5">
              הגעת לגובה {lastResult.heightM.toLocaleString('he-IL')} מטר מתוך הר הגעש
            </p>

            <div className="grid grid-cols-3 gap-2.5 mb-5 tabular-nums">
              <div className="p-3 rounded-2xl bg-[#3A1109]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">גובה</div>
                <div className="text-xl font-black text-orange-300">
                  {lastResult.heightM.toLocaleString('he-IL')} מ׳
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#3A1109]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">ניקוד</div>
                <div className="text-xl font-black text-amber-200">
                  {(reward?.scoreAwarded ?? lastResult.score).toLocaleString('he-IL')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#3A1109]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">קריסטלים</div>
                <div className="text-xl font-black text-yellow-200">
                  {lastResult.gemsCollected.toLocaleString('he-IL')}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 mb-5 text-sm font-bold text-amber-100 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <Coins className="w-4 h-4" />
                {submitting
                  ? 'מחשב פרסים...'
                  : `+${(reward?.coinsAwarded ?? 0).toLocaleString('he-IL')} מטבעות`}
              </span>
              <span className="text-amber-300/30">|</span>
              <span className="inline-flex items-center gap-1.5 text-orange-200">
                <Trophy className="w-4 h-4" />
                שיא: {Math.max(progress.bestScore, lastResult.score).toLocaleString('he-IL')}
              </span>
            </div>

            {submitError && (
              <div className="mb-4 rounded-xl bg-red-950/80 border border-red-400/40 px-3 py-2 text-xs font-bold text-red-200 flex items-center justify-between gap-2">
                <span>{submitError}</span>
                <button
                  type="button"
                  onClick={() => void submitRun(lastResult)}
                  className="underline whitespace-nowrap cursor-pointer"
                >
                  נסה שוב
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <button
                type="button"
                onClick={beginRun}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border-[3px] border-[#431407] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#EA580C] text-[#431407] text-lg font-black shadow-[0_4px_0_#7C2D12] hover:brightness-105 active:translate-y-0.5 cursor-pointer"
                style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
              >
                <RotateCcw className="w-5 h-5" />
                <span>שחק שוב</span>
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full sm:w-auto min-w-[140px] min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-white/10 hover:bg-white/20 border border-amber-300/30 text-amber-100 font-bold whitespace-nowrap cursor-pointer"
              >
                חזרה לאי
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
