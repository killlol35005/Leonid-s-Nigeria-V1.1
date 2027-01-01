import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderInput,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { GameCoinIcon } from '../GameCoinIcon';
import type { BulkPriceMode } from '../../lib/adminBulkActions';

interface BulkSelectToggleButtonProps {
  active: boolean;
  selectedCount: number;
  onToggle: () => void;
}

export function BulkSelectToggleButton({
  active,
  selectedCount,
  onToggle,
}: BulkSelectToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
        active
          ? 'bg-[#D4A853]/20 text-[#F4D284] border-[#D4A853]/55'
          : 'bg-white/[0.04] text-slate-200 border-white/[0.1] hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      {active ? (
        <CheckSquare className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
      ) : (
        <Square className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
      )}
      <span>{active ? 'יציאה מבחירה' : 'בחירה מרובה'}</span>
      {active && selectedCount > 0 ? (
        <span className="px-1.5 py-0.5 rounded bg-[#D4A853]/25 text-[#F4D284] text-[10px] font-num">
          {selectedCount}
        </span>
      ) : null}
    </button>
  );
}

interface BulkSelectionCheckboxProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function BulkSelectionCheckbox({ checked, label, onToggle }: BulkSelectionCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`w-6 h-6 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
        checked
          ? 'bg-[#D4A853] border-[#E5C17B] text-[#1A1205]'
          : 'bg-[#07090F]/80 border-white/25 text-transparent hover:border-[#D4A853]/70'
      }`}
    >
      {checked ? <CheckSquare className="w-4 h-4 stroke-[2.5]" aria-hidden="true" /> : null}
    </button>
  );
}

interface BulkActionBarProps {
  selectedCount: number;
  totalMatchingCount: number;
  pageCount?: number;
  allPageSelected?: boolean;
  allMatchingSelected: boolean;
  selectedOutsideFilterCount?: number;
  onSelectAllMatching: () => void;
  onSelectPage?: () => void;
  onClearSelection: () => void;
  onExitMode: () => void;
  children?: ReactNode;
}

