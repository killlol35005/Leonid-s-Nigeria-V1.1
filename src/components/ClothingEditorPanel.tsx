import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getItemCategoryLabelMap, useItemCategories } from '../lib/itemCategoriesStore';
import {
  Copy,
  FlipHorizontal2,
  Grid,
  Lock,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Undo2,
  Unlock,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  getDefaultClothingTransform,
  isEditableClothingItem,
  monsterTransformKey,
  type AvatarSlot,
  type ClothingRenderLayer,
  type ClothingTransform,
  type CosmeticItem,
} from '../data/worldCatalog';
import { isPersonalEditAllowedLocal } from '../lib/clothingTransforms';
import type { UserPrivate } from '../types';
import { FashionItemIcon } from './FashionItemIcon';
import { WorldAvatar } from './WorldAvatar';
import { useAdminDraft } from './admin/AdminDraftContext';

interface ClothingEditorPanelProps {
  playerAvatar?: Pick<
    UserPrivate,
    | 'username'
    | 'level'
    | 'avatarSpecies'
    | 'avatarColor'
    | 'avatarEyeColor'
    | 'avatarEyes'
    | 'avatarExpression'
    | 'avatarHat'
    | 'avatarOutfit'
    | 'avatarShirt'
    | 'avatarPants'
    | 'avatarShoes'
    | 'avatarGlasses'
    | 'avatarCostume'
    | 'avatarAccessory'
  >;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

type SlotFilter = 'all' | AvatarSlot;
type StatusFilter = 'all' | 'png' | 'saved' | 'draft';

const SLOT_FILTER_OPTIONS: Array<{ id: SlotFilter; label: string }> = [
  { id: 'all', label: 'הכל' },
  { id: 'hat', label: 'כובעים' },
  { id: 'outfit', label: 'חליפות וגלימות' },
  { id: 'shirt', label: 'חולצות' },
  { id: 'pants', label: 'מכנסיים' },
  { id: 'shoes', label: 'נעליים' },
  { id: 'glasses', label: 'משקפיים' },
  { id: 'costume', label: 'תחפושות' },
  { id: 'accessory', label: 'אביזרים' },
];

const SLOT_LABELS: Partial<Record<AvatarSlot, string>> = {
  hat: 'כובע',
  outfit: 'חליפה/גלימה',
  shirt: 'חולצה',
  pants: 'מכנסיים',
  shoes: 'נעליים',
  glasses: 'משקפיים',
  costume: 'תחפושת',
  accessory: 'אביזר',
};

const LAYER_OPTIONS: Array<{ id: ClothingRenderLayer; label: string }> = [
  { id: 'back', label: 'אחור' },
  { id: 'body', label: 'גוף' },
  { id: 'front', label: 'חזית' },
];

function makeDraftKey(itemId: string, scope: string): string {
  return scope === 'global' ? itemId : monsterTransformKey(itemId, scope);
}

function roundVal(n: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function transformsEqual(a: ClothingTransform, b: ClothingTransform): boolean {
  return (
    Math.abs(a.offsetX - b.offsetX) < 0.001 &&
    Math.abs(a.offsetY - b.offsetY) < 0.001 &&
    Math.abs(a.width - b.width) < 0.001 &&
    Math.abs(a.height - b.height) < 0.001 &&
    Math.abs(a.scale - b.scale) < 0.0005 &&
    Math.abs(a.rotation - b.rotation) < 0.001 &&
    a.layer === b.layer &&
    a.order === b.order
  );
}

function cloneTransform(t: ClothingTransform): ClothingTransform {
  return {
    itemId: t.itemId,
    offsetX: t.offsetX,
    offsetY: t.offsetY,
    width: t.width,
    height: t.height,
    scale: t.scale,
    rotation: t.rotation,
    layer: t.layer,
    order: t.order,
  };
}

interface NumericSliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  inputMin: number;
  inputMax: number;
  step: number;
  unit?: string;
  decimals?: number;
  onChange: (value: number) => void;
  onCommitStart?: () => void;
}

function NumericSliderRow({
  id,
  label,
  value,
  min,
  max,
  inputMin,
  inputMax,
  step,
  unit = '',
  decimals = 2,
  onChange,
  onCommitStart,
}: NumericSliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id={id}
            type="number"
            dir="ltr"
            min={inputMin}
            max={inputMax}
            step={step}
            value={roundVal(value, decimals)}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              if (!Number.isFinite(raw)) return;
              onCommitStart?.();
              onChange(clamp(raw, inputMin, inputMax));
            }}
            className="gz-input w-20 px-2 py-1 text-xs font-num text-left"
          />
          {unit ? <span className="text-[11px] text-slate-500 w-5 text-left font-num">{unit}</span> : null}
        </div>
      </div>
      <input
        type="range"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={clamp(value, min, max)}
        aria-label={label}
        onPointerDown={() => onCommitStart?.()}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#D4A853] h-1.5 bg-white/10 rounded-lg cursor-pointer"
      />
    </div>
  );
}

