import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Eye,
  Flag,
  Heart,
  KeyRound,
  Keyboard,
  LogOut,
  PlusCircle,
  RotateCcw,
  Settings,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WorldAvatar } from './WorldAvatar';
import {
  BombItCanvasStage,
  BombItPowerBadgeRow,
  POWER_UP_SPRITE_SRC,
} from './BombItCanvasStage';
import { BombItLobby } from './BombItLobby';
import { BombItControlsPanel } from './BombItControlsModal';
import { api } from '../lib/api';
import { useMyPersonalTransforms } from '../lib/clothingTransforms';
import type { FullGameState } from '../types';
import { subscribeBombItMp } from '../game/bombIt/mpClient';
import { BOMB_IT_MAP_IDS, BOMB_IT_MAPS, pickRandomMapId } from '../game/bombIt/maps';
import {
  DEFAULT_BOMB_IT_CONTROLS,
  cloneControlsMap,
  formatKeyCode,
  type BombItControlsMap,
} from '../game/bombIt/controls';
import {
  computeBotInput,
  computeModePlacements,
  createBombItMatch,
  isScoreRaceMode,
  serializeBombItSnapshot,
  stepBombItSim,
} from '../game/bombIt/simulation';
import {
  BOMB_IT_MODE_IDS,
  BOMB_IT_MODE_META,
  BOT_DIFFICULTY_LABEL,
  BOT_PRESETS,
  EMPTY_BOMB_IT_INPUT,
  POWER_UP_META,
  createBombItAppearanceFromUser,
  getBombItReward,
  type BombItGameMode,
  type BombItLobbySnapshot,
  type BombItMapId,
  type BombItPlayerInput,
  type BombItPowerUpKind,
  type BombItRewardPayload,
  type BombItSimState,
  type BombItSnapshot,
} from '../game/bombIt/types';

type BombItScreen = 'menu' | 'instructions' | 'controls' | 'queue' | 'lobby' | 'battle' | 'results';

interface BombItModalProps {
  gameState: FullGameState;
  wsConnected: boolean;
  sendWsPayload: (payload: Record<string, unknown>) => boolean;
  onClose: () => void;
  onGameStateUpdate: (next: FullGameState) => void;
  onRefreshState: () => Promise<void>;
}

const POWER_UP_ORDER: BombItPowerUpKind[] = [
  'bombs',
  'range',
  'speed',
  'shield',
  'heart',
  'kick',
  'punch',
  'megahammer',
  'lightning',
];

const MAP_BG_THUMB: Record<BombItMapId, string> = {
  excavation_ruins: '/assets/bomb_it/bg_ruins.jpg',
  crystal_vault: '/assets/bomb_it/bg_crystal.jpg',
  jungle_courtyard: '/assets/bomb_it/bg_jungle.jpg',
  lava_forge: '/assets/bomb_it/bg_forge.jpg',
  neon_bazaar: '/assets/bomb_it/bg_bazaar.jpg',
};

function renderModeIcon(icon: 'trophy' | 'swords' | 'flag' | 'heart' | 'coins', className = 'h-5 w-5') {
  if (icon === 'swords') return <Swords className={className} />;
  if (icon === 'flag') return <Flag className={className} />;
  if (icon === 'heart') return <Heart className={className} />;
  if (icon === 'coins') return <Coins className={className} />;
  return <Trophy className={className} />;
}

