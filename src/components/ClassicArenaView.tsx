import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CLASSIC_ROUND_SECONDS,
  ClassicArenaEngine,
  type ClassicControlAction,
  type ClassicHudSnapshot,
  type ClassicMatchResult,
} from '../game/arena/classicEngine';
import { ARENA_FIGHTERS, DIFFICULTY_LABELS, getFighterById, STYLE_LABELS } from '../game/arena/fighters';
import { arenaSound } from '../game/arena/soundEngine';
import {
  ARENA_STAGE_BG_URL,
  type ArenaCompleteResponse,
  type ArenaLeaderboardRow,
  type ArenaProgressData,
} from '../game/arena/types';
import { api } from '../lib/api';
import { getAudioSettings, setAudioSettings } from '../lib/sound';
import type { FullGameState } from '../types';

type ClassicScreen = 'TITLE' | 'FIGHTING' | 'PAUSED' | 'RESULTS';

interface ClassicArenaViewProps {
  onClose: () => void;
  onSwitchMode: () => void;
  onGameStateUpdate: (state: FullGameState) => void;
  progress: ArenaProgressData;
  leaderboard: ArenaLeaderboardRow[];
  onProgressUpdated: (progress: ArenaProgressData, leaderboard: ArenaLeaderboardRow[]) => void;
  reduceMotion?: boolean;
}

function makeInitialClassicHud(heroId: string, oppId: string): ClassicHudSnapshot {
  const hero = getFighterById(heroId);
  const opp = getFighterById(oppId);
  return {
    player: {
      id: hero.id,
      name: hero.name,
      spriteUrl: hero.spriteUrl,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      special: 30,
      comboCount: 0,
      state: 'idle',
      accentColor: hero.accentColor,
    },
    opponent: {
      id: opp.id,
      name: opp.name,
      spriteUrl: opp.spriteUrl,
      hp: opp.maxHp,
      maxHp: opp.maxHp,
      special: 30,
      comboCount: 0,
      state: 'idle',
      accentColor: opp.accentColor,
    },
    roundTimeSec: CLASSIC_ROUND_SECONDS,
    maxRoundTimeSec: CLASSIC_ROUND_SECONDS,
    bannerText: null,
    bannerTone: null,
    hitsLanded: 0,
    blocksSuccess: 0,
    dodgesSuccess: 0,
    specialsUsed: 0,
    score: 0,
    winner: null,
  };
}

