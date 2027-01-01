import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Hand,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { ArenaTitleScreen } from './ArenaTitleScreen';
import { ArenaOnlineLobby } from './ArenaOnlineLobby';
import { ClassicArenaView } from './ClassicArenaView';
import { subscribeArenaMp } from '../game/arena/mpClient';
import type {
  ArenaMpOnlineUser,
  ArenaMpQueueStatus,
  ArenaMpRoomSnapshot,
} from '../game/arena/mpTypes';
import { ArenaChampionEngine, type ArenaControlAction } from '../game/arena/engine';
import { ARENA_FIGHTERS, getFighterById } from '../game/arena/fighters';
import {
  ARENA_KEY_ACTION_LIST,
  MOUSE_LEFT_CODE,
  assignArenaKey,
  cloneDefaultKeybindings,
  formatKeyCode,
  formatKeyCodesLabel,
  formatKeyboardOnlyLabel,
  isMouseLeftBound,
  loadArenaKeybindings,
  saveArenaKeybindings,
  toggleMouseLeftBinding,
  type ArenaBindableAction,
  type ArenaKeybindings,
} from '../game/arena/keybindings';
import { arenaSound } from '../game/arena/soundEngine';
import { ARENA_STAGES, getStageById } from '../game/arena/stages';
import {
  ARENA_ROUND_SECONDS,
  ARENA_STAGE_BG_URL,
  ARENA_TOTAL_STOCKS,
  type ArenaCompleteResponse,
  type ArenaGameScreen,
  type ArenaHudSnapshot,
  type ArenaLeaderboardRow,
  type ArenaMatchResult,
  type ArenaProgressData,
  type WeaponId,
} from '../game/arena/types';
import { api } from '../lib/api';
import { getAudioSettings, setAudioSettings } from '../lib/sound';
import type { FullGameState } from '../types';

interface ArenaChampionModalProps {
  onClose: () => void;
  onGameStateUpdate: (state: FullGameState) => void;
  reduceMotion?: boolean;
  myUid?: string;
  myUsername?: string;
  wsConnected?: boolean;
  sendWsPayload?: (payload: Record<string, unknown>) => boolean;
  initialOnlineRoomCode?: string | null;
  onClearInitialOnlineRoomCode?: () => void;
}

const DEFAULT_PROGRESS: ArenaProgressData = {
  wins: 0,
  losses: 0,
  bestScore: 0,
  totalMatches: 0,
  skillXp: 0,
  skillLevel: 1,
};

function makeInitialHud(heroId: string, oppId: string, stageId: string): ArenaHudSnapshot {
  const hero = getFighterById(heroId);
  const opp = getFighterById(oppId);
  const stage = getStageById(stageId);
  return {
    stageId: stage.id,
    stageName: stage.name,
    player: {
      id: hero.id,
      name: hero.name,
      spriteUrl: hero.spriteUrl,
      damagePercent: 0,
      stocks: ARENA_TOTAL_STOCKS,
      maxStocks: ARENA_TOTAL_STOCKS,
      kos: 0,
      weaponId: 'unarmed',
      weaponName: 'אגרופנים',
      weaponAccent: '#E2E8F0',
      special: 60,
      animState: 'idle',
      comboCount: 0,
      jumpsRemaining: hero.airJumps,
      accentColor: hero.accentColor,
      facing: 1,
    },
    opponent: {
      id: opp.id,
      name: opp.name,
      spriteUrl: opp.spriteUrl,
      damagePercent: 0,
      stocks: ARENA_TOTAL_STOCKS,
      maxStocks: ARENA_TOTAL_STOCKS,
      kos: 0,
      weaponId: 'unarmed',
      weaponName: 'אגרופנים',
      weaponAccent: '#E2E8F0',
      special: 60,
      animState: 'idle',
      comboCount: 0,
      jumpsRemaining: opp.airJumps,
      accentColor: opp.accentColor,
      facing: -1,
    },
    roundTimeSec: ARENA_ROUND_SECONDS,
    maxRoundTimeSec: ARENA_ROUND_SECONDS,
    bannerText: null,
    bannerTone: null,
    hitsLanded: 0,
    blocksSuccess: 0,
    dodgesSuccess: 0,
    specialsUsed: 0,
    weaponsPicked: 0,
    damageDealt: 0,
    damageTaken: 0,
    maxCombo: 0,
    score: 0,
    winner: null,
  };
}

function getDamageColor(pct: number): string {
  if (pct >= 140) return '#EF4444';
  if (pct >= 100) return '#F97316';
  if (pct >= 60) return '#FACC15';
  if (pct >= 25) return '#FEF08A';
  return '#FFFFFF';
}

