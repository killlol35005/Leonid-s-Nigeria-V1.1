import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Crown,
  Gamepad2,
  HelpCircle,
  Menu,
  MessageSquare,
  Newspaper,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

export type SiteNavModal = 'about' | 'games' | 'rules' | 'news' | 'discord' | 'support' | null;

interface SiteTopNavProps {
  /** True only when the user is actively logged into the live game world. */
  isPlaying: boolean;
  /** Shows/triggers moving straight to login/play when outside the game. */
  onPlayNow?: () => void;
  /** Optional logo action when outside the game (e.g., return to start screen). */
  onLogoClick?: () => void;
  /** Optional reduced motion preference. */
  reduceMotion?: boolean;
}

const LATEST_UPDATES = [
  {
    tag: 'חדש',
    title: 'עיצוב מחדש לחנות המתנות',
    desc: 'חנות המתנות במרכז העיירה עוצבה מחדש לחלוטין עם חלל מואר, שלג בחלונות, פנסים וויטרינת אספנות.',
  },
  {
    tag: 'משחקון',
    title: 'מסך סיום חדש למקדש החצילים',
    desc: 'מסך סיכום ברור ומעוצב עם דמות המלך אלעד, הדגשת המרחק והשיא החדש, והפרדה נקייה בין פרסים לנתוני הריצה.',
  },
  {
    tag: 'מולטיפלייר',
    title: 'קרבות אונליין באלוף הזירה',
    desc: 'אפשרות להזמין חבר או לחפש יריב אקראי בזמן אמת ולשחק זה מול זה באותה זירה עם סנכרון מלא.',
  },
  {
    tag: 'עולם',
    title: 'שדרוג אובייקטי הפרסים והמסגרת',
    desc: 'כל תיבות האוצר והחפצים הסודיים קיבלו עיצוב מאויר ייחודי, והמשחק כולו מוצג במסגרת כחולה מעוגלת ונקייה.',
  },
] as const;

const COMMUNITY_RULES = [
  'כבדו את כל השחקנים — בלי קללות, הצקות או ספאם בצ׳אט.',
  'שמרו על הפרטיות שלכם ואל תשתפו סיסמאות או פרטים אישיים.',
  'שחקו בהוגנות בכל המשחקונים, הזירות והדו-קרבות.',
  'שמרו על קוד השחזור של החשבון במקום בטוח למקרה שתשכחו סיסמה.',
] as const;

const SUPPORT_FAQ = [
  {
    q: 'שכחתי את הסיסמה לחשבון שלי',
    a: 'במסך ההתחברות לחצו על "שכחתי סיסמה", הזינו את שם המשתמש ואת קוד השחזור האישי שקיבלתם בהרשמה ובחרו סיסמה חדשה.',
  },
  {
    q: 'איך מסתובבים בעולם המשחק?',
    a: 'פשוט לחצו על כל נקודה ברצפה או על המבנים והדלתות כדי ללכת ולהיכנס לחנויות, לאיים ולמשחקונים.',
  },
  {
    q: 'איך פותחים חבילות קלפים או צופים באוסף?',
    a: 'היכנסו לחנות המתנות או לחנות הקלפים, או השתמשו בכפתורי הממשק שלמטה כדי לפתוח חבילות ולנהל את האוסף שלכם.',
  },
  {
    q: 'אפשר לשחק נגד חברים אונליין?',
    a: 'כן! במשחק "אלוף הזירה" ובדוג׳ו הקלפים אפשר לשחק בזמן אמת מול חברים ומול שחקנים מחוברים.',
  },
] as const;

