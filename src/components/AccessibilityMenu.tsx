import { useEffect, useRef, useState } from 'react';
import { Accessibility, Contrast, Focus, RotateCcw, Sparkles, Type, X } from 'lucide-react';

export type TextScale = 'md' | 'lg' | 'xl';

export interface AccessibilityPrefs {
  textScale: TextScale;
  highContrast: boolean;
  reduceMotion: boolean;
  strongFocus: boolean;
}

export const DEFAULT_A11Y_PREFS: AccessibilityPrefs = {
  textScale: 'md',
  highContrast: false,
  reduceMotion: false,
  strongFocus: false,
};

const STORAGE_KEY = 'gz_a11y_prefs';

export function loadA11yPrefs(): AccessibilityPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_A11Y_PREFS;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return {
      textScale: parsed.textScale === 'lg' || parsed.textScale === 'xl' ? parsed.textScale : 'md',
      highContrast: Boolean(parsed.highContrast),
      reduceMotion: Boolean(parsed.reduceMotion),
      strongFocus: Boolean(parsed.strongFocus),
    };
  } catch {
    return DEFAULT_A11Y_PREFS;
  }
}

export function applyA11yPrefs(prefs: AccessibilityPrefs): void {
  const root = document.documentElement;
  root.setAttribute('data-text-scale', prefs.textScale);
  root.setAttribute('data-contrast', prefs.highContrast ? 'high' : 'normal');
  root.setAttribute('data-reduce-motion', prefs.reduceMotion ? 'true' : 'false');
  root.setAttribute('data-strong-focus', prefs.strongFocus ? 'true' : 'false');
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface AccessibilityMenuProps {
  prefs: AccessibilityPrefs;
  onChange: (next: AccessibilityPrefs) => void;
  compact?: boolean;
}

export function AccessibilityMenu({ prefs, onChange, compact = false }: AccessibilityMenuProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        btnRef.current &&
        !btnRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const hasCustom =
    prefs.textScale !== 'md' || prefs.highContrast || prefs.reduceMotion || prefs.strongFocus;

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="הגדרות נגישות"
        title="הגדרות נגישות"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg transition-colors cursor-pointer ${
          compact
            ? 'min-w-[38px] min-h-[38px] text-slate-300 hover:text-white hover:bg-white/[0.06]'
            : 'min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#0C101A] border border-white/[0.12] text-slate-200 hover:border-white/25'
        } ${hasCustom ? 'text-blue-300 ring-1 ring-blue-500/40' : ''}`}
      >
        <Accessibility className="w-4 h-4 shrink-0" aria-hidden="true" />
        {!compact && <span className="whitespace-nowrap">נגישות</span>}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="תפריט נגישות"
          dir="rtl"
          className="fixed sm:absolute top-16 sm:top-full sm:mt-2 left-4 right-4 sm:right-auto sm:left-0 z-50 sm:w-80 rounded-xl bg-[#0C101A] border border-white/[0.14] shadow-[0_24px_60px_rgba(0,0,0,0.72)] p-5 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Accessibility className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <h2 className="font-display text-lg text-white">הגדרות נגישות</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                btnRef.current?.focus();
              }}
              aria-label="סגור תפריט נגישות"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Text scale */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
              <Type className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span>גודל טקסט</span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#07090F] border border-white/[0.08]">
              {[
                { id: 'md' as TextScale, label: 'רגיל' },
                { id: 'lg' as TextScale, label: 'גדול' },
                { id: 'xl' as TextScale, label: 'ענק' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.textScale === opt.id}
                  onClick={() => onChange({ ...prefs, textScale: opt.id })}
                  className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    prefs.textScale === opt.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle switches */}
          <div className="space-y-2">
            <button
              type="button"
              aria-pressed={prefs.highContrast}
              onClick={() => onChange({ ...prefs, highContrast: !prefs.highContrast })}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                prefs.highContrast
                  ? 'bg-blue-600/15 border-blue-500/50 text-white'
                  : 'bg-[#07090F] border-white/[0.08] text-slate-200 hover:border-white/20'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Contrast className="w-4 h-4 text-slate-300" aria-hidden="true" />
                ניגודיות גבוהה
              </span>
              <span className="text-xs font-medium text-blue-300">
                {prefs.highContrast ? 'פעיל' : 'כבוי'}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={prefs.reduceMotion}
              onClick={() => onChange({ ...prefs, reduceMotion: !prefs.reduceMotion })}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                prefs.reduceMotion
                  ? 'bg-violet-600/15 border-violet-500/50 text-white'
                  : 'bg-[#07090F] border-white/[0.08] text-slate-200 hover:border-white/20'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-slate-300" aria-hidden="true" />
                הפחתת תנועה ואנימציות
              </span>
              <span className="text-xs font-medium text-violet-300">
                {prefs.reduceMotion ? 'פעיל' : 'כבוי'}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={prefs.strongFocus}
              onClick={() => onChange({ ...prefs, strongFocus: !prefs.strongFocus })}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                prefs.strongFocus
                  ? 'bg-[#D4A853]/15 border-[#D4A853]/50 text-white'
                  : 'bg-[#07090F] border-white/[0.08] text-slate-200 hover:border-white/20'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Focus className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
                הדגשת מיקוד מקלדת
              </span>
              <span className="text-xs font-medium text-[#E5C17B]">
                {prefs.strongFocus ? 'פעיל' : 'כבוי'}
              </span>
            </button>
          </div>

          {hasCustom && (
            <button
              type="button"
              onClick={() => onChange(DEFAULT_A11Y_PREFS)}
              className="gz-btn-secondary w-full min-h-[40px] text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              איפוס להגדרות ברירת מחדל
            </button>
          )}
        </div>
      )}
    </div>
  );
}
