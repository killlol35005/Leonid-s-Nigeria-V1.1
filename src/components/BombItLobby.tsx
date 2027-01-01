import React, { useState } from 'react';
import { Bot, Check, Copy, Crown, LogOut, Play, ShieldCheck, Users } from 'lucide-react';
import { WorldAvatar } from './WorldAvatar';
import { BOMB_IT_MAP_IDS, BOMB_IT_MAPS } from '../game/bombIt/maps';
import {
  BOMB_IT_MAX_PLAYERS,
  BOMB_IT_MODE_IDS,
  BOMB_IT_MODE_META,
  type BombItGameMode,
  type BombItLobbySnapshot,
  type BombItMapId,
} from '../game/bombIt/types';

interface BombItLobbyProps {
  lobby: BombItLobbySnapshot;
  selfUid: string;
  onToggleReady: (ready: boolean) => void;
  onToggleFillBots: (fillBots: boolean) => void;
  onSelectMode: (mode: BombItGameMode) => void;
  onSelectMap: (mapId: BombItMapId | 'random') => void;
  onStart: () => void;
  onLeave: () => void;
}

export const BombItLobby: React.FC<BombItLobbyProps> = ({
  lobby,
  selfUid,
  onToggleReady,
  onToggleFillBots,
  onSelectMode,
  onSelectMap,
  onStart,
  onLeave,
}) => {
  const [copied, setCopied] = useState(false);
  const selfMember = lobby.members.find((m) => m.uid === selfUid);
  const isHost = lobby.hostUid === selfUid;
  const allReady = lobby.members.every((m) => m.isHost || m.isReady);
  const canStart = isHost && allReady && (lobby.members.length >= 2 || lobby.fillBots);

  const handleCopyCode = () => {
    try {
      void navigator.clipboard.writeText(lobby.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div dir="rtl" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-amber-300/65 bg-gradient-to-l from-[#1a2e52]/95 to-[#0f1c33]/95 px-5 py-3.5 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <img
            src="/assets/bomb_it/bomb.png"
            alt="חדר המתנה"
            className="h-12 w-12 object-contain drop-shadow-md"
          />
          <div>
            <h2 className="text-lg font-black text-white">חדר המתנה אונליין</h2>
            <div className="text-xs font-bold text-amber-100/85">
              {lobby.members.length}/{BOMB_IT_MAX_PLAYERS} שחקנים מחוברים
              {lobby.fillBots ? ' · מקומות פנויים יושלמו בבוטים' : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className="flex items-center gap-2 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-b from-amber-400/25 to-orange-500/20 px-4 py-2 text-amber-100 transition hover:brightness-110 active:scale-95"
        >
          <span className="text-[11px] font-bold text-amber-100">קוד חדר:</span>
          <span className="font-mono text-lg font-black tracking-[0.2em] text-white">
            {lobby.code}
          </span>
          {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>

      {/* Host Game Mode & Arena Picker (guests see live selected mode/arena) */}
      <div className="flex flex-col gap-2.5 rounded-3xl border-2 border-amber-300/45 bg-[#10203d]/90 px-4 py-3 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-amber-200">
            מצב משחק: <span className="text-white">{BOMB_IT_MODE_META[lobby.mode]?.name ?? 'ארקייד'}</span>
          </span>
          <span className="text-[11px] font-bold text-sky-200">
            זירה: <span className="text-white">{lobby.mapId ? BOMB_IT_MAPS[lobby.mapId].name : 'אקראית'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {BOMB_IT_MODE_IDS.map((mId) => {
            const meta = BOMB_IT_MODE_META[mId];
            const active = lobby.mode === mId;
            return (
              <button
                key={mId}
                type="button"
                disabled={!isHost}
                onClick={() => onSelectMode(mId)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-black transition ${
                  active
                    ? `bg-gradient-to-b ${meta.gradient} text-slate-950 shadow-md`
                    : isHost
                      ? 'border-white/15 bg-slate-900/75 text-sky-100 hover:border-amber-200/60'
                      : 'cursor-default border-white/10 bg-slate-950/50 text-slate-400'
                }`}
                style={active ? { borderColor: meta.border } : undefined}
              >
                {meta.name}
              </button>
            );
          })}
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => onSelectMap('random')}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                !lobby.mapId
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-white/15 bg-slate-900/70 text-sky-100 hover:bg-slate-800'
              }`}
            >
              אקראית
            </button>
            {BOMB_IT_MAP_IDS.map((mapId) => (
              <button
                key={mapId}
                type="button"
                onClick={() => onSelectMap(mapId)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                  lobby.mapId === mapId
                    ? 'border-sky-300 bg-sky-400 text-slate-950'
                    : 'border-white/15 bg-slate-900/70 text-sky-100 hover:bg-slate-800'
                }`}
              >
                {BOMB_IT_MAPS[mapId].name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: BOMB_IT_MAX_PLAYERS }).map((_, slotIdx) => {
          const member = lobby.members.find((m) => m.slot === slotIdx);
          if (!member) {
            return (
              <div
                key={slotIdx}
                className="flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-amber-200/30 bg-[#0d192e]/80 p-3 text-center backdrop-blur-sm"
              >
                {lobby.fillBots ? (
                  <>
                    <Bot className="h-9 w-9 text-sky-300" />
                    <div className="text-xs font-black text-sky-100">בוט חכם יצטרף</div>
                    <div className="text-[10px] font-bold text-slate-300/75">אלא אם חבר ייכנס</div>
                  </>
                ) : (
                  <>
                    <Users className="h-9 w-9 text-slate-400" />
                    <div className="text-xs font-black text-slate-200">ממתין לשחקן</div>
                    <div className="text-[10px] font-bold text-slate-400">שתף את הקוד</div>
                  </>
                )}
              </div>
            );
          }

          return (
            <div
              key={member.uid}
              className="relative flex min-h-[176px] flex-col items-center justify-between rounded-3xl border-2 bg-gradient-to-b from-[#1a2b4a]/95 to-[#0c1628]/95 p-3 shadow-xl backdrop-blur-sm"
              style={{ borderColor: member.accent }}
            >
              <div className="flex w-full items-center justify-between text-[10px] font-black">
                {member.isHost ? (
                  <span className="flex items-center gap-1 text-amber-300">
                    <Crown className="h-3.5 w-3.5" />
                    מארח
                  </span>
                ) : (
                  <span className="text-slate-300">שחקן {slotIdx + 1}</span>
                )}
                <span
                  className={
                    member.isReady || member.isHost ? 'text-emerald-300' : 'text-amber-300'
                  }
                >
                  {member.isReady || member.isHost ? 'מוכן' : 'ממתין'}
                </span>
              </div>

              <div className="my-1">
                <WorldAvatar
                  username={member.username}
                  level={member.appearance.level}
                  avatarSpecies={member.appearance.avatarSpecies}
                  avatarColor={member.appearance.avatarColor}
                  avatarEyeColor={member.appearance.avatarEyeColor}
                  avatarEyes={member.appearance.avatarEyes}
                  avatarExpression={member.appearance.avatarExpression}
                  avatarHat={member.appearance.avatarHat}
                  avatarOutfit={member.appearance.avatarOutfit}
                  avatarShirt={member.appearance.avatarShirt}
                  avatarPants={member.appearance.avatarPants}
                  avatarShoes={member.appearance.avatarShoes}
                  avatarGlasses={member.appearance.avatarGlasses}
                  avatarCostume={member.appearance.avatarCostume}
                  avatarAccessory={member.appearance.avatarAccessory}
                  personalTransforms={member.appearance.personalTransforms}
                  facing="right"
                  size="sm"
                  showLabel={false}
                />
              </div>

              <div className="max-w-full truncate text-sm font-black text-white">
                {member.username}
                {member.uid === selfUid ? ' (אתה)' : ''}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-200/30 bg-[#0d192e]/90 px-4 py-3 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center gap-1.5 rounded-xl border border-rose-400/60 bg-rose-600/25 px-4 py-2 text-xs font-black text-rose-100 transition hover:bg-rose-600/45"
          >
            <LogOut className="h-4 w-4" />
            יציאה מהחדר
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => onToggleFillBots(!lobby.fillBots)}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-black transition ${
                lobby.fillBots
                  ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                  : 'border-white/20 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Bot className="h-4 w-4" />
              {lobby.fillBots ? 'מילוי בוטים: פעיל' : 'מילוי בוטים: כבוי'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isHost && selfMember && (
            <button
              type="button"
              onClick={() => onToggleReady(!selfMember.isReady)}
              className={`flex items-center gap-1.5 rounded-xl border-2 px-5 py-2 text-sm font-black shadow-md transition ${
                selfMember.isReady
                  ? 'border-amber-300 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                  : 'border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {selfMember.isReady ? 'בטל מוכנות' : 'אני מוכן!'}
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={onStart}
              disabled={!canStart}
              className={`flex items-center gap-2 rounded-xl border-2 px-6 py-2 text-sm font-black shadow-[0_4px_0_#9a3412] transition ${
                canStart
                  ? 'border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 hover:brightness-105 active:translate-y-0.5'
                  : 'cursor-not-allowed border-white/15 bg-slate-700 text-slate-400 shadow-none'
              }`}
            >
              <Play className="h-4 w-4 fill-current" />
              התחל קרב!
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