export function SiteTopNav({
  isPlaying,
  onPlayNow,
  onLogoClick,
  reduceMotion = false,
}: SiteTopNavProps) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<SiteNavModal>(null);
  const aboutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAboutOpen(false);
        setMobileMenuOpen(false);
        setActiveModal(null);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (aboutRef.current && !aboutRef.current.contains(e.target as Node)) {
        setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const openModal = (modal: SiteNavModal) => {
    setAboutOpen(false);
    setMobileMenuOpen(false);
    setActiveModal(modal);
  };

  return (
    <>
      <header
        dir="rtl"
        className="gz-cp-topnav shrink-0 relative z-[70] w-full h-[58px] sm:h-[64px] select-none"
      >
        <div className="relative z-10 max-w-[1460px] mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
          {/* SIDE 1 (Right in RTL): GAMEZONE Stacked Arcade Logo */}
          <button
            type="button"
            onClick={() => {
              setAboutOpen(false);
              setMobileMenuOpen(false);
              onLogoClick?.();
            }}
            className="group relative shrink-0 flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF] rounded-xl px-1.5 py-0.5 whitespace-nowrap"
            aria-label="GAMEZONE - ראשי"
          >
            <div className="flex flex-col items-center leading-none transition-transform duration-150 group-hover:scale-[1.04]">
              <div className="flex items-center gap-1 -mb-0.5">
                <Crown
                  className="w-3 h-3 text-[#FFE047] drop-shadow-[0_1px_1px_rgba(2,28,68,0.85)]"
                  strokeWidth={2.8}
                  aria-hidden="true"
                />
                <span className="text-[8px] sm:text-[9px] font-black tracking-[0.16em] text-[#D7F0FF] drop-shadow-[0_1px_1px_rgba(2,28,68,0.85)]">
                  WORLD
                </span>
              </div>
              <span
                className="font-display text-[19px] sm:text-[22px] leading-[0.86] tracking-[0.03em] text-white"
                style={{
                  WebkitTextStroke: '3px #032B60',
                  paintOrder: 'stroke fill',
                  filter: 'drop-shadow(0 2px 0 #032B60)',
                }}
              >
                GAME
              </span>
              <span
                className="font-display text-[14px] sm:text-[16px] leading-[0.9] tracking-[0.09em] text-[#FFD836]"
                style={{
                  WebkitTextStroke: '2.5px #032B60',
                  paintOrder: 'stroke fill',
                  filter: 'drop-shadow(0 2px 0 #032B60)',
                }}
              >
                ZONE
              </span>
            </div>
          </button>

          {/* CENTER: Navigation Links (Desktop) */}
          <nav
            aria-label="ניווט ראשי"
            className="hidden md:flex flex-1 items-center justify-center gap-5 lg:gap-8"
          >
            {/* "אודות" with subtle dropdown */}
            <div ref={aboutRef} className="relative">
              <button
                type="button"
                aria-expanded={aboutOpen}
                aria-haspopup="menu"
                onClick={() => setAboutOpen((prev) => !prev)}
                className="gz-cp-nav-link inline-flex items-center gap-1 px-2.5 py-1.5 text-[15px] font-black text-white whitespace-nowrap shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF]"
              >
                <span>אודות</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#AEE8FF] transition-transform duration-150 ${
                    aboutOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {aboutOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-[calc(100%+10px)] w-56 rounded-2xl border-2 border-[#3EC6FF]/85 bg-gradient-to-b from-[#0669BD] to-[#023C79] p-1.5 shadow-[0_16px_38px_rgba(0,14,40,0.65)] ${
                    reduceMotion ? '' : 'gz-cp-dropdown-in'
                  }`}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openModal('about')}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-right text-sm font-bold text-white hover:bg-white/15 cursor-pointer transition"
                  >
                    <BookOpen className="w-4 h-4 text-[#FFE047] shrink-0" aria-hidden="true" />
                    <span>על העולם של GAMEZONE</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openModal('games')}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-right text-sm font-bold text-white hover:bg-white/15 cursor-pointer transition"
                  >
                    <Gamepad2 className="w-4 h-4 text-[#7CE8FF] shrink-0" aria-hidden="true" />
                    <span>המשחקים והאזורים</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openModal('rules')}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-right text-sm font-bold text-white hover:bg-white/15 cursor-pointer transition"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#86EFAC] shrink-0" aria-hidden="true" />
                    <span>כללי הקהילה</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openModal('news')}
              className="gz-cp-nav-link inline-flex items-center px-2.5 py-1.5 text-[15px] font-black text-white whitespace-nowrap shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF]"
            >
              מה חדש
            </button>

            <button
              type="button"
              onClick={() => openModal('discord')}
              className="gz-cp-nav-link inline-flex items-center px-2.5 py-1.5 text-[15px] font-black text-white whitespace-nowrap shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF]"
            >
              Discord
            </button>

            <button
              type="button"
              onClick={() => openModal('support')}
              className="gz-cp-nav-link inline-flex items-center px-2.5 py-1.5 text-[15px] font-black text-white whitespace-nowrap shrink-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF]"
            >
              תמיכה
            </button>
          </nav>

          {/* SIDE 2 (Left in RTL): "שחק עכשיו" (ONLY when NOT playing) + Mobile Menu Toggle */}
          <div className="shrink-0 flex items-center gap-2">
            {!isPlaying && onPlayNow && (
              <button
                type="button"
                onClick={() => {
                  setAboutOpen(false);
                  setMobileMenuOpen(false);
                  onPlayNow();
                }}
                className="gz-cp-play-btn relative inline-flex items-center justify-center rounded-2xl px-4 sm:px-6 h-[38px] sm:h-[44px] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white/80"
              >
                <span className="gz-cp-play-btn-text relative z-10 font-display text-[15px] sm:text-[18px] font-black tracking-[0.02em] text-white">
                  שחק עכשיו
                </span>
              </button>
            )}

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'סגור תפריט ניווט' : 'פתח תפריט ניווט'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/25 bg-[#033A73]/80 text-white hover:bg-[#05529E] cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7CE8FF]"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="תפריט ניווט לנייד"
            className={`md:hidden absolute inset-x-0 top-full border-b-[3px] border-[#2FB2FF] bg-gradient-to-b from-[#055DA9] to-[#02356B] px-4 py-3 shadow-[0_14px_30px_rgba(0,14,40,0.6)] flex flex-col gap-1 ${
              reduceMotion ? '' : 'gz-cp-dropdown-in'
            }`}
          >
            <button
              type="button"
              onClick={() => openModal('about')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              אודות GAMEZONE
            </button>
            <button
              type="button"
              onClick={() => openModal('games')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              המשחקים והאזורים
            </button>
            <button
              type="button"
              onClick={() => openModal('rules')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              כללי הקהילה
            </button>
            <button
              type="button"
              onClick={() => openModal('news')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              מה חדש
            </button>
            <button
              type="button"
              onClick={() => openModal('discord')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              Discord
            </button>
            <button
              type="button"
              onClick={() => openModal('support')}
              className="w-full text-right rounded-xl px-3 py-2.5 text-sm font-black text-white hover:bg-white/12 cursor-pointer"
            >
              תמיכה
            </button>
          </nav>
        )}
      </header>

      {/* Info Modals for Top Nav Links */}
      {activeModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-[#011834]/75 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border-[3px] border-[#4FE0FF]/85 bg-gradient-to-b from-[#0766B8] via-[#04498C] to-[#022E60] p-5 sm:p-6 text-white shadow-[0_24px_60px_rgba(0,12,38,0.75)] ${
              reduceMotion ? '' : 'gz-cp-dropdown-in'
            }`}
          >
            <button
              type="button"
              aria-label="סגור"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 left-4 w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center text-white cursor-pointer transition"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            {activeModal === 'about' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#FFE047]">
                  <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">על GAMEZONE</h2>
                </div>
                <p className="text-sm leading-relaxed text-sky-50/95">
                  GAMEZONE הוא עולם וירטואלי ישראלי חי ותוסס, מלא במשחקונים, איים מסתוריים,
                  חנויות מאוירות, חיות מחמד, קרבות אונליין מול חברים וחללים אישיים שאפשר לעצב.
                </p>
                <p className="text-sm leading-relaxed text-sky-100/90">
                  צרו דמות משלכם, אספו מטבעות, קריסטלים וקלפים נדירים, גלו סודות מוסתרים במפה
                  ושברו שיאים בטבלת האלופים!
                </p>
              </div>
            )}

            {activeModal === 'games' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#7CE8FF]">
                  <Gamepad2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">המשחקים והאזורים</h2>
                </div>
                <ul className="space-y-2.5 text-sm text-sky-50/95">
                  <li className="border-b border-white/12 pb-2">
                    <span className="font-black text-[#FFE047]">הבריחה ממקדש החצילים</span> — ריצת
                    הרפתקאות סוחפת עם תיבות אוצר, שדרוגים וקרב נגד המלך אלעד.
                  </li>
                  <li className="border-b border-white/12 pb-2">
                    <span className="font-black text-[#FFE047]">אלוף הזירה</span> — קרבות זירה
                    קצביים נגד שחקנים אמיתיים אונליין בזמן אמת או באימון.
                  </li>
                  <li className="border-b border-white/12 pb-2">
                    <span className="font-black text-[#FFE047]">דוג׳ו הקלפים</span> — קרבות
                    יסודות אסטרטגיים וחבילות קלפי אספנות.
                  </li>
                  <li>
                    <span className="font-black text-[#FFE047]">העיירה והאיים</span> — בית הקפה
                    החמים, חנות המתנות החדשה, אי ההרפתקאות, אי הר הגעש ועוד.
                  </li>
                </ul>
              </div>
            )}

            {activeModal === 'rules' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#86EFAC]">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">כללי הקהילה</h2>
                </div>
                <ul className="space-y-2.5 text-sm text-sky-50/95">
                  {COMMUNITY_RULES.map((rule, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="text-[#FFE047] font-black">{i + 1}.</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeModal === 'news' && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2.5 text-[#FFE047]">
                  <Newspaper className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">מה חדש ב-GAMEZONE</h2>
                </div>
                <div className="space-y-3">
                  {LATEST_UPDATES.map((item) => (
                    <article
                      key={item.title}
                      className="border-b border-white/12 pb-3 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[#7CE8FF] mb-0.5">
                        <span>{item.tag}</span>
                      </div>
                      <h3 className="text-sm font-black text-[#FFE047]">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-sky-50/90 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {activeModal === 'discord' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#A5B4FC]">
                  <MessageSquare className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">
                    קהילת Discord של GAMEZONE
                  </h2>
                </div>
                <p className="text-sm leading-relaxed text-sky-50/95">
                  המקום לפגוש שחקנים אחרים, למצוא יריבים לאלוף הזירה, להתעדכן ראשונים על
                  עדכונים חדשים ולשלוח רעיונות לשיפורים לעולם המשחק.
                </p>
                <p className="text-xs text-sky-100/80 rounded-xl bg-white/10 px-3.5 py-2.5">
                  קישור ההזמנה לשרת ה-Discord יפורסם כאן על ידי מנהלי הקהילה. בינתיים תוכלו
                  לשוחח עם חברים ישירות בצ׳אט החי שבתוך GAMEZONE!
                </p>
              </div>
            )}

            {activeModal === 'support' && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2.5 text-[#7CE8FF]">
                  <HelpCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-black text-white">תמיכה ושאלות נפוצות</h2>
                </div>
                <div className="space-y-3">
                  {SUPPORT_FAQ.map((faq) => (
                    <div
                      key={faq.q}
                      className="border-b border-white/12 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <h3 className="text-sm font-black text-[#FFE047]">{faq.q}</h3>
                      <p className="text-xs sm:text-sm text-sky-50/90 mt-0.5 leading-relaxed">
                        {faq.a}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="gz-cp-gloss-btn min-h-[40px] rounded-xl px-6 text-sm font-black cursor-pointer"
              >
                <span className="relative z-10">סגירה</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
