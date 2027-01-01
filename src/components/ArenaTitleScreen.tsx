import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Flame,
  HelpCircle,
  Lock,
  Map as MapIcon,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ARENA_FIGHTERS, DIFFICULTY_LABELS, getFighterById, STYLE_LABELS } from '../game/arena/fighters';
import { arenaSound } from '../game/arena/soundEngine';
import {
  ARENA_KEY_ACTION_LIST,
  formatKeyCode,
  formatKeyCodesLabel,
  formatKeyboardOnlyLabel,
  isMouseLeftBound,
  type ArenaBindableAction,
  type ArenaKeybindings,
} from '../game/arena/keybindings';
import { ARENA_STAGES, getStageById } from '../game/arena/stages';
import type {
  ArenaFighterDef,
  ArenaLeaderboardRow,
  ArenaProgressData,
} from '../game/arena/types';

type TitleSubView = 'cover' | 'select' | 'instructions' | 'achievements';

interface ArenaTitleScreenProps {
  heroId: string;
  opponentId: string;
  stageId: string;
  onSelectHero: (id: string) => void;
  onSelectOpponent: (id: string) => void;
  onSelectStage: (id: string) => void;
  onStartFight: (heroId: string, opponentId: string, stageId: string) => void;
  onOpenOnline?: () => void;
  onClose: () => void;
  onSwitchMode?: () => void;
  muted: boolean;
  onToggleMute: () => void;
  progress: ArenaProgressData;
  leaderboard: ArenaLeaderboardRow[];
  keybindings: ArenaKeybindings;
  onRebindKey: (action: ArenaBindableAction, code: string, slotIndex?: number) => void;
  onToggleMouseLeft: (action: ArenaBindableAction) => void;
  onResetKeybindings: () => void;
  reduceMotion?: boolean;
}

function getSpriteFlip(fighter: ArenaFighterDef, facing: 1 | -1): number {
  const baseDir = fighter.naturalFacing === 'left' ? -1 : 1;
  return facing * baseDir;
}

function getStatPercent(value: number, max: number): number {
  return Math.max(18, Math.min(100, Math.round((value / max) * 100)));
}

