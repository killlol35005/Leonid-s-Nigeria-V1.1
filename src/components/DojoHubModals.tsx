import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Play,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
  Waves,
  X,
} from 'lucide-react';
import type { CatalogCard } from '../types';
import {
  assignCardJitsuColors,
  BELT_MAP,
  CARD_JITSU_BELTS,
  CARD_JITSU_BOTS,
  CARD_JITSU_COLOR_ORDER,
  CARD_JITSU_COLORS,
  DOJO_ACHIEVEMENTS,
  DOJO_BATTLE_MATS,
  ELEMENT_NAMES_HE,
  fallbackCardColor,
  getBeltForPoints,
  SENSEI_IMAGE_SRC,
  SENSEI_NAME,
  type CardJitsuBeltId,
  type CardJitsuColor,
  type CardJitsuDifficulty,
  type CardJitsuElement,
  type DojoMatPresence,
  type DojoProgressData,
} from '../game/cardJitsu/rules';
import { DOJO_ASSETS } from '../game/cardJitsu/assets';
import { dojoSfx } from '../game/cardJitsu/soundEngine';
import { DojoBeltGraphic } from './CardJitsuBeltVisual';
import { CardJitsuCard, ElementEmblem } from './CardJitsuCard';
import { SenseiDialoguePanel } from './SenseiDialoguePanel';
import {
  DojoCardsBadgeIcon,
  DojoDuelPlayersIcon,
  DojoIconTile,
  DojoTatamiMatIcon,
  DojoTrainingBotIcon,
  DojoWoodButton,
  DojoWoodModalShell,
  type DojoTriggerClose,
} from './DojoWoodTheme';

/* 1. Sensei Dialogue Modal (Club Penguin Dojo Style) */
export const SenseiDialogueModal: React.FC<{
  dojoProgress: DojoProgressData;
  onClose: () => void;
  onStartTutorial: () => void;
  onOpenModes: () => void;
  onOpenCollection?: () => void;
  onOpenBelts: () => void;
  onChallengeSensei: () => void;
}> = ({
  dojoProgress,
  onClose,
  onStartTutorial,
  onOpenModes,
  onOpenBelts,
  onChallengeSensei,
}) => (
  <SenseiDialoguePanel
    dojoProgress={dojoProgress}
    onClose={onClose}
    onStartTutorial={onStartTutorial}
    onOpenModes={onOpenModes}
    onOpenBelts={onOpenBelts}
    onChallengeSensei={onChallengeSensei}
  />
);

