import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  FolderCog,
  FolderInput,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  CLOTHING_EDITABLE_SLOTS,
  type AvatarSlot,
  type ClothingRenderLayer,
  type CosmeticRarity,
  type CosmeticSource,
} from '../data/worldCatalog';
import type { UploadCategory } from '../lib/api';
import { AdminImageUpload } from './AdminImageUpload';
import { FashionItemIcon } from './FashionItemIcon';
import { pruneIdsFromCatalogLayout } from '../lib/catalogLayouts';
import {
  applyPermanentDeleteToSnapshot,
  applyRestoreToSnapshot,
  computeBulkPrice,
  type BulkPriceMode,
} from '../lib/adminBulkActions';
import {
  BulkActionBar,
  BulkCategoryModal,
  BulkDeleteConfirmModal,
  BulkPaginationBar,
  BulkPermissionModal,
  BulkPriceModal,
  BulkSelectToggleButton,
  BulkSelectionCheckbox,
} from './admin/AdminBulkUI';
import { useAdminDraft, type DraftAdminItem } from './admin/AdminDraftContext';
import { AdminCategoryManagerModal } from './admin/AdminCategoryManagerModal';
import { CategoryIcon } from './admin/CategoryIcon';
import { WardrobeTabIcon } from './WardrobeTabIcon';
import { getCategoriesForTab } from '../lib/itemCategories';
import { getItemCategoryLabelMap, useItemCategories } from '../lib/itemCategoriesStore';
import {
  ADMIN_CATEGORY_TABS,
  getDefaultSlotForTab,
  inferParentTabForSlot,
  itemEffectiveCategoryId,
  type AdminCategoryTabId,
} from '../lib/wardrobeTabs';

const ITEMS_PAGE_SIZE = 20;

interface AdminItemManagerProps {
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const RARITY_OPTIONS: Array<{ id: CosmeticRarity; label: string }> = [
  { id: 'common', label: 'רגיל' },
  { id: 'rare', label: 'נדיר' },
  { id: 'epic', label: 'אפי' },
  { id: 'legendary', label: 'אגדי' },
  { id: 'special', label: 'מיוחד' },
];

const SOURCE_OPTIONS: Array<{ id: CosmeticSource; label: string }> = [
  { id: 'shop', label: 'חנות קבועה' },
  { id: 'starter', label: 'חינם / התחלתי' },
  { id: 'rotating', label: 'חנות מתחלפת' },
  { id: 'event', label: 'אירוע עונתי' },
  { id: 'secret', label: 'סודי / חידה' },
];

function getUploadCategoryForSlot(slot: AvatarSlot): UploadCategory {
  if (slot === 'species') return 'pets';
  if (
    slot === 'hat' ||
    slot === 'shirt' ||
    slot === 'pants' ||
    slot === 'shoes' ||
    slot === 'outfit' ||
    slot === 'glasses' ||
    slot === 'costume'
  ) {
    return 'clothing';
  }
  if (
    slot === 'accessory' ||
    slot === 'color' ||
    slot === 'eyeColor' ||
    slot === 'eyes' ||
    slot === 'expression'
  ) {
    return 'items';
  }
  return 'other';
}

export function AdminItemManager({ onToast }: AdminItemManagerProps) {
  const { draft, applyUpdate, resolveImageUrl, isItemDirty } = useAdminDraft();
  const items = draft?.items || [];
  const itemCategories = useItemCategories();
  const categoryLabelMap = useMemo(() => getItemCategoryLabelMap(itemCategories), [itemCategories]);
  const categoryIconMap = useMemo(
    () => Object.fromEntries(itemCategories.map((c) => [c.id, c.icon])),
    [itemCategories],
  );
  const categoryOptions = useMemo(
    () => itemCategories.map((c) => ({ id: c.id as AvatarSlot, label: c.label })),
    [itemCategories],
  );

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [tabFilter, setTabFilter] = useState<'all' | AdminCategoryTabId>('all');
  const [slotFilter, setSlotFilter] = useState<'all' | '__none__' | string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived' | 'custom'>('all');

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formTab, setFormTab] = useState<AdminCategoryTabId>('hats');
  const [formCategoryId, setFormCategoryId] = useState<string>('hat');
  const [slot, setSlot] = useState<AvatarSlot>('hat');
  const [rarity, setRarity] = useState<CosmeticRarity>('rare');
  const [source, setSource] = useState<CosmeticSource>('shop');
  const [priceCoins, setPriceCoins] = useState(150);
  const [eventId, setEventId] = useState('');
  const [swatch, setSwatch] = useState('#7C3AED');
  const [secondary, setSecondary] = useState('#FFFFFF');
  const [layer, setLayer] = useState<ClothingRenderLayer>('front');
  const [imageSrc, setImageSrc] = useState('');
  const [archived, setArchived] = useState(false);

  // Confirm delete / archive dialog
  const [confirmItem, setConfirmItem] = useState<DraftAdminItem | null>(null);

  const categoryById = useMemo(
    () => new Map(itemCategories.map((c) => [c.id, c])),
    [itemCategories],
  );

  const formTabCategories = useMemo(
    () => getCategoriesForTab(itemCategories, formTab),
    [itemCategories, formTab],
  );

  const filterTabCategories = useMemo(
    () => (tabFilter === 'all' ? itemCategories : getCategoriesForTab(itemCategories, tabFilter)),
    [itemCategories, tabFilter],
  );