export const BombItModal: React.FC<BombItModalProps> = ({
  gameState,
  wsConnected,
  sendWsPayload,
  onClose,
  onGameStateUpdate,
  onRefreshState,
}) => {
  const user = gameState.user;
  const selfUid = user.uid;
  const myPersonalTransforms = useMyPersonalTransforms();

  const [screen, setScreen] = useState<BombItScreen>('menu');
  const [returnScreen, setReturnScreen] = useState<BombItScreen>('menu');
  const [mode, setMode] = useState<'bots' | 'online'>('bots');
  const [selectedMode, setSelectedMode] = useState<BombItGameMode>('arcade');
  const [selectedMapId, setSelectedMapId] = useState<BombItMapId | 'random'>('random');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [showArenaPicker, setShowArenaPicker] = useState(false);
  const [elimMode, setElimMode] = useState<'prompt' | 'spectating'>('prompt');
  const [spectateTargetId, setSpectateTargetId] = useState<string | null>(null);

  // Account-persisted keyboard controls (default: WASD + Arrows working simultaneously!)
  const [controls, setControls] = useState<BombItControlsMap>(() =>
    cloneControlsMap(DEFAULT_BOMB_IT_CONTROLS),
  );
  const [savingControls, setSavingControls] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .bombItGetControls()
      .then((res) => {
        if (active && res?.controls) {
          setControls(cloneControlsMap(res.controls));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selfUid]);

  const handleSaveControls = async (next: BombItControlsMap) => {
    setSavingControls(true);
    try {
      const res = await api.bombItSaveControls(next);
      setControls(cloneControlsMap(res.controls));
    } finally {
      setSavingControls(false);
    }
  };

  // Online states
  const [queueInfo, setQueueInfo] = useState<{ inQueue: boolean; count: number; target: number }>({
    inQueue: false,
    count: 0,
    target: 4,
  });
  const [lobby, setLobby] = useState<BombItLobbySnapshot | null>(null);

  // Active match & results
  const [snapshot, setSnapshot] = useState<BombItSnapshot | null>(null);
  const [rewardInfo, setRewardInfo] = useState<BombItRewardPayload | null>(null);
  const [claimingReward, setClaimingReward] = useState(false);

  // Local offline vs-bots refs
  const localSimRef = useRef<BombItSimState | null>(null);
  const localSessionIdRef = useRef<string | null>(null);
  const localInputRef = useRef<BombItPlayerInput>({ ...EMPTY_BOMB_IT_INPUT });
  const localPendingRef = useRef({ bomb: false, punch: false, kick: false });
  const settledLocalMatchRef = useRef<string | null>(null);
  const localRafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  // Online input ref
  const onlineInputRef = useRef<BombItPlayerInput>({ ...EMPTY_BOMB_IT_INPUT });

  const stopLocalLoop = useCallback(() => {
    if (localRafRef.current !== null) {
      cancelAnimationFrame(localRafRef.current);
      localRafRef.current = null;
    }
    localSimRef.current = null;
  }, []);

  const claimBotsReward = useCallback(
    async (sim: BombItSimState) => {
      if (settledLocalMatchRef.current === sim.matchId) return;
      settledLocalMatchRef.current = sim.matchId;

      const selfFighter = sim.fighters.find((f) => f.id === selfUid);
      const placements = computeModePlacements(sim);
      const placement = selfFighter
        ? placements.get(selfFighter.slot) ?? (selfFighter.alive ? 1 : selfFighter.placement ?? 4)
        : 4;
      const isDraw = sim.isDraw;
      const fallback = getBombItReward(placement, isDraw);

      const sessionId = localSessionIdRef.current;
      if (!sessionId) {
        setRewardInfo({
          matchId: sim.matchId,
          placement,
          isDraw,
          coinsAwarded: fallback.coins,
          xpAwarded: fallback.xp,
          newCoins: user.coins,
          newXp: user.xp,
          newLevel: user.level,
        });
        return;
      }

      setClaimingReward(true);
      try {
        const res = await api.bombItCompleteMatch({ sessionId, placement, isDraw });
        onGameStateUpdate(res.state);
        setRewardInfo({
          matchId: sim.matchId,
          placement,
          isDraw,
          coinsAwarded: res.coinsAwarded,
          xpAwarded: res.xpAwarded,
          newCoins: res.state.user.coins,
          newXp: res.state.user.xp,
          newLevel: res.state.user.level,
        });
      } catch {
        setRewardInfo({
          matchId: sim.matchId,
          placement,
          isDraw,
          coinsAwarded: 0,
          xpAwarded: 0,
          newCoins: user.coins,
          newXp: user.xp,
          newLevel: user.level,
        });
      } finally {
        setClaimingReward(false);
        localSessionIdRef.current = null;
      }
    },
    [onGameStateUpdate, selfUid, user.coins, user.level, user.xp],
  );

  const startBotsMatch = useCallback(async () => {
    setErrorMsg(null);
    setRewardInfo(null);
    setElimMode('prompt');
    setSpectateTargetId(null);
    setShowArenaPicker(false);
    stopLocalLoop();
    setMode('bots');

    const mapId = selectedMapId === 'random' ? pickRandomMapId() : selectedMapId;
    const matchId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const selfAppearance = createBombItAppearanceFromUser({
      level: user.level,
      avatarSpecies: user.avatarSpecies,
      avatarColor: user.avatarColor,
      avatarEyeColor: user.avatarEyeColor,
      avatarEyes: user.avatarEyes,
      avatarExpression: user.avatarExpression,
      avatarHat: user.avatarHat,
      avatarOutfit: user.avatarOutfit,
      avatarShirt: user.avatarShirt,
      avatarPants: user.avatarPants,
      avatarShoes: user.avatarShoes,
      avatarGlasses: user.avatarGlasses,
      avatarCostume: user.avatarCostume,
      avatarAccessory: user.avatarAccessory,
      personalTransforms: myPersonalTransforms,
    });

    const fighters = [
      {
        slot: 0,
        id: selfUid,
        username: user.username,
        isBot: false,
        appearance: selfAppearance,
      },
      ...BOT_PRESETS.slice(0, 3).map((b, idx) => ({
        slot: idx + 1,
        id: `bot_${idx + 1}`,
        username: b.name,
        isBot: true,
        botDifficulty: b.difficulty,
        appearance: b.appearance,
      })),
    ];

    const sim = createBombItMatch(matchId, fighters, mapId, false, selectedMode);
    localSimRef.current = sim;
    localInputRef.current = { ...EMPTY_BOMB_IT_INPUT };
    localPendingRef.current = { bomb: false, punch: false, kick: false };
    settledLocalMatchRef.current = null;
    setSnapshot(serializeBombItSnapshot(sim));
    setScreen('battle');

    localSessionIdRef.current = null;
    api
      .bombItStartMatch({ mapId })
      .then((res) => {
        localSessionIdRef.current = res.sessionId;
      })
      .catch(() => {
        localSessionIdRef.current = null;
      });

    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const current = localSimRef.current;
      if (!current) return;
      const dt = Math.min(50, Math.max(8, now - lastFrameRef.current));
      lastFrameRef.current = now;

      const inputsBySlot: Record<number, BombItPlayerInput> = {};
      for (const f of current.fighters) {
        if (f.isBot) {
          inputsBySlot[f.slot] = computeBotInput(current, f, dt);
        } else {
          inputsBySlot[f.slot] = {
            ...localInputRef.current,
            placeBomb: localPendingRef.current.bomb,
            punch: localPendingRef.current.punch,
            kick: localPendingRef.current.kick,
          };
          localPendingRef.current.bomb = false;
          localPendingRef.current.punch = false;
          localPendingRef.current.kick = false;
        }
      }

      stepBombItSim(current, inputsBySlot, dt);
      setSnapshot(serializeBombItSnapshot(current));

      if (current.phase === 'finished') {
        void claimBotsReward(current);
        setScreen('results');
        localRafRef.current = null;
        return;
      }

      localRafRef.current = requestAnimationFrame(tick);
    };

    localRafRef.current = requestAnimationFrame(tick);
  }, [claimBotsReward, myPersonalTransforms, selectedMapId, selectedMode, selfUid, stopLocalLoop, user]);

  useEffect(() => {
    const unsub = subscribeBombItMp((msg) => {
      if (msg.event === 'bombit:queue') {
        setQueueInfo(msg.payload);
        if (msg.payload.inQueue) {
          setMode('online');
          setScreen('queue');
        }
      } else if (msg.event === 'bombit:lobby') {
        const l = msg.payload;
        setLobby(l);
        if (!l) {
          setScreen((prev) => (prev === 'lobby' ? 'menu' : prev));
        } else if (l.status === 'waiting') {
          setMode('online');
          setRewardInfo(null);
          setScreen('lobby');
        }
      } else if (msg.event === 'bombit:state') {
        const snap = msg.payload;
        setMode('online');
        setSnapshot((prev) => {
          if (snap.matchId !== prev?.matchId) {
            setElimMode('prompt');
            setSpectateTargetId(null);
          }
          return snap;
        });
        if (snap.phase === 'loading' || snap.phase === 'playing') {
          setScreen('battle');
        } else if (snap.phase === 'finished') {
          setScreen('results');
        }
      } else if (msg.event === 'bombit:reward') {
        setRewardInfo(msg.payload);
        void onRefreshState();
      } else if (msg.event === 'bombit:error') {
        setErrorMsg(msg.payload.error);
      } else if (msg.event === 'bombit:left') {
        setLobby(null);
        setScreen('menu');
      }
    });

    return () => {
      unsub();
    };
  }, [onRefreshState]);

  useEffect(() => {
    return () => {
      stopLocalLoop();
      sendWsPayload({ action: 'bombit:queue_leave' });
      sendWsPayload({ action: 'bombit:leave_room' });
    };
  }, [sendWsPayload, stopLocalLoop]);

  const exitMatchToMenu = useCallback(() => {
    stopLocalLoop();
    setRewardInfo(null);
    setElimMode('prompt');
    setSpectateTargetId(null);
    setSnapshot(null);
    setLobby(null);
    sendWsPayload({ action: 'bombit:queue_leave' });
    sendWsPayload({ action: 'bombit:leave_room' });
    setScreen('menu');
  }, [sendWsPayload, stopLocalLoop]);

  const handleCloseModal = () => {
    stopLocalLoop();
    sendWsPayload({ action: 'bombit:queue_leave' });
    sendWsPayload({ action: 'bombit:leave_room' });
    onClose();
  };

  const handleInputChange = useCallback(
    (inp: BombItPlayerInput) => {
      if (mode === 'bots') {
        localInputRef.current = { ...inp };
      } else {
        onlineInputRef.current = { ...inp };
        sendWsPayload({
          action: 'bombit:input',
          up: inp.up,
          down: inp.down,
          left: inp.left,
          right: inp.right,
        });
      }
    },
    [mode, sendWsPayload],
  );

  const handleTriggerAction = useCallback(
    (action: 'bomb' | 'punch' | 'kick') => {
      if (mode === 'bots') {
        if (action === 'bomb') localPendingRef.current.bomb = true;
        else if (action === 'punch') localPendingRef.current.punch = true;
        else localPendingRef.current.kick = true;
      } else {
        sendWsPayload({
          action: 'bombit:input',
          up: onlineInputRef.current.up,
          down: onlineInputRef.current.down,
          left: onlineInputRef.current.left,
          right: onlineInputRef.current.right,
          placeBomb: action === 'bomb',
          punch: action === 'punch',
          kick: action === 'kick',
        });
      }
    },
    [mode, sendWsPayload],
  );

  const handleJoinQuickMatch = () => {
    setErrorMsg(null);
    if (!wsConnected) {
      setErrorMsg('אין חיבור פעיל לשרת האונליין כרגע.');
      return;
    }
    stopLocalLoop();
    setMode('online');
    sendWsPayload({ action: 'bombit:queue_join' });
  };

  const handleCreatePrivateRoom = () => {
    setErrorMsg(null);
    if (!wsConnected) {
      setErrorMsg('אין חיבור פעיל לשרת האונליין כרגע.');
      return;
    }
    stopLocalLoop();
    setMode('online');
    sendWsPayload({
      action: 'bombit:create_room',
      fillBots: true,
      mode: selectedMode,
      mapId: selectedMapId === 'random' ? undefined : selectedMapId,
    });
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!wsConnected) {
      setErrorMsg('אין חיבור פעיל לשרת האונליין כרגע.');
      return;
    }
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setErrorMsg('יש להזין קוד חדר תקין.');
      return;
    }
    stopLocalLoop();
    setMode('online');
    sendWsPayload({ action: 'bombit:join_room', code: clean });
  };

  const openControlsScreen = () => {
    setReturnScreen(screen === 'controls' ? 'menu' : screen);
    setScreen('controls');
  };

  const handlePlayAgain = () => {
    setRewardInfo(null);
    setElimMode('prompt');
    setSpectateTargetId(null);
    if (mode === 'bots') {
      void startBotsMatch();
    } else if (lobby) {
      sendWsPayload({ action: 'bombit:rematch' });
    } else {
      handleJoinQuickMatch();
    }
  };

  const selfFighter = snapshot?.fighters.find((f) => f.id === selfUid);
  const winnerFighter = snapshot?.fighters.find((f) => f.slot === snapshot.winnerSlot);
  const aliveOthers = snapshot
    ? snapshot.fighters.filter((f) => f.alive && f.id !== selfUid)
    : [];
  const isSelfEliminated = Boolean(
    screen === 'battle' &&
      snapshot &&
      snapshot.phase === 'playing' &&
      selfFighter &&
      !selfFighter.alive,
  );
  const isSpectating = isSelfEliminated && elimMode === 'spectating';
  const spectatedFighter =
    aliveOthers.find((f) => f.id === spectateTargetId) ?? aliveOthers[0] ?? null;

  useEffect(() => {
    if (!isSpectating) return;
    if (aliveOthers.length === 0) {
      if (spectateTargetId !== null) setSpectateTargetId(null);
      return;
    }
    if (!aliveOthers.some((f) => f.id === spectateTargetId)) {
      setSpectateTargetId(aliveOthers[0].id);
    }
  }, [aliveOthers, isSpectating, spectateTargetId]);

  const cycleSpectateTarget = useCallback(
    (delta: number) => {
      if (aliveOthers.length === 0) return;
      const curIdx = aliveOthers.findIndex((f) => f.id === spectatedFighter?.id);
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + delta + aliveOthers.length) % aliveOthers.length;
      setSpectateTargetId(aliveOthers[nextIdx].id);
    },
    [aliveOthers, spectatedFighter],
  );

  const formatBindingList = (keys: string[]) => keys.map(formatKeyCode).join(' / ');

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden text-white"
    >
      {/* Full-bleed Backdrop: Vibrant Bomb It 6 Sunburst Sky on Menu, Arena Courtyard in Subscreens */}
      <img
        src={screen === 'menu' ? '/assets/bomb_it/bg_menu_bombit6.jpg' : '/assets/bomb_it/backdrop_menu.jpg'}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          screen === 'menu'
            ? 'bg-gradient-to-b from-sky-400/10 via-transparent to-cyan-950/32'
            : screen === 'battle'
              ? 'bg-gradient-to-b from-[#0b172c]/82 via-[#0b172c]/70 to-[#060d1c]/90 backdrop-blur-[2px]'
              : 'bg-gradient-to-b from-[#13233d]/55 via-[#0f1f3a]/62 to-[#091428]/82 backdrop-blur-[1.5px]'
        }`}
      />

      {/* Top Arcade Bar (clean minimal corner chips on Menu, full bar on subscreens) */}
      {screen === 'menu' ? (
        <div className="pointer-events-none relative z-20 flex shrink-0 items-center justify-between px-3 pt-2.5 sm:px-5 sm:pt-3">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border-2 border-amber-200/90 bg-gradient-to-b from-[#0f2b57]/90 to-[#081a38]/92 px-3 py-1.5 text-xs font-black text-amber-200 shadow-[0_4px_0_rgba(8,26,56,0.75)]">
            <Coins className="h-4 w-4 text-amber-300" />
            <span className="tabular-nums">{user.coins.toLocaleString('he-IL')}</span>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-[0_4px_0_#1e3a8a] transition hover:brightness-105 active:translate-y-0.5"
              title={soundEnabled ? 'השתק צלילים' : 'הפעל צלילים'}
            >
              {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-rose-100 bg-gradient-to-b from-rose-400 to-red-600 text-white shadow-[0_4px_0_#7f1d1d] transition hover:brightness-105 active:translate-y-0.5"
              title="סגירה וחזרה לאתר החפירות"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b-2 border-amber-300/35 bg-[#0c1a33]/82 px-3 py-2 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/bomb_it/bomb.png"
              alt="פוצץ אותה"
              className="h-9 w-9 object-contain drop-shadow-md"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white sm:text-lg">
                  פוצץ אותה!
                </h1>
                {screen === 'battle' && snapshot && (
                  <span className="hidden text-xs font-extrabold text-amber-200 sm:inline">
                    · {BOMB_IT_MAPS[snapshot.mapId].name}
                  </span>
                )}
              </div>
              <div className="text-[10px] font-bold text-amber-100/80">
                אתר החפירות · {mode === 'online' ? 'מצב אונליין' : 'נגד המחשב'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-xl border border-amber-300/40 bg-slate-950/60 px-2.5 py-1 text-xs font-black text-amber-200 sm:flex">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span className="tabular-nums">{user.coins.toLocaleString('he-IL')}</span>
            </div>
            <button
              type="button"
              onClick={openControlsScreen}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-black transition ${
                screen === 'controls'
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-sky-200/35 bg-slate-800/85 text-sky-100 hover:bg-slate-700'
              }`}
              title="הגדרות שליטה"
            >
              <Keyboard className="h-4 w-4" />
              <span className="hidden sm:inline">הגדרות שליטה</span>
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-slate-800/85 text-sky-100 transition hover:bg-slate-700"
              title={soundEnabled ? 'השתק צלילים' : 'הפעל צלילים'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleCloseModal}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-300/45 bg-rose-600/35 text-rose-100 transition hover:bg-rose-600/55"
              title="סגירה וחזרה לאתר החפירות"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Inline Error Banner */}
      {errorMsg && (
        <div className="relative z-20 mx-auto mt-2 flex w-[92%] max-w-xl items-center justify-between rounded-xl border-2 border-rose-400/80 bg-rose-950/92 px-3.5 py-2 text-xs font-black text-rose-100 shadow-lg">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="rounded-lg p-1 text-rose-200 hover:bg-rose-800/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ==================== SCREEN 1: BOMB IT 6-INSPIRED ARCADE OPENING SCREEN ==================== */}
      {screen === 'menu' && (
        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-between gap-2 overflow-y-auto px-3 pb-3 pt-0 sm:px-5">
          {/* Decorative floating Cartoon Bomb & Sparkle Accents */}
          <img
            src="/assets/bomb_it/bomb.png"
            alt=""
            aria-hidden="true"
            className="bi-float-slow pointer-events-none absolute left-4 top-8 hidden h-16 w-16 object-contain drop-shadow-[0_10px_18px_rgba(15,23,42,0.45)] md:block lg:left-10 lg:h-20 lg:w-20"
          />
          <img
            src="/assets/bomb_it/pu_range.png"
            alt=""
            aria-hidden="true"
            className="bi-float-slow pointer-events-none absolute right-5 top-10 hidden h-14 w-14 object-contain drop-shadow-[0_10px_18px_rgba(15,23,42,0.45)] md:block lg:right-12 lg:h-16 lg:w-16"
            style={{ animationDelay: '0.9s' }}
          />
          <Sparkles
            aria-hidden="true"
            className="bi-sparkle-twinkle pointer-events-none absolute left-[18%] top-20 hidden h-7 w-7 text-amber-200 drop-shadow md:block"
          />
          <Sparkles
            aria-hidden="true"
            className="bi-sparkle-twinkle pointer-events-none absolute right-[19%] top-24 hidden h-6 w-6 text-white drop-shadow md:block"
            style={{ animationDelay: '1.1s' }}
          />

          {/* Big Bold Glossy 3D Hebrew Title Logo */}
          <div className="bi-logo-bob relative flex flex-col items-center pt-0.5 text-center select-none">
            <div className="relative flex items-center justify-center">
              <img
                src="/assets/bomb_it/fx_impact.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute h-28 w-52 scale-x-125 object-contain opacity-65 sm:h-32 sm:w-64"
              />
              <h1
                className="relative text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-[68px]"
                style={{
                  WebkitTextStroke: '3px #431407',
                  paintOrder: 'stroke fill',
                  backgroundImage: 'linear-gradient(180deg, #fffdf0 0%, #fde047 38%, #fb923c 78%, #ea580c 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 6px 0 #7c2d12) drop-shadow(0 12px 22px rgba(15,23,42,0.5))',
                }}
              >
                פוצץ אותה!
              </h1>
            </div>
            <div className="-mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-white/90 bg-gradient-to-r from-[#ff4f87] via-[#f43f5e] to-[#fb7185] px-4 py-0.5 text-[11px] font-black text-white shadow-[0_3px_0_#9f1239,0_8px_16px_rgba(15,23,42,0.3)] sm:text-xs">
              <img src="/assets/bomb_it/bomb.png" alt="" className="h-4 w-4 object-contain" />
              <span>זירת הארקייד של GAMEZONE</span>
              <img src="/assets/bomb_it/bomb.png" alt="" className="h-4 w-4 object-contain" />
            </div>
          </div>

          {/* Live Cheering GAMEZONE Squad (Your Avatar + 3 Rival Bots!) */}
          <div className="relative flex w-full max-w-3xl items-end justify-center gap-2 pt-1 sm:gap-5">
            {/* Bot 1 */}
            <div
              className="bi-char-bounce relative hidden flex-col items-center sm:flex"
              style={{ animationDelay: '0.3s' }}
            >
              <div className="drop-shadow-[0_10px_14px_rgba(15,23,42,0.38)]">
                <WorldAvatar
                  username={BOT_PRESETS[0].name}
                  level={BOT_PRESETS[0].appearance.level}
                  avatarSpecies={BOT_PRESETS[0].appearance.avatarSpecies}
                  avatarColor={BOT_PRESETS[0].appearance.avatarColor}
                  avatarEyeColor={BOT_PRESETS[0].appearance.avatarEyeColor}
                  avatarEyes={BOT_PRESETS[0].appearance.avatarEyes}
                  avatarExpression={BOT_PRESETS[0].appearance.avatarExpression}
                  avatarHat={BOT_PRESETS[0].appearance.avatarHat}
                  avatarOutfit={BOT_PRESETS[0].appearance.avatarOutfit}
                  avatarShirt={BOT_PRESETS[0].appearance.avatarShirt}
                  avatarPants={BOT_PRESETS[0].appearance.avatarPants}
                  avatarShoes={BOT_PRESETS[0].appearance.avatarShoes}
                  avatarGlasses={BOT_PRESETS[0].appearance.avatarGlasses}
                  avatarCostume={BOT_PRESETS[0].appearance.avatarCostume}
                  avatarAccessory={BOT_PRESETS[0].appearance.avatarAccessory}
                  size="sm"
                  showLabel={false}
                />
              </div>
              <span className="-mt-1 rounded-full border-2 border-white bg-sky-600 px-2.5 py-0.5 text-[10px] font-black text-white shadow">
                {BOT_PRESETS[0].name}
              </span>
            </div>

            {/* Player's Own Real Avatar (Center Hero Spotlight) */}
            <div className="bi-char-bounce relative z-10 flex flex-col items-center">
              <div className="absolute bottom-2 h-6 w-24 rounded-full bg-amber-300/45 blur-md" />
              <div className="relative drop-shadow-[0_14px_20px_rgba(15,23,42,0.48)]">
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
                  personalTransforms={myPersonalTransforms}
                  isSelf
                  size="md"
                  showLabel={false}
                />
              </div>
              <span className="-mt-1.5 flex items-center gap-1 rounded-full border-2 border-white bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 text-xs font-black text-[#3b1502] shadow-[0_3px_0_#9a3412]">
                <Crown className="h-3.5 w-3.5" />
                {user.username}
              </span>
            </div>

            {/* Bot 2 */}
            <div
              className="bi-char-bounce relative flex flex-col items-center"
              style={{ animationDelay: '0.6s' }}
            >
              <div className="drop-shadow-[0_10px_14px_rgba(15,23,42,0.38)]">
                <WorldAvatar
                  username={BOT_PRESETS[1].name}
                  level={BOT_PRESETS[1].appearance.level}
                  avatarSpecies={BOT_PRESETS[1].appearance.avatarSpecies}
                  avatarColor={BOT_PRESETS[1].appearance.avatarColor}
                  avatarEyeColor={BOT_PRESETS[1].appearance.avatarEyeColor}
                  avatarEyes={BOT_PRESETS[1].appearance.avatarEyes}
                  avatarExpression={BOT_PRESETS[1].appearance.avatarExpression}
                  avatarHat={BOT_PRESETS[1].appearance.avatarHat}
                  avatarOutfit={BOT_PRESETS[1].appearance.avatarOutfit}
                  avatarShirt={BOT_PRESETS[1].appearance.avatarShirt}
                  avatarPants={BOT_PRESETS[1].appearance.avatarPants}
                  avatarShoes={BOT_PRESETS[1].appearance.avatarShoes}
                  avatarGlasses={BOT_PRESETS[1].appearance.avatarGlasses}
                  avatarCostume={BOT_PRESETS[1].appearance.avatarCostume}
                  avatarAccessory={BOT_PRESETS[1].appearance.avatarAccessory}
                  size="sm"
                  showLabel={false}
                />
              </div>
              <span className="-mt-1 rounded-full border-2 border-white bg-emerald-600 px-2.5 py-0.5 text-[10px] font-black text-white shadow">
                {BOT_PRESETS[1].name}
              </span>
            </div>

            {/* Bot 3 */}
            <div
              className="bi-char-bounce relative hidden flex-col items-center sm:flex"
              style={{ animationDelay: '1.05s' }}
            >
              <div className="drop-shadow-[0_10px_14px_rgba(15,23,42,0.38)]">
                <WorldAvatar
                  username={BOT_PRESETS[2].name}
                  level={BOT_PRESETS[2].appearance.level}
                  avatarSpecies={BOT_PRESETS[2].appearance.avatarSpecies}
                  avatarColor={BOT_PRESETS[2].appearance.avatarColor}
                  avatarEyeColor={BOT_PRESETS[2].appearance.avatarEyeColor}
                  avatarEyes={BOT_PRESETS[2].appearance.avatarEyes}
                  avatarExpression={BOT_PRESETS[2].appearance.avatarExpression}
                  avatarHat={BOT_PRESETS[2].appearance.avatarHat}
                  avatarOutfit={BOT_PRESETS[2].appearance.avatarOutfit}
                  avatarShirt={BOT_PRESETS[2].appearance.avatarShirt}
                  avatarPants={BOT_PRESETS[2].appearance.avatarPants}
                  avatarShoes={BOT_PRESETS[2].appearance.avatarShoes}
                  avatarGlasses={BOT_PRESETS[2].appearance.avatarGlasses}
                  avatarCostume={BOT_PRESETS[2].appearance.avatarCostume}
                  avatarAccessory={BOT_PRESETS[2].appearance.avatarAccessory}
                  size="sm"
                  showLabel={false}
                />
              </div>
              <span className="-mt-1 rounded-full border-2 border-white bg-fuchsia-600 px-2.5 py-0.5 text-[10px] font-black text-white shadow">
                {BOT_PRESETS[2].name}
              </span>
            </div>
          </div>

          {/* Glossy Arcade Play Panel */}
          <div className="w-full max-w-3xl rounded-[28px] border-[3px] border-white/90 bg-gradient-to-b from-[#0b2a5b]/84 via-[#0a224a]/88 to-[#071836]/92 p-3 shadow-[0_10px_0_rgba(7,24,54,0.7),0_20px_42px_rgba(15,23,42,0.5)] backdrop-blur-md sm:p-4">
            {/* Compact 5 Game Modes Selector Bar + Arena Picker Toggle */}
            <div className="mb-2.5 flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {BOMB_IT_MODE_IDS.map((mId) => {
                  const meta = BOMB_IT_MODE_META[mId];
                  const active = selectedMode === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => setSelectedMode(mId)}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl border-2 px-2 py-2 text-center transition ${
                        active
                          ? `scale-[1.03] bg-gradient-to-b ${meta.gradient} text-slate-950`
                          : 'border-white/25 bg-white/10 text-white hover:border-amber-200/80 hover:bg-white/20'
                      }`}
                      style={
                        active
                          ? {
                              borderColor: '#FFFFFF',
                              boxShadow: `0 4px 0 ${meta.shadow}, 0 0 16px ${meta.border}66`,
                            }
                          : { boxShadow: '0 3px 0 rgba(2,6,23,0.45)' }
                      }
                    >
                      {renderModeIcon(meta.icon, 'h-4 w-4 shrink-0')}
                      <span className="text-[11px] font-black leading-tight sm:text-xs">{meta.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-bold text-sky-100">
                  {BOMB_IT_MODE_META[selectedMode].desc}
                </span>
                <button
                  type="button"
                  onClick={() => setShowArenaPicker((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-white/60 bg-gradient-to-b from-sky-400/90 to-blue-600/90 px-3 py-1 text-[11px] font-black text-white shadow-[0_3px_0_#1e3a8a] transition hover:brightness-105"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>
                    זירה: {selectedMapId === 'random' ? 'אקראית' : BOMB_IT_MAPS[selectedMapId].name}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showArenaPicker ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {showArenaPicker && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-slate-950/55 p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMapId('random');
                      setShowArenaPicker(false);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-[11px] font-black transition ${
                      selectedMapId === 'random'
                        ? 'border-white bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 shadow'
                        : 'border-white/20 bg-slate-800/80 text-sky-100 hover:border-amber-200/70'
                    }`}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    אקראית
                  </button>
                  {BOMB_IT_MAP_IDS.map((mId) => {
                    const active = selectedMapId === mId;
                    return (
                      <button
                        key={mId}
                        type="button"
                        onClick={() => {
                          setSelectedMapId(mId);
                          setShowArenaPicker(false);
                        }}
                        className={`flex items-center gap-1.5 overflow-hidden rounded-xl border-2 py-1 pl-2.5 pr-1 text-[11px] font-black transition ${
                          active
                            ? 'border-white bg-sky-500 text-white shadow'
                            : 'border-white/20 bg-slate-800/80 text-sky-100 hover:border-sky-200/70'
                        }`}
                      >
                        <img
                          src={MAP_BG_THUMB[mId]}
                          alt=""
                          className="h-6 w-8 rounded-md border border-white/40 object-cover"
                        />
                        <span>{BOMB_IT_MAPS[mId].name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2x2 Chunky Glossy 3D Arcade Play Buttons */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void startBotsMatch()}
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ea580c] px-4 py-3 text-right text-[#3b1502] shadow-[0_6px_0_#9a3412,0_14px_24px_rgba(0,0,0,0.4)] transition hover:scale-[1.015] hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#9a3412]"
              >
                <div className="pointer-events-none absolute inset-x-2 top-1 h-2.5 rounded-full bg-white/45" />
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-white/80 bg-white/40 shadow-inner">
                  <Bot className="h-6 w-6 text-[#7c2d12]" />
                </div>
                <div className="relative">
                  <div className="text-base font-black sm:text-lg">משחק נגד המחשב</div>
                  <div className="text-[11px] font-extrabold text-[#431407]/85">
                    קרב מיידי מול 3 יריבים בזירה
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleJoinQuickMatch}
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#7dd3fc] via-[#2563eb] to-[#1d4ed8] px-4 py-3 text-right text-white shadow-[0_6px_0_#1e3a8a,0_14px_24px_rgba(0,0,0,0.4)] transition hover:scale-[1.015] hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#1e3a8a]"
              >
                <div className="pointer-events-none absolute inset-x-2 top-1 h-2.5 rounded-full bg-white/35" />
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-white/75 bg-white/20 shadow-inner">
                  <Swords className="h-6 w-6 text-white" />
                </div>
                <div className="relative">
                  <div className="text-base font-black sm:text-lg">משחק מהיר אונליין</div>
                  <div className="text-[11px] font-bold text-sky-100">
                    התחבר בזמן אמת מול שחקני GAMEZONE
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleCreatePrivateRoom}
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#6ee7b7] via-[#10b981] to-[#047857] px-4 py-2.5 text-right text-white shadow-[0_6px_0_#064e3b,0_12px_20px_rgba(0,0,0,0.35)] transition hover:scale-[1.015] hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#064e3b]"
              >
                <div className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full bg-white/35" />
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-white/70 bg-white/20 shadow-inner">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <div className="relative">
                  <div className="text-sm font-black sm:text-base">יצירת חדר פרטי</div>
                  <div className="text-[11px] font-bold text-emerald-50">
                    קבל קוד והזמן עד 3 חברים
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowJoinInput((v) => !v)}
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#f0abfc] via-[#a855f7] to-[#6d28d9] px-4 py-2.5 text-right text-white shadow-[0_6px_0_#3b0764,0_12px_20px_rgba(0,0,0,0.35)] transition hover:scale-[1.015] hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#3b0764]"
              >
                <div className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full bg-white/35" />
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-white/70 bg-white/20 shadow-inner">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="relative">
                  <div className="text-sm font-black sm:text-base">הצטרפות לחדר</div>
                  <div className="text-[11px] font-bold text-fuchsia-50">
                    הזן קוד חבר והיכנס ישר ללובי
                  </div>
                </div>
              </button>
            </div>

            {showJoinInput && (
              <form
                onSubmit={handleJoinByCode}
                className="mx-auto mt-2.5 flex w-full max-w-md items-center gap-2 rounded-2xl border-2 border-fuchsia-200 bg-slate-950/90 p-2 shadow-xl"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="הזן קוד חדר (לדוגמה AB7K9)"
                  className="flex-1 rounded-xl border border-white/25 bg-slate-800 px-3 py-1.5 text-center font-mono text-base font-black tracking-[0.2em] text-white placeholder:font-sans placeholder:text-xs placeholder:tracking-normal placeholder:text-slate-400 focus:border-fuchsia-300 focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-xl border-2 border-white bg-gradient-to-b from-fuchsia-400 to-purple-700 px-5 py-1.5 text-sm font-black text-white shadow-[0_3px_0_#3b0764] hover:brightness-105"
                >
                  הצטרף
                </button>
              </form>
            )}

            {/* Bottom Utility Buttons: Controls Settings + Instructions */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openControlsScreen}
                className="flex items-center gap-2 rounded-2xl border-2 border-white/80 bg-gradient-to-b from-[#38bdf8] to-[#0284c7] px-5 py-1.5 text-xs font-black text-white shadow-[0_4px_0_#0c4a6e] transition hover:brightness-105 active:translate-y-0.5 sm:text-sm"
              >
                <Settings className="h-4 w-4" />
                הגדרות
              </button>
              <button
                type="button"
                onClick={() => setScreen('instructions')}
                className="flex items-center gap-2 rounded-2xl border-2 border-white/80 bg-gradient-to-b from-[#fb7185] to-[#e11d48] px-5 py-1.5 text-xs font-black text-white shadow-[0_4px_0_#881337] transition hover:brightness-105 active:translate-y-0.5 sm:text-sm"
              >
                <BookOpen className="h-4 w-4" />
                הוראות משחק
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 2: INSTRUCTIONS (WITH REAL SPRITES!) ==================== */}
      {screen === 'instructions' && (
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
          <div className="rounded-3xl border-2 border-amber-300/60 bg-[#0f1d36]/92 p-5 shadow-2xl backdrop-blur-md">
            <h2 className="text-xl font-black text-amber-300">איך משחקים?</h2>
            <p className="mt-1 text-sm font-bold text-sky-100">
              4 משתתפים מתחילים בפינות הזירה. הנח פצצות, פתח מעברים דרך ארגזים, אסוף שדרוגים והיה האחרון ששורד! חיים אחד לכל שחקן — פגיעה מפיצוץ מדיחה מיד.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { keys: `${formatBindingList(controls.up)} / ${formatBindingList(controls.down)}`, label: 'מעלה / מטה' },
                { keys: `${formatBindingList(controls.left)} / ${formatBindingList(controls.right)}`, label: 'שמאלה / ימינה' },
                { keys: formatBindingList(controls.bomb), label: 'הנחת פצצה' },
                { keys: `${formatBindingList(controls.punch)} · ${formatBindingList(controls.kick)}`, label: 'אגרוף / בעיטה' },
              ].map((ctrl) => (
                <div
                  key={ctrl.label}
                  className="flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-slate-900/80 p-3 text-center"
                >
                  <span className="rounded-lg border border-amber-300/60 bg-slate-950 px-2.5 py-1 font-mono text-xs font-black text-amber-200">
                    {ctrl.keys}
                  </span>
                  <span className="text-xs font-bold text-sky-100">{ctrl.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-sky-200/85">
              <span>ניתן לשנות את כל המקשים דרך מסך</span>
              <button
                type="button"
                onClick={openControlsScreen}
                className="font-black text-amber-300 underline decoration-amber-300/60 underline-offset-4 hover:text-amber-200"
              >
                הגדרות שליטה
              </button>
            </div>
          </div>

          <div className="rounded-3xl border-2 border-amber-300/45 bg-[#0f1d36]/92 p-5 shadow-2xl backdrop-blur-md">
            <h3 className="mb-3 text-lg font-black text-white">5 מצבי המשחק</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BOMB_IT_MODE_IDS.map((mId) => {
                const meta = BOMB_IT_MODE_META[mId];
                return (
                  <div
                    key={mId}
                    className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/75 p-2.5"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-b ${meta.gradient} text-slate-950 shadow`}
                      style={{ borderColor: meta.border }}
                    >
                      {renderModeIcon(meta.icon, 'h-5 w-5')}
                    </div>
                    <div>
                      <div className="text-sm font-black text-white">
                        {meta.name} <span className="text-[10px] font-bold text-amber-200">({meta.short})</span>
                      </div>
                      <div className="text-[11px] font-bold text-sky-100/80">{meta.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border-2 border-amber-300/45 bg-[#0f1d36]/92 p-5 shadow-2xl backdrop-blur-md">
            <h3 className="mb-3 text-lg font-black text-white">9 השדרוגים והנשקים בזירה</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {POWER_UP_ORDER.map((kind) => {
                const meta = POWER_UP_META[kind];
                return (
                  <div
                    key={kind}
                    className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/75 p-2.5"
                  >
                    <img
                      src={POWER_UP_SPRITE_SRC[kind]}
                      alt={meta.name}
                      className="h-12 w-12 shrink-0 object-contain drop-shadow"
                    />
                    <div>
                      <div className="text-sm font-black text-white">{meta.name}</div>
                      <div className="text-[11px] font-bold text-sky-100/80">{meta.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setScreen('menu')}
              className="rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-8 py-2.5 text-sm font-black text-slate-950 shadow-[0_4px_0_#9a3412] hover:brightness-105"
            >
              חזרה לתפריט
            </button>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 3: CUSTOMIZABLE CONTROLS PANEL ==================== */}
      {screen === 'controls' && (
        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          <BombItControlsPanel
            controls={controls}
            saving={savingControls}
            onSave={handleSaveControls}
            onClose={() => setScreen(returnScreen === 'controls' ? 'menu' : returnScreen)}
          />
        </div>
      )}

      {/* ==================== SCREEN 4: QUICK MATCH QUEUE ==================== */}
      {screen === 'queue' && (
        <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-4 text-center">
          <div className="rounded-3xl border-2 border-sky-300/65 bg-[#0e1c36]/92 p-7 shadow-2xl backdrop-blur-md">
            <img
              src="/assets/bomb_it/fx_impact.png"
              alt=""
              className="mx-auto h-24 w-24 animate-pulse object-contain drop-shadow-lg"
            />
            <h2 className="mt-2 text-2xl font-black text-white">מחפש יריבים אונליין...</h2>
            <p className="mt-1 text-sm font-bold text-sky-200 tabular-nums">
              שחקנים בתור כרגע: {queueInfo.count}/{queueInfo.target}
            </p>
            <p className="mt-1 text-xs font-bold text-sky-100/75">
              ברגע שיתחברו שחקנים נוספים הקרב יתחיל אוטומטית בזמן אמת
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sendWsPayload({ action: 'bombit:queue_leave' });
                  setScreen('menu');
                }}
                className="rounded-xl border border-rose-300/60 bg-rose-600/30 px-5 py-2.5 text-sm font-black text-rose-100 hover:bg-rose-600/50"
              >
                ביטול חיפוש
              </button>
              <button
                type="button"
                onClick={() => {
                  sendWsPayload({ action: 'bombit:queue_leave' });
                  void startBotsMatch();
                }}
                className="rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-[0_4px_0_#9a3412]"
              >
                שחק נגד בוטים עכשיו
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 5: ONLINE LOBBY ==================== */}
      {screen === 'lobby' && lobby && (
        <div className="relative z-10 flex min-h-0 flex-1 overflow-y-auto">
          <BombItLobby
            lobby={lobby}
            selfUid={selfUid}
            onToggleReady={(ready) => sendWsPayload({ action: 'bombit:set_ready', ready })}
            onToggleFillBots={(fillBots) =>
              sendWsPayload({ action: 'bombit:set_fill_bots', fillBots })
            }
            onSelectMode={(nextMode) => sendWsPayload({ action: 'bombit:set_mode', mode: nextMode })}
            onSelectMap={(mapId) => sendWsPayload({ action: 'bombit:set_map', mapId })}
            onStart={() => sendWsPayload({ action: 'bombit:start_room' })}
            onLeave={() => sendWsPayload({ action: 'bombit:leave_room' })}
          />
        </div>
      )}

      {/* ==================== SCREEN 6: LIVE BATTLE + ELIMINATION OVERLAY & SPECTATOR MODE ==================== */}
      {screen === 'battle' && snapshot && (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-1.5 p-2">
          {/* Spectator Bar when watching remaining players alive */}
          {isSpectating ? (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-[#3b1c06]/95 via-[#1e293b]/95 to-[#0f172a]/95 px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.5)] backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                  <Eye className="h-3.5 w-3.5" />
                  <span>מצב צפייה</span>
                </div>

                {spectatedFighter && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-slate-900/90 px-2.5 py-0.5 text-xs font-black text-amber-100">
                    <span className="text-amber-300">צופה כעת ב:</span>
                    <span className="text-white">{spectatedFighter.username}</span>
                    {isScoreRaceMode(snapshot.mode ?? 'arcade') ? (
                      <span className="rounded bg-amber-400/20 px-1.5 text-[10px] text-amber-200 tabular-nums">
                        {spectatedFighter.score}/{snapshot.modeTarget}
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-300 tabular-nums">
                        ♥{spectatedFighter.lives}
                      </span>
                    )}
                    {spectatedFighter.hasShield && <span className="text-[10px]">🛡️</span>}
                  </div>
                )}

                {aliveOthers.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => cycleSpectateTarget(-1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200/60 bg-slate-800 text-amber-200 hover:bg-slate-700"
                      title="השחקן הקודם"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    {aliveOthers.map((f) => {
                      const active = f.id === spectatedFighter?.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSpectateTargetId(f.id)}
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-black transition ${
                            active
                              ? 'border-amber-200 bg-amber-400 text-slate-950 shadow'
                              : 'border-white/20 bg-slate-900/80 text-sky-100 hover:border-amber-200/60'
                          }`}
                        >
                          {f.username}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => cycleSpectateTarget(1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200/60 bg-slate-800 text-amber-200 hover:bg-slate-700"
                      title="השחקן הבא"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="hidden md:block">
                  <BombItPowerBadgeRow fighter={spectatedFighter ?? undefined} />
                </div>
                <button
                  type="button"
                  onClick={exitMatchToMenu}
                  className="flex items-center gap-1.5 rounded-xl border-2 border-rose-200 bg-gradient-to-b from-rose-500 to-red-700 px-3.5 py-1 text-xs font-black text-white shadow-[0_3px_0_#7f1d1d] hover:brightness-105 active:translate-y-0.5"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>יציאה</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/35 bg-[#0b172c]/86 px-3 py-1.5 shadow-lg backdrop-blur-sm">
              <div className="flex flex-wrap items-center gap-2">
                {/* Active Mode Badge & Target */}
                {(() => {
                  const mMeta = BOMB_IT_MODE_META[snapshot.mode ?? 'arcade'];
                  return (
                    <div
                      className={`flex items-center gap-1.5 rounded-xl border bg-gradient-to-b ${mMeta.gradient} px-2.5 py-0.5 text-[11px] font-black text-slate-950 shadow`}
                      style={{ borderColor: mMeta.border }}
                    >
                      {renderModeIcon(mMeta.icon, 'h-3.5 w-3.5')}
                      <span>{mMeta.name}</span>
                      {snapshot.modeTarget > 0 && (
                        <span className="rounded bg-black/20 px-1 text-[10px]">
                          יעד: {snapshot.modeTarget}
                        </span>
                      )}
                    </div>
                  );
                })()}

                {snapshot.fighters.map((f) => {
                  const isSelf = f.id === selfUid;
                  const scoreRace = isScoreRaceMode(snapshot.mode ?? 'arcade');
                  return (
                    <div
                      key={f.id}
                      className={`flex items-center gap-1.5 rounded-xl border px-2 py-0.5 text-xs font-black transition ${
                        f.alive
                          ? isSelf
                            ? 'bg-slate-800/95 text-white shadow'
                            : 'bg-slate-900/80 text-sky-100'
                          : 'border-white/10 bg-slate-950/50 text-slate-500 line-through opacity-55'
                      }`}
                      style={{ borderColor: f.alive ? f.accent : undefined }}
                    >
                      <span className="max-w-[88px] truncate">{f.username}</span>
                      {scoreRace ? (
                        <span className="rounded-md bg-white/15 px-1.5 text-[10px] font-black text-amber-200 tabular-nums">
                          {f.score}/{snapshot.modeTarget}
                        </span>
                      ) : (
                        f.alive && (
                          <span className="flex items-center gap-0.5 text-[10px] font-black text-rose-300 tabular-nums">
                            ♥{f.lives}
                          </span>
                        )
                      )}
                      {f.hasShield && <span className="text-[10px]" title="מגן פעיל">🛡️</span>}
                      {f.isBot && f.botDifficulty && !scoreRace && (
                        <span className="hidden text-[9px] font-bold text-amber-200/75 lg:inline">
                          ({BOT_DIFFICULTY_LABEL[f.botDifficulty]})
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <BombItPowerBadgeRow fighter={selfFighter} />
            </div>
          )}

          <div className="relative flex min-h-0 flex-1 flex-col">
            <BombItCanvasStage
              snapshot={snapshot}
              selfId={selfUid}
              soundEnabled={soundEnabled}
              controls={controls}
              pauseInput={!selfFighter?.alive || snapshot.phase !== 'playing'}
              spectatingId={isSpectating ? spectatedFighter?.id ?? null : null}
              onInputChange={handleInputChange}
              onTriggerAction={handleTriggerAction}
            />

            {/* Clean Cartoon Post-Elimination Overlay (never auto-returns to match!) */}
            {isSelfEliminated && elimMode === 'prompt' && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[3px]">
                <div className="bi-ko-pop relative flex w-full max-w-sm flex-col items-center rounded-[32px] border-[4px] border-white bg-gradient-to-b from-[#1e3a8a] via-[#172554] to-[#0f172a] px-6 py-6 text-center shadow-[0_12px_0_#020617,0_26px_60px_rgba(0,0,0,0.65)]">
                  <div className="relative flex items-center justify-center">
                    <img
                      src="/assets/bomb_it/fx_impact.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute h-36 w-36 animate-pulse object-contain opacity-80"
                    />
                    <img
                      src="/assets/bomb_it/fx_explosion.png"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute h-28 w-28 object-contain opacity-45"
                    />
                    <div className="relative z-10 opacity-90 drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)] grayscale-[35%]">
                      <WorldAvatar
                        username={user.username}
                        level={user.level}
                        avatarSpecies={user.avatarSpecies}
                        avatarColor={user.avatarColor}
                        avatarEyeColor={user.avatarEyeColor}
                        avatarEyes={user.avatarEyes}
                        avatarExpression="expr_ooh"
                        avatarHat={user.avatarHat}
                        avatarOutfit={user.avatarOutfit}
                        avatarShirt={user.avatarShirt}
                        avatarPants={user.avatarPants}
                        avatarShoes={user.avatarShoes}
                        avatarGlasses={user.avatarGlasses}
                        avatarCostume={user.avatarCostume}
                        avatarAccessory={user.avatarAccessory}
                        personalTransforms={myPersonalTransforms}
                        size="md"
                        showLabel={false}
                      />
                    </div>
                  </div>

                  <div className="-mt-1 inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-gradient-to-r from-rose-500 to-red-600 px-4 py-0.5 text-xs font-black text-white shadow">
                    <span>מקום {selfFighter?.placement ?? aliveOthers.length + 1}</span>
                  </div>

                  <h2
                    className="mt-2 text-3xl font-black text-white"
                    style={{
                      WebkitTextStroke: '1.5px #450a0a',
                      paintOrder: 'stroke fill',
                      textShadow: '0 4px 0 #7f1d1d',
                    }}
                  >
                    הודחת מהקרב!
                  </h2>
                  <p className="mt-1 text-xs font-bold text-sky-100/90">
                    {aliveOthers.length > 0
                      ? `נותרו ${aliveOthers.length} שחקנים פעילים בזירה — מה תרצה לעשות?`
                      : 'הקרב מסתיים בעוד רגע...'}
                  </p>

                  <div className="mt-5 grid w-full grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setElimMode('spectating');
                        if (aliveOthers.length > 0) {
                          setSpectateTargetId(aliveOthers[0].id);
                        }
                      }}
                      className="flex flex-col items-center justify-center gap-1 rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#7dd3fc] via-[#0ea5e9] to-[#0369a1] px-4 py-3 text-white shadow-[0_6px_0_#0c4a6e] transition hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#0c4a6e]"
                    >
                      <Eye className="h-6 w-6" />
                      <span className="text-base font-black">צפייה</span>
                    </button>
                    <button
                      type="button"
                      onClick={exitMatchToMenu}
                      className="flex flex-col items-center justify-center gap-1 rounded-2xl border-[3px] border-white bg-gradient-to-b from-[#fda4af] via-[#f43f5e] to-[#be123c] px-4 py-3 text-white shadow-[0_6px_0_#881337] transition hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#881337]"
                    >
                      <LogOut className="h-6 w-6" />
                      <span className="text-base font-black">יציאה</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Dynamic Key Legend Reflecting Player's Saved Bindings */}
          {!isSpectating && (
            <div className="hidden shrink-0 items-center justify-center gap-4 text-[11px] font-bold text-amber-100/90 sm:flex">
              <span>
                <kbd className="rounded border border-amber-200/35 bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {formatBindingList(controls.up)} {formatBindingList(controls.down)} {formatBindingList(controls.left)} {formatBindingList(controls.right)}
                </kbd>{' '}
                תנועה
              </span>
              <span>
                <kbd className="rounded border border-amber-200/35 bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {formatBindingList(controls.bomb)}
                </kbd>{' '}
                פצצה
              </span>
              <span>
                <kbd className="rounded border border-amber-200/35 bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {formatBindingList(controls.punch)}
                </kbd>{' '}
                אגרוף
              </span>
              <span>
                <kbd className="rounded border border-amber-200/35 bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {formatBindingList(controls.kick)}
                </kbd>{' '}
                בעיטה
              </span>
            </div>
          )}
        </div>
      )}

      {/* ==================== SCREEN 7: VICTORY / DRAW RESULTS ==================== */}
      {screen === 'results' && snapshot && (
        <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-4">
          <div className="flex w-full flex-col items-center rounded-3xl border-2 border-amber-300/85 bg-gradient-to-b from-[#172a4f]/95 via-[#0e1b35]/95 to-[#091224]/95 px-6 py-5 text-center shadow-2xl backdrop-blur-md">
            {snapshot.isDraw ? (
              <>
                <img
                  src="/assets/bomb_it/fx_explosion.png"
                  alt="תיקו"
                  className="h-20 w-20 object-contain drop-shadow-lg"
                />
                <h2 className="mt-1 text-3xl font-black text-white">תיקו!</h2>
                <p className="text-sm font-bold text-sky-200">
                  השורדים האחרונים פוצצו זה את זה באותו הרגע!
                </p>
              </>
            ) : winnerFighter ? (
              <>
                <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                  <Crown className="h-5 w-5" />
                  <span>{winnerFighter.id === selfUid ? 'ניצחת את הקרב!' : 'המנצח של הזירה'}</span>
                </div>
                <div className="relative my-2 flex items-center justify-center">
                  <img
                    src="/assets/bomb_it/fx_impact.png"
                    alt=""
                    className="pointer-events-none absolute h-36 w-36 animate-pulse object-contain opacity-45"
                  />
                  <div className="relative z-10">
                    <WorldAvatar
                      username={winnerFighter.username}
                      level={winnerFighter.appearance.level}
                      avatarSpecies={winnerFighter.appearance.avatarSpecies}
                      avatarColor={winnerFighter.appearance.avatarColor}
                      avatarEyeColor={winnerFighter.appearance.avatarEyeColor}
                      avatarEyes={winnerFighter.appearance.avatarEyes}
                      avatarExpression={winnerFighter.appearance.avatarExpression}
                      avatarHat={winnerFighter.appearance.avatarHat}
                      avatarOutfit={winnerFighter.appearance.avatarOutfit}
                      avatarShirt={winnerFighter.appearance.avatarShirt}
                      avatarPants={winnerFighter.appearance.avatarPants}
                      avatarShoes={winnerFighter.appearance.avatarShoes}
                      avatarGlasses={winnerFighter.appearance.avatarGlasses}
                      avatarCostume={winnerFighter.appearance.avatarCostume}
                      avatarAccessory={winnerFighter.appearance.avatarAccessory}
                      personalTransforms={winnerFighter.appearance.personalTransforms}
                      size="md"
                      showLabel={false}
                    />
                  </div>
                </div>
                <h2 className="text-2xl font-black text-white">{winnerFighter.username}</h2>
              </>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {claimingReward ? (
                <span className="text-xs font-bold text-sky-200">מעדכן פרסים...</span>
              ) : rewardInfo ? (
                <>
                  <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-300/80 bg-amber-500/20 px-4 py-1.5 text-sm font-black text-amber-200">
                    <Coins className="h-4 w-4 text-amber-300" />
                    <span className="tabular-nums">
                      +{rewardInfo.coinsAwarded.toLocaleString('he-IL')} מטבעות
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl border-2 border-sky-300/80 bg-sky-500/20 px-4 py-1.5 text-sm font-black text-sky-200">
                    <Trophy className="h-4 w-4 text-sky-300" />
                    <span className="tabular-nums">
                      +{rewardInfo.xpAwarded.toLocaleString('he-IL')} XP
                    </span>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(() => {
              const scoreRace = isScoreRaceMode(snapshot.mode ?? 'arcade');
              const mMeta = BOMB_IT_MODE_META[snapshot.mode ?? 'arcade'];
              const sorted = snapshot.fighters.slice().sort((a, b) => {
                if (scoreRace) {
                  if (b.score !== a.score) return b.score - a.score;
                  return b.kills - a.kills;
                }
                return (a.placement ?? 1) - (b.placement ?? 1);
              });
              const bestPlacement = Math.min(...sorted.map((x) => x.placement ?? 1));
              return sorted.map((f, idx) => {
                const rank = scoreRace ? idx + 1 : f.placement ?? (f.alive ? 1 : 4);
                const isWinnerCard = scoreRace
                  ? f.slot === snapshot.winnerSlot
                  : f.alive || (snapshot.isDraw && f.placement === bestPlacement);
                return (
                  <div
                    key={f.id}
                    className="flex flex-col items-center gap-1 rounded-2xl border-2 bg-[#0d192e]/92 p-2.5 text-center backdrop-blur-sm"
                    style={{
                      borderColor: isWinnerCard ? '#FACC15' : 'rgba(255,255,255,0.16)',
                    }}
                  >
                    <span
                      className={`text-[11px] font-black ${
                        isWinnerCard
                          ? 'text-emerald-300'
                          : snapshot.isDraw && f.placement === bestPlacement
                            ? 'text-sky-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {snapshot.isDraw && f.placement === bestPlacement
                        ? 'תיקו'
                        : scoreRace
                          ? rank === 1
                            ? 'מקום 1 · מנצח!'
                            : `מקום ${rank}`
                          : f.alive
                            ? 'שרד · מקום 1'
                            : `הודח · מקום ${rank}`}
                    </span>
                    <div className="max-w-full truncate text-xs font-black text-white">
                      {f.username}
                    </div>
                    <div className="text-[11px] font-black text-amber-200 tabular-nums">
                      {snapshot.mode === 'green_zone'
                        ? `אזורים: ${f.zonesCaptured}`
                        : snapshot.mode === 'treasure_trail'
                          ? `מטבעות: ${f.coinsCollected}`
                          : snapshot.mode === 'battle_royale'
                            ? `${mMeta.scoreLabel}: ${f.kills}`
                            : snapshot.mode === 'survive'
                              ? `לבבות: ${f.lives} · הריגות: ${f.kills}`
                              : `הריגות: ${f.kills}`}
                    </div>
                    <div className="text-[10px] font-bold text-slate-300 tabular-nums">
                      ארגזים: {f.cratesBroken} · שדרוגים: {f.itemsCollected}
                    </div>
                  </div>
                );
              });
            })()}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-[0_4px_0_#9a3412] transition hover:brightness-105 active:translate-y-0.5"
            >
              <RotateCcw className="h-4 w-4" />
              קרב נוסף
            </button>
            <button
              type="button"
              onClick={exitMatchToMenu}
              className="rounded-xl border border-white/25 bg-slate-800/90 px-6 py-2.5 text-sm font-black text-white hover:bg-slate-700"
            >
              חזרה לתפריט
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
