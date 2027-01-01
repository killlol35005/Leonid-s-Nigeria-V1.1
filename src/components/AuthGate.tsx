import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Handshake,
  KeyRound,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { validatePasswordClient, validateUsernameClient } from '../lib/helpers';
import { AccessibilityMenu, type AccessibilityPrefs } from './AccessibilityMenu';
import { WorldPanoramaStage } from './WorldPanoramaStage';

type AuthScreen = 'start' | 'login' | 'register' | 'recover';

const CHAR_ASSETS = {
  dodo: '/assets/aistudio/image_304622e5.png',
} as const;

const GAME_RULES = [
  {
    icon: Handshake,
    title: 'כבדו את כולם',
    desc: 'התייחסו יפה לכל השחקנים — בלי העלבות, הצקות או התנהגות פוגענית.',
  },
  {
    icon: MessageCircleHeart,
    title: 'שוחחו בנעימות',
    desc: 'השתמשו בשפה נקייה ונעימה כדי שלכולם יהיה כיף לשחק בעיירה.',
  },
  {
    icon: ShieldCheck,
    title: 'שמרו על בטיחות',
    desc: 'לעולם אל תשתפו את הסיסמה שלכם או פרטים אישיים עם אף אחד.',
  },
  {
    icon: Star,
    title: 'שחקו בהוגנות',
    desc: 'שחקו בלי רמאויות, תקלות מכוונות או כלים חיצוניים.',
  },
] as const;

interface AuthGateProps {
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, password: string, confirmPassword: string) => Promise<string | null>;
  onRecover: (
    username: string,
    recoveryCode: string,
    newPassword: string,
    confirmPassword: string,
  ) => Promise<string | null>;
  pendingRecoveryCode: string | null;
  pendingRecoveryTitle: string;
  onAcknowledgeRecoveryCode: () => void;
  busy: boolean;
  errorText: string | null;
  onClearError: () => void;
  a11yPrefs: AccessibilityPrefs;
  onChangeA11y: (next: AccessibilityPrefs) => void;
  navRequest?: { view: AuthScreen; nonce: number } | null;
}

/**
 * Authentic Classic Club Penguin–structured Entrance Flow for GAMEZONE:
 * 1) Start Screen: Illustrated world banner with GAMEZONE cast + raised arched GAMEZONE logo +
 *    two side-by-side glossy blue buttons ("יצירת משתמש" with dashed silhouette & "התחברות" with mascot).
 * 2) Login Screen: Classic pure radial-blue Flash canvas with sharp white horizontal input fields,
 *    tilted yellow sticky-note password tip, glossy aqua pill Login button, and stacked footer links.
 * 3) Create Account / Recover Screens: Cohesive classic blue stage preserving every validation,
 *    password confirmation, recovery-code acknowledgement, and security rule.
 */
