import { GameCoinIcon } from './GameCoinIcon';
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  Crown,
  History,
  Layers,
  PackageOpen,
  Swords,
  Target,
  Trophy,
} from 'lucide-react';
import { DAILY_REWARD_AMOUNTS, HERO_ARENA_IMAGE } from '../data/defaultCatalog';
import { canClaimDaily } from '../lib/helpers';
import {
  xpForLevel,
  type BattleMission,
  type CatalogCard,
  type CatalogPack,
  type PageId,
  type PublicProfile,
  type TransactionRecord,
  type UserCardEntry,
  type UserPrivate,
} from '../types';
import { getBackgroundStyle, getSkinAccentClass, ProfileAvatarVisual } from './ProfileAvatarVisual';
import { TradingCard } from './TradingCard';

interface DashboardPageProps {
  userData: UserPrivate;
  profile: PublicProfile;
  packs: CatalogPack[];
  cards: CatalogCard[];
  userCards: Record<string, UserCardEntry>;
  transactions: TransactionRecord[];
  missions: BattleMission[];
  onlineCount: number;
  claimingDaily: boolean;
  claimingMissionId: string | null;
  buyingPackId: string | null;
  onClaimDaily: () => Promise<void>;
  onClaimMission: (missionId: string) => Promise<void>;
  onBuyPack: (pack: CatalogPack) => Promise<void>;
  onNavigate: (page: PageId) => void;
  onSelectCard: (card: CatalogCard) => void;
}

function formatRemaining(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (h > 0) return `${h} שעות ו-${m} דק׳`;
  return `${Math.max(1, m)} דקות`;
}

function getTierMeta(price: number): { label: string; stripe: string; labelClass: string; isLegendary: boolean } {
  if (price >= 900) {
    return {
      label: 'מהדורה אגדית',
      stripe: 'bg-[#D4A853]',
      labelClass: 'text-[#E5C17B]',
      isLegendary: true,
    };
  }
  if (price >= 500) {
    return {
      label: 'סדרה אפית',
      stripe: 'bg-violet-500',
      labelClass: 'text-violet-300',
      isLegendary: false,
    };
  }
  if (price >= 250) {
    return {
      label: 'סדרה נדירה',
      stripe: 'bg-blue-500',
      labelClass: 'text-blue-300',
      isLegendary: false,
    };
  }
  return {
    label: 'סדרה בסיסית',
    stripe: 'bg-slate-500',
    labelClass: 'text-slate-300',
    isLegendary: false,
  };
}