export const ArenaTitleScreen: React.FC<ArenaTitleScreenProps> = ({
  heroId,
  opponentId,
  stageId,
  onSelectHero,
  onSelectOpponent,
  onSelectStage,
  onStartFight,
  onOpenOnline,
  onClose,
  onSwitchMode,
  muted,
  onToggleMute,
  progress,
  leaderboard,
  keybindings,
  onRebindKey,
  onToggleMouseLeft,
  onResetKeybindings,
  reduceMotion = false,
}) => {
  const [view, setView] = useState<TitleSubView>('cover');
  const [selectorTab, setSelectorTab] = useState<'hero' | 'opponent' | 'stage'>('stage');
  const [achievementTab, setAchievementTab] = useState<'milestones' | 'leaderboard'>('milestones');
  const [rebindingTarget, setRebindingTarget] = useState<{
    action: ArenaBindableAction;
    slotIndex: number;
  } | null>(null);

  React.useEffect(() => {
    if (!rebindingTarget) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRebindingTarget(null);
        return;
      }
      onRebindKey(rebindingTarget.action, e.code, rebindingTarget.slotIndex);
      setRebindingTarget(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [rebindingTarget, onRebindKey]);

  const selectedHero = useMemo(() => getFighterById(heroId), [heroId]);
  const selectedOpponent = useMemo(() => getFighterById(opponentId), [opponentId]);
  const selectedStage = useMemo(() => getStageById(stageId), [stageId]);

  const milestones = useMemo(
    () => [
      {
        id: 'first_match',
        title: 'דריכת רגל בזירה',
        desc: 'השתתף בקרב הראשון שלך',
        target: 1,
        current: progress.totalMatches,
        icon: Swords,
      },
      {
        id: 'first_win',
        title: 'טועם הניצחון',
        desc: 'העף יריב מחוץ לזירה ונצח קרב ראשון',
        target: 1,
        current: progress.wins,
        icon: Trophy,
      },
      {
        id: 'wins_3',
        title: 'גלדיאטור עולה',
        desc: 'צבור 3 ניצחונות בקרבות פלטפורמה',
        target: 3,
        current: progress.wins,
        icon: Flame,
      },
      {
        id: 'wins_10',
        title: 'אימת השמיים',
        desc: 'השג 10 ניצחונות באלוף הזירה',
        target: 10,
        current: progress.wins,
        icon: Award,
      },
      {
        id: 'score_900',
        title: 'מופע ארקייד',
        desc: 'השג 900 נק׳ בקרב אחד',
        target: 900,
        current: progress.bestScore,
        icon: Sparkles,
      },
      {
        id: 'level_3',
        title: 'לוחם ותיק',
        desc: 'הגע לרמת מיומנות 3 בזירה',
        target: 3,
        current: progress.skillLevel,
        icon: Shield,
      },
    ],
    [progress],
  );

  const unlockedCount = milestones.filter((m) => m.current >= m.target).length;

  const openSelect = (tab: 'hero' | 'opponent' | 'stage') => {
    arenaSound.unlock();
    setSelectorTab(tab);
    setView('select');
  };

  return (
    <div
      dir="rtl"
      className="absolute inset-0 z-20 overflow-hidden bg-slate-950/20 select-none"
    >
      {/* Subtle scenic scrim framing the live Platform Fighter canvas beneath */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 48%, rgba(2,6,23,0.06) 0%, rgba(2,6,23,0.44) 68%, rgba(2,6,23,0.8) 100%)',
        }}
      />

      {/* Live Preview Lineup on Cover (Player LEFT facing RIGHT, Opponent RIGHT facing LEFT) */}
      {view === 'cover' && (
        <div dir="ltr" className="absolute inset-0 pointer-events-none flex items-end justify-between overflow-hidden px-2 sm:px-10">
          {/* Player Hero (LEFT) */}
          <div className="relative mb-[12%] sm:mb-[9%] w-[36vw] sm:w-[27vw] max-w-[330px] flex flex-col items-center">
            <div
              className="absolute bottom-[8%] w-[78%] h-[18%] rounded-full blur-2xl opacity-75"
              style={{ backgroundColor: selectedHero.glowColor }}
            />
            <img
              src={selectedHero.spriteUrl}
              alt={selectedHero.name}
              referrerPolicy="no-referrer"
              className={`relative w-full h-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)] ${
                reduceMotion ? '' : 'gz-arena-hero-stance'
              }`}
              style={{
                transform: `scaleX(${getSpriteFlip(selectedHero, 1)})`,
                filter: `drop-shadow(0 0 16px ${selectedHero.glowColor})`,
              }}
              draggable={false}
            />
            <div className="hidden sm:flex items-center gap-1.5 -mt-2 px-3 py-1 rounded-lg bg-slate-950/85 border border-amber-400/70 shadow-lg">
              <span className="text-xs font-black text-amber-300" dir="rtl">
                {selectedHero.name} · אתה
              </span>
            </div>
          </div>

          {/* Opponent Rival (RIGHT) */}
          <div className="relative mb-[12%] sm:mb-[9%] w-[36vw] sm:w-[27vw] max-w-[330px] flex flex-col items-center">
            <div
              className="absolute bottom-[8%] w-[78%] h-[18%] rounded-full blur-2xl opacity-75"
              style={{ backgroundColor: selectedOpponent.glowColor }}
            />
            <img
              src={selectedOpponent.spriteUrl}
              alt={selectedOpponent.name}
              referrerPolicy="no-referrer"
              className={`relative w-full h-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)] ${
                reduceMotion ? '' : 'gz-arena-rival-stance'
              }`}
              style={{
                transform: `scaleX(${getSpriteFlip(selectedOpponent, -1)})`,
                filter: `drop-shadow(0 0 16px ${selectedOpponent.glowColor})`,
              }}
              draggable={false}
            />
            <div className="hidden sm:flex items-center gap-1.5 -mt-2 px-3 py-1 rounded-lg bg-slate-950/85 border border-rose-400/70 shadow-lg">
              <span className="text-xs font-black text-rose-300" dir="rtl">
                {selectedOpponent.name} · יריב
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Top Utility Bar */}
      <div className="relative z-30 flex items-center justify-between gap-2 p-3.5 sm:p-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-amber-500/55 px-3.5 py-2 text-xs sm:text-sm font-black text-amber-100 shadow-lg active:translate-y-0.5 transition cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4 text-amber-300" />
            <span>חזרה לזירה</span>
          </button>
          {onSwitchMode && (
            <button
              type="button"
              onClick={onSwitchMode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-sky-400/55 px-3.5 py-2 text-xs sm:text-sm font-black text-sky-200 shadow-lg active:translate-y-0.5 transition cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>החלף גרסה</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 rounded-xl bg-slate-950/85 border border-amber-400/35 px-3.5 py-2 text-xs font-black text-amber-200 shadow-lg backdrop-blur-sm tabular-nums">
            <span>{progress.wins} ניצחונות</span>
            <span aria-hidden="true" className="text-amber-500/40">·</span>
            <span>רמה {progress.skillLevel}</span>
            <span aria-hidden="true" className="text-amber-500/40">·</span>
            <span>שיא {progress.bestScore.toLocaleString('he-IL')}</span>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border-2 border-amber-500/45 text-amber-200 shadow-lg active:translate-y-0.5 transition cursor-pointer"
            aria-label={muted ? 'בטל השתקה' : 'השתק צלילים'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* COVER VIEW */}
      {view === 'cover' && (
        <div className="relative z-30 h-[calc(100%-74px)] flex flex-col items-center justify-between pb-5 sm:pb-8 px-4 pointer-events-none">
          <div className="flex flex-col items-center text-center mt-0 sm:mt-1">
            <div className="relative overflow-hidden px-4 py-1">
              <h1
                className="text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-amber-50 via-amber-300 via-55% to-orange-600 leading-[0.98]"
                style={{
                  WebkitTextStroke: '3px rgba(45, 20, 4, 0.96)',
                  filter:
                    'drop-shadow(0 6px 0 rgba(45,20,4,0.96)) drop-shadow(0 16px 28px rgba(0,0,0,0.85))',
                }}
              >
                אלוף הזירה
              </h1>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm font-black text-amber-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              קרבות פלטפורמה · 3 פסילות · נשקים בזירה · זירה: {selectedStage.name}
            </p>
          </div>

          {/* Primary Action Deck */}
          <div className="pointer-events-auto w-full max-w-xl flex flex-col items-center gap-3">
            <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onStartFight(heroId, opponentId, stageId)}
                className="w-full sm:w-auto sm:min-w-[240px] inline-flex items-center justify-center gap-3 px-7 py-3.5 sm:py-4 rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-orange-600 hover:brightness-110 active:translate-y-0.5 text-stone-950 font-black text-2xl sm:text-3xl border-[3px] border-amber-100 shadow-[0_6px_0_#78350F,0_16px_36px_rgba(245,158,11,0.5)] transition cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-7 h-7" />
                <span>התחל קרב</span>
              </button>
              {onOpenOnline && (
                <button
                  type="button"
                  onClick={() => {
                    arenaSound.unlock();
                    onOpenOnline();
                  }}
                  className="w-full sm:w-auto sm:min-w-[210px] inline-flex items-center justify-center gap-2.5 px-6 py-3 sm:py-4 rounded-2xl bg-gradient-to-b from-cyan-200 via-sky-400 to-blue-600 hover:brightness-110 active:translate-y-0.5 text-slate-950 font-black text-xl sm:text-2xl border-[3px] border-cyan-100 shadow-[0_6px_0_#0C4A6E,0_14px_30px_rgba(14,165,233,0.45)] transition cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-6 h-6" />
                  <span>אונליין PvP</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
              <button
                type="button"
                onClick={() => openSelect('stage')}
                className="inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900/92 hover:bg-slate-800 border-2 border-amber-500/55 text-amber-100 font-black text-xs sm:text-sm shadow-lg active:translate-y-0.5 transition cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-amber-300" />
                <span>זירה ולוחמים</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  arenaSound.unlock();
                  setView('instructions');
                }}
                className="inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900/92 hover:bg-slate-800 border-2 border-sky-400/55 text-sky-100 font-black text-xs sm:text-sm shadow-lg active:translate-y-0.5 transition cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 text-sky-300" />
                <span>מקשים והגדרות</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  arenaSound.unlock();
                  setView('achievements');
                }}
                className="inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900/92 hover:bg-slate-800 border-2 border-purple-400/55 text-purple-100 font-black text-xs sm:text-sm shadow-lg active:translate-y-0.5 transition cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                <span>הישגים</span>
              </button>
            </div>

            <div className="w-full rounded-xl bg-slate-950/78 border border-white/12 px-3 py-1.5 text-center text-[11px] font-bold text-slate-200 backdrop-blur-sm">
              <span className="text-amber-300 font-black">{formatKeyCodesLabel(keybindings.moveLeft)}/{formatKeyCodesLabel(keybindings.moveRight)}</span> תנועה
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-emerald-300 font-black">{formatKeyCodesLabel(keybindings.jump)}</span> קפיצה
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-sky-300 font-black">{formatKeyCodesLabel(keybindings.crouch)}</span> התכופפות
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-amber-200 font-black">{formatKeyCodesLabel(keybindings.attack)}</span> התקפה
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-purple-300 font-black">{formatKeyCodesLabel(keybindings.special)}</span> מיוחד
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-cyan-300 font-black">{formatKeyCodesLabel(keybindings.dodge)}</span> דאש
              <span className="mx-1.5 text-slate-500">·</span>
              <span className="text-orange-300 font-black">{formatKeyCodesLabel(keybindings.pickup)}</span> נשק
            </div>
          </div>
        </div>
      )}

      {/* STAGE, HERO & OPPONENT SELECTOR */}
      {view === 'select' && (
        <div className="relative z-30 h-[calc(100%-74px)] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-[3px]">
          <div className="w-full max-w-5xl rounded-3xl bg-slate-900/96 border-2 border-amber-400/65 shadow-2xl p-4 sm:p-5 flex flex-col gap-3.5 max-h-full overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-amber-200 leading-tight">
                  הכנה לקרב פלטפורמה
                </h2>
                <p className="text-xs font-bold text-slate-300 mt-0.5">
                  {selectedHero.name} נגד {selectedOpponent.name} · {selectedStage.name}
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectorTab('stage')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    selectorTab === 'stage'
                      ? 'bg-sky-500 border-sky-200 text-slate-950 shadow'
                      : 'bg-slate-800 border-white/15 text-slate-200 hover:border-sky-300/60'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>בחירת זירה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectorTab('hero')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer whitespace-nowrap ${
                    selectorTab === 'hero'
                      ? 'bg-amber-400 border-amber-100 text-slate-950 shadow'
                      : 'bg-slate-800 border-white/15 text-slate-200 hover:border-amber-300/60'
                  }`}
                >
                  הלוחם שלי (שמאל)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectorTab('opponent')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer whitespace-nowrap ${
                    selectorTab === 'opponent'
                      ? 'bg-rose-500 border-rose-200 text-white shadow'
                      : 'bg-slate-800 border-white/15 text-slate-200 hover:border-rose-300/60'
                  }`}
                >
                  יריב (ימין)
                </button>
                <button
                  type="button"
                  onClick={() => setView('cover')}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs sm:text-sm font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  חזור
                </button>
              </div>
            </div>

            {selectorTab === 'stage' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ARENA_STAGES.map((st) => {
                  const active = st.id === stageId;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        arenaSound.unlock();
                        onSelectStage(st.id);
                      }}
                      className={`group text-right rounded-2xl overflow-hidden border-2 transition cursor-pointer flex flex-col ${
                        active
                          ? 'border-sky-300 bg-sky-950/50 shadow-[0_0_22px_rgba(56,189,248,0.4)] scale-[1.02]'
                          : 'border-white/15 bg-slate-950/85 hover:border-amber-300/60'
                      }`}
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                        <img
                          src={st.bgUrl}
                          alt={st.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          draggable={false}
                        />
                        {active && (
                          <div className="absolute top-2 left-2 w-7 h-7 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center shadow-lg">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="text-sm font-black text-white">{st.name}</div>
                        <div className="text-[11px] font-bold text-slate-400 mt-0.5">{st.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {ARENA_FIGHTERS.map((f) => {
                  const isSelected = selectorTab === 'opponent' ? f.id === opponentId : f.id === heroId;
                  const isOtherRole = selectorTab === 'opponent' ? f.id === heroId : f.id === opponentId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        arenaSound.unlock();
                        if (selectorTab === 'opponent') {
                          onSelectOpponent(f.id);
                        } else {
                          onSelectHero(f.id);
                          if (f.id === opponentId) {
                            const alt = ARENA_FIGHTERS.find((x) => x.id !== f.id);
                            if (alt) onSelectOpponent(alt.id);
                          }
                        }
                      }}
                      className={`group rounded-2xl p-3 flex flex-col items-center text-center border-2 transition cursor-pointer ${
                        isSelected
                          ? selectorTab === 'opponent'
                            ? 'bg-rose-950/55 border-rose-300 shadow-[0_0_20px_rgba(251,113,133,0.4)] scale-[1.02]'
                            : 'bg-amber-950/55 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.4)] scale-[1.02]'
                          : 'bg-slate-950/80 border-white/12 hover:border-amber-300/55'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-[11px] font-bold mb-1 text-slate-300">
                        <span style={{ color: f.accentColor }}>{DIFFICULTY_LABELS[f.difficulty]}</span>
                        {isSelected ? (
                          <CheckCircle2 className="w-4 h-4 text-amber-300" />
                        ) : isOtherRole ? (
                          <span className="text-slate-400">
                            {selectorTab === 'opponent' ? 'שלך' : 'יריב'}
                          </span>
                        ) : null}
                      </div>

                      <div className="h-24 sm:h-28 flex items-end justify-center my-1">
                        <img
                          src={f.spriteUrl}
                          alt={f.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.8)] transition-transform group-hover:scale-105"
                          draggable={false}
                        />
                      </div>

                      <div className="text-sm font-black text-white leading-tight">{f.name}</div>
                      <div className="text-[11px] font-bold text-slate-400 mb-2">
                        {STYLE_LABELS[f.style]}
                      </div>

                      <div className="w-full flex flex-col gap-1 text-[10px] font-bold">
                        <div className="flex items-center gap-1.5">
                          <span className="w-10 text-right text-emerald-300">משקל</span>
                          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-400"
                              style={{ width: `${getStatPercent(f.weight * 100, 130)}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-10 text-right text-amber-300">כוח</span>
                          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${getStatPercent(f.attackPower, 18)}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-10 text-right text-sky-300">מהירות</span>
                          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${getStatPercent(f.speed, 430)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 pt-1.5 w-full border-t border-white/10 text-[10px] font-black text-purple-200 inline-flex items-center justify-center gap-1">
                        <Zap className="w-3 h-3 text-purple-300" />
                        <span className="truncate">{f.specialName}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="text-xs font-bold text-slate-300">
                <span className="text-amber-300 font-black">{selectedHero.name}</span> (שמאל) מול{' '}
                <span className="text-rose-300 font-black">{selectedOpponent.name}</span> (ימין) ·{' '}
                <span className="text-sky-300 font-black">{selectedStage.name}</span>
              </div>
              <button
                type="button"
                onClick={() => onStartFight(heroId, opponentId, stageId)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-2xl bg-gradient-to-b from-amber-200 via-amber-400 to-orange-600 hover:brightness-110 active:translate-y-0.5 text-stone-950 font-black text-xl border-2 border-amber-100 shadow-[0_5px_0_#78350F] transition cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-6 h-6" />
                <span>היכנס לקרב!</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTRUCTIONS & KEYBINDING SETTINGS */}
      {view === 'instructions' && (
        <div className="relative z-30 h-[calc(100%-74px)] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[3px]">
          <div className="w-full max-w-xl rounded-3xl bg-slate-900/96 border-2 border-sky-400/65 p-5 sm:p-6 shadow-2xl max-h-full overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sky-300 font-black text-2xl">
                <HelpCircle className="w-6 h-6" />
                <span>מקשי שליטה והגדרות</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRebindingTarget(null);
                  setView('cover');
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                aria-label="סגור הוראות"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm font-bold text-amber-200 mb-3">
              מטרת המשחק: העיפו את היריב מחוץ לזירה 3 פעמים! לחצו על מקש כדי לשנות אותו בהתאמה אישית (נשמר אוטומטית).
            </p>

            <div className="grid grid-cols-1 gap-1.5">
              {ARENA_KEY_ACTION_LIST.map((item) => {
                const codes = keybindings[item.action];
                const isRebinding0 =
                  rebindingTarget?.action === item.action && rebindingTarget.slotIndex === 0;
                const isRebinding1 =
                  rebindingTarget?.action === item.action && rebindingTarget.slotIndex === 1;
                return (
                  <div
                    key={item.action}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/85 border border-white/10 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black text-slate-100">{item.label}</div>
                      <div className="text-[11px] font-bold text-slate-400 truncate">{item.hint}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.allowSecondary ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRebindingTarget(isRebinding0 ? null : { action: item.action, slotIndex: 0 })
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-black cursor-pointer transition whitespace-nowrap ${
                              isRebinding0
                                ? 'bg-amber-400 border-amber-100 text-slate-950 animate-pulse'
                                : `bg-slate-900 hover:bg-slate-800 ${item.colorClass}`
                            }`}
                          >
                            {isRebinding0 ? 'לחץ מקש...' : formatKeyCode(codes[0] || 'Space')}
                          </button>
                          <span className="text-[10px] font-bold text-slate-400">וגם</span>
                          <button
                            type="button"
                            onClick={() =>
                              setRebindingTarget(isRebinding1 ? null : { action: item.action, slotIndex: 1 })
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-black cursor-pointer transition whitespace-nowrap ${
                              isRebinding1
                                ? 'bg-amber-400 border-amber-100 text-slate-950 animate-pulse'
                                : `bg-slate-900 hover:bg-slate-800 ${item.colorClass}`
                            }`}
                          >
                            {isRebinding1
                              ? 'לחץ מקש...'
                              : formatKeyCode(codes.find((c) => c !== codes[0]) || codes[1] || 'KeyW')}
                          </button>
                        </>
                      ) : item.supportsMouseLeftToggle ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRebindingTarget(isRebinding0 ? null : { action: item.action, slotIndex: 0 })
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-black cursor-pointer transition whitespace-nowrap ${
                              isRebinding0
                                ? 'bg-amber-400 border-amber-100 text-slate-950 animate-pulse'
                                : `bg-slate-900 hover:bg-slate-800 ${item.colorClass}`
                            }`}
                          >
                            {isRebinding0 ? 'לחץ מקש...' : formatKeyboardOnlyLabel(codes) || '—'}
                          </button>
                          <span className="text-[10px] font-bold text-slate-400">וגם</span>
                          <button
                            type="button"
                            onClick={() => {
                              setRebindingTarget(null);
                              onToggleMouseLeft(item.action);
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-black cursor-pointer transition whitespace-nowrap ${
                              isMouseLeftBound(keybindings, item.action)
                                ? 'bg-amber-400/20 border-amber-300 text-amber-200 hover:bg-amber-400/30'
                                : 'bg-slate-900 border-white/15 text-slate-400 hover:text-slate-200'
                            }`}
                            title="הפעל או בטל תקיפה עם מקש שמאלי בעכבר"
                          >
                            קליק שמאלי {isMouseLeftBound(keybindings, item.action) ? '✓' : '✕'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setRebindingTarget(isRebinding0 ? null : { action: item.action, slotIndex: 0 })
                          }
                          className={`px-3 py-1 rounded-lg border text-[11px] font-black cursor-pointer transition whitespace-nowrap ${
                            isRebinding0
                              ? 'bg-amber-400 border-amber-100 text-slate-950 animate-pulse'
                              : `bg-slate-900 hover:bg-slate-800 ${item.colorClass}`
                          }`}
                        >
                          {isRebinding0 ? 'לחץ מקש...' : formatKeyCodesLabel(codes)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRebindingTarget(null);
                    setView('cover');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-sm font-bold text-slate-200 cursor-pointer"
                >
                  חזרה
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRebindingTarget(null);
                    onResetKeybindings();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/35 text-xs font-bold text-amber-200 cursor-pointer"
                >
                  איפוס לברירת מחדל
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRebindingTarget(null);
                  onStartFight(heroId, opponentId, stageId);
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 text-sm font-black border border-amber-100 shadow-lg cursor-pointer"
              >
                התחל קרב עכשיו
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACHIEVEMENTS & LEADERBOARD */}
      {view === 'achievements' && (
        <div className="relative z-30 h-[calc(100%-74px)] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[3px]">
          <div className="w-full max-w-xl rounded-3xl bg-slate-900/96 border-2 border-amber-400/65 p-5 sm:p-6 shadow-2xl max-h-full overflow-y-auto">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-amber-300 font-black text-2xl">
                <Trophy className="w-6 h-6" />
                <span>הישגים ודירוג</span>
              </div>
              <button
                type="button"
                onClick={() => setView('cover')}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                aria-label="סגור הישגים"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 mb-3 text-center">
              <div className="rounded-xl bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] font-bold text-slate-400">ניצחונות</div>
                <div className="text-lg font-black text-emerald-300 tabular-nums">{progress.wins}</div>
              </div>
              <div className="rounded-xl bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] font-bold text-slate-400">קרבות</div>
                <div className="text-lg font-black text-white tabular-nums">{progress.totalMatches}</div>
              </div>
              <div className="rounded-xl bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] font-bold text-slate-400">שיא נק׳</div>
                <div className="text-lg font-black text-amber-300 tabular-nums">
                  {progress.bestScore.toLocaleString('he-IL')}
                </div>
              </div>
              <div className="rounded-xl bg-slate-950/85 border border-white/10 p-2">
                <div className="text-[10px] font-bold text-slate-400">רמה</div>
                <div className="text-lg font-black text-purple-300 tabular-nums">{progress.skillLevel}</div>
              </div>
            </div>

            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setAchievementTab('milestones')}
                className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-black border cursor-pointer ${
                  achievementTab === 'milestones'
                    ? 'bg-amber-400 border-amber-100 text-slate-950'
                    : 'bg-slate-800 border-white/15 text-slate-200'
                }`}
              >
                הישגים ({unlockedCount}/{milestones.length})
              </button>
              <button
                type="button"
                onClick={() => setAchievementTab('leaderboard')}
                className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-black border cursor-pointer ${
                  achievementTab === 'leaderboard'
                    ? 'bg-purple-500 border-purple-200 text-white'
                    : 'bg-slate-800 border-white/15 text-slate-200'
                }`}
              >
                טבלת האלופים
              </button>
            </div>

            {achievementTab === 'milestones' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {milestones.map((m) => {
                  const Icon = m.icon;
                  const unlocked = m.current >= m.target;
                  const pct = Math.min(100, Math.round((m.current / m.target) * 100));
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl p-3 border flex flex-col gap-1.5 ${
                        unlocked
                          ? 'bg-amber-500/15 border-amber-400/60'
                          : 'bg-slate-950/75 border-white/10 opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 ${unlocked ? 'text-amber-300' : 'text-slate-400'}`}
                          />
                          <span
                            className={`text-sm font-black ${
                              unlocked ? 'text-amber-200' : 'text-slate-200'
                            }`}
                          >
                            {m.title}
                          </span>
                        </div>
                        {unlocked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-slate-400">{m.desc}</p>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${unlocked ? 'bg-amber-400' : 'bg-sky-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : leaderboard.length === 0 ? (
              <p className="text-center text-sm text-slate-300 py-8">
                עדיין אין קרבות בטבלה. היו הראשונים לנצח בזירה!
              </p>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
                {leaderboard.map((row, idx) => (
                  <div
                    key={row.uid}
                    className="flex items-center justify-between rounded-xl bg-slate-950/85 border border-white/10 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                              ? 'bg-slate-300 text-slate-950'
                              : idx === 2
                                ? 'bg-orange-600 text-white'
                                : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-white">{row.username}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-black tabular-nums">
                      <span className="text-emerald-300">{row.wins} נצ׳</span>
                      <span className="text-amber-300">
                        {row.bestScore.toLocaleString('he-IL')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