  const handleFormTabChange = (nextTab: AdminCategoryTabId) => {
    setFormTab(nextTab);
    const cats = getCategoriesForTab(itemCategories, nextTab);
    const first = cats[0];
    if (first) {
      setFormCategoryId(first.id);
      setSlot((first.isBuiltIn ? first.id : first.defaultSlot || getDefaultSlotForTab(nextTab)) as AvatarSlot);
    } else {
      setFormCategoryId('');
      setSlot(getDefaultSlotForTab(nextTab) as AvatarSlot);
    }
  };

  const handleFormCategoryChange = (nextCatId: string) => {
    setFormCategoryId(nextCatId);
    if (!nextCatId) {
      setSlot(getDefaultSlotForTab(formTab) as AvatarSlot);
      return;
    }
    const cat = categoryById.get(nextCatId);
    if (!cat) return;
    if (cat.isBuiltIn) {
      setSlot(cat.id as AvatarSlot);
    } else if (inferParentTabForSlot(slot) !== cat.parentTab) {
      setSlot((cat.defaultSlot || getDefaultSlotForTab(cat.parentTab)) as AvatarSlot);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setId('');
    setName('');
    setDescription('');
    setFormTab('hats');
    const hatsCats = getCategoriesForTab(itemCategories, 'hats');
    const firstHat = hatsCats[0];
    setFormCategoryId(firstHat?.id || 'hat');
    setSlot((firstHat?.isBuiltIn ? firstHat.id : firstHat?.defaultSlot || 'hat') as AvatarSlot);
    setRarity('rare');
    setSource('shop');
    setPriceCoins(150);
    setEventId('');
    setSwatch('#7C3AED');
    setSecondary('#FFFFFF');
    setLayer('front');
    setImageSrc('');
    setArchived(false);
  };

  const selectForEdit = (item: DraftAdminItem) => {
    setEditingId(item.id);
    setId(item.id);
    setName(item.name);
    setDescription(item.description || '');
    const effCatId = item.categoryId === '' ? '' : itemEffectiveCategoryId(item);
    const matchedCat = effCatId ? categoryById.get(effCatId) : undefined;
    setFormTab(matchedCat ? matchedCat.parentTab : inferParentTabForSlot(item.slot));
    setFormCategoryId(item.categoryId === '' ? '' : effCatId);
    setSlot(item.slot);
    setRarity(item.rarity);
    setSource(item.source || (item.freeStarter ? 'starter' : 'shop'));
    setPriceCoins(item.priceCoins || 0);
    setEventId(item.eventId || '');
    setSwatch(item.swatch || '#7C3AED');
    setSecondary(item.secondary || '#FFFFFF');
    setLayer(item.layer || 'front');
    setImageSrc(item.imageSrc || '');
    setArchived(Boolean(item.archived));
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 64);
    if (!cleanName) {
      onToast('error', 'יש להזין שם לפריט.');
      return;
    }
    const rawId = (editingId || id).trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const finalId = rawId || `custom_${slot}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (finalId.endsWith('_none')) {
      onToast('error', 'לא ניתן לערוך את פריט הברירת מחדל הריק.');
      return;
    }
    const existing = items.find((i) => i.id === finalId);
    const assignedCat = formCategoryId ? categoryById.get(formCategoryId) : undefined;
    const effectiveSlot: AvatarSlot = assignedCat
      ? ((assignedCat.isBuiltIn
          ? assignedCat.id
          : inferParentTabForSlot(slot) === assignedCat.parentTab
            ? slot
            : assignedCat.defaultSlot || getDefaultSlotForTab(assignedCat.parentTab)) as AvatarSlot)
      : slot;

    const nextItem: DraftAdminItem = {
      ...(existing || {
        isBuiltIn: false,
        ownerCount: 0,
        equippedCount: 0,
      }),
      id: finalId,
      name: cleanName,
      description: description.trim().slice(0, 260),
      slot: effectiveSlot,
      categoryId: formCategoryId,
      rarity,
      source,
      priceCoins: Math.max(0, Math.min(1_000_000, Math.round(Number(priceCoins) || 0))),
      eventId: eventId.trim().slice(0, 64),
      swatch: swatch.trim().slice(0, 24) || '#7C3AED',
      secondary: secondary.trim().slice(0, 24) || '#FFFFFF',
      layer,
      imageSrc: imageSrc.trim() || undefined,
      freeStarter: source === 'starter',
      archived,
      archivedAt: archived ? existing?.archivedAt ?? Date.now() : null,
    };

    applyUpdate(existing ? `עריכת פריט: ${cleanName}` : `הוספת פריט: ${cleanName}`, (prev) => {
      const idx = prev.items.findIndex((i) => i.id === finalId);
      const nextList = [...prev.items];
      if (idx >= 0) nextList[idx] = nextItem;
      else nextList.unshift(nextItem);
      return { ...prev, items: nextList };
    });

    onToast(
      'info',
      existing
        ? `הפריט "${cleanName}" עודכן בטיוטה — יישמר ביציאה.`
        : `הפריט "${cleanName}" נוסף לטיוטה — יישמר ביציאה.`,
    );
    resetForm();
  };

  const handleConfirmDeleteOrArchive = (mode: 'archive' | 'delete') => {
    if (!confirmItem) return;
    if (mode === 'delete' && !confirmItem.isBuiltIn && confirmItem.ownerCount === 0 && confirmItem.equippedCount === 0) {
      applyUpdate(`מחיקת פריט (טיוטה): ${confirmItem.name}`, (prev) => {
        const nextTransforms = { ...prev.clothingTransforms };
        delete nextTransforms[confirmItem.id];
        const nextMonsterTransforms = { ...prev.clothingMonsterTransforms };
        for (const k of Object.keys(nextMonsterTransforms)) {
          if (k.startsWith(`${confirmItem.id}::`)) delete nextMonsterTransforms[k];
        }
        const nextPermissions = { ...prev.clothingPermissions };
        delete nextPermissions[confirmItem.id];
        const l1 = pruneIdsFromCatalogLayout(prev.catalogLayouts, 'clothing', [confirmItem.id]).layouts;
        const nextLayouts = pruneIdsFromCatalogLayout(l1, 'furniture', [confirmItem.id]).layouts;
        return {
          ...prev,
          items: prev.items.filter((i) => i.id !== confirmItem.id),
          clothingTransforms: nextTransforms,
          clothingMonsterTransforms: nextMonsterTransforms,
          clothingPermissions: nextPermissions,
          catalogLayouts: nextLayouts,
        };
      });
      onToast('info', `"${confirmItem.name}" הוסר מהטיוטה — ניתן לשחזר עם Ctrl+Z.`);
    } else {
      applyUpdate(`העברה לארכיון (טיוטה): ${confirmItem.name}`, (prev) => ({
        ...prev,
        items: prev.items.map((i) =>
          i.id === confirmItem.id ? { ...i, archived: true, archivedAt: Date.now() } : i,
        ),
      }));
      onToast('info', `"${confirmItem.name}" סומן לארכיון בטיוטה — בעלויות שחקנים שמורות.`);
    }
    if (editingId === confirmItem.id) resetForm();
    setConfirmItem(null);
  };

  const handleToggleArchive = (item: DraftAdminItem) => {
    const nextArchived = !item.archived;
    applyUpdate(`${item.archived ? 'שחזור מארכיון' : 'העברה לארכיון'}: ${item.name}`, (prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.id === item.id
          ? { ...i, archived: nextArchived, archivedAt: nextArchived ? Date.now() : null }
          : i,
      ),
    }));
    onToast('info', item.archived ? `"${item.name}" הוחזר בטיוטה.` : `"${item.name}" הושבת בטיוטה.`);
  };

  const [page, setPage] = useState(0);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);
  const [bulkCategoryOpen, setBulkCategoryOpen] = useState(false);
  const [bulkPermissionOpen, setBulkPermissionOpen] = useState(false);

  const getItemTab = (item: DraftAdminItem): AdminCategoryTabId => {
    if (item.categoryId !== '') {
      const cat = categoryById.get(itemEffectiveCategoryId(item));
      if (cat) return cat.parentTab;
    }
    return inferParentTabForSlot(item.slot);
  };

  const uncategorizedCount = useMemo(
    () => items.filter((i) => !i.id.endsWith('_none') && i.categoryId === '').length,
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tabFilter !== 'all' && getItemTab(item) !== tabFilter) return false;
      if (slotFilter === '__none__') {
        if (item.categoryId !== '') return false;
      } else if (slotFilter !== 'all') {
        if (item.categoryId === '' || itemEffectiveCategoryId(item) !== slotFilter) return false;
      }
      if (statusFilter === 'active' && item.archived) return false;
      if (statusFilter === 'archived' && !item.archived) return false;
      if (statusFilter === 'custom' && item.isBuiltIn) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, tabFilter, slotFilter, statusFilter, categoryById]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedItems = useMemo(
    () => filtered.slice(safePage * ITEMS_PAGE_SIZE, (safePage + 1) * ITEMS_PAGE_SIZE),
    [filtered, safePage],
  );

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds],
  );
  const selectedIdSet = useMemo(() => new Set(selectedItems.map((i) => i.id)), [selectedItems]);
  const filteredIds = useMemo(() => filtered.map((i) => i.id), [filtered]);
  const allMatchingSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIdSet.has(id));
  const pageIds = useMemo(() => pagedItems.map((i) => i.id), [pagedItems]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIdSet.has(id));
  const selectedOutsideFilterCount = useMemo(() => {
    const fSet = new Set(filteredIds);
    return selectedItems.filter((i) => !fSet.has(i.id)).length;
  }, [filteredIds, selectedItems]);

  const selectedActiveItems = useMemo(
    () => selectedItems.filter((i) => !i.archived),
    [selectedItems],
  );
  const selectedArchivedItems = useMemo(
    () => selectedItems.filter((i) => i.archived),
    [selectedItems],
  );
  const selectedEditableClothing = useMemo(
    () => selectedItems.filter((i) => CLOTHING_EDITABLE_SLOTS.includes(i.slot) && !i.id.endsWith('_none')),
    [selectedItems],
  );
  const selectedOwnedCount = useMemo(
    () => selectedItems.filter((i) => i.ownerCount > 0 || i.equippedCount > 0).length,
    [selectedItems],
  );

  const toggleSelectId = (itemId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const handleToggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  };

  const handleSelectAllMatching = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allMatchingSelected) {
        for (const id of filteredIds) next.delete(id);
      } else {
        for (const id of filteredIds) next.add(id);
      }
      return next;
    });
  };

  const handleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const handleBulkArchive = () => {
    if (selectedActiveItems.length === 0) {
      onToast('info', 'כל הפריטים שנבחרו כבר נמצאים בארכיון.');
      return;
    }
    const targetIds = new Set(selectedActiveItems.map((i) => i.id));
    const skipped = selectedItems.length - targetIds.size;
    const now = Date.now();
    applyUpdate(`העברה מרובה לארכיון (${targetIds.size} פריטים)`, (prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        targetIds.has(i.id) ? { ...i, archived: true, archivedAt: now } : i,
      ),
    }));
    setSelectedIds(new Set());
    onToast(
      'info',
      skipped > 0
        ? `${targetIds.size} פריטים הועברו לארכיון בטיוטה (${skipped} כבר היו בארכיון).`
        : `${targetIds.size} פריטים הועברו לארכיון בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
  };

