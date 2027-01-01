import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Snowflake,
  Waves,
} from 'lucide-react';
import type { CatalogCard } from '../types';
import {
  assignCardJitsuColors,
  CARD_JITSU_BELTS,
  ELEMENT_BEATS_MAP,
  ELEMENT_NAMES_HE,
  fallbackCardColor,
  SENSEI_IMAGE_SRC,
  SENSEI_NAME,
  type CardJitsuElement,
} from '../game/cardJitsu/rules';
import { dojoSfx } from '../game/cardJitsu/soundEngine';
import { CardJitsuCard, ElementEmblem } from './CardJitsuCard';
import { DojoBeltGraphic } from './CardJitsuBeltVisual';
import {
  DojoScrollIcon,
  DojoWoodButton,
  DojoWoodModalShell,
  type DojoTriggerClose,
} from './DojoWoodTheme';

interface CardJitsuTutorialModalProps {
  catalogCards: CatalogCard[];
  onComplete: () => void;
  onSkip: () => void;
}

const TOTAL_STEPS = 6;

const STEP_LABELS = [
  'היכרות',
  'הקלפים',
  'היסודות',
  'ניצחון',
  'אימון',
  'חגורות',
];

export const CardJitsuTutorialModal: React.FC<CardJitsuTutorialModalProps> = ({
  catalogCards,
  onComplete,
  onSkip,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [quizAnswer, setQuizAnswer] = useState<CardJitsuElement | null>(null);
  const [practicePicked, setPracticePicked] = useState<CardJitsuElement | null>(null);
  const closeRef = useRef<DojoTriggerClose | null>(null);

  const colorMap = useMemo(() => assignCardJitsuColors(catalogCards), [catalogCards]);

  const sampleCards = useMemo(() => {
    const active = catalogCards.filter((c) => c.active !== false);
    const fire = active.find((c) => c.element === 'fire');
    const water = active.find((c) => c.element === 'water');
    const snow = active.find((c) => c.element === 'snow');
    const list = [fire, water, snow].filter((c): c is CatalogCard => Boolean(c));
    return list.length > 0 ? list : active.slice(0, 3);
  }, [catalogCards]);

  const next = () => {
    dojoSfx.screenTransition();
    if (step + 1 >= TOTAL_STEPS) {
      if (closeRef.current) closeRef.current(onComplete, { replaceOnDone: true });
      else onComplete();
    } else {
      setDirection(1);
      setStep((s) => s + 1);
    }
  };

  const prev = () => {
    if (step === 0) return;
    dojoSfx.screenTransition();
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSkip = () => {
    dojoSfx.screenTransition();
    if (closeRef.current) closeRef.current(onSkip, { replaceOnDone: true });
    else onSkip();
  };

  const quizCorrect = quizAnswer === 'water'; // Question asks: what beats Fire?
  const practiceBeats = practicePicked ? ELEMENT_BEATS_MAP[practicePicked] === 'snow' : false; // Sensei plays Snow

  const slideOffset = prefersReducedMotion ? 0 : 28 * direction;

  return (
    <DojoWoodModalShell
      title="הדרכת הדוג׳ו"
      subtitle={`מגילת האימונים של סנסיי · שלב ${step + 1} מתוך ${TOTAL_STEPS}`}
      icon={<DojoScrollIcon light />}
      maxWidthClass="max-w-3xl"
      zIndexClass="z-[90]"
      onClose={onSkip}
      onCloseRef={closeRef}
      headerRight={
        <DojoWoodButton
          type="button"
          variant="parchment"
          onClick={handleSkip}
          className="!px-3 !py-1.5 !text-xs"
        >
          דלג על ההדרכה
        </DojoWoodButton>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <DojoWoodButton
            type="button"
            variant="parchment"
            onClick={prev}
            disabled={step === 0}
          >
            <ArrowRight className="h-4 w-4" />
            הקודם
          </DojoWoodButton>

          <span className="hidden sm:inline font-num text-xs font-bold text-[#5E452F] tabular-nums">
            {step + 1} / {TOTAL_STEPS}
          </span>

          <DojoWoodButton type="button" variant="amber" onClick={next}>
            {step + 1 === TOTAL_STEPS ? 'בוא נתחיל בדוג׳ו!' : 'הבא'}
            <ArrowLeft className="h-4 w-4" />
          </DojoWoodButton>
        </div>
      }
    >
      {/* Illustrated Dojo Scroll Progress Track (6 wooden seals) */}
      <div className="mb-5 rounded-xl border-2 border-[#3A281A]/35 bg-[#E6D9BE]/85 px-3 py-2.5 shadow-inner">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          {STEP_LABELS.map((label, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <React.Fragment key={label}>
                <button
                  type="button"
                  onClick={() => {
                    if (i === step) return;
                    dojoSfx.cardSelect();
                    setDirection(i > step ? 1 : -1);
                    setStep(i);
                  }}
                  className="group flex flex-col items-center gap-1 focus-visible:outline-none"
                  aria-current={active ? 'step' : undefined}
                >
                  <span
                    className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 font-num text-xs font-black transition-all duration-200 ${
                      active
                        ? 'scale-110 border-[#24160C] bg-gradient-to-b from-[#F9D06B] to-[#DE9224] text-[#24160C] shadow-[0_2px_0_#24160C]'
                        : done
                          ? 'border-[#1E3B27] bg-gradient-to-b from-[#6CC185] to-[#419159] text-[#FFFDF7]'
                          : 'border-[#594432]/50 bg-[#F3ECDC] text-[#6B5744] group-hover:border-[#2A1E15]'
                    }`}
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  <span
                    className={`hidden sm:block text-[11px] font-bold leading-none ${
                      active ? 'text-[#24160C]' : 'text-[#6A533D]'
                    }`}
                  >
                    {label}
                  </span>
                </button>
                {i < STEP_LABELS.length - 1 && (
                  <div
                    className="h-1 flex-1 rounded-full border border-[#2B1E14]/25 transition-colors duration-300"
                    style={{
                      background:
                        i < step
                          ? 'linear-gradient(90deg, #4B9C63, #74C88D)'
                          : '#D1C4A7',
                    }}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Animated Page Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: slideOffset }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -slideOffset * 0.6 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {step === 0 && (
            <div className="flex flex-col items-center gap-5 py-2 text-center sm:flex-row sm:text-right sm:gap-7">
              <div className="relative shrink-0 flex flex-col items-center">
                <div
                  className="relative flex h-44 w-44 sm:h-48 sm:w-48 items-end justify-center overflow-hidden rounded-full border-[3.5px] border-[#261910] shadow-[0_8px_18px_rgba(32,20,10,0.3)]"
                  style={{
                    background: 'radial-gradient(circle at 50% 35%, #FFF8E5 0%, #DFCCA3 100%)',
                  }}
                >
                  <img
                    src={SENSEI_IMAGE_SRC}
                    alt={SENSEI_NAME}
                    referrerPolicy="no-referrer"
                    className="h-[108%] w-auto object-contain translate-y-[4%]"
                  />
                </div>
                <span className="mt-2 rounded-md border-2 border-[#261910] bg-[#EFE4C7] px-3 py-0.5 text-xs font-bold text-[#2A1B11] shadow-sm">
                  {SENSEI_NAME}
                </span>
              </div>

              <div
                className="relative flex-1 space-y-3 rounded-2xl border-[3px] border-[#261910] bg-[#FFFDF6] p-5 shadow-[0_5px_0_rgba(38,25,16,0.2)]"
              >
                <h3 className="font-display text-2xl sm:text-[26px] text-[#7A3F14] leading-tight">
                  שלום תלמיד צעיר!
                </h3>
                <p className="text-sm sm:text-[15.5px] leading-relaxed text-[#2A1E15]">
                  אני <strong>{SENSEI_NAME}</strong>, המאסטר של הדוג׳ו ב-GAMEZONE. כאן
                  תלמד את אמנות ה-<strong>Card-Jitsu</strong> — משחק של יסודות, צבעים
                  ותבונה.
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#5C452F]">
                  נשלוט יחד בקלפים הקיימים באוסף שלך, ננצח קרבות מול חברים ומול יריבי
                  מחשב, ונטפס עד לחגורה השחורה!
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 text-center">
              <h3 className="font-display text-2xl text-[#6F3A14]">
                הקלפים האמיתיים של GAMEZONE
              </h3>
              <p className="mx-auto max-w-xl text-sm sm:text-[15px] text-[#3E2C1D]">
                כל קלף מהאוסף שלך מגיע עם <strong>יסוד</strong> (אש, מים או שלג),{' '}
                <strong>חוזק מספרי</strong> ו<strong>מסגרת צבע</strong> לקרב.
              </p>
              <div className="mx-auto flex flex-wrap items-center justify-center gap-5 rounded-2xl border-[3px] border-[#2C1E14] bg-[#DFC99B]/65 px-4 py-6 shadow-[inset_0_4px_10px_rgba(44,30,20,0.16)]">
                {sampleCards.map((c) => (
                  <motion.div
                    key={c.id}
                    whileHover={prefersReducedMotion ? undefined : { y: -5, rotate: -1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <CardJitsuCard
                      id={c.id}
                      name={c.name}
                      imageUrl={c.imageUrl}
                      element={c.element}
                      power={c.power}
                      color={colorMap.get(c.id) || fallbackCardColor(c.id)}
                      rarity={c.rarity}
                      size="md"
                    />
                    <span className="rounded-md border-2 border-[#2A1E15] bg-[#FFF8E8] px-2.5 py-0.5 text-xs font-bold text-[#2A1E15] shadow-[0_2px_0_rgba(42,30,21,0.2)]">
                      {ELEMENT_NAMES_HE[c.element]} · חוזק {c.power}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-center">
              <h3 className="font-display text-2xl text-[#6F3A14]">
                משולש היסודות — בוא נבדוק!
              </h3>

              {/* Illustrated Element Rule Ribbon on Parchment */}
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border-[2.5px] border-[#2A1E15] bg-[#FAF4E4] px-4 py-3 text-xs sm:text-sm font-bold text-[#261910] shadow-[0_3px_0_rgba(42,30,21,0.18)]">
                <span className="flex items-center gap-1.5 text-[#B94114]">
                  <Flame className="h-4 w-4" /> אש מנצחת שלג
                </span>
                <span className="text-[#8B6B46]" aria-hidden="true">←</span>
                <span className="flex items-center gap-1.5 text-[#1F708D]">
                  <Snowflake className="h-4 w-4" /> שלג מנצח מים
                </span>
                <span className="text-[#8B6B46]" aria-hidden="true">←</span>
                <span className="flex items-center gap-1.5 text-[#1B5EA3]">
                  <Waves className="h-4 w-4" /> מים מנצחים אש
                </span>
              </div>

              <p className="text-sm sm:text-[15.5px] font-bold text-[#2C1F14]">
                חידה מהירה: סנסיי עומד לשחק קלף{' '}
                <span className="text-[#C14414] underline decoration-2 underline-offset-4">
                  אש
                </span>{' '}
                — איזה יסוד ינצח אותו?
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-1">
                {(['fire', 'water', 'snow'] as CardJitsuElement[]).map((el) => {
                  const chosen = quizAnswer === el;
                  const isRight = el === 'water';
                  return (
                    <button
                      key={el}
                      type="button"
                      onClick={() => {
                        setQuizAnswer(el);
                        if (isRight) dojoSfx.roundWin();
                        else dojoSfx.roundLose();
                      }}
                      className={`flex min-w-[96px] cursor-pointer flex-col items-center gap-2 rounded-xl border-[3px] px-5 py-3.5 font-bold transition-all duration-150 hover:-translate-y-1 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#C97A12] ${
                        chosen
                          ? isRight
                            ? 'border-[#1C4D2B] bg-[#C8EED3] text-[#143B20] shadow-[0_3px_0_#1C4D2B]'
                            : 'border-[#73231C] bg-[#F6CDC9] text-[#5B1A15] shadow-[0_3px_0_#73231C]'
                          : 'border-[#2A1E15] bg-[#FFFDF6] text-[#2A1E15] shadow-[0_3px_0_#2A1E15] hover:bg-[#F5E7C8]'
                      }`}
                    >
                      <ElementEmblem element={el} className="h-9 w-9" />
                      <span className="text-sm">{ELEMENT_NAMES_HE[el]}</span>
                    </button>
                  );
                })}
              </div>

              {quizAnswer && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mx-auto max-w-lg rounded-xl border-2 px-4 py-2.5 text-sm font-bold ${
                    quizCorrect
                      ? 'border-[#225E34] bg-[#D6F3DF] text-[#174225]'
                      : 'border-[#8D2F27] bg-[#F9D8D4] text-[#661E18]'
                  }`}
                >
                  {quizCorrect
                    ? 'מדויק! מים מכבים אש! אם שני הקלפים מאותו יסוד — החוזק הגבוה מנצח.'
                    : 'כמעט! זכור: מים מכבים אש. נסה שוב!'}
                </motion.div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-center">
              <h3 className="font-display text-2xl text-[#6F3A14]">
                איך מנצחים את הקרב?
              </h3>
              <p className="text-sm sm:text-[15px] text-[#3E2C1D]">
                יש שתי דרכים לזכות בניצחון — והמשחק בודק אותן אוטומטית אחרי כל סיבוב!
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-3 rounded-xl border-[3px] border-[#2A1E15] bg-[#FFFDF6] p-4 shadow-[0_4px_0_rgba(42,30,21,0.2)]">
                  <div className="font-display text-base text-[#8C4510]">
                    אפשרות 1: שלושת היסודות
                  </div>
                  <div className="flex items-center justify-center gap-2.5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#E34E3C] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="fire" className="h-6 w-6" />
                    </span>
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#317AC7] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="water" className="h-6 w-6" />
                    </span>
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#3A9E62] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="snow" className="h-6 w-6" />
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#4D3A27]">
                    קלף אחד מכל יסוד (אש, מים ושלג) ב-<strong>3 צבעים שונים</strong>.
                  </p>
                </div>

                <div className="space-y-3 rounded-xl border-[3px] border-[#2A1E15] bg-[#FFFDF6] p-4 shadow-[0_4px_0_rgba(42,30,21,0.2)]">
                  <div className="font-display text-base text-[#1D5A88]">
                    אפשרות 2: אותו יסוד
                  </div>
                  <div className="flex items-center justify-center gap-2.5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#EAB635] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="fire" className="h-6 w-6" />
                    </span>
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#8552B8] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="fire" className="h-6 w-6" />
                    </span>
                    <span className="flex h-12 w-12 items-center justify-center rounded-lg border-[2.5px] border-[#2A1E15] bg-[#3A9E62] shadow-[0_2px_0_#2A1E15]">
                      <ElementEmblem element="fire" className="h-6 w-6" />
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#4D3A27]">
                    3 קלפים מאותו יסוד ב-<strong>3 צבעים שונים</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-center">
              <h3 className="font-display text-2xl text-[#6F3A14]">
                סיבוב אימון ראשון מול סנסיי!
              </h3>
              <p className="text-sm sm:text-[15px] text-[#3E2C1D]">
                סנסיי מכין מהלך{' '}
                <strong className="text-[#1A6B89]">שלג</strong>! בחר קלף כדי לתרגל סיבוב חי:
              </p>

              <div className="mx-auto flex flex-wrap items-center justify-center gap-3 sm:gap-4 rounded-2xl border-[3px] border-[#2C1E14] bg-[#DFC99B]/60 px-4 py-5 shadow-inner">
                {(['fire', 'water', 'snow'] as CardJitsuElement[]).map((el) => {
                  const isPicked = practicePicked === el;
                  const isWin = isPicked && el === 'fire';
                  return (
                    <button
                      key={el}
                      type="button"
                      onClick={() => {
                        setPracticePicked(el);
                        if (el === 'fire') dojoSfx.attackFire();
                        else if (el === 'water') dojoSfx.attackWater();
                        else dojoSfx.attackSnow();
                      }}
                      className={`flex min-w-[98px] cursor-pointer flex-col items-center gap-2 rounded-xl border-[3px] px-5 py-3.5 font-bold transition-all duration-150 hover:-translate-y-1 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#C97A12] ${
                        isWin
                          ? 'border-[#1C4D2B] bg-[#C8EED3] text-[#143B20] shadow-[0_3px_0_#1C4D2B]'
                          : isPicked
                            ? 'border-[#8C5214] bg-[#F7DFB0] text-[#3A220A] shadow-[0_3px_0_#8C5214]'
                            : 'border-[#2A1E15] bg-[#FFFDF6] text-[#2A1E15] shadow-[0_3px_0_#2A1E15] hover:bg-[#F5E7C8]'
                      }`}
                    >
                      <ElementEmblem element={el} className="h-10 w-10" />
                      <span className="text-sm">{ELEMENT_NAMES_HE[el]}</span>
                    </button>
                  );
                })}
              </div>

              {practicePicked && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mx-auto max-w-md rounded-xl border-2 px-4 py-2.5 text-sm font-bold ${
                    practiceBeats
                      ? 'border-[#225E34] bg-[#D6F3DF] text-[#174225]'
                      : practicePicked === 'snow'
                        ? 'border-[#966B1A] bg-[#FAF0CC] text-[#4E380B]'
                        : 'border-[#8D2F27] bg-[#F9D8D4] text-[#661E18]'
                  }`}
                >
                  {practiceBeats ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      כל הכבוד! אש ממיסה שלג — ניצחת את סיבוב האימון!
                    </span>
                  ) : practicePicked === 'snow' ? (
                    <span>
                      שלג מול שלג! במצב כזה הקלף עם החוזק הגבוה יותר מנצח.
                    </span>
                  ) : (
                    <span>
                      שלג מקפיא מים! נסה לבחור אש כדי לנצח שלג.
                    </span>
                  )}
                </motion.div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border-[2.5px] border-[#2A1E15] bg-gradient-to-b from-[#FCE08D] to-[#DF9E2E] shadow-[0_3px_0_#2A1E15]">
                <Award className="h-7 w-7 text-[#2A190C]" />
              </div>
              <h3 className="font-display text-2xl text-[#6F3A14]">
                9 החגורות והדרך לנינג׳ה!
              </h3>
              <p className="mx-auto max-w-xl text-sm sm:text-[15px] text-[#3E2C1D]">
                כל קרב מזכה אותך בנקודות חגורה — מהחגורה הלבנה ועד לשחורה. כשתגיע
                לחגורה השחורה תוכל לאתגר את סנסיי כדי לזכות ב<strong>מסכת הנינג׳ה</strong>!
              </p>

              {/* Wooden Belt Wall Rack */}
              <div className="grid grid-cols-3 gap-2.5 rounded-xl border-[3px] border-[#2B1D12] bg-[#6E492F] p-3 shadow-[inset_0_4px_10px_rgba(20,12,6,0.45)]">
                {CARD_JITSU_BELTS.filter((b) => b.order > 0).map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col items-center gap-1 rounded-lg border-2 border-[#2A1E15] bg-[#FAF4E5] px-2 py-2.5 shadow-[0_2px_0_#2A1E15]"
                  >
                    <DojoBeltGraphic beltId={b.id} size="xs" />
                    <span className="text-xs font-bold text-[#24180F]">{b.shortLabel}</span>
                    <span className="font-num text-[10.5px] font-bold text-[#6A5138] tabular-nums">
                      {b.requiredWins} ניצ׳
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </DojoWoodModalShell>
  );
};