/* 2. Game Mode Menu Modal (Club Penguin Dojo Wooden Board) */
export const DojoGameModeModal: React.FC<{
  dojoProgress: DojoProgressData;
  mats: DojoMatPresence[];
  inQueue: boolean;
  queueCount: number;
  onClose: () => void;
  onStartPractice: (difficulty: CardJitsuDifficulty) => void;
  onJoinQueue: () => void;
  onLeaveQueue: () => void;
  onJoinMat: (matId: 'mat_1' | 'mat_2' | 'mat_3') => void;
  onChallengeSensei: () => void;
}> = ({
  dojoProgress,
  mats,
  inQueue,
  queueCount,
  onClose,
  onStartPractice,
  onJoinQueue,
  onLeaveQueue,
  onJoinMat,
  onChallengeSensei,
}) => {
  const [difficulty, setDifficulty] = useState<CardJitsuDifficulty>('medium');
  const isBlackBelt = dojoProgress.beltId === 'black';
  const closeRef = useRef<DojoTriggerClose | null>(null);

  const runAfterClose = (fn: () => void) => {
    if (closeRef.current) {
      closeRef.current(fn);
    } else {
      onClose();
      fn();
    }
  };

  return (
    <DojoWoodModalShell
      title="תפריט קרבות Card-Jitsu"
      subtitle="בחר מצב משחק: מול שחקנים אמיתיים, מול יריב מחשב או מול סנסיי"
      icon={<DojoCardsBadgeIcon />}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      onCloseRef={closeRef}
    >
      <div className="space-y-4 sm:space-y-5">
        {/* Top Row: Two Illustrated Battle Mode Boards */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Real Multiplayer Queue */}
          <div
            className="flex flex-col justify-between rounded-xl border-[3px] border-[#2A1E15] bg-gradient-to-b from-[#F5FAFD] to-[#E2EFF7] p-4 shadow-[0_4px_0_rgba(42,30,21,0.22)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <DojoIconTile tone="sky" active>
                  <DojoDuelPlayersIcon />
                </DojoIconTile>
                <div>
                  <h3 className="font-display text-lg text-[#1A3950] leading-tight">
                    קרב מול שחקן אמיתי
                  </h3>
                  <div className="mt-0.5 font-num text-xs font-bold text-[#9A5A12] tabular-nums">
                    +5 נק׳ חגורה לניצחון · בתור: {queueCount}
                  </div>
                </div>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[#2D4557]">
                מצא יריב אונליין בזמן אמת דרך תור המשחקים או הצטרף לאחת המחצלות בדוג׳ו.
              </p>
            </div>

            <DojoWoodButton
              type="button"
              variant={inQueue ? 'crimson' : 'sky'}
              onClick={() => {
                dojoSfx.cardSelect();
                if (inQueue) {
                  onLeaveQueue();
                } else {
                  runAfterClose(onJoinQueue);
                }
              }}
              className="mt-4 w-full"
            >
              {inQueue ? 'בטל חיפוש יריב' : 'חפש יריב אונליין'}
            </DojoWoodButton>
          </div>

          {/* Practice vs Bot */}
          <div
            className="flex flex-col justify-between rounded-xl border-[3px] border-[#2A1E15] bg-gradient-to-b from-[#F3FAF4] to-[#DEEEE2] p-4 shadow-[0_4px_0_rgba(42,30,21,0.22)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <DojoIconTile tone="jade" active>
                    <DojoTrainingBotIcon />
                  </DojoIconTile>
                  <div>
                    <h3 className="font-display text-lg text-[#1D4028] leading-tight">
                      אימון מול מחשב
                    </h3>
                    <div className="mt-0.5 text-[11.5px] font-bold text-[#3D6A49]">
                      יריב מחשב
                    </div>
                  </div>
                </div>
              </div>

              {/* Wooden Difficulty Selector Tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border-2 border-[#2A1E15]/35 bg-[#CFE0D3]/80 p-1">
                {(['easy', 'medium', 'hard'] as CardJitsuDifficulty[]).map((d) => {
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        dojoSfx.cardSelect();
                        setDifficulty(d);
                      }}
                      className={`cursor-pointer rounded-md py-1.5 text-xs font-bold transition-all duration-150 ${
                        active
                          ? 'border-2 border-[#24160C] bg-gradient-to-b from-[#F7CE66] to-[#DC952A] text-[#24160C] shadow-[0_2px_0_#24160C]'
                          : 'border-2 border-transparent text-[#2B4734] hover:bg-white/45'
                      }`}
                    >
                      {d === 'easy' ? 'קל' : d === 'medium' ? 'בינוני' : 'קשה'}
                    </button>
                  );
                })}
              </div>

              <p className="text-[12px] font-bold text-[#2F4F39]">
                יריב: {CARD_JITSU_BOTS[difficulty].name} · +{CARD_JITSU_BOTS[difficulty].beltPointsWin} נק׳ חגורה לניצחון
              </p>
            </div>

            <DojoWoodButton
              type="button"
              variant="jade"
              onClick={() => {
                dojoSfx.cardSelect();
                runAfterClose(() => onStartPractice(difficulty));
              }}
              className="mt-4 w-full"
            >
              <Play className="h-4 w-4 fill-current" />
              התחל אימון
            </DojoWoodButton>
          </div>
        </div>

        {/* Middle Section: 3 Live Tatami Battle Mats on Carved Floor Shelf */}
        <div
          className="rounded-xl border-[3px] border-[#2A1E15] p-3.5 sm:p-4 shadow-[inset_0_3px_8px_rgba(38,24,12,0.22)]"
          style={{
            background: 'linear-gradient(180deg, #9A714F 0%, #7C5637 100%)',
          }}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base text-[#FFF3D6] drop-shadow-[0_1px_0_#1C130C]">
              מחצלות קרב פעילות בדוג׳ו
            </h3>
            <span className="text-[11px] font-bold text-[#F3DCB1]">
              לחץ על מחצלת כדי להצטרף
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {DOJO_BATTLE_MATS.map((m) => {
              const p = mats.find((x) => x.matId === m.id);
              const busy = Boolean(p?.waitingUid);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    dojoSfx.cardSelect();
                    runAfterClose(() => onJoinMat(m.id));
                  }}
                  className={`group flex cursor-pointer flex-col items-center gap-1 rounded-lg border-[2.5px] border-[#231912] px-3 py-2.5 text-center transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-300 ${
                    busy
                      ? 'bg-gradient-to-b from-[#FAE4DF] to-[#ECC4BC] shadow-[0_3px_0_#231912]'
                      : 'bg-gradient-to-b from-[#FAF5E6] to-[#E6DCC0] shadow-[0_3px_0_#231912] hover:from-[#FFFBF0]'
                  }`}
                >
                  <DojoTatamiMatIcon occupied={busy} />
                  <span className="text-xs sm:text-[13px] font-bold text-[#231912]">
                    {m.label}
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      busy ? 'text-[#8F2A22]' : 'text-[#28663B]'
                    }`}
                  >
                    {busy ? `ממתין: ${p?.waitingUsername}` : 'פנויה — הצטרף'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Section: Master Challenge Plaque */}
        <button
          type="button"
          onClick={() => {
            if (!isBlackBelt) return;
            dojoSfx.cardSelect();
            runAfterClose(onChallengeSensei);
          }}
          disabled={!isBlackBelt}
          aria-disabled={!isBlackBelt}
          className={`group flex w-full items-center justify-between gap-3 rounded-xl border-[3px] p-3.5 sm:p-4 text-right transition-all duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-300 ${
            isBlackBelt
              ? 'cursor-pointer border-[#24160C] bg-gradient-to-l from-[#54341F] via-[#6D4424] to-[#4A2C19] text-[#FFF3D4] shadow-[0_4px_0_#1D120A] hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0.5'
              : 'cursor-not-allowed border-[#5D5247] bg-gradient-to-l from-[#DBD4C5] to-[#CDC5B4] text-[#4E463D] shadow-[inset_0_2px_4px_rgba(40,30,20,0.12)]'
          }`}
        >
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div
              className={`relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-end justify-center overflow-hidden rounded-full border-[2.5px] ${
                isBlackBelt
                  ? 'border-[#F0C155] bg-gradient-to-b from-[#FFF3D4] to-[#D6B47B]'
                  : 'border-[#5D5247] bg-[#CBC3B4] grayscale-[0.45]'
              }`}
            >
              <img
                src={SENSEI_IMAGE_SRC}
                alt={SENSEI_NAME}
                referrerPolicy="no-referrer"
                className="h-[108%] w-auto object-contain translate-y-[4%]"
              />
            </div>
            <div className="min-w-0">
              <div
                className={`font-display text-sm sm:text-lg leading-tight ${
                  isBlackBelt ? 'text-[#FCD77A]' : 'text-[#433B33]'
                }`}
              >
                אתגר המאסטר: {SENSEI_NAME}
              </div>
              <div
                className={`mt-1 text-xs sm:text-[13px] font-medium ${
                  isBlackBelt ? 'text-[#F7E6C4]' : 'text-[#5E554B]'
                }`}
              >
                {isBlackBelt
                  ? dojoProgress.isNinja
                    ? 'ניצחת את סנסיי! אפשר לאתגר שוב בכל עת.'
                    : 'נפתח! נצח את סנסיי וזכה במסכת הנינג׳ה השחורה!'
                  : 'נפתח בהגעה לחגורה השחורה (88 ניצ׳ / 440 נק׳ חגורה)'}
              </div>
            </div>
          </div>

          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 ${
              isBlackBelt
                ? 'border-[#F0C155] bg-[#3E2414] text-[#FCD77A]'
                : 'border-[#6E6358] bg-[#BEB5A4] text-[#4E463D]'
            }`}
          >
            {isBlackBelt ? (
              <Crown className="h-6 w-6 transition-transform duration-150 group-hover:scale-110" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </span>
        </button>
      </div>
    </DojoWoodModalShell>
  );
};

/* 3. Waiting for Opponent Overlay */
export const DojoWaitingOverlay: React.FC<{
  label: string;
  onCancel: () => void;
}> = ({ label, onCancel }) => {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      dir="rtl"
      className="fixed bottom-20 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-3 rounded-2xl border-2 border-amber-400/80 bg-slate-950/90 px-4 py-2.5 text-amber-50 shadow-2xl backdrop-blur-md"
    >
      <div className="h-3.5 w-3.5 animate-ping rounded-full bg-amber-400" />
      <div className="text-xs sm:text-sm font-bold">
        {label} <span className="text-amber-300 tabular-nums">({elapsed}s)</span>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-black text-white transition hover:bg-rose-500"
      >
        ביטול
      </button>
    </div>
  );
};

/* 4. Sensei Challenge Intro Splash */
export const SenseiChallengeIntroModal: React.FC<{
  attempts: number;
  onStartFight: () => void;
  onCancel: () => void;
}> = ({ attempts, onStartFight, onCancel }) => {
  useEffect(() => {
    dojoSfx.senseiGreet();
  }, []);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[92] flex items-center justify-center overflow-hidden bg-slate-950 p-4"
    >
      <img
        src={DOJO_ASSETS.senseiArena}
        alt="זירת סנסיי"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-slate-950/70" />
      <div className="relative z-10 flex max-w-lg flex-col items-center text-center text-amber-50">
        <img
          src={SENSEI_IMAGE_SRC}
          alt={SENSEI_NAME}
          referrerPolicy="no-referrer"
          className="h-52 w-52 sm:h-64 sm:w-64 object-contain drop-shadow-[0_18px_36px_rgba(245,158,11,0.45)]"
        />
        <span className="mt-2 text-xs font-black tracking-widest text-amber-400">
          אתגר הנינג׳ה האחרון
        </span>
        <h2 className="mt-1 text-3xl sm:text-4xl font-black text-white drop-shadow-lg">
          {SENSEI_NAME}
        </h2>
        <p className="mt-3 text-sm sm:text-base text-amber-100/90">
          {attempts === 0
            ? 'הוכח את שליטתך ביסודות! נצח אותי ותזכה בתואר נינג׳ה ובמסכת הנינג׳ה השחורה.'
            : `ניסיון מספר ${attempts + 1}! בכל קרב את/ה לומד את סגנוני — אל תוותר!`}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onStartFight}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-7 py-3 text-base font-black text-slate-950 shadow-2xl transition hover:scale-105"
          >
            <Swords className="h-5 w-5" />
            התחל דו-קרב!
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-2xl border border-amber-300/40 bg-slate-900/80 px-5 py-3 text-sm font-bold text-amber-100 transition hover:bg-slate-800"
          >
            חזור
          </button>
        </div>
      </div>
    </div>
  );
};