  const handleBulkRestore = () => {
    if (selectedArchivedItems.length === 0) return;
    const targets = selectedArchivedItems.map((i) => ({ type: 'item' as const, id: i.id }));
    applyUpdate(`שחזור מרובה מארכיון (${targets.length} פריטים)`, (prev) =>
      applyRestoreToSnapshot(prev, targets),
    );
    setSelectedIds(new Set());
    onToast('success', `${targets.length} פריטים שוחזרו בטיוטה עם המזהים וההגדרות המקוריים.`);
  };

  const handleItemsReassigned = (fromCategoryId: string, toCategoryIdOrEmpty: string) => {
    const targetCat = toCategoryIdOrEmpty ? categoryById.get(toCategoryIdOrEmpty) : undefined;
    const labelSuffix = toCategoryIdOrEmpty
      ? categoryLabelMap[toCategoryIdOrEmpty] || toCategoryIdOrEmpty
      : 'ללא קטגוריה';
    applyUpdate(
      `העברת פריטים מקטגוריה שנמחקה (${categoryLabelMap[fromCategoryId] || fromCategoryId} -> ${labelSuffix})`,
      (prev) => ({
        ...prev,
        items: prev.items.map((i) => {
          if (i.categoryId === '' || itemEffectiveCategoryId(i) !== fromCategoryId) return i;
          if (!toCategoryIdOrEmpty) {
            return { ...i, categoryId: '' };
          }
          let nextSlot = i.slot;
          if (targetCat?.isBuiltIn) {
            nextSlot = targetCat.id as AvatarSlot;
          } else if (targetCat && inferParentTabForSlot(i.slot) !== targetCat.parentTab) {
            nextSlot = (targetCat.defaultSlot || getDefaultSlotForTab(targetCat.parentTab)) as AvatarSlot;
          }
          return { ...i, slot: nextSlot, categoryId: toCategoryIdOrEmpty };
        }),
      }),
    );
    if (slotFilter === fromCategoryId) {
      setSlotFilter('all');
    }
    if (formCategoryId === fromCategoryId) {
      setFormCategoryId(toCategoryIdOrEmpty);
      if (targetCat?.isBuiltIn) {
        setSlot(targetCat.id as AvatarSlot);
      }
    }
  };

