import { useEffect, useMemo, useState } from 'react';
import { Award, Layers, Shield, Shirt, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { COSMETIC_MAP, COSMETIC_RARITY_META } from '../data/worldCatalog';
import { api } from '../lib/api';
import {
  ELEMENT_LABELS,
  type AchievementItem,
  type CardElement,
  type CatalogCard,
  type PublicProfile,
} from '../types';
import { ElementBadge } from './ElementBadge';
import { FashionItemIcon } from './FashionItemIcon';
import { SnowyPortraitBackdrop } from './SnowyPortraitBackdrop';
import { TradingCard } from './TradingCard';
import { WorldAvatar } from './WorldAvatar';

interface PlayerCollectionModalProps {
  uid: string;
  cards: CatalogCard[];
  currentUserUid: string;
  isFriend?: boolean;
  onClose: () => void;
  onChallenge?: (uid: string) => Promise<void>;
  onSelectCard?: (card: CatalogCard) => void;
}

export function PlayerCollectionModal({
  uid,
  cards,
  currentUserUid,
  isFriend,
  onClose,
  onChallenge,
  onSelectCard,
}: PlayerCollectionModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [ownedCounts, setOwnedCounts] = useState<Record<string, number>>({});
  const [ownedCosmeticsCount, setOwnedCosmeticsCount] = useState<number>(0);
  const [discoveredSecretsCount, setDiscoveredSecretsCount] = useState<number>(0);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [online, setOnline] = useState(false);
  const [elementFilter, setElementFilter] = useState<'all' | CardElement>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void api
      .playerCollection(uid)
      .then((res) => {
        if (!active) return;
        setProfile(res.profile);
        setOwnedCounts(res.ownedCounts);
        setOwnedCosmeticsCount(res.ownedCosmeticsCount || 0);
        setDiscoveredSecretsCount(res.discoveredSecretsCount || 0);
        setAchievements(res.achievements || []);
        setOnline(res.online);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'שגיאה בטעינת האוסף.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  const ownedCards = useMemo(() => {
    return cards
      .filter((c) => (ownedCounts[c.id] || 0) > 0)
      .filter((c) => (elementFilter === 'all' ? true : c.element === elementFilter))
      .sort((a, b) => b.power - a.power);
  }, [cards, ownedCounts, elementFilter]);

  const equippedItems = useMemo(() => {
    if (!profile) return [];
    const ids = [
      profile.avatarHat,
      profile.avatarCostume,
      profile.avatarOutfit,
      profile.avatarShirt,
      profile.avatarPants,
      profile.avatarShoes,
      profile.avatarGlasses,
      profile.avatarAccessory,
    ].filter((id): id is string => Boolean(id && !id.endsWith('_none')));
    const rank = { special: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
    return ids
      .map((id) => COSMETIC_MAP.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => (rank[b.rarity] || 0) - (rank[a.rarity] || 0));
  }, [profile]);

  const totalMatches = profile ? profile.winsCount + profile.lossesCount + profile.drawsCount : 0;
  const winRate =
    profile && totalMatches > 0 ? Math.round((profile.winsCount / totalMatches) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gz-player-collection-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[89vh] flex flex-col rounded-[28px] border-[4px] border-[#002670] p-2 overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #1E9BFF 0%, #0066E0 52%, #003E9E 100%)',
          boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.52), 0 32px 90px rgba(2,12,42,0.78)',
        }}
      >
        <div
          className="px-5 py-4 rounded-t-[20px] border-b-2 border-[#002B82] flex items-center justify-between gap-4"
          style={{
            background: 'linear-gradient(180deg, #0E5AC7 0%, #083B8E 100%)',
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.22)',
          }}
        >
          {profile ? (
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-20 h-20 rounded-2xl border-[3px] border-[#FCD34D] overflow-hidden shrink-0 shadow-lg bg-sky-200 flex items-end justify-center">
                <SnowyPortraitBackdrop />
                <div className="relative z-10 pb-0.5 scale-[0.72] origin-bottom">
                  <WorldAvatar
                    username={profile.username}
                    level={profile.level}
                    avatarSpecies={profile.avatarSpecies}
                    avatarColor={profile.avatarColor}
                    avatarEyeColor={profile.avatarEyeColor}
                    avatarEyes={profile.avatarEyes}
                    avatarExpression={profile.avatarExpression}
                    avatarHat={profile.avatarHat}
                    avatarOutfit={profile.avatarOutfit}
                    avatarShirt={profile.avatarShirt}
                    avatarPants={profile.avatarPants}
                    avatarShoes={profile.avatarShoes}
                    avatarGlasses={profile.avatarGlasses}
                    avatarCostume={profile.avatarCostume}
                    avatarAccessory={profile.avatarAccessory}
                    size="md"
                    showLabel={false}
                  />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2
                    id="gz-player-collection-title"
                    className="font-display text-xl sm:text-2xl text-[#FFF8E2] truncate"
                    dir="ltr"
                  >
                    {profile.username}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      online
                        ? 'text-emerald-200 border-emerald-400/60 bg-emerald-500/25'
                        : 'text-slate-200 border-white/20 bg-white/10'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-slate-400'}`}
                      aria-hidden="true"
                    />
                    {online ? 'מחובר' : 'מנותק'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-sky-100 font-num mt-1">
                  <span>רמה {profile.level}</span>
                  <span aria-hidden="true" className="text-sky-400/50">·</span>
                  <span className="text-[#FDE68A]">דירוג {profile.rating}</span>
                  <span aria-hidden="true" className="text-sky-400/50">·</span>
                  <span>
                    {profile.winsCount} ניצחונות / {profile.lossesCount} הפסדים ({winRate}%)
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <h2 id="gz-player-collection-title" className="font-display text-xl text-white">
              פרופיל ואוסף שחקן
            </h2>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {profile && isFriend && uid !== currentUserUid && onChallenge && (
              <button
                type="button"
                onClick={() => void onChallenge(uid)}
                className="gz-btn-primary px-4 min-h-[40px] text-xs sm:text-sm"
              >
                <Swords className="w-4 h-4" aria-hidden="true" />
                אתגר לקרב
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור חלון אוסף שחקן"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full bg-white/10 border border-white/20 text-slate-100 hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 rounded-b-[20px] bg-gradient-to-b from-[#F4FBFF] to-[#E2F1FF] text-slate-900">
          {loading ? (
            <div className="py-16 text-center text-sm font-bold text-slate-600" role="status">
              טוען את נתוני השחקן והאוסף...
            </div>
          ) : error || !profile ? (
            <div className="py-16 text-center text-sm font-bold text-rose-700">{error || 'לא נמצאו נתונים.'}</div>
          ) : (
            <>
              {/* Stats Grid — Stamp Plaques */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#8B5A2B] p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#6E4926] flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                    קלפים ייחודיים
                  </div>
                  <div className="font-num text-lg font-black text-[#3A200C] mt-0.5">
                    {profile.uniqueCards}/{cards.length}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#8B5A2B] p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#6E4926] flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    סה״כ עותקים
                  </div>
                  <div className="font-num text-lg font-black text-[#3A200C] mt-0.5">{profile.totalCards}</div>
                </div>
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#B45309] p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#92400E] flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                    דירוג זירה
                  </div>
                  <div className="font-num text-lg font-black text-[#92400E] mt-0.5">{profile.rating}</div>
                </div>
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#8B5A2B] p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#6E4926] flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5 text-[#BE123C]" aria-hidden="true" />
                    רצף שיא
                  </div>
                  <div className="font-num text-lg font-black text-[#3A200C] mt-0.5">
                    {profile.bestWinStreak}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#0369A1]/60 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#0369A1] flex items-center gap-1">
                    <Shirt className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                    פריטי אופנה
                  </div>
                  <div className="font-num text-lg font-black text-[#0C3559] mt-0.5">{ownedCosmeticsCount}</div>
                </div>
                <div className="rounded-xl bg-[#FFFDF7] border-2 border-[#B45309]/70 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-[#92400E] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                    סודות שהתגלו
                  </div>
                  <div className="font-num text-lg font-black text-[#78350F] mt-0.5">
                    {discoveredSecretsCount}
                  </div>
                </div>
              </div>

              {/* Equipped Fashion & Special Items */}
              {equippedItems.length > 0 && (
                <div className="rounded-2xl bg-[#FFFDF5]/85 border-2 border-[#A67C4A] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black text-[#5C3618]">
                    <Sparkles className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                    בגדים ואביזרים שהשחקן לובש כרגע
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {equippedItems.map((item) => {
                      const rm = COSMETIC_RARITY_META[item.rarity] || COSMETIC_RARITY_META.common;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 rounded-xl bg-white border-2 px-2.5 py-1.5 shadow-sm"
                          style={{ borderColor: rm.border }}
                        >
                          <div className="w-9 h-9 shrink-0 flex items-center justify-center">
                            <FashionItemIcon item={item} size={36} className="w-full h-full" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 leading-tight">{item.name}</div>
                            <span
                              className="inline-block mt-0.5 text-[9px] font-black text-white rounded px-1.5 py-[1px]"
                              style={{ backgroundColor: rm.badgeBg }}
                            >
                              {rm.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Public Achievements */}
              {achievements.length > 0 && (
                <div className="rounded-2xl bg-[#FFFDF5]/85 border-2 border-[#A67C4A] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black text-[#7C4408]">
                    <Award className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                    הישגים ציבוריים ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {achievements.map((ach) => (
                      <div
                        key={ach.id}
                        className={`rounded-xl border-2 p-2.5 flex items-start gap-2.5 ${
                          ach.unlocked
                            ? 'bg-[#FFFBEB] border-[#D97706] text-[#3A200C]'
                            : 'bg-[#EDE0C4]/70 border-[#B99A70] text-[#7A5A3A] opacity-80'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            ach.unlocked
                              ? 'bg-[#F59E0B] text-[#3B1F00]'
                              : 'bg-[#D6C19D] text-[#6E4F30]'
                          }`}
                        >
                          <Award className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black truncate">{ach.title}</div>
                          <div className="text-[11px] leading-snug opacity-85">{ach.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="סינון אוסף השחקן לפי יסוד"
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#D8BC8E]/80 border-2 border-[#8C6136]"
                >
                  <button
                    type="button"
                    aria-pressed={elementFilter === 'all'}
                    onClick={() => setElementFilter('all')}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                      elementFilter === 'all'
                        ? 'bg-[#5C3114] text-[#FFF8E4]'
                        : 'text-[#4A2C12] hover:bg-[#FFF8E8]/70'
                    }`}
                  >
                    הכל
                  </button>
                  {(['fire', 'water', 'snow'] as CardElement[]).map((el) => (
                    <button
                      key={el}
                      type="button"
                      aria-pressed={elementFilter === el}
                      onClick={() => setElementFilter(el)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        elementFilter === el ? 'bg-[#5C3114] text-[#FFF8E4]' : 'text-[#4A2C12] hover:bg-[#FFF8E8]/70'
                      }`}
                    >
                      <ElementBadge element={el} size="xs" />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-[#6E4926] font-num">
                  מציג {ownedCards.length} קלפים {elementFilter !== 'all' ? `מיסוד ${ELEMENT_LABELS[elementFilter]}` : 'באוסף'}
                </span>
              </div>

              {ownedCards.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-[#A67C4A] bg-[#FFFDF5]/70 py-12 text-center text-sm font-bold text-[#6E4926]">
                  אין קלפים להצגה בסינון הנוכחי.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                  {ownedCards.map((card) => (
                    <TradingCard
                      key={card.id}
                      card={card}
                      ownedCount={ownedCounts[card.id] || 0}
                      onClick={onSelectCard ? () => onSelectCard(card) : undefined}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