/* 5. Belt Promotion Ceremony Modal */
export const BeltPromotionCeremonyModal: React.FC<{
  previousBeltId: CardJitsuBeltId;
  newBeltId: CardJitsuBeltId;
  onClose: () => void;
}> = ({ previousBeltId, newBeltId, onClose }) => {
  const newBelt = BELT_MAP[newBeltId] || BELT_MAP.white;

  useEffect(() => {
    dojoSfx.beltUp();
  }, []);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#2b1810] to-[#0f172a] p-7 text-center text-amber-50 shadow-2xl">
        <div className="text-xs font-black tracking-widest text-amber-300">
          טקס עליית חגורה!
        </div>
        <h2 className="mt-1 text-3xl font-black text-white">מזל טוב!</h2>
        <p className="mt-1 text-sm text-amber-100/90">
          התקדמת מ{BELT_MAP[previousBeltId]?.label || 'חניך'} אל:
        </p>
        <div className="my-6 flex flex-col items-center gap-3">
          <div className="animate-bounce">
            <DojoBeltGraphic beltId={newBeltId} size="lg" />
          </div>
          <div className="text-2xl font-black text-amber-300">{newBelt.label}</div>
          <p className="text-xs text-amber-100/80">{newBelt.description}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 py-3 text-base font-black text-slate-950 shadow-xl transition hover:brightness-110"
        >
          המשך בדרך הנינג׳ה
        </button>
      </div>
    </div>
  );
};