export function BulkActionBar({
  selectedCount,
  totalMatchingCount,
  pageCount,
  allPageSelected,
  allMatchingSelected,
  selectedOutsideFilterCount = 0,
  onSelectAllMatching,
  onSelectPage,
  onClearSelection,
  onExitMode,
  children,
}: BulkActionBarProps) {
  return (
    <div className="rounded-xl border border-[#D4A853]/40 bg-[#111827]/95 p-3 space-y-2.5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-white">
            נבחרו <strong className="font-num text-[#F4D284]">{selectedCount}</strong> פריטים
          </span>
          {selectedOutsideFilterCount > 0 ? (
            <span className="text-[11px] text-amber-300/90">
              (כולל <span className="font-num">{selectedOutsideFilterCount}</span> מסנן/עמוד קודם)
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onSelectPage && pageCount && pageCount > 0 && pageCount < totalMatchingCount ? (
            <button
              type="button"
              onClick={onSelectPage}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 cursor-pointer"
            >
              {allPageSelected ? 'הסר עמוד זה' : `בחר עמוד (${pageCount})`}
            </button>
          ) : null}
          <button
            type="button"
            disabled={totalMatchingCount === 0}
            onClick={onSelectAllMatching}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 disabled:opacity-45 cursor-pointer"
          >
            {allMatchingSelected && totalMatchingCount > 0
              ? 'בטל בחירה מהסינון'
              : `בחר הכל (${totalMatchingCount})`}
          </button>
          {selectedCount > 0 ? (
            <button
              type="button"
              onClick={onClearSelection}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 cursor-pointer"
            >
              בטל בחירה
            </button>
          ) : null}
          <button
            type="button"
            onClick={onExitMode}
            className="px-2 py-1 rounded-lg text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            title="יציאה ממצב בחירה מרובה"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>סגור</span>
          </button>
        </div>
      </div>

      {selectedCount > 0 && children ? (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
          {children}
        </div>
      ) : selectedCount === 0 ? (
        <p className="text-[11px] text-slate-400">
          לחץ על כרטיסים או על תיבות הסימון כדי לבחור פריטים. הבחירה נשמרת במעבר בין עמודים.
        </p>
      ) : null}
    </div>
  );
}

interface BulkPaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function BulkPaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: BulkPaginationBarProps) {
  if (totalPages <= 1) return null;
  const start = currentPage * pageSize + 1;
  const end = Math.min(totalItems, (currentPage + 1) * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-xs text-slate-300">
      <span className="text-[11px] text-slate-400 font-num">
        מציג {start}–{end} מתוך {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 0}
          onClick={() => onPageChange(Math.max(0, currentPage - 1))}
          className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>הקודם</span>
        </button>
        <span className="px-2.5 py-1 text-[11px] font-num text-[#E5C17B]">
          עמוד {currentPage + 1} / {totalPages}
        </span>
        <button
          type="button"
          disabled={currentPage >= totalPages - 1}
          onClick={() => onPageChange(Math.min(totalPages - 1, currentPage + 1))}
          className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
        >
          <span>הבא</span>
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface BulkDeleteConfirmModalProps {
  open: boolean;
  count: number;
  previewNames: string[];
  warningNote?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function BulkDeleteConfirmModal({
  open,
  count,
  previewNames,
  warningNote,
  onConfirm,
  onCancel,
}: BulkDeleteConfirmModalProps) {
  if (!open) return null;
  const shown = previewNames.slice(0, 8);
  const extra = Math.max(0, previewNames.length - shown.length);

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl gz-surface border-rose-500/45 p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            <p className="text-base font-semibold text-white leading-relaxed">
              {count === 1
                ? 'אתה בטוח שאתה רוצה למחוק לצמיתות פריט אחד? לא יהיה ניתן לשחזר אותו.'
                : `אתה בטוח שאתה רוצה למחוק לצמיתות ${count} פריטים? לא יהיה ניתן לשחזר אותם.`}
            </p>
            <p className="text-xs text-slate-400">
              המחיקה תירשם בטיוטה ותבוצע רק לאחר אישור ב־&quot;צא ושמור את השינויים&quot;. ניתן לבטל עם Ctrl+Z עד אז.
            </p>
          </div>
        </div>

        {shown.length > 0 ? (
          <div className="rounded-xl bg-[#07090F] border border-white/[0.08] p-3 max-h-36 overflow-y-auto space-y-1 text-xs text-slate-300">
            {shown.map((n, idx) => (
              <div key={`${n}_${idx}`} className="truncate">
                • {n}
              </div>
            ))}
            {extra > 0 ? (
              <div className="text-[11px] text-slate-400 font-num pt-1">
                + עוד {extra} פריטים נוספים
              </div>
            ) : null}
          </div>
        ) : null}

        {warningNote ? (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 leading-relaxed">
            {warningNote}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="gz-btn-secondary px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            ביטול
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            מחק את כל הפריטים
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkPriceModalProps {
  open: boolean;
  count: number;
  title?: string;
  minPrice?: number;
  onApply: (mode: BulkPriceMode, value: number) => void;
  onCancel: () => void;
}

export function BulkPriceModal({
  open,
  count,
  title = 'שינוי מחירים מרובה',
  minPrice = 0,
  onApply,
  onCancel,
}: BulkPriceModalProps) {
  const [mode, setMode] = useState<BulkPriceMode>('set');
  const [rawValue, setRawValue] = useState('100');

  if (!open) return null;
  const numVal = Number(rawValue);
  const valid = rawValue.trim() !== '' && Number.isFinite(numVal) && (mode !== 'set' || numVal >= minPrice);

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl gz-surface border-[#D4A853]/35 p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h3 className="font-display text-lg text-white flex items-center gap-2">
            <GameCoinIcon className="w-5 h-5" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-400">
            השינוי יוחל על <strong className="font-num text-[#E5C17B]">{count}</strong> פריטים נבחרים בטיוטה.
          </p>
        </div>

        <div className="space-y-3">
          <label className="block space-y-1 text-xs text-slate-300">
            <span>סוג שינוי</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as BulkPriceMode)}
              className="gz-input w-full px-3 py-2 text-xs"
            >
              <option value="set">קבע מחיר קבוע</option>
              <option value="add">הוסף למחיר הנוכחי</option>
              <option value="remove">הפחת מהמחיר הנוכחי</option>
              <option value="percent">שנה באחוזים (לדוגמה: 20 או -15)</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs text-slate-300">
            <span>{mode === 'percent' ? 'אחוז שינוי (%)' : 'סכום במטבעות'}</span>
            <input
              type="number"
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
              className="gz-input w-full px-3 py-2 text-sm font-num"
              autoFocus
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="gz-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            ביטול
          </button>
          <button
            type="button"
            disabled={!valid}
            onClick={() => onApply(mode, numVal)}
            className="gz-btn-gold px-4 py-2 text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            החל על {count} פריטים
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkCategoryModalProps<T extends string> {
  open: boolean;
  count: number;
  title: string;
  label: string;
  options: Array<{ id: T; label: string }>;
  onApply: (category: T) => void;
  onCancel: () => void;
}

export function BulkCategoryModal<T extends string>({
  open,
  count,
  title,
  label,
  options,
  onApply,
  onCancel,
}: BulkCategoryModalProps<T>) {
  const [selected, setSelected] = useState<T>(() => options[0]?.id);
  if (!open) return null;
  const activeVal = options.some((o) => o.id === selected) ? selected : options[0]?.id;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl gz-surface border-[#D4A853]/35 p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h3 className="font-display text-lg text-white flex items-center gap-2">
            <FolderInput className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-400">
            העברת <strong className="font-num text-[#E5C17B]">{count}</strong> פריטים נבחרים בטיוטה.
          </p>
        </div>

        <label className="block space-y-1 text-xs text-slate-300">
          <span>{label}</span>
          <select
            value={activeVal}
            onChange={(e) => setSelected(e.target.value as T)}
            className="gz-input w-full px-3 py-2 text-xs"
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="gz-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            ביטול
          </button>
          <button
            type="button"
            disabled={!activeVal}
            onClick={() => onApply(activeVal)}
            className="gz-btn-gold px-4 py-2 text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            העבר {count} פריטים
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkPermissionModalProps {
  open: boolean;
  eligibleCount: number;
  skippedCount: number;
  onApply: (allowPersonalEdit: boolean) => void;
  onCancel: () => void;
}

export function BulkPermissionModal({
  open,
  eligibleCount,
  skippedCount,
  onApply,
  onCancel,
}: BulkPermissionModalProps) {
  const [allow, setAllow] = useState(true);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl gz-surface border-[#D4A853]/35 p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1">
          <h3 className="font-display text-lg text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-300" aria-hidden="true" />
            <span>שינוי הרשאות עריכה אישית</span>
          </h3>
          <p className="text-xs text-slate-400">
            יעודכן עבור <strong className="font-num text-[#E5C17B]">{eligibleCount}</strong> פריטי לבוש זכאים בטיוטה.
          </p>
        </div>

        {skippedCount > 0 ? (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
            שים לב: <strong className="font-num">{skippedCount}</strong> פריטים שנבחרו אינם פריטי לבוש הניתנים לעריכת מיקום וידולגו ללא שינוי.
          </div>
        ) : null}

        <div className="space-y-2">
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] cursor-pointer text-xs text-slate-200">
            <input
              type="radio"
              checked={allow}
              onChange={() => setAllow(true)}
              className="accent-[#D4A853]"
            />
            <span>אפשר לשחקנים לערוך מיקום/גודל באופן אישי</span>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] cursor-pointer text-xs text-slate-200">
            <input
              type="radio"
              checked={!allow}
              onChange={() => setAllow(false)}
              className="accent-[#D4A853]"
            />
            <span>נעל עריכה אישית (ברירת המחדל של המנהל בלבד)</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="gz-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            ביטול
          </button>
          <button
            type="button"
            disabled={eligibleCount === 0}
            onClick={() => onApply(allow)}
            className="gz-btn-gold px-4 py-2 text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            עדכן {eligibleCount} פריטים
          </button>
        </div>
      </div>
    </div>
  );
}
