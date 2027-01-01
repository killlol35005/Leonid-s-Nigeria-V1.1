import { useState } from 'react';
import {
  ChevronRight,
  Coins,
  Flame,
  HelpCircle,
  Play,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LAVA_ESCAPE_ASSETS } from '../game/lavaEscape/assets';
import {
  PLATFORM_GUIDE_ITEMS,
  type LavaEscapeLeaderboardRow,
  type LavaEscapeProgressData,
} from '../game/lavaEscape/types';
import type { UserPrivate } from '../types';
import { WorldAvatar } from './WorldAvatar';

const EMBERS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: 4 + ((i * 19.3) % 92),
  top: 56 + ((i * 13.7) % 42),
  size: 4 + (i % 3) * 2.5,
  color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FB923C' : '#F97316',
  dur: `${3.6 + (i % 5) * 0.9}s`,
  delay: `${-((i * 0.85) % 5)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 10)}px`,
}));

interface LavaEscapeTitleScreenProps {
  user: UserPrivate;
  progress: LavaEscapeProgressData;
  leaderboard: LavaEscapeLeaderboardRow[];
  muted: boolean;
  reduceMotion?: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onClose: () => void;
}

function LavaEscapeLogo() {
  return (
    <div className="relative flex flex-col items-center select-none pointer-events-none">
      <div
        aria-hidden="true"
        className="absolute inset-0 -m-6 rounded-full blur-2xl opacity-60"
        style={{
          background:
            'radial-gradient(circle, rgba(254,240,138,0.42) 0%, rgba(249,115,22,0.34) 48%, rgba(28,8,4,0) 76%)',
        }}
      />
      <svg
        viewBox="0 0 640 168"
        className="relative w-[min(92vw,540px)] lg:w-[520px] xl:w-[580px] h-auto overflow-visible"
        role="img"
        aria-label="בריחה מהלבה"
      >
        <defs>
          <linearGradient id="gzLeTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="36%" stopColor="#FBBF24" />
            <stop offset="72%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
          <filter id="gzLeShadow" x="-16%" y="-22%" width="132%" height="155%">
            <feDropShadow dx="0" dy="9" stdDeviation="7" floodColor="#1C0604" floodOpacity="0.9" />
          </filter>
        </defs>
        <g filter="url(#gzLeShadow)">
          <path
            d="M 88 128 Q 320 156 552 128"
            fill="none"
            stroke="#EA580C"
            strokeWidth="12"
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d="M 118 128 Q 320 150 522 128"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <text
            x="320"
            y="102"
            textAnchor="middle"
            direction="rtl"
            style={{
              fontFamily: '"Secular One", "Rubik", sans-serif',
              fontSize: '86px',
              fontWeight: 900,
              fill: 'url(#gzLeTextGrad)',
              stroke: '#431407',
              strokeWidth: '16px',
              strokeLinejoin: 'round',
              paintOrder: 'stroke fill',
              letterSpacing: '-1px',
            }}
          >
            בריחה מהלבה
          </text>
        </g>
      </svg>
    </div>
  );
}

