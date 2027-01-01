import { useEffect, useMemo, useState } from 'react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Eye,
  Layers,
  Lock,
  Medal,
  PawPrint,
  ScrollText,
  Shirt,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import type { BattleMission, LeaderboardEntry, UserPrivate } from '../types';
import { ProfileAvatarVisual } from './ProfileAvatarVisual';
import { STORYBOOK_ASSETS } from './storybookTheme';
import { GlossySapphireHeader } from './gameShellTheme';

interface LeaderboardPageProps {
  currentUserUid: string;
  userData?: UserPrivate;
  cardsCount?: number;
  ownedUniqueCount?: number;
  ownedCosmeticsCount?: number;
  petsCount?: number;
  friendsCount?: number;
  discoveredSecretsCount?: number;
  missions: BattleMission[];
  claimingMissionId: string | null;
  onClaimMission: (missionId: string) => Promise<void>;
  onViewCollection: (uid: string) => void;
  onChallengeFriend: (uid: string) => Promise<void>;
  onlineUids: string[];
}

type HubRoom = 'champions' | 'quests' | 'trophies';

function getCountdownToMidnight(): string {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diff = Math.max(0, next.getTime() - now.getTime());
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LeaderboardPage({
  currentUserUid,
  userData,
  cardsCount = 0,
  ownedUniqueCount = 0,
  ownedCosmeticsCount = 0,
  petsCount = 0,
  friendsCount = 0,
  discoveredSecretsCount = 0,
  missions,
  claimingMissionId,
  onClaimMission,
  onViewCollection,
  onChallengeFriend,
  onlineUids,
}: LeaderboardPageProps) {
  const [room, setRoom] = useState<HubRoom>('champions');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(() => getCountdownToMidnight());

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .leaderboard()
      .then((res) => {
        if (active) setEntries(res.entries);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'שגיאה בטעינת הדירוג.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setCountdown(getCountdownToMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const top3 = entries.slice(0, 3);
  const onlineSet = new Set(onlineUids);

  const podiumOrder =
    top3.length === 3
      ? [
          { entry: top3[1], place: 2 as const, heightClass: 'sm:mt-6' },
          { entry: top3[0], place: 1 as const, heightClass: 'sm:mt-0' },
          { entry: top3[2], place: 3 as const, heightClass: 'sm:mt-10' },
        ]
      : top3.map((entry, idx) => ({
          entry,
          place: (idx + 1) as 1 | 2 | 3,
          heightClass: idx === 0 ? 'sm:mt-0' : 'sm:mt-6',
        }));

  const PODIUM_STYLES = {
    1: {
      frame: 'linear-gradient(180deg, #FFF5A6 0%, #FFD02E 42%, #B45309 100%)',
      border: '#4A2400',
      pedestal: 'bg-gradient-to-b from-[#D97706] to-[#92400E] text-[#FFFBEB]',
      badgeBg: 'bg-gradient-to-b from-[#FFF3A1] to-[#FBBF24] text-[#3B1F00] border-[#4A2400]',
      avatarBg: 'from-[#FFF3A1] via-[#FFD233] to-[#D97706] text-[#3B1F00]',
      cardBg: 'linear-gradient(180deg, #FFFDF2 0%, #FEF3C7 100%)',
      icon: Crown,
      shadow: 'inset 0 3px 0 rgba(255,255,255,0.82), 0 9px 0 #4A2400, 0 22px 36px rgba(0,12,48,0.5)',
      label: 'אלוף הטורניר',
    },
    2: {
      frame: 'linear-gradient(180deg, #F8FAFC 0%, #CBD5E1 46%, #64748B 100%)',
      border: '#1E293B',
      pedestal: 'bg-gradient-to-b from-[#64748B] to-[#334155] text-[#F8FAFC]',
      badgeBg: 'bg-gradient-to-b from-[#F1F5F9] to-[#CBD5E1] text-[#0F172A] border-[#334155]',
      avatarBg: 'from-[#F1F5F9] via-[#CBD5E1] to-[#64748B] text-[#0F172A]',
      cardBg: 'linear-gradient(180deg, #FFFFFF 0%, #E8F1FA 100%)',
      icon: Medal,
      shadow: 'inset 0 3px 0 rgba(255,255,255,0.85), 0 7px 0 #1E293B, 0 18px 28px rgba(0,12,48,0.45)',
      label: 'מקום שני',
    },
    3: {
      frame: 'linear-gradient(180deg, #FDE6CC 0%, #EA8A3C 48%, #9A3412 100%)',
      border: '#431407',
      pedestal: 'bg-gradient-to-b from-[#C2410C] to-[#7C2D12] text-[#FFF7ED]',
      badgeBg: 'bg-gradient-to-b from-[#FFEDD5] to-[#FDBA74] text-[#431407] border-[#7C2D12]',
      avatarBg: 'from-[#FED7AA] via-[#EA8A3C] to-[#9A3412] text-white',
      cardBg: 'linear-gradient(180deg, #FFFBF5 0%, #FFEDD5 100%)',
      icon: Award,
      shadow: 'inset 0 3px 0 rgba(255,255,255,0.72), 0 7px 0 #431407, 0 18px 28px rgba(0,12,48,0.45)',
      label: 'מקום שלישי',
    },
  };

  const completedCount = missions.filter((m) => m.progress >= m.target).length;
  const unclaimedReadyCount = missions.filter((m) => m.progress >= m.target && !m.claimed).length;
  const claimedCount = missions.filter((m) => m.claimed).length;

  /** Real Trophy Hall Achievements computed strictly from live player data (zero fabricated values) */
  const trophies = useMemo(() => {
    const wins = userData?.winsCount || 0;
    const packs = userData?.packsOpened || 0;
    const level = userData?.level || 1;
    const streak = userData?.bestWinStreak || 0;
    const dailyStreak = userData?.dailyStreak || 0;
    const rating = userData?.rating || 1000;
    const collectorTarget = Math.max(5, Math.min(cardsCount || 10, 10));

    return [
      {
        id: 'first_victory',
        title: 'ניצחון ראשון בזירה',
        description: 'נצח בקרב קלפים אחד בדוג׳ו.',
        current: Math.min(wins, 1),
        target: 1,
        icon: Swords,
        tier: 'bronze' as const,
      },
      {
        id: 'arena_veteran',
        title: 'אלוף הקרבות',
        description: 'צבור 5 ניצחונות בקרבות מול שחקנים.',
        current: Math.min(wins, 5),
        target: 5,
        icon: Trophy,
        tier: 'gold' as const,
      },
      {
        id: 'hot_streak',
        title: 'רצף ניצחונות לוהט',
        description: 'השג רצף שיא של 3 ניצחונות רצופים.',
        current: Math.min(streak, 3),
        target: 3,
        icon: Crown,
        tier: 'gold' as const,
      },
      {
        id: 'rating_climb',
        title: 'כוכב הדירוג',
        description: 'הגע לדירוג 1100 בטבלת האלופים.',
        current: Math.min(rating, 1100),
        target: 1100,
        icon: Medal,
        tier: 'silver' as const,
      },
      {
        id: 'card_collector',
        title: 'אספן קלפים נלהב',
        description: `אסוף ${collectorTarget} קלפים ייחודיים באלבום.`,
        current: Math.min(ownedUniqueCount, collectorTarget),
        target: collectorTarget,
        icon: Layers,
        tier: 'silver' as const,
      },
      {
        id: 'pack_hunter',
        title: 'פותח האוצרות',
        description: 'פתח 5 חבילות קלפים בבזאר.',
        current: Math.min(packs, 5),
        target: 5,
        icon: Sparkles,
        tier: 'bronze' as const,
      },
      {
        id: 'fashion_star',
        title: 'אייקון אופנה',
        description: 'החזק 5 פריטי לבוש או אביזרים.',
        current: Math.min(ownedCosmeticsCount, 5),
        target: 5,
        icon: Shirt,
        tier: 'silver' as const,
      },
      {
        id: 'pet_friend',
        title: 'חבר של החיות',
        description: 'אמץ לפחות חיית מחמד אחת בדוגי-סטייל.',
        current: Math.min(petsCount, 1),
        target: 1,
        icon: PawPrint,
        tier: 'bronze' as const,
      },
      {
        id: 'social_butterfly',
        title: 'לב הקהילה',
        description: 'התחבר ל-3 חברים בעולם GAMEZONE.',
        current: Math.min(friendsCount, 3),
        target: 3,
        icon: Users,
        tier: 'silver' as const,
      },
      {
        id: 'secret_explorer',
        title: 'חוקר הסודות',
        description: 'גלה לפחות סוד נסתר אחד במפת העולמות.',
        current: Math.min(discoveredSecretsCount, 1),
        target: 1,
        icon: Compass,
        tier: 'gold' as const,
      },
      {
        id: 'level_five',
        title: 'גיבור ותיק',
        description: 'הגע לרמה 5 במשחק.',
        current: Math.min(level, 5),
        target: 5,
        icon: Award,
        tier: 'silver' as const,
      },
      {
        id: 'daily_visitor',
        title: 'אורח קבוע',
        description: 'שמור על רצף כניסות של 3 ימים.',
        current: Math.min(dailyStreak, 3),
        target: 3,
        icon: ScrollText,
        tier: 'bronze' as const,
      },
    ].map((t) => ({ ...t, unlocked: t.current >= t.target }));
  }, [
    userData,
    cardsCount,
    ownedUniqueCount,
    ownedCosmeticsCount,
    petsCount,
    friendsCount,
    discoveredSecretsCount,
  ]);

  const unlockedTrophiesCount = trophies.filter((t) => t.unlocked).length;

  const TIER_TROPHY_STYLES = {
    gold: {
      cupBg: 'from-[#FFF6B8] via-[#FBBF24] to-[#B45309]',
      border: '#5C2D00',
      label: 'זהב',
    },
    silver: {
      cupBg: 'from-[#FFFFFF] via-[#CBD5E1] to-[#64748B]',
      border: '#1E293B',
      label: 'כסף',
    },
    bronze: {
      cupBg: 'from-[#FFEDD5] via-[#EA8A3C] to-[#9A3412]',
      border: '#431407',
      label: 'ארד',
    },
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Three Distinct In-World Room Switcher Signposts */}
      <div
        role="tablist"
        aria-label="חדרי היכל האלופים"
        className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 p-2 rounded-[22px] border-2 border-[#002B82]"
        style={{
          background: 'linear-gradient(180deg, rgba(0,48,130,0.88) 0%, rgba(0,30,90,0.92) 100%)',
          boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.2), 0 8px 18px rgba(0,0,0,0.32)',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={room === 'champions'}
          onClick={() => setRoom('champions')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-2xl text-xs sm:text-sm font-black border-2 transition-all cursor-pointer whitespace-nowrap ${
            room === 'champions'
              ? 'bg-gradient-to-b from-[#FFF3A1] via-[#FBBF24] to-[#D97706] text-[#3B1F00] border-[#4A2400] shadow-[0_3px_0_#4A2400]'
              : 'bg-[#003E9E]/80 text-[#E5F2FF] border-[#002568] hover:bg-[#0052CC]'
          }`}
        >
          <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
          דירוג וטורנירים
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={room === 'quests'}
          onClick={() => setRoom('quests')}
          className={`relative inline-flex items-center gap-2 px-4 min-h-[42px] rounded-2xl text-xs sm:text-sm font-black border-2 transition-all cursor-pointer whitespace-nowrap ${
            room === 'quests'
              ? 'bg-gradient-to-b from-[#FFF3A1] via-[#FBBF24] to-[#D97706] text-[#3B1F00] border-[#4A2400] shadow-[0_3px_0_#4A2400]'
              : 'bg-[#003E9E]/80 text-[#E5F2FF] border-[#002568] hover:bg-[#0052CC]'
          }`}
        >
          <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
          משימות יומיות
          {unclaimedReadyCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 border-2 border-white text-[10px] font-black font-num text-white shadow">
              {unclaimedReadyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={room === 'trophies'}
          onClick={() => setRoom('trophies')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-2xl text-xs sm:text-sm font-black border-2 transition-all cursor-pointer whitespace-nowrap ${
            room === 'trophies'
              ? 'bg-gradient-to-b from-[#FFF3A1] via-[#FBBF24] to-[#D97706] text-[#3B1F00] border-[#4A2400] shadow-[0_3px_0_#4A2400]'
              : 'bg-[#003E9E]/80 text-[#E5F2FF] border-[#002568] hover:bg-[#0052CC]'
          }`}
        >
          <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
          הישגים ({unlockedTrophiesCount}/{trophies.length})
        </button>
      </div>

      {/* ============================================================
          TAB 1: CHAMPIONS LEADERBOARD
      ============================================================ */}
      {room === 'champions' && (
        <section className="space-y-5">
          <GlossySapphireHeader
            variant="sapphire"
            icon={
              <img
                src={STORYBOOK_ASSETS.trophyEmblem}
                alt="סמל טורניר ודירוג"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            }
            title="היכל האלופים והטורנירים"
            subtitle="אצטדיון העילית של GAMEZONE — טיפוס לפודיום הזהב, צפייה באוספים ואתגר חברים לקרב."
            rightSlot={
              entries.length > 0 ? (
                <div className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] border-[2.5px] border-[#4A2400] px-4 min-h-[42px] text-xs sm:text-sm font-black font-num text-[#3B1F00] shadow-[0_3px_0_#4A2400] whitespace-nowrap">
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  סה״כ {entries.length} מדורגים
                </div>
              ) : undefined
            }
          />

          {/* Sculpted Gold / Silver / Bronze Stadium Podium */}
          {!loading && top3.length > 0 && (
            <section
              className="grid sm:grid-cols-3 gap-4 sm:gap-5 items-end pt-2 pb-1"
              aria-label="שלושת המובילים"
            >
              {podiumOrder.map(({ entry, place, heightClass }) => {
                const ps = PODIUM_STYLES[place];
                const Icon = ps.icon;
                const isMe = entry.uid === currentUserUid;
                const total = entry.winsCount + entry.lossesCount + entry.drawsCount;
                const rate = total > 0 ? Math.round((entry.winsCount / total) * 100) : 0;
                const isOnline = entry.online || onlineSet.has(entry.uid);
                return (
                  <div
                    key={entry.uid}
                    className={`rounded-[26px] border-[3.5px] overflow-hidden flex flex-col ${heightClass} ${
                      isMe ? 'ring-4 ring-amber-300/90' : ''
                    }`}
                    style={{
                      background: ps.frame,
                      borderColor: ps.border,
                      boxShadow: ps.shadow,
                    }}
                  >
                    <div
                      className="m-2 rounded-[18px] border-[2.5px] p-4 space-y-3.5 text-[#1A2B4C]"
                      style={{ background: ps.cardBg, borderColor: ps.border }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-0.5 text-xs font-black font-num ${ps.badgeBg}`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          מקום #{entry.rank}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#1A3B7A] to-[#0D2149] border-2 border-[#091632] px-2.5 py-0.5 font-num text-sm font-black text-[#FFE066] shadow-inner">
                          ★ {entry.rating}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {entry.avatarKey === 'avatar_dragon' || entry.avatarKey === 'avatar_phoenix' ? (
                          <ProfileAvatarVisual visualKey={entry.avatarKey} size="sm" theme="storybook" />
                        ) : (
                          <div
                            className={`w-12 h-12 shrink-0 rounded-2xl border-[2.5px] bg-gradient-to-b ${ps.avatarBg} flex items-center justify-center font-display text-xl font-black shadow`}
                            style={{ borderColor: ps.border }}
                          >
                            {entry.username.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-num font-black text-[#12264A] truncate text-sm sm:text-base" dir="ltr">
                              {entry.username}
                            </span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full border border-[#12264A] shrink-0 ${
                                isOnline ? 'bg-[#22C55E] shadow-[0_0_6px_#22C55E]' : 'bg-[#94A3B8]'
                              }`}
                              title={isOnline ? 'מחובר' : 'מנותק'}
                            />
                          </div>
                          <div className="text-[11px] font-bold text-[#355280] font-num">
                            רמה {entry.level} · {entry.winsCount} ניצחונות ({rate}%)
                            {isMe && <span className="text-[#B45309] font-black mr-1.5">(אתה)</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-300/80">
                        <button
                          type="button"
                          onClick={() => onViewCollection(entry.uid)}
                          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FFFFFF] to-[#E6EFFA] hover:brightness-105 text-[#12264A] border-2 border-[#233E6E] text-xs font-black cursor-pointer shadow-[0_2px_0_#233E6E] whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          צפה באוסף
                        </button>
                        {entry.isFriend && entry.uid !== currentUserUid && (
                          <button
                            type="button"
                            onClick={() => void onChallengeFriend(entry.uid)}
                            className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#B45309] text-white border-2 border-[#4A2400] text-xs font-black cursor-pointer shadow-[0_2px_0_#4A2400]"
                            title="אתגר לקרב"
                          >
                            <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className={`${ps.pedestal} py-2 text-center font-display text-sm font-black tracking-wide border-t-[2.5px]`}
                      style={{ borderColor: ps.border, textShadow: '0 1.5px 0 rgba(0,0,0,0.35)' }}
                    >
                      {ps.label}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Marble & Royal-Navy Standings Board */}
          <section
            className="rounded-[24px] border-[3.5px] border-[#9A6E1C] overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #FFFDF7 0%, #F2ECDE 100%)',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.9), 0 8px 0 rgba(64,42,8,0.48), 0 18px 34px rgba(0,10,36,0.42)',
            }}
          >
            <div className="overflow-x-auto">
              {loading ? (
                <div className="p-12 text-center text-sm font-extrabold text-[#3E2C12]" role="status">
                  טוען את לוח האלופים...
                </div>
              ) : error ? (
                <div className="p-12 text-center text-sm font-black text-rose-700">{error}</div>
              ) : entries.length === 0 ? (
                <div className="p-12 text-center text-sm font-extrabold text-[#3E2C12]">
                  אין שחקנים מדורגים עדיין.
                </div>
              ) : (
                <table className="w-full text-sm text-right">
                  <caption className="sr-only">דירוג השחקנים של GAMEZONE</caption>
                  <thead
                    className="text-xs font-black text-[#FFF8E2] border-b-[3px] border-[#C8922A]"
                    style={{
                      background: 'linear-gradient(180deg, #214B96 0%, #14326B 55%, #0B204A 100%)',
                      textShadow: '0 1.5px 0 rgba(0,0,0,0.4)',
                    }}
                  >
                    <tr>
                      <th scope="col" className="px-4 py-3.5">#</th>
                      <th scope="col" className="px-4 py-3.5">שחקן</th>
                      <th scope="col" className="px-4 py-3.5">דירוג</th>
                      <th scope="col" className="px-4 py-3.5">רמה</th>
                      <th scope="col" className="px-4 py-3.5">מאזן (נ/ה/ת)</th>
                      <th scope="col" className="px-4 py-3.5">אחוז ניצחון</th>
                      <th scope="col" className="px-4 py-3.5">אוסף</th>
                      <th scope="col" className="px-4 py-3.5">פעולות</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFD2B5] text-[#1A2B4C]">
                    {entries.map((entry, idx) => {
                      const isMe = entry.uid === currentUserUid;
                      const total = entry.winsCount + entry.lossesCount + entry.drawsCount;
                      const rate = total > 0 ? Math.round((entry.winsCount / total) * 100) : 0;
                      const isOnline = entry.online || onlineSet.has(entry.uid);
                      return (
                        <tr
                          key={entry.uid}
                          className={`transition-colors ${
                            isMe
                              ? 'bg-gradient-to-l from-[#FEF3C7] via-[#FFFBEB] to-[#FEF3C7]/90 font-bold ring-2 ring-inset ring-[#D97706]'
                              : idx % 2 === 1
                                ? 'bg-[#F6F0E2]/85 hover:bg-[#ECE2CA]'
                                : 'bg-[#FFFDF7] hover:bg-[#ECE2CA]'
                          }`}
                        >
                          <td className="px-4 py-3 font-num font-black">
                            <span
                              className={`inline-flex items-center justify-center min-w-[30px] h-7 rounded-lg border-2 text-xs shadow-sm ${
                                entry.rank === 1
                                  ? 'bg-gradient-to-b from-[#FFF3A1] to-[#F59E0B] border-[#5C2D00] text-[#3B1F00]'
                                  : entry.rank === 2
                                    ? 'bg-gradient-to-b from-[#F1F5F9] to-[#CBD5E1] border-[#334155] text-[#0F172A]'
                                    : entry.rank === 3
                                      ? 'bg-gradient-to-b from-[#FFEDD5] to-[#EA8A3C] border-[#7C2D12] text-[#431407]'
                                      : 'bg-[#EDE3CE] border-[#A38754] text-[#4A320C]'
                              }`}
                            >
                              {entry.rank}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full border border-[#12264A] shrink-0 ${
                                  isOnline ? 'bg-[#22C55E] shadow-[0_0_6px_#22C55E]' : 'bg-[#94A3B8]'
                                }`}
                                title={isOnline ? 'מחובר' : 'מנותק'}
                              />
                              <span className="font-num font-black text-[#12264A]" dir="ltr">
                                {entry.username}
                              </span>
                              {isMe && (
                                <span className="text-[11px] font-black text-[#B45309]">(אתה)</span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-num font-black text-[#B45309]">
                            {entry.rating}
                          </td>
                          <td className="px-4 py-3 font-num font-extrabold text-[#233E6E]">
                            {entry.level}
                          </td>
                          <td className="px-4 py-3 font-num font-bold text-[#355280]">
                            {entry.winsCount} / {entry.lossesCount} / {entry.drawsCount}
                          </td>
                          <td className="px-4 py-3 font-num font-black text-[#15803D]">{rate}%</td>
                          <td className="px-4 py-3 font-num font-bold text-[#355280]">
                            {entry.uniqueCards} ייחודיים
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onViewCollection(entry.uid)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#FFFFFF] to-[#E6EFFA] hover:brightness-105 text-[#12264A] border-2 border-[#233E6E] text-xs font-black cursor-pointer shadow-[0_2px_0_#233E6E] whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                אוסף
                              </button>
                              {entry.isFriend && !isMe && (
                                <button
                                  type="button"
                                  onClick={() => void onChallengeFriend(entry.uid)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#F59E0B] to-[#B45309] text-white border-2 border-[#4A2400] text-xs font-black cursor-pointer shadow-[0_2px_0_#4A2400] whitespace-nowrap"
                                >
                                  <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  קרב
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </section>
      )}

      {/* ============================================================
          TAB 2: DAILY MISSIONS
      ============================================================ */}
      {room === 'quests' && (
        <section className="space-y-5">
          <GlossySapphireHeader
            variant="sapphire"
            icon={
              <img
                src={STORYBOOK_ASSETS.questEmblem}
                alt="סמל משימות יומיות"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            }
            title="משימות יומיות"
            subtitle="השלם משימות יומיות ואסוף מטבעות ונקודות ניסיון!"
            rightSlot={
              <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-black">
                <span className="text-sky-100 whitespace-nowrap">
                  הושלמו <strong className="font-num text-[#FFE066]">{completedCount}/{missions.length}</strong>
                  <span className="mx-2 opacity-50" aria-hidden="true">·</span>
                  נאספו <strong className="font-num text-[#86EFAC]">{claimedCount}/{missions.length}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-[#002A78] border-2 border-sky-300/60 px-3.5 py-1.5 text-xs font-num font-black text-white shadow-inner whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-[#FFD84D] shrink-0" aria-hidden="true" />
                  איפוס בעוד {countdown}
                </span>
              </div>
            }
          />

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {missions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
              const done = m.progress >= m.target;
              const readyToClaim = done && !m.claimed;

              return (
                <article
                  key={m.id}
                  className={`rounded-[22px] border-[3px] p-4 flex flex-col justify-between gap-4 bg-white/95 shadow-lg ${
                    readyToClaim
                      ? 'border-amber-400'
                      : m.claimed
                        ? 'border-emerald-400'
                        : 'border-sky-200'
                  }`}
                >
                  <div className="space-y-2.5 text-slate-900">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-black text-slate-900 text-base leading-snug">
                        {m.title}
                      </h3>
                      {m.claimed && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-label="משימה הושלמה" />
                      )}
                      {readyToClaim && (
                        <Sparkles className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-600 leading-relaxed min-h-[38px]">
                      {m.description}
                    </p>

                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                        <span>התקדמות</span>
                        <span className="font-num font-black text-slate-900">
                          {Math.min(m.progress, m.target)} / {m.target}
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-200 border border-slate-300 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            m.claimed
                              ? 'bg-emerald-500'
                              : readyToClaim
                                ? 'bg-amber-400'
                                : 'bg-sky-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-200">
                    <div className="flex items-center justify-between text-xs font-num font-black">
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <GameCoinIcon className="w-4 h-4 shrink-0" />
                        +{m.rewardCoins}
                      </span>
                      <span className="text-sky-700">+{m.rewardXp} XP</span>
                    </div>
                    <button
                      type="button"
                      disabled={!done || m.claimed || claimingMissionId === m.id}
                      onClick={() => void onClaimMission(m.id)}
                      className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-black border-2 transition-all whitespace-nowrap ${
                        m.claimed
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-800 cursor-default'
                          : readyToClaim
                            ? 'bg-gradient-to-b from-[#FFF3A1] via-[#FFD233] to-[#D97706] hover:brightness-105 text-[#3B1F00] border-[#4D2200] shadow-sm cursor-pointer'
                            : 'bg-slate-100 border-slate-300 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {m.claimed
                        ? 'הפרס נאסף ✓'
                        : claimingMissionId === m.id
                          ? 'אוסף פרס...'
                          : readyToClaim
                            ? 'אסוף פרס!'
                            : 'בתהליך'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ============================================================
          TAB 3: ACHIEVEMENTS
      ============================================================ */}
      {room === 'trophies' && (
        <section className="space-y-5">
          <GlossySapphireHeader
            variant="sapphire"
            icon={<Trophy className="w-8 h-8 text-[#002B82]" aria-hidden="true" />}
            title="הישגים וגביעים"
            subtitle="כל הישג מחושב בזמן אמת מההתקדמות שלך במשחק."
            rightSlot={
              <div className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] border-[2.5px] border-[#4A2400] px-4 min-h-[42px] text-xs sm:text-sm font-black font-num text-[#3B1F00] shadow-sm whitespace-nowrap">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                {unlockedTrophiesCount} מתוך {trophies.length} נפתחו
              </div>
            }
          />

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trophies.map((t) => {
              const Icon = t.icon;
              const ts = TIER_TROPHY_STYLES[t.tier];
              const pct = Math.min(100, Math.round((t.current / Math.max(1, t.target)) * 100));

              return (
                <article
                  key={t.id}
                  className={`rounded-[20px] border-2 p-4 flex items-start gap-3.5 bg-white/95 shadow-md ${
                    t.unlocked ? 'border-amber-400' : 'border-slate-200 opacity-90'
                  }`}
                >
                  <div
                    className={`shrink-0 w-13 h-13 rounded-2xl border-2 flex items-center justify-center shadow-sm ${
                      t.unlocked
                        ? `bg-gradient-to-b ${ts.cupBg}`
                        : 'bg-slate-100 text-slate-400 border-slate-300'
                    }`}
                    style={t.unlocked ? { borderColor: ts.border } : undefined}
                  >
                    {t.unlocked ? (
                      <Icon className="w-6 h-6 text-[#3B1F00]" aria-hidden="true" />
                    ) : (
                      <Lock className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`font-display text-base font-black leading-snug ${t.unlocked ? 'text-slate-900' : 'text-slate-600'}`}>
                        {t.title}
                      </h3>
                      <span
                        className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-lg border ${
                          t.unlocked
                            ? 'bg-amber-100 border-amber-400 text-amber-900'
                            : 'bg-slate-100 border-slate-300 text-slate-600'
                        }`}
                      >
                        {ts.label}
                      </span>
                    </div>

                    <p className="text-xs font-medium leading-snug text-slate-600">
                      {t.description}
                    </p>

                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] font-num font-bold">
                        <span className={t.unlocked ? 'text-emerald-700' : 'text-slate-500'}>
                          {t.unlocked ? 'נפתח!' : 'התקדמות'}
                        </span>
                        <span className="text-slate-800">
                          {t.current.toLocaleString('he-IL')} / {t.target.toLocaleString('he-IL')}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200 border border-slate-300 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            t.unlocked ? 'bg-amber-400' : 'bg-sky-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