export function ClothingEditorPanel({ playerAvatar, onToast }: ClothingEditorPanelProps) {
  const {
    baseline,
    draft,
    applyUpdate,
    undo,
    redo,
    canUndo,
    canRedo,
    resolveImageUrl,
  } = useAdminDraft();

  const itemCategories = useItemCategories();
  const dynamicSlotLabels = useMemo(() => getItemCategoryLabelMap(itemCategories), [itemCategories]);

  const savedTransforms = draft?.clothingTransforms || {};
  const monsterTransforms = draft?.clothingMonsterTransforms || {};
  const clothingPermissions = draft?.clothingPermissions || {};
  const baseTransforms = baseline?.clothingTransforms || {};
  const baseMonsterTransforms = baseline?.clothingMonsterTransforms || {};

  const editableItems = useMemo<CosmeticItem[]>(() => {
    return (draft?.items || []).filter(isEditableClothingItem);
  }, [draft?.items]);

  const speciesList = useMemo<CosmeticItem[]>(() => {
    return (draft?.items || []).filter((i) => i.slot === 'species' && !i.archived);
  }, [draft?.items]);

  const [search, setSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [selectedId, setSelectedId] = useState<string>('');
  useEffect(() => {
    if (selectedId && editableItems.some((i) => i.id === selectedId)) return;
    const firstPng = editableItems.find((i) => Boolean(i.imageSrc));
    const fallback = firstPng?.id ?? editableItems[0]?.id ?? '';
    if (fallback && fallback !== selectedId) {
      setSelectedId(fallback);
    }
  }, [editableItems, selectedId]);

  // 'global' edits default transform for all monsters; otherwise edits a specific speciesId
  const [scope, setScope] = useState<string>('global');

  // Preview state
  const [previewSpecies, setPreviewSpecies] = useState<string>(
    playerAvatar?.avatarSpecies || 'species_classic',
  );
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [showGrid, setShowGrid] = useState(true);
  const [useMyAvatar, setUseMyAvatar] = useState(false);
  const [zoomed, setZoomed] = useState(true);
  const [lockAspect, setLockAspect] = useState(false);

  // Copy-from-item popover
  const [copyOpen, setCopyOpen] = useState(false);
  const [copySearch, setCopySearch] = useState('');

  const sliderBatchKeyRef = useRef<string>('none');

  const selectedItem = useMemo<CosmeticItem | undefined>(() => {
    return editableItems.find((i) => i.id === selectedId);
  }, [selectedId, editableItems]);

  const activeSpeciesObj = useMemo(
    () => (scope === 'global' ? undefined : speciesList.find((s) => s.id === scope)),
    [scope, speciesList],
  );

  const activeDraftKey = selectedItem ? makeDraftKey(selectedItem.id, scope) : '';

  const getCurrentTransform = useCallback(
    (item: CosmeticItem, targetScope: string): ClothingTransform => {
      if (targetScope !== 'global') {
        const mKey = monsterTransformKey(item.id, targetScope);
        const monsterSaved = monsterTransforms[mKey];
        if (monsterSaved) return { ...cloneTransform(monsterSaved), speciesId: targetScope };
        const globalSaved = savedTransforms[item.id];
        return globalSaved
          ? { ...cloneTransform(globalSaved), speciesId: targetScope }
          : { ...getDefaultClothingTransform(item), speciesId: targetScope };
      }
      const saved = savedTransforms[item.id];
      return saved ? cloneTransform(saved) : getDefaultClothingTransform(item);
    },
    [savedTransforms, monsterTransforms],
  );

  const getBaselineTransform = useCallback(
    (item: CosmeticItem, targetScope: string): ClothingTransform => {
      if (targetScope !== 'global') {
        const mKey = monsterTransformKey(item.id, targetScope);
        const monsterBase = baseMonsterTransforms[mKey];
        if (monsterBase) return { ...cloneTransform(monsterBase), speciesId: targetScope };
        const globalBase = baseTransforms[item.id];
        return globalBase
          ? { ...cloneTransform(globalBase), speciesId: targetScope }
          : { ...getDefaultClothingTransform(item), speciesId: targetScope };
      }
      const base = baseTransforms[item.id];
      return base ? cloneTransform(base) : getDefaultClothingTransform(item);
    },
    [baseTransforms, baseMonsterTransforms],
  );

  const currentTransform = useMemo(
    () => (selectedItem ? getCurrentTransform(selectedItem, scope) : null),
    [selectedItem, scope, getCurrentTransform],
  );

  const defaultTransform = useMemo(
    () => (selectedItem ? getDefaultClothingTransform(selectedItem) : null),
    [selectedItem],
  );

  const savedForSelected = selectedItem
    ? scope === 'global'
      ? savedTransforms[selectedItem.id]
      : monsterTransforms[monsterTransformKey(selectedItem.id, scope)]
    : undefined;
  const hasSavedOverride = Boolean(savedForSelected);

  const isDirty = useMemo(() => {
    if (!selectedItem || !currentTransform) return false;
    const base = getBaselineTransform(selectedItem, scope);
    return !transformsEqual(currentTransform, base);
  }, [selectedItem, scope, currentTransform, getBaselineTransform]);

  const isDefault = useMemo(() => {
    if (!selectedItem || !defaultTransform || !currentTransform) return true;
    if (scope !== 'global') {
      const itemGlobal = savedTransforms[selectedItem.id] ?? defaultTransform;
      return transformsEqual(currentTransform, itemGlobal);
    }
    return transformsEqual(currentTransform, defaultTransform);
  }, [selectedItem, scope, savedTransforms, defaultTransform, currentTransform]);

  const drafts = useMemo(() => {
    const map: Record<string, ClothingTransform> = {};
    for (const [id, tr] of Object.entries(savedTransforms)) {
      const base = baseTransforms[id];
      if (!base || !transformsEqual(base, tr)) {
        map[id] = tr;
      }
    }
    for (const [id] of Object.entries(baseTransforms)) {
      if (!(id in savedTransforms)) {
        map[id] = baseTransforms[id];
      }
    }
    for (const [key, tr] of Object.entries(monsterTransforms)) {
      const base = baseMonsterTransforms[key];
      if (!base || !transformsEqual(base, tr)) {
        map[key] = tr;
      }
    }
    for (const [key] of Object.entries(baseMonsterTransforms)) {
      if (!(key in monsterTransforms)) {
        map[key] = baseMonsterTransforms[key];
      }
    }
    return map;
  }, [savedTransforms, baseTransforms, monsterTransforms, baseMonsterTransforms]);

  const markBatchStart = useCallback(() => {
    sliderBatchKeyRef.current = `${activeDraftKey}_${Date.now()}`;
  }, [activeDraftKey]);

  const applyTransformChange = useCallback(
    (item: CosmeticItem, patch: Partial<ClothingTransform>, discrete = false) => {
      const key = makeDraftKey(item.id, scope);
      const label =
        scope === 'global'
          ? `עריכת לבוש: ${item.name}`
          : `עריכת לבוש (${activeSpeciesObj?.name ?? scope}): ${item.name}`;

      applyUpdate(
        label,
        (prev) => {
          const curMap =
            scope === 'global' ? prev.clothingTransforms : prev.clothingMonsterTransforms;
          const baseItemTr =
            curMap[key] ??
            (scope !== 'global' ? prev.clothingTransforms[item.id] : undefined) ??
            getDefaultClothingTransform(item);
          const next: ClothingTransform = {
            ...cloneTransform(baseItemTr),
            ...patch,
            itemId: item.id,
            speciesId: scope === 'global' ? undefined : scope,
          };
          if (scope === 'global') {
            return {
              ...prev,
              clothingTransforms: {
                ...prev.clothingTransforms,
                [item.id]: next,
              },
            };
          }
          return {
            ...prev,
            clothingMonsterTransforms: {
              ...prev.clothingMonsterTransforms,
              [key]: next,
            },
          };
        },
        discrete ? undefined : { coalesceKey: sliderBatchKeyRef.current || `clothing_${key}` },
      );
    },
    [scope, activeSpeciesObj?.name, applyUpdate],
  );

  const handleWidthChange = useCallback(
    (nextWidth: number) => {
      if (!selectedItem || !currentTransform) return;
      const clampedW = clamp(nextWidth, 4, 400);
      if (lockAspect && currentTransform.width > 0) {
        const ratio = currentTransform.height / currentTransform.width;
        applyTransformChange(selectedItem, {
          width: roundVal(clampedW, 2),
          height: roundVal(clamp(clampedW * ratio, 4, 400), 2),
        });
      } else {
        applyTransformChange(selectedItem, { width: roundVal(clampedW, 2) });
      }
    },
    [selectedItem, currentTransform, lockAspect, applyTransformChange],
  );

  const handleHeightChange = useCallback(
    (nextHeight: number) => {
      if (!selectedItem || !currentTransform) return;
      const clampedH = clamp(nextHeight, 4, 400);
      if (lockAspect && currentTransform.height > 0) {
        const ratio = currentTransform.width / currentTransform.height;
        applyTransformChange(selectedItem, {
          width: roundVal(clamp(clampedH * ratio, 4, 400), 2),
          height: roundVal(clampedH, 2),
        });
      } else {
        applyTransformChange(selectedItem, { height: roundVal(clampedH, 2) });
      }
    },
    [selectedItem, currentTransform, lockAspect, applyTransformChange],
  );

  const handleUndo = undo;
  const handleRedo = redo;

  const handleReset = () => {
    if (!selectedItem || !activeDraftKey) return;
    applyUpdate(`איפוס מיקום לבוש: ${selectedItem.name}`, (prev) => {
      if (scope === 'global') {
        const next = { ...prev.clothingTransforms };
        delete next[selectedItem.id];
        return { ...prev, clothingTransforms: next };
      }
      const next = { ...prev.clothingMonsterTransforms };
      delete next[activeDraftKey];
      return { ...prev, clothingMonsterTransforms: next };
    });
    onToast(
      'info',
      scope === 'global'
        ? `"${selectedItem.name}" אופס לברירת המחדל בטיוטה — יישמר ביציאה (ניתן לשחזר עם Ctrl+Z).`
        : `ההתאמה של "${selectedItem.name}" עבור "${activeSpeciesObj?.name ?? scope}" אופסה בטיוטה.`,
    );
  };

  const handleDiscardDraft = () => {
    if (!selectedItem || !activeDraftKey) return;
    applyUpdate(`ביטול שינויי טיוטה: ${selectedItem.name}`, (prev) => {
      if (scope === 'global') {
        const next = { ...prev.clothingTransforms };
        const orig = baseTransforms[selectedItem.id];
        if (orig) next[selectedItem.id] = cloneTransform(orig);
        else delete next[selectedItem.id];
        return { ...prev, clothingTransforms: next };
      }
      const next = { ...prev.clothingMonsterTransforms };
      const orig = baseMonsterTransforms[activeDraftKey];
      if (orig) next[activeDraftKey] = { ...cloneTransform(orig), speciesId: scope };
      else delete next[activeDraftKey];
      return { ...prev, clothingMonsterTransforms: next };
    });
  };

  const applyCopyValues = (src: ClothingTransform, label: string) => {
    if (!selectedItem) return;
    applyTransformChange(
      selectedItem,
      {
        offsetX: src.offsetX,
        offsetY: src.offsetY,
        width: src.width,
        height: src.height,
        scale: src.scale,
        rotation: src.rotation,
        layer: src.layer,
        order: src.order,
      },
      true,
    );
    setCopyOpen(false);
    setCopySearch('');
    onToast('info', `ההגדרות הועתקו מ-${label} אל "${selectedItem.name}" (טיוטה). יישמרו ביציאה.`);
  };

  const handleCopyFrom = (sourceItem: CosmeticItem) => {
    if (!selectedItem || !currentTransform) return;
    const src =
      (scope !== 'global'
        ? monsterTransforms[monsterTransformKey(sourceItem.id, scope)]
        : undefined) ??
      savedTransforms[sourceItem.id] ??
      getDefaultClothingTransform(sourceItem);
    applyCopyValues(src, `"${sourceItem.name}"`);
  };

  const itemMonsterOverrideCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const key of Object.keys(monsterTransforms)) {
      const sep = key.indexOf('::');
      if (sep > 0) {
        const id = key.slice(0, sep);
        counts[id] = (counts[id] ?? 0) + 1;
      }
    }
    return counts;
  }, [monsterTransforms]);

  const itemHasAnyDraft = useCallback(
    (itemId: string) =>
      Object.keys(drafts).some((k) => k === itemId || k.startsWith(`${itemId}::`)),
    [drafts],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editableItems.filter((item) => {
      if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
      const isSaved =
        Boolean(savedTransforms[item.id]) || Boolean(itemMonsterOverrideCounts[item.id]);
      const isDraft = itemHasAnyDraft(item.id);
      if (statusFilter === 'png' && !item.imageSrc) return false;
      if (statusFilter === 'saved' && !isSaved) return false;
      if (statusFilter === 'draft' && !isDraft) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (dynamicSlotLabels[item.slot]?.toLowerCase().includes(q) ?? SLOT_LABELS[item.slot]?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    editableItems,
    search,
    slotFilter,
    statusFilter,
    savedTransforms,
    itemMonsterOverrideCounts,
    itemHasAnyDraft,
  ]);

  const copyCandidates = useMemo(() => {
    const q = copySearch.trim().toLowerCase();
    return editableItems
      .filter((item) => {
        if (item.id === selectedId) return false;
        if (!q) return true;
        return item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aEdited = Number(Boolean(drafts[a.id] || savedTransforms[a.id]));
        const bEdited = Number(Boolean(drafts[b.id] || savedTransforms[b.id]));
        if (aEdited !== bEdited) return bEdited - aEdited;
        return a.name.localeCompare(b.name, 'he');
      });
  }, [editableItems, copySearch, selectedId, drafts, savedTransforms]);

  const copyMonsterCandidates = useMemo(() => {
    if (!selectedItem) return [];
    return speciesList
      .filter((sp) => sp.id !== scope)
      .map((sp) => {
        const mKey = monsterTransformKey(selectedItem.id, sp.id);
        const tr = drafts[mKey] ?? monsterTransforms[mKey];
        return tr ? { sp, tr } : null;
      })
      .filter((x): x is { sp: CosmeticItem; tr: ClothingTransform } => Boolean(x));
  }, [selectedItem, speciesList, scope, drafts, monsterTransforms]);

  const savedCount = useMemo(
    () =>
      editableItems.filter(
        (i) => Boolean(savedTransforms[i.id]) || Boolean(itemMonsterOverrideCounts[i.id]),
      ).length,
    [editableItems, savedTransforms, itemMonsterOverrideCounts],
  );
  const draftCount = useMemo(() => Object.keys(drafts).length, [drafts]);

  // Build preview avatar slots so the selected item is always equipped & never hidden by a costume
  const previewProps = useMemo(() => {
    const base = useMyAvatar && playerAvatar
      ? {
          username: playerAvatar.username || 'תצוגה מקדימה',
          level: playerAvatar.level || 1,
          avatarSpecies: previewSpecies,
          avatarColor: playerAvatar.avatarColor || 'color_classic_purple',
          avatarEyeColor: playerAvatar.avatarEyeColor,
          avatarEyes: playerAvatar.avatarEyes,
          avatarExpression: playerAvatar.avatarExpression,
          avatarHat: playerAvatar.avatarHat || 'hat_none',
          avatarOutfit: playerAvatar.avatarOutfit || 'outfit_none',
          avatarShirt: playerAvatar.avatarShirt || 'shirt_none',
          avatarPants: playerAvatar.avatarPants || 'pants_none',
          avatarShoes: playerAvatar.avatarShoes || 'shoes_none',
          avatarGlasses: playerAvatar.avatarGlasses || 'glasses_none',
          avatarCostume: playerAvatar.avatarCostume || 'costume_none',
          avatarAccessory: playerAvatar.avatarAccessory || 'acc_none',
        }
      : {
          username: 'תצוגה מקדימה',
          level: 1,
          avatarSpecies: previewSpecies,
          avatarColor: 'color_classic_purple',
          avatarHat: 'hat_none',
          avatarOutfit: 'outfit_none',
          avatarShirt: 'shirt_none',
          avatarPants: 'pants_none',
          avatarShoes: 'shoes_none',
          avatarGlasses: 'glasses_none',
          avatarCostume: 'costume_none',
          avatarAccessory: 'acc_none',
        };

    if (selectedItem) {
      if (selectedItem.slot !== 'costume') {
        base.avatarCostume = 'costume_none';
      }
      switch (selectedItem.slot) {
        case 'hat':
          base.avatarHat = selectedItem.id;
          break;
        case 'outfit':
          base.avatarOutfit = selectedItem.id;
          break;
        case 'shirt':
          base.avatarShirt = selectedItem.id;
          break;
        case 'pants':
          base.avatarPants = selectedItem.id;
          break;
        case 'shoes':
          base.avatarShoes = selectedItem.id;
          break;
        case 'glasses':
          base.avatarGlasses = selectedItem.id;
          break;
        case 'costume':
          base.avatarCostume = selectedItem.id;
          break;
        case 'accessory':
          base.avatarAccessory = selectedItem.id;
          break;
      }
    }

    return base;
  }, [useMyAvatar, playerAvatar, previewSpecies, selectedItem]);

  return (
    <div className="grid xl:grid-cols-12 gap-5 items-start">
      {/* Item Selector Column */}
      <section className="xl:col-span-3 rounded-2xl gz-surface p-4 flex flex-col gap-3 max-h-[760px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base text-white">פריטי לבוש ({filteredItems.length})</h2>
          <div className="flex items-center gap-2 text-[11px] font-num">
            <span className="text-[#E5C17B]" title="פריטים עם התאמה שמורה במסד">
              {savedCount} שמורים
            </span>
            {draftCount > 0 ? (
              <span className="text-sky-400" title="פריטים עם שינויים שטרם נשמרו">
                · {draftCount} טיוטה
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חפש שם פריט או מזהה..."
            className="gz-input w-full pr-9 pl-8 py-2 text-xs"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="נקה חיפוש"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1">
          {SLOT_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSlotFilter(opt.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                slotFilter === opt.id
                  ? 'bg-[#D4A853]/20 text-[#E5C17B] border border-[#D4A853]/40'
                  : 'bg-white/[0.04] text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1 border-b border-white/[0.08] pb-2.5">
          {[
            { id: 'all' as StatusFilter, label: 'הכל' },
            { id: 'png' as StatusFilter, label: 'תמונות מותאמות' },
            { id: 'saved' as StatusFilter, label: 'שמור במסד' },
            { id: 'draft' as StatusFilter, label: 'טיוטות' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pl-1 min-h-[260px]">
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">לא נמצאו פריטי לבוש תואמים.</div>
          ) : (
            filteredItems.map((item) => {
              const active = item.id === selectedId;
              const monsterCount = itemMonsterOverrideCounts[item.id] ?? 0;
              const isSaved = Boolean(savedTransforms[item.id]) || monsterCount > 0;
              const isDraft = itemHasAnyDraft(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setCopyOpen(false);
                  }}
                  className={`w-full rounded-xl p-2 flex items-center gap-2.5 text-right transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#182135] border-[#D4A853]/60 text-white'
                      : 'bg-white/[0.02] border-transparent hover:bg-white/[0.05] text-slate-200'
                  }`}
                >
                  <div className="w-10 h-10 shrink-0 rounded-lg bg-slate-100/95 flex items-center justify-center overflow-hidden p-0.5">
                    <FashionItemIcon
                      item={item.imageSrc ? { ...item, imageSrc: resolveImageUrl(item.imageSrc) } : item}
                      size={34}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{item.name}</div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 truncate">
                      <span>{dynamicSlotLabels[item.slot] ?? SLOT_LABELS[item.slot] ?? item.slot}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="font-num truncate">
                        {item.id}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1">
                    {monsterCount > 0 ? (
                      <span
                        className="px-1.5 py-0.5 rounded bg-[#D4A853]/20 text-[#E5C17B] text-[9px] font-num"
                        title={`${monsterCount} התאמות לפי מפלצת`}
                      >
                        {monsterCount}מ׳
                      </span>
                    ) : null}
                    {isDraft ? (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-sky-400"
                        title="שינויים לא שמורים"
                        aria-label="שינויים לא שמורים"
                      />
                    ) : isSaved ? (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-[#D4A853]"
                        title="שמור במסד הנתונים"
                        aria-label="שמור במסד הנתונים"
                      />
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Live Preview Column */}
      <section className="xl:col-span-5 rounded-2xl gz-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-display text-lg text-white truncate">
              {selectedItem ? selectedItem.name : 'בחר פריט לעריכה'}
            </h2>
            {selectedItem ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span dir="ltr" className="font-num">
                  {selectedItem.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>{dynamicSlotLabels[selectedItem.slot] ?? SLOT_LABELS[selectedItem.slot] ?? selectedItem.slot}</span>
                <span aria-hidden="true">·</span>
                <span className={selectedItem.imageSrc ? 'text-emerald-300' : 'text-slate-300'}>
                  {selectedItem.imageSrc ? 'תמונת PNG' : 'איור SVG'}
                </span>
              </div>
            ) : null}
          </div>
          {selectedItem ? (
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                isDirty
                  ? 'bg-sky-500/15 text-sky-300 border-sky-400/35'
                  : hasSavedOverride
                    ? 'bg-[#D4A853]/15 text-[#E5C17B] border-[#D4A853]/35'
                    : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
              }`}
            >
              {isDirty ? 'שינויים לא שמורים' : hasSavedOverride ? 'שמור במסד' : 'ברירת מחדל'}
            </span>
          ) : null}
        </div>

        {/* Monster-specific Scope Selector */}
        <div className="rounded-xl bg-[#0C1220] border border-white/[0.08] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">מפלצת לעריכה</span>
              {selectedItem && (itemMonsterOverrideCounts[selectedItem.id] ?? 0) > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-[#D4A853]/20 text-[#E5C17B] text-[10px] font-num">
                  {itemMonsterOverrideCounts[selectedItem.id]} התאמות דמות שמורות
                </span>
              ) : null}
            </div>
            <span className="text-slate-400">
              {scope === 'global'
                ? 'עורך את ברירת המחדל לכל המפלצות'
                : `התאמה אישית עבור: ${activeSpeciesObj?.name ?? scope}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setScope('global')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors border inline-flex items-center gap-1.5 ${
                scope === 'global'
                  ? 'bg-[#D4A853]/20 text-[#E5C17B] border-[#D4A853]/50'
                  : 'bg-white/[0.04] text-slate-300 hover:text-white border-transparent'
              }`}
            >
              ברירת מחדל לכל המפלצות
              {selectedItem && drafts[selectedItem.id] ? (
                <span className="w-2 h-2 rounded-full bg-sky-400" title="טיוטה" />
              ) : selectedItem && savedTransforms[selectedItem.id] ? (
                <span className="w-2 h-2 rounded-full bg-[#D4A853]" title="שמור" />
              ) : null}
            </button>
            {speciesList.map((sp) => {
              const active = scope === sp.id;
              const mKey = selectedItem ? monsterTransformKey(selectedItem.id, sp.id) : '';
              const hasMonsterSaved = Boolean(mKey && monsterTransforms[mKey]);
              const hasMonsterDraft = Boolean(mKey && drafts[mKey]);
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    setScope(sp.id);
                    setPreviewSpecies(sp.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors border inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white border-transparent'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sp.swatch || '#94A3B8' }}
                    aria-hidden="true"
                  />
                  {sp.name}
                  {hasMonsterDraft ? (
                    <span className="w-2 h-2 rounded-full bg-sky-400" title="טיוטה למפלצת זו" />
                  ) : hasMonsterSaved ? (
                    <span className="w-2 h-2 rounded-full bg-[#D4A853]" title="התאמה שמורה למפלצת זו" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Character stage */}
        <div className="relative rounded-2xl bg-[radial-gradient(circle_at_50%_42%,#243354_0%,#11192c_58%,#090d16_100%)] border border-white/[0.09] min-h-[340px] flex items-center justify-center overflow-hidden">
          {showGrid ? (
            <div
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />
          ) : null}
          {showGrid ? (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-[#D4A853]/35"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#D4A853]/35"
                aria-hidden="true"
              />
            </>
          ) : null}

          <div
            className={`relative transition-transform duration-150 ${
              zoomed ? 'scale-[1.45]' : 'scale-100'
            }`}
          >
            <WorldAvatar
              {...previewProps}
              facing={facing}
              size="xl"
              showLabel={false}
              transformOverride={currentTransform}
            />
          </div>
        </div>

        {/* Preview toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {scope === 'global' ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-slate-500 ml-1">תצוגה על:</span>
              {speciesList.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setPreviewSpecies(sp.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors ${
                    previewSpecies === sp.id
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'bg-white/[0.04] text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {sp.name}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-sky-300 font-medium">
              מצב עריכה למפלצת: {activeSpeciesObj?.name ?? scope}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFacing((f) => (f === 'right' ? 'left' : 'right'))}
              className="gz-btn-secondary px-2.5 py-1.5 text-[11px] inline-flex items-center gap-1"
              title="היפוך כיוון דמות"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
              {facing === 'right' ? 'ימין' : 'שמאל'}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] inline-flex items-center gap-1 border cursor-pointer ${
                showGrid
                  ? 'bg-[#D4A853]/15 text-[#E5C17B] border-[#D4A853]/40'
                  : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
              }`}
              title="הצג/הסתר רשת יישור"
            >
              <Grid className="w-3.5 h-3.5" aria-hidden="true" />
              רשת
            </button>
            <button
              type="button"
              onClick={() => setZoomed((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] inline-flex items-center gap-1 border cursor-pointer ${
                zoomed
                  ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                  : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
              }`}
              title="הגדלת תצוגה"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              {zoomed ? '1.45x' : '1x'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
          {playerAvatar ? (
            <button
              type="button"
              onClick={() => setUseMyAvatar((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                useMyAvatar
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                  : 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:bg-white/[0.07]'
              }`}
            >
              {useMyAvatar ? 'תצוגה: הדמות שלי' : 'תצוגה: דמות נקייה'}
            </button>
          ) : (
            <span className="text-xs text-slate-500">תצוגה על דמות בסיס נקייה</span>
          )}

          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center gap-0.5">
              <div className="rounded-xl bg-[#0C1220] border border-white/[0.08] p-1">
                <WorldAvatar
                  {...previewProps}
                  facing={facing}
                  size="sm"
                  showLabel={false}
                  transformOverride={currentTransform}
                />
              </div>
              <span className="text-[10px] text-slate-500 font-num">גודל עולם</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <div className="rounded-xl bg-[#0C1220] border border-white/[0.08] p-1">
                <WorldAvatar
                  {...previewProps}
                  facing={facing}
                  size="xs"
                  showLabel={false}
                  transformOverride={currentTransform}
                />
              </div>
              <span className="text-[10px] text-slate-500 font-num">ממוזער</span>
            </div>
          </div>
        </div>
      </section>

      {/* Controls Column */}
      <section className="xl:col-span-4 rounded-2xl gz-surface p-5 space-y-4">
        {!selectedItem || !currentTransform ? (
          <div className="py-12 text-center text-sm text-slate-400">בחר פריט מהרשימה כדי להתחיל לערוך.</div>
        ) : (
          <>
            {/* Global Undo / Redo / Copy toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  className="gz-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="בטל שינוי אחרון (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  בטל
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={!canRedo}
                  className="gz-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="בצע שוב (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  חזור
                </button>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCopyOpen((v) => !v)}
                  className="gz-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
                  העתק מפריט אחר
                </button>

                {copyOpen ? (
                  <div className="absolute left-0 top-full mt-2 z-30 w-72 rounded-2xl bg-[#0C1220] border border-white/15 shadow-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">העתקת מיקום וגודל</span>
                      <button
                        type="button"
                        onClick={() => setCopyOpen(false)}
                        aria-label="סגור"
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    {scope !== 'global' ? (
                      <button
                        type="button"
                        onClick={() => {
                          const baseGlobal =
                            drafts[selectedItem.id] ??
                            savedTransforms[selectedItem.id] ??
                            getDefaultClothingTransform(selectedItem);
                          applyCopyValues(baseGlobal, 'ברירת המחדל של הפריט');
                        }}
                        className="w-full rounded-lg px-2.5 py-2 text-right text-[11px] font-semibold bg-[#D4A853]/15 text-[#E5C17B] border border-[#D4A853]/35 hover:bg-[#D4A853]/25 cursor-pointer"
                      >
                        העתק מברירת המחדל של הפריט
                      </button>
                    ) : null}

                    {copyMonsterCandidates.length > 0 ? (
                      <div className="space-y-1 border-b border-white/[0.08] pb-2">
                        <div className="text-[10px] text-slate-400">העתק ממפלצת אחרת (אותו פריט):</div>
                        {copyMonsterCandidates.map(({ sp, tr }) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => applyCopyValues(tr, `"${sp.name}"`)}
                            className="w-full rounded-lg px-2.5 py-1.5 flex items-center justify-between text-right text-[11px] text-sky-200 hover:bg-white/[0.08] cursor-pointer"
                          >
                            <span>{sp.name}</span>
                            <span className="text-[10px] text-[#E5C17B]">מותאם</span>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <input
                      type="text"
                      value={copySearch}
                      onChange={(e) => setCopySearch(e.target.value)}
                      placeholder="חפש פריט מקור..."
                      className="gz-input w-full px-3 py-1.5 text-xs"
                      autoFocus
                    />
                    <div className="max-h-52 overflow-y-auto space-y-1 pl-0.5">
                      {copyCandidates.map((cand) => {
                        const edited = Boolean(
                          drafts[cand.id] ||
                            savedTransforms[cand.id] ||
                            (scope !== 'global' &&
                              monsterTransforms[monsterTransformKey(cand.id, scope)]),
                        );
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => handleCopyFrom(cand)}
                            className="w-full rounded-lg p-1.5 flex items-center gap-2 text-right hover:bg-white/[0.08] transition-colors cursor-pointer"
                          >
                            <div className="w-7 h-7 shrink-0 rounded bg-slate-100/95 flex items-center justify-center p-0.5">
                              <FashionItemIcon
                                item={cand.imageSrc ? { ...cand, imageSrc: resolveImageUrl(cand.imageSrc) } : cand}
                                size={22}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium text-white truncate">{cand.name}</div>
                              <div className="text-[10px] text-slate-400 truncate font-num" dir="ltr">
                                {cand.id}
                              </div>
                            </div>
                            {edited ? (
                              <span className="text-[10px] text-[#E5C17B] shrink-0">ערוך</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Sliders & numeric controls */}
            <div className="space-y-3.5">
              <NumericSliderRow
                id="gz-ce-offset-x"
                label="היסט אופקי (X)"
                value={currentTransform.offsetX}
                min={-100}
                max={100}
                inputMin={-160}
                inputMax={160}
                step={0.5}
                unit="px"
                onCommitStart={markBatchStart}
                onChange={(v) => applyTransformChange(selectedItem, { offsetX: roundVal(v, 2) })}
              />
              <NumericSliderRow
                id="gz-ce-offset-y"
                label="היסט אנכי (Y)"
                value={currentTransform.offsetY}
                min={-100}
                max={100}
                inputMin={-160}
                inputMax={160}
                step={0.5}
                unit="px"
                onCommitStart={markBatchStart}
                onChange={(v) => applyTransformChange(selectedItem, { offsetY: roundVal(v, 2) })}
              />

              <div className="pt-2 border-t border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">ממדים (בקואורדינטות דמות 120×134)</span>
                  <button
                    type="button"
                    onClick={() => setLockAspect((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] cursor-pointer border ${
                      lockAspect
                        ? 'bg-[#D4A853]/15 text-[#E5C17B] border-[#D4A853]/40'
                        : 'bg-white/[0.03] text-slate-400 border-white/[0.08]'
                    }`}
                    title="נעילת יחס רוחב/גובה"
                  >
                    {lockAspect ? (
                      <Lock className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Unlock className="w-3 h-3" aria-hidden="true" />
                    )}
                    יחס גובה-רוחב
                  </button>
                </div>

                <NumericSliderRow
                  id="gz-ce-width"
                  label="רוחב (Width)"
                  value={currentTransform.width}
                  min={8}
                  max={240}
                  inputMin={4}
                  inputMax={400}
                  step={1}
                  unit="px"
                  onCommitStart={markBatchStart}
                  onChange={handleWidthChange}
                />
                <NumericSliderRow
                  id="gz-ce-height"
                  label="גובה (Height)"
                  value={currentTransform.height}
                  min={8}
                  max={240}
                  inputMin={4}
                  inputMax={400}
                  step={1}
                  unit="px"
                  onCommitStart={markBatchStart}
                  onChange={handleHeightChange}
                />
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-3">
                <NumericSliderRow
                  id="gz-ce-scale"
                  label="קנה מידה (Scale)"
                  value={currentTransform.scale}
                  min={0.2}
                  max={3}
                  inputMin={0.1}
                  inputMax={5}
                  step={0.02}
                  unit="×"
                  decimals={3}
                  onCommitStart={markBatchStart}
                  onChange={(v) => applyTransformChange(selectedItem, { scale: roundVal(v, 3) })}
                />
                <NumericSliderRow
                  id="gz-ce-rotation"
                  label="סיבוב (Rotation)"
                  value={currentTransform.rotation}
                  min={-180}
                  max={180}
                  inputMin={-180}
                  inputMax={180}
                  step={1}
                  unit="°"
                  onCommitStart={markBatchStart}
                  onChange={(v) => applyTransformChange(selectedItem, { rotation: roundVal(v, 2) })}
                />
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-300">שכבת ציור (Layer)</span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#07090F] border border-white/[0.08]">
                    {LAYER_OPTIONS.map((opt) => {
                      const active = currentTransform.layer === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => applyTransformChange(selectedItem, { layer: opt.id }, true)}
                          className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#182135] text-[#E5C17B] border border-[#D4A853]/40'
                              : 'text-slate-400 hover:text-white border border-transparent'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <NumericSliderRow
                  id="gz-ce-order"
                  label="סדר תצוגה (Display Order)"
                  value={currentTransform.order}
                  min={-100}
                  max={150}
                  inputMin={-200}
                  inputMax={200}
                  step={1}
                  decimals={0}
                  onCommitStart={markBatchStart}
                  onChange={(v) => applyTransformChange(selectedItem, { order: Math.round(v) })}
                />

                {!selectedItem.imageSrc ? (
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    פריט SVG מובנה: שינויי מיקום (X/Y), רוחב, גובה, קנה מידה וסיבוב מוחלים מיידית. החלפת שכבת ציור וסדר תצוגה חלה על נכסי תמונה מותאמים (PNG).
                  </p>
                ) : null}
              </div>
            </div>

            {/* Player personal edit permission toggle (staged in draft) */}
            <div className="pt-3 border-t border-white/[0.08]">
              {(() => {
                const allowed = isPersonalEditAllowedLocal(selectedItem.id, clothingPermissions);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !allowed;
                      applyUpdate(`הרשאת עריכה אישית: ${selectedItem.name}`, (prev) => ({
                        ...prev,
                        clothingPermissions: {
                          ...prev.clothingPermissions,
                          [selectedItem.id]: next,
                        },
                      }));
                      onToast(
                        'info',
                        next
                          ? `עריכה אישית הופעלה בטיוטה עבור "${selectedItem.name}".`
                          : `עריכה אישית ננעלה בטיוטה עבור "${selectedItem.name}".`,
                      );
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-xs font-semibold border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      allowed
                        ? 'bg-emerald-500/10 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/15'
                        : 'bg-amber-500/15 text-amber-200 border-amber-400/40 hover:bg-amber-500/20'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {allowed ? (
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {allowed ? 'שחקנים יכולים לערוך מיקום אישי' : 'עריכה אישית נעולה לשחקנים'}
                    </span>
                    <span className="text-[10px] opacity-80">
                      {allowed ? 'פתוח (טיוטה)' : 'נעול (טיוטה)'}
                    </span>
                  </button>
                );
              })()}
            </div>

            {/* Action buttons (draft mode — persisted on Admin Panel exit) */}
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-2">
                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>כל השינויים נשמרים אוטומטית לטיוטה ויוחלו על כולם רק כשתאשר יציאה ושמירה.</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isDefault && !hasSavedOverride}
                  className="gz-btn-secondary py-2 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  {scope === 'global' ? 'אפס לברירת מחדל' : 'אפס לברירת הפריט'}
                </button>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  disabled={!isDirty}
                  className="gz-btn-secondary py-2 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  בטל שינויי פריט
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