export const ClassicArenaView: React.FC<ClassicArenaViewProps> = ({
  onClose,
  onSwitchMode,
  onGameStateUpdate,
  progress,
  leaderboard,
  onProgressUpdated,
  reduceMotion = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ClassicArenaEngine | null>(null);
  const onGameStateUpdateRef = useRef(onGameStateUpdate);
  onGameStateUpdateRef.current = onGameStateUpdate;
  const onProgressUpdatedRef = useRef(onProgressUpdated);
  onProgressUpdatedRef.current = onProgressUpdated;

  const sessionIdRef = useRef<string | null>(null);
  const pendingResultRef = useRef<ClassicMatchResult | null>(null);
  const screenRef = useRef<ClassicScreen>('TITLE');
  const heldCodesRef = useRef<Set<string>>(new Set());

  const [screen, setScreen] = useState<ClassicScreen>('TITLE');
  const [titleTab, setTitleTab] = useState<'fighters' | 'controls' | 'leaderboard'>('fighters');
  const [heroId, setHeroId] = useState<string>(ARENA_FIGHTERS[0].id);
  const [opponentId, setOpponentId] = useState<string>(ARENA_FIGHTERS[1].id);
  const [muted, setMuted] = useState<boolean>(() => getAudioSettings().muted);

  const [hud, setHud] = useState<ClassicHudSnapshot>(() =>
    makeInitialClassicHud(ARENA_FIGHTERS[0].id, ARENA_FIGHTERS[1].id),
  );
  const [matchResult, setMatchResult] = useState<ClassicMatchResult | null>(null);
  const [rewardState, setRewardState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [rewardInfo, setRewardInfo] = useState<ArenaCompleteResponse | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);

  screenRef.current = screen;

  const submitMatchReward = useCallback(async (res: ClassicMatchResult) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) {
      setRewardState('error');
      setRewardError('החיבור לסשן הקרב חסר — אפשר לנסות שוב או לחזור לזירה.');
      return;
    }
    setRewardState('saving');
    setRewardError(null);
    try {
      const resp = await api.arenaChampionCompleteMatch({
        sessionId,
        outcome: res.outcome,
        score: res.score,
        elapsedSec: res.elapsedSec,
        hitsLanded: res.hitsLanded,
        blocksSuccess: res.blocksSuccess,
        dodgesSuccess: res.dodgesSuccess,
        specialsUsed: res.specialsUsed,
      });
      setRewardInfo(resp);
      setRewardState('saved');
      onProgressUpdatedRef.current(resp.progress, resp.leaderboard);
      onGameStateUpdateRef.current(resp.state);
    } catch (err) {
      setRewardState('error');
      setRewardError(err instanceof Error ? err.message : 'שמירת התגמול נכשלה. נסה שוב.');
    }
  }, []);

  const submitRef = useRef(submitMatchReward);
  submitRef.current = submitMatchReward;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ClassicArenaEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (res) => {
        pendingResultRef.current = res;
        setMatchResult(res);
        setScreen('RESULTS');
        void submitRef.current(res);
      },
    });
    engine.setReduceMotion(reduceMotion);
    engineRef.current = engine;

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, [reduceMotion]);

  useEffect(() => {
    if (screen === 'TITLE') {
      engineRef.current?.previewFighters(heroId, opponentId);
    }
  }, [screen, heroId, opponentId]);

  const startFight = useCallback(
    async (customHero?: string, customOpp?: string) => {
      const h = customHero ?? heroId;
      const o = customOpp ?? opponentId;
      setHeroId(h);
      setOpponentId(o);
      setMatchResult(null);
      setRewardInfo(null);
      setRewardState('idle');
      setRewardError(null);
      pendingResultRef.current = null;
      sessionIdRef.current = null;
      heldCodesRef.current.clear();
      setHud(makeInitialClassicHud(h, o));
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setScreen('FIGHTING');

      api
        .arenaChampionStartMatch({ heroId: h, opponentId: o })
        .then((res) => {
          sessionIdRef.current = res.sessionId;
        })
        .catch(() => {
          sessionIdRef.current = null;
        });

      arenaSound.unlock();
      engineRef.current?.startMatch(h, o);
    },
    [heroId, opponentId],
  );

  const togglePause = useCallback(() => {
    setScreen((prev) => {
      if (prev === 'FIGHTING') {
        engineRef.current?.setPaused(true);
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        engineRef.current?.setPaused(false);
        return 'FIGHTING';
      }
      return prev;
    });
  }, []);

  const returnToTitle = useCallback(() => {
    heldCodesRef.current.clear();
    engineRef.current?.stop();
    setScreen('TITLE');
    setMatchResult(null);
    engineRef.current?.previewFighters(heroId, opponentId);
  }, [heroId, opponentId]);

  const cycleNextOpponent = useCallback(() => {
    const idx = ARENA_FIGHTERS.findIndex((f) => f.id === opponentId);
    let next = ARENA_FIGHTERS[(idx + 1) % ARENA_FIGHTERS.length];
    if (next.id === heroId && ARENA_FIGHTERS.length > 1) {
      next = ARENA_FIGHTERS[(idx + 2) % ARENA_FIGHTERS.length];
    }
    void startFight(heroId, next.id);
  }, [heroId, opponentId, startFight]);

  // Capture-phase keyboard handling so Classic Arena keys never leak to WorldCanvas or global shortcuts
  useEffect(() => {
    const mapCode = (code: string): ClassicControlAction | null => {
      switch (code) {
        case 'KeyA':
        case 'ArrowLeft':
          return 'moveLeft';
        case 'KeyD':
        case 'ArrowRight':
          return 'moveRight';
        case 'KeyW':
        case 'ArrowUp':
          return 'jump';
        case 'Space':
        case 'KeyJ':
          return 'attack';
        case 'KeyS':
        case 'ArrowDown':
        case 'KeyK':
          return 'block';
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'Enter':
          return 'dodge';
        case 'KeyF':
        case 'KeyL':
          return 'special';
        default:
          return null;
      }
    };

    const ALL: ClassicControlAction[] = ['moveLeft', 'moveRight', 'jump', 'attack', 'block', 'dodge', 'special'];

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screenRef.current === 'FIGHTING' || screenRef.current === 'PAUSED') {
          e.preventDefault();
          e.stopPropagation();
          togglePause();
        }
        return;
      }
      if (screenRef.current !== 'FIGHTING') return;
      // Swallow KeyE while fighting so nothing underneath can react to E
      if (e.code === 'KeyE') {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const action = mapCode(e.code);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      const wasHeld = heldCodesRef.current.has(e.code);
      heldCodesRef.current.add(e.code);
      if (action === 'moveLeft' || action === 'moveRight' || action === 'block') {
        engineRef.current?.setControl(action, true);
      } else if (!e.repeat && !wasHeld) {
        engineRef.current?.setControl(action, true, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const wasHeld = heldCodesRef.current.delete(e.code);
      const action = mapCode(e.code);
      if (!action && !wasHeld) return;
      if (screenRef.current === 'FIGHTING') {
        e.preventDefault();
        e.stopPropagation();
      }
      if (action) {
        const stillHeld = Array.from(heldCodesRef.current).some((c) => mapCode(c) === action);
        if (!stillHeld) engineRef.current?.setControl(action, false);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (heldCodesRef.current.delete('MouseLeft')) {
        const stillHeld = Array.from(heldCodesRef.current).some((c) => mapCode(c) === 'attack');
        if (!stillHeld) engineRef.current?.setControl('attack', false);
      }
    };

    const onBlur = () => {
      heldCodesRef.current.clear();
      ALL.forEach((a) => engineRef.current?.setControl(a, false));
    };

    window.addEventListener('keydown', onKeyDown, { passive: false, capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [togglePause]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || screenRef.current !== 'FIGHTING') return;
    e.preventDefault();
    arenaSound.unlock();
    const wasHeld = heldCodesRef.current.has('MouseLeft');
    heldCodesRef.current.add('MouseLeft');
    engineRef.current?.setControl('attack', true, !wasHeld);
  }, []);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setAudioSettings({ muted: nextMuted });
    setMuted(nextMuted);
  };

  const bindTouch = (action: ClassicControlAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      arenaSound.unlock();
      engineRef.current?.setControl(action, true, true);
    },
    onPointerUp: () => engineRef.current?.setControl(action, false),
    onPointerLeave: () => engineRef.current?.setControl(action, false),
    onPointerCancel: () => engineRef.current?.setControl(action, false),
  });

  const selectedHero = getFighterById(heroId);
  const selectedOpp = getFighterById(opponentId);
  const pPct = Math.max(0, Math.min(100, Math.round((hud.player.hp / hud.player.maxHp) * 100)));
  const oPct = Math.max(0, Math.min(100, Math.round((hud.opponent.hp / hud.opponent.maxHp) * 100)));

  return (
    <div dir="ltr" className="fixed inset-0 z-[95] flex flex-col bg-slate-950 select-none overflow-hidden">
      <div className="relative w-full h-full">
        <canvas
          ref={canvasRef}
          onMouseDown={handleCanvasMouseDown}
          className={`w-full h-full block object-cover ${screen === 'FIGHTING' ? 'cursor-crosshair' : ''}`}
          aria-label="זירת הקרב הקלאסית - אלוף הזירה"
        />

        {/* CLASSIC TITLE SCREEN */}
        {screen === 'TITLE' && (
          <div
            dir="rtl"
            className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6 bg-slate-950/55 backdrop-blur-[2px] overflow-y-auto"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-amber-500/55 px-3.5 py-2 text-xs sm:text-sm font-black text-amber-100 cursor-pointer"
                >
                  <X className="w-4 h-4 text-amber-300" />
                  <span>חזרה לעולם</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchMode}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-sky-400/55 px-3.5 py-2 text-xs sm:text-sm font-black text-sky-200 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>החלף גרסה</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-amber-500/45 text-amber-200 cursor-pointer"
                aria-label={muted ? 'בטל השתקה' : 'השתק צלילים'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Center Panel */}
            <div className="w-full max-w-4xl mx-auto my-auto rounded-3xl bg-slate-900/92 border-2 border-amber-400/65 p-4 sm:p-6 shadow-2xl flex flex-col gap-4">
              <div className="text-center">
                <h1 className="text-3xl sm:text-5xl font-black text-amber-300 drop-shadow-[0_4px_0_rgba(69,26,3,0.95)]">
                  אלוף הזירה — הגרסה הקלאסית
                </h1>
                <p className="text-xs sm:text-sm font-bold text-slate-300 mt-1">
                  דו-קרב קלאסי בזירה שטוחה · מד חיים · מגן והתחמקות · שעון {CLASSIC_ROUND_SECONDS} שניות
                </p>
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setTitleTab('fighters')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black border cursor-pointer ${
                    titleTab === 'fighters'
                      ? 'bg-amber-400 border-amber-100 text-slate-950'
                      : 'bg-slate-800 border-white/15 text-slate-200'
                  }`}
                >
                  בחירת לוחמים
                </button>
                <button
                  type="button"
                  onClick={() => setTitleTab('controls')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black border cursor-pointer inline-flex items-center gap-1.5 ${
                    titleTab === 'controls'
                      ? 'bg-sky-400 border-sky-100 text-slate-950'
                      : 'bg-slate-800 border-white/15 text-slate-200'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>מקשי שליטה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTitleTab('leaderboard')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black border cursor-pointer inline-flex items-center gap-1.5 ${
                    titleTab === 'leaderboard'
                      ? 'bg-purple-500 border-purple-200 text-white'
                      : 'bg-slate-800 border-white/15 text-slate-200'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>דירוג</span>
                </button>
              </div>

              {titleTab === 'fighters' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-slate-950/75 border border-amber-400/35 p-3">
                    <div className="text-xs font-black text-amber-300 mb-2">הלוחם שלי (שמאל)</div>
                    <div className="grid grid-cols-2 gap-2">
                      {ARENA_FIGHTERS.map((f) => {
                        const active = f.id === heroId;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setHeroId(f.id);
                              if (f.id === opponentId) {
                                const alt = ARENA_FIGHTERS.find((x) => x.id !== f.id);
                                if (alt) setOpponentId(alt.id);
                              }
                            }}
                            className={`rounded-xl p-2 border-2 flex flex-col items-center gap-1 cursor-pointer transition ${
                              active
                                ? 'bg-amber-950/55 border-amber-300'
                                : 'bg-slate-900/80 border-white/10 hover:border-amber-300/45'
                            }`}
                          >
                            <img src={f.spriteUrl} alt={f.name} className="h-16 object-contain" referrerPolicy="no-referrer" />
                            <span className="text-[11px] font-black text-white truncate max-w-full">{f.name}</span>
                            <span className="text-[10px] font-bold text-slate-400">{f.maxHp} חיים · {STYLE_LABELS[f.style]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-950/75 border border-rose-400/35 p-3">
                    <div className="text-xs font-black text-rose-300 mb-2">יריב (ימין)</div>
                    <div className="grid grid-cols-2 gap-2">
                      {ARENA_FIGHTERS.map((f) => {
                        const active = f.id === opponentId;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setOpponentId(f.id)}
                            className={`rounded-xl p-2 border-2 flex flex-col items-center gap-1 cursor-pointer transition ${
                              active
                                ? 'bg-rose-950/55 border-rose-300'
                                : 'bg-slate-900/80 border-white/10 hover:border-rose-300/45'
                            }`}
                          >
                            <img src={f.spriteUrl} alt={f.name} className="h-16 object-contain" referrerPolicy="no-referrer" />
                            <span className="text-[11px] font-black text-white truncate max-w-full">{f.name}</span>
                            <span className="text-[10px] font-bold text-slate-400">{DIFFICULTY_LABELS[f.difficulty]} · {f.maxHp} חיים</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {titleTab === 'controls' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
                  {[
                    { k: 'A / D או ← / →', l: 'תנועה שמאלה וימינה' },
                    { k: 'W / ↑', l: 'קפיצה' },
                    { k: 'SPACE / J / קליק שמאלי', l: 'התקפה רגילה' },
                    { k: 'S / ↓ / K', l: 'חסימה והגנה במגן' },
                    { k: 'SHIFT / ENTER', l: 'התחמקות / דאש מהיר' },
                    { k: 'F / L', l: 'התקפה מיוחדת (כשמד האנרגיה מלא)' },
                  ].map((row) => (
                    <div key={row.k} className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2.5">
                      <span className="text-slate-200">{row.l}</span>
                      <span dir="ltr" className="px-2 py-0.5 rounded bg-slate-800 border border-amber-400/40 text-amber-200 font-black whitespace-nowrap">
                        {row.k}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {titleTab === 'leaderboard' && (
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                  <div className="text-xs font-bold text-slate-300 text-center pb-1">
                    השיא שלך: {progress.bestScore.toLocaleString('he-IL')} · ניצחונות: {progress.wins} · רמה: {progress.skillLevel}
                  </div>
                  {leaderboard.length === 0 ? (
                    <p className="text-center text-sm text-slate-400 py-6">עדיין אין קרבות בטבלה.</p>
                  ) : (
                    leaderboard.map((row, i) => (
                      <div key={row.uid} className="flex items-center justify-between rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-sm">
                        <span className="font-bold text-white">{i + 1}. {row.username}</span>
                        <span className="text-xs font-black text-amber-300 tabular-nums">
                          {row.wins} נצ׳ · {row.bestScore.toLocaleString('he-IL')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="text-xs font-bold text-slate-300">
                  <span className="text-amber-300 font-black">{selectedHero.name}</span> מול{' '}
                  <span className="text-rose-300 font-black">{selectedOpp.name}</span> · אצטדיון הטורניר הקלאסי
                </div>
                <button
                  type="button"
                  onClick={() => void startFight()}
                  className="w-full sm:w-auto px-10 py-3.5 rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-orange-600 hover:brightness-110 text-stone-950 font-black text-xl border-2 border-amber-100 shadow-[0_5px_0_#78350F] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-6 h-6" />
                  <span>התחל דו-קרב</span>
                </button>
              </div>
            </div>

            <div className="text-center text-[11px] font-bold text-amber-100/80">
              <img src={ARENA_STAGE_BG_URL} alt="" className="hidden" aria-hidden="true" />
              A/D תנועה · W קפיצה · SPACE/קליק שמאלי התקפה · S מגן · SHIFT דאש · F מיוחד
            </div>
          </div>
        )}

        {/* CLASSIC COMBAT HUD (Player LEFT, Opponent RIGHT) */}
        {(screen === 'FIGHTING' || screen === 'PAUSED') && (
          <div dir="ltr" className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
            <div className="w-full max-w-6xl mx-auto flex items-start justify-between gap-3">
              {/* LEFT: PLAYER HP */}
              <div className="flex-1 max-w-[390px] rounded-2xl bg-slate-950/84 border-2 border-amber-400/80 p-2.5 sm:p-3 shadow-xl">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span dir="rtl" className="text-xs sm:text-sm font-black text-amber-200 truncate">{hud.player.name}</span>
                  <span className="text-xs sm:text-sm font-black text-white tabular-nums">{hud.player.hp}/{hud.player.maxHp}</span>
                </div>
                <div className="h-4 rounded-full bg-slate-900 overflow-hidden border border-white/20">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-lime-400 to-amber-300 transition-all duration-150"
                    style={{ width: `${pPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full transition-all duration-150 ${hud.player.special >= 100 ? 'bg-amber-300 animate-pulse' : 'bg-sky-400'}`}
                      style={{ width: `${hud.player.special}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-amber-200 whitespace-nowrap">
                    {hud.player.special >= 100 ? 'מיוחד (F)' : `${hud.player.special}%`}
                  </span>
                </div>
              </div>

              {/* CENTER TIMER */}
              <div className="flex flex-col items-center gap-1 shrink-0 pointer-events-auto">
                <div className="px-4 py-1.5 rounded-2xl bg-slate-950/90 border-2 border-amber-400/80 shadow-lg text-center">
                  <div className={`text-xl sm:text-3xl font-black leading-none tabular-nums ${hud.roundTimeSec <= 15 ? 'text-rose-400 animate-pulse' : 'text-amber-100'}`}>
                    {hud.roundTimeSec}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={togglePause} className="p-1.5 rounded-lg bg-slate-950/85 border border-white/20 text-white cursor-pointer" aria-label="השהה">
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={handleToggleMute} className="p-1.5 rounded-lg bg-slate-950/85 border border-white/20 text-white cursor-pointer" aria-label="צלילים">
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <button type="button" onClick={returnToTitle} className="p-1.5 rounded-lg bg-slate-950/85 border border-white/20 text-white cursor-pointer" aria-label="חזור">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* RIGHT: OPPONENT HP */}
              <div className="flex-1 max-w-[390px] rounded-2xl bg-slate-950/84 border-2 border-rose-400/80 p-2.5 sm:p-3 shadow-xl">
                <div className="flex flex-row-reverse items-center justify-between gap-2 mb-1">
                  <span dir="rtl" className="text-xs sm:text-sm font-black text-rose-200 truncate">{hud.opponent.name}</span>
                  <span className="text-xs sm:text-sm font-black text-white tabular-nums">{hud.opponent.hp}/{hud.opponent.maxHp}</span>
                </div>
                <div className="h-4 rounded-full bg-slate-900 overflow-hidden border border-white/20">
                  <div
                    className="h-full ml-auto bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-150"
                    style={{ width: `${oPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex flex-row-reverse items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full ml-auto transition-all duration-150 ${hud.opponent.special >= 100 ? 'bg-rose-300 animate-pulse' : 'bg-orange-400'}`}
                      style={{ width: `${hud.opponent.special}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-rose-200 whitespace-nowrap">{hud.opponent.special}%</span>
                </div>
              </div>
            </div>

            {hud.bannerText && (
              <div className="flex justify-center">
                <div dir="rtl" className="px-6 py-2 rounded-2xl bg-slate-950/70 border border-amber-300/60 text-2xl sm:text-4xl font-black text-amber-200 drop-shadow-lg">
                  {hud.bannerText}
                </div>
              </div>
            )}

            {/* Touch Controls */}
            <div className="w-full max-w-6xl mx-auto flex items-end justify-between gap-2 pointer-events-auto opacity-85 hover:opacity-100">
              <div className="flex items-center gap-1.5">
                <button type="button" {...bindTouch('moveLeft')} className="p-2.5 rounded-xl bg-slate-950/85 border-2 border-white/25 text-white cursor-pointer" aria-label="שמאלה">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button type="button" {...bindTouch('moveRight')} className="p-2.5 rounded-xl bg-slate-950/85 border-2 border-white/25 text-white cursor-pointer" aria-label="ימינה">
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button type="button" {...bindTouch('jump')} className="p-2.5 rounded-xl bg-emerald-500/90 border-2 border-emerald-200 text-slate-950 cursor-pointer" aria-label="קפיצה">
                  <ArrowUp className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" {...bindTouch('block')} className="px-3 py-2.5 rounded-xl bg-sky-500/90 border-2 border-sky-200 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer">
                  <Shield className="w-4 h-4" />
                  <span className="hidden sm:inline">מגן</span>
                </button>
                <button type="button" {...bindTouch('dodge')} className="px-3 py-2.5 rounded-xl bg-cyan-500/90 border-2 border-cyan-100 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer">
                  <Wind className="w-4 h-4" />
                  <span className="hidden sm:inline">דאש</span>
                </button>
                <button type="button" {...bindTouch('attack')} className="px-3.5 py-2.5 rounded-xl bg-amber-400 border-2 border-amber-100 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer">
                  <Swords className="w-4 h-4" />
                  <span>התקפה</span>
                </button>
                <button
                  type="button"
                  {...bindTouch('special')}
                  disabled={hud.player.special < 100}
                  className={`px-3 py-2.5 rounded-xl border-2 font-black text-xs inline-flex items-center gap-1 ${
                    hud.player.special >= 100
                      ? 'bg-purple-500 border-amber-200 text-white animate-pulse cursor-pointer'
                      : 'bg-slate-900/75 border-white/15 text-white/40 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>מיוחד</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSE */}
        {screen === 'PAUSED' && (
          <div dir="rtl" className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900/96 border-2 border-amber-400/60 p-6 text-center shadow-2xl flex flex-col gap-3">
              <h2 className="text-3xl font-black text-amber-300">המשחק מושהה</h2>
              <button type="button" onClick={togglePause} className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-lg inline-flex items-center justify-center gap-2 cursor-pointer">
                <Play className="w-5 h-5" />
                <span>המשך דו-קרב</span>
              </button>
              <button type="button" onClick={() => void startFight()} className="w-full py-2.5 rounded-xl bg-slate-800 border border-white/15 text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                <span>התחל מחדש</span>
              </button>
              <button type="button" onClick={returnToTitle} className="w-full py-2.5 rounded-xl bg-slate-800 border border-white/15 text-amber-100 font-bold cursor-pointer">
                בחר לוחמים
              </button>
              <button type="button" onClick={onSwitchMode} className="w-full py-2.5 rounded-xl bg-slate-800 border border-sky-400/35 text-sky-200 font-bold cursor-pointer">
                החלף גרסת משחק
              </button>
              <button type="button" onClick={onClose} className="w-full py-2 text-sm font-bold text-slate-300 hover:text-white cursor-pointer">
                חזרה לעולם
              </button>
            </div>
          </div>
        )}

        {/* RESULTS */}
        {screen === 'RESULTS' && matchResult && (
          <div dir="rtl" className="absolute inset-0 bg-slate-950/72 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-3xl bg-slate-900/96 border-2 border-amber-400/70 p-6 text-center shadow-2xl flex flex-col gap-4">
              <div>
                <div className="text-xs font-black text-amber-300 mb-1">סיום דו-קרב · הגרסה הקלאסית</div>
                <h2 className={`text-4xl font-black ${matchResult.outcome === 'win' ? 'text-amber-300' : matchResult.outcome === 'draw' ? 'text-cyan-300' : 'text-rose-300'}`}>
                  {matchResult.outcome === 'win' ? 'ניצחון קלאסי!' : matchResult.outcome === 'draw' ? 'תיקו!' : 'הפסד בקרב'}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">ניקוד</div>
                  <div className="text-lg font-black text-white tabular-nums">{matchResult.score.toLocaleString('he-IL')}</div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">פגיעות</div>
                  <div className="text-lg font-black text-amber-300 tabular-nums">{matchResult.hitsLanded}</div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">חסימות</div>
                  <div className="text-lg font-black text-sky-300 tabular-nums">{matchResult.blocksSuccess}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-amber-500/15 border border-amber-300/40 p-3 flex items-center justify-center gap-2 text-sm font-black text-amber-200">
                {rewardState === 'saving' && <span>מעדכן מטבעות ושיאי זירה...</span>}
                {rewardState === 'saved' && rewardInfo && (
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>+{rewardInfo.coinsAwarded.toLocaleString('he-IL')} מטבעות</span>
                    {rewardInfo.isNewBest && <span className="text-xs px-2 py-0.5 rounded bg-amber-400 text-slate-950">שיא חדש!</span>}
                  </span>
                )}
                {rewardState === 'error' && (
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-rose-200 text-xs">
                      <AlertCircle className="w-4 h-4" />
                      {rewardError}
                    </span>
                    <button
                      type="button"
                      onClick={() => pendingResultRef.current && void submitMatchReward(pendingResultRef.current)}
                      className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      נסה שוב
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => void startFight()} className="py-3 rounded-xl bg-amber-400 text-slate-950 font-black cursor-pointer">
                  קרב חוזר
                </button>
                <button type="button" onClick={cycleNextOpponent} className="py-3 rounded-xl bg-purple-600 text-white font-black cursor-pointer">
                  יריב הבא
                </button>
                <button type="button" onClick={onSwitchMode} className="py-2.5 rounded-xl bg-slate-800 border border-sky-400/35 text-sky-200 font-bold text-sm cursor-pointer">
                  החלף לגרסת קרבות זירה
                </button>
                <button type="button" onClick={onClose} className="py-2.5 rounded-xl bg-slate-800 border border-white/15 text-slate-200 font-bold text-sm cursor-pointer">
                  חזרה לעולם
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