const WeaponMiniIcon: React.FC<{ weaponId: WeaponId; className?: string }> = ({
  weaponId,
  className = 'w-5 h-4',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [weaponId]);

  if (weaponId !== 'unarmed' && !imgFailed) {
    return (
      <img
        src={`/assets/arena/weapons/${weaponId}.png`}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]`}
        aria-hidden="true"
      />
    );
  }
  if (weaponId === 'sword') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M5 19L19 5M14 5h5v5" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 13l3 3" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (weaponId === 'hammer') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M12 20V9" stroke="#D6D3D1" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="5" y="4" width="14" height="7" rx="2" fill="#F97316" stroke="#1C1917" strokeWidth="1.8" />
      </svg>
    );
  }
  if (weaponId === 'spear') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path d="M4 20L17 7" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M14 5l6-1-1 6-5-5Z" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="1.4" />
      </svg>
    );
  }
  if (weaponId === 'gauntlets') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <rect x="6" y="7" width="12" height="11" rx="3" fill="#A855F7" stroke="#1E1B4B" strokeWidth="1.8" />
        <path d="M8 7V5M12 7V4.5M16 7V5" stroke="#F5D0FE" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return <Swords className={className} />;
};

const StockTokens: React.FC<{
  stocks: number;
  maxStocks: number;
  color: string;
}> = ({ stocks, maxStocks, color }) => (
  <div className="flex items-center gap-1" aria-label={`${stocks} פסילות נותרו מתוך ${maxStocks}`}>
    {Array.from({ length: maxStocks }).map((_, idx) => {
      const alive = idx < stocks;
      return (
        <span
          key={idx}
          className="inline-block w-3.5 h-3.5 rotate-45 border-2 transition-all duration-200"
          style={{
            backgroundColor: alive ? color : 'rgba(15, 23, 42, 0.72)',
            borderColor: alive ? '#FFFFFF' : 'rgba(148, 163, 184, 0.45)',
            boxShadow: alive ? `0 0 8px ${color}` : 'none',
            opacity: alive ? 1 : 0.45,
          }}
        />
      );
    })}
  </div>
);

export const ArenaChampionModal: React.FC<ArenaChampionModalProps> = ({
  onClose,
  onGameStateUpdate,
  reduceMotion = false,
  myUid = '',
  wsConnected = false,
  sendWsPayload,
  initialOnlineRoomCode = null,
  onClearInitialOnlineRoomCode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArenaChampionEngine | null>(null);
  const onGameStateUpdateRef = useRef(onGameStateUpdate);
  onGameStateUpdateRef.current = onGameStateUpdate;
  const sendWsPayloadRef = useRef(sendWsPayload);
  sendWsPayloadRef.current = sendWsPayload;

  const sessionIdRef = useRef<string | null>(null);
  const pendingResultRef = useRef<ArenaMatchResult | null>(null);
  const screenRef = useRef<ArenaGameScreen>('TITLE');
  const heldCodesRef = useRef<Set<string>>(new Set());

  const [mode, setMode] = useState<'choose' | 'brawlhalla' | 'classic'>('choose');
  const [screen, setScreen] = useState<ArenaGameScreen>('TITLE');
  const [heroId, setHeroId] = useState<string>(ARENA_FIGHTERS[0].id);
  const [opponentId, setOpponentId] = useState<string>(ARENA_FIGHTERS[1].id);
  const [stageId, setStageId] = useState<string>(ARENA_STAGES[0].id);
  const [muted, setMuted] = useState<boolean>(() => getAudioSettings().muted);
  const [keybindings, setKeybindings] = useState<ArenaKeybindings>(() => loadArenaKeybindings());
  const keybindingsRef = useRef<ArenaKeybindings>(keybindings);
  keybindingsRef.current = keybindings;

  const [showPauseKeys, setShowPauseKeys] = useState(false);
  const [showControlsHint, setShowControlsHint] = useState(false);
  const controlsHintTimerRef = useRef<number | null>(null);
  const [rebindingPauseTarget, setRebindingPauseTarget] = useState<{
    action: ArenaBindableAction;
    slotIndex: number;
  } | null>(null);
  const rebindingPauseTargetRef = useRef(rebindingPauseTarget);
  rebindingPauseTargetRef.current = rebindingPauseTarget;

  const [progress, setProgress] = useState<ArenaProgressData>(DEFAULT_PROGRESS);
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardRow[]>([]);

  const [hud, setHud] = useState<ArenaHudSnapshot>(() =>
    makeInitialHud(ARENA_FIGHTERS[0].id, ARENA_FIGHTERS[1].id, ARENA_STAGES[0].id),
  );
  const [matchResult, setMatchResult] = useState<ArenaMatchResult | null>(null);
  const [rewardState, setRewardState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [rewardInfo, setRewardInfo] = useState<ArenaCompleteResponse | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);

  // Online Multiplayer state
  const [onlineLobbyOpen, setOnlineLobbyOpen] = useState(false);
  const [onlineQueue, setOnlineQueue] = useState<ArenaMpQueueStatus>({ inQueue: false, queueCount: 0 });
  const [onlineRoom, setOnlineRoom] = useState<ArenaMpRoomSnapshot | null>(null);
  const onlineRoomRef = useRef<ArenaMpRoomSnapshot | null>(null);
  onlineRoomRef.current = onlineRoom;
  const [onlinePlayers, setOnlinePlayers] = useState<ArenaMpOnlineUser[]>([]);
  const [onlineStatusMsg, setOnlineStatusMsg] = useState<string | null>(null);
  const [onlineErrorMsg, setOnlineErrorMsg] = useState<string | null>(null);
  const isOnlineFight = Boolean(onlineRoom && onlineRoom.status === 'fighting');

  screenRef.current = screen;

  // Hook engine input forwarding callback & subscribe to server-authoritative arena:* events
  useEffect(() => {
    const unsub = subscribeArenaMp((msg) => {
      if (msg.event === 'arena:queue_status') {
        setOnlineQueue(msg.payload);
        setOnlineErrorMsg(null);
      } else if (msg.event === 'arena:online_players') {
        setOnlinePlayers(msg.payload.players);
      } else if (msg.event === 'arena:invite_sent') {
        setOnlineStatusMsg(`ההזמנה נשלחה אל ${msg.payload.targetUsername}!`);
        setOnlineErrorMsg(null);
      } else if (msg.event === 'arena:invite_declined') {
        setOnlineErrorMsg(`${msg.payload.byUsername} דחה את ההזמנה.`);
      } else if (msg.event === 'arena:error') {
        setOnlineErrorMsg(msg.payload.error);
      } else if (msg.event === 'arena:room_state') {
        const next = msg.payload;
        const prev = onlineRoomRef.current;
        setOnlineRoom(next);
        setOnlineErrorMsg(null);

        if (!next) {
          if (prev && (prev.status === 'fighting' || prev.status === 'countdown')) {
            engineRef.current?.exitOnlineMode();
            engineRef.current?.stop();
            setScreen('TITLE');
          }
          return;
        }

        setOnlineLobbyOpen(true);
        if (next.status === 'fighting' && prev?.status !== 'fighting') {
          setMode('brawlhalla');
          setScreen('FIGHTING');
          setShowControlsHint(true);
          if (engineRef.current && myUid) {
            engineRef.current.setOnlineInputCallback((input) => {
              sendWsPayloadRef.current?.({ action: 'arena:input', input });
            });
            engineRef.current.startOnlineMatch(next, myUid);
          }
        } else if (next.status === 'fighting' && engineRef.current && myUid) {
          engineRef.current.applyOnlineRoomSnapshot(next, myUid);
        } else if (next.status === 'finished') {
          if (engineRef.current && myUid) {
            engineRef.current.applyOnlineRoomSnapshot(next, myUid);
          }
          engineRef.current?.setOnlineInputCallback(null);
          const mySide = next.playerA.uid === myUid ? 'a' : 'b';
          arenaSound.playResult(next.winnerSide === mySide);
          api.state().then((res) => onGameStateUpdateRef.current(res.state)).catch(() => undefined);
        }
      } else if (msg.event === 'arena:frame') {
        if (engineRef.current && myUid) {
          engineRef.current.applyOnlineFrame(msg.payload, myUid);
        }
      }
    });
    return () => {
      unsub();
    };
  }, [myUid]);

  // Auto-open invite room when accepting an incoming Arena invite from anywhere in GAMEZONE
  useEffect(() => {
    if (!initialOnlineRoomCode || !sendWsPayload) return;
    setMode('brawlhalla');
    setOnlineLobbyOpen(true);
    setOnlineErrorMsg(null);
    sendWsPayload({ action: 'arena:join_room', code: initialOnlineRoomCode, heroId });
    onClearInitialOnlineRoomCode?.();
  }, [initialOnlineRoomCode, sendWsPayload, heroId, onClearInitialOnlineRoomCode]);

  // Ensure engine attaches input callback if canvas mounts slightly after room enters fighting
  useEffect(() => {
    if (onlineRoom?.status === 'fighting' && engineRef.current && myUid) {
      setScreen('FIGHTING');
      setShowControlsHint(true);
      engineRef.current.setOnlineInputCallback((input) => {
        sendWsPayloadRef.current?.({ action: 'arena:input', input });
      });
      engineRef.current.startOnlineMatch(onlineRoom, myUid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, onlineRoom?.roomId, onlineRoom?.status]);

  // Clean up queue/room membership if modal unmounts
  useEffect(() => {
    return () => {
      sendWsPayloadRef.current?.({ action: 'arena:queue_leave' });
      if (onlineRoomRef.current) {
        sendWsPayloadRef.current?.({ action: 'arena:leave_room' });
      }
    };
  }, []);

  const clearControlsHintTimer = useCallback(() => {
    if (controlsHintTimerRef.current !== null) {
      window.clearTimeout(controlsHintTimerRef.current);
      controlsHintTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearControlsHintTimer(), [clearControlsHintTimer]);

  const handleRebindKey = useCallback((action: ArenaBindableAction, code: string, slotIndex = 0) => {
    setKeybindings((prev) => {
      const next = assignArenaKey(prev, action, code, slotIndex);
      saveArenaKeybindings(next);
      return next;
    });
  }, []);

  const handleToggleMouseLeft = useCallback((action: ArenaBindableAction) => {
    setKeybindings((prev) => {
      const next = toggleMouseLeftBinding(prev, action);
      saveArenaKeybindings(next);
      return next;
    });
  }, []);

  const handleResetKeybindings = useCallback(() => {
    const defaults = cloneDefaultKeybindings();
    saveArenaKeybindings(defaults);
    setKeybindings(defaults);
  }, []);

  const submitMatchReward = useCallback(async (result: ArenaMatchResult) => {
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
        outcome: result.outcome,
        score: result.score,
        elapsedSec: result.elapsedSec,
        hitsLanded: result.hitsLanded,
        blocksSuccess: result.blocksSuccess,
        dodgesSuccess: result.dodgesSuccess,
        specialsUsed: result.specialsUsed,
      });
      setRewardInfo(resp);
      setProgress(resp.progress);
      setLeaderboard(resp.leaderboard);
      setRewardState('saved');
      onGameStateUpdateRef.current(resp.state);
    } catch (err) {
      setRewardState('error');
      setRewardError(err instanceof Error ? err.message : 'שמירת התגמול נכשלה. נסה שוב.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .arenaChampionProgress()
      .then((data) => {
        if (!active) return;
        setProgress(data.progress);
        setLeaderboard(data.leaderboard);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const submitRewardRef = useRef(submitMatchReward);
  submitRewardRef.current = submitMatchReward;

  useEffect(() => {
    if (mode !== 'brawlhalla') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ArenaChampionEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: (res) => {
        pendingResultRef.current = res;
        setMatchResult(res);
        setScreen('RESULTS');
        void submitRewardRef.current(res);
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
  }, [mode, reduceMotion]);

  useEffect(() => {
    if (mode === 'brawlhalla' && screen === 'TITLE') {
      engineRef.current?.previewFighters(heroId, opponentId, stageId);
    }
  }, [mode, screen, heroId, opponentId, stageId]);

  const startFight = useCallback(
    async (customHeroId?: string, customOppId?: string, customStageId?: string) => {
      const nextHero = customHeroId ?? heroId;
      const nextOpp = customOppId ?? opponentId;
      const nextStage = customStageId ?? stageId;
      setHeroId(nextHero);
      setOpponentId(nextOpp);
      setStageId(nextStage);
      setMatchResult(null);
      setRewardInfo(null);
      setRewardState('idle');
      setRewardError(null);
      pendingResultRef.current = null;
      sessionIdRef.current = null;
      setHud(makeInitialHud(nextHero, nextOpp, nextStage));
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setScreen('FIGHTING');
      clearControlsHintTimer();
      setShowControlsHint(true);

      api
        .arenaChampionStartMatch({ heroId: nextHero, opponentId: nextOpp })
        .then((res) => {
          sessionIdRef.current = res.sessionId;
        })
        .catch(() => {
          sessionIdRef.current = null;
        });

      arenaSound.unlock();
      engineRef.current?.startMatch(nextHero, nextOpp, nextStage);
    },
    [heroId, opponentId, stageId, clearControlsHintTimer],
  );

  const togglePause = useCallback(() => {
    setShowPauseKeys(false);
    setRebindingPauseTarget(null);
    setScreen((prev) => {
      if (prev === 'FIGHTING') {
        if (!onlineRoomRef.current || onlineRoomRef.current.status !== 'fighting') {
          engineRef.current?.setPaused(true);
        }
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        engineRef.current?.setPaused(false);
        return 'FIGHTING';
      }
      return prev;
    });
  }, []);

  const openPauseKeys = useCallback(() => {
    setRebindingPauseTarget(null);
    setShowPauseKeys(true);
    setScreen((prev) => {
      if (prev === 'FIGHTING') {
        if (!onlineRoomRef.current || onlineRoomRef.current.status !== 'fighting') {
          engineRef.current?.setPaused(true);
        }
        return 'PAUSED';
      }
      return prev;
    });
  }, []);

  const returnToTitle = useCallback(() => {
    clearControlsHintTimer();
    setShowControlsHint(false);
    setShowPauseKeys(false);
    setRebindingPauseTarget(null);
    if (onlineRoomRef.current) {
      sendWsPayloadRef.current?.({ action: 'arena:leave_room' });
      engineRef.current?.setOnlineInputCallback(null);
      engineRef.current?.exitOnlineMode();
      setOnlineRoom(null);
      setOnlineLobbyOpen(false);
    }
    engineRef.current?.stop();
    setScreen('TITLE');
    setMatchResult(null);
    engineRef.current?.previewFighters(heroId, opponentId, stageId);
  }, [heroId, opponentId, stageId, clearControlsHintTimer]);

  const cycleNextOpponent = useCallback(() => {
    const idx = ARENA_FIGHTERS.findIndex((f) => f.id === opponentId);
    let next = ARENA_FIGHTERS[(idx + 1) % ARENA_FIGHTERS.length];
    if (next.id === heroId && ARENA_FIGHTERS.length > 1) {
      next = ARENA_FIGHTERS[(idx + 2) % ARENA_FIGHTERS.length];
    }
    const nextStageIdx = (ARENA_STAGES.findIndex((s) => s.id === stageId) + 1) % ARENA_STAGES.length;
    void startFight(heroId, next.id, ARENA_STAGES[nextStageIdx].id);
  }, [heroId, opponentId, stageId, startFight]);

  useEffect(() => {
    if (screen !== 'FIGHTING') {
      heldCodesRef.current.clear();
      (
        ['moveLeft', 'moveRight', 'up', 'crouch', 'jump', 'attack', 'dodge', 'special', 'pickup'] as ArenaControlAction[]
      ).forEach((act) => engineRef.current?.setControl(act, false));
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [screen]);

  useEffect(() => {
    if (mode !== 'brawlhalla') return;
    const ALL_ACTIONS: ArenaControlAction[] = [
      'moveLeft',
      'moveRight',
      'up',
      'crouch',
      'jump',
      'attack',
      'dodge',
      'special',
      'pickup',
    ];
    const CONTINUOUS_ACTIONS = new Set<ArenaBindableAction>(['moveLeft', 'moveRight', 'crouch']);

    const releaseAll = () => {
      heldCodesRef.current.clear();
      ALL_ACTIONS.forEach((act) => engineRef.current?.setControl(act, false));
    };

    const getMatchingActions = (code: string, bindings: ArenaKeybindings): ArenaBindableAction[] => {
      const matched: ArenaBindableAction[] = [];
      for (const meta of ARENA_KEY_ACTION_LIST) {
        if (bindings[meta.action].includes(code)) {
          matched.push(meta.action);
        }
      }
      return matched;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const pauseRebind = rebindingPauseTargetRef.current;
      if (pauseRebind && screenRef.current === 'PAUSED') {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          setRebindingPauseTarget(null);
          return;
        }
        handleRebindKey(pauseRebind.action, e.code, pauseRebind.slotIndex);
        setRebindingPauseTarget(null);
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screenRef.current === 'FIGHTING' || screenRef.current === 'PAUSED') {
          e.preventDefault();
          e.stopPropagation();
          togglePause();
        }
        return;
      }
      if (screenRef.current !== 'FIGHTING') return;

      const bindings = keybindingsRef.current;
      const matched = getMatchingActions(e.code, bindings);
      if (matched.length === 0) {
        if (e.code === 'KeyE') {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      const wasHeld = heldCodesRef.current.has(e.code);
      heldCodesRef.current.add(e.code);

      for (const action of matched) {
        if (CONTINUOUS_ACTIONS.has(action)) {
          engineRef.current?.setControl(action, true);
        } else if (!e.repeat && !wasHeld) {
          engineRef.current?.setControl(action, true, true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const wasHeld = heldCodesRef.current.delete(e.code);
      const bindings = keybindingsRef.current;
      const matched = getMatchingActions(e.code, bindings);
      if (matched.length === 0 && !wasHeld) return;

      if (screenRef.current === 'FIGHTING' && matched.length > 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      for (const action of matched) {
        const stillHeld = bindings[action].some((code) => heldCodesRef.current.has(code));
        if (!stillHeld) {
          engineRef.current?.setControl(action, false);
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const wasHeld = heldCodesRef.current.delete(MOUSE_LEFT_CODE);
      if (!wasHeld) return;
      const bindings = keybindingsRef.current;
      const matched = getMatchingActions(MOUSE_LEFT_CODE, bindings);
      for (const action of matched) {
        const stillHeld = bindings[action].some((code) => heldCodesRef.current.has(code));
        if (!stillHeld) {
          engineRef.current?.setControl(action, false);
        }
      }
    };

    const onBlur = () => releaseAll();
    const onVisibilityChange = () => {
      if (document.hidden) releaseAll();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false, capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [mode, handleRebindKey, togglePause]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    if (screenRef.current !== 'FIGHTING') return;
    const bindings = keybindingsRef.current;
    const matched = ARENA_KEY_ACTION_LIST.filter((m) =>
      bindings[m.action].includes(MOUSE_LEFT_CODE),
    ).map((m) => m.action);
    if (matched.length === 0) return;
    e.preventDefault();
    arenaSound.unlock();
    const wasHeld = heldCodesRef.current.has(MOUSE_LEFT_CODE);
    heldCodesRef.current.add(MOUSE_LEFT_CODE);
    for (const action of matched) {
      engineRef.current?.setControl(action, true, !wasHeld);
    }
  }, []);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setAudioSettings({ muted: nextMuted });
    setMuted(nextMuted);
  };

  const bindTouchControl = (action: ArenaControlAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      arenaSound.unlock();
      engineRef.current?.setControl(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setControl(action, false);
    },
    onPointerLeave: () => engineRef.current?.setControl(action, false),
    onPointerCancel: () => engineRef.current?.setControl(action, false),
  });

  const pColor = getDamageColor(hud.player.damagePercent);
  const oColor = getDamageColor(hud.opponent.damagePercent);

  const fmtTime = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  const switchToChooser = useCallback(() => {
    clearControlsHintTimer();
    setShowControlsHint(false);
    setShowPauseKeys(false);
    setRebindingPauseTarget(null);
    heldCodesRef.current.clear();
    engineRef.current?.stop();
    setScreen('TITLE');
    setMatchResult(null);
    setMode('choose');
  }, [clearControlsHintTimer]);

  if (mode === 'choose') {
    return (
      <div
        dir="rtl"
        className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md p-4 sm:p-6 select-none overflow-y-auto"
      >
        <div className="w-full max-w-4xl flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-amber-500/50 px-3.5 py-2 text-xs sm:text-sm font-black text-amber-100 cursor-pointer"
            >
              <X className="w-4 h-4 text-amber-300" />
              <span>חזרה לעולם</span>
            </button>
            <div className="hidden sm:flex items-center gap-3 rounded-xl bg-slate-900/85 border border-amber-400/35 px-3.5 py-2 text-xs font-black text-amber-200 tabular-nums">
              <span>{progress.wins} ניצחונות</span>
              <span aria-hidden="true" className="text-amber-500/40">·</span>
              <span>רמה {progress.skillLevel}</span>
              <span aria-hidden="true" className="text-amber-500/40">·</span>
              <span>שיא {progress.bestScore.toLocaleString('he-IL')}</span>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-4xl sm:text-6xl font-black text-amber-300 drop-shadow-[0_4px_0_rgba(69,26,3,0.95)]">
              אלוף הזירה
            </h1>
            <p className="text-sm sm:text-base font-bold text-slate-300 mt-1.5">
              בחר באיזו גרסה תרצה לשחק — הניקוד, הניצחונות והדירוג נשמרים עבור שתיהן
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* BRAWLHALLA MODE */}
            <button
              type="button"
              onClick={() => {
                arenaSound.unlock();
                setScreen('TITLE');
                setMode('brawlhalla');
              }}
              className="group text-right rounded-3xl overflow-hidden bg-slate-900 border-2 border-sky-400/65 hover:border-amber-300 shadow-2xl transition hover:-translate-y-1 cursor-pointer flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-800">
                <img
                  src={ARENA_STAGES[0].bgUrl}
                  alt="אלוף הזירה - קרבות זירה"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                <div className="absolute bottom-3 right-3 text-xl sm:text-2xl font-black text-amber-300 drop-shadow">
                  אלוף הזירה – קרבות זירה
                </div>
              </div>
              <div className="p-4 flex flex-col gap-2">
                <p className="text-xs sm:text-sm font-bold text-slate-200 leading-relaxed">
                  קרב פלטפורמות דו־ממדי בסגנון Brawlhalla: קפיצות ללא הגבלה, פלטפורמות בגבהים שונים, נשקים שנופלים בזירה ו־3 פסילות. העיפו את היריב מחוץ לזירה!
                </p>
                <div className="text-xs font-black text-sky-300 mt-1">כניסה לגרסת קרבות זירה ←</div>
              </div>
            </button>

            {/* CLASSIC MODE */}
            <button
              type="button"
              onClick={() => {
                arenaSound.unlock();
                setMode('classic');
              }}
              className="group text-right rounded-3xl overflow-hidden bg-slate-900 border-2 border-amber-400/65 hover:border-amber-200 shadow-2xl transition hover:-translate-y-1 cursor-pointer flex flex-col"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-slate-800">
                <img
                  src={ARENA_STAGE_BG_URL}
                  alt="אלוף הזירה - הגרסה הקלאסית"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                <div className="absolute bottom-3 right-3 text-xl sm:text-2xl font-black text-amber-200 drop-shadow">
                  אלוף הזירה – הגרסה הקלאסית
                </div>
              </div>
              <div className="p-4 flex flex-col gap-2">
                <p className="text-xs sm:text-sm font-bold text-slate-200 leading-relaxed">
                  דו־קרב גלדיאטורים קלאסי על זירה שטוחה: מד חיים מלא, הגנה במגן, התחמקות, מתקפה מיוחדת ושעון 90 שניות עד נוקאאוט!
                </p>
                <div className="text-xs font-black text-amber-300 mt-1">כניסה לגרסה הקלאסית ←</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'classic') {
    return (
      <ClassicArenaView
        onClose={onClose}
        onSwitchMode={switchToChooser}
        onGameStateUpdate={onGameStateUpdate}
        progress={progress}
        leaderboard={leaderboard}
        onProgressUpdated={(nextProg, nextBoard) => {
          setProgress(nextProg);
          setLeaderboard(nextBoard);
        }}
        reduceMotion={reduceMotion}
      />
    );
  }

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-slate-950 select-none overflow-hidden"
    >
      <div className="relative w-full h-full flex items-center justify-center">
        <canvas
          ref={canvasRef}
          onMouseDown={handleCanvasMouseDown}
          className={`w-full h-full block object-cover ${screen === 'FIGHTING' ? 'cursor-crosshair' : ''}`}
          aria-label="זירת הקרב - אלוף הזירה"
        />

        {/* TITLE SCREEN */}
        {screen === 'TITLE' && !onlineLobbyOpen && (
          <ArenaTitleScreen
            heroId={heroId}
            opponentId={opponentId}
            stageId={stageId}
            onSelectHero={setHeroId}
            onSelectOpponent={setOpponentId}
            onSelectStage={setStageId}
            onStartFight={(h, o, s) => void startFight(h, o, s)}
            onOpenOnline={
              sendWsPayload && myUid
                ? () => {
                    setOnlineErrorMsg(null);
                    setOnlineStatusMsg(null);
                    setOnlineLobbyOpen(true);
                    sendWsPayload({ action: 'arena:sync' });
                    sendWsPayload({ action: 'arena:online_players' });
                  }
                : undefined
            }
            onClose={onClose}
            onSwitchMode={switchToChooser}
            muted={muted}
            onToggleMute={handleToggleMute}
            progress={progress}
            leaderboard={leaderboard}
            reduceMotion={reduceMotion}
            keybindings={keybindings}
            onRebindKey={handleRebindKey}
            onToggleMouseLeft={handleToggleMouseLeft}
            onResetKeybindings={handleResetKeybindings}
          />
        )}

        {/* ONLINE MULTIPLAYER LOBBY / VS WAITING ROOM / RESULTS */}
        {onlineLobbyOpen &&
          myUid &&
          (!onlineRoom || onlineRoom.status !== 'fighting') && (
            <ArenaOnlineLobby
              myUid={myUid}
              myHeroId={heroId}
              myStageId={stageId}
              wsConnected={wsConnected}
              queueStatus={onlineQueue}
              room={onlineRoom}
              onlinePlayers={onlinePlayers}
              statusMessage={onlineStatusMsg}
              errorMessage={onlineErrorMsg}
              onJoinQueue={() => {
                setOnlineErrorMsg(null);
                setOnlineStatusMsg(null);
                sendWsPayload?.({ action: 'arena:queue_join', heroId });
              }}
              onLeaveQueue={() => sendWsPayload?.({ action: 'arena:queue_leave' })}
              onCreateRoom={() => {
                setOnlineErrorMsg(null);
                setOnlineStatusMsg(null);
                sendWsPayload?.({ action: 'arena:create_room', heroId, stageId });
              }}
              onJoinByCode={(code) => {
                setOnlineErrorMsg(null);
                setOnlineStatusMsg(null);
                sendWsPayload?.({ action: 'arena:join_room', code, heroId });
              }}
              onInviteUser={(targetUid) => {
                setOnlineErrorMsg(null);
                sendWsPayload?.({ action: 'arena:invite_user', targetUid, heroId, stageId });
              }}
              onRefreshOnlinePlayers={() => sendWsPayload?.({ action: 'arena:online_players' })}
              onSelectHero={(nextHeroId) => {
                setHeroId(nextHeroId);
                sendWsPayload?.({ action: 'arena:select_hero', heroId: nextHeroId });
              }}
              onSelectStage={(nextStageId) => {
                setStageId(nextStageId);
                sendWsPayload?.({ action: 'arena:select_stage', stageId: nextStageId });
              }}
              onToggleReady={(ready) => sendWsPayload?.({ action: 'arena:set_ready', ready })}
              onLeaveRoom={() => {
                sendWsPayload?.({ action: 'arena:leave_room' });
                engineRef.current?.setOnlineInputCallback(null);
                engineRef.current?.exitOnlineMode();
                engineRef.current?.stop();
                setOnlineRoom(null);
                setScreen('TITLE');
                engineRef.current?.previewFighters(heroId, opponentId, stageId);
              }}
              onRematch={() => sendWsPayload?.({ action: 'arena:rematch' })}
              onBack={() => {
                setOnlineLobbyOpen(false);
                setOnlineErrorMsg(null);
                setOnlineStatusMsg(null);
              }}
            />
          )}

        {/* Live disconnect grace banner during online match */}
        {isOnlineFight && onlineRoom?.disconnectedUid && (
          <div
            dir="rtl"
            className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-xl bg-rose-950/90 border-2 border-rose-400 text-rose-100 text-xs sm:text-sm font-black shadow-lg"
          >
            היריב התנתק זמנית — ניצחון טכני בעוד {onlineRoom.disconnectGraceSec} שנ׳...
          </div>
        )}

        {/* ACTIVE COMBAT HUD — ALWAYS Player on LEFT, Opponent on RIGHT (dir="ltr") */}
        {(screen === 'FIGHTING' || screen === 'PAUSED') && (
          <div
            dir="ltr"
            className="absolute inset-0 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4"
          >
            {/* Top Platform-Fighter Strip */}
            <div className="w-full max-w-6xl mx-auto flex items-start justify-between gap-2 sm:gap-4">
              {/* LEFT: PLAYER */}
              <div className="flex-1 max-w-[360px] rounded-2xl bg-slate-950/82 border-2 border-amber-400/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-sm">
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-slate-900 border-2 border-amber-300 overflow-hidden shrink-0 flex items-end justify-center">
                    <img
                      src={hud.player.spriteUrl}
                      alt={hud.player.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="rtl"
                        className="text-xs sm:text-sm font-black text-amber-200 truncate"
                      >
                        {hud.player.name}
                      </span>
                      <span
                        className="text-2xl sm:text-3xl font-black leading-none tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                        style={{ color: pColor }}
                      >
                        {hud.player.damagePercent}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <StockTokens
                        stocks={hud.player.stocks}
                        maxStocks={hud.player.maxStocks}
                        color="#FBBF24"
                      />
                      <span
                        dir="rtl"
                        className="inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap"
                        style={{ color: hud.player.weaponAccent }}
                      >
                        <WeaponMiniIcon weaponId={hud.player.weaponId} className="w-3.5 h-3.5" />
                        <span>{hud.player.weaponName}</span>
                      </span>
                    </div>
                  </div>
                </div>
                {/* Special meter */}
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.player.special >= 100
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-500 animate-pulse'
                          : 'bg-gradient-to-r from-sky-400 to-amber-400'
                      }`}
                      style={{ width: `${hud.player.special}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-amber-200 tabular-nums whitespace-nowrap">
                    {hud.player.special >= 100
                      ? `מיוחד (${formatKeyCode(keybindings.special[0] || 'Digit9')})`
                      : `${hud.player.special}%`}
                  </span>
                </div>
              </div>

              {/* CENTER: Match Timer & Compact Utility Controls */}
              <div className="flex flex-col items-center gap-1 shrink-0 pointer-events-auto">
                <div className="px-3.5 py-1.5 rounded-2xl bg-slate-950/88 border-2 border-amber-400/75 shadow-lg text-center">
                  <div
                    className={`text-lg sm:text-2xl font-black leading-none tabular-nums ${
                      hud.roundTimeSec <= 20 ? 'text-rose-400 animate-pulse' : 'text-amber-100'
                    }`}
                  >
                    {fmtTime(hud.roundTimeSec)}
                  </div>
                  <div dir="rtl" className="hidden sm:block text-[10px] font-bold text-slate-400 mt-0.5 whitespace-nowrap">
                    {hud.stageName}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/20 text-white cursor-pointer"
                    aria-label="השהה קרב"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={openPauseKeys}
                    className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-cyan-400/35 text-cyan-200 cursor-pointer"
                    aria-label="הגדרות מקשים"
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-white/20 text-white cursor-pointer"
                    aria-label="השתק צלילים"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={returnToTitle}
                    className="p-1.5 rounded-lg bg-slate-950/85 hover:bg-rose-900/80 border border-white/20 text-white cursor-pointer"
                    aria-label="חזרה לבחירת לוחם"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* RIGHT: OPPONENT */}
              <div className="flex-1 max-w-[360px] rounded-2xl bg-slate-950/82 border-2 border-rose-400/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-sm">
                <div className="flex flex-row-reverse items-center gap-2.5">
                  <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-slate-900 border-2 border-rose-300 overflow-hidden shrink-0 flex items-end justify-center">
                    <img
                      src={hud.opponent.spriteUrl}
                      alt={hud.opponent.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-row-reverse items-center justify-between gap-2">
                      <span
                        dir="rtl"
                        className="text-xs sm:text-sm font-black text-rose-200 truncate"
                      >
                        {hud.opponent.name}
                      </span>
                      <span
                        className="text-2xl sm:text-3xl font-black leading-none tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                        style={{ color: oColor }}
                      >
                        {hud.opponent.damagePercent}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-row-reverse items-center justify-between gap-2">
                      <StockTokens
                        stocks={hud.opponent.stocks}
                        maxStocks={hud.opponent.maxStocks}
                        color="#FB7185"
                      />
                      <span
                        dir="rtl"
                        className="inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap"
                        style={{ color: hud.opponent.weaponAccent }}
                      >
                        <WeaponMiniIcon weaponId={hud.opponent.weaponId} className="w-3.5 h-3.5" />
                        <span>{hud.opponent.weaponName}</span>
                      </span>
                    </div>
                  </div>
                </div>
                {/* Opponent Special meter */}
                <div className="mt-1.5 flex flex-row-reverse items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-white/15">
                    <div
                      className={`h-full ml-auto transition-all duration-150 ${
                        hud.opponent.special >= 100
                          ? 'bg-gradient-to-l from-rose-300 via-orange-400 to-red-500 animate-pulse'
                          : 'bg-gradient-to-l from-rose-500 to-orange-400'
                      }`}
                      style={{ width: `${hud.opponent.special}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-rose-200 tabular-nums whitespace-nowrap">
                    {hud.opponent.special}%
                  </span>
                </div>
              </div>
            </div>

            {/* Center Combat Banner */}
            {hud.bannerText && (
              <div className="flex justify-center">
                <div
                  dir="rtl"
                  className={`px-6 py-2 rounded-2xl text-2xl sm:text-4xl font-black tracking-wide drop-shadow-[0_6px_0_rgba(0,0,0,0.85)] ${
                    hud.bannerTone === 'red'
                      ? 'text-rose-100 bg-rose-950/65 border border-rose-400/55'
                      : hud.bannerTone === 'cyan'
                        ? 'text-cyan-100 bg-slate-950/65 border border-cyan-300/55'
                        : 'text-amber-100 bg-amber-950/65 border border-amber-300/60'
                  }`}
                >
                  {hud.bannerText}
                </div>
              </div>
            )}

            {/* Player Combo Callout on LEFT */}
            {hud.player.comboCount >= 2 && (
              <div
                dir="rtl"
                className="absolute top-28 left-5 sm:left-8 text-amber-300 font-black text-2xl sm:text-3xl drop-shadow-[0_4px_0_rgba(69,26,3,0.95)]"
              >
                {hud.player.comboCount}x קומבו!
              </div>
            )}

            {/* Bottom Touch / Click Platform Controls (Left = Move, Right = Actions) */}
            <div
              className={`w-full max-w-6xl mx-auto flex items-end justify-between gap-2 pointer-events-auto opacity-85 hover:opacity-100 transition ${
                screen === 'FIGHTING' && showControlsHint ? 'mb-12 sm:mb-9 lg:mb-10' : ''
              }`}
            >
              {/* LEFT: Directional Movement */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  {...bindTouchControl('moveLeft')}
                  className="p-2.5 sm:p-3 rounded-xl bg-slate-950/85 active:scale-95 border-2 border-white/25 text-white shadow-lg cursor-pointer"
                  aria-label="זוז שמאלה"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  {...bindTouchControl('crouch')}
                  className="p-2.5 sm:p-3 rounded-xl bg-slate-950/85 active:scale-95 border-2 border-sky-300/40 text-sky-200 shadow-lg cursor-pointer"
                  aria-label="ירידה מפלטפורמה"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  {...bindTouchControl('moveRight')}
                  className="p-2.5 sm:p-3 rounded-xl bg-slate-950/85 active:scale-95 border-2 border-white/25 text-white shadow-lg cursor-pointer"
                  aria-label="זוז ימינה"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  {...bindTouchControl('jump')}
                  className="p-2.5 sm:p-3 rounded-xl bg-emerald-500/90 active:scale-95 border-2 border-emerald-200 text-slate-950 shadow-lg cursor-pointer"
                  aria-label="קפיצה"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              </div>

              {/* RIGHT: Combat Actions */}
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  {...bindTouchControl('pickup')}
                  className="px-2.5 py-2.5 rounded-xl bg-orange-500/90 active:scale-95 border-2 border-orange-200 text-slate-950 font-black text-xs inline-flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <Hand className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    נשק ({formatKeyCode(keybindings.pickup[0] || 'KeyE')})
                  </span>
                </button>
                <button
                  type="button"
                  {...bindTouchControl('dodge')}
                  className="px-2.5 py-2.5 rounded-xl bg-cyan-500/90 active:scale-95 border-2 border-cyan-100 text-slate-950 font-black text-xs inline-flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <Wind className="w-4 h-4" />
                  <span className="hidden sm:inline">התחמקות</span>
                </button>
                <button
                  type="button"
                  {...bindTouchControl('attack')}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-400 active:scale-95 border-2 border-amber-100 text-slate-950 font-black text-xs sm:text-sm inline-flex items-center gap-1 shadow-lg cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>התקפה</span>
                </button>
                <button
                  type="button"
                  {...bindTouchControl('special')}
                  disabled={hud.player.special < 100}
                  className={`px-3 py-2.5 rounded-xl border-2 font-black text-xs sm:text-sm inline-flex items-center gap-1 shadow-lg transition cursor-pointer ${
                    hud.player.special >= 100
                      ? 'bg-gradient-to-b from-purple-400 to-fuchsia-600 border-amber-200 text-white animate-pulse'
                      : 'bg-slate-900/75 border-white/15 text-white/40 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>מיוחד</span>
                </button>
              </div>
            </div>

            {/* Bottom-edge docked controls hint bar */}
            {screen === 'FIGHTING' && showControlsHint && (
              <div
                dir="rtl"
                className="pointer-events-auto absolute bottom-1 sm:bottom-1.5 left-1/2 -translate-x-1/2 z-20 px-3 sm:px-3.5 py-1 rounded-xl bg-slate-950/88 border border-amber-400/45 text-[10px] sm:text-xs font-bold text-slate-100 shadow-lg backdrop-blur-sm flex items-center justify-center gap-2 max-w-[calc(100%-0.75rem)] w-max"
              >
                <span className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 leading-tight text-center">
                  <span className="whitespace-nowrap">
                    <span className="text-amber-300 font-black">{formatKeyCodesLabel(keybindings.moveLeft)}/{formatKeyCodesLabel(keybindings.moveRight)}</span> תנועה
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-emerald-300 font-black">{formatKeyCodesLabel(keybindings.jump)}</span> קפיצה
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-sky-300 font-black">{formatKeyCodesLabel(keybindings.crouch)}</span> התכופפות
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-amber-200 font-black">{formatKeyCodesLabel(keybindings.attack)}</span> התקפה
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-purple-300 font-black">{formatKeyCodesLabel(keybindings.special)}</span> מיוחד
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-cyan-300 font-black">{formatKeyCodesLabel(keybindings.dodge)}</span> דאש
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="whitespace-nowrap">
                    <span className="text-orange-300 font-black">{formatKeyCodesLabel(keybindings.pickup)}</span> נשק
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearControlsHintTimer();
                    setShowControlsHint(false);
                  }}
                  className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
                  aria-label="סגור הסבר מקשים"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {screen === 'PAUSED' && (
          <div dir="rtl" className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-slate-900/96 border-2 border-amber-400/60 p-6 text-center shadow-2xl flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
              <h2 className="text-3xl font-black text-amber-300">המשחק מושהה</h2>
              {showPauseKeys ? (
                <div className="flex flex-col gap-2 text-right">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
                    <span className="text-sm font-black text-amber-200">הגדרות מקשים</span>
                    <button
                      type="button"
                      onClick={handleResetKeybindings}
                      className="text-xs font-bold text-slate-300 hover:text-amber-200 cursor-pointer"
                    >
                      איפוס לברירת מחדל
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {ARENA_KEY_ACTION_LIST.map((meta) => {
                      const codes = keybindings[meta.action];
                      const primaryCode = codes[0] || '';
                      const secondaryCode = meta.allowSecondary ? codes[1] || '' : '';
                      const isPrimaryListening =
                        rebindingPauseTarget?.action === meta.action &&
                        rebindingPauseTarget?.slotIndex === 0;
                      const isSecondaryListening =
                        rebindingPauseTarget?.action === meta.action &&
                        rebindingPauseTarget?.slotIndex === 1;
                      return (
                        <div
                          key={meta.action}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 border border-white/10 px-3 py-1.5"
                        >
                          <span className="text-xs font-bold text-white">{meta.label}</span>
                          <div className="flex items-center gap-1.5" dir="ltr">
                            {meta.supportsMouseLeftToggle ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRebindingPauseTarget(null);
                                    handleToggleMouseLeft(meta.action);
                                  }}
                                  dir="rtl"
                                  className={`px-2 py-1 rounded-lg border text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                                    isMouseLeftBound(keybindings, meta.action)
                                      ? 'bg-amber-400/20 border-amber-300 text-amber-200 hover:bg-amber-400/30'
                                      : 'bg-slate-900 border-white/15 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  קליק שמאלי {isMouseLeftBound(keybindings, meta.action) ? '✓' : '✕'}
                                </button>
                                <span className="text-[10px] font-bold text-slate-400" dir="rtl">
                                  וגם
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRebindingPauseTarget(
                                      isPrimaryListening ? null : { action: meta.action, slotIndex: 0 },
                                    )
                                  }
                                  className={`min-w-[52px] px-2 py-1 rounded-lg border text-xs font-black transition cursor-pointer ${
                                    isPrimaryListening
                                      ? 'bg-amber-400 border-amber-200 text-slate-950 animate-pulse'
                                      : `bg-slate-900 hover:bg-slate-800 ${meta.colorClass}`
                                  }`}
                                >
                                  {isPrimaryListening ? '...' : formatKeyboardOnlyLabel(codes) || '—'}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRebindingPauseTarget(
                                      isPrimaryListening ? null : { action: meta.action, slotIndex: 0 },
                                    )
                                  }
                                  className={`min-w-[60px] px-2 py-1 rounded-lg border text-xs font-black transition cursor-pointer ${
                                    isPrimaryListening
                                      ? 'bg-amber-400 border-amber-200 text-slate-950 animate-pulse'
                                      : `bg-slate-900 hover:bg-slate-800 ${meta.colorClass}`
                                  }`}
                                >
                                  {isPrimaryListening ? '...' : primaryCode ? formatKeyCode(primaryCode) : '—'}
                                </button>
                                {meta.allowSecondary && (
                                  <>
                                    <span className="text-[10px] font-bold text-slate-400" dir="rtl">
                                      וגם
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRebindingPauseTarget(
                                          isSecondaryListening
                                            ? null
                                            : { action: meta.action, slotIndex: 1 },
                                        )
                                      }
                                      className={`min-w-[60px] px-2 py-1 rounded-lg border text-xs font-black transition cursor-pointer ${
                                        isSecondaryListening
                                          ? 'bg-amber-400 border-amber-200 text-slate-950 animate-pulse'
                                          : `bg-slate-900 hover:bg-slate-800 ${meta.colorClass}`
                                      }`}
                                    >
                                      {isSecondaryListening
                                        ? '...'
                                        : secondaryCode
                                          ? formatKeyCode(secondaryCode)
                                          : '—'}
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 text-center pt-1">
                    {rebindingPauseTarget
                      ? 'לחץ על מקש חדש (או Escape לביטול)'
                      : 'לחץ על מקש כדי לשנות אותו — השינויים נשמרים אוטומטית'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRebindingPauseTarget(null);
                      setShowPauseKeys(false);
                    }}
                    className="w-full py-2.5 mt-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
                  >
                    חזרה לתפריט השהיה
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={togglePause}
                    className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-5 h-5" />
                    <span>המשך קרב</span>
                  </button>
                  {!isOnlineFight && (
                    <button
                      type="button"
                      onClick={() => void startFight()}
                      className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>התחל מחדש</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPauseKeys(true)}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-cyan-200 font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Keyboard className="w-4 h-4" />
                    <span>מקשי שליטה והגדרות</span>
                  </button>
                  <button
                    type="button"
                    onClick={returnToTitle}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-amber-100 font-bold cursor-pointer"
                  >
                    {isOnlineFight ? 'עזוב קרב אונליין' : 'החלף זירה או לוחמים'}
                  </button>
                  {!isOnlineFight && (
                    <button
                      type="button"
                      onClick={switchToChooser}
                      className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-sky-400/35 text-sky-200 font-bold cursor-pointer"
                    >
                      החלף גרסת משחק
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2 text-sm font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    חזרה לעולם
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* RESULTS OVERLAY */}
        {screen === 'RESULTS' && matchResult && (
          <div dir="rtl" className="absolute inset-0 bg-slate-950/72 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-3xl bg-slate-900/96 border-2 border-amber-400/70 p-6 text-center shadow-2xl flex flex-col gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300 mb-1">
                  <Trophy className="w-4 h-4" />
                  <span>סיום קרב · {getStageById(matchResult.stageId).name}</span>
                </div>
                <h2
                  className={`text-4xl font-black ${
                    matchResult.outcome === 'win'
                      ? 'text-amber-300'
                      : matchResult.outcome === 'draw'
                        ? 'text-cyan-300'
                        : 'text-rose-300'
                  }`}
                >
                  {matchResult.outcome === 'win'
                    ? 'ניצחון בזירה!'
                    : matchResult.outcome === 'draw'
                      ? 'תיקו מותח!'
                      : 'הפסד בקרב'}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">העפות (KO)</div>
                  <div className="text-lg font-black text-amber-300 tabular-nums">
                    {matchResult.playerKos} - {matchResult.opponentKos}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">פסילות שנותרו</div>
                  <div className="text-lg font-black text-emerald-300 tabular-nums">
                    {matchResult.playerStocksLeft}/{ARENA_TOTAL_STOCKS}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
                  <div className="text-[11px] font-bold text-slate-400">ניקוד</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {matchResult.score.toLocaleString('he-IL')}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
                  <div className="text-[10px] font-bold text-slate-400">נזק שנגרם</div>
                  <div className="text-base font-black text-orange-300 tabular-nums">{matchResult.damageDealt}%</div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
                  <div className="text-[10px] font-bold text-slate-400">קומבו שיא</div>
                  <div className="text-base font-black text-sky-300 tabular-nums">x{matchResult.maxCombo}</div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
                  <div className="text-[10px] font-bold text-slate-400">נשקים שנאספו</div>
                  <div className="text-base font-black text-purple-200 tabular-nums">{matchResult.weaponsPicked}</div>
                </div>
              </div>

              <div className="rounded-2xl bg-amber-500/15 border border-amber-300/40 p-3 flex items-center justify-center gap-2 text-sm font-black text-amber-200">
                {rewardState === 'saving' && <span>מעדכן מטבעות ושיאי זירה...</span>}
                {rewardState === 'saved' && rewardInfo && (
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>+{rewardInfo.coinsAwarded.toLocaleString('he-IL')} מטבעות</span>
                    {rewardInfo.isNewBest && (
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-400 text-slate-950">שיא חדש!</span>
                    )}
                  </span>
                )}
                {rewardState === 'error' && (
                  <div className="flex flex-col items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-rose-200 text-xs">
                      <AlertCircle className="w-4 h-4" />
                      {rewardError || 'שגיאה בעדכון המטבעות'}
                    </span>
                    <button
                      type="button"
                      onClick={() => pendingResultRef.current && void submitMatchReward(pendingResultRef.current)}
                      className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      נסה לשמור שוב
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void startFight()}
                  className="py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>קרב חוזר</span>
                </button>
                <button
                  type="button"
                  onClick={cycleNextOpponent}
                  className="py-3 rounded-xl bg-gradient-to-b from-purple-500 to-indigo-600 hover:brightness-110 text-white font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>זירה ויריב הבא</span>
                </button>
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-amber-100 font-bold text-sm cursor-pointer"
                >
                  בחר זירה / לוחם
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-bold text-sm cursor-pointer"
                >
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
