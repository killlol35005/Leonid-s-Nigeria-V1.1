import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Keyboard, Plus, RotateCcw, Save, Smartphone, X } from 'lucide-react';
import {
  BOMB_IT_CONTROL_ACTIONS,
  BOMB_IT_CONTROL_META,
  DEFAULT_BOMB_IT_CONTROLS,
  cloneControlsMap,
  formatKeyCode,
  isAllowedControlCode,
  validateBombItControls,
  type BombItControlAction,
  type BombItControlsMap,
} from '../game/bombIt/controls';

interface BombItControlsPanelProps {
  controls: BombItControlsMap;
  saving: boolean;
  onSave: (next: BombItControlsMap) => Promise<void>;
  onClose: () => void;
}

export const BombItControlsPanel: React.FC<BombItControlsPanelProps> = ({
  controls,
  saving,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<BombItControlsMap>(() => cloneControlsMap(controls));
  const [listening, setListening] = useState<{
    action: BombItControlAction;
    index: number | 'add';
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraft(cloneControlsMap(controls));
  }, [controls]);

  useEffect(() => {
    if (!listening) return;

    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setListening(null);
        return;
      }

      if (!isAllowedControlCode(e.code)) {
        setErrorMsg(`לא ניתן להשתמש במקש ${formatKeyCode(e.code)} עבור שליטה במשחק.`);
        return;
      }

      // Check conflict against ALL other actions (or duplicate on same action)
      for (const act of BOMB_IT_CONTROL_ACTIONS) {
        const list = draft[act];
        for (let i = 0; i < list.length; i += 1) {
          if (list[i] === e.code) {
            if (act === listening.action && i === listening.index) {
              setListening(null);
              return;
            }
            if (act !== listening.action) {
              setErrorMsg(
                `המקש ${formatKeyCode(e.code)} כבר מוגדר עבור "${BOMB_IT_CONTROL_META[act].label}". בחר מקש אחר או הסר אותו משם קודם.`,
              );
              return;
            }
            // Same action already has it
            setListening(null);
            return;
          }
        }
      }

      setErrorMsg(null);
      setDraft((prev) => {
        const next = cloneControlsMap(prev);
        const target = next[listening.action];
        if (listening.index === 'add') {
          if (target.length < BOMB_IT_CONTROL_META[listening.action].maxKeys) {
            target.push(e.code);
          }
        } else {
          target[listening.index] = e.code;
        }
        return next;
      });
      setListening(null);
      setSavedToast(false);
    };

    window.addEventListener('keydown', handleCaptureKey, true);
    return () => window.removeEventListener('keydown', handleCaptureKey, true);
  }, [draft, listening]);

  const handleRemoveKey = (action: BombItControlAction, index: number) => {
    setErrorMsg(null);
    setDraft((prev) => {
      if (prev[action].length <= 1) {
        setErrorMsg(`חובה להשאיר לפחות מקש אחד לפעולה "${BOMB_IT_CONTROL_META[action].label}".`);
        return prev;
      }
      const next = cloneControlsMap(prev);
      next[action].splice(index, 1);
      return next;
    });
    setSavedToast(false);
  };

  const handleReset = () => {
    setErrorMsg(null);
    setListening(null);
    setDraft(cloneControlsMap(DEFAULT_BOMB_IT_CONTROLS));
    setSavedToast(false);
  };

  const handleSaveClick = async () => {
    setListening(null);
    const validated = validateBombItControls(draft);
    if (!validated.ok) {
      setErrorMsg(validated.error);
      return;
    }
    setErrorMsg(null);
    try {
      await onSave(validated.controls);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'שמירת ההגדרות נכשלה.');
    }
  };

  const renderGroup = (group: 'move' | 'action', title: string) => (
    <div className="space-y-2">
      <div className="text-xs font-black tracking-wide text-amber-300">{title}</div>
      <div className="space-y-2">
        {BOMB_IT_CONTROL_ACTIONS.filter((a) => BOMB_IT_CONTROL_META[a].group === group).map(
          (action) => {
            const meta = BOMB_IT_CONTROL_META[action];
            const keys = draft[action];
            const canAddMore = keys.length < meta.maxKeys;
            return (
              <div
                key={action}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/25 bg-[#1b2944]/90 px-4 py-2.5 shadow-inner"
              >
                <div className="min-w-[140px]">
                  <div className="text-sm font-black text-white">{meta.label}</div>
                  <div className="text-[11px] font-bold text-sky-200/75">{meta.desc}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {keys.map((code, idx) => {
                    const isListeningHere =
                      listening?.action === action && listening.index === idx;
                    return (
                      <div key={`${action}-${idx}-${code}`} className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg(null);
                            setListening(isListeningHere ? null : { action, index: idx });
                          }}
                          className={`min-w-[66px] rounded-xl border-2 px-3 py-1.5 font-mono text-xs font-black shadow-[0_3px_0_rgba(2,6,23,0.85)] transition active:translate-y-0.5 ${
                            isListeningHere
                              ? 'animate-pulse border-amber-300 bg-amber-400 text-slate-950'
                              : 'border-sky-200/60 bg-gradient-to-b from-slate-700 to-slate-900 text-amber-200 hover:border-amber-300 hover:text-white'
                          }`}
                        >
                          {isListeningHere ? 'לחץ מקש...' : formatKeyCode(code)}
                        </button>
                        {keys.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveKey(action, idx)}
                            title="הסר מקש"
                            className="mr-0.5 -ml-1 flex h-6 w-6 items-center justify-center rounded-lg text-rose-300/80 hover:bg-rose-500/20 hover:text-rose-200"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {canAddMore && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setListening(
                          listening?.action === action && listening.index === 'add'
                            ? null
                            : { action, index: 'add' },
                        );
                      }}
                      className={`flex items-center gap-1 rounded-xl border border-dashed px-2.5 py-1.5 text-[11px] font-black transition ${
                        listening?.action === action && listening.index === 'add'
                          ? 'animate-pulse border-amber-300 bg-amber-400/25 text-amber-100'
                          : 'border-sky-300/45 bg-sky-500/10 text-sky-200 hover:border-sky-200 hover:bg-sky-500/20'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {listening?.action === action && listening.index === 'add'
                          ? 'לחץ מקש...'
                          : 'הוסף מקש'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          },
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
      <div className="rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#162744]/95 to-[#0c1629]/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-amber-300/70 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-lg">
              <Keyboard className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">הגדרות שליטה</h2>
              <p className="text-xs font-bold text-sky-200/85">
                לחץ על כל מקש כדי לשנותו. השינויים נשמרים ישירות בחשבון שלך.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-slate-800/80 text-white hover:bg-slate-700"
            title="חזרה"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conflict / Feedback Banner */}
        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-rose-400/80 bg-rose-950/90 px-4 py-2.5 text-xs font-black text-rose-100">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        )}
        {savedToast && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-emerald-400/80 bg-emerald-950/90 px-4 py-2.5 text-xs font-black text-emerald-100">
            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>הגדרות השליטה נשמרו בחשבון שלך!</span>
          </div>
        )}

        <div className="mt-4 space-y-4">
          {renderGroup('move', 'תנועה בזירה (WASD והחצים עובדים במקביל כברירת מחדל)')}
          {renderGroup('action', 'פעולות קרב')}
        </div>

        {/* Touch devices note */}
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-sky-300/25 bg-sky-950/50 px-3.5 py-2.5 text-[11px] font-bold text-sky-100/85">
          <Smartphone className="h-4 w-4 shrink-0 text-sky-300" />
          <span>
            בטלפונים וטאבלטים הג׳ויסטיק הווירטואלי וכפתורי הפצצה, האגרוף והבעיטה נשארים פעילים תמיד.
          </span>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-slate-800/90 px-4 py-2.5 text-xs font-black text-sky-100 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            איפוס לברירת מחדל
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/20 bg-slate-900 px-5 py-2.5 text-xs font-black text-slate-200 hover:bg-slate-800"
            >
              חזרה
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveClick()}
              className="flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-[0_4px_0_#9a3412] transition hover:brightness-105 active:translate-y-0.5 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'שומר...' : 'שמור הגדרות'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