  const handleBulkCategoryApply = (nextCatId: AvatarSlot) => {
    const targetIds = new Set(selectedItems.map((i) => i.id));
    const targetCat = categoryById.get(nextCatId);
    const label = categoryLabelMap[nextCatId] || nextCatId;
    applyUpdate(`העברת קטגוריה מרובה (${targetIds.size} פריטים -> ${label})`, (prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        if (!targetIds.has(i.id)) return i;
        let nextSlot = i.slot;
        if (targetCat?.isBuiltIn) {
          nextSlot = targetCat.id as AvatarSlot;
        } else if (targetCat && inferParentTabForSlot(i.slot) !== targetCat.parentTab) {
          nextSlot = (targetCat.defaultSlot || getDefaultSlotForTab(targetCat.parentTab)) as AvatarSlot;
        }
        return { ...i, slot: nextSlot, categoryId: nextCatId };
      }),
    }));
    setBulkCategoryOpen(false);
    setSelectedIds(new Set());
    onToast('success', `${targetIds.size} פריטים הועברו לקטגוריה "${label}" בטיוטה.`);
  };

  const handleBulkPriceApply = (mode: BulkPriceMode, value: number) => {
    const targetIds = new Set(selectedItems.map((i) => i.id));
    applyUpdate(`שינוי מחירים מרובה (${targetIds.size} פריטים)`, (prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        targetIds.has(i.id)
          ? { ...i, priceCoins: computeBulkPrice(i.priceCoins, mode, value, 0, 1_000_000) }
          : i,
      ),
    }));
    setBulkPriceOpen(false);
    setSelectedIds(new Set());
    onToast('success', `המחירים של ${targetIds.size} פריטים עודכנו בטיוטה.`);
  };

  const handleBulkPermissionApply = (allowPersonalEdit: boolean) => {
    const eligibleIds = selectedEditableClothing.map((i) => i.id);
    if (eligibleIds.length === 0) {
      setBulkPermissionOpen(false);
      return;
    }
    const skipped = selectedItems.length - eligibleIds.length;
    applyUpdate(`שינוי הרשאות מרובה (${eligibleIds.length} פריטים)`, (prev) => {
      const nextPermissions = { ...prev.clothingPermissions };
      for (const itemId of eligibleIds) {
        nextPermissions[itemId] = allowPersonalEdit;
      }
      return { ...prev, clothingPermissions: nextPermissions };
    });
    setBulkPermissionOpen(false);
    setSelectedIds(new Set());
    onToast(
      'success',
      skipped > 0
        ? `עודכנו הרשאות עבור ${eligibleIds.length} פריטי לבוש (${skipped} פריטים לא זכאים דולגו).`
        : `עודכנו הרשאות עבור ${eligibleIds.length} פריטי לבוש בטיוטה.`,
    );
  };

  const handleConfirmBulkPermanentDelete = () => {
    if (selectedItems.length === 0) {
      setBulkDeleteOpen(false);
      return;
    }
    const targets = selectedItems.map((i) => ({ type: 'item' as const, id: i.id }));
    const count = targets.length;
    applyUpdate(`מחיקה לצמיתות מרובה (${count} פריטים)`, (prev) =>
      applyPermanentDeleteToSnapshot(prev, targets),
    );
    if (editingId && selectedIdSet.has(editingId)) resetForm();
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());
    onToast(
      'info',
      `${count} פריטים סומנו למחיקה לצמיתות בטיוטה (מהקטלוג ומהארכיון). ניתן לבטל עם Ctrl+Z עד לשמירה ביציאה.`,
    );
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Add / Edit Item Form */}
      <form onSubmit={handleSave} className="lg:col-span-5 rounded-3xl gz-surface p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-sky-300/15">
          <h2 className="font-display text-lg sm:text-xl text-white flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-amber-900 shadow-[0_3px_0_#78350f] flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4 text-amber-950 stroke-[2.8]" aria-hidden="true" />
            </span>
            <span>{editingId ? `עריכת פריט: ${name || editingId}` : 'הוספת פריט חדש למשחק'}</span>
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="gz-btn-secondary px-2.5 py-1 text-xs rounded-xl cursor-pointer"
            >
              בטל עריכה
            </button>
          ) : null}
        </div>

        <input
          type="text"
          dir="ltr"
          disabled={Boolean(editingId)}
          placeholder="מזהה ייחודי באנגלית (אופציונלי לפריט חדש)"
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="gz-input w-full px-3.5 py-2 text-xs font-num text-left disabled:opacity-60"
        />

        <input
          required
          type="text"
          placeholder="שם הפריט בעברית"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="gz-input w-full px-3.5 py-2 text-sm"
        />

        <textarea
          rows={2}
          placeholder="תיאור הפריט (אופציונלי)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="gz-input w-full px-3.5 py-2 text-sm"
        />

        {/* Main Player Card Tab -> Filtered Categories */}
        <div className="space-y-1.5 text-xs text-sky-100/85">
          <div className="flex items-center justify-between gap-1">
            <label htmlFor="gz-item-tab-select" className="font-bold">
              לשונית ראשית בכרטיס השחקן
            </label>
            <button
              type="button"
              onClick={() => setCategoryModalOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FDE047] hover:text-amber-200 underline decoration-amber-400/50 underline-offset-2 cursor-pointer"
              title="הוסף, ערוך, סדר או מחק קטגוריות לפי לשוניות"
            >
              <FolderCog className="w-3 h-3" aria-hidden="true" />
              <span>ניהול קטגוריות</span>
            </button>
          </div>
          <select
            id="gz-item-tab-select"
            value={formTab}
            onChange={(e) => handleFormTabChange(e.target.value as AdminCategoryTabId)}
            className="gz-input w-full px-3 py-2 text-xs font-bold"
          >
            {ADMIN_CATEGORY_TABS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1 text-xs text-sky-100/85">
            <label htmlFor="gz-item-slot-select" className="font-bold block">
              קטגוריה / משבצת
            </label>
            <select
              id="gz-item-slot-select"
              value={formCategoryId}
              onChange={(e) => handleFormCategoryChange(e.target.value)}
              className="gz-input w-full px-3 py-2 text-xs font-semibold"
            >
              {formTabCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
              <option value="">ללא קטגוריה</option>
            </select>
          </div>
          <label className="space-y-1 text-xs text-sky-100/85 font-bold">
            <span>נדירות</span>
            <select
              value={rarity}
              onChange={(e) => setRarity(e.target.value as CosmeticRarity)}
              className="gz-input w-full px-3 py-2 text-xs font-normal"
            >
              {RARITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-slate-400">
            <span>אופן השגה</span>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as CosmeticSource)}
              className="gz-input w-full px-3 py-2 text-xs"
            >
              {SOURCE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>מחיר (מטבעות)</span>
            <input
              type="number"
              min={0}
              value={priceCoins}
              onChange={(e) => setPriceCoins(Number(e.target.value))}
              className="gz-input w-full px-3 py-2 text-xs font-num"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1 text-xs text-slate-400">
            <span>שכבת ציור</span>
            <select
              value={layer}
              onChange={(e) => setLayer(e.target.value as ClothingRenderLayer)}
              className="gz-input w-full px-2.5 py-2 text-xs"
            >
              <option value="back">אחור</option>
              <option value="body">גוף</option>
              <option value="front">חזית</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>צבע ראשי</span>
            <input
              type="color"
              value={swatch}
              onChange={(e) => setSwatch(e.target.value)}
              className="w-full h-[36px] rounded-xl bg-[#07090F] border border-white/[0.12] p-0.5 cursor-pointer"
            />
          </label>
          <label className="space-y-1 text-xs text-slate-400">
            <span>צבע משני</span>
            <input
              type="color"
              value={secondary}
              onChange={(e) => setSecondary(e.target.value)}
              className="w-full h-[36px] rounded-xl bg-[#07090F] border border-white/[0.12] p-0.5 cursor-pointer"
            />
          </label>
        </div>

        {source === 'event' ? (
          <input
            type="text"
            dir="ltr"
            placeholder="מזהה אירוע (למשל winter_fest)"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="gz-input w-full px-3 py-2 text-xs font-num text-left"
          />
        ) : null}

        <AdminImageUpload
          label="תמונת פריט (Ctrl+V או העלאה — טיוטה)"
          value={imageSrc}
          onChange={setImageSrc}
          onToast={onToast}
          category={getUploadCategoryForSlot(slot)}
          nameHint={name || editingId || id || slot}
        />

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
            className="accent-[#D4A853]"
          />
          מושבת / ארכיון (מוסתר מהחנות אך נשמר למי שכבר רכש)
        </label>

        <button type="submit" className="gz-btn-gold w-full min-h-[44px] py-2.5 text-sm">
          {editingId ? 'עדכן פריט בטיוטה' : 'הוסף פריט לטיוטה'}
        </button>
      </form>

      {/* Item List */}
      <div className="lg:col-span-7 rounded-3xl gz-surface p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-sky-300/15">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg sm:text-xl text-white flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-b from-sky-300 to-blue-600 border-2 border-sky-950 shadow-[0_3px_0_#082f49] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span>כל הפריטים ({filtered.length})</span>
            </h2>
            <BulkSelectToggleButton
              active={selectMode}
              selectedCount={selectedItems.length}
              onToggle={handleToggleSelectMode}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoryModalOpen(true)}
              className="gz-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderCog className="w-4 h-4" aria-hidden="true" />
              <span>ניהול קטגוריות</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all' as const, label: 'הכל' },
              { id: 'active' as const, label: 'פעילים' },
              { id: 'archived' as const, label: 'בארכיון' },
              { id: 'custom' as const, label: 'פריטי מנהל' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setStatusFilter(f.id);
                  setPage(0);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border-2 transition-all active:translate-y-0.5 ${
                  statusFilter === f.id
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-amber-900 shadow-[0_2px_0_#78350f]'
                    : 'bg-sky-950/55 text-sky-100/80 border-sky-300/20 hover:border-sky-300/45 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search
              className="w-3.5 h-3.5 text-sky-300/70 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="חפש לפי שם, תיאור או מזהה..."
              className="gz-input w-full pr-9 pl-8 py-2 text-xs"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(0);
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sky-300/70 hover:text-white cursor-pointer"
                aria-label="נקה חיפוש"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <select
            value={slotFilter}
            onChange={(e) => {
              setSlotFilter(e.target.value);
              setPage(0);
            }}
            className="gz-input px-3 py-2 text-xs font-semibold"
            aria-label="סנן לפי קטגוריה"
          >
            <option value="all">כל הקטגוריות בלשונית</option>
            {filterTabCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
            {uncategorizedCount > 0 && (
              <option value="__none__">ללא קטגוריה ({uncategorizedCount})</option>
            )}
          </select>
        </div>

        {/* Player Card Main Tab Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 gz-admin-tabs-scroll">
          <button
            type="button"
            onClick={() => {
              setTabFilter('all');
              setSlotFilter('all');
              setPage(0);
            }}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer active:translate-y-0.5 whitespace-nowrap ${
              tabFilter === 'all'
                ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#3B1D00] border-[#FEF08A] shadow-[0_3px_0_#92400E]'
                : 'bg-[#0F1C44]/85 text-sky-100/85 border-[#3A56A6] hover:border-[#60A5FA] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>כל הלשוניות</span>
          </button>
          {ADMIN_CATEGORY_TABS.map((t) => {
            const active = tabFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTabFilter(t.id);
                  setSlotFilter('all');
                  setPage(0);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all cursor-pointer active:translate-y-0.5 whitespace-nowrap ${
                  active ? 'text-white scale-[1.02]' : 'text-white/90 opacity-85 hover:opacity-100'
                }`}
                style={{
                  borderColor: t.borderHex,
                  background: active ? t.activeBg : t.idleBg,
                  boxShadow: active
                    ? `inset 0 2px 0 rgba(255,255,255,0.7), 0 3px 0 ${t.borderHex}`
                    : `0 2px 0 ${t.borderHex}`,
                }}
              >
                <WardrobeTabIcon id={t.id} active={active} className="w-5 h-5" />
                <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">{t.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-category filter strip scoped to the active main tab */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 gz-admin-tabs-scroll">
          <button
            type="button"
            onClick={() => {
              setSlotFilter('all');
              setPage(0);
            }}
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all cursor-pointer whitespace-nowrap ${
              slotFilter === 'all'
                ? 'bg-gradient-to-b from-sky-300 to-sky-500 text-sky-950 border-white shadow-[0_2px_0_#075985]'
                : 'bg-[#0B1638]/85 text-sky-100/80 border-[#314A91] hover:border-[#60A5FA] hover:text-white'
            }`}
          >
            <span>הכל</span>
          </button>
          {filterTabCategories.map((cat) => {
            const active = slotFilter === cat.id;
            const count = items.filter(
              (i) => !i.id.endsWith('_none') && i.categoryId !== '' && itemEffectiveCategoryId(i) === cat.id,
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSlotFilter(cat.id);
                  setPage(0);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-b from-sky-300 to-sky-500 text-sky-950 border-white shadow-[0_2px_0_#075985]'
                    : 'bg-[#0B1638]/85 text-sky-100/80 border-[#314A91] hover:border-[#60A5FA] hover:text-white'
                }`}
              >
                <CategoryIcon icon={cat.icon} className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
                <span className={`font-num text-[10px] ${active ? 'text-sky-950/80' : 'text-sky-300/75'}`}>
                  {count}
                </span>
              </button>
            );
          })}
          {uncategorizedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setSlotFilter('__none__');
                setPage(0);
              }}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border-2 transition-all cursor-pointer whitespace-nowrap ${
                slotFilter === '__none__'
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-white shadow-[0_2px_0_#78350F]'
                  : 'bg-[#2A2110]/70 text-amber-200 border-amber-400/40 hover:border-amber-300'
              }`}
            >
              <span>ללא קטגוריה</span>
              <span className="font-num text-[10px]">{uncategorizedCount}</span>
            </button>
          )}
        </div>

        {selectMode ? (
          <BulkActionBar
            selectedCount={selectedItems.length}
            totalMatchingCount={filtered.length}
            pageCount={pagedItems.length}
            allPageSelected={allPageSelected}
            allMatchingSelected={allMatchingSelected}
            selectedOutsideFilterCount={selectedOutsideFilterCount}
            onSelectAllMatching={handleSelectAllMatching}
            onSelectPage={handleSelectPage}
            onClearSelection={() => setSelectedIds(new Set())}
            onExitMode={handleToggleSelectMode}
          >
            {selectedActiveItems.length > 0 ? (
              <button
                type="button"
                onClick={handleBulkArchive}
                className="gz-btn-gold px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                <span>העבר לארכיון ({selectedActiveItems.length})</span>
              </button>
            ) : null}
            {selectedArchivedItems.length > 0 ? (
              <button
                type="button"
                onClick={handleBulkRestore}
                className="px-3 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/45 text-emerald-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
                <span>שחזר מארכיון ({selectedArchivedItems.length})</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setBulkCategoryOpen(true)}
              className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderInput className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
              <span>העבר לקטגוריה</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkPriceOpen(true)}
              className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <GameCoinIcon className="w-3.5 h-3.5" />
              <span>שנה מחירים</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkPermissionOpen(true)}
              className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
              <span>שנה הרשאות</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/45 text-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>מחק לצמיתות ({selectedItems.length})</span>
            </button>
          </BulkActionBar>
        ) : null}

        <div className="max-h-[600px] overflow-y-auto space-y-1.5 pl-1">
          {pagedItems.map((item) => {
            const dirty = isItemDirty(item.id);
            const isSelected = selectMode && selectedIdSet.has(item.id);
            const previewItem = item.imageSrc
              ? { ...item, imageSrc: resolveImageUrl(item.imageSrc) }
              : item;
            return (
              <div
                key={item.id}
                onClick={selectMode ? () => toggleSelectId(item.id) : undefined}
                className={`rounded-xl p-2.5 border flex flex-wrap items-center gap-3 transition-colors ${
                  selectMode ? 'cursor-pointer select-none' : ''
                } ${
                  isSelected
                    ? 'bg-[#D4A853]/[0.09] border-[#D4A853] ring-1 ring-[#D4A853]/40'
                    : item.archived
                      ? 'bg-rose-950/15 border-rose-500/20 opacity-80'
                      : editingId === item.id
                        ? 'bg-[#182135] border-[#D4A853]/50'
                        : dirty
                          ? 'bg-amber-500/[0.04] border-amber-400/35'
                          : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
                }`}
              >
                {selectMode ? (
                  <BulkSelectionCheckbox
                    checked={isSelected}
                    label={`בחר ${item.name}`}
                    onToggle={() => toggleSelectId(item.id)}
                  />
                ) : null}
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-b from-white to-sky-100 border-2 border-sky-900/35 shadow-[inset_0_2px_0_#fff,0_2px_0_rgba(15,23,42,0.35)] flex items-center justify-center overflow-hidden p-1">
                  <FashionItemIcon item={previewItem} size={38} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-extrabold text-white truncate">{item.name}</span>
                    {!item.isBuiltIn ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-sky-500/25 border border-sky-400/40 text-sky-200">
                        חדש
                      </span>
                    ) : null}
                    {dirty ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-amber-500/25 border border-amber-400/40 text-amber-200">
                        טיוטה
                      </span>
                    ) : null}
                    {item.archived ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200">
                        בארכיון
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-sky-100/75 flex flex-wrap items-center gap-1.5 font-num">
                    {item.categoryId === '' ? (
                      <span className="inline-flex items-center gap-1 font-sans font-bold text-amber-200">
                        ללא קטגוריה
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-sans font-bold text-sky-200">
                        <CategoryIcon
                          icon={categoryIconMap[itemEffectiveCategoryId(item)] || categoryIconMap[item.slot]}
                          className="w-3 h-3 text-sky-300"
                        />
                        {categoryLabelMap[itemEffectiveCategoryId(item)] || categoryLabelMap[item.slot] || item.slot}
                      </span>
                    )}
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                      <GameCoinIcon className="w-3.5 h-3.5" />
                      {item.priceCoins}
                    </span>
                    <span>·</span>
                    <span>{item.ownerCount} בעלים</span>
                    <span>·</span>
                    <span dir="ltr" className="text-sky-200/45">
                      {item.id}
                    </span>
                  </div>
                </div>
                {!selectMode ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectForEdit(item)}
                      className="gz-btn-secondary px-2.5 py-1.5 text-[11px]"
                    >
                      ערוך
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(item)}
                      className="gz-btn-secondary px-2 py-1.5 text-[11px]"
                      title={item.archived ? 'החזר לחנות (טיוטה)' : 'השבת מהחנות (טיוטה)'}
                    >
                      {item.archived ? (
                        <ArchiveRestore className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Archive className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmItem(item)}
                      className="gz-btn-secondary px-2 py-1.5 text-[11px] hover:border-rose-400/50"
                      title="מחק / העבר לארכיון (טיוטה)"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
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
          pageSize={ITEMS_PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Confirmation dialog for safe delete / archive in draft mode */}
      {confirmItem ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmItem(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl gz-surface border-[3px] border-rose-400/60 p-6 space-y-4 shadow-[0_10px_0_rgba(15,23,42,0.55),0_26px_54px_rgba(2,6,23,0.68)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl text-white flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-gradient-to-b from-rose-400 to-rose-600 border-2 border-rose-950 shadow-[0_3px_0_#4c0519] flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span>מחיקה או השבתה (טיוטה): {confirmItem.name}</span>
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              לפריט זה יש כרגע{' '}
              <strong className="text-[#E5C17B] font-num">{confirmItem.ownerCount}</strong>{' '}
              שחקנים שמחזיקים בו ו-
              <strong className="text-sky-300 font-num">{confirmItem.equippedCount}</strong>{' '}
              דמויות שלובשות אותו.
            </p>
            <div className="rounded-xl bg-[#07090F] border border-white/[0.08] p-3 text-xs text-slate-300 leading-relaxed space-y-1">
              <div>• הפעולה נרשמת בטיוטה בלבד וניתנת לביטול עם Ctrl+Z עד ליציאה.</div>
              <div>
                • <strong>העברה לארכיון</strong> מסתירה את הפריט מהחנות אך שומרת אותו למי שכבר רכש.
              </div>
              {!confirmItem.isBuiltIn && confirmItem.ownerCount === 0 && confirmItem.equippedCount === 0 ? (
                <div className="text-emerald-300">
                  • זהו פריט מנהל חדש ללא בעלים ולכן ניתן למחוק אותו לצמיתות בבטחה ביציאה.
                </div>
              ) : (
                <div className="text-amber-300">
                  • כדי למנוע קישורים שבורים, פריט מובנה או פריט שבבעלות שחקנים יועבר לארכיון בלבד.
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="gz-btn-secondary px-4 py-2 text-xs"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteOrArchive('archive')}
                className="gz-btn-gold px-4 py-2 text-xs"
              >
                העבר לארכיון (בטיוטה)
              </button>
              {!confirmItem.isBuiltIn && confirmItem.ownerCount === 0 && confirmItem.equippedCount === 0 ? (
                <button
                  type="button"
                  onClick={() => handleConfirmDeleteOrArchive('delete')}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  מחק (בטיוטה)
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <BulkDeleteConfirmModal
        open={bulkDeleteOpen}
        count={selectedItems.length}
        previewNames={selectedItems.map((i) => i.name)}
        warningNote={
          selectedOwnedCount > 0
            ? `שים לב: ${selectedOwnedCount} מהפריטים שנבחרו נמצאים בבעלות או בשימוש שחקנים. אם ברצונך רק להסתירם מהחנות, בחר "העבר לארכיון".`
            : undefined
        }
        onConfirm={handleConfirmBulkPermanentDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
      <BulkPriceModal
        open={bulkPriceOpen}
        count={selectedItems.length}
        minPrice={0}
        onApply={handleBulkPriceApply}
        onCancel={() => setBulkPriceOpen(false)}
      />
      <BulkCategoryModal<AvatarSlot>
        open={bulkCategoryOpen}
        count={selectedItems.length}
        title="העברת פריטים לקטגוריה"
        label="קטגוריה / משבצת חדשה"
        options={categoryOptions}
        onApply={handleBulkCategoryApply}
        onCancel={() => setBulkCategoryOpen(false)}
      />
      <BulkPermissionModal
        open={bulkPermissionOpen}
        eligibleCount={selectedEditableClothing.length}
        skippedCount={selectedItems.length - selectedEditableClothing.length}
        onApply={handleBulkPermissionApply}
        onCancel={() => setBulkPermissionOpen(false)}
      />
      <AdminCategoryManagerModal
        open={categoryModalOpen}
        initialTab={tabFilter !== 'all' ? tabFilter : formTab}
        draftItems={items}
        onClose={() => setCategoryModalOpen(false)}
        onToast={onToast}
        onItemsReassigned={handleItemsReassigned}
      />
    </div>
  );
}