/* 6. Ninja Graduation Ceremony Modal */
export const NinjaGraduationModal: React.FC<{
  onEquipMask: () => void;
  onClose: () => void;
}> = ({ onEquipMask, onClose }) => {
  useEffect(() => {
    dojoSfx.ninjaAward();
  }, []);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[96] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-slate-900 via-[#1f1235] to-slate-950 p-7 text-center text-amber-50 shadow-[0_0_60px_rgba(245,158,11,0.35)]">
        <img
          src={DOJO_ASSETS.ninjaEmblem}
          alt="סמל הנינג׳ה"
          referrerPolicy="no-referrer"
          className="mx-auto h-36 w-36 rounded-2xl border-2 border-amber-400 object-cover shadow-2xl"
        />
        <div className="mt-4 text-xs font-black tracking-widest text-amber-300">
          הפכת לנינג׳ה אמיתי!
        </div>
        <h2 className="mt-1 text-3xl font-black text-white">ניצחון על סנסיי!</h2>
        <p className="mt-2 text-sm text-amber-100/90">
          הוכחת שליטה מושלמת באש, מים ושלג. קיבלת את{' '}
          <strong className="text-amber-300">מסכת הנינג׳ה השחורה</strong> הבלעדית!
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onEquipMask}
            className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 py-3 text-base font-black text-slate-950 shadow-xl transition hover:brightness-110"
          >
            ענוד את מסכת הנינג׳ה עכשיו!
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl border border-amber-300/35 bg-white/5 py-2.5 text-sm font-bold text-amber-100 hover:bg-white/10"
          >
            חזרה לדוג׳ו
          </button>
        </div>
      </div>
    </div>
  );
};

