import { useState, type CSSProperties } from 'react';
import { Check, Lock, Play, X } from 'lucide-react';
import titleHallBg from '../assets/images/eggplant_title_hall_bg_1798553382045.jpg';
import titleCrownBadge from '../assets/images/eggplant_title_crown_badge_1798553382320.jpg';
import {
  CHEST_TIER_META,
  CLIENT_ACHIEVEMENTS,
  CLIENT_COSMETICS,
  CLIENT_STATUE_LEVELS,
  CLIENT_UPGRADE_DEFS,
  ELAD_PORTRAIT_SRC,
  OFIR_PORTRAIT_SRC,
  type ChestTier,
  type DailyMissionStatus,
  type EggplantLeaderboardRow,
  type EggplantProgressData,
  type EggplantScreenState,
} from '../game/eggplantEscape/types';
import {
  AchievementMedalArt,
  CHEST_ART_SRC,
  CHEST_OPEN_ART_SRC,
  CosmeticArt,
  MissionSceneArt,
  StatueLevelArt,
  TabEmblem,
  TempleCoinArt,
  TempleCrystalArt,
  UPGRADE_ART_SRC,
  UPGRADE_ELEMENT_META,
} from './EggplantEscapeArt';

export type EggplantCosmeticSlot = 'character' | 'hat' | 'glasses' | 'trail';

export interface EggplantCelebration {
  key: number;
  label: string;
  targetId?: string;
}

const MENU_TABS: Array<{ id: EggplantScreenState; label: string }> = [
  { id: 'prep', label: 'הכנה' },
  { id: 'shop', label: 'חנות' },
  { id: 'statue', label: 'הפסל' },
  { id: 'missions', label: 'משימות' },
  { id: 'achievements', label: 'הישגים' },
  { id: 'treasures', label: 'אוצרות' },
  { id: 'characters', label: 'דמויות' },
  { id: 'leaderboard', label: 'דירוג' },
];

const COSMETIC_SLOT_LABELS: Record<EggplantCosmeticSlot, string> = {
  character: 'דמויות',
  hat: 'כובעים',
  glasses: 'משקפיים',
  trail: 'שובלים',
};

const CHEST_ORDER: ChestTier[] = ['common', 'magic', 'legendary', 'secret'];

const CHEST_RARITY_LABELS: Record<ChestTier, string> = {
  common: 'נפוצה',
  magic: 'קסומה',
  legendary: 'אגדית',
  secret: 'סודית',
};

const SPARK_OFFSETS = [-56, -34, -14, 12, 36, 58];

interface EggplantEscapeMenusProps {
  screen: EggplantScreenState;
  coins: number;
  uid: string;
  progress: EggplantProgressData;
  dailyMissions: DailyMissionStatus[];
  claimableMissionsCount: number;
  allTimeBoard: EggplantLeaderboardRow[];
  weeklyBoard: EggplantLeaderboardRow[];
  boardTab: 'all' | 'weekly';
  setBoardTab: (tab: 'all' | 'weekly') => void;
  cosmeticSlot: EggplantCosmeticSlot;
  setCosmeticSlot: (slot: EggplantCosmeticSlot) => void;
  skipIntroPref: boolean;
  setSkipIntroPref: (skip: boolean) => void;
  busyAction: string | null;
  celebration?: EggplantCelebration | null;
  activeStatueMeta: (typeof CLIENT_STATUE_LEVELS)[number];
  nextStatueMeta: (typeof CLIENT_STATUE_LEVELS)[number] | undefined;
  isSelectedCosmetic: (id: string, slot: EggplantCosmeticSlot) => boolean;
  getUpgradeCost: (
    def: (typeof CLIENT_UPGRADE_DEFS)[number],
    level: number,
  ) => { coins: number; crystals: number };
  onSelectTab: (tab: EggplantScreenState) => void;
  onClose: () => void;
  onStartRun: () => void;
  onCosmetic: (id: string) => void;
  onUpgrade: (id: (typeof CLIENT_UPGRADE_DEFS)[number]['id'] | 'statue') => void;
  onClaimMission: (id: string) => void;
  onClaimWeekly: () => void;
}

