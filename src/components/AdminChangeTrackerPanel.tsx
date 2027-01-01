import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  GitBranch,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';

type ManifestResponse = Awaited<ReturnType<typeof api.adminChangeManifest>>;
type ManifestEntry = ManifestResponse['manifest']['entries'][number];

const CATEGORY_LABELS: Record<string, string> = {
  all: 'הכול',
  clothing: 'לבוש ופריטים',
  card: 'קלפים',
  pack: 'חבילות',
  pet: 'חיות מחמד',
  pet_friendship: 'הגדרות חברות חיות',
  clothing_transform: 'מיקום לבוש כללי',
  monster_clothing_transform: 'מיקום לבוש למפלצת',
  clothing_permission: 'הרשאות עריכה',
  catalog_layout: 'סידור קטלוגים ועמודים',
  image: 'תמונות',
  currency: 'מטבעות (זמן ריצה)',
  other: 'אחר',
};

const OPERATION_LABELS: Record<string, { label: string; cls: string }> = {
  add: { label: 'הוספה', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  edit: { label: 'עריכה', cls: 'bg-blue-500/20 text-blue-200 border-blue-400/30' },
  archive: { label: 'ארכיון', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
  restore: { label: 'שחזור', cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30' },
  delete: { label: 'מחיקה', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/30' },
  permanent_delete: {
    label: 'מחיקה לצמיתות',
    cls: 'bg-rose-600/30 text-rose-100 border-rose-400/40',
  },
  upload: { label: 'העלאת תמונה', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' },
  replace_image: {
    label: 'החלפת תמונה',
    cls: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
  },
  move_category: {
    label: 'העברת קטגוריה',
    cls: 'bg-teal-500/20 text-teal-200 border-teal-400/30',
  },
  reorder: { label: 'שינוי סדר', cls: 'bg-sky-500/20 text-sky-200 border-sky-400/30' },
  config_change: {
    label: 'שינוי הגדרה',
    cls: 'bg-amber-500/15 text-amber-200 border-amber-400/25',
  },
};

export interface AdminChangeTrackerPanelProps {
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminChangeTrackerPanel: React.FC<AdminChangeTrackerPanelProps> = ({ onToast }) => {
  const [data, setData] = useState<ManifestResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const [pendingOnly, setPendingOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [operationFilter, setOperationFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const loadManifest = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminChangeManifest({
        pendingOnly,
        category: categoryFilter,
        operation: operationFilter,
        limit: 200,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בטעינת יומן השינויים.');
    } finally {
      setLoading(false);
    }
  }, [pendingOnly, categoryFilter, operationFilter]);

  useEffect(() => {
    void loadManifest();
  }, [loadManifest]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopyCommand = async () => {
    const cmd =
      data?.manifest.aiSyncCommand ||
      'Synchronize all Admin Panel changes into the GAMEZONE project files.';
    try {
      await navigator.clipboard.writeText(cmd);
      onToast('success', 'הפקודה ל־Google AI Studio הועתקה ללוח.');
    } catch {
      onToast('info', cmd);
    }
  };

  const handleDownloadPackage = async () => {
    setDownloading(true);
    try {
      await api.adminDownloadSyncPackage();
      onToast('success', 'חבילת הסנכרון (Manifest + Snapshot + תמונות) הורדה בהצלחה.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה בהורדת חבילת הסנכרון.');
    } finally {
      setDownloading(false);
    }
  };

  const manifest = data?.manifest;
  const syncState = data?.trackedSyncState;

  return (
    <div className="space-y-5">
      {/* Status & AI Sync Command Banner */}
      <div className="rounded-2xl gz-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
              <h2 className="font-display text-lg text-white">מעקב שינויים וסנכרון מבוקר לפרויקט</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              כל שינוי שנשמר בלוח הניהול מתועד אוטומטית עם מצב לפני/אחרי ותמונת מצב מלאה, ואינו דורס
              קבצי מקור בזמן ריצה. כשאתה מוכן לעדכן את קבצי הפרויקט ל־GitHub, שלח את הפקודה הבאה
              ל־Google AI Studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadManifest()}
              disabled={loading}
              className="gz-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>רענן</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPackage()}
              disabled={downloading}
              className="gz-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4A853]" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
              )}
              <span>הורד חבילת סנכרון</span>
            </button>
          </div>
        </div>

        {/* AI Command Box */}
        <div className="rounded-xl bg-[#070A12] border border-[#D4A853]/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <code dir="ltr" className="text-xs sm:text-sm text-[#E5C17B] font-mono break-all">
            {manifest?.aiSyncCommand ||
              'Synchronize all Admin Panel changes into the GAMEZONE project files.'}
          </code>
          <button
            type="button"
            onClick={() => void handleCopyCommand()}
            className="gz-btn-gold px-3.5 py-2 text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>העתק פקודה</span>
          </button>
        </div>

        {/* Summary Metrics */}
        {manifest ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#0C101A] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">סטטוס קבצי הפרויקט</div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                {manifest.inSyncWithProjectFiles ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-300">מסונכרן</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <span className="text-amber-300">ממתין לסנכרון</span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#0C101A] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">שינויים ממתינים</div>
              <div className="mt-1 text-lg font-num font-bold text-amber-200">
                {manifest.summary.pendingChanges}
              </div>
            </div>

            <div className="rounded-xl bg-[#0C101A] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">שינויים שסונכרנו</div>
              <div className="mt-1 text-lg font-num font-bold text-emerald-300">
                {manifest.summary.syncedChanges}
              </div>
            </div>

            <div className="rounded-xl bg-[#0C101A] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">תמונות בהמתנה (Staged)</div>
              <div className="mt-1 flex items-center gap-1.5 text-lg font-num font-bold text-cyan-300">
                <ImageIcon className="w-4 h-4" aria-hidden="true" />
                <span>{manifest.stagedImages.filter((i) => !i.existsInTrackedPublic).length}</span>
              </div>
            </div>
          </div>
        ) : null}

        {/* Hashes & last sync metadata */}
        {manifest ? (
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-400 font-num">
            <span dir="ltr">
              Base Hash: {manifest.baseProjectSnapshotHash?.slice(0, 12) || 'none'}
            </span>
            <span dir="ltr">
              Desired Hash: {manifest.authoritativeSnapshotHash.slice(0, 12)}
            </span>
            {syncState?.lastSyncedAt ? (
              <span>
                סנכרון אחרון: {new Date(syncState.lastSyncedAt).toLocaleString('he-IL')}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <div className="rounded-2xl gz-surface p-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={pendingOnly}
            onChange={(e) => setPendingOnly(e.target.checked)}
            className="rounded border-white/20 bg-[#070A12]"
          />
          <span>הצג רק שינויים שממתינים לסנכרון</span>
        </label>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="gz-input px-3 py-1.5 text-xs rounded-lg"
          aria-label="סינון לפי קטגוריה"
        >
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              קטגוריה: {label}
            </option>
          ))}
        </select>

        <select
          value={operationFilter}
          onChange={(e) => setOperationFilter(e.target.value)}
          className="gz-input px-3 py-1.5 text-xs rounded-lg"
          aria-label="סינון לפי סוג פעולה"
        >
          <option value="all">פעולה: הכול</option>
          {Object.entries(OPERATION_LABELS).map(([k, meta]) => (
            <option key={k} value={k}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Change Entries List */}
      <div className="rounded-2xl gz-surface p-4 space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold text-white">יומן שינויים (לפני / אחרי)</h3>
          <span className="text-xs text-slate-400 font-num">
            {manifest?.entries.length || 0} רשומות
          </span>
        </div>

        {loading && !data ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#D4A853]" aria-hidden="true" />
            <span>טוען יומן שינויים...</span>
          </div>
        ) : !manifest || manifest.entries.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            אין עדיין רשומות שינוי התואמות לסינון הנוכחי.
          </div>
        ) : (
          <div className="space-y-2 max-h-[560px] overflow-y-auto pl-1">
            {manifest.entries.map((entry: ManifestEntry) => {
              const opMeta = OPERATION_LABELS[entry.operation] || {
                label: entry.operation,
                cls: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
              };
              const isOpen = expandedIds.has(entry.id);
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-white/[0.08] bg-[#0C101A] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(entry.id)}
                    className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-right hover:bg-white/[0.02] cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${opMeta.cls}`}
                      >
                        {opMeta.label}
                      </span>
                      <span className="text-xs font-medium text-white truncate max-w-[220px]">
                        {entry.itemName || entry.itemId}
                      </span>
                      <span className="text-[10px] text-slate-400 font-num" dir="ltr">
                        ({entry.itemId})
                      </span>
                      <span className="text-[10px] text-slate-400">
                        · {CATEGORY_LABELS[entry.category] || entry.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 text-[10px]">
                      {entry.synced ? (
                        <span className="text-emerald-300">סונכרן</span>
                      ) : entry.category === 'currency' ? (
                        <span className="text-slate-400">זמן ריצה בלבד</span>
                      ) : (
                        <span className="text-amber-300">ממתין לסנכרון</span>
                      )}
                      <span className="text-slate-500 font-num">
                        {new Date(entry.timestamp).toLocaleString('he-IL')}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="border-t border-white/[0.07] bg-[#070A12] p-3.5 space-y-3 text-xs">
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                        <span>מנהל: {entry.adminUsername || 'מערכת'}</span>
                        <span dir="ltr">Source: {entry.source}</span>
                        <span dir="ltr">Batch: {entry.batchId}</span>
                        {entry.configChanges.length > 0 ? (
                          <span dir="ltr">Fields: {entry.configChanges.join(', ')}</span>
                        ) : null}
                      </div>

                      {entry.imagePaths.length > 0 ? (
                        <div className="text-[11px] text-cyan-200 font-num" dir="ltr">
                          Images: {entry.imagePaths.join(' | ')}
                        </div>
                      ) : null}

                      <div className="grid md:grid-cols-2 gap-3">
                        <div className="rounded-lg border border-rose-500/20 bg-rose-950/10 p-2.5">
                          <div className="text-[10px] font-semibold text-rose-300 mb-1">
                            מצב מקורי (Before)
                          </div>
                          <pre
                            dir="ltr"
                            className="text-[10px] text-slate-300 overflow-x-auto max-h-56 font-mono whitespace-pre-wrap break-all"
                          >
                            {entry.before === null || entry.before === undefined
                              ? 'null (חדש)'
                              : JSON.stringify(entry.before, null, 2)}
                          </pre>
                        </div>

                        <div className="rounded-lg border border-emerald-500/20 bg-emerald-950/10 p-2.5">
                          <div className="text-[10px] font-semibold text-emerald-300 mb-1">
                            מצב חדש (After)
                          </div>
                          <pre
                            dir="ltr"
                            className="text-[10px] text-slate-200 overflow-x-auto max-h-56 font-mono whitespace-pre-wrap break-all"
                          >
                            {entry.after === null || entry.after === undefined
                              ? 'null (נמחק)'
                              : JSON.stringify(entry.after, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
