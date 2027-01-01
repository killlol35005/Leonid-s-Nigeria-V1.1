import { Sparkles, X } from 'lucide-react';
import type { AdminCategoryTabId } from '../../lib/wardrobeTabs';
import { AdminCategoryManagerPanel } from './AdminCategoryManagerPanel';

interface AdminCategoryManagerModalProps {
  open: boolean;
  initialTab?: AdminCategoryTabId;
  draftItems: Array<{ id?: string; slot: string; categoryId?: string }>;
  onClose: () => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
  onItemsReassigned?: (fromCategoryId: string, toCategoryIdOrEmpty: string) => void;
}

export function AdminCategoryManagerModal({
  open,
  initialTab = 'shirts',
  draftItems,
  onClose,
  onToast,
  onItemsReassigned,
}: AdminCategoryManagerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gz-cat-mgr-title"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[26px] border-[3px] border-[#38BDF8]/85 bg-gradient-to-b from-[#243B7C] via-[#172656] to-[#0F193B] shadow-[0_10px_0_#09102A,0_26px_70px_rgba(0,0,0,0.75)] overflow-hidden gz-admin-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b-[3px] border-[#0B1433] bg-gradient-to-b from-[#2F4FA2] to-[#1E3473]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-2xl bg-gradient-to-b from-[#FDE047] to-[#D97706] border-2 border-[#FEF9C3] shadow-[0_3px_0_#92400E] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#3B1D00]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="gz-cat-mgr-title" className="font-display text-lg sm:text-xl text-white truncate">
                ניהול קטגוריות לפי לשוניות
              </h2>
              <p className="text-[11px] sm:text-xs text-sky-100/85 truncate">
                כל שינוי נשמר מיד ומתעדכן בזמן אמת בכרטיס השחקן.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור ניהול קטגוריות"
            className="w-10 h-10 shrink-0 rounded-xl bg-[#0F1733] hover:bg-rose-500/85 border-2 border-[#4B6BC7] hover:border-rose-200 text-white flex items-center justify-center shadow-[0_3px_0_#080C1B] active:translate-y-0.5 active:shadow-none transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <AdminCategoryManagerPanel
            active={open}
            compact
            initialTab={initialTab}
            draftItems={draftItems}
            onToast={onToast}
            onItemsReassigned={onItemsReassigned}
          />
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t-[3px] border-[#0B1433] bg-[#0F1A3F] flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold text-sky-200/80">
            ניתן לגרור קטגוריות כדי לקבוע את סדר הופעתן בכרטיס השחקן.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="gz-btn-gold px-5 py-2 text-xs font-black cursor-pointer whitespace-nowrap"
          >
            סיום וסגירה
          </button>
        </div>
      </div>
    </div>
  );
}
