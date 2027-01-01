import { useMemo, useState } from 'react';
import { getItemCategoryLabelMap, useItemCategories } from '../lib/itemCategoriesStore';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Calendar,
  Hash,
  Layers,
  PackageOpen,
  PawPrint,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AvatarSlot } from '../data/worldCatalog';
import type { CatalogPack } from '../types';
import {
  useAdminDraft,
  type DraftAdminCard,
  type DraftAdminItem,
  type DraftAdminPet,
} from './admin/AdminDraftContext';
import { CardVisual } from './CardVisual';
import { FashionItemIcon } from './FashionItemIcon';
import {
  applyPermanentDeleteToSnapshot,
  applyRestoreToSnapshot,
} from '../lib/adminBulkActions';
import {
  BulkActionBar,
  BulkDeleteConfirmModal,
  BulkPaginationBar,
  BulkSelectToggleButton,
  BulkSelectionCheckbox,
} from './admin/AdminBulkUI';

const ARCHIVE_PAGE_SIZE = 12;

type ArchiveCategoryFilter = 'all' | 'item' | 'pet' | 'card' | 'pack';

type ArchiveEntry =
  | {
      key: string;
      type: 'item';
      id: string;
      name: string;
      categoryLabel: string;
      archivedAt: number | null;
      ownerCount: number;
      isDirty: boolean;
      raw: DraftAdminItem;
    }
  | {
      key: string;
      type: 'pet';
      id: string;
      name: string;
      categoryLabel: string;
      archivedAt: number | null;
      ownerCount: number;
      isDirty: boolean;
      raw: DraftAdminPet;
    }
  | {
      key: string;
      type: 'card';
      id: string;
      name: string;
      categoryLabel: string;
      archivedAt: number | null;
      ownerCount: number;
      isDirty: boolean;
      raw: DraftAdminCard;
    }
  | {
      key: string;
      type: 'pack';
      id: string;
      name: string;
      categoryLabel: string;
      archivedAt: number | null;
      ownerCount: number;
      isDirty: boolean;
      raw: CatalogPack;
    };

const SLOT_LABELS: Partial<Record<AvatarSlot, string>> = {
  hat: 'כובע',
  shirt: 'חולצה',
  pants: 'מכנסיים',
  shoes: 'נעליים',
  outfit: 'חליפה / גלימה',
  glasses: 'משקפיים',
  costume: 'תחפושת',
  accessory: 'אביזר',
  species: 'מפלצת (גזע)',
  color: 'צבע גוף',
  eyeColor: 'צבע עיניים',
  eyes: 'סוג עיניים',
  expression: 'הבעת פנים',
};

function formatArchiveDate(ts: number | null): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return 'לא זמין';
  try {
    return new Intl.DateTimeFormat('he-IL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'לא זמין';
  }
}