export function LavaEscapeTitleScreen({
  user,
  progress,
  leaderboard,
  muted,
  reduceMotion = false,
  onToggleMute,
  onStart,
  onClose,
}: LavaEscapeTitleScreenProps) {
  const [infoTab, setInfoTab] = useState<'none' | 'guide' | 'records'>('none');

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] overflow-hidden bg-[#1C0604] text-white select-none"
    >
      {/* Full-bleed illustrated active volcano artwork */}
      <img
        src={LAVA_ESCAPE_ASSETS.titleBg}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      {/* Warm depth scrim preserving bright volcanic core while keeping UI crisp */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,4,6,0.68) 0%, rgba(16,4,6,0.18) 38%, rgba(28,8,4,0.22) 72%, rgba(24,6,4,0.72) 100%)',
        }}
      />

      {/* Rising volcanic embers */}
      {!reduceMotion && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          {EMBERS.map((e) => (
            <span
              key={e.id}
              className="gz-lava-escape-ember absolute rounded-full"
              style={{
                left: `${e.left}%`,
                top: `${e.top}%`,
                width: e.size,
                height: e.size,
                background: e.color,
                boxShadow: `0 0 8px ${e.color}`,
                ['--ember-dur' as string]: e.dur,
                ['--ember-drift' as string]: e.drift,
                animationDelay: e.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Quiet top bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-6 pt-3 sm:pt-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#2A0B06]/80 hover:bg-[#3F120A]/90 border border-amber-300/40 text-amber-100 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>חזרה לאי</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-[#2A0B06]/75 border border-amber-300/25 text-xs sm:text-sm font-bold text-amber-100 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Coins className="w-4 h-4 text-amber-300" />
              {user.coins.toLocaleString('he-IL')}
            </span>
            <span className="text-amber-300/40">|</span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="w-4 h-4 text-orange-300" />
              {progress.bestHeight.toLocaleString('he-IL')} מ׳
            </span>
          </div>
          <button
            type="button"
            onClick={() => setInfoTab('guide')}
            aria-label="הוראות משחק"
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[#2A0B06]/80 hover:bg-[#3F120A]/90 border border-amber-300/35 text-amber-100 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">הוראות</span>
          </button>
          <button
            type="button"
            onClick={() => setInfoTab('records')}
            aria-label="טבלת שיאים"
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-[#2A0B06]/80 hover:bg-[#3F120A]/90 border border-amber-300/35 text-amber-100 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-orange-300" />
            <span className="hidden sm:inline">שיאים</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'בטל השתקה' : 'השתק צלילים'}
            className="inline-flex items-center justify-center w-[42px] h-[42px] rounded-xl bg-[#2A0B06]/80 hover:bg-[#3F120A]/90 border border-amber-300/35 text-amber-100 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main focal showcase: Logo + live customized GAMEZONE avatar on floating volcanic rock + dominant Play CTA */}
      <main className="relative z-10 flex flex-col items-center justify-between h-[calc(100%-70px)] px-4 pt-2 sm:pt-5 pb-6 sm:pb-8">
        <div className="flex flex-col items-center gap-1 sm:gap-2">
          <LavaEscapeLogo />
          <p className="text-sm sm:text-base font-bold text-amber-100/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] text-center max-w-md">
            הלבה עולה במהירות! קפוץ בין סלעי הבזלת וטפס הכי גבוה שאפשר.
          </p>
        </div>

        {/* Live preview of the player's actual GAMEZONE character standing on a floating volcanic stone */}
        <div className={`relative flex flex-col items-center my-auto pointer-events-none [&_*]:pointer-events-none ${!reduceMotion ? 'gz-lava-escape-float' : ''}`}>
          <div className="relative z-10 mb-[-32px]">
            <WorldAvatar
              username={user.username}
              level={user.level}
              avatarSpecies={user.avatarSpecies}
              avatarColor={user.avatarColor}
              avatarEyeColor={user.avatarEyeColor}
              avatarEyes={user.avatarEyes}
              avatarExpression={user.avatarExpression}
              avatarHat={user.avatarHat}
              avatarOutfit={user.avatarOutfit}
              avatarShirt={user.avatarShirt}
              avatarPants={user.avatarPants}
              avatarShoes={user.avatarShoes}
              avatarGlasses={user.avatarGlasses}
              avatarCostume={user.avatarCostume}
              avatarAccessory={user.avatarAccessory}
              facing="right"
              size="lg"
              showLabel={false}
              isSelf
            />
          </div>
          <img
            src={LAVA_ESCAPE_ASSETS.platSolid}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-[178px] sm:w-[216px] h-auto object-contain drop-shadow-[0_14px_20px_rgba(12,2,2,0.85)] pointer-events-none"
          />
        </div>

        {/* Dominant Play CTA + subtle controls line */}
        <div className="flex flex-col items-center gap-3 w-full max-w-sm">
          <button
            type="button"
            onClick={onStart}
            className="group relative w-full sm:w-auto min-w-[248px] min-h-[58px] inline-flex items-center justify-center gap-3 px-10 rounded-2xl border-[3px] border-[#431407] bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#EA580C] text-[#431407] text-xl sm:text-2xl font-black shadow-[0_6px_0_#7C2D12,0_16px_32px_rgba(234,88,12,0.45)] hover:brightness-105 active:translate-y-1 active:shadow-[0_2px_0_#7C2D12] transition-all cursor-pointer"
            style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
          >
            <Play className="w-6 h-6 fill-[#431407]" />
            <span>שחק עכשיו</span>
          </button>

          <p className="text-xs sm:text-sm font-bold text-amber-100/85 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            חיצים / A-D לתזוזה · רווח / חץ למעלה לקפיצה (וגם קפיצה כפולה באוויר!)
          </p>
        </div>
      </main>

      {/* Guide Modal */}
      {infoTab === 'guide' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-[#220905]/95 p-5 sm:p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setInfoTab('none')}
              aria-label="סגור הוראות"
              className="absolute left-4 top-4 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h2
              className="text-2xl font-black text-amber-300 mb-3"
              style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
            >
              איך בורחים מהלבה?
            </h2>
            <p className="text-sm text-amber-100/90 mb-5 leading-relaxed">
              נווט עם <strong>חיצי ימין ושמאל</strong> (או A/D) וקפוץ עם <strong>רווח</strong> או{' '}
              <strong>חץ למעלה</strong> (או W). בנייד תוכל להשתמש בכפתורי המגע בתחתית המסך.
            </p>

            <h3 className="text-sm font-black text-orange-300 mb-3">סוגי המדרגות</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {PLATFORM_GUIDE_ITEMS.map((item) => (
                <div
                  key={item.kind}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#341008]/85 border border-amber-300/20"
                >
                  <img
                    src={item.sprite}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-amber-100">{item.name}</div>
                    <div className="text-xs text-amber-100/75 leading-snug">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <h3 className="text-sm font-black text-orange-300 mb-3">סכנות ופריטים</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#341008]/85 border border-red-400/25">
                <img src={LAVA_ESCAPE_ASSETS.hazardBoulder} alt="" referrerPolicy="no-referrer" className="w-10 h-12 object-contain shrink-0" />
                <div>
                  <div className="text-sm font-black text-red-200 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" /> סלעים בוערים ולהבות
                  </div>
                  <div className="text-xs text-amber-100/75">התראה מופיעה לפני הפגיעה – התחמק!</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#341008]/85 border border-cyan-400/25">
                <img src={LAVA_ESCAPE_ASSETS.pickupShield} alt="" referrerPolicy="no-referrer" className="w-11 h-12 object-contain shrink-0" />
                <div>
                  <div className="text-sm font-black text-cyan-200 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" /> מגן פניקס
                  </div>
                  <div className="text-xs text-amber-100/75">סופג פגיעה אחת או מציל מהלבה!</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Records / Leaderboard Modal */}
      {infoTab === 'records' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-[#220905]/95 p-5 sm:p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setInfoTab('none')}
              aria-label="סגור טבלת שיאים"
              className="absolute left-4 top-4 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h2
              className="text-2xl font-black text-amber-300 mb-4"
              style={{ fontFamily: '"Secular One", "Rubik", sans-serif' }}
            >
              שיאי בריחה מהלבה
            </h2>

            <div className="grid grid-cols-3 gap-2 mb-5 text-center tabular-nums">
              <div className="p-3 rounded-2xl bg-[#341008]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">שיא ניקוד</div>
                <div className="text-lg font-black text-amber-300">{progress.bestScore.toLocaleString('he-IL')}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#341008]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">שיא גובה</div>
                <div className="text-lg font-black text-orange-300">{progress.bestHeight.toLocaleString('he-IL')} מ׳</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#341008]/90 border border-amber-300/20">
                <div className="text-xs text-amber-200/75">קריסטלים</div>
                <div className="text-lg font-black text-yellow-200">{progress.totalGems.toLocaleString('he-IL')}</div>
              </div>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-center text-sm text-amber-100/70 py-6">
                עדיין אין שיאים – היה הראשון לטפס!
              </p>
            ) : (
              <ul className="space-y-2 tabular-nums">
                {leaderboard.map((row, idx) => (
                  <li
                    key={row.uid}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border ${
                      row.uid === user.uid
                        ? 'bg-amber-500/20 border-amber-300/55'
                        : 'bg-[#341008]/75 border-amber-300/15'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center font-black text-amber-300">{idx + 1}</span>
                      <span className="font-bold text-amber-50 truncate">{row.username}</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm shrink-0">
                      <span className="text-orange-300 font-bold">{row.bestHeight.toLocaleString('he-IL')} מ׳</span>
                      <span className="text-amber-200 font-black">{row.bestScore.toLocaleString('he-IL')}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
