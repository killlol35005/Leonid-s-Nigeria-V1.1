import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ARENA_FIGHTERS, getFighterById } from '../game/arena/fighters';
import { ARENA_STAGES, getStageById } from '../game/arena/stages';
import { ARENA_TOTAL_STOCKS } from '../game/arena/types';
import type {
  ArenaMpOnlineUser,
  ArenaMpQueueStatus,
  ArenaMpRoomSnapshot,
} from '../game/arena/mpTypes';

interface ArenaOnlineLobbyProps {
  myUid: string;
  myHeroId: string;
  myStageId: string;
  wsConnected: boolean;
  queueStatus: ArenaMpQueueStatus;
  room: ArenaMpRoomSnapshot | null;
  onlinePlayers: ArenaMpOnlineUser[];
  statusMessage: string | null;
  errorMessage: string | null;
  onJoinQueue: () => void;
  onLeaveQueue: () => void;
  onCreateRoom: () => void;
  onJoinByCode: (code: string) => void;
  onInviteUser: (targetUid: string) => void;
  onRefreshOnlinePlayers: () => void;
  onSelectHero: (heroId: string) => void;
  onSelectStage: (stageId: string) => void;
  onToggleReady: (ready: boolean) => void;
  onLeaveRoom: () => void;
  onRematch: () => void;
  onBack: () => void;
}

function getSpriteFlip(naturalFacing: 'front' | 'right' | 'left', facing: 1 | -1): number {
  const baseDir = naturalFacing === 'left' ? -1 : 1;
  return facing * baseDir;
}

