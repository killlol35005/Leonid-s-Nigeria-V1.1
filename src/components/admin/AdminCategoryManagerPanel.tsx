import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Edit3,
  GripVertical,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  CATEGORY_ICON_KEYS,
  CATEGORY_ICON_LABELS,
  getCategoriesForTab,
  type CategoryIconKey,
  type ItemCategoryDef,
} from '../../lib/itemCategories';
import { setItemCategories } from '../../lib/itemCategoriesStore';
import {
  ADMIN_CATEGORY_TABS,
  WARDROBE_TABS,
  getAdminCategoryTabMeta,
  itemEffectiveCategoryId,
  type AdminCategoryTabId,
  type WardrobeTabId,
} from '../../lib/wardrobeTabs';
import { WardrobeTabIcon } from '../WardrobeTabIcon';
import { CategoryIcon } from './CategoryIcon';

export interface AdminCategoryManagerPanelProps {
  draftItems: Array<{ id?: string; slot: string; categoryId?: string }>;
  initialTab?: AdminCategoryTabId;
  active?: boolean;
  compact?: boolean;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
  onItemsReassigned?: (fromCategoryId: string, toCategoryIdOrEmpty: string) => void;
}

export function AdminCategoryManagerPanel({
  draftItems,
  initialTab = 'shirts',
  active = true,
  compact = false,
  onToast,
  onItemsReassigned,
}: AdminCategoryManagerPanelProps) {
  const [categories, setCategories] = useState<ItemCategoryDef[]>([]);
  const [activeTab, setActiveTab] = useState<AdminCategoryTabId>(initialTab);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [newIcon, setNewIcon] = useState<CategoryIconKey>('wand');
  const [showNewIcons, setShowNewIcons] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editIcon, setEditIcon] = useState<CategoryIconKey>('sparkles');

  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ItemCategoryDef | null>(null);
  const [deleteMode, setDeleteMode] = useState<'move' | 'uncategorized'>('move');
  const [moveToId, setMoveToId] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [moveTarget, setMoveTarget] = useState<ItemCategoryDef | null>(null);
  const [moveTargetTab, setMoveTargetTab] = useState<WardrobeTabId>('hats');
  const [movePosition, setMovePosition] = useState<'preserve' | 'start' | 'end' | number>('preserve');
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setLoading(true);
    api
      .adminCategories()
      .then((res) => {
        if (cancelled) return;
        setCategories(res.categories);
        setItemCategories(res.categories);
      })
      .catch((err) => {
        if (!cancelled) {
          onToast('error', err instanceof Error ? err.message : 'שגיאה בטעינת הקטגוריות.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, onToast]);

  const draftCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of draftItems) {
      if (item.id && item.id.endsWith('_none')) continue;
      if (item.categoryId === '') continue;
      const effId = itemEffectiveCategoryId(item);
      map.set(effId, (map.get(effId) || 0) + 1);
    }
    return map;
  }, [draftItems]);

  const getCountForCategory = (cat: ItemCategoryDef) =>
    Math.max(cat.itemCount || 0, draftCounts.get(cat.id) || 0);

  const activeTabMeta = getAdminCategoryTabMeta(activeTab);
  const tabCategories = useMemo(
    () => getCategoriesForTab(categories, activeTab),
    [categories, activeTab],
  );

  const tabCounts = useMemo(() => {
    const counts = new Map<AdminCategoryTabId, number>();
    for (const t of ADMIN_CATEGORY_TABS) {
      counts.set(t.id, categories.filter((c) => c.parentTab === t.id).length);
    }
    return counts;
  }, [categories]);

  const handleSelectTab = (tabId: AdminCategoryTabId) => {
    setActiveTab(tabId);
    setEditingId(null);
    setDragId(null);
    setDropTargetId(null);
    dragIdRef.current = null;
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newLabel.trim();
    if (!clean) {
      onToast('error', 'יש להזין שם לקטגוריה החדשה.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.adminCreateCategory({
        label: clean,
        icon: newIcon,
        parentTab: activeTab,
      });
      setCategories(res.categories);
      setItemCategories(res.categories);
      setNewLabel('');
      setShowNewIcons(false);
      onToast('success', `הקטגוריה "${res.category.label}" נוספה ללשונית "${activeTabMeta.shortLabel}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה ביצירת הקטגוריה.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (cat: ItemCategoryDef) => {
    setEditingId(cat.id);
    setEditLabel(cat.label);
    setEditIcon(
      (CATEGORY_ICON_KEYS.includes(cat.icon as CategoryIconKey)
        ? cat.icon
        : 'sparkles') as CategoryIconKey,
    );
  };

  const handleSaveEdit = async (cat: ItemCategoryDef) => {
    const clean = editLabel.trim();
    if (!clean) {
      onToast('error', 'שם הקטגוריה אינו יכול להיות ריק.');
      return;
    }
    setBusyId(cat.id);
    try {
      const res = await api.adminUpdateCategory(cat.id, {
        label: clean,
        icon: editIcon,
      });
      setCategories(res.categories);
      setItemCategories(res.categories);
      setEditingId(null);
      onToast('success', `הקטגוריה עודכנה לשם "${res.category.label}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה בעדכון הקטגוריה.');
    } finally {
      setBusyId(null);
    }
  };

  const persistTabOrder = async (nextTabList: ItemCategoryDef[], activeId: string) => {
    const prevAll = categories;
    const orderById = new Map<string, number>();
    nextTabList.forEach((c, idx) => orderById.set(c.id, idx));
    const optimisticAll = categories.map((c) =>
      c.parentTab === activeTab && orderById.has(c.id)
        ? { ...c, sortOrder: orderById.get(c.id)! }
        : c,
    );
    setCategories(optimisticAll);
    setBusyId(activeId);
    try {
      const res = await api.adminReorderCategories(
        nextTabList.map((c) => c.id),
        activeTab,
      );
      setCategories(res.categories);
      setItemCategories(res.categories);
      onToast('success', `הסדר בלשונית "${activeTabMeta.shortLabel}" נשמר ועדכן את כרטיס השחקן.`);
    } catch (err) {
      setCategories(prevAll);
      onToast('error', err instanceof Error ? err.message : 'שגיאה בשמירת הסדר החדש.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tabCategories.length) return;
    const next = [...tabCategories];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    await persistTabOrder(next, moved.id);
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, catId: string) => {
    dragIdRef.current = catId;
    setDragId(catId);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', catId);
    } catch {
      // Ignore browser quirks
    }
  };

  const handleDragOver = (e: DragEvent<HTMLElement>, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const current = dragIdRef.current;
    if (current && current !== targetId && dropTargetId !== targetId) {
      setDropTargetId(targetId);
    }
  };

  const handleDragEnd = () => {
    dragIdRef.current = null;
    setDragId(null);
    setDropTargetId(null);
  };

  const handleDrop = async (e: DragEvent<HTMLElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = dragIdRef.current || e.dataTransfer.getData('text/plain');
    dragIdRef.current = null;
    setDragId(null);
    setDropTargetId(null);
    if (!sourceId || sourceId === targetId) return;

    const fromIdx = tabCategories.findIndex((c) => c.id === sourceId);
    const toIdx = tabCategories.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const next = [...tabCategories];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await persistTabOrder(next, moved.id);
  };

  const openDeleteConfirm = (cat: ItemCategoryDef) => {
    setDeleteTarget(cat);
    const sameTabFallback = tabCategories.find((c) => c.id !== cat.id);
    const anyFallback = categories.find((c) => c.id !== cat.id);
    const fallback = sameTabFallback || anyFallback;
    if (fallback) {
      setDeleteMode('move');
      setMoveToId(fallback.id);
    } else {
      setDeleteMode('uncategorized');
      setMoveToId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const count = getCountForCategory(deleteTarget);
    const targetParam =
      count > 0 ? (deleteMode === 'uncategorized' ? '__none__' : moveToId) : undefined;
    if (count > 0 && deleteMode === 'move' && (!moveToId || moveToId === deleteTarget.id)) {
      onToast('error', 'יש לבחור קטגוריית יעד או לבחור להשאיר את הפריטים ללא קטגוריה.');
      return;
    }

    setDeleting(true);
    try {
      const res = await api.adminDeleteCategory(deleteTarget.id, targetParam);
      setCategories(res.categories);
      setItemCategories(res.categories);
      if (count > 0) {
        onItemsReassigned?.(
          deleteTarget.id,
          deleteMode === 'uncategorized' ? '' : res.moveToCategoryId || moveToId,
        );
      }
      if (count > 0 && deleteMode === 'uncategorized') {
        onToast(
          'success',
          `הקטגוריה "${deleteTarget.label}" נמחקה. ${count} פריטים נשמרו ללא קטגוריה.`,
        );
      } else if (count > 0) {
        const targetName = categories.find((c) => c.id === moveToId)?.label || moveToId;
        onToast(
          'success',
          `הקטגוריה "${deleteTarget.label}" נמחקה ו-${count} פריטים הועברו ל"${targetName}".`,
        );
      } else {
        onToast('success', `הקטגוריה "${deleteTarget.label}" נמחקה בבטחה.`);
      }
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה במחיקת הקטגוריה.');
    } finally {
      setDeleting(false);
    }
  };

  const openMoveModal = (cat: ItemCategoryDef) => {
    const firstOtherTab =
      WARDROBE_TABS.find((t) => t.id !== cat.parentTab)?.id || WARDROBE_TABS[0].id;
    setMoveTarget(cat);
    setMoveTargetTab(firstOtherTab);
    setMovePosition('preserve');
  };

  useEffect(() => {
    if (!moveTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !moving) {
        setMoveTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveTarget, moving]);

  const handleConfirmMove = async () => {
    if (!moveTarget) return;
    if (moveTargetTab === moveTarget.parentTab) {
      onToast('error', 'יש לבחור לשונית יעד שונה מהלשונית הנוכחית.');
      return;
    }
    setMoving(true);
    try {
      const res = await api.adminMoveCategory(moveTarget.id, {
        targetTab: moveTargetTab,
        position: movePosition,
      });
      setCategories(res.categories);
      setItemCategories(res.categories);
      const fromMeta = getAdminCategoryTabMeta(res.fromTab as AdminCategoryTabId);
      const toMeta = getAdminCategoryTabMeta(res.toTab as AdminCategoryTabId);
      const movedCount = Math.max(res.movedItemCount || 0, getCountForCategory(moveTarget));
      setMoveTarget(null);
      setActiveTab(res.toTab as AdminCategoryTabId);
      setEditingId(null);
      if (movedCount > 0) {
        onToast(
          'success',
          `הקטגוריה "${moveTarget.label}" הועברה מ"${fromMeta.shortLabel}" אל "${toMeta.shortLabel}" יחד עם ${movedCount} פריטים.`,
        );
      } else {
        onToast(
          'success',
          `הקטגוריה "${moveTarget.label}" הועברה מ"${fromMeta.shortLabel}" אל "${toMeta.shortLabel}".`,
        );
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה בהעברת הקטגוריה.');
    } finally {
      setMoving(false);
    }
  };

  const deleteCount = deleteTarget ? getCountForCategory(deleteTarget) : 0;
  const sameTabTargets = deleteTarget
    ? categories.filter((c) => c.id !== deleteTarget.id && c.parentTab === deleteTarget.parentTab)
    : [];
  const otherTabTargets = deleteTarget
    ? categories.filter((c) => c.id !== deleteTarget.id && c.parentTab !== deleteTarget.parentTab)
    : [];

  const moveItemCount = moveTarget ? getCountForCategory(moveTarget) : 0;
  const moveSourceIndex = moveTarget
    ? tabCategories.findIndex((c) => c.id === moveTarget.id)
    : -1;
  const moveDestCategories = moveTarget
    ? getCategoriesForTab(categories, moveTargetTab).filter((c) => c.id !== moveTarget.id)
    : [];
  const preservedIndexPreview =
    moveSourceIndex >= 0
      ? Math.min(moveSourceIndex, moveDestCategories.length)
      : moveDestCategories.length;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Main Player Card Tabs Bar */}
      <div className="space-y-2">
        {!compact && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="font-display text-xl sm:text-2xl text-white flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#D97706] border-2 border-[#FEF9C3] shadow-[0_3px_0_#78350F] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#451A03]" aria-hidden="true" />
                </span>
                ניהול קטגוריות לפי לשוניות כרטיס השחקן
              </h2>
              <p className="text-xs text-sky-100/80 mt-0.5">
                בחר לשונית ראשית כדי לנהל ולסדר את הקטגוריות שמופיעות בתוכה בכרטיס השחקן.
              </p>
            </div>
            <div className="rounded-xl border-2 border-[#4F8DFF]/50 bg-[#0D1A44]/85 px-3 py-1.5 text-xs font-bold text-sky-100 whitespace-nowrap">
              סה״כ <span className="font-num text-[#FDE047]">{categories.length}</span> קטגוריות
            </div>
          </div>
        )}

        <div
          role="tablist"
          aria-label="לשוניות ראשיות של כרטיס השחקן"
          className="flex items-stretch gap-2 overflow-x-auto pb-2 pt-2 px-1 gz-admin-tabs-scroll"
        >
          {ADMIN_CATEGORY_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = tabCounts.get(tab.id) || 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={`group relative shrink-0 flex items-center gap-2.5 rounded-2xl border-[3px] px-3.5 py-2.5 cursor-pointer transition-[transform,box-shadow,filter] duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white whitespace-nowrap ${
                  isActive
                    ? '-translate-y-1 scale-[1.03] ring-2 ring-white/90'
                    : 'opacity-90 hover:opacity-100 hover:-translate-y-0.5 hover:brightness-105'
                } active:translate-y-0.5 active:scale-[0.98]`}
                style={{
                  borderColor: tab.borderHex,
                  background: isActive ? tab.activeBg : tab.idleBg,
                  boxShadow: isActive
                    ? `inset 0 3px 0 rgba(255,255,255,0.8), 0 5px 0 ${tab.borderHex}, 0 0 18px ${tab.glowRgba}`
                    : `inset 0 2px 0 rgba(255,255,255,0.5), 0 3px 0 ${tab.borderHex}`,
                }}
              >
                <span
                  className="pointer-events-none absolute top-[3px] inset-x-3 h-[5px] rounded-full bg-white/40"
                  aria-hidden="true"
                />
                <WardrobeTabIcon
                  id={tab.id}
                  active={isActive}
                  className="relative z-10 w-8 h-8 shrink-0"
                />
                <span className="relative z-10 flex flex-col items-start text-right leading-tight">
                  <span
                    className="font-display text-sm sm:text-[15px] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
                  >
                    {tab.shortLabel}
                  </span>
                  <span className="text-[10px] font-black text-white/95 bg-black/25 rounded-full px-1.5 py-0.5 mt-0.5 font-num">
                    {count} {tab.isPlayerCardTab ? 'קטגוריות' : 'משבצות'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Molded Active Tab Workspace */}
      <div
        className="rounded-[24px] border-[3px] p-3.5 sm:p-4 space-y-4 transition-[border-color] duration-200"
        style={{
          borderColor: activeTabMeta.accentHex,
          background: 'linear-gradient(180deg, rgba(22,38,88,0.96) 0%, rgba(13,24,58,0.98) 100%)',
          boxShadow: `inset 0 2px 0 rgba(255,255,255,0.18), 0 6px 0 #09112B, 0 14px 30px rgba(0,0,0,0.38)`,
        }}
      >
        {/* Active Tab Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="inline-flex items-center gap-2 rounded-full border-[2.5px] px-3.5 py-1.5 text-white shadow-sm shrink-0"
              style={{
                background: activeTabMeta.ribbonBg,
                borderColor: activeTabMeta.ribbonBorder,
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.48), 0 3px 0 rgba(0,0,0,0.28)',
              }}
            >
              <WardrobeTabIcon id={activeTab} active className="w-5 h-5" />
              <span className="font-display text-sm sm:text-base drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
                {activeTabMeta.label}
              </span>
            </div>
            {!activeTabMeta.isPlayerCardTab && (
              <span className="text-[11px] font-bold text-emerald-200 bg-emerald-500/15 border border-emerald-400/40 rounded-lg px-2.5 py-1">
                מאפייני מערכת של עיצוב הדמות והמפלצת
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-100/85 bg-[#0A1436]/80 border border-sky-400/25 rounded-xl px-2.5 py-1.5">
            <GripVertical className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
            גרור או השתמש בחצים כדי לשנות סדר
          </span>
        </div>

        {/* Add Category Form inside Active Tab */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border-2 border-[#4A6BC7]/80 bg-[#0F1B42]/95 p-3.5 space-y-3 shadow-[0_4px_0_#080F26]"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setShowNewIcons((v) => !v)}
              title="בחר אייקון לקטגוריה"
              aria-label="בחר אייקון לקטגוריה"
              className="w-11 h-11 shrink-0 rounded-xl border-2 border-[#7DD3FC] bg-gradient-to-b from-[#0EA5E9] to-[#0369A1] text-white flex items-center justify-center shadow-[0_3px_0_#082F49] hover:brightness-110 active:translate-y-0.5 active:shadow-none transition cursor-pointer"
            >
              <CategoryIcon icon={newIcon} className="w-5 h-5" />
            </button>
            <input
              type="text"
              required
              maxLength={40}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={`שם לקטגוריה חדשה בתוך "${activeTabMeta.shortLabel}"...`}
              className="gz-input flex-1 px-3.5 py-2.5 text-sm rounded-xl"
            />
            <button
              type="submit"
              disabled={creating || !newLabel.trim()}
              className="gz-btn-gold px-5 py-2.5 text-sm font-black inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              {creating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>הוסף קטגוריה</span>
            </button>
          </div>

          {showNewIcons && (
            <div className="pt-1 border-t border-white/10 space-y-1.5">
              <span className="text-[11px] font-bold text-sky-200/85 block">בחר אייקון:</span>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_ICON_KEYS.map((iconKey) => {
                  const selected = newIcon === iconKey;
                  return (
                    <button
                      key={iconKey}
                      type="button"
                      onClick={() => {
                        setNewIcon(iconKey);
                        setShowNewIcons(false);
                      }}
                      title={CATEGORY_ICON_LABELS[iconKey]}
                      aria-label={CATEGORY_ICON_LABELS[iconKey]}
                      aria-pressed={selected}
                      className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center transition cursor-pointer ${
                        selected
                          ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-white text-white shadow-[0_3px_0_#075985]'
                          : 'bg-[#09122D] border-[#2C4487] text-sky-200/80 hover:border-[#60A5FA] hover:text-white'
                      }`}
                    >
                      <CategoryIcon icon={iconKey} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </form>

        {/* Categories List for Active Tab */}
        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sky-200 text-sm font-bold">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            טוען קטגוריות...
          </div>
        ) : tabCategories.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-sky-400/35 bg-[#0C173A]/70 py-8 px-4 text-center space-y-1.5">
            <p className="font-display text-base text-sky-100">
              אין עדיין קטגוריות בלשונית &quot;{activeTabMeta.shortLabel}&quot;
            </p>
            <p className="text-xs text-sky-200/75">
              השתמש בשדה למעלה ולחץ על &quot;הוסף קטגוריה&quot; כדי ליצור את הראשונה.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5" role="list" aria-label={`קטגוריות בתוך ${activeTabMeta.label}`}>
            {tabCategories.map((cat, idx) => {
              const isEditing = editingId === cat.id;
              const count = getCountForCategory(cat);
              const isBusy = busyId === cat.id;
              const isDragging = dragId === cat.id;
              const isDropTarget = dropTargetId === cat.id && dragId !== cat.id;

              return (
                <div
                  key={cat.id}
                  role="listitem"
                  draggable={!isEditing && !isBusy}
                  onDragStart={(e) => handleDragStart(e, cat.id)}
                  onDragOver={(e) => handleDragOver(e, cat.id)}
                  onDragLeave={() => {
                    if (dropTargetId === cat.id) setDropTargetId(null);
                  }}
                  onDrop={(e) => void handleDrop(e, cat.id)}
                  onDragEnd={handleDragEnd}
                  className={`rounded-2xl border-[2.5px] p-3 transition-[transform,box-shadow,border-color,opacity] duration-150 ${
                    isEditing
                      ? 'bg-[#1D3068] border-[#FBBF24] shadow-[0_4px_0_#92400E]'
                      : isDropTarget
                        ? 'bg-[#1A3470] border-[#38BDF8] shadow-[0_0_0_3px_rgba(56,189,248,0.45),0_4px_0_#075985] scale-[1.01]'
                        : isDragging
                          ? 'opacity-45 bg-[#0E1A3D] border-dashed border-[#60A5FA]'
                          : 'bg-gradient-to-b from-[#1A2D63] to-[#13224E] border-[#3A56A6] shadow-[0_4px_0_#09122D] hover:border-[#60A5FA]'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveEdit(cat);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="gz-input flex-1 min-w-[180px] px-3 py-2 text-sm rounded-xl"
                          autoFocus
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSaveEdit(cat)}
                          className="gz-btn-gold px-4 py-2 text-xs font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          שמור
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="gz-btn-secondary px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          ביטול
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CATEGORY_ICON_KEYS.map((iconKey) => (
                          <button
                            key={iconKey}
                            type="button"
                            onClick={() => setEditIcon(iconKey)}
                            title={CATEGORY_ICON_LABELS[iconKey]}
                            aria-label={CATEGORY_ICON_LABELS[iconKey]}
                            className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center cursor-pointer transition ${
                              editIcon === iconKey
                                ? 'bg-[#38BDF8] border-white text-[#082F49] shadow-[0_2px_0_#0369A1]'
                                : 'bg-[#09122D] border-[#2C417A] text-sky-200/75 hover:text-white'
                            }`}
                          >
                            <CategoryIcon icon={iconKey} className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      {/* Drag handle + order index */}
                      <div
                        className="flex items-center gap-1 shrink-0 cursor-grab active:cursor-grabbing text-sky-300/75 hover:text-white select-none"
                        title="גרור לשינוי סדר"
                        aria-hidden="true"
                      >
                        <GripVertical className="w-4 h-4" />
                        <span className="w-6 h-6 rounded-lg bg-[#0B1536] border border-[#3E5DA8] text-[11px] font-black font-num text-[#FDE047] flex items-center justify-center">
                          {idx + 1}
                        </span>
                      </div>

                      {/* Category icon badge */}
                      <div
                        className={`w-10 h-10 shrink-0 rounded-xl border-2 flex items-center justify-center ${
                          cat.isBuiltIn
                            ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-[#BAE6FD] text-white shadow-[0_2px_0_#075985]'
                            : 'bg-gradient-to-b from-[#C084FC] to-[#7E22CE] border-[#F3E8FF] text-white shadow-[0_2px_0_#4C1D95]'
                        }`}
                      >
                        <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                      </div>

                      {/* Name & meta */}
                      <div className="flex-1 min-w-[140px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-white text-sm sm:text-[15px]">
                            {cat.label}
                          </span>
                          <span className="text-[11px] font-bold text-sky-100/90 bg-[#0A1330]/90 border border-sky-400/30 rounded-lg px-2 py-0.5 font-num whitespace-nowrap">
                            {count} פריטים
                          </span>
                          {cat.isBuiltIn ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-200">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              משבצת מערכת
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-purple-200">
                              מותאמת אישית
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0 || isBusy}
                          onClick={() => void handleMove(idx, -1)}
                          title="הזז למעלה"
                          aria-label={`הזז ${cat.label} למעלה`}
                          className="gz-btn-secondary w-9 h-9 flex items-center justify-center rounded-xl disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tabCategories.length - 1 || isBusy}
                          onClick={() => void handleMove(idx, 1)}
                          title="הזז למטה"
                          aria-label={`הזז ${cat.label} למטה`}
                          className="gz-btn-secondary w-9 h-9 flex items-center justify-center rounded-xl disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        {cat.parentTab !== 'avatar' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openMoveModal(cat)}
                            title="העבר ללשונית אחרת"
                            aria-label={`העבר את ${cat.label} ללשונית אחרת`}
                            className="px-2.5 sm:px-3 h-9 rounded-xl border-2 border-[#C4B5FD] bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] hover:brightness-110 active:translate-y-0.5 active:shadow-none text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_2px_0_#3B0764] transition cursor-pointer whitespace-nowrap disabled:opacity-45"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="hidden sm:inline">העבר ללשונית אחרת</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(cat)}
                          className="gz-btn-primary px-3 h-9 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          ערוך
                        </button>
                        <button
                          type="button"
                          disabled={cat.isBuiltIn || isBusy}
                          onClick={() => openDeleteConfirm(cat)}
                          title={
                            cat.isBuiltIn
                              ? 'משבצת מערכת שמורה לדמות השחקן — לא ניתן למחוק'
                              : 'מחק קטגוריה'
                          }
                          aria-label={`מחק ${cat.label}`}
                          className="w-9 h-9 rounded-xl border-2 border-rose-300/70 bg-gradient-to-b from-rose-500/40 to-rose-700/50 hover:from-rose-500 hover:to-rose-700 text-rose-100 flex items-center justify-center shadow-[0_2px_0_#4C0519] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Safe Delete + Reassign OR Leave Uncategorized Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gz-cat-delete-title"
          dir="rtl"
        >
          <div
            className="w-full max-w-md rounded-[24px] border-[3px] border-rose-400 bg-gradient-to-b from-[#331F49] to-[#17122B] p-6 space-y-4 shadow-[0_10px_0_#0D0716,0_24px_60px_rgba(0,0,0,0.8)] gz-admin-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 shrink-0 rounded-2xl bg-rose-500/25 border-2 border-rose-300 flex items-center justify-center text-rose-100 shadow-[0_3px_0_#4C0519]">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 id="gz-cat-delete-title" className="font-display text-lg text-white">
                  מחיקת קטגוריה: {deleteTarget.label}
                </h3>
                {deleteCount > 0 ? (
                  <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                    בקטגוריה זו משויכים{' '}
                    <strong className="font-num text-[#FDE047]">{deleteCount}</strong>{' '}
                    פריטים. אף פריט לא יימחק — בחר מה לעשות איתם לפני המחיקה:
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    בקטגוריה זו אין פריטים משויכים. האם למחוק את הקטגוריה לצמיתות?
                  </p>
                )}
              </div>
            </div>

            {deleteCount > 0 && (
              <div className="space-y-2.5">
                <label
                  className={`flex items-start gap-2.5 rounded-2xl border-2 p-3 cursor-pointer transition ${
                    deleteMode === 'move'
                      ? 'border-[#38BDF8] bg-[#162B66]/90'
                      : 'border-white/15 bg-[#0F1736]/70 hover:border-white/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="gz-cat-delete-mode"
                    checked={deleteMode === 'move'}
                    onChange={() => setDeleteMode('move')}
                    className="mt-1 accent-[#38BDF8]"
                  />
                  <div className="flex-1 space-y-2">
                    <span className="text-xs sm:text-sm font-bold text-white block">
                      העבר את הפריטים לקטגוריה אחרת
                    </span>
                    <select
                      disabled={deleteMode !== 'move'}
                      value={moveToId}
                      onChange={(e) => setMoveToId(e.target.value)}
                      className="gz-input w-full px-3 py-2 text-xs sm:text-sm rounded-xl disabled:opacity-50"
                    >
                      {sameTabTargets.length > 0 && (
                        <optgroup label={`באותה לשונית (${activeTabMeta.shortLabel})`}>
                          {sameTabTargets.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {otherTabTargets.length > 0 && (
                        <optgroup label="לשוניות אחרות">
                          {otherTabTargets.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label} ({getAdminCategoryTabMeta(c.parentTab).shortLabel})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 rounded-2xl border-2 p-3 cursor-pointer transition ${
                    deleteMode === 'uncategorized'
                      ? 'border-[#FBBF24] bg-[#3B2A14]/80'
                      : 'border-white/15 bg-[#0F1736]/70 hover:border-white/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="gz-cat-delete-mode"
                    checked={deleteMode === 'uncategorized'}
                    onChange={() => setDeleteMode('uncategorized')}
                    className="mt-1 accent-[#FBBF24]"
                  />
                  <div className="flex-1">
                    <span className="text-xs sm:text-sm font-bold text-white block">
                      השאר את הפריטים ללא קטגוריה
                    </span>
                    <span className="text-[11px] text-amber-100/80 block mt-0.5">
                      הפריטים יישארו זמינים וניתנים לעריכה בלי להיעלם מהמשחק.
                    </span>
                  </div>
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="gz-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                disabled={
                  deleting ||
                  (deleteCount > 0 && deleteMode === 'move' && !moveToId)
                }
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl border-2 border-rose-200 bg-gradient-to-b from-rose-500 to-rose-700 text-white text-xs font-black shadow-[0_3px_0_#881337] active:translate-y-0.5 active:shadow-none cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-55 whitespace-nowrap"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {deleteCount > 0
                    ? deleteMode === 'uncategorized'
                      ? 'מחק והשאר ללא קטגוריה'
                      : 'העבר פריטים ומחק'
                    : 'מחק קטגוריה'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Category Between Main Tabs Modal */}
      {moveTarget && (
        <div
          className="fixed inset-0 z-[92] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !moving && setMoveTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gz-cat-move-title"
          dir="rtl"
        >
          <div
            className="w-full max-w-lg rounded-[26px] border-[3px] border-[#A78BFA] bg-gradient-to-b from-[#203373] to-[#111D47] p-5 sm:p-6 space-y-4 shadow-[0_10px_0_#0A112D,0_24px_60px_rgba(0,0,0,0.8)] gz-admin-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-b from-[#A78BFA] to-[#6D28D9] border-2 border-[#EDE9FE] flex items-center justify-center text-white shadow-[0_3px_0_#3B0764]">
                <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <h3 id="gz-cat-move-title" className="font-display text-lg sm:text-xl text-white leading-snug">
                  העברת קטגוריה ללשונית אחרת
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-sky-100/90">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0C173B]/90 px-2 py-0.5 font-bold text-white">
                    <CategoryIcon icon={moveTarget.icon} className="w-3.5 h-3.5 text-[#C4B5FD]" />
                    {moveTarget.label}
                  </span>
                  <span className="text-sky-200/80">מתוך</span>
                  <span className="rounded-lg border border-sky-300/35 bg-sky-500/20 px-2 py-0.5 font-bold text-sky-100">
                    {getAdminCategoryTabMeta(moveTarget.parentTab).shortLabel}
                  </span>
                  <span className="rounded-lg border border-amber-300/35 bg-amber-500/15 px-2 py-0.5 font-bold text-[#FDE047] font-num">
                    {moveItemCount} פריטים
                  </span>
                </div>
              </div>
            </div>

            {/* Reassurance */}
            <div className="rounded-2xl border-2 border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs sm:text-[13px] text-emerald-100 leading-relaxed">
              {moveItemCount > 0 ? (
                <>
                  כל <strong className="font-num text-[#FDE047]">{moveItemCount}</strong> הפריטים
                  יישארו משויכים לקטגוריה ויעברו יחד איתה ללשונית החדשה — ללא מחיקה, שכפול או שינוי בהגדרות.
                </>
              ) : (
                <>שם הקטגוריה, האייקון וכל ההגדרות שלה יישמרו במלואם בלשונית החדשה.</>
              )}
            </div>

            {/* Destination Tab Picker */}
            <div className="space-y-2">
              <span className="text-xs font-black text-sky-100 block">
                בחר לשונית ראשית להעברה:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="בחירת לשונית יעד">
                {WARDROBE_TABS.map((tab) => {
                  const isCurrent = tab.id === moveTarget.parentTab;
                  const isSelected = !isCurrent && moveTargetTab === tab.id;
                  const count = tabCounts.get(tab.id) || 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isCurrent || moving}
                      onClick={() => {
                        setMoveTargetTab(tab.id);
                        setMovePosition('preserve');
                      }}
                      className={`relative flex items-center gap-2.5 rounded-2xl border-[2.5px] px-3 py-2.5 text-right transition-[transform,box-shadow,opacity,filter] duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white ${
                        isCurrent
                          ? 'opacity-45 cursor-not-allowed grayscale-[35%]'
                          : isSelected
                            ? 'scale-[1.02] ring-2 ring-white cursor-pointer'
                            : 'hover:brightness-110 hover:-translate-y-0.5 cursor-pointer opacity-90'
                      }`}
                      style={{
                        borderColor: tab.borderHex,
                        background: isSelected ? tab.activeBg : tab.idleBg,
                        boxShadow: isSelected
                          ? `inset 0 2px 0 rgba(255,255,255,0.75), 0 4px 0 ${tab.borderHex}, 0 0 14px ${tab.glowRgba}`
                          : `inset 0 2px 0 rgba(255,255,255,0.45), 0 3px 0 ${tab.borderHex}`,
                      }}
                    >
                      <WardrobeTabIcon id={tab.id} active={isSelected} className="w-8 h-8 shrink-0" />
                      <div className="flex-1 min-w-0 leading-tight">
                        <span className="font-display text-sm text-white block drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] truncate">
                          {tab.label}
                        </span>
                        <span className="text-[11px] font-bold text-white/90 font-num">
                          {isCurrent ? 'נוכחית' : `${count} קטגוריות`}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="w-6 h-6 shrink-0 rounded-full bg-white text-[#0F172A] flex items-center justify-center shadow-sm">
                          <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Position Selector */}
            <div className="space-y-1.5">
              <label htmlFor="gz-cat-move-position" className="text-xs font-black text-sky-100 block">
                מיקום בלשונית החדשה ({getAdminCategoryTabMeta(moveTargetTab).shortLabel}):
              </label>
              <select
                id="gz-cat-move-position"
                disabled={moving}
                value={typeof movePosition === 'number' ? String(movePosition) : movePosition}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'preserve' || v === 'start' || v === 'end') {
                    setMovePosition(v);
                  } else {
                    const num = Number(v);
                    setMovePosition(Number.isFinite(num) ? num : 'preserve');
                  }
                }}
                className="gz-input w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl"
              >
                <option value="preserve">
                  שמור על המיקום הנוכחי (מיקום {preservedIndexPreview + 1} מתוך {moveDestCategories.length + 1})
                </option>
                <option value="start">בראש הרשימה (מיקום 1)</option>
                <option value="end">בסוף הרשימה (מיקום {moveDestCategories.length + 1})</option>
                {moveDestCategories.length > 0 && (
                  <optgroup label="מיקום מדויק בלשונית היעד">
                    {Array.from({ length: moveDestCategories.length + 1 }, (_, pos) => (
                      <option key={pos} value={String(pos)}>
                        מיקום {pos + 1}
                        {pos < moveDestCategories.length
                          ? ` (לפני "${moveDestCategories[pos].label}")`
                          : ' (אחרונה)'}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={moving}
                onClick={() => setMoveTarget(null)}
                className="gz-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                disabled={moving || moveTargetTab === moveTarget.parentTab}
                onClick={() => void handleConfirmMove()}
                className="gz-btn-gold px-5 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
              >
                {moving ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                )}
                <span>אשר העברה</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
