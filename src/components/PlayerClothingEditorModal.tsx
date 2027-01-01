import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getItemCategoryLabelMap, useItemCategories } from '../lib/itemCategoriesStore';
import {
  FlipHorizontal2,
  Grid,
  Info,
  Lock,
  Redo2,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Undo2,
  Unlock,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  COSMETIC_ITEMS,
  getDefaultClothingTransform,
  isEditableClothingItem,
  monsterTransformKey,
  type AvatarSlot,
  type ClothingRenderLayer,
  type ClothingTransform,
  type CosmeticItem,
} from '../data/worldCatalog';
import { api } from '../lib/api';
import {
  isPersonalEditAllowedLocal,
  removeMyPersonalTransform,
  upsertMyPersonalTransform,
  useClothingMonsterTransforms,
  useClothingPermissions,
  useClothingTransforms,
  useCosmeticCatalogVersion,
  useMyPersonalTransforms,
} from '../lib/clothingTransforms';
import type { UserPrivate } from '../types';
import { FashionItemIcon } from './FashionItemIcon';
import { WorldAvatar } from './WorldAvatar';

interface PlayerClothingEditorModalProps {
  user: UserPrivate;
  ownedCosmetics: string[];
  onClose: () => void;
  onNotify?: (tone: 'success' | 'error' | 'info', text: string) => void;
}

interface ItemHistory {
  past: ClothingTransform[];
  future: ClothingTransform[];
}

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

const SLOT_TO_PROP: Partial<Record<AvatarSlot, keyof UserPrivate>> = {
  hat: 'avatarHat',
  outfit: 'avatarOutfit',
  shirt: 'avatarShirt',
  pants: 'avatarPants',
  shoes: 'avatarShoes',
  glasses: 'avatarGlasses',
  costume: 'avatarCostume',
  accessory: 'avatarAccessory',
};

const LAYER_OPTIONS: Array<{ id: ClothingRenderLayer; label: string }> = [
  { id: 'back', label: 'אחור' },
  { id: 'body', label: 'גוף' },
  { id: 'front', label: 'חזית' },
];

const MAX_HISTORY = 40;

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
    Math.abs(a.scale - b.scale) < 0.001 &&
    Math.abs(a.rotation - b.rotation) < 0.01 &&
    a.layer === b.layer &&
    a.order === b.order
  );
}

function cloneTransform(t: ClothingTransform): ClothingTransform {
  return { ...t };
}

interface SliderRowProps {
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
  disabled?: boolean;
  onCommitStart?: () => void;
  onChange: (next: number) => void;
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  inputMin,
  inputMax,
  step,
  unit = '',
  decimals = 1,
  disabled = false,
  onCommitStart,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-bold text-slate-200">
          {label}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={id}
            type="number"
            dir="ltr"
            disabled={disabled}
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
            className="w-20 rounded-lg bg-[#0B1224] border border-white/15 px-2 py-1 text-xs font-mono text-white text-left disabled:opacity-50"
          />
          {unit ? <span className="text-[11px] text-slate-400 w-4 text-left">{unit}</span> : null}
        </div>
      </div>
      <input
        type="range"
        dir="ltr"
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={clamp(value, min, max)}
        aria-label={label}
        onPointerDown={() => onCommitStart?.()}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-sky-400 h-1.5 bg-white/15 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      />
    </div>
  );
}