/* 7. Belt Progression & Achievements Modal (Club Penguin Dojo Display Hall) */
export const BeltProgressionModal: React.FC<{
  dojoProgress: DojoProgressData;
  onClose: () => void;
}> = ({ dojoProgress, onClose }) => {
  const achSet = new Set(dojoProgress.achievements);
  const beltInfo = getBeltForPoints(dojoProgress.beltPoints);
  const unlockedAchCount = DOJO_ACHIEVEMENTS.filter((a) => achSet.has(a.id)).length;

  return (
    <DojoWoodModalShell
      title="חגורות והישגים"
      subtitle="חגורות והתקדמות נינג׳ה באולם הדוג׳ו"
      icon={
        <Award className="h-6 w-6 text-[#FCE08D] drop-shadow-[0_1px_0_#1C130C]" />
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Hero Current Belt Display Shelf + 4 Carved Stats */}
        <div className="rounded-xl border-[3px] border-[#2A1E15] bg-gradient-to-b from-[#FFFDF6] to-[#EDE2C7] p-4 sm:p-5 shadow-[0_4px_0_rgba(42,30,21,0.2)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#2A1E15] bg-gradient-to-b from-[#7E5739] to-[#5B3D26] shadow-inner"
              >
                <motion.div
                  initial={{ y: 0 }}
                  animate={{ y: [-2, 2, -2] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <DojoBeltGraphic
                    beltId={beltInfo.current.id}
                    size="sm"
                    isNinja={dojoProgress.isNinja}
                  />
                </motion.div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#7A5B3E]">החגורה הנוכחית שלך</div>
                <div className="font-display text-xl sm:text-2xl text-[#26180F] leading-tight">
                  {dojoProgress.isNinja ? 'נינג׳ה מאסטר' : beltInfo.current.label}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[#6C4B2C] tabular-nums">
                  {beltInfo.next
                    ? `${beltInfo.pointsInTier} / ${beltInfo.pointsNeededForTier} נק׳ עד ${beltInfo.next.label}`
                    : 'הגעת לפסגת החגורות!'}
                </div>
              </div>
            </div>

            <div className="w-full sm:w-44 shrink-0 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#5C4128] tabular-nums">
                <span>התקדמות לחגורה הבאה</span>
                <span>{beltInfo.progressPct}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full border-[2.5px] border-[#2A1E15] bg-[#D1C4A8] shadow-inner">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${beltInfo.progressPct}%`,
                    background:
                      beltInfo.current.id === 'black'
                        ? 'linear-gradient(90deg, #C7841C, #F6CB5B)'
                        : `linear-gradient(90deg, ${beltInfo.next?.colorHex || beltInfo.current.colorHex}, ${
                            beltInfo.next?.accentHex || beltInfo.current.accentHex
                          })`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4 Carved Wooden Stat Plaques */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: 'ניצ׳ דוג׳ו', value: dojoProgress.dojoWins, accent: '#2A1E15' },
              { label: 'ניצ׳ אימון', value: dojoProgress.practiceWins, accent: '#2D6B40' },
              { label: 'רצף שיא', value: dojoProgress.bestStreak, accent: '#9B4C18' },
              { label: 'נק׳ חגורה', value: dojoProgress.beltPoints, accent: '#A87010' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col items-center rounded-lg border-2 border-[#2A1E15]/45 bg-[#F4ECD8] py-2 px-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]"
              >
                <span className="text-[11px] font-bold text-[#6B533C]">{stat.label}</span>
                <span
                  className="font-num text-xl font-black leading-tight tabular-nums"
                  style={{ color: stat.accent }}
                >
                  {stat.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 9 Belts Displayed on a Carved Cedar Dojo Wall Rack */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base sm:text-lg text-[#5A3214]">
              סולם החגורות
            </h3>
            <span className="text-xs font-bold text-[#6D533B] tabular-nums">
              הושגו: {CARD_JITSU_BELTS.filter((b) => b.order > 0 && beltInfo.current.order >= b.order).length} / 9
            </span>
          </div>

          <div
            className="grid grid-cols-3 gap-2.5 sm:gap-3 rounded-xl border-[3px] border-[#24160C] p-3 sm:p-4 shadow-[inset_0_4px_10px_rgba(20,12,6,0.48)]"
            style={{
              background: 'linear-gradient(180deg, #7E5638 0%, #5B3B24 100%)',
            }}
          >
            {CARD_JITSU_BELTS.filter((b) => b.order > 0).map((b) => {
              const unlocked = beltInfo.current.order >= b.order;
              const isCurrent = beltInfo.current.id === b.id;
              return (
                <div
                  key={b.id}
                  className={`relative flex flex-col items-center gap-1 rounded-lg border-[2.5px] px-2 py-2.5 text-center transition-transform duration-150 hover:-translate-y-0.5 ${
                    isCurrent
                      ? 'border-[#F2C353] bg-gradient-to-b from-[#FFF9E3] to-[#F3DEA3] shadow-[0_3px_0_#24160C]'
                      : unlocked
                        ? 'border-[#2A1E15] bg-gradient-to-b from-[#FAF5E8] to-[#EAE0C8] shadow-[0_3px_0_#24160C]'
                        : 'border-[#3C2B1E] bg-[#CFC5B1]/85 opacity-80'
                  }`}
                >
                  {isCurrent && (
                    <span className="text-[10px] font-black text-[#8A510E]">
                      דרגה נוכחית
                    </span>
                  )}
                  <div className={unlocked ? '' : 'grayscale-[0.55] opacity-75'}>
                    <DojoBeltGraphic beltId={b.id} size="xs" />
                  </div>
                  <div className="text-xs font-bold text-[#24180F]">{b.label}</div>
                  <div className="font-num text-[10px] font-bold text-[#6A5138] tabular-nums">
                    {b.requiredWins} ניצ׳ ({b.requiredPoints} נק׳)
                  </div>
                  {!unlocked && (
                    <Lock
                      className="absolute top-1.5 left-1.5 h-3.5 w-3.5 text-[#5A5045]"
                      aria-hidden="true"
                    />
                  )}
                  {unlocked && !isCurrent && (
                    <CheckCircle2
                      className="absolute top-1.5 left-1.5 h-3.5 w-3.5 text-[#2E7D47]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Achievements Displayed as Hanging Japanese Wooden Ema Plaques */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base sm:text-lg text-[#5A3214]">
              הישגי דוג׳ו
            </h3>
            <span className="text-xs font-bold text-[#6D533B] tabular-nums">
              נפתחו: {unlockedAchCount} / {DOJO_ACHIEVEMENTS.length}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {DOJO_ACHIEVEMENTS.map((a) => {
              const done = achSet.has(a.id);
              return (
                <div
                  key={a.id}
                  className={`flex items-center gap-3 rounded-xl border-[2.5px] p-3 transition-transform duration-150 hover:-translate-y-0.5 ${
                    done
                      ? 'border-[#255C36] bg-gradient-to-l from-[#E8F6EC] to-[#FFFDF7] shadow-[0_3px_0_rgba(37,92,54,0.28)]'
                      : 'border-[#4D3D2F]/55 bg-[#E6DFCE]/90 opacity-85'
                  }`}
                >
                  <DojoIconTile
                    size="sm"
                    tone={done ? 'jade' : 'muted'}
                    active={done}
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-[#1F6A38]" />
                    ) : a.icon === 'flame' ? (
                      <Flame className="h-5 w-5 text-[#B45309]" />
                    ) : a.icon === 'water' ? (
                      <Waves className="h-5 w-5 text-[#0369A1]" />
                    ) : a.icon === 'snow' ? (
                      <Snowflake className="h-5 w-5 text-[#0E7490]" />
                    ) : a.icon === 'crown' ? (
                      <Crown className="h-5 w-5 text-[#A16207]" />
                    ) : a.icon === 'ninja' ? (
                      <Shield className="h-5 w-5 text-[#6D28D9]" />
                    ) : (
                      <Trophy className="h-5 w-5 text-[#92400E]" />
                    )}
                  </DojoIconTile>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs sm:text-[13px] font-bold ${
                        done ? 'text-[#184124]' : 'text-[#3F342A]'
                      }`}
                    >
                      {a.title}
                    </div>
                    <div
                      className={`text-[11px] sm:text-xs leading-snug ${
                        done ? 'text-[#2D5E3C]' : 'text-[#6A5A4A]'
                      }`}
                    >
                      {a.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </DojoWoodModalShell>
  );
};

/* 8. Card-Jitsu Deck / Collection Viewer Modal */
export const CardJitsuDeckViewerModal: React.FC<{
  catalogCards: CatalogCard[];
  ownedCounts: Record<string, { count: number } | number>;
  onClose: () => void;
}> = ({ catalogCards, ownedCounts, onClose }) => {
  const [elFilter, setElFilter] = useState<'all' | CardJitsuElement>('all');
  const [colorFilter, setColorFilter] = useState<'all' | CardJitsuColor>('all');

  const activeCards = useMemo(
    () => catalogCards.filter((c) => c.active !== false),
    [catalogCards],
  );
  const colorMap = useMemo(() => assignCardJitsuColors(activeCards), [activeCards]);

  const filtered = useMemo(() => {
    return activeCards.filter((c) => {
      if (elFilter !== 'all' && c.element !== elFilter) return false;
      const col = colorMap.get(c.id) || fallbackCardColor(c.id);
      if (colorFilter !== 'all' && col !== colorFilter) return false;
      return true;
    });
  }, [activeCards, elFilter, colorFilter, colorMap]);

  const getCount = (cardId: string) => {
    const entry = ownedCounts[cardId];
    if (!entry) return 0;
    return typeof entry === 'number' ? entry : Number(entry.count || 0);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-gradient-to-b from-[#2b1810] to-[#160d08] text-amber-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-300/20 px-5 py-3.5">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-amber-200">
              חפיסת Card-Jitsu ({activeCards.length} קלפי המשחק)
            </h2>
            <p className="text-xs text-amber-200/75">
              כל הקלפים המקוריים מהאוסף והניהול, עם צבע היסוד שלהם לקרבות
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-amber-200 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-300/15 bg-black/25 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setElFilter('all')}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              elFilter === 'all' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-amber-100'
            }`}
          >
            כל היסודות
          </button>
          {(['fire', 'water', 'snow'] as CardJitsuElement[]).map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setElFilter(el)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                elFilter === el ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-amber-100'
              }`}
            >
              <ElementEmblem element={el} className="h-3.5 w-3.5" />
              {ELEMENT_NAMES_HE[el]}
            </button>
          ))}
          <div className="h-5 w-px bg-amber-300/25 mx-1" />
          <button
            type="button"
            onClick={() => setColorFilter('all')}
            className={`rounded-lg px-2 py-1 text-xs font-bold ${
              colorFilter === 'all' ? 'bg-amber-200 text-slate-950' : 'bg-white/10 text-amber-100'
            }`}
          >
            כל הצבעים
          </button>
          {CARD_JITSU_COLOR_ORDER.map((cId) => {
            const cm = CARD_JITSU_COLORS[cId];
            return (
              <button
                key={cId}
                type="button"
                onClick={() => setColorFilter(cId)}
                className={`h-6 w-6 rounded-full border-2 transition ${
                  colorFilter === cId ? 'scale-110 border-white ring-2 ring-amber-300' : 'border-white/40'
                }`}
                style={{ backgroundColor: cm.hex }}
                title={cm.label}
                aria-label={cm.label}
              />
            );
          })}
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-amber-200/75">
              אין קלפים התואמים לסינון זה.
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-4">
              {filtered.map((card) => {
                const count = getCount(card.id);
                const col = colorMap.get(card.id) || fallbackCardColor(card.id);
                return (
                  <div key={card.id} className="flex flex-col items-center gap-1">
                    <CardJitsuCard
                      id={card.id}
                      name={card.name}
                      imageUrl={card.imageUrl}
                      element={card.element}
                      power={card.power}
                      color={col}
                      rarity={card.rarity}
                      size="md"
                      disabled={count === 0}
                    />
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CARD_JITSU_COLORS[col].hex }}
                      />
                      <span className="text-amber-100">{CARD_JITSU_COLORS[col].label}</span>
                      <span className="text-amber-300/80 tabular-nums">
                        {count > 0 ? `×${count}` : 'טרם נאסף'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SparklesIcon = Sparkles;