export function EggplantEscapeMenus({
  screen,
  coins,
  uid,
  progress,
  dailyMissions,
  claimableMissionsCount,
  allTimeBoard,
  weeklyBoard,
  boardTab,
  setBoardTab,
  cosmeticSlot,
  setCosmeticSlot,
  skipIntroPref,
  setSkipIntroPref,
  busyAction,
  celebration,
  activeStatueMeta,
  nextStatueMeta,
  isSelectedCosmetic,
  getUpgradeCost,
  onSelectTab,
  onClose,
  onStartRun,
  onCosmetic,
  onUpgrade,
  onClaimMission,
  onClaimWeekly,
}: EggplantEscapeMenusProps) {
  const [openedChestTier, setOpenedChestTier] = useState<ChestTier | null>(null);
  const [chestAnimSeed, setChestAnimSeed] = useState(0);

  const activeTabMeta = MENU_TABS.find((t) => t.id === screen);
  const boardRows = boardTab === 'all' ? allTimeBoard : weeklyBoard;
  const podiumTop = boardRows.slice(0, 3);
  const restRows = boardRows.slice(3);

  const selectedChar = CLIENT_COSMETICS.find((c) => c.id === progress.selectedCharacter) || CLIENT_COSMETICS[0];
  const selectedHat = CLIENT_COSMETICS.find((c) => c.id === progress.selectedHat);
  const selectedGlasses = CLIENT_COSMETICS.find((c) => c.id === progress.selectedGlasses);
  const selectedTrail = CLIENT_COSMETICS.find((c) => c.id === progress.selectedTrail);

  const unlockedAchCount = progress.unlockedAchievements.length;

  const handleToggleChestPreview = (tier: ChestTier) => {
    if (openedChestTier === tier) {
      setOpenedChestTier(null);
      return;
    }
    setOpenedChestTier(tier);
    setChestAnimSeed((s) => s + 1);
  };

  return (
    <div
      dir="rtl"
      className="ee-temple-scope absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#11031C]/82 backdrop-blur-sm"
    >
      <div className="ee-stone-frame ee-scroll-in relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px]">
        {/* Decorative Hammered Gold Corner Rivets */}
        <span aria-hidden="true" className="ee-rivet pointer-events-none absolute right-2.5 top-2.5 z-40" />
        <span aria-hidden="true" className="ee-rivet pointer-events-none absolute left-2.5 top-2.5 z-40" />
        <span aria-hidden="true" className="ee-rivet pointer-events-none absolute right-2.5 bottom-2.5 z-40" />
        <span aria-hidden="true" className="ee-rivet pointer-events-none absolute left-2.5 bottom-2.5 z-40" />

        {/* Celebratory Burst Floating Toast inside the Temple Frame */}
        {celebration && (
          <div
            key={celebration.key}
            aria-live="polite"
            className="ee-celebrate-pop pointer-events-none absolute left-1/2 top-24 z-50 flex flex-col items-center"
          >
            <div className="relative flex items-center gap-2 rounded-2xl border-[3px] border-[#FFFBEB] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] px-5 py-2 text-sm font-black text-[#2B0942] shadow-[0_8px_28px_rgba(250,204,21,0.7)]">
              <TempleCoinArt className="h-5 w-5" />
              <span className="whitespace-nowrap">{celebration.label}</span>
            </div>
            <div aria-hidden="true" className="relative h-0 w-0">
              {SPARK_OFFSETS.map((dx, i) => (
                <span
                  key={i}
                  className="ee-spark-rise absolute top-0 left-0 h-3 w-3 rotate-45 rounded-[2px] border border-white bg-[#FEF08A]"
                  style={{ '--ee-dx': `${dx}px`, animationDelay: `${i * 45}ms` } as CSSProperties}
                />
              ))}
            </div>
          </div>
        )}

        {/* ======= SCULPTED TEMPLE HEADER ======= */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-b-[3px] border-[#FACC15]/50 bg-gradient-to-l from-[#5B1B85] via-[#3A105A] to-[#24073C] px-4 sm:px-6 py-3 shadow-[0_6px_18px_rgba(0,0,0,0.48)]">
          <div className="flex items-center gap-3">
            <div className="ee-rare-glow h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#FEF08A] bg-[#160524]">
              <img
                src={titleCrownBadge}
                alt="מקדש החצילים"
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-full w-full scale-[1.15] object-cover"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#E9D5FF]">הבריחה ממקדש החצילים</p>
              <h2
                className="font-display text-lg sm:text-2xl font-black text-[#FEF08A] leading-tight"
                style={{ textShadow: '0 2px 0 #26073A' }}
              >
                {activeTabMeta?.label || 'המקדש'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm font-black">
            <div className="flex items-center gap-1.5 text-[#FEF08A] tabular-nums">
              <TempleCoinArt className="h-6 w-6" />
              <span>{coins.toLocaleString('he-IL')}</span>
            </div>
            <span aria-hidden="true" className="text-[#FACC15]/35">
              ·
            </span>
            <div className="flex items-center gap-1 text-[#F5D0FE] tabular-nums">
              <TempleCrystalArt className="h-5 w-5" />
              <span>{progress.crystals}</span>
            </div>
            <span aria-hidden="true" className="hidden sm:inline text-[#FACC15]/35">
              ·
            </span>
            <div className="hidden sm:flex items-center gap-1.5 text-[#67E8F9] tabular-nums">
              <img
                src="/assets/eggplant_escape/statue_lv3.png"
                alt="שרידים"
                draggable={false}
                className="h-5 w-5 object-contain"
              />
              <span>{progress.relics}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ee-btn-gold ee-sheen inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-black cursor-pointer"
            >
              <X className="h-4 w-4 stroke-[3]" />
              <span>סגור</span>
            </button>
          </div>
        </div>

        {/* ======= CARVED TEMPLE NAVIGATION TABS (with mini real art emblems) ======= */}
        <div className="relative z-20 flex items-center gap-1.5 overflow-x-auto border-b-2 border-[#FACC15]/30 bg-[#1B062B]/96 px-3 sm:px-5 py-2">
          {MENU_TABS.map((tab) => {
            const active = screen === tab.id;
            const hasAlert =
              (tab.id === 'missions' && claimableMissionsCount > 0) ||
              (tab.id === 'leaderboard' && progress.canClaimWeeklyReward);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative inline-flex shrink-0 min-h-[40px] items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-black cursor-pointer whitespace-nowrap ${
                  active
                    ? 'ee-btn-gold ee-sheen'
                    : 'border border-[#FACC15]/28 bg-[#2E0E48] text-[#F3E8FF] hover:border-[#FACC15]/65 hover:bg-[#44156B]'
                }`}
              >
                <TabEmblem id={tab.id} />
                <span>{tab.label}</span>
                {hasAlert && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#FFFBEB] bg-rose-500 px-1 text-[10px] font-black text-white">
                    {tab.id === 'missions' ? claimableMissionsCount : '!'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ======= ATMOSPHERIC TEMPLE HALL INTERIOR ======= */}
        <div className="relative flex-1 min-h-0 overflow-hidden">
          <img
            src={titleHallBg}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-22"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(28,8,44,0.82) 0%, rgba(20,5,34,0.9) 52%, rgba(16,3,28,0.96) 100%)',
            }}
          />

          <div className="relative z-10 h-full max-h-[calc(94vh-146px)] overflow-y-auto p-3.5 sm:p-6">
            {/* ==================== 1. PREP: EXPEDITION CAMP SHOWDOWN ==================== */}
            {screen === 'prep' && (
              <div className="ee-scroll-in space-y-5">
                <div className="relative rounded-[24px] border-2 border-[#FACC15]/45 bg-gradient-to-b from-[#3A115A]/90 via-[#220737]/95 to-[#160425]/98 p-4 sm:p-6 overflow-hidden">
                  {/* Side flickering temple torches */}
                  <img
                    src="/assets/eggplant_escape/prop_torch.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="ee-torch-flicker pointer-events-none hidden sm:block absolute right-3 top-4 h-24 w-auto object-contain opacity-90"
                  />
                  <img
                    src="/assets/eggplant_escape/prop_torch.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="ee-torch-flicker pointer-events-none hidden sm:block absolute left-3 top-4 h-24 w-auto object-contain opacity-90"
                  />

                  <div className="relative z-10 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr] sm:px-10">
                    {/* Hero Pedestal */}
                    <div className="flex flex-col items-center text-center gap-2">
                      <div className="relative flex flex-col items-center">
                        <div className="ee-float-bob relative z-10 h-28 w-28 sm:h-32 sm:w-32 -mb-6">
                          <CosmeticArt
                            id={selectedChar.id}
                            name={selectedChar.name}
                            className="h-full w-full"
                          />
                        </div>
                        <img
                          src="/assets/eggplant_escape/pedestal.png"
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="h-20 w-24 object-contain"
                        />
                      </div>
                      <div>
                        <p className="font-display text-lg font-black text-[#FEF08A]">
                          {selectedChar.name}
                        </p>
                        <p className="text-xs font-bold text-[#E9D5FF]">
                          {selectedHat?.name || 'פדורה'} · פסל רמה {progress.statueLevel}
                        </p>
                      </div>
                    </div>

                    {/* Center Golden Medallion VS */}
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#FFFBEB] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#92400E] shadow-[0_0_24px_rgba(250,204,21,0.65)]">
                      <span className="font-display text-xl font-black text-[#2B0942]">VS</span>
                    </div>

                    {/* Rival Pedestal */}
                    <div className="flex flex-col items-center text-center gap-2">
                      <div className="relative flex flex-col items-center">
                        <img
                          src={ELAD_PORTRAIT_SRC}
                          alt="מלך החצילים אלעד"
                          draggable={false}
                          className="ee-float-bob relative z-10 h-28 w-28 sm:h-32 sm:w-32 -mb-6 object-contain drop-shadow-[0_6px_14px_rgba(192,132,252,0.65)]"
                          style={{ animationDelay: '0.5s' }}
                        />
                        <img
                          src="/assets/eggplant_escape/pedestal.png"
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="h-20 w-24 object-contain hue-rotate-[280deg]"
                        />
                      </div>
                      <div>
                        <p className="font-display text-lg font-black text-[#F5D0FE]">
                          המלך אלעד האדיר
                        </p>
                        <p className="text-xs font-bold text-[#E9D5FF]">
                          רודף אחרי הפסל המוזהב!
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rolled Parchment Field Guide showing real game obstacles */}
                <div className="ee-parchment-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-black text-[#3A1F08]">
                      מפת המלכודות והשליטה
                    </h3>
                    <span className="text-xs font-bold text-[#78350F]">
                      ESC להשהיה · במובייל החליקו במסך
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="rounded-2xl border-2 border-[#8C5B26] bg-[#FFFDF5] p-3 flex flex-col items-center gap-1.5 shadow-[0_3px_0_rgba(92,49,8,0.28)]">
                      <img
                        src="/assets/eggplant_escape/obs_boulder.png"
                        alt="סלע מתגלגל"
                        draggable={false}
                        className="h-12 w-12 object-contain"
                      />
                      <span className="text-sm font-black text-[#92400E]">← / →</span>
                      <span className="text-xs font-bold text-[#451A03]">מעבר נתיב</span>
                    </div>
                    <div className="rounded-2xl border-2 border-[#8C5B26] bg-[#FFFDF5] p-3 flex flex-col items-center gap-1.5 shadow-[0_3px_0_rgba(92,49,8,0.28)]">
                      <img
                        src="/assets/eggplant_escape/obs_spikes.png"
                        alt="קוצים"
                        draggable={false}
                        className="h-12 w-12 object-contain"
                      />
                      <span className="text-sm font-black text-[#92400E]">↑ / רווח</span>
                      <span className="text-xs font-bold text-[#451A03]">קפיצה</span>
                    </div>
                    <div className="rounded-2xl border-2 border-[#8C5B26] bg-[#FFFDF5] p-3 flex flex-col items-center gap-1.5 shadow-[0_3px_0_rgba(92,49,8,0.28)]">
                      <img
                        src="/assets/eggplant_escape/obs_low_gate.png"
                        alt="שער נמוך"
                        draggable={false}
                        className="h-12 w-12 object-contain"
                      />
                      <span className="text-sm font-black text-[#92400E]">↓ / S</span>
                      <span className="text-xs font-bold text-[#451A03]">החלקה</span>
                    </div>
                    <div className="rounded-2xl border-2 border-[#8C5B26] bg-[#FFFDF5] p-3 flex flex-col items-center gap-1.5 shadow-[0_3px_0_rgba(92,49,8,0.28)]">
                      <img
                        src="/assets/eggplant_escape/ui_upg_magnet.png"
                        alt="שלל וכוחות"
                        draggable={false}
                        className="h-12 w-12 object-contain"
                      />
                      <span className="text-sm font-black text-[#92400E]">כוחות קסם</span>
                      <span className="text-xs font-bold text-[#451A03]">אספו ושדרגו</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-black text-[#4A260C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={skipIntroPref}
                        onChange={(e) => setSkipIntroPref(e.target.checked)}
                        className="h-4 w-4 accent-[#B45309]"
                      />
                      <span>דלג על סצנת הפתיחה (כניסה מהירה למרדף)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectTab('shop')}
                        className="ee-btn-royal ee-sheen min-h-[44px] rounded-2xl px-5 text-sm font-black cursor-pointer"
                      >
                        שדרג חפצים
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'start'}
                        onClick={onStartRun}
                        className="ee-btn-gold ee-sheen inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-7 text-sm sm:text-base font-black cursor-pointer disabled:opacity-60"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>התחל עכשיו!</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 2. SHOP: TEMPLE RELIC BAZAAR ==================== */}
            {screen === 'shop' && (
              <div className="ee-scroll-in space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {CLIENT_UPGRADE_DEFS.map((def, idx) => {
                    const level = progress.upgrades[def.id] || 1;
                    const maxed = level >= def.maxLevel;
                    const cost = getUpgradeCost(def, level);
                    const canAfford =
                      !maxed && coins >= cost.coins && progress.crystals >= cost.crystals;
                    const meta = UPGRADE_ELEMENT_META[def.id] || UPGRADE_ELEMENT_META.coinBonus;
                    const justUpgraded = celebration?.targetId === def.id;

                    return (
                      <div
                        key={def.id}
                        className={`ee-bazaar-card ee-sheen relative rounded-[24px] p-4 flex flex-col justify-between gap-3 transition hover:-translate-y-1 ${
                          idx === 4 ? 'sm:col-span-2 lg:col-span-1' : ''
                        }`}
                        style={
                          {
                            '--ee-elem-glow': meta.glow,
                            '--ee-elem-ring': maxed ? '#86EFAC' : meta.ring,
                          } as CSSProperties
                        }
                      >
                        {justUpgraded && (
                          <span
                            key={celebration?.key}
                            aria-hidden="true"
                            className="ee-pulse-ring pointer-events-none absolute inset-0 rounded-[24px] border-4 border-[#FEF08A]"
                          />
                        )}

                        {/* Heroic large floating transparent relic illustration */}
                        <div className="relative flex flex-col items-center pt-1">
                          <div className="relative h-32 w-32 sm:h-36 sm:w-36 flex items-center justify-center">
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-2 rounded-full opacity-55 blur-xl"
                              style={{ background: meta.glow }}
                            />
                            <img
                              src={UPGRADE_ART_SRC[def.id]}
                              alt={def.name}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className={`relative z-10 h-full w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.65)] ${
                                maxed ? 'ee-rare-glow ee-float-bob' : 'ee-float-bob'
                              }`}
                              style={{ animationDelay: `${idx * 0.25}s` }}
                            />
                          </div>
                          {/* Ground shadow ellipse */}
                          <span
                            aria-hidden="true"
                            className="-mt-1 h-2.5 w-24 rounded-full bg-black/45 blur-[2px]"
                          />
                        </div>

                        <div className="space-y-1.5 text-center">
                          <h3 className="font-display text-lg font-black text-[#FEF08A]">
                            {def.name}
                          </h3>
                          <p className="text-xs font-bold text-[#E9D5FF] leading-snug">
                            {def.desc}
                          </p>
                          <p className="text-[11px] font-black text-[#FDE68A] tabular-nums">
                            רמה {level}/{def.maxLevel} · {meta.statHint(level)}
                          </p>

                          {/* Carved glowing gemstone sockets */}
                          <div className="flex justify-center gap-1.5 pt-1">
                            {Array.from({ length: def.maxLevel }).map((_, i) => (
                              <span
                                key={i}
                                className={`h-3.5 w-6 rounded-md border-2 transition-all ${
                                  i < level
                                    ? 'border-[#FFFBEB] shadow-[0_0_10px_rgba(250,204,21,0.55)]'
                                    : 'border-[#581C87] bg-[#12031E]'
                                }`}
                                style={
                                  i < level
                                    ? {
                                        background: `linear-gradient(180deg, #FEF9C3 0%, ${meta.ring} 100%)`,
                                      }
                                    : undefined
                                }
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={maxed || !canAfford || busyAction !== null}
                          onClick={() => onUpgrade(def.id)}
                          className={`w-full min-h-[44px] rounded-xl px-4 text-xs sm:text-sm font-black cursor-pointer disabled:opacity-55 inline-flex items-center justify-center gap-2 ${
                            maxed
                              ? 'border-2 border-[#86EFAC] bg-emerald-600/30 text-[#DCFCE7]'
                              : canAfford
                                ? 'ee-btn-gold ee-sheen'
                                : 'border-2 border-purple-400/25 bg-[#180528] text-purple-300/70'
                          }`}
                        >
                          {maxed ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-4 w-4" /> רמה מקסימלית
                            </span>
                          ) : (
                            <>
                              <span>שדרג</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <TempleCoinArt className="h-4 w-4" />
                                {cost.coins}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 tabular-nums">
                                <TempleCrystalArt className="h-4 w-4" />
                                {cost.crystals}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== 3. STATUE: GOLDEN EGGPLANT ALTAR ==================== */}
            {screen === 'statue' && (
              <div className="ee-scroll-in space-y-5">
                <div className="ee-vault-alcove relative rounded-[26px] p-5 sm:p-6 overflow-hidden">
                  <img
                    src="/assets/eggplant_escape/prop_torch.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="ee-torch-flicker pointer-events-none hidden sm:block absolute right-5 bottom-4 h-28 w-auto object-contain"
                  />
                  <img
                    src="/assets/eggplant_escape/prop_torch.png"
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="ee-torch-flicker pointer-events-none hidden sm:block absolute left-5 bottom-4 h-28 w-auto object-contain"
                  />

                  <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10">
                    {/* Monumental Statue on Real Carved Pedestal */}
                    <div className="flex flex-col items-center shrink-0">
                      <StatueLevelArt
                        level={progress.statueLevel}
                        alt={activeStatueMeta.name}
                        className="h-32 w-32 sm:h-36 sm:w-36 -mb-5 z-10"
                        withHalo
                      />
                      <img
                        src="/assets/eggplant_escape/pedestal.png"
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="h-24 w-28 object-contain"
                      />
                    </div>

                    <div className="text-center sm:text-right space-y-2.5 max-w-md">
                      <p className="text-xs font-black text-[#FDE047]">
                        רמה {activeStatueMeta.level} מתוך 5 · הפסל המוזהב על הגב של אופיר
                      </p>
                      <h3 className="font-display text-2xl sm:text-3xl font-black text-white">
                        {activeStatueMeta.name}
                      </h3>
                      <p className="text-sm font-bold text-[#E9D5FF]">
                        {activeStatueMeta.perkText}
                      </p>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-4 pt-1 text-sm font-black tabular-nums">
                        <span className="inline-flex items-center gap-1.5 text-[#FEF08A]">
                          <TempleCoinArt className="h-5 w-5" />
                          מטבעות {activeStatueMeta.coinMult}x
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#67E8F9]">
                          <img
                            src="/assets/eggplant_escape/statue_lv3.png"
                            alt=""
                            draggable={false}
                            className="h-5 w-5 object-contain"
                          />
                          {progress.relics} שרידים
                        </span>
                        <span className="text-[#F5D0FE]">ניקוד {activeStatueMeta.scoreMult}x</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visual Ascension Path (Lv1 -> Lv5) */}
                <div className="grid gap-3 sm:grid-cols-5">
                  {CLIENT_STATUE_LEVELS.map((st) => {
                    const reached = progress.statueLevel >= st.level;
                    const isNext = nextStatueMeta?.level === st.level;
                    const canBuy =
                      isNext &&
                      coins >= st.costCoins &&
                      progress.crystals >= st.costCrystals &&
                      progress.relics >= st.requiredRelics;

                    return (
                      <div
                        key={st.level}
                        className={`ee-relic-card rounded-[22px] p-3.5 flex flex-col items-center justify-between text-center gap-2.5 ${
                          reached
                            ? '!border-[#FACC15]'
                            : isNext
                              ? '!border-[#67E8F9] ring-2 ring-cyan-400/40'
                              : 'opacity-65'
                        }`}
                      >
                        <StatueLevelArt
                          level={st.level}
                          alt={st.name}
                          className="h-20 w-20"
                          withHalo={reached && st.level === 5}
                        />
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-black text-[#FDE047] tabular-nums">
                            רמה {st.level}
                          </p>
                          <p className="font-display text-xs font-black text-white leading-tight">
                            {st.name}
                          </p>
                          <p className="text-[11px] font-bold text-[#E9D5FF] tabular-nums">
                            {st.scoreMult}x ניקוד · {st.coinMult}x זהב
                          </p>
                        </div>

                        {reached ? (
                          <span className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-xl border-2 border-[#86EFAC] bg-emerald-600/30 text-[11px] font-black text-[#DCFCE7]">
                            <Check className="h-3.5 w-3.5" /> הושג
                          </span>
                        ) : isNext ? (
                          <button
                            type="button"
                            disabled={!canBuy || busyAction !== null}
                            onClick={() => onUpgrade('statue')}
                            className="ee-btn-gold ee-sheen w-full min-h-[40px] rounded-xl px-2 py-1.5 text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            <div className="leading-tight">שדרג עכשיו</div>
                            <div className="flex items-center justify-center gap-1 text-[10px] tabular-nums">
                              <span>{st.costCoins}</span>
                              <TempleCoinArt className="h-3 w-3" />
                              <span>{st.costCrystals}</span>
                              <TempleCrystalArt className="h-3 w-3" />
                              <span>{st.requiredRelics}★</span>
                            </div>
                          </button>
                        ) : (
                          <span className="inline-flex min-h-[34px] items-center justify-center gap-1 text-[11px] font-bold text-purple-300/75">
                            <Lock className="h-3.5 w-3.5" /> נעול
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== 4. MISSIONS: AGED-WOOD BOUNTY BOARD ==================== */}
            {screen === 'missions' && (
              <div className="ee-scroll-in ee-bounty-wood rounded-[26px] p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h3 className="font-display text-lg font-black text-[#FEF3C7]">
                    לוח המשימות היומיות
                  </h3>
                  <span className="text-xs font-bold text-[#FDE68A] tabular-nums">
                    מוכנות לאיסוף: {claimableMissionsCount} מתוך {dailyMissions.length}
                  </span>
                </div>

                {dailyMissions.length === 0 ? (
                  <p className="py-12 text-center text-sm font-bold text-[#FEF3C7]">
                    אין משימות יומיות זמינות כעת.
                  </p>
                ) : (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {dailyMissions.map((m, idx) => {
                      const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                      const tilt = idx % 2 === 0 ? 'sm:-rotate-[0.9deg]' : 'sm:rotate-[0.9deg]';
                      return (
                        <div
                          key={m.id}
                          className={`ee-parchment-card relative rounded-[20px] p-4 pt-6 flex flex-col justify-between gap-3.5 transition hover:rotate-0 hover:-translate-y-1 ${tilt}`}
                        >
                          {/* Sculpted Wax/Jewel Pin */}
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full border-2 border-[#3A1604] shadow-md ${
                              m.claimed
                                ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D]'
                                : m.completed
                                  ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706]'
                                  : 'bg-gradient-to-b from-[#FB7185] to-[#BE123C]'
                            }`}
                          />

                          <div className="flex items-start gap-3.5">
                            <MissionSceneArt metric={m.metric} />
                            <div className="flex-1 min-w-0 space-y-2">
                              <p className="font-display text-base font-black text-[#3A1F08] leading-snug">
                                {m.title}
                              </p>
                              <div className="h-3.5 overflow-hidden rounded-full border-2 border-[#5C3108] bg-[#DEC291] shadow-inner">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    m.claimed
                                      ? 'bg-gradient-to-l from-[#4ADE80] to-[#16A34A]'
                                      : 'bg-gradient-to-l from-[#FDE047] via-[#F59E0B] to-[#9333EA]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                <span className="text-[#5C3108] tabular-nums">
                                  {Math.min(m.progress, m.target)}/{m.target} ({pct}%)
                                </span>
                                <span className="inline-flex items-center gap-2 text-[#6E3B08] tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <TempleCoinArt className="h-4 w-4" />+{m.rewardCoins}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 text-[#6B21A8]">
                                    <TempleCrystalArt className="h-4 w-4" />+{m.rewardCrystals}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </div>

                          {m.claimed ? (
                            <div className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#14532D] bg-emerald-100 text-xs font-black text-[#14532D]">
                              <Check className="h-4 w-4" /> הפרס נאסף!
                            </div>
                          ) : m.completed ? (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => onClaimMission(m.id)}
                              className="ee-btn-gold ee-sheen min-h-[42px] w-full rounded-xl px-4 text-xs sm:text-sm font-black cursor-pointer"
                            >
                              אסוף את הפרס!
                            </button>
                          ) : (
                            <div className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#A67C4A] bg-[#E8D2A6] text-xs font-black text-[#5C3D1E]">
                              המשיכו לרוץ כדי להשלים
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== 5. ACHIEVEMENTS: ROYAL VELVET MEDAL CASE ==================== */}
            {screen === 'achievements' && (
              <div className="ee-scroll-in ee-velvet-case rounded-[26px] p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-black text-[#FEF08A]">
                      ארון המדליות המלכותי
                    </h3>
                    <p className="text-xs font-bold text-[#E9D5FF] tabular-nums">
                      נפתחו {unlockedAchCount} מתוך {CLIENT_ACHIEVEMENTS.length} מדליות ייחודיות
                    </p>
                  </div>
                  <div className="h-3.5 w-44 overflow-hidden rounded-full border-2 border-[#CA8A04] bg-[#140421]">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#FEF08A] via-[#F59E0B] to-[#A855F7] transition-all"
                      style={{
                        width: `${Math.round((unlockedAchCount / Math.max(1, CLIENT_ACHIEVEMENTS.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {CLIENT_ACHIEVEMENTS.map((ach) => {
                    const done = progress.unlockedAchievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        className={`rounded-[22px] border-2 p-4 flex flex-col items-center text-center gap-2 transition hover:-translate-y-0.5 ${
                          done
                            ? 'ee-sheen border-[#FACC15] bg-gradient-to-b from-[#4C1770]/90 to-[#24093B]/95 shadow-[0_6px_18px_rgba(250,204,21,0.25)]'
                            : 'border-[#581C87]/70 bg-[#1B052B]/85'
                        }`}
                      >
                        <AchievementMedalArt
                          id={ach.id}
                          unlocked={done}
                          name={ach.name}
                          className={`h-20 w-20 ${done ? 'ee-rare-glow' : ''}`}
                        />
                        <p className="font-display text-sm sm:text-base font-black text-[#FEF3C7]">
                          {ach.name}
                        </p>
                        <p className="text-xs font-bold text-[#E9D5FF] leading-snug">
                          {ach.desc}
                        </p>
                        <div className="pt-1 text-xs font-black tabular-nums">
                          {done ? (
                            <span className="text-[#86EFAC]">המדליה שלך! ✓</span>
                          ) : (
                            <span className="inline-flex items-center gap-2 text-[#FDE047]">
                              <span className="inline-flex items-center gap-1">
                                <TempleCoinArt className="h-4 w-4" />
                                {ach.rewardCoins}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[#F0ABFC]">
                                <TempleCrystalArt className="h-4 w-4" />
                                {ach.rewardCrystals}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== 6. TREASURES: ILLUMINATED VAULT & INTERACTIVE CHESTS ==================== */}
            {screen === 'treasures' && (
              <div className="ee-scroll-in space-y-5">
                {/* Vault Tally Pedestals */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="ee-relic-card rounded-[22px] p-3.5 flex flex-col items-center gap-1">
                    <TempleCoinArt className="h-10 w-10" />
                    <p className="text-[11px] font-bold text-[#E9D5FF]">מטבעות שנאספו</p>
                    <p className="font-display text-xl font-black text-[#FEF08A] tabular-nums">
                      {progress.totalCoins.toLocaleString('he-IL')}
                    </p>
                  </div>
                  <div className="ee-relic-card rounded-[22px] p-3.5 flex flex-col items-center gap-1">
                    <TempleCrystalArt className="h-10 w-10" />
                    <p className="text-[11px] font-bold text-[#E9D5FF]">קריסטלים</p>
                    <p className="font-display text-xl font-black text-[#F0ABFC] tabular-nums">
                      {progress.totalCrystalsEarned}
                    </p>
                  </div>
                  <div className="ee-relic-card rounded-[22px] p-3.5 flex flex-col items-center gap-1">
                    <img
                      src="/assets/eggplant_escape/statue_lv3.png"
                      alt="שרידי פסל"
                      draggable={false}
                      className="h-10 w-10 object-contain"
                    />
                    <p className="text-[11px] font-bold text-[#E9D5FF]">שרידי פסל</p>
                    <p className="font-display text-xl font-black text-[#67E8F9] tabular-nums">
                      {progress.relics}
                    </p>
                  </div>
                  <div className="ee-relic-card rounded-[22px] p-3.5 flex flex-col items-center gap-1">
                    <img
                      src="/assets/eggplant_escape/chest_open.png"
                      alt="תיבות שנפתחו"
                      draggable={false}
                      className="h-10 w-10 object-contain"
                    />
                    <p className="text-[11px] font-bold text-[#E9D5FF]">תיבות שנפתחו</p>
                    <p className="font-display text-xl font-black text-[#86EFAC] tabular-nums">
                      {progress.totalChestsOpened}
                    </p>
                  </div>
                </div>

                {/* Interactive Vault Alcove with 4 Unique Chests */}
                <div className="ee-vault-alcove rounded-[26px] p-4 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-black text-[#FEF08A]">
                      תיבות האוצר של המקדש
                    </h3>
                    <span className="text-xs font-bold text-[#D8B4FE]">
                      לחצו על כל תיבה להצצה באוצר שבתוכה
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {CHEST_ORDER.map((tier) => {
                      const meta = CHEST_TIER_META[tier];
                      const isOpen = openedChestTier === tier;
                      const isRare = tier === 'legendary' || tier === 'secret';

                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => handleToggleChestPreview(tier)}
                          className={`ee-sheen relative rounded-[24px] border-[3px] p-4 flex flex-col items-center text-center gap-2.5 cursor-pointer transition hover:-translate-y-1 ${
                            isRare ? 'ee-rare-glow' : ''
                          }`}
                          style={{
                            borderColor: `${meta.color}CC`,
                            background: `radial-gradient(circle at 50% 35%, ${meta.color}38 0%, #1B062B 74%)`,
                            boxShadow: `0 6px 0 rgba(10,2,18,0.85), 0 0 22px ${meta.color}33`,
                          }}
                        >
                          <div className="relative h-28 w-28 flex items-center justify-center">
                            {isOpen && (
                              <span
                                aria-hidden="true"
                                className="ee-halo-spin pointer-events-none absolute -inset-3 rounded-full opacity-65"
                                style={{
                                  background: `conic-gradient(from 0deg, transparent 0deg, ${meta.color}BB 25deg, transparent 50deg, transparent 140deg, ${meta.color}BB 165deg, transparent 190deg, transparent 270deg, ${meta.color}BB 295deg, transparent 320deg)`,
                                  WebkitMaskImage:
                                    'radial-gradient(circle, black 35%, transparent 72%)',
                                  maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                                }}
                              />
                            )}
                            <img
                              key={isOpen ? `open-${chestAnimSeed}` : `closed-${tier}`}
                              src={isOpen ? CHEST_OPEN_ART_SRC[tier] : CHEST_ART_SRC[tier]}
                              alt={meta.name}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className={`relative z-10 h-full w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.7)] ${
                                isOpen ? 'ee-chest-pop' : 'ee-float-bob'
                              }`}
                            />
                          </div>

                          <div>
                            <p
                              className="font-display text-base font-black"
                              style={{ color: meta.color }}
                            >
                              {meta.name}
                            </p>
                            <p className="text-[11px] font-bold text-[#E9D5FF]">
                              דרגה: {CHEST_RARITY_LABELS[tier]}
                            </p>
                          </div>

                          <div className="w-full rounded-xl border border-white/15 bg-[#12031E]/85 px-2.5 py-2 text-[11px] font-black space-y-1 tabular-nums">
                            <div className="flex items-center justify-center gap-1.5 text-[#FEF08A]">
                              <TempleCoinArt className="h-3.5 w-3.5" />
                              <span>
                                {meta.coinMin}–{meta.coinMax}
                              </span>
                              {meta.crystals > 0 && (
                                <>
                                  <span>·</span>
                                  <TempleCrystalArt className="h-3.5 w-3.5" />
                                  <span>{meta.crystals}</span>
                                </>
                              )}
                            </div>
                            <p className="text-[#67E8F9]">
                              שריד פסל: {Math.round(meta.relicChance * 100)}%
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 7. CHARACTERS: EXPLORER'S DRESSING TENT ==================== */}
            {screen === 'characters' && (
              <div className="ee-scroll-in grid gap-4 lg:grid-cols-[270px_1fr]">
                {/* Live Equipped Outfit Pedestal */}
                <div className="ee-tent-drape rounded-[26px] p-5 flex flex-col items-center text-center gap-4">
                  <h3 className="font-display text-base font-black text-[#FEF08A]">
                    המראה הפעיל שלך
                  </h3>
                  <div className="relative flex flex-col items-center">
                    <div className="ee-float-bob relative z-10 h-32 w-32 -mb-6">
                      <CosmeticArt
                        id={selectedChar.id}
                        name={selectedChar.name}
                        className="h-full w-full"
                      />
                    </div>
                    <img
                      src="/assets/eggplant_escape/pedestal.png"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="h-20 w-24 object-contain"
                    />
                  </div>
                  <p className="font-display text-base font-black text-white">
                    {selectedChar.name}
                  </p>
                  <div className="grid grid-cols-3 gap-2 w-full pt-1">
                    <div className="rounded-xl border border-[#FACC15]/35 bg-[#190529]/85 p-2 flex flex-col items-center gap-1">
                      <CosmeticArt
                        id={selectedHat?.id || 'none_hat'}
                        name={selectedHat?.name || 'כובע'}
                        className="h-10 w-10"
                      />
                      <span className="text-[10px] font-bold text-[#E9D5FF] truncate w-full">
                        {selectedHat?.name || 'ללא'}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#FACC15]/35 bg-[#190529]/85 p-2 flex flex-col items-center gap-1">
                      <CosmeticArt
                        id={selectedGlasses?.id || 'none_glasses'}
                        name={selectedGlasses?.name || 'משקפיים'}
                        className="h-10 w-10"
                      />
                      <span className="text-[10px] font-bold text-[#E9D5FF] truncate w-full">
                        {selectedGlasses?.name || 'ללא'}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#FACC15]/35 bg-[#190529]/85 p-2 flex flex-col items-center gap-1">
                      <CosmeticArt
                        id={selectedTrail?.id || 'none_trail'}
                        name={selectedTrail?.name || 'שובל'}
                        className="h-10 w-10"
                      />
                      <span className="text-[10px] font-bold text-[#E9D5FF] truncate w-full">
                        {selectedTrail?.name || 'ללא'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Wardrobe Rack with 19 Unique Illustrated Cosmetics */}
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(['character', 'hat', 'glasses', 'trail'] as EggplantCosmeticSlot[]).map(
                      (slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setCosmeticSlot(slot)}
                          className={`min-h-[40px] rounded-xl px-4 text-xs font-black cursor-pointer ${
                            cosmeticSlot === slot
                              ? 'ee-btn-gold ee-sheen'
                              : 'ee-btn-royal opacity-90 hover:opacity-100'
                          }`}
                        >
                          {COSMETIC_SLOT_LABELS[slot]}
                        </button>
                      ),
                    )}
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {CLIENT_COSMETICS.filter((c) => c.slot === cosmeticSlot).map((item) => {
                      const unlocked =
                        Boolean(item.free) || progress.unlockedCosmetics.includes(item.id);
                      const selected = isSelectedCosmetic(item.id, item.slot);
                      const canAfford =
                        coins >= item.costCoins && progress.crystals >= item.costCrystals;
                      return (
                        <div
                          key={item.id}
                          className={`ee-relic-card rounded-[22px] p-4 flex flex-col items-center text-center gap-2.5 transition hover:-translate-y-0.5 ${
                            selected ? '!border-[#FEF08A] ring-2 ring-[#FACC15]/55' : ''
                          }`}
                        >
                          <div
                            className="h-24 w-24 rounded-2xl border-2 border-[#FEF08A]/65 flex items-center justify-center p-2 shadow-inner"
                            style={{
                              background: `radial-gradient(circle, ${item.accent}88 0%, #190529 88%)`,
                            }}
                          >
                            <CosmeticArt id={item.id} name={item.name} className="h-20 w-20" />
                          </div>
                          <div>
                            <p className="font-display text-sm sm:text-base font-black text-[#FEF3C7]">
                              {item.name}
                            </p>
                            <p className="text-xs font-bold text-[#E9D5FF] leading-snug">
                              {item.desc}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={selected || busyAction !== null || (!unlocked && !canAfford)}
                            onClick={() => onCosmetic(item.id)}
                            className={`w-full min-h-[40px] rounded-xl px-4 text-xs font-black cursor-pointer disabled:opacity-60 transition ${
                              selected
                                ? 'border-2 border-[#86EFAC] bg-emerald-600/35 text-[#DCFCE7]'
                                : unlocked
                                  ? 'ee-btn-royal ee-sheen'
                                  : canAfford
                                    ? 'ee-btn-gold ee-sheen'
                                    : 'border border-purple-400/25 bg-[#1B072B] text-purple-300/65'
                            }`}
                          >
                            {selected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="h-4 w-4" /> נבחר
                              </span>
                            ) : unlocked ? (
                              'בחר פריט'
                            ) : (
                              <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <TempleCoinArt className="h-4 w-4" />
                                {item.costCoins}
                                <span>·</span>
                                <TempleCrystalArt className="h-4 w-4" />
                                {item.costCrystals}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 8. LEADERBOARD: CHAMPIONS PODIUM ==================== */}
            {screen === 'leaderboard' && (
              <div className="ee-scroll-in space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBoardTab('all')}
                      className={`min-h-[40px] rounded-xl px-4 text-xs font-black cursor-pointer ${
                        boardTab === 'all' ? 'ee-btn-gold ee-sheen' : 'ee-btn-royal'
                      }`}
                    >
                      כל הזמנים
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardTab('weekly')}
                      className={`min-h-[40px] rounded-xl px-4 text-xs font-black cursor-pointer ${
                        boardTab === 'weekly' ? 'ee-btn-gold ee-sheen' : 'ee-btn-royal'
                      }`}
                    >
                      טורניר שבועי
                    </button>
                  </div>
                  {progress.canClaimWeeklyReward && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={onClaimWeekly}
                      className="ee-btn-gold ee-sheen min-h-[40px] rounded-xl px-4 text-xs font-black cursor-pointer"
                    >
                      אסוף פרס שבועי (מקום #{progress.weeklyRewardRank})!
                    </button>
                  )}
                </div>

                {boardRows.length === 0 ? (
                  <div className="ee-vault-alcove rounded-[24px] py-12 text-center space-y-3">
                    <img
                      src="/assets/eggplant_escape/ui_upg_coin_blessing.png"
                      alt=""
                      draggable={false}
                      className="mx-auto h-24 w-24 object-contain opacity-90"
                    />
                    <p className="text-sm font-bold text-[#E9D5FF]">
                      עדיין אין שיאים בטבלה. היה הראשון לברוח מהמלך אלעד!
                    </p>
                  </div>
                ) : (
                  <>
                    {/* 3-Tier Sculpted Champions Podium */}
                    <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4 pt-6 px-1">
                      {[podiumTop[1], podiumTop[0], podiumTop[2]].map((row, slotIdx) => {
                        if (!row) return <div key={slotIdx} />;
                        const isFirst = row.rank === 1;
                        const isSecond = row.rank === 2;
                        const podiumCls = isFirst
                          ? 'ee-podium-gold min-h-[158px] sm:min-h-[176px]'
                          : isSecond
                            ? 'ee-podium-silver min-h-[128px] sm:min-h-[140px]'
                            : 'ee-podium-bronze min-h-[112px] sm:min-h-[122px]';
                        const textDark = isFirst || isSecond ? 'text-[#1E0830]' : 'text-[#2B0D03]';
                        return (
                          <div
                            key={`${boardTab}_${row.uid}`}
                            className="flex flex-col items-center text-center"
                          >
                            <div className="relative mb-2 flex flex-col items-center">
                              {isFirst && (
                                <img
                                  src={titleCrownBadge}
                                  alt="מקום ראשון"
                                  draggable={false}
                                  className="ee-rare-glow h-10 w-10 rounded-full border-2 border-[#FFFBEB] object-cover -mb-2 z-10"
                                />
                              )}
                              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#FFFBEB] bg-[#2B0942] shadow-md overflow-hidden">
                                <StatueLevelArt
                                  level={row.statueLevel}
                                  alt={`פסל רמה ${row.statueLevel}`}
                                  className="h-10 w-10"
                                />
                              </div>
                            </div>
                            <div
                              className={`w-full rounded-t-[20px] p-2.5 sm:p-3 flex flex-col items-center justify-between gap-1 ${podiumCls} ${textDark}`}
                            >
                              <span className="font-display text-2xl font-black leading-none tabular-nums">
                                #{row.rank}
                              </span>
                              <p className="font-display text-xs sm:text-sm font-black truncate max-w-full">
                                {row.username}
                              </p>
                              <p className="text-xs font-black tabular-nums">
                                {row.bestScore.toLocaleString('he-IL')} נק׳
                              </p>
                              <p className="text-[10px] font-bold opacity-85 tabular-nums">
                                {row.bestDistance} מ׳
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Runners Below Podium */}
                    {restRows.length > 0 && (
                      <div className="space-y-2 pt-2">
                        {restRows.map((row) => {
                          const isMe = row.uid === uid;
                          return (
                            <div
                              key={`${boardTab}_${row.uid}`}
                              className={`ee-relic-card rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-xs sm:text-sm ${
                                isMe ? '!border-[#FEF08A] ring-2 ring-[#FACC15]/45' : ''
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#FACC15]/45 bg-[#1D072E] text-xs font-black text-[#FDE047] tabular-nums">
                                  #{row.rank}
                                </span>
                                <StatueLevelArt
                                  level={row.statueLevel}
                                  alt={`פסל רמה ${row.statueLevel}`}
                                  className="h-9 w-9 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-black text-white truncate">
                                    {row.username}
                                  </div>
                                  <div className="text-[11px] font-bold text-[#D8B4FE] tabular-nums">
                                    פסל רמה {row.statueLevel} · מיומנות {row.skillLevel}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 font-black shrink-0 tabular-nums">
                                <span className="text-[#67E8F9]">{row.bestDistance} מ׳</span>
                                <span className="text-[#FEF08A]">
                                  {row.bestScore.toLocaleString('he-IL')} נק׳
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