export function PlayerClothingEditorModal({
  user,
  ownedCosmetics,
  onClose,
  onNotify,
}: PlayerClothingEditorModalProps) {
  const globalTransforms = useClothingTransforms();
  const monsterTransforms = useClothingMonsterTransforms();
  const permissions = useClothingPermissions();
  const myPersonalTransforms = useMyPersonalTransforms();
  const catalogVersion = useCosmeticCatalogVersion();
  const itemCategories = useItemCategories();
  const dynamicSlotLabels = useMemo(() => getItemCategoryLabelMap(itemCategories), [itemCategories]);

  const ownedSet = useMemo(() => new Set(ownedCosmetics), [ownedCosmetics]);

  // Only show editable clothing items that this player ACTUALLY owns
  const ownedEditableItems = useMemo<CosmeticItem[]>(() => {
    void catalogVersion;
    return COSMETIC_ITEMS.filter((item) => ownedSet.has(item.id) && isEditableClothingItem(item));
  }, [ownedSet, catalogVersion]);

  const equippedIds = useMemo(() => {
    return new Set(
      [
        user.avatarHat,
        user.avatarOutfit,
        user.avatarShirt,
        user.avatarPants,
        user.avatarShoes,
        user.avatarGlasses,
        user.avatarCostume,
        user.avatarAccessory,
      ].filter((id): id is string => Boolean(id && !id.endsWith('_none'))),
    );
  }, [user]);

  const [search, setSearch] = useState('');
  const [equippedOnly, setEquippedOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string>(() => {
    const firstEquipped = ownedEditableItems.find((i) => equippedIds.has(i.id));
    return firstEquipped?.id ?? ownedEditableItems[0]?.id ?? '';
  });

  useEffect(() => {
    if (ownedEditableItems.length === 0) return;
    if (!ownedEditableItems.some((i) => i.id === selectedId)) {
      const firstEquipped = ownedEditableItems.find((i) => equippedIds.has(i.id));
      setSelectedId(firstEquipped?.id ?? ownedEditableItems[0].id);
    }
  }, [ownedEditableItems, equippedIds, selectedId]);

  const [drafts, setDrafts] = useState<Record<string, ClothingTransform>>({});
  const [histories, setHistories] = useState<Record<string, ItemHistory>>({});
  const sliderBatchRef = useRef<{ key: string; timer: number | null } | null>(null);

  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [showGrid, setShowGrid] = useState(true);
  const [zoomed, setZoomed] = useState(true);
  const [lockAspect, setLockAspect] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const selectedItem = useMemo(
    () => ownedEditableItems.find((i) => i.id === selectedId) ?? null,
    [ownedEditableItems, selectedId],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedEditableItems.filter((item) => {
      if (equippedOnly && !equippedIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (dynamicSlotLabels[item.slot] ?? SLOT_LABELS[item.slot] ?? '').toLowerCase().includes(q)
      );
    });
  }, [ownedEditableItems, equippedOnly, equippedIds, search, dynamicSlotLabels]);

  const activeSpecies = user.avatarSpecies || 'species_classic';

  const getBaseTransform = useCallback(
    (item: CosmeticItem): ClothingTransform => {
      const personal = myPersonalTransforms[item.id];
      if (personal) return cloneTransform(personal);
      const mKey = monsterTransformKey(item.id, activeSpecies);
      if (monsterTransforms[mKey]) return { ...monsterTransforms[mKey], speciesId: undefined };
      const global = globalTransforms[item.id];
      if (global) return cloneTransform(global);
      return getDefaultClothingTransform(item);
    },
    [myPersonalTransforms, monsterTransforms, globalTransforms, activeSpecies],
  );

  const getDefaultBaseline = useCallback(
    (item: CosmeticItem): ClothingTransform => {
      const mKey = monsterTransformKey(item.id, activeSpecies);
      if (monsterTransforms[mKey]) return { ...monsterTransforms[mKey], speciesId: undefined };
      const global = globalTransforms[item.id];
      if (global) return cloneTransform(global);
      return getDefaultClothingTransform(item);
    },
    [monsterTransforms, globalTransforms, activeSpecies],
  );

  const currentTransform = useMemo(() => {
    if (!selectedItem) return null;
    return drafts[selectedItem.id] ?? getBaseTransform(selectedItem);
  }, [selectedItem, drafts, getBaseTransform]);

  const isAllowedByAdmin = selectedItem ? isPersonalEditAllowedLocal(selectedItem.id, permissions) : true;
  const hasAdminSpeciesOverride = selectedItem
    ? Boolean(monsterTransforms[monsterTransformKey(selectedItem.id, activeSpecies)])
    : false;
  const hasSavedPersonal = selectedItem ? Boolean(myPersonalTransforms[selectedItem.id]) : false;
  const hasGlobalAdminConfig = selectedItem ? Boolean(globalTransforms[selectedItem.id]) : false;

  const isDirty = useMemo(() => {
    if (!selectedItem || !currentTransform) return false;
    return !transformsEqual(currentTransform, getBaseTransform(selectedItem));
  }, [selectedItem, currentTransform, getBaseTransform]);

  const isDefault = useMemo(() => {
    if (!selectedItem || !currentTransform) return true;
    return transformsEqual(currentTransform, getDefaultBaseline(selectedItem));
  }, [selectedItem, currentTransform, getDefaultBaseline]);

  const currentHistory = (selectedItem && histories[selectedItem.id]) || { past: [], future: [] };

  const pushHistory = useCallback((itemId: string, snapshot: ClothingTransform) => {
    setHistories((prev) => {
      const h = prev[itemId] ?? { past: [], future: [] };
      const last = h.past[h.past.length - 1];
      if (last && transformsEqual(last, snapshot)) return prev;
      const past = [...h.past, cloneTransform(snapshot)];
      if (past.length > MAX_HISTORY) past.shift();
      return { ...prev, [itemId]: { past, future: [] } };
    });
  }, []);

  const markBatchStart = useCallback(() => {
    if (!selectedItem || !currentTransform) return;
    if (sliderBatchRef.current?.timer) {
      window.clearTimeout(sliderBatchRef.current.timer);
    }
    if (sliderBatchRef.current && sliderBatchRef.current.key === selectedItem.id) {
      sliderBatchRef.current.timer = window.setTimeout(() => {
        sliderBatchRef.current = null;
      }, 600);
      return;
    }
    pushHistory(selectedItem.id, currentTransform);
    sliderBatchRef.current = {
      key: selectedItem.id,
      timer: window.setTimeout(() => {
        sliderBatchRef.current = null;
      }, 600),
    };
  }, [selectedItem, currentTransform, pushHistory]);

  const applyChange = useCallback(
    (item: CosmeticItem, patch: Partial<ClothingTransform>, recordUndo = false) => {
      setDrafts((prev) => {
        const current = prev[item.id] ?? getBaseTransform(item);
        if (recordUndo) {
          pushHistory(item.id, current);
        }
        const next: ClothingTransform = {
          ...current,
          ...patch,
          itemId: item.id,
          speciesId: undefined,
        };
        const base = getBaseTransform(item);
        if (transformsEqual(next, base)) {
          if (!(item.id in prev)) return prev;
          const copy = { ...prev };
          delete copy[item.id];
          return copy;
        }
        return { ...prev, [item.id]: next };
      });
    },
    [getBaseTransform, pushHistory],
  );

  const handleWidthChange = useCallback(
    (nextWidth: number) => {
      if (!selectedItem || !currentTransform) return;
      const clampedW = clamp(nextWidth, 4, 400);
      if (lockAspect && currentTransform.width > 0) {
        const ratio = currentTransform.height / currentTransform.width;
        applyChange(selectedItem, {
          width: roundVal(clampedW, 2),
          height: roundVal(clamp(clampedW * ratio, 4, 400), 2),
        });
      } else {
        applyChange(selectedItem, { width: roundVal(clampedW, 2) });
      }
    },
    [selectedItem, currentTransform, lockAspect, applyChange],
  );

  const handleHeightChange = useCallback(
    (nextHeight: number) => {
      if (!selectedItem || !currentTransform) return;
      const clampedH = clamp(nextHeight, 4, 400);
      if (lockAspect && currentTransform.height > 0) {
        const ratio = currentTransform.width / currentTransform.height;
        applyChange(selectedItem, {
          width: roundVal(clamp(clampedH * ratio, 4, 400), 2),
          height: roundVal(clampedH, 2),
        });
      } else {
        applyChange(selectedItem, { height: roundVal(clampedH, 2) });
      }
    },
    [selectedItem, currentTransform, lockAspect, applyChange],
  );

  const handleUndo = useCallback(() => {
    if (!selectedItem || !currentTransform) return;
    const h = histories[selectedItem.id];
    if (!h || h.past.length === 0) return;
    const prevSnapshot = h.past[h.past.length - 1];
    setHistories((prev) => ({
      ...prev,
      [selectedItem.id]: {
        past: h.past.slice(0, -1),
        future: [cloneTransform(currentTransform), ...h.future.slice(0, MAX_HISTORY - 1)],
      },
    }));
    setDrafts((prev) => ({ ...prev, [selectedItem.id]: cloneTransform(prevSnapshot) }));
  }, [selectedItem, currentTransform, histories]);

  const handleRedo = useCallback(() => {
    if (!selectedItem || !currentTransform) return;
    const h = histories[selectedItem.id];
    if (!h || h.future.length === 0) return;
    const nextSnapshot = h.future[0];
    setHistories((prev) => ({
      ...prev,
      [selectedItem.id]: {
        past: [...h.past.slice(-(MAX_HISTORY - 1)), cloneTransform(currentTransform)],
        future: h.future.slice(1),
      },
    }));
    setDrafts((prev) => ({ ...prev, [selectedItem.id]: cloneTransform(nextSnapshot) }));
  }, [selectedItem, currentTransform, histories]);

  const handleSave = async () => {
    if (!selectedItem || !currentTransform || !isAllowedByAdmin) return;
    setSaving(true);
    try {
      const res = await api.saveMyClothingTransform({
        ...currentTransform,
        itemId: selectedItem.id,
        speciesId: undefined,
      });
      upsertMyPersonalTransform(res.transform);
      setDrafts((prev) => {
        if (!(selectedItem.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[selectedItem.id];
        return copy;
      });
      onNotify?.('success', `המיקום האישי של "${selectedItem.name}" נשמר ויעודכן גם לאחרים!`);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'שמירת המיקום נכשלה');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selectedItem) return;
    setResetting(true);
    try {
      if (hasSavedPersonal) {
        await api.resetMyClothingTransform(selectedItem.id);
        removeMyPersonalTransform(selectedItem.id);
      }
      setDrafts((prev) => {
        if (!(selectedItem.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[selectedItem.id];
        return copy;
      });
      setHistories((prev) => {
        if (!(selectedItem.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[selectedItem.id];
        return copy;
      });
      onNotify?.('info', `"${selectedItem.name}" אופס לברירת המחדל.`);
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'איפוס הפריט נכשל');
    } finally {
      setResetting(false);
    }
  };

  const handleDiscard = () => {
    if (!selectedItem) return;
    setDrafts((prev) => {
      if (!(selectedItem.id in prev)) return prev;
      const copy = { ...prev };
      delete copy[selectedItem.id];
      return copy;
    });
  };

  // Preview avatar always wears the currently selected item so player can adjust any owned item live
  const previewAvatarProps = useMemo(() => {
    const base = {
      avatarSpecies: user.avatarSpecies,
      avatarColor: user.avatarColor,
      avatarEyeColor: user.avatarEyeColor,
      avatarEyes: user.avatarEyes,
      avatarExpression: user.avatarExpression,
      avatarHat: user.avatarHat,
      avatarOutfit: user.avatarOutfit,
      avatarShirt: user.avatarShirt,
      avatarPants: user.avatarPants,
      avatarShoes: user.avatarShoes,
      avatarGlasses: user.avatarGlasses,
      avatarCostume: user.avatarCostume,
      avatarAccessory: user.avatarAccessory,
    };
    if (!selectedItem) return base;
    const slotKey = SLOT_TO_PROP[selectedItem.slot];
    if (slotKey && slotKey in base) {
      return { ...base, [slotKey]: selectedItem.id };
    }
    return base;
  }, [user, selectedItem]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ערוך מיקום בגדים"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl border-[3px] border-[#0A1F5A] bg-[#0F172A] text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-3.5 bg-gradient-to-l from-[#1E3A8A] to-[#0F2460] border-b-2 border-[#0A1F5A]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-400/20 border border-sky-300/40 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5 text-sky-200" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black leading-tight truncate">
                ערוך מיקום בגדים
              </h2>
              <p className="text-[11px] text-sky-200/90 truncate">
                התאמות אישיות חלות רק על הדמות שלך ונראות גם לשחקנים אחרים בעולם
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור עורך מיקום בגדים"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        {ownedEditableItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-3">
            <SlidersHorizontal className="w-10 h-10 text-sky-300/50" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-200">
              אין לך עדיין פריטי לבוש שניתנים להתאמה אישית.
            </p>
            <p className="text-xs text-slate-400">
              רכוש פריט באורן לה-שיק (חנות בגדים אהובה) כדי להתאים את המיקום שלו על הדמות שלך.
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
            {/* Column 1: Owned Items List */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-l border-white/10 flex flex-col min-h-[200px] lg:min-h-0 bg-[#0B1120]">
              <div className="p-3 space-y-2 border-b border-white/10">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="חפש פריט שבבעלותך..."
                    className="w-full rounded-xl bg-white/5 border border-white/10 pr-8 pl-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEquippedOnly(false)}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      !equippedOnly ? 'bg-sky-500 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    הכל ({ownedEditableItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEquippedOnly(true)}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      equippedOnly ? 'bg-sky-500 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    לבוש כרגע
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[220px] lg:max-h-none">
                {filteredItems.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">לא נמצאו פריטים תואמים.</p>
                ) : (
                  filteredItems.map((item) => {
                    const active = item.id === selectedId;
                    const locked = !isPersonalEditAllowedLocal(item.id, permissions);
                    const hasPersonal = Boolean(myPersonalTransforms[item.id]);
                    const hasDraft = Boolean(drafts[item.id]);
                    const isEquipped = equippedIds.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full rounded-xl p-2 flex items-center gap-2.5 text-right transition cursor-pointer border ${
                          active
                            ? 'bg-sky-500/20 border-sky-400/60 text-white'
                            : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06] text-slate-200'
                        }`}
                      >
                        <div className="w-9 h-9 shrink-0 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden p-0.5">
                          <FashionItemIcon item={item} size={32} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{item.name}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
                            <span>{dynamicSlotLabels[item.slot] ?? SLOT_LABELS[item.slot] ?? item.slot}</span>
                            {isEquipped && <span className="text-emerald-300">· לבוש</span>}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-1">
                          {locked ? (
                            <Lock className="w-3.5 h-3.5 text-amber-400" aria-label="נעול על ידי הנהלה" />
                          ) : hasDraft ? (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-sky-400"
                              title="שינויים לא שמורים"
                            />
                          ) : hasPersonal ? (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-emerald-400"
                              title="התאמה אישית שמורה"
                            />
                          ) : null}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Column 2: Live Character Preview */}
            <section className="lg:col-span-5 p-4 flex flex-col gap-3 bg-[#0E162B] lg:overflow-y-auto">
              {selectedItem && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white truncate">{selectedItem.name}</h3>
                    <span className="text-[11px] text-slate-400">
                      {dynamicSlotLabels[selectedItem.slot] ?? SLOT_LABELS[selectedItem.slot] ?? selectedItem.slot} ·{' '}
                      {selectedItem.imageSrc ? 'תמונת PNG' : 'איור SVG'}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      !isAllowedByAdmin
                        ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                        : isDirty
                          ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                          : hasSavedPersonal
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                            : 'bg-white/5 text-slate-300 border-white/10'
                    }`}
                  >
                    {!isAllowedByAdmin
                      ? 'נעול לעריכה'
                      : isDirty
                        ? 'שינויים לא שמורים'
                        : hasSavedPersonal
                          ? 'מותאם אישית'
                          : 'ברירת מחדל'}
                  </span>
                </div>
              )}

              {/* Priority & Lock Status Banners */}
              {selectedItem && !isAllowedByAdmin && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-2.5 flex items-start gap-2 text-xs text-amber-100">
                  <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>ההנהלה נעלה פריט זה לעריכה אישית. לא ניתן לשמור שינויים לפריט זה.</span>
                </div>
              )}
              {selectedItem && isAllowedByAdmin && hasAdminSpeciesOverride && (
                <div className="rounded-xl bg-indigo-500/15 border border-indigo-400/40 p-2.5 flex items-start gap-2 text-[11px] text-indigo-100">
                  <Info className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    קיימת התאמת מנהל מיוחדת לסוג המפלצת שלך (עדיפות 1). ההתאמה האישית שלך תישמר ותופיע כשאין התאמת דמות.
                  </span>
                </div>
              )}

              {/* Character stage */}
              <div className="relative flex-1 min-h-[280px] rounded-2xl bg-[radial-gradient(circle_at_50%_42%,#243354_0%,#11192c_58%,#090d16_100%)] border border-white/10 flex items-center justify-center overflow-hidden">
                {showGrid && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0"
                      aria-hidden="true"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                        backgroundSize: '24px 24px',
                      }}
                    />
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-sky-300/35" />
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-sky-300/35" />
                  </>
                )}
                <div className={`transition-transform duration-150 ${zoomed ? 'scale-[1.4]' : 'scale-100'}`}>
                  <WorldAvatar
                    username={user.username}
                    level={user.level}
                    {...previewAvatarProps}
                    facing={facing}
                    size="xl"
                    showLabel={false}
                    isSelf
                    transformOverride={currentTransform}
                  />
                </div>
              </div>

              {/* Preview controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-400">
                  {hasSavedPersonal
                    ? 'עדיפות פעילה: התאמה אישית שלך'
                    : hasGlobalAdminConfig
                      ? 'מקור התחלתי: הגדרת ברירת המחדל של הפריט'
                      : 'מקור התחלתי: מיקום ברירת מחדל מובנה'}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFacing((f) => (f === 'right' ? 'left' : 'right'))}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {facing === 'right' ? 'ימין' : 'שמאל'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGrid((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                      showGrid
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                        : 'bg-white/5 text-slate-300 border-white/10'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                    רשת
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomed((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                      zoomed
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                        : 'bg-white/5 text-slate-300 border-white/10'
                    }`}
                  >
                    <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                    {zoomed ? '1.4x' : '1x'}
                  </button>
                </div>
              </div>
            </section>

            {/* Column 3: Sliders & Actions */}
            <section className="lg:col-span-4 border-t lg:border-t-0 lg:border-r border-white/10 p-4 flex flex-col gap-3 bg-[#0B1120] lg:overflow-y-auto">
              {!selectedItem || !currentTransform ? (
                <div className="py-12 text-center text-xs text-slate-400">בחר פריט מהרשימה לעריכה.</div>
              ) : (
                <>
                  {/* Undo / Redo */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={!isAllowedByAdmin || currentHistory.past.length === 0}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        בטל
                      </button>
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={!isAllowedByAdmin || currentHistory.future.length === 0}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        חזור
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLockAspect((v) => !v)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                        lockAspect
                          ? 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                          : 'bg-white/5 text-slate-300 border-white/10'
                      }`}
                    >
                      {lockAspect ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      נעילת יחס
                    </button>
                  </div>

                  {/* Transform Sliders */}
                  <div className="space-y-3 flex-1">
                    <SliderRow
                      id="pc-offset-x"
                      label="מיקום אופקי (X)"
                      value={currentTransform.offsetX}
                      min={-120}
                      max={120}
                      inputMin={-180}
                      inputMax={180}
                      step={0.5}
                      unit="px"
                      disabled={!isAllowedByAdmin}
                      onCommitStart={markBatchStart}
                      onChange={(v) => applyChange(selectedItem, { offsetX: roundVal(v, 2) })}
                    />
                    <SliderRow
                      id="pc-offset-y"
                      label="מיקום אנכי (Y)"
                      value={currentTransform.offsetY}
                      min={-120}
                      max={120}
                      inputMin={-180}
                      inputMax={180}
                      step={0.5}
                      unit="px"
                      disabled={!isAllowedByAdmin}
                      onCommitStart={markBatchStart}
                      onChange={(v) => applyChange(selectedItem, { offsetY: roundVal(v, 2) })}
                    />

                    <div className="pt-2 border-t border-white/10 space-y-3">
                      <SliderRow
                        id="pc-width"
                        label="רוחב (Width)"
                        value={currentTransform.width}
                        min={8}
                        max={240}
                        inputMin={4}
                        inputMax={400}
                        step={1}
                        unit="px"
                        disabled={!isAllowedByAdmin}
                        onCommitStart={markBatchStart}
                        onChange={handleWidthChange}
                      />
                      <SliderRow
                        id="pc-height"
                        label="גובה (Height)"
                        value={currentTransform.height}
                        min={8}
                        max={240}
                        inputMin={4}
                        inputMax={400}
                        step={1}
                        unit="px"
                        disabled={!isAllowedByAdmin}
                        onCommitStart={markBatchStart}
                        onChange={handleHeightChange}
                      />
                    </div>

                    <div className="pt-2 border-t border-white/10 space-y-3">
                      <SliderRow
                        id="pc-scale"
                        label="קנה מידה (Scale)"
                        value={currentTransform.scale}
                        min={0.2}
                        max={3}
                        inputMin={0.1}
                        inputMax={5}
                        step={0.02}
                        unit="×"
                        decimals={2}
                        disabled={!isAllowedByAdmin}
                        onCommitStart={markBatchStart}
                        onChange={(v) => applyChange(selectedItem, { scale: roundVal(v, 3) })}
                      />
                      <SliderRow
                        id="pc-rotation"
                        label="סיבוב (Rotation)"
                        value={currentTransform.rotation}
                        min={-180}
                        max={180}
                        inputMin={-180}
                        inputMax={180}
                        step={1}
                        unit="°"
                        disabled={!isAllowedByAdmin}
                        onCommitStart={markBatchStart}
                        onChange={(v) => applyChange(selectedItem, { rotation: roundVal(v, 2) })}
                      />
                    </div>

                    {/* Layer & Order (supported for PNG items) */}
                    {selectedItem.imageSrc ? (
                      <div className="pt-2 border-t border-white/10 space-y-2.5">
                        <div className="space-y-1">
                          <span className="block text-xs font-bold text-slate-200">שכבת תצוגה (Layer)</span>
                          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
                            {LAYER_OPTIONS.map((opt) => {
                              const active = currentTransform.layer === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={!isAllowedByAdmin}
                                  onClick={() => applyChange(selectedItem, { layer: opt.id }, true)}
                                  className={`py-1 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 ${
                                    active
                                      ? 'bg-sky-500 text-white'
                                      : 'text-slate-300 hover:bg-white/10'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <SliderRow
                          id="pc-order"
                          label="סדר שכבה (Order)"
                          value={currentTransform.order}
                          min={-100}
                          max={150}
                          inputMin={-200}
                          inputMax={200}
                          step={1}
                          decimals={0}
                          disabled={!isAllowedByAdmin}
                          onCommitStart={markBatchStart}
                          onChange={(v) => applyChange(selectedItem, { order: Math.round(v) })}
                        />
                      </div>
                    ) : (
                      <p className="pt-1 text-[11px] text-slate-400">
                        שינוי שכבה וסדר תצוגה נתמך עבור פריטי תמונה מותאמים (PNG).
                      </p>
                    )}
                  </div>

                  {/* Save / Reset / Discard */}
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={!isAllowedByAdmin || saving || resetting}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-black text-sm shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      {saving ? 'שומר...' : 'שמור התאמה אישית'}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReset()}
                        disabled={saving || resetting || (isDefault && !hasSavedPersonal && !isDirty)}
                        className="py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        {resetting ? 'מאפס...' : 'אפס לברירת מחדל'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDiscard}
                        disabled={!isDirty || saving || resetting}
                        className="py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        בטל טיוטה
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
