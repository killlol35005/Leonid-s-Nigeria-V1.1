import { Heart, HeartCrack, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import {
  CHEST_TIER_META,
  CLIENT_ACHIEVEMENTS,
  ELAD_PORTRAIT_SRC,
  TEMPLE_ZONES,
  type ChestTier,
  type EggplantCompleteResponse,
  type EggplantProgressData,
  type EggplantRunStats,
} from '../game/eggplantEscape/types';
import {
  AchievementMedalArt,
  CHEST_ART_SRC,
  TempleCoinArt,
  TempleCrystalArt,
} from './EggplantEscapeArt';

interface EggplantEscapeResultsModalProps {
  lastRunStats: EggplantRunStats | null;
  lastComplete: EggplantCompleteResponse | null;
  progress: EggplantProgressData;
  busyAction: string | null;
  reduceMotion?: boolean;
  onRetry: () => void;
  onOpenShop: () => void;
  onBackToTemple: () => void;
}

const CHEST_TIER_ORDER: ChestTier[] = ['common', 'magic', 'legendary', 'secret'];

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function EggplantEscapeResultsModal({
  lastRunStats,
  lastComplete,
  progress,
  busyAction,
  reduceMotion = false,
  onRetry,
  onOpenShop,
  onBackToTemple,
}: EggplantEscapeResultsModalProps) {
  const isQuit = lastRunStats?.endReason === 'quit';

  // Exact run values — zero changes to scoring, rewards, or record calculations
  const distanceValue = lastComplete?.distanceAwarded ?? Math.round(lastRunStats?.distance ?? 0);
  const scoreValue = lastComplete?.scoreAwarded ?? Math.round(lastRunStats?.score ?? 0);
  const coinsAwarded = lastComplete?.coinsAwarded ?? Math.round(lastRunStats?.coins ?? 0);
  const crystalsAwarded = lastComplete?.crystalsAwarded ?? Math.round(lastRunStats?.crystals ?? 0);
  const relicsAwarded = lastComplete?.relicsAwarded ?? Math.round(lastRunStats?.relics ?? 0);
  const xpAwarded = lastComplete?.xpAwarded ?? 0;
  const levelUpBonus = lastComplete?.levelUpBonus ?? 0;
  const newAchievements = lastComplete?.newAchievements ?? [];

  const livesLost = lastRunStats?.livesLost ?? 0;
  const maxLives = lastRunStats?.maxLives ?? 3;
  const elapsedSec = lastRunStats?.elapsedSec ?? 0;
  const maxCombo = lastRunStats?.maxCombo ?? 0;
  const chestsTotal = lastRunStats?.chests ?? 0;
  const powerUpsTotal = lastRunStats?.powerUps ?? 0;

  const zoneMeta =
    TEMPLE_ZONES.find((z) => z.id === lastRunStats?.zoneReached) ?? TEMPLE_ZONES[0];

  const isNewBestScore = Boolean(lastComplete?.isNewBestScore);
  const isNewBestDistance = Boolean(lastComplete?.isNewBestDistance);
  const isAnyNewBest = isNewBestScore || isNewBestDistance;

  const bestScoreDisplay = Math.max(
    lastComplete?.progress?.bestScore ?? progress.bestScore ?? 0,
    scoreValue,
  );
  const bestDistanceDisplay = Math.max(
    lastComplete?.progress?.bestDistance ?? progress.bestDistance ?? 0,
    distanceValue,
  );

  const recordHeadline =
    isNewBestScore && isNewBestDistance
      ? 'שיא מרחק וניקוד חדש!'
      : isNewBestDistance
        ? 'שיא מרחק חדש!'
        : 'שיא ניקוד חדש!';

  const openedChestTiers = CHEST_TIER_ORDER.map((tier) => ({
    tier,
    count: lastRunStats?.chestsByTier?.[tier] ?? 0,
  })).filter((entry) => entry.count > 0);

  const animClass = reduceMotion ? '' : 'ee-res-fade-up';

  const lootItems = [
    {
      id: 'coins',
      label: 'מטבעות',
      value: `+${coinsAwarded.toLocaleString('he-IL')}`,
      valueColor: 'text-[#FDE047]',
      icon: <TempleCoinArt className="h-10 w-10" />,
    },
    {
      id: 'crystals',
      label: 'קריסטלים',
      value: `+${crystalsAwarded.toLocaleString('he-IL')}`,
      valueColor: 'text-[#F0ABFC]',
      icon: <TempleCrystalArt className="h-10 w-10" />,
    },
    {
      id: 'relics',
      label: 'שברי פסל',
      value: `+${relicsAwarded.toLocaleString('he-IL')}`,
      valueColor: 'text-[#86EFAC]',
      icon: (
        <img
          src="/assets/eggplant_escape/statue_lv3.png"
          alt="שברי פסל"
          draggable={false}
          referrerPolicy="no-referrer"
          className="h-10 w-10 object-contain drop-shadow-[0_4px_10px_rgba(74,222,128,0.3)]"
        />
      ),
    },
    {
      id: 'xp',
      label: 'ניסיון (XP)',
      value: `+${xpAwarded.toLocaleString('he-IL')}`,
      valueColor: 'text-[#C4B5FD]',
      icon: (
        <img
          src="/assets/eggplant_escape/chest_open.png"
          alt="ניסיון"
          draggable={false}
          referrerPolicy="no-referrer"
          className="h-10 w-10 object-contain drop-shadow-[0_4px_10px_rgba(196,181,253,0.35)]"
        />
      ),
    },
  ];

  return (
    <div
      dir="rtl"
      className="ee-temple-scope absolute inset-0 z-30 flex items-center justify-center bg-[#0C0315]/86 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ee-results-title"
        className={`relative my-auto w-full max-w-[740px] max-h-[94vh] overflow-y-auto rounded-[28px] border border-[#FACC15]/45 bg-gradient-to-b from-[#2B0C45] via-[#18052A] to-[#0E031A] shadow-[0_28px_80px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,248,200,0.35)] ${
          reduceMotion ? '' : 'ee-res-modal-in'
        }`}
      >
        {/* ================= 1. HEADER BANNER (TEMPLE BACKDROP + KING ELAD) ================= */}
        <header className="relative overflow-hidden px-5 pt-5 pb-4 sm:px-8 sm:pt-6 sm:pb-5">
          {/* Cropped upper temple dome/pillars/banners artwork (avoids dark center floor) */}
          <img
            src="/assets/eggplant_escape/bg_statues.jpg"
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_18%] opacity-30"
          />
          {/* Rich atmospheric plum scrim ensuring crisp WCAG contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1E0733]/70 via-[#220938]/82 to-[#1D0730]"
          />
          {/* Subtle golden spotlight radiating behind King Elad */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-44 w-44 rounded-full opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(250,204,21,0.38) 0%, rgba(168,85,247,0.16) 46%, transparent 72%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              {isAnyNewBest && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-[#FEF08A] via-[#FACC15] to-[#D97706] px-3 py-1 text-xs font-black text-[#26083E] shadow-[0_0_22px_rgba(250,204,21,0.55)] ${
                    reduceMotion ? '' : 'ee-res-record-pop'
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{recordHeadline}</span>
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </div>
              )}

              <h2
                id="ee-results-title"
                className="font-display text-2xl sm:text-4xl font-black tracking-tight text-[#FEF08A] drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)]"
              >
                {isQuit ? 'סיכום המסע שלך' : 'המסע שלך הסתיים!'}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-[#E9D5FF]/85">
                {isQuit
                  ? 'יצאת עם השלל · הכל נשמר למקדש'
                  : 'נתפסת על ידי המלך אלעד · השלל שלך נשמר למקדש'}
              </p>
            </div>

            {/* King Elad integrated cleanly into the header composition */}
            <div className="relative shrink-0 self-end -mb-4 sm:-mb-5">
              <img
                src={ELAD_PORTRAIT_SRC}
                alt="מלך החצילים אלעד"
                draggable={false}
                referrerPolicy="no-referrer"
                className={`h-24 w-24 sm:h-32 sm:w-32 object-contain object-bottom drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)] ${
                  isAnyNewBest && !reduceMotion ? 'ee-res-king-glow' : ''
                }`}
              />
            </div>
          </div>
        </header>

        {/* ================= 2. HERO RESULT: DISTANCE & FINAL SCORE ================= */}
        <section
          aria-label="התוצאה המרכזית"
          style={{ animationDelay: '60ms' }}
          className={`relative border-y border-[#FACC15]/20 bg-gradient-to-b from-[#170528]/90 to-[#140422]/95 px-5 py-5 sm:px-8 sm:py-6 ${animClass}`}
        >
          {isAnyNewBest && !reduceMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                background:
                  'radial-gradient(ellipse at 72% 45%, rgba(250,204,21,0.5) 0%, transparent 60%)',
              }}
            />
          )}

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-around gap-5 sm:gap-8 text-center">
            {/* Primary Focal Anchor: Distance */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs sm:text-sm font-bold text-[#93C5FD]">מרחק שעברת</span>
              <div className="flex items-baseline justify-center gap-1.5" dir="ltr">
                <span className="font-display text-5xl sm:text-6xl font-black leading-none text-white tabular-nums drop-shadow-[0_4px_18px_rgba(103,232,249,0.35)]">
                  {distanceValue.toLocaleString('he-IL')}
                </span>
                <span className="font-display text-2xl sm:text-3xl font-black text-[#67E8F9]">
                  מ׳
                </span>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  isNewBestDistance ? 'text-[#FDE047]' : 'text-[#C4B5FD]/75'
                }`}
              >
                {isNewBestDistance
                  ? 'שיא מרחק אישי חדש!'
                  : `שיא אישי: ${bestDistanceDisplay.toLocaleString('he-IL')} מ׳`}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="hidden sm:block h-16 w-px bg-gradient-to-b from-transparent via-[#FACC15]/30 to-transparent"
            />
            <div
              aria-hidden="true"
              className="sm:hidden mx-auto h-px w-36 bg-gradient-to-r from-transparent via-[#FACC15]/25 to-transparent"
            />

            {/* Secondary Focal Result: Final Score */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs sm:text-sm font-bold text-[#FDE68A]/90">ניקוד סופי</span>
              <span className="font-display text-4xl sm:text-5xl font-black leading-none text-[#FEF08A] tabular-nums drop-shadow-[0_4px_16px_rgba(250,204,21,0.32)]">
                {scoreValue.toLocaleString('he-IL')}
              </span>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  isNewBestScore ? 'text-[#FDE047]' : 'text-[#C4B5FD]/75'
                }`}
              >
                {isNewBestScore
                  ? 'שיא ניקוד אישי חדש!'
                  : `שיא אישי: ${bestScoreDisplay.toLocaleString('he-IL')}`}
              </span>
            </div>
          </div>
        </section>

        {/* ================= BODY CONTENT (REWARDS & RUN STATS) ================= */}
        <div className="px-5 py-5 sm:px-8 sm:py-5 space-y-5">
          {/* -------- 3. REWARDS EARNED -------- */}
          <section
            aria-label="פרסים שהשחקן קיבל"
            style={{ animationDelay: '130ms' }}
            className={`space-y-3 ${animClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#FDE68A]">הפרסים שאספת בריצה</h3>
              {!lastComplete && (
                <span className="text-[11px] font-semibold text-[#C4B5FD]/80">
                  שומר תוצאות...
                </span>
              )}
            </div>

            {/* Clean unified loot strip — no cluttered heavy box per item */}
            <div className="rounded-2xl bg-[#24093B]/72 px-3 py-4 sm:px-5 border border-[#E9D5FF]/12">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-3 text-center">
                {lootItems.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{ animationDelay: `${160 + idx * 45}ms` }}
                    className={`flex flex-col items-center gap-1.5 ${
                      reduceMotion ? '' : 'ee-res-fade-up'
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center">{item.icon}</div>
                    <span className={`font-display text-xl font-black leading-none tabular-nums ${item.valueColor}`}>
                      {item.value}
                    </span>
                    <span className="text-xs font-semibold text-[#E9D5FF]/80">{item.label}</span>
                  </div>
                ))}
              </div>

              {/* Extra bonus & chests row (only shown when actually earned) */}
              {openedChestTiers.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#E9D5FF]/10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
                  {openedChestTiers.map(({ tier, count }) => (
                    <div key={tier} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FEF3C7]">
                      <img
                        src={CHEST_ART_SRC[tier]}
                        alt={CHEST_TIER_META[tier].name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="h-6 w-6 object-contain"
                      />
                      <span>{CHEST_TIER_META[tier].name}</span>
                      <span className="text-[#FACC15] tabular-nums">×{count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {levelUpBonus > 0 && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FEF08A]/18 via-[#F59E0B]/20 to-[#FEF08A]/18 border border-[#FACC15]/40 px-4 py-2 text-xs sm:text-sm font-black text-[#FEF08A]">
                <TempleCoinArt className="h-5 w-5" />
                <span>עלית רמת מיומנות! בונוס +{levelUpBonus.toLocaleString('he-IL')} מטבעות</span>
              </div>
            )}

            {newAchievements.length > 0 && (
              <div className="flex flex-col items-center gap-2.5 pt-1">
                <p className="text-xs font-black text-[#FEF08A]">מדליות חדשות שנפתחו!</p>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  {newAchievements.map((id) => {
                    const ach = CLIENT_ACHIEVEMENTS.find((a) => a.id === id);
                    return (
                      <div key={id} className="flex flex-col items-center gap-1">
                        <AchievementMedalArt
                          id={id}
                          unlocked
                          name={ach?.name || id}
                          className="ee-rare-glow h-12 w-12"
                        />
                        <span className="text-[11px] font-bold text-[#FEF3C7]">
                          {ach?.name || id}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Subtle section divider */}
          <div
            aria-hidden="true"
            className="h-px bg-gradient-to-r from-transparent via-[#E9D5FF]/18 to-transparent"
          />

          {/* -------- 4. RUN PERFORMANCE DATA (SEPARATED FROM REWARDS) -------- */}
          <section
            aria-label="נתוני הריצה"
            style={{ animationDelay: '210ms' }}
            className={`space-y-3 ${animClass}`}
          >
            <h3 className="text-sm font-black text-[#C4B5FD]">נתוני הריצה</h3>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-right">
              <div className="border-b border-white/8 pb-2">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">מרחק</dt>
                <dd className="text-sm font-black text-white tabular-nums">
                  {distanceValue.toLocaleString('he-IL')} מ׳
                </dd>
              </div>
              <div className="border-b border-white/8 pb-2">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">ניקוד</dt>
                <dd className="text-sm font-black text-white tabular-nums">
                  {scoreValue.toLocaleString('he-IL')}
                </dd>
              </div>
              <div className="border-b border-white/8 pb-2">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">חיים שאיבדת</dt>
                <dd className="flex items-center gap-1.5 text-sm font-black text-rose-200 tabular-nums">
                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: maxLives }).map((_, i) =>
                      i < Math.max(0, maxLives - livesLost) ? (
                        <Heart key={i} className="h-3.5 w-3.5 text-rose-500 fill-rose-500" />
                      ) : (
                        <HeartCrack key={i} className="h-3.5 w-3.5 text-rose-300/45" />
                      ),
                    )}
                  </span>
                  <span>
                    {livesLost} / {maxLives}
                  </span>
                </dd>
              </div>
              <div className="border-b border-white/8 pb-2">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">אזור שאליו הגעת</dt>
                <dd className="text-sm font-black text-white truncate">{zoneMeta.name}</dd>
              </div>
              <div className="border-b border-white/8 pb-2 sm:border-b-0 sm:pb-0">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">זמן ריצה</dt>
                <dd className="text-sm font-black text-white tabular-nums" dir="ltr">
                  {formatDuration(elapsedSec)}
                </dd>
              </div>
              <div className="border-b border-white/8 pb-2 sm:border-b-0 sm:pb-0">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">רצף שיא</dt>
                <dd className="text-sm font-black text-amber-200 tabular-nums">×{maxCombo}</dd>
              </div>
              <div className="pb-0">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">תיבות שנפתחו</dt>
                <dd className="text-sm font-black text-white tabular-nums">{chestsTotal}</dd>
              </div>
              <div className="pb-0">
                <dt className="text-[11px] font-semibold text-[#C4B5FD]/70">כוחות שנאספו</dt>
                <dd className="text-sm font-black text-white tabular-nums">{powerUpsTotal}</dd>
              </div>
            </dl>
          </section>

          {/* -------- 5. ACTION BUTTONS FOOTER -------- */}
          <footer
            style={{ animationDelay: '260ms' }}
            className={`pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 ${animClass}`}
          >
            <button
              type="button"
              onClick={onBackToTemple}
              className="min-h-[46px] rounded-xl border border-[#C4B5FD]/25 bg-[#1B072D] hover:bg-[#2B0C45] px-5 text-sm font-bold text-[#E9D5FF] whitespace-nowrap shrink-0 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
            >
              חזרה למקדש
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="ee-btn-royal ee-sheen inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-black whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
            >
              <img
                src="/assets/eggplant_escape/ui_upg_magnet.png"
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-5 w-5 object-contain"
              />
              <span>חנות ושדרוגים</span>
            </button>

            <button
              type="button"
              disabled={busyAction === 'start'}
              onClick={onRetry}
              className="ee-btn-gold ee-sheen inline-flex min-h-[50px] sm:min-w-[190px] items-center justify-center gap-2 rounded-xl px-7 text-base font-black whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RotateCcw className="h-4.5 w-4.5" aria-hidden="true" />
              <span>ניסיון נוסף</span>
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