export const ArenaOnlineLobby: React.FC<ArenaOnlineLobbyProps> = ({
  myUid,
  myHeroId,
  wsConnected,
  queueStatus,
  room,
  onlinePlayers,
  statusMessage,
  errorMessage,
  onJoinQueue,
  onLeaveQueue,
  onCreateRoom,
  onJoinByCode,
  onInviteUser,
  onRefreshOnlinePlayers,
  onSelectHero,
  onSelectStage,
  onToggleReady,
  onLeaveRoom,
  onRematch,
  onBack,
}) => {
  const [tab, setTab] = useState<'random' | 'invite'>('random');
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (tab === 'invite' && !room && wsConnected) {
      onRefreshOnlinePlayers();
    }
  }, [tab, room, wsConnected, onRefreshOnlinePlayers]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be unavailable inside some embedded browsers
    }
  };

  // ==================== RESULTS OVERLAY (after online match finishes) ====================
  if (room && room.status === 'finished') {
    const mySide = room.playerA.uid === myUid ? 'a' : 'b';
    const myMeta = mySide === 'a' ? room.playerA : room.playerB || room.playerA;
    const oppMeta = mySide === 'a' ? room.playerB || room.playerA : room.playerA;
    const myStats = mySide === 'a' ? room.statsA : room.statsB;
    const oppStats = mySide === 'a' ? room.statsB : room.statsA;
    const myDef = getFighterById(myMeta.heroId);
    const oppDef = getFighterById(oppMeta.heroId);
    const didWin = room.winnerSide === mySide;
    const isDraw = room.winnerSide === 'draw';
    const oppLeft = !oppMeta.connected;
    const reasonText =
      room.winReason === 'disconnect'
        ? 'ניצחון טכני עקב התנתקות היריב'
        : room.winReason === 'forfeit'
          ? 'היריב עזב את הקרב'
          : room.winReason === 'timeout'
            ? 'סיום זמן הקרב'
            : null;

    return (
      <div
        dir="rtl"
        className="absolute inset-0 z-30 bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      >
        <div className="w-full max-w-2xl rounded-3xl bg-slate-900/96 border-2 border-amber-400/75 p-5 sm:p-6 shadow-2xl flex flex-col gap-4 my-auto">
          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300 mb-1">
              <Trophy className="w-4 h-4" />
              <span>קרב אונליין · {getStageById(room.stageId).name}</span>
            </div>
            <h2
              className={`text-3xl sm:text-4xl font-black tracking-tight ${
                didWin ? 'text-amber-300' : isDraw ? 'text-cyan-300' : 'text-rose-300'
              }`}
            >
              {didWin ? 'ניצחון בזירה!' : isDraw ? 'תיקו מותח!' : 'הפסד בקרב'}
            </h2>
            {reasonText && (
              <p className="mt-1 text-xs font-bold text-slate-300">{reasonText}</p>
            )}
          </div>

          {/* Animated Winner / Loser Fighter Showcase */}
          <div dir="ltr" className="grid grid-cols-2 gap-3">
            {[
              {
                meta: myMeta,
                def: myDef,
                stats: myStats,
                winner: didWin,
                label: 'אתה',
                border: didWin ? 'border-amber-300 bg-amber-500/12' : 'border-white/15 bg-slate-950/70',
              },
              {
                meta: oppMeta,
                def: oppDef,
                stats: oppStats,
                winner: !didWin && !isDraw,
                label: 'יריב',
                border: !didWin && !isDraw ? 'border-rose-300 bg-rose-500/12' : 'border-white/15 bg-slate-950/70',
              },
            ].map((side, idx) => (
              <div
                key={side.meta.uid + idx}
                className={`relative rounded-2xl border-2 p-3 flex flex-col items-center gap-1.5 overflow-hidden ${side.border}`}
              >
                {side.winner && (
                  <Crown className="w-6 h-6 text-amber-300 drop-shadow animate-bounce" />
                )}
                <img
                  src={side.def.spriteUrl}
                  alt={side.def.name}
                  referrerPolicy="no-referrer"
                  className={`w-20 h-20 sm:w-24 sm:h-24 object-contain transition-transform ${
                    side.winner
                      ? 'animate-bounce drop-shadow-[0_0_18px_rgba(251,191,36,0.75)]'
                      : 'opacity-70 grayscale-[35%] translate-y-1'
                  }`}
                  style={{ transform: `scaleX(${getSpriteFlip(side.def.naturalFacing, idx === 0 ? 1 : -1)})` }}
                />
                <div className="text-sm font-black text-white truncate max-w-full" dir="auto">
                  {side.meta.username}
                </div>
                <div className="text-[11px] font-bold text-slate-300">
                  {side.label} · {side.stats.kos} KO
                </div>
              </div>
            ))}
          </div>

          {/* Match Stats */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">העפות</div>
              <div className="text-sm font-black text-amber-300 tabular-nums">
                {myStats.kos} - {oppStats.kos}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">פסילות</div>
              <div className="text-sm font-black text-emerald-300 tabular-nums">
                {myStats.stocksLeft}/{ARENA_TOTAL_STOCKS}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">ניקוד</div>
              <div className="text-sm font-black text-white tabular-nums">{myStats.score}</div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">נזק</div>
              <div className="text-sm font-black text-orange-300 tabular-nums">{myStats.damageDealt}%</div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">קומבו</div>
              <div className="text-sm font-black text-sky-300 tabular-nums">x{myStats.maxCombo}</div>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] font-bold text-slate-400">נשקים</div>
              <div className="text-sm font-black text-purple-200 tabular-nums">{myStats.weaponsPicked}</div>
            </div>
          </div>

          {myStats.coinsAwarded > 0 && (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-300/40 p-2.5 flex items-center justify-center gap-2 text-sm font-black text-amber-200">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>+{myStats.coinsAwarded} מטבעות נצברו לחשבון</span>
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={oppLeft || myMeta.rematch}
              onClick={onRematch}
              className={`py-3 rounded-xl font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                oppLeft
                  ? 'bg-slate-800 border border-white/10 text-slate-500 cursor-not-allowed'
                  : myMeta.rematch
                    ? 'bg-emerald-600/80 border border-emerald-300 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {oppLeft
                  ? 'היריב עזב'
                  : myMeta.rematch
                    ? 'ממתין ליריב...'
                    : oppMeta.rematch
                      ? 'היריב רוצה קרב חוזר!'
                      : 'שחק שוב'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onLeaveRoom();
                onBack();
              }}
              className="py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>חזרה לתפריט</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ROOM LOBBY / VS / COUNTDOWN ====================
  if (room && (room.status === 'lobby' || room.status === 'countdown')) {
    const isHost = room.hostUid === myUid;
    const myMeta = room.playerA.uid === myUid ? room.playerA : room.playerB || room.playerA;
    const oppMeta = room.playerA.uid === myUid ? room.playerB : room.playerA;
    const myDef = getFighterById(myMeta.heroId);
    const oppDef = oppMeta ? getFighterById(oppMeta.heroId) : null;
    const stage = getStageById(room.stageId);

    return (
      <div
        dir="rtl"
        className="absolute inset-0 z-30 bg-slate-950/76 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      >
        <div className="w-full max-w-4xl rounded-3xl bg-slate-900/96 border-2 border-cyan-400/65 p-4 sm:p-6 shadow-2xl flex flex-col gap-4 my-auto">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-cyan-200 flex items-center gap-2">
                <Swords className="w-5 h-5 text-amber-300" />
                <span>{room.status === 'countdown' ? 'הקרב מתחיל!' : 'חדר קרב אונליין'}</span>
              </h2>
              <p className="text-xs font-bold text-slate-300 mt-0.5">
                {room.mode === 'invite' ? `חדר פרטי לחברים · זירה: ${stage.name}` : `יריב אקראי · זירה: ${stage.name}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {room.mode === 'invite' && (
                <button
                  type="button"
                  onClick={() => void handleCopyCode(room.code)}
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-400/60 text-amber-200 font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer tracking-widest"
                  title="העתק קוד חדר"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  <span dir="ltr">{room.code}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/80 border border-white/15 text-slate-200 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>עזוב חדר</span>
              </button>
            </div>
          </div>

          {/* VS Fighters Stage */}
          <div dir="ltr" className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5 py-2">
            {/* You */}
            <div className={`rounded-2xl border-2 p-3 flex flex-col items-center gap-1.5 ${myMeta.ready ? 'border-emerald-400 bg-emerald-500/10' : 'border-amber-400/60 bg-slate-950/75'}`}>
              <img
                src={myDef.spriteUrl}
                alt={myDef.name}
                referrerPolicy="no-referrer"
                className="w-24 h-24 sm:w-32 sm:h-32 object-contain drop-shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                style={{ transform: `scaleX(${getSpriteFlip(myDef.naturalFacing, 1)})` }}
              />
              <div className="text-sm sm:text-base font-black text-amber-200 truncate max-w-full" dir="auto">
                {myMeta.username}
              </div>
              <div className="text-[11px] font-bold text-slate-300">{myDef.name}</div>
              <div className={`mt-0.5 px-2.5 py-0.5 rounded-lg text-[11px] font-black ${myMeta.ready ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                {myMeta.ready ? 'מוכן!' : 'בוחר לוחם...'}
              </div>
            </div>

            {/* Center VS / Countdown */}
            <div className="flex flex-col items-center justify-center px-1">
              {room.status === 'countdown' ? (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-b from-amber-300 to-orange-600 border-4 border-amber-100 flex items-center justify-center text-3xl sm:text-4xl font-black text-slate-950 shadow-2xl animate-pulse">
                  {room.countdownSec > 0 ? room.countdownSec : 'GO'}
                </div>
              ) : (
                <div className="text-2xl sm:text-4xl font-black text-amber-300 drop-shadow-[0_4px_0_rgba(0,0,0,0.85)]">
                  VS
                </div>
              )}
            </div>

            {/* Opponent */}
            <div className={`rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-1.5 min-h-[188px] sm:min-h-[224px] ${oppMeta?.ready ? 'border-emerald-400 bg-emerald-500/10' : oppMeta ? 'border-rose-400/60 bg-slate-950/75' : 'border-dashed border-cyan-400/45 bg-slate-950/55'}`}>
              {oppMeta && oppDef ? (
                <>
                  <img
                    src={oppDef.spriteUrl}
                    alt={oppDef.name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 sm:w-32 sm:h-32 object-contain drop-shadow-[0_0_16px_rgba(244,63,94,0.45)]"
                    style={{ transform: `scaleX(${getSpriteFlip(oppDef.naturalFacing, -1)})` }}
                  />
                  <div className="text-sm sm:text-base font-black text-rose-200 truncate max-w-full" dir="auto">
                    {oppMeta.username}
                  </div>
                  <div className="text-[11px] font-bold text-slate-300">{oppDef.name}</div>
                  <div className={`mt-0.5 px-2.5 py-0.5 rounded-lg text-[11px] font-black ${oppMeta.ready ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                    {oppMeta.ready ? 'מוכן!' : 'בוחר לוחם...'}
                  </div>
                </>
              ) : (
                <>
                  <Loader2 className="w-10 h-10 text-cyan-300 animate-spin" />
                  <div className="text-sm font-black text-cyan-200 text-center">ממתין ליריב להצטרף...</div>
                  <div className="text-[11px] font-bold text-slate-400 text-center">
                    שתף את הקוד <span className="text-amber-300 font-black tracking-widest" dir="ltr">{room.code}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Fighter Selector Strip */}
          {room.status === 'lobby' && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-black text-slate-300">בחר את הלוחם שלך:</div>
              <div className="grid grid-cols-4 gap-2">
                {ARENA_FIGHTERS.map((f) => {
                  const selected = myMeta.heroId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelectHero(f.id)}
                      className={`p-2 rounded-xl border-2 flex flex-col items-center gap-1 transition cursor-pointer ${
                        selected
                          ? 'border-amber-300 bg-amber-500/20 shadow-lg'
                          : 'border-white/10 bg-slate-950/70 hover:border-amber-400/50'
                      }`}
                    >
                      <img src={f.spriteUrl} alt={f.name} referrerPolicy="no-referrer" className="w-12 h-12 object-contain" />
                      <span className="text-[10px] sm:text-xs font-black text-white truncate max-w-full">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Host Stage Picker */}
          {room.status === 'lobby' && isHost && (
            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-black text-slate-300 flex items-center gap-1.5">
                <MapIcon className="w-3.5 h-3.5 text-sky-300" />
                <span>זירה (המארח בוחר):</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ARENA_STAGES.map((s) => {
                  const active = room.stageId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStage(s.id)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-black transition cursor-pointer truncate ${
                        active
                          ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                          : 'border-white/10 bg-slate-950/70 text-slate-300 hover:border-sky-400/40'
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ready Button */}
          {room.status === 'lobby' && (
            <button
              type="button"
              disabled={!oppMeta}
              onClick={() => onToggleReady(!myMeta.ready)}
              className={`w-full py-3.5 rounded-2xl font-black text-lg inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-lg ${
                !oppMeta
                  ? 'bg-slate-800 border-2 border-white/10 text-slate-400 cursor-not-allowed'
                  : myMeta.ready
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-200 text-slate-950'
                    : 'bg-gradient-to-b from-amber-300 to-orange-500 hover:brightness-110 border-2 border-amber-100 text-slate-950'
              }`}
            >
              <Swords className="w-5 h-5" />
              <span>
                {!oppMeta ? 'ממתין ליריב...' : myMeta.ready ? 'מוכן! ממתין ליריב (לחץ לביטול)' : 'מוכן לקרב!'}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==================== MATCHMAKING & INVITE HUB ====================
  return (
    <div
      dir="rtl"
      className="absolute inset-0 z-30 bg-slate-950/74 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900/96 border-2 border-cyan-400/65 p-5 sm:p-6 shadow-2xl flex flex-col gap-4 my-auto">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-cyan-200 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-300" />
              <span>אלוף הזירה – אונליין</span>
            </h2>
            <p className="text-xs font-bold text-slate-300 mt-0.5 flex items-center gap-1.5">
              {wsConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">מחובר לשרת הקרבות בזמן אמת</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-rose-400" />
                  <span className="text-rose-300">אין חיבור לשרת — מתחבר מחדש...</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (queueStatus.inQueue) onLeaveQueue();
              onBack();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>חזרה</span>
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('random')}
            className={`py-2.5 px-3 rounded-xl font-black text-sm border-2 transition cursor-pointer inline-flex items-center justify-center gap-2 ${
              tab === 'random'
                ? 'bg-cyan-500 border-cyan-200 text-slate-950 shadow'
                : 'bg-slate-950/75 border-white/10 text-slate-200 hover:border-cyan-400/50'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>חיפוש יריב אקראי</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('invite')}
            className={`py-2.5 px-3 rounded-xl font-black text-sm border-2 transition cursor-pointer inline-flex items-center justify-center gap-2 ${
              tab === 'invite'
                ? 'bg-amber-400 border-amber-100 text-slate-950 shadow'
                : 'bg-slate-950/75 border-white/10 text-slate-200 hover:border-amber-400/50'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>הזמן חבר לקרב</span>
          </button>
        </div>

        {(errorMessage || statusMessage) && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-black text-center border ${
              errorMessage
                ? 'bg-rose-950/70 border-rose-400/50 text-rose-200'
                : 'bg-emerald-950/70 border-emerald-400/50 text-emerald-200'
            }`}
          >
            {errorMessage || statusMessage}
          </div>
        )}

        {tab === 'random' ? (
          <div className="rounded-2xl bg-slate-950/75 border border-white/10 p-5 flex flex-col items-center gap-4 text-center">
            {queueStatus.inQueue ? (
              <>
                <div className="relative flex items-center justify-center w-24 h-24">
                  <div className="absolute inset-0 rounded-full border-4 border-cyan-400/30 animate-ping" />
                  <div className="w-20 h-20 rounded-full bg-cyan-500/20 border-4 border-cyan-300 flex items-center justify-center">
                    <Swords className="w-9 h-9 text-cyan-200 animate-pulse" />
                  </div>
                </div>
                <div>
                  <div className="text-lg font-black text-cyan-200">מחפש יריב אמיתי מחובר...</div>
                  <div className="text-xs font-bold text-slate-400 mt-1">
                    {queueStatus.queueCount} שחקנים ממתינים כרגע בתור
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLeaveQueue}
                  className="px-6 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-300 text-white font-black text-sm cursor-pointer"
                >
                  בטל חיפוש
                </button>
              </>
            ) : (
              <>
                <img
                  src={getFighterById(myHeroId).spriteUrl}
                  alt={getFighterById(myHeroId).name}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 object-contain drop-shadow-[0_0_16px_rgba(34,211,238,0.45)]"
                />
                <div>
                  <div className="text-lg font-black text-white">מוכן לדו־קרב בזמן אמת?</div>
                  <div className="text-xs font-bold text-slate-300 mt-1">
                    הלוחם שלך: <span className="text-amber-300">{getFighterById(myHeroId).name}</span> · קרב סמכותי בשרת נגד שחקן אמיתי
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!wsConnected}
                  onClick={onJoinQueue}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-b from-cyan-300 to-sky-600 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-lg border-2 border-cyan-100 shadow-lg cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Swords className="w-5 h-5" />
                  <span>חפש יריב עכשיו</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Create private room or join by code */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!wsConnected}
                onClick={onCreateRoom}
                className="py-3 px-4 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 hover:brightness-110 disabled:opacity-50 border-2 border-amber-100 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>פתח חדר פרטי עם קוד</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (codeInput.trim().length >= 4) onJoinByCode(codeInput.trim().toUpperCase());
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  placeholder="קוד חדר..."
                  dir="ltr"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border-2 border-white/15 text-amber-200 font-black text-sm text-center tracking-widest uppercase focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!wsConnected || codeInput.trim().length < 4}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-sm cursor-pointer"
                >
                  הצטרף
                </button>
              </form>
            </div>

            {/* Online players list for 1-click invite */}
            <div className="rounded-2xl bg-slate-950/75 border border-white/10 p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-200">
                  שחקנים מחוברים עכשיו ({onlinePlayers.length})
                </span>
                <button
                  type="button"
                  onClick={onRefreshOnlinePlayers}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 cursor-pointer"
                  aria-label="רענן רשימת מחוברים"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              {onlinePlayers.length === 0 ? (
                <div className="py-5 text-center text-xs font-bold text-slate-400">
                  אין כרגע שחקנים אחרים מחוברים. פתח חדר פרטי ושתף את הקוד עם חבר!
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
                  {onlinePlayers.map((p) => (
                    <div
                      key={p.uid}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-white/10"
                    >
                      <span className="text-sm font-black text-white truncate" dir="auto">
                        {p.username}
                      </span>
                      <button
                        type="button"
                        disabled={p.inMatch}
                        onClick={() => onInviteUser(p.uid)}
                        className={`px-3 py-1 rounded-lg text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                          p.inMatch
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                      >
                        <Send className="w-3 h-3" />
                        <span>{p.inMatch ? 'בקרב' : 'הזמן'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