export function DashboardPage({
  userData,
  profile,
  packs,
  cards,
  userCards,
  transactions,
  missions,
  onlineCount,
  onClaimDaily,
  claimingDaily,
  onClaimMission,
  claimingMissionId,
  onBuyPack,
  buyingPackId,
  onNavigate,
  onSelectCard,
}: DashboardPageProps) {
  const xpGoal = xpForLevel(userData.level || 1);
  const xpPct = Math.min(100, Math.round(((userData.xp || 0) / xpGoal) * 100));
  const dailyStatus = useMemo(
    () => canClaimDaily(userData.lastDailyClaimAt),
    [userData.lastDailyClaimAt],
  );

  const stats = useMemo(() => {
    const ownedEntries = Object.values(userCards).filter((e) => e.count > 0);
    const totalOwned = ownedEntries.reduce((sum, e) => sum + e.count, 0);
    const uniqueOwned = ownedEntries.length;
    const totalValue = ownedEntries.reduce((sum, e) => {
      const card = cards.find((c) => c.id === e.cardId);
      return sum + (card ? card.coinValue * e.count : 0);
    }, 0);
    return { totalOwned, uniqueOwned, totalValue };
  }, [userCards, cards]);

  const latestOwnedCards = useMemo(() => {
    const owned = Object.values(userCards)
      .filter((e) => e.count > 0)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 4)
      .map((e) => cards.find((c) => c.id === e.cardId))
      .filter((c): c is CatalogCard => Boolean(c));
    if (owned.length >= 4) return owned;
    const fallback = cards.filter((c) => !owned.some((o) => o.id === c.id)).slice(0, 4 - owned.length);
    return [...owned, ...fallback];
  }, [userCards, cards]);

  const nextStreakDay = ((userData.dailyStreak || 0) % 7) + 1;
  const activePacks = packs.filter((p) => p.active).slice(0, 4);

  return (
    <div className="space-y-10 pb-14">
      {/* Flagship Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0C101A] shadow-[0_24px_56px_rgba(0,0,0,0.5)]">
        <img
          src={HERO_ARENA_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-22 saturate-[0.65]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-l from-[#07090F]/97 via-[#090D16]/92 to-[#0C101A]/82"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-blue-400/35 to-transparent"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-11 grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-medium text-slate-300 tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              <span className="font-num">{onlineCount} שחקנים מחוברים עכשיו</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-200">
                שלום, <strong className="font-num font-semibold text-white" dir="ltr">{profile.username}</strong>
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-[42px] lg:text-[46px] text-white leading-[1.15] tracking-tight">
              זירת קרבות הקלפים של GAMEZONE
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
              אסוף קלפי אש, מים ושלג עם חוזק Card-Jitsu (2–12), התמודד בקרבות אמיתיים אחד-על-אחד בזמן אמת, טפס בטבלת הדירוג והחלף קלפים נדירים עם חברים.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('arena')}
                className="gz-btn-primary min-h-[46px] px-6 py-2.5 text-sm sm:text-[15px]"
              >
                <Swords className="w-4 h-4" aria-hidden="true" />
                היכנס לזירת הקרבות
              </button>
              <button
                type="button"
                onClick={() => onNavigate('packs')}
                className="gz-btn-secondary min-h-[46px] px-6 py-2.5 text-sm sm:text-[15px]"
              >
                <PackageOpen className="w-4 h-4 text-slate-300" aria-hidden="true" />
                לחנות החבילות
              </button>
            </div>
          </div>

          {/* Player Account Card */}
          <div className="lg:col-span-5">
            <div
              className={`rounded-xl p-6 bg-gradient-to-br ${getBackgroundStyle(
                profile.backgroundKey,
              )} border border-white/[0.1] ring-1 ${getSkinAccentClass(profile.skinKey)} relative overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.45)]`}
            >
              {profile.effectKey === 'fx_holo' && (
                <div aria-hidden="true" className="absolute inset-0 holo-sheen opacity-25 pointer-events-none" />
              )}

              <div className="relative z-10 flex items-center gap-4">
                <div className="relative shrink-0">
                  {profile.avatarKey === 'avatar_dragon' || profile.avatarKey === 'avatar_phoenix' ? (
                    <ProfileAvatarVisual visualKey={profile.avatarKey} size="lg" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#111726] border border-white/[0.14] flex items-center justify-center font-display text-2xl text-white">
                      {profile.username.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  {profile.decorationKey === 'deco_crown' && (
                    <Crown
                      className="w-5 h-5 text-[#E5C17B] absolute -top-2.5 left-1/2 -translate-x-1/2"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-medium text-slate-400 tracking-wide">חשבון שחקן פעיל</div>
                  <div className="font-display text-xl sm:text-2xl text-white truncate" dir="ltr">
                    {profile.username}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300 font-num">
                    <span className="text-blue-300 font-semibold">רמה {userData.level || 1}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-[#E5C17B]">דירוג {userData.rating || 1000}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>
                      {userData.winsCount || 0} ניצחונות / {userData.lossesCount || 0} הפסדים
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-num text-slate-400">
                  <span>התקדמות לרמה {(userData.level || 1) + 1}</span>
                  <span>
                    {userData.xp || 0} / {xpGoal} XP
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <div className="relative z-10 mt-5 pt-4 border-t border-white/[0.08] flex items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-slate-400">יתרה זמינה</div>
                  <div className="flex items-center gap-2">
                    <GameCoinIcon className="w-5 h-5" />
                    <span className="font-num text-2xl font-bold text-[#E5C17B] tracking-tight">
                      {(userData.coins || 0).toLocaleString('he-IL')}
                    </span>
                  </div>
                </div>
                <div className="text-left space-y-1">
                  <div className="text-[11px] font-medium text-slate-400">שווי אוסף מוערך</div>
                  <div className="font-num text-base font-semibold text-white">
                    {stats.totalValue.toLocaleString('he-IL')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Financial-grade Metric Strip */}
      <section
        aria-label="סטטיסטיקות שחקן"
        className="gz-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-white/[0.08] overflow-hidden"
      >
        {[
          {
            label: 'יתרת מטבעות',
            value: (userData.coins || 0).toLocaleString('he-IL'),
            sub: 'מטבעות וירטואליים',
            icon: GameCoinIcon,
            valueClass: 'text-[#E5C17B]',
            iconClass: 'w-5 h-5',
          },
          {
            label: 'סה״כ קלפים באוסף',
            value: stats.totalOwned.toLocaleString('he-IL'),
            sub: `${stats.uniqueOwned} מתוך ${cards.length} ייחודיים`,
            icon: Layers,
            valueClass: 'text-white',
            iconClass: 'text-blue-400',
          },
          {
            label: 'חבילות שנפתחו',
            value: (userData.packsOpened || 0).toLocaleString('he-IL'),
            sub: 'פתיחות מאומתות בשרת',
            icon: PackageOpen,
            valueClass: 'text-white',
            iconClass: 'text-violet-400',
          },
          {
            label: 'ניצחונות בזירה',
            value: (userData.winsCount || 0).toLocaleString('he-IL'),
            sub: `דירוג ${userData.rating || 1000} · ${userData.lossesCount || 0} הפסדים`,
            icon: Trophy,
            valueClass: 'text-white',
            iconClass: 'text-slate-300',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="p-5 sm:p-6 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.iconClass} shrink-0`} aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div className={`font-num text-2xl sm:text-[28px] font-bold tracking-tight ${stat.valueClass}`}>
                  {stat.value}
                </div>
                <div className="text-[11px] text-slate-400 font-num">{stat.sub}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Daily Rewards Ladder */}
      <section className="rounded-2xl gz-surface p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl text-white flex items-center gap-2.5">
              <CalendarCheck2 className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
              תגמול כניסה יומי
            </h2>
            <p className="text-sm text-slate-300">
              רצף פעיל של{' '}
              <span className="font-num text-white font-semibold">{userData.dailyStreak || 0}</span>{' '}
              ימים · חזור בכל יום לאסוף עד 250 מטבעות.
            </p>
          </div>
          <button
            type="button"
            onClick={onClaimDaily}
            disabled={!dailyStatus.ready || claimingDaily}
            className="gz-btn-gold min-h-[44px] px-5 py-2.5 text-sm whitespace-nowrap"
          >
            {claimingDaily
              ? 'אוסף פרס...'
              : dailyStatus.ready
                ? `אסוף +${DAILY_REWARD_AMOUNTS[nextStreakDay - 1]} מטבעות`
                : `זמין בעוד ${formatRemaining(dailyStatus.nextMs)}`}
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5 sm:gap-3">
          {DAILY_REWARD_AMOUNTS.map((amt, idx) => {
            const day = idx + 1;
            const completed = day < nextStreakDay || (!dailyStatus.ready && day === nextStreakDay);
            const isToday = dailyStatus.ready && day === nextStreakDay;
            return (
              <div
                key={day}
                aria-label={`יום ${day}, פרס ${amt} מטבעות${completed ? ', נאסף' : isToday ? ', זמין עכשיו' : ''}`}
                className={`rounded-xl px-3 py-3.5 text-center border transition-colors ${
                  isToday
                    ? 'bg-[#D4A853]/[0.1] border-[#D4A853]/65'
                    : completed
                      ? 'bg-blue-500/[0.08] border-blue-400/30'
                      : 'bg-[#07090F]/70 border-white/[0.07]'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-400 flex items-center justify-center gap-1">
                  <span>יום {day}</span>
                  {completed && <Check className="w-3 h-3 text-blue-300" aria-hidden="true" />}
                </div>
                <div
                  className={`font-num text-base sm:text-lg font-bold mt-1.5 ${
                    isToday ? 'text-[#E5C17B]' : completed ? 'text-blue-200' : 'text-slate-200'
                  }`}
                >
                  +{amt}
                </div>
                <div className="text-[10px] font-medium mt-0.5 h-3.5">
                  {isToday ? (
                    <span className="text-[#E5C17B]">זמין היום</span>
                  ) : completed ? (
                    <span className="text-blue-300/90">נאסף</span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Battle Missions Strip */}
      {missions.length > 0 && (
        <section className="rounded-2xl gz-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-display text-xl text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-blue-400" aria-hidden="true" />
                משימות קרב יומיות
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">השלם משימות בקרבות או פתיחת חבילות ואסוף מטבעות וניסיון.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-300 hover:text-white transition-colors cursor-pointer"
            >
              לטבלת הדירוג
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {missions.map((m) => {
              const done = m.progress >= m.target;
              const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
              return (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#07090F]/80 border border-white/[0.08] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                      <span className="truncate">{m.title}</span>
                      <span className="font-num text-slate-400">
                        {Math.min(m.progress, m.target)}/{m.target}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${m.claimed ? 'bg-emerald-500' : done ? 'bg-[#D4A853]' : 'bg-blue-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-num text-slate-400">
                      פרס: <span className="text-[#E5C17B]">+{m.rewardCoins}</span> מטבעות ·{' '}
                      <span className="text-blue-300">+{m.rewardXp} XP</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!done || m.claimed || claimingMissionId === m.id}
                    onClick={() => void onClaimMission(m.id)}
                    className={`w-full min-h-[34px] text-xs font-semibold ${done && !m.claimed ? 'gz-btn-gold' : 'gz-btn-secondary'}`}
                  >
                    {m.claimed ? 'נאסף' : done ? 'אסוף פרס' : 'בתהליך'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Card Packs */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl sm:text-2xl text-white">חבילות קלפים מובחרות</h2>
            <p className="text-xs sm:text-sm text-slate-400">כל חבילה מכילה 5 קלפים בהגרלה מאומתת בשרת</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('packs')}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-blue-300 hover:text-white transition-colors cursor-pointer"
          >
            לכל החבילות
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {activePacks.map((pack) => {
            const affordable = (userData.coins || 0) >= pack.price;
            const tier = getTierMeta(pack.price);
            return (
              <motion.article
                key={pack.id}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
                className="rounded-2xl gz-surface overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className={`h-[2px] w-full ${tier.stripe}`} aria-hidden="true" />
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                      <span className={tier.labelClass}>{tier.label}</span>
                      <span className="text-slate-400 font-num">5 קלפים</span>
                    </div>
                    <h3 className="font-display text-lg text-white">{pack.name}</h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[40px]">
                      {pack.description}
                    </p>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden flex" aria-hidden="true">
                      <div style={{ width: `${pack.oddsCommon}%` }} className="bg-slate-500" />
                      <div style={{ width: `${pack.oddsRare}%` }} className="bg-blue-500" />
                      <div style={{ width: `${pack.oddsEpic}%` }} className="bg-violet-500" />
                      <div style={{ width: `${pack.oddsLegendary}%` }} className="bg-[#D4A853]" />
                    </div>
                    <div className="text-[11px] text-slate-400 font-num">
                      אגדי {pack.oddsLegendary}% · אפי {pack.oddsEpic}% · נדיר {pack.oddsRare}%
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">מחיר חבילה</span>
                    <span className="inline-flex items-center gap-1 font-num font-bold text-[#E5C17B] text-sm">
                      <GameCoinIcon className="w-4 h-4" />
                      {pack.price.toLocaleString('he-IL')}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable || buyingPackId !== null}
                    onClick={() => onBuyPack(pack)}
                    className={`w-full min-h-[42px] py-2 px-4 text-sm ${
                      tier.isLegendary ? 'gz-btn-gold' : 'gz-btn-primary'
                    }`}
                  >
                    {buyingPackId === pack.id ? 'פותח חבילה...' : affordable ? 'רכוש ופתח' : 'יתרה לא מספיקה'}
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Recently Collected Cards & Transaction Ledger */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-xl sm:text-2xl text-white">קלפים אחרונים ובולטים</h2>
              <p className="text-xs sm:text-sm text-slate-400">לחץ על כל קלף להצגת נתונים ופעולות</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-blue-300 hover:text-white transition-colors cursor-pointer"
            >
              לאוסף המלא
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {latestOwnedCards.map((card) => (
              <TradingCard
                key={card.id}
                card={card}
                ownedCount={userCards[card.id]?.count || 0}
                onClick={() => onSelectCard(card)}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl gz-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-lg text-white flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" aria-hidden="true" />
              תנועות אחרונות
            </h2>
            <span className="text-[11px] text-slate-400 font-num">
              {Math.min(transactions.length, 8)} אחרונות
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-sm text-slate-400 py-10 text-center px-5">אין עסקאות עדיין.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {transactions.slice(0, 8).map((tx) => {
                const positive = tx.amount > 0;
                const neutral = tx.amount === 0;
                return (
                  <li
                    key={tx.txId}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm text-slate-100 truncate">{tx.description}</div>
                      <div className="text-[11px] text-slate-400 font-num mt-0.5">
                        יתרה: {tx.balanceAfter.toLocaleString('he-IL')}
                      </div>
                    </div>
                    <span
                      className={`font-num text-xs sm:text-sm font-semibold shrink-0 ${
                        neutral
                          ? 'text-slate-500'
                          : positive
                            ? 'text-emerald-300'
                            : 'text-slate-200'
                      }`}
                    >
                      {neutral ? '—' : positive ? `+${tx.amount.toLocaleString('he-IL')}` : `−${Math.abs(tx.amount).toLocaleString('he-IL')}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