export function AuthGate({
  onLogin,
  onRegister,
  onRecover,
  pendingRecoveryCode,
  pendingRecoveryTitle,
  onAcknowledgeRecoveryCode,
  busy,
  errorText,
  onClearError,
  a11yPrefs,
  onChangeA11y,
  navRequest,
}: AuthGateProps) {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = !prefersReducedMotion && !a11yPrefs.reduceMotion;

  const [screen, setScreen] = useState<AuthScreen>('start');
  const [showRules, setShowRules] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  const effectiveView: AuthScreen | 'recovery_done' = pendingRecoveryCode ? 'recovery_done' : screen;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showRules) {
        setShowRules(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showRules]);

  useEffect(() => {
    if (!navRequest) return;
    setScreen(navRequest.view);
    setLocalError(null);
    onClearError();
    setShowRules(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navRequest?.nonce]);

  const navigateTo = (next: AuthScreen) => {
    setScreen(next);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    onClearError();
  };

  const showError = (msg: string) => {
    setLocalError(msg);
    setErrorNonce((n) => n + 1);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const uErr = validateUsernameClient(username);
    if (uErr) {
      showError(uErr);
      return;
    }

    if (screen === 'login') {
      if (!password) {
        showError('יש להזין סיסמה.');
        return;
      }
      await onLogin(username.trim(), password);
      return;
    }

    const pErr = validatePasswordClient(password);
    if (pErr) {
      showError(pErr);
      return;
    }
    if (password !== confirmPassword) {
      showError('הסיסמאות אינן תואמות.');
      return;
    }

    if (screen === 'register') {
      await onRegister(username.trim(), password, confirmPassword);
    } else if (screen === 'recover') {
      if (!recoveryInput.trim()) {
        showError('יש להזין את קוד השחזור שקיבלת בהרשמה.');
        return;
      }
      await onRecover(username.trim(), recoveryInput.trim(), password, confirmPassword);
    }
  };

  const handleCopyCode = async () => {
    if (!pendingRecoveryCode) return;
    try {
      await navigator.clipboard.writeText(pendingRecoveryCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard optional
    }
  };

  const handleDownloadCode = () => {
    if (!pendingRecoveryCode) return;
    const content = `GAMEZONE - קוד שחזור חשבון\nשם משתמש: ${username.trim() || 'החשבון שלך'}\nקוד שחזור: ${pendingRecoveryCode}\n\nשמור קובץ זה במקום בטוח. הקוד משמש לאיפוס הסיסמה במידה ותשכח אותה.`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gamezone-recovery-code.txt';
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2600);
  };

  const activeError = localError || errorText;
  const passwordsMatch =
    (screen === 'register' || screen === 'recover') &&
    password.length > 0 &&
    confirmPassword.length > 0 &&
    password === confirmPassword;
  const passwordsMismatch =
    (screen === 'register' || screen === 'recover') &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;

  return (
    <div
      dir="rtl"
      className={`${
        effectiveView === 'start' ? 'gz-cp-backdrop-world' : 'gz-cp-backdrop'
      } relative flex-1 min-h-full w-full flex flex-col items-center justify-center p-0 sm:p-4 lg:p-6 overflow-x-hidden`}
    >
      <a href="#auth-stage-heading" className="skip-link">
        דלג למסך הכניסה
      </a>

      {/* Unobtrusive top-left accessibility menu positioned cleanly below the outer top nav bar */}
      <div className="fixed top-[68px] sm:top-[76px] left-3 z-40">
        <AccessibilityMenu prefs={a11yPrefs} onChange={onChangeA11y} compact />
      </div>

      {/* =================================================================
          GAMEZONE STAGE FRAME (Wide panoramic showcase on Start; classic 960x600 on Auth forms)
          ================================================================= */}
      <main
        className={`relative z-10 w-full min-h-[100dvh] sm:min-h-0 sm:rounded-[18px] overflow-hidden shadow-[0_24px_60px_rgba(0,18,48,0.58)] border-0 sm:border-[3px] sm:border-[#3AB5FF]/80 flex flex-col ${
          effectiveView === 'start'
            ? 'max-w-[1120px] bg-[#0362B5]'
            : 'max-w-[960px] sm:min-h-[600px] sm:aspect-[960/600] gz-cp-stage-blue'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {/* ===============================================================
              SCREEN 1: CLASSIC START SCREEN (Matches screenshot #1 exactly)
              =============================================================== */}
          {effectiveView === 'start' && (
            <motion.div
              key="cp_start"
              initial={motionEnabled ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={motionEnabled ? { opacity: 0, scale: 0.98 } : { opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative flex-1 flex flex-col justify-between"
            >
              {/* TOP: PANORAMIC GAMEZONE WORLD ILLUSTRATION WITH SEPARATE AMBIENT ANIMATIONS */}
              <WorldPanoramaStage
                motionEnabled={motionEnabled}
                onOpenRules={() => setShowRules(true)}
              />

              {/* BOTTOM ~34%: CLASSIC GLOSSY ROYAL-BLUE DOCK WITH ARCHED CENTER CREST */}
              <div className="gz-cp-dock relative z-30 shrink-0 px-4 sm:px-7 pt-10 sm:pt-11 pb-3">
                {/* Iconic raised arched center crest holding the stacked GAMEZONE logo */}
                <div className="gz-cp-arch-crest absolute left-1/2 -translate-x-1/2 -top-[42px] sm:-top-[48px] w-[196px] sm:w-[228px] h-[68px] sm:h-[76px] rounded-t-[26px] flex flex-col items-center justify-center pt-1 select-none">
                  <div className="flex items-center gap-1 mb-0.5">
                    <Crown className="w-3.5 h-3.5 text-[#FFE047]" strokeWidth={2.6} aria-hidden="true" />
                    <span className="text-[9px] sm:text-[10px] font-black tracking-[0.14em] text-[#D7F0FF] uppercase">
                      WORLD
                    </span>
                  </div>
                  <div
                    className="font-display text-[22px] sm:text-[26px] leading-[0.88] tracking-[0.04em] text-white"
                    style={{
                      WebkitTextStroke: '3px #042E63',
                      paintOrder: 'stroke fill',
                      filter: 'drop-shadow(0 2px 0 #042E63)',
                    }}
                  >
                    GAME
                  </div>
                  <div
                    className="font-display text-[17px] sm:text-[19px] leading-[0.95] tracking-[0.08em] text-[#FFD836]"
                    style={{
                      WebkitTextStroke: '2.5px #042E63',
                      paintOrder: 'stroke fill',
                      filter: 'drop-shadow(0 2px 0 #042E63)',
                    }}
                  >
                    ZONE
                  </div>
                </div>

                {/* Two Balanced Side-by-Side Glossy Action Buttons (LEFT = Create Account, RIGHT = Login) */}
                <div
                  dir="ltr"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 items-center max-w-[680px] mx-auto pt-1 pb-2"
                >
                  {/* LEFT SLOT: Recessed blue bay + "יצירת משתמש" */}
                  <div className="gz-cp-dock-bay relative rounded-2xl px-4 py-3 sm:py-3.5 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => navigateTo('register')}
                      dir="rtl"
                      className="gz-cp-gloss-btn w-full sm:w-[246px] min-h-[58px] sm:min-h-[62px] rounded-2xl px-5 font-display text-[20px] sm:text-[22px] font-black cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/60 whitespace-nowrap"
                    >
                      <span className="relative z-10">יצירת משתמש</span>
                    </button>
                  </div>

                  {/* RIGHT SLOT: Recessed blue bay + "התחברות" */}
                  <div className="gz-cp-dock-bay relative rounded-2xl px-4 py-3 sm:py-3.5 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => navigateTo('login')}
                      dir="rtl"
                      className="gz-cp-gloss-btn w-full sm:w-[246px] min-h-[58px] sm:min-h-[62px] rounded-2xl px-5 font-display text-[20px] sm:text-[22px] font-black cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/60 whitespace-nowrap"
                    >
                      <span className="relative z-10">התחברות</span>
                    </button>
                  </div>
                </div>

                {/* Classic tiny copyright line centered at very bottom */}
                <p className="text-center text-[10px] sm:text-[11px] font-semibold text-[#CBE8FF]/90 mt-1">
                  © 2026 GAMEZONE · כל הפיצ׳רים והחשבונות מאובטחים ומוצפנים
                </p>
              </div>
            </motion.div>
          )}

          {/* ===============================================================
              SCREEN 2: CLASSIC LOGIN SCREEN (Matches screenshot #2 EXACTLY)
              =============================================================== */}
          {effectiveView === 'login' && (
            <motion.div
              key="cp_login"
              initial={motionEnabled ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex-1 flex flex-col items-center justify-center px-5 py-10 sm:py-12"
            >
              <h1 id="auth-stage-heading" className="sr-only">
                התחברות ל-GAMEZONE
              </h1>

              {/* Optional mini tilted sticky note on mobile; full pinned sticky note on desktop/tablet right side */}
              <div className="relative w-full max-w-[440px] flex flex-col items-center">
                {/* Iconic Tilted Yellow Sticky Note — exact visual parallel of "KEEP YOUR PASSWORD A SECRET" */}
                <div
                  aria-hidden="true"
                  className="gz-cp-sticky-note hidden md:flex flex-col items-center justify-center text-center w-[154px] min-h-[126px] px-3 py-3 rotate-[-6deg] absolute -left-[192px] lg:-left-[208px] top-[118px] select-none pointer-events-none"
                >
                  <span className="font-display text-[17px] font-black italic leading-[1.15] text-[#1A1A1A]">
                    שמרו את
                    <br />
                    הסיסמה
                    <br />
                    בסוד!
                  </span>
                </div>

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="w-full flex flex-col items-center"
                >
                  {/* Classic 2-column horizontal label + sharp white rectangular input rows */}
                  <div className="w-full max-w-[410px] space-y-2.5">
                    <div className="grid grid-cols-[100px_1fr] sm:grid-cols-[118px_1fr] items-center gap-2.5 sm:gap-3">
                      <label
                        htmlFor="gz-auth-user"
                        className="text-left text-[16px] sm:text-[18px] font-bold text-[#071D35] whitespace-nowrap"
                      >
                        שם משתמש:
                      </label>
                      <input
                        id="gz-auth-user"
                        type="text"
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Username"
                        autoComplete="username"
                        required
                        className="gz-cp-rect-input w-full h-[40px] sm:h-[42px] px-3 font-num text-[17px] font-semibold text-left"
                      />
                    </div>

                    <div className="grid grid-cols-[100px_1fr] sm:grid-cols-[118px_1fr] items-center gap-2.5 sm:gap-3">
                      <label
                        htmlFor="gz-auth-pass"
                        className="text-left text-[16px] sm:text-[18px] font-bold text-[#071D35] whitespace-nowrap"
                      >
                        סיסמה:
                      </label>
                      <div className="relative">
                        <input
                          id="gz-auth-pass"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          autoComplete="current-password"
                          required
                          className="gz-cp-rect-input w-full h-[40px] sm:h-[42px] pl-10 pr-3 font-num text-[17px] font-semibold text-left"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                          aria-pressed={showPassword}
                          title={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                          className="absolute left-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#244D78] hover:text-[#042E63] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile sticky-note reminder */}
                  <div className="md:hidden mt-4 gz-cp-sticky-note -rotate-2 px-4 py-1.5 text-center select-none">
                    <span className="font-display text-sm font-black italic text-[#1A1A1A]">
                      שמרו את הסיסמה בסוד!
                    </span>
                  </div>

                  {/* Styled alert when login fails */}
                  {activeError && (
                    <motion.div
                      key={`login_err_${errorNonce}_${activeError}`}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      role="alert"
                      className={`${
                        motionEnabled ? 'gz-entry-error-shake' : ''
                      } mt-4 w-full max-w-[360px] flex items-center gap-2 rounded-lg bg-[#FEE2E2] border-2 border-[#B91C1C] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#7F1D1D] shadow-md`}
                    >
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
                      <span>{activeError}</span>
                    </motion.div>
                  )}

                  {/* Classic Glossy Aqua-Blue Oval/Rounded-Rect Login Button */}
                  <button
                    type="submit"
                    disabled={busy}
                    className="gz-cp-pill-login mt-7 min-w-[216px] sm:min-w-[232px] h-[54px] sm:h-[58px] px-10 rounded-[18px] font-display text-[22px] sm:text-[24px] font-bold tracking-wide disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70"
                  >
                    <span className="relative z-10">{busy ? 'מתחבר...' : 'התחברות'}</span>
                  </button>
                </form>

                {/* Exact Stacked Footer Link Hierarchy from screenshot #2 */}
                <div className="mt-7 flex flex-col items-center text-center space-y-5">
                  <button
                    type="button"
                    onClick={() => navigateTo('recover')}
                    className="text-[17px] sm:text-[18px] font-semibold text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
                  >
                    שכחת סיסמה?
                  </button>

                  <div className="flex flex-col items-center space-y-1">
                    <span className="text-[17px] sm:text-[18px] font-bold text-[#071D35]">
                      אין לך עדיין חשבון?
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateTo('register')}
                      className="text-[17px] sm:text-[18px] font-semibold text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
                    >
                      צור חשבון חינם עכשיו
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowRules(true)}
                    className="text-[20px] sm:text-[21px] font-semibold text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
                  >
                    חוקי GAMEZONE
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo('start')}
                    className="pt-1 text-[17px] sm:text-[18px] font-semibold text-white/95 hover:text-[#FFE45C] transition-colors cursor-pointer"
                  >
                    חזור
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===============================================================
              SCREEN 3: CLASSIC CREATE ACCOUNT SCREEN (Cohesive Flash blue window)
              =============================================================== */}
          {effectiveView === 'register' && (
            <motion.div
              key="cp_register"
              initial={motionEnabled ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -12 } : { opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10"
            >
              {/* Classic rounded blue-trimmed creation panel resting on the radial-blue stage */}
              <div className="relative w-full max-w-[490px] rounded-[20px] border-[3px] border-[#69CEFF] outline outline-2 outline-[#043266] bg-[#EDF7FF] shadow-[0_18px_40px_rgba(0,26,64,0.48)] overflow-hidden">
                {/* Classic Blue Header Strip */}
                <div className="bg-gradient-to-b from-[#1CA3F2] to-[#056CC0] border-b-[2.5px] border-[#043266] px-5 py-3 flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#FFE66D]" aria-hidden="true" />
                    <h1 id="auth-stage-heading" className="font-display text-[20px] sm:text-[22px] font-black">
                      יצירת משתמש חדש
                    </h1>
                  </div>
                  <span className="text-xs font-bold text-[#D4EEFF]">
                    שלב 1 מתוך 2
                  </span>
                </div>

                {/* Friendly Character Greeting Strip */}
                <div className="px-5 pt-3.5 pb-2 flex items-center gap-3 bg-[#E0F2FE] border-b border-[#B2DAF8]">
                  <div className="shrink-0 w-12 h-12 rounded-xl bg-white border-2 border-[#0B5CA8] flex items-center justify-center overflow-hidden">
                    <img
                      src={CHAR_ASSETS.dodo}
                      alt=""
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 object-contain"
                    />
                  </div>
                  <p className="text-xs sm:text-[13px] font-bold text-[#0B335C] leading-snug">
                    בחרו שם משתמש וסיסמה סודית כדי להצטרף לעיירה ולקבל 1,000 מטבעות פתיחה!
                  </p>
                </div>

                {/* Classic Form Rows */}
                <form onSubmit={handleSubmit} noValidate className="p-5 space-y-3.5">
                  <div className="space-y-1">
                    <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                      <label
                        htmlFor="gz-reg-user"
                        className="text-[14px] sm:text-[15px] font-bold text-[#0A2540]"
                      >
                        שם משתמש:
                      </label>
                      <input
                        id="gz-reg-user"
                        type="text"
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="shadow_il"
                        autoComplete="username"
                        aria-describedby="gz-reg-user-hint"
                        required
                        className="gz-cp-rect-input w-full h-[38px] px-3 font-num text-[15px] font-semibold text-left"
                      />
                    </div>
                    <p
                      id="gz-reg-user-hint"
                      className="sm:pr-[130px] text-[11px] font-semibold text-[#3C6187]"
                    >
                      3–24 תווים: אותיות באנגלית, ספרות, מקף או קו תחתון.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                    <label
                      htmlFor="gz-reg-pass"
                      className="text-[14px] sm:text-[15px] font-bold text-[#0A2540]"
                    >
                      סיסמה:
                    </label>
                    <div className="relative">
                      <input
                        id="gz-reg-pass"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        required
                        className="gz-cp-rect-input w-full h-[38px] pl-10 pr-3 font-num text-[15px] font-semibold text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                        aria-pressed={showPassword}
                        className="absolute left-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#244D78] hover:text-[#042E63] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                      <label
                        htmlFor="gz-reg-pass2"
                        className="text-[14px] sm:text-[15px] font-bold text-[#0A2540]"
                      >
                        אימות סיסמה:
                      </label>
                      <input
                        id="gz-reg-pass2"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        required
                        className="gz-cp-rect-input w-full h-[38px] px-3 font-num text-[15px] font-semibold text-left"
                      />
                    </div>
                    {passwordsMatch && (
                      <p className="sm:pr-[130px] inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        הסיסמאות תואמות
                      </p>
                    )}
                    {passwordsMismatch && (
                      <p className="sm:pr-[130px] inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        הסיסמאות אינן תואמות
                      </p>
                    )}
                  </div>

                  {activeError && (
                    <motion.div
                      key={`reg_err_${errorNonce}_${activeError}`}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      role="alert"
                      className={`${
                        motionEnabled ? 'gz-entry-error-shake' : ''
                      } flex items-center gap-2 rounded-lg bg-[#FEE2E2] border-2 border-[#B91C1C] px-3 py-2 text-xs sm:text-[13px] font-bold text-[#7F1D1D]`}
                    >
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
                      <span>{activeError}</span>
                    </motion.div>
                  )}

                  <div className="pt-1 flex justify-center">
                    <button
                      type="submit"
                      disabled={busy}
                      className="gz-cp-gloss-btn gz-cp-gloss-btn-green min-w-[230px] h-[52px] px-8 rounded-2xl font-display text-[20px] font-black disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="relative z-10">{busy ? 'יוצר משתמש...' : 'צור משתמש'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Sticky-note tip beside the creation panel on wide screens */}
              <div
                aria-hidden="true"
                className="gz-cp-sticky-note hidden lg:flex flex-col items-center justify-center text-center w-[138px] min-h-[112px] px-2.5 py-2 rotate-[5deg] absolute right-[40px] bottom-[80px] select-none pointer-events-none"
              >
                <span className="font-display text-[15px] font-black italic leading-tight text-[#1A1A1A]">
                  שמרו את
                  <br />
                  הסיסמה
                  <br />
                  בסוד!
                </span>
              </div>

              {/* Stacked classic navigation links beneath */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[15px] sm:text-[16px] font-semibold">
                <button
                  type="button"
                  onClick={() => navigateTo('login')}
                  className="text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
                >
                  כבר יש לך חשבון? התחבר
                </button>
                <button
                  type="button"
                  onClick={() => setShowRules(true)}
                  className="text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
                >
                  חוקי GAMEZONE
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('start')}
                  className="text-white/95 hover:text-[#FFE45C] transition-colors cursor-pointer"
                >
                  חזור
                </button>
              </div>
            </motion.div>
          )}

          {/* ===============================================================
              SCREEN 4: CLASSIC PASSWORD RECOVERY SCREEN
              =============================================================== */}
          {effectiveView === 'recover' && (
            <motion.div
              key="cp_recover"
              initial={motionEnabled ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -12 } : { opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10"
            >
              <div className="relative w-full max-w-[470px] rounded-[20px] border-[3px] border-[#69CEFF] outline outline-2 outline-[#043266] bg-[#EDF7FF] shadow-[0_18px_40px_rgba(0,26,64,0.48)] overflow-hidden">
                <div className="bg-gradient-to-b from-[#1CA3F2] to-[#056CC0] border-b-[2.5px] border-[#043266] px-5 py-3 flex items-center gap-2 text-white">
                  <KeyRound className="w-5 h-5 text-[#FFE66D]" aria-hidden="true" />
                  <h1 id="auth-stage-heading" className="font-display text-[20px] sm:text-[22px] font-black">
                    שחזור סיסמה
                  </h1>
                </div>

                <form onSubmit={handleSubmit} noValidate className="p-5 space-y-3.5">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#1E456E]">
                    הזן את שם המשתמש ואת קוד השחזור שקיבלת בהרשמה כדי לבחור סיסמה חדשה.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                    <label htmlFor="gz-rec-user" className="text-[14px] font-bold text-[#0A2540]">
                      שם משתמש:
                    </label>
                    <input
                      id="gz-rec-user"
                      type="text"
                      dir="ltr"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username"
                      autoComplete="username"
                      required
                      className="gz-cp-rect-input w-full h-[38px] px-3 font-num text-[15px] font-semibold text-left"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                    <label htmlFor="gz-rec-code" className="text-[14px] font-bold text-[#0A2540]">
                      קוד שחזור:
                    </label>
                    <input
                      id="gz-rec-code"
                      type="text"
                      dir="ltr"
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value)}
                      placeholder="GZ-XXXX-XXXX-XXXX"
                      autoComplete="off"
                      required
                      className="gz-cp-rect-input w-full h-[38px] px-3 font-num text-[15px] font-semibold text-left uppercase"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                    <label htmlFor="gz-rec-pass" className="text-[14px] font-bold text-[#0A2540]">
                      סיסמה חדשה:
                    </label>
                    <div className="relative">
                      <input
                        id="gz-rec-pass"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        required
                        className="gz-cp-rect-input w-full h-[38px] pl-10 pr-3 font-num text-[15px] font-semibold text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                        aria-pressed={showPassword}
                        className="absolute left-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#244D78] hover:text-[#042E63] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[118px_1fr] items-center gap-1.5 sm:gap-3">
                    <label htmlFor="gz-rec-pass2" className="text-[14px] font-bold text-[#0A2540]">
                      אימות סיסמה:
                    </label>
                    <input
                      id="gz-rec-pass2"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      required
                      className="gz-cp-rect-input w-full h-[38px] px-3 font-num text-[15px] font-semibold text-left"
                    />
                  </div>

                  {activeError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg bg-[#FEE2E2] border-2 border-[#B91C1C] px-3 py-2 text-xs sm:text-[13px] font-bold text-[#7F1D1D]"
                    >
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
                      <span>{activeError}</span>
                    </div>
                  )}

                  <div className="pt-1 flex justify-center">
                    <button
                      type="submit"
                      disabled={busy}
                      className="gz-cp-pill-login min-w-[230px] h-[50px] px-8 rounded-2xl font-display text-[19px] font-bold disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="relative z-10 inline-flex items-center gap-2">
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        {busy ? 'מאפס סיסמה...' : 'אפס סיסמה והתחבר'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              <button
                type="button"
                onClick={() => navigateTo('login')}
                className="mt-5 text-[17px] font-semibold text-white hover:text-[#FFE45C] transition-colors cursor-pointer"
              >
                חזור להתחברות
              </button>
            </motion.div>
          )}

          {/* ===============================================================
              SCREEN 5: REGISTRATION / RECOVERY SUCCESS (Step 2 of 2)
              =============================================================== */}
          {effectiveView === 'recovery_done' && pendingRecoveryCode && (
            <motion.div
              key="cp_recovery_done"
              initial={motionEnabled ? { opacity: 0, scale: 0.96 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex-1 flex flex-col items-center justify-center px-4 py-8"
            >
              <div className="relative w-full max-w-[490px] rounded-[20px] border-[3px] border-[#FFE45C] outline outline-2 outline-[#043266] bg-[#FFFDF7] shadow-[0_18px_42px_rgba(0,26,64,0.5)] overflow-hidden">
                <div className="bg-gradient-to-b from-[#34D399] to-[#059669] border-b-[2.5px] border-[#064E3B] px-5 py-3 flex items-center justify-between text-white">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#FEF08A]" aria-hidden="true" />
                    <h1 id="auth-stage-heading" className="font-display text-[20px] sm:text-[22px] font-black">
                      {pendingRecoveryTitle}
                    </h1>
                  </div>
                  <span className="text-xs font-bold text-emerald-100">
                    שלב 2 מתוך 2
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#1E3A5F] text-center leading-relaxed">
                    שמור את קוד השחזור האישי שלך במקום בטוח. הוא מוצג פעם אחת בלבד ומאפשר לאפס סיסמה בעתיד.
                  </p>

                  <div className="rounded-xl bg-[#FFFBEB] border-2 border-[#D97706] p-4 space-y-3">
                    <div
                      dir="ltr"
                      aria-label={`קוד השחזור שלך הוא ${pendingRecoveryCode}`}
                      className="rounded-lg bg-white border-2 border-[#F59E0B] px-3 py-3 text-center font-num text-xl font-black tracking-widest text-[#78350F] select-all"
                    >
                      {pendingRecoveryCode}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="gz-auth-secondary min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        {copied ? (
                          <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="w-4 h-4 text-sky-700" aria-hidden="true" />
                        )}
                        {copied ? 'הועתק!' : 'העתק קוד'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadCode}
                        className="gz-auth-secondary min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        {downloaded ? (
                          <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Download className="w-4 h-4 text-sky-700" aria-hidden="true" />
                        )}
                        {downloaded ? 'הורד!' : 'הורד קובץ'}
                      </button>
                    </div>
                  </div>

                  {(copied || downloaded) && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-center gap-2 text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-400 rounded-lg px-3 py-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>
                        {copied ? 'קוד השחזור הועתק ללוח בהצלחה.' : 'קובץ קוד השחזור ירד למכשירך.'}
                      </span>
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs sm:text-[13px] font-semibold text-[#1E3A5F] cursor-pointer select-none leading-relaxed">
                    <input
                      type="checkbox"
                      checked={confirmedSaved}
                      onChange={(e) => setConfirmedSaved(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-emerald-600 shrink-0"
                    />
                    <span>
                      אני מאשר ששמרתי את קוד השחזור במקום בטוח ומבין שלא אוכל לראות אותו שוב.
                    </span>
                  </label>

                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      disabled={!confirmedSaved}
                      onClick={onAcknowledgeRecoveryCode}
                      className="gz-cp-gloss-btn gz-cp-gloss-btn-green min-w-[240px] h-[52px] px-8 rounded-2xl font-display text-[20px] font-black disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span className="relative z-10">המשך אל GAMEZONE</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ===============================================================
            CLASSIC CLUB PENGUIN–STYLE RULES POPUP MODAL
            =============================================================== */}
        <AnimatePresence>
          {showRules && (
            <motion.div
              initial={motionEnabled ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={motionEnabled ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setShowRules(false)}
              className="absolute inset-0 z-50 flex items-center justify-center bg-[#012046]/65 p-4"
              role="dialog"
              aria-modal="true"
              aria-label="חוקי GAMEZONE"
            >
              <motion.div
                initial={motionEnabled ? { scale: 0.92, y: 12 } : false}
                animate={{ scale: 1, y: 0 }}
                exit={motionEnabled ? { scale: 0.94, y: 8 } : { opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-[470px] rounded-[20px] border-[4px] border-[#0E8AE3] outline outline-2 outline-[#043266] bg-white shadow-[0_22px_50px_rgba(0,18,48,0.58)] p-5 sm:p-6"
              >
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  aria-label="סגור חוקים"
                  className="gz-cp-rules-x absolute -top-3.5 -left-3.5 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-transform"
                >
                  <X className="w-5 h-5" strokeWidth={3} />
                </button>

                <div className="text-center pb-3 mb-3 border-b-2 border-[#D4EAFC]">
                  <h2 className="font-display text-[24px] font-black text-[#07468C]">
                    חוקי GAMEZONE
                  </h2>
                  <p className="text-xs font-semibold text-[#3C6187] mt-0.5">
                    כדי שלכולם יהיה בטוח וכיף לשחק יחד בעיירה
                  </p>
                </div>

                <ul className="space-y-3">
                  {GAME_RULES.map((rule) => {
                    const Icon = rule.icon;
                    return (
                      <li key={rule.title} className="flex items-start gap-3">
                        <span className="shrink-0 w-9 h-9 rounded-xl bg-[#E0F2FE] border border-[#7CC4FA] flex items-center justify-center text-[#0563B5]">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div>
                          <div className="text-sm font-black text-[#0B335C]">{rule.title}</div>
                          <div className="text-xs font-semibold text-[#3E5E80] leading-snug">
                            {rule.desc}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowRules(false)}
                    className="gz-cp-gloss-btn min-w-[160px] h-[44px] px-7 rounded-xl font-display text-[17px] font-bold cursor-pointer"
                  >
                    <span className="relative z-10">הבנתי!</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