interface AdminArchivePanelProps {
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function AdminArchivePanel({ onToast }: AdminArchivePanelProps) {
  const {
    draft,
    baseline,
    applyUpdate,
    resolveImageUrl,
    isItemDirty,
    isPetDirty,
    isCardDirty,
    isPackDirty,
  } = useAdminDraft();

  const [categoryFilter, setCategoryFilter] = useState<ArchiveCategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ArchiveEntry | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const itemCategories = useItemCategories();
  const dynamicSlotLabels = useMemo(() => getItemCategoryLabelMap(itemCategories), [itemCategories]);

  const archivedEntries = useMemo<ArchiveEntry[]>(() => {
    if (!draft) return [];
    const list: ArchiveEntry[] = [];

    for (const item of draft.items) {
      if (!item.archived) continue;
      const slotLabel = dynamicSlotLabels[item.slot] || SLOT_LABELS[item.slot];
      list.push({
        key: `item:${item.id}`,
        type: 'item',
        id: item.id,
        name: item.name,
        categoryLabel: slotLabel ? `בגד / פריט · ${slotLabel}` : 'פריט במשחק',
        archivedAt: item.archivedAt ?? null,
        ownerCount: item.ownerCount || 0,
        isDirty: isItemDirty(item.id),
        raw: item,
      });
    }

    for (const pet of draft.pets) {
      if (pet.active) continue;
      list.push({
        key: `pet:${pet.id}`,
        type: 'pet',
        id: pet.id,
        name: pet.name,
        categoryLabel: 'חיית מחמד',
        archivedAt: pet.updatedAt || null,
        ownerCount: pet.ownerCount || 0,
        isDirty: isPetDirty(pet.id),
        raw: pet,
      });
    }

    for (const card of draft.cards) {
      if (card.active !== false) continue;
      list.push({
        key: `card:${card.id}`,
        type: 'card',
        id: card.id,
        name: card.name,
        categoryLabel: 'קלף',
        archivedAt: card.archivedAt ?? null,
        ownerCount: card.ownerCount || 0,
        isDirty: isCardDirty(card.id),
        raw: card,
      });
    }

    for (const pack of draft.packs) {
      if (pack.active) continue;
      list.push({
        key: `pack:${pack.id}`,
        type: 'pack',
        id: pack.id,
        name: pack.name,
        categoryLabel: 'חבילה',
        archivedAt: pack.archivedAt ?? null,
        ownerCount: 0,
        isDirty: isPackDirty(pack.id),
        raw: pack,
      });
    }

    return list.sort((a, b) => (b.archivedAt || 0) - (a.archivedAt || 0));
  }, [draft, isCardDirty, isItemDirty, isPackDirty, isPetDirty]);

  const countsByType = useMemo(() => {
    const counts = { all: archivedEntries.length, item: 0, pet: 0, card: 0, pack: 0 };
    for (const e of archivedEntries) {
      counts[e.type] += 1;
    }
    return counts;
  }, [archivedEntries]);

  const pendingPermanentDeleteCount = useMemo(() => {
    if (!draft || !baseline) return 0;
    const baseSet = new Set((baseline.permanentlyDeletedItems || []).map((d) => `${d.type}:${d.id}`));
    return (draft.permanentlyDeletedItems || []).filter((d) => !baseSet.has(`${d.type}:${d.id}`)).length;
  }, [baseline, draft]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return archivedEntries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.type !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [archivedEntries, categoryFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ARCHIVE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedEntries = useMemo(
    () => filtered.slice(safePage * ARCHIVE_PAGE_SIZE, (safePage + 1) * ARCHIVE_PAGE_SIZE),
    [filtered, safePage],
  );

  const selectedEntries = useMemo(
    () => archivedEntries.filter((e) => selectedKeys.has(e.key)),
    [archivedEntries, selectedKeys],
  );
  const selectedKeySet = useMemo(
    () => new Set(selectedEntries.map((e) => e.key)),
    [selectedEntries],
  );
  const filteredKeys = useMemo(() => filtered.map((e) => e.key), [filtered]);
  const allMatchingSelected =
    filteredKeys.length > 0 && filteredKeys.every((k) => selectedKeySet.has(k));
  const pageKeys = useMemo(() => pagedEntries.map((e) => e.key), [pagedEntries]);
  const allPageSelected = pageKeys.length > 0 && pageKeys.every((k) => selectedKeySet.has(k));
  const selectedOutsideFilterCount = useMemo(() => {
    const fSet = new Set(filteredKeys);
    return selectedEntries.filter((e) => !fSet.has(e.key)).length;
  }, [filteredKeys, selectedEntries]);

  const toggleSelectKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleToggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) setSelectedKeys(new Set());
      return !prev;
    });
  };

  const handleSelectAllMatching = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allMatchingSelected) {
        for (const k of filteredKeys) next.delete(k);
      } else {
        for (const k of filteredKeys) next.add(k);
      }
      return next;
    });
  };

  const handleSelectPage = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const k of pageKeys) next.delete(k);
      } else {
        for (const k of pageKeys) next.add(k);
      }
      return next;
    });
  };

  const handleRestore = (entry: ArchiveEntry) => {
    applyUpdate(`שחזור מארכיון: ${entry.name}`, (prev) =>
      applyRestoreToSnapshot(prev, [{ type: entry.type, id: entry.id }]),
    );
    setSelectedKeys((prev) => {
      if (!prev.has(entry.key)) return prev;
      const next = new Set(prev);
      next.delete(entry.key);
      return next;
    });
    onToast(
      'success',
      `"${entry.name}" שוחזר למשחק בטיוטה עם המזהה וההגדרות המקוריות — יישמר ביציאה.`,
    );
  };

  const handleBulkRestore = () => {
    if (selectedEntries.length === 0) return;
    const targets = selectedEntries.map((e) => ({ type: e.type, id: e.id }));
    const count = targets.length;
    applyUpdate(`שחזור מרובה מארכיון (${count} פריטים)`, (prev) =>
      applyRestoreToSnapshot(prev, targets),
    );
    setSelectedKeys(new Set());
    onToast(
      'success',
      `${count} פריטים שוחזרו למשחק בטיוטה עם המזהים, התמונות וההגדרות המקוריים (ניתן לבטל עם Ctrl+Z).`,
    );
  };

  const handleConfirmPermanentDelete = () => {
    if (!deleteTarget) return;
    const entry = deleteTarget;
    applyUpdate(`מחיקה לצמיתות (טיוטה): ${entry.name}`, (prev) =>
      applyPermanentDeleteToSnapshot(prev, [{ type: entry.type, id: entry.id }]),
    );
    setSelectedKeys((prev) => {
      if (!prev.has(entry.key)) return prev;
      const next = new Set(prev);
      next.delete(entry.key);
      return next;
    });
    setDeleteTarget(null);
    onToast(
      'info',
      `"${entry.name}" סומן למחיקה לצמיתות בטיוטה. ניתן לבטל עם Ctrl+Z עד לשמירה ביציאה.`,
    );
  };

  const handleConfirmBulkPermanentDelete = () => {
    if (selectedEntries.length === 0) {
      setBulkDeleteOpen(false);
      return;
    }
    const targets = selectedEntries.map((e) => ({ type: e.type, id: e.id }));
    const count = targets.length;
    applyUpdate(`מחיקה לצמיתות מרובה (${count} פריטים)`, (prev) =>
      applyPermanentDeleteToSnapshot(prev, targets),
    );
    setBulkDeleteOpen(false);
    setSelectedKeys(new Set());
    onToast(
      'info',
      `${count} פריטים סומנו למחיקה לצמיתות בטיוטה (מהמשחק ומהארכיון). ניתן לבטל עם Ctrl+Z עד לשמירה ביציאה.`,
    );
  };

  const bulkOwnedCount = useMemo(
    () => selectedEntries.filter((e) => e.ownerCount > 0).length,
    [selectedEntries],
  );

  const renderThumbnail = (entry: ArchiveEntry) => {
    if (entry.type === 'item') {
      const resolvedSrc = entry.raw.imageSrc ? resolveImageUrl(entry.raw.imageSrc) : undefined;
      return (
        <div className="w-16 h-16 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
          <FashionItemIcon
            item={resolvedSrc ? { ...entry.raw, imageSrc: resolvedSrc } : entry.raw}
            size={48}
          />
        </div>
      );
    }

    if (entry.type === 'pet') {
      const src = resolveImageUrl(entry.raw.imageUrl);
      return (
        <div className="w-16 h-16 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
          {src ? (
            <img src={src} alt={entry.name} className="w-full h-full object-contain p-1" />
          ) : (
            <PawPrint className="w-6 h-6 text-slate-500" aria-hidden="true" />
          )}
        </div>
      );
    }

    if (entry.type === 'card') {
      const src = entry.raw.imageUrl ? resolveImageUrl(entry.raw.imageUrl) : '';
      return (
        <div className="w-16 h-16 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0 p-1">
          {src ? (
            <img src={src} alt={entry.name} className="w-full h-full object-contain" />
          ) : (
            <div className="scale-[0.28] origin-center pointer-events-none">
              <CardVisual card={entry.raw} />
            </div>
          )}
        </div>
      );
    }

    const packSrc = entry.raw.imageUrl ? resolveImageUrl(entry.raw.imageUrl) : '';
    return (
      <div className="w-16 h-16 rounded-xl bg-[#0D1322] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
        {packSrc ? (
          <img src={packSrc} alt={entry.name} className="w-full h-full object-contain p-1" />
        ) : (
          <PackageOpen
            className="w-7 h-7"
            style={{ color: entry.raw.accentColor || '#D4A853' }}
            aria-hidden="true"
          />
        )}
      </div>
    );
  };

  const renderCategoryIcon = (type: ArchiveEntry['type']) => {
    if (type === 'item') return <Sparkles className="w-3.5 h-3.5 text-purple-300" aria-hidden="true" />;
    if (type === 'pet') return <PawPrint className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />;
    if (type === 'card') return <Layers className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />;
    return <PackageOpen className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />;
  };

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="rounded-2xl gz-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-xl text-white flex items-center gap-2">
              <Archive className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
              ארכיון
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              כאן מרוכזים כל הפריטים שהועברו לארכיון או הוסרו מהמשחק הפעיל. ניתן לשחזר למשחק או למחוק לצמיתות.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BulkSelectToggleButton
              active={selectMode}
              selectedCount={selectedEntries.length}
              onToggle={handleToggleSelectMode}
            />
            <div className="text-xs text-slate-300 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2">
              פריטים בארכיון: <strong className="font-num text-[#D4A853]">{countsByType.all}</strong>
            </div>
          </div>
        </div>

        {pendingPermanentDeleteCount > 0 ? (
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 flex items-center gap-2 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-num">{pendingPermanentDeleteCount}</strong> פריטים מסומנים למחיקה לצמיתות בטיוטה.
              המחיקה תתבצע רק לאחר לחיצה על &quot;צא ושמור את השינויים&quot;, וניתן לבטל עכשיו באמצעות Ctrl+Z.
            </span>
          </div>
        ) : null}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `הכל (${countsByType.all})` },
                { id: 'item', label: `בגדים ופריטים (${countsByType.item})` },
                { id: 'pet', label: `חיות מחמד (${countsByType.pet})` },
                { id: 'card', label: `קלפים (${countsByType.card})` },
                { id: 'pack', label: `חבילות (${countsByType.pack})` },
              ] as Array<{ id: ArchiveCategoryFilter; label: string }>
            ).map((chip) => {
              const active = categoryFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(chip.id);
                    setPage(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4A853]/20 text-[#F4D284] border border-[#D4A853]/45'
                      : 'bg-white/[0.03] text-slate-400 border border-white/[0.07] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="חיפוש לפי שם, מזהה או קטגוריה..."
              className="gz-input w-full pr-9 pl-3 py-2 text-xs"
            />
          </div>
        </div>

        {selectMode ? (
          <BulkActionBar
            selectedCount={selectedEntries.length}
            totalMatchingCount={filtered.length}
            pageCount={pagedEntries.length}
            allPageSelected={allPageSelected}
            allMatchingSelected={allMatchingSelected}
            selectedOutsideFilterCount={selectedOutsideFilterCount}
            onSelectAllMatching={handleSelectAllMatching}
            onSelectPage={handleSelectPage}
            onClearSelection={() => setSelectedKeys(new Set())}
            onExitMode={handleToggleSelectMode}
          >
            <button
              type="button"
              onClick={handleBulkRestore}
              className="gz-btn-gold px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
              <span>שחזר הכל ({selectedEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/45 text-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>מחק לצמיתות ({selectedEntries.length})</span>
            </button>
          </BulkActionBar>
        ) : null}
      </div>

      {/* Archived Items Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl gz-surface p-12 text-center space-y-2">
          <Archive className="w-10 h-10 text-slate-600 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-300">
            {archivedEntries.length === 0
              ? 'הארכיון ריק כרגע — אין פריטים שהוסרו מהמשחק.'
              : 'לא נמצאו פריטים בארכיון התואמים לסינון.'}
          </p>
          <p className="text-xs text-slate-500">
            כשמעבירים בגדים, פריטים, חיות מחמד, קלפים או חבילות לארכיון, הם יופיעו כאן.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pagedEntries.map((entry) => {
              const isSelected = selectMode && selectedKeySet.has(entry.key);
              return (
                <div
                  key={entry.key}
                  onClick={selectMode ? () => toggleSelectKey(entry.key) : undefined}
                  className={`rounded-2xl gz-surface p-4 flex flex-col justify-between gap-4 border transition-all ${
                    selectMode ? 'cursor-pointer select-none' : ''
                  } ${
                    isSelected
                      ? 'border-[#D4A853] ring-2 ring-[#D4A853]/35 bg-[#D4A853]/[0.07]'
                      : entry.isDirty
                        ? 'border-amber-400/40'
                        : 'border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {selectMode ? (
                      <div className="pt-1">
                        <BulkSelectionCheckbox
                          checked={isSelected}
                          label={`בחר ${entry.name}`}
                          onToggle={() => toggleSelectKey(entry.key)}
                        />
                      </div>
                    ) : null}
                    {renderThumbnail(entry)}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white truncate">{entry.name}</h3>
                        {entry.isDirty ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] shrink-0">
                            טיוטה
                          </span>
                        ) : null}
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 bg-white/[0.04] border border-white/[0.07] rounded-md px-2 py-0.5">
                        {renderCategoryIcon(entry.type)}
                        <span className="truncate">{entry.categoryLabel}</span>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-400 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                          <span>תאריך העברה לארכיון:</span>
                          <span className="text-slate-300 font-num">{formatArchiveDate(entry.archivedAt)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Hash className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                          <span className="shrink-0">מזהה:</span>
                          <code
                            dir="ltr"
                            className="text-[11px] text-slate-200 bg-black/30 border border-white/[0.06] rounded px-1.5 py-0.5 truncate font-num"
                            title={entry.id}
                          >
                            {entry.id}
                          </code>
                        </div>
                        {entry.ownerCount > 0 ? (
                          <p className="text-[11px] text-amber-300/90">
                            בבעלות <span className="font-num">{entry.ownerCount}</span> שחקנים
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {!selectMode ? (
                    <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleRestore(entry)}
                        className="gz-btn-gold flex-1 min-h-[38px] px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>שחזר למשחק</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(entry)}
                        className="min-h-[38px] px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>מחק לצמיתות</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <BulkPaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={ARCHIVE_PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Permanent Delete Confirmation Modal (exact required copy) */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl gz-surface border-rose-500/45 p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <p className="text-base font-semibold text-white leading-relaxed">
                  אתה בטוח שאתה רוצה למחוק את הפריט לצמיתות? לא יהיה ניתן לשחזר אותו.
                </p>
                <p className="text-xs text-slate-400">
                  {deleteTarget.name}{' '}
                  <span dir="ltr" className="font-num text-slate-500">
                    ({deleteTarget.id})
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="gz-btn-secondary px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={handleConfirmPermanentDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                מחק לצמיתות
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <BulkDeleteConfirmModal
        open={bulkDeleteOpen}
        count={selectedEntries.length}
        previewNames={selectedEntries.map((e) => e.name)}
        warningNote={
          bulkOwnedCount > 0
            ? `שים לב: ${bulkOwnedCount} מהפריטים שנבחרו נמצאים כרגע בבעלות שחקנים. מחיקה לצמיתות תסיר אותם מהקטלוג, מהארכיון ומקבצי הפרויקט.`
            : undefined
        }
        onConfirm={handleConfirmBulkPermanentDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
}
