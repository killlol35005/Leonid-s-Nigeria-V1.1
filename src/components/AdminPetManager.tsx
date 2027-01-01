import { useMemo, useState, type FormEvent } from 'react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  Archive,
  Check,
  ChevronDown,
  Heart,
  Image as ImageIcon,
  PawPrint,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  applyPermanentDeleteToSnapshot,
  applyRestoreToSnapshot,
  computeBulkPrice,
  type BulkPriceMode,
} from '../lib/adminBulkActions';
import {
  PET_RARITY_LABELS,
  PET_RARITY_ORDER,
  type CatalogPet,
  type PetFriendshipConfig,
  type PetMoveStyle,
  type PetRarity,
} from '../types';
import { AdminImageUpload } from './AdminImageUpload';
import {
  BulkActionBar,
  BulkDeleteConfirmModal,
  BulkPaginationBar,
  BulkPriceModal,
  BulkSelectToggleButton,
  BulkSelectionCheckbox,
} from './admin/AdminBulkUI';
import { useAdminDraft, type DraftAdminPet } from './admin/AdminDraftContext';

const PETS_PAGE_SIZE = 12;

interface AdminPetManagerProps {
  onCatalogUpdated: (catalog: { pets?: CatalogPet[] }) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

const MOVE_STYLES: Array<{ id: PetMoveStyle; label: string }> = [
  { id: 'hop', label: 'קפיצות (Hop)' },
  { id: 'flutter', label: 'ריחוף / נפנוף כנפיים (Flutter)' },
  { id: 'wobble', label: 'התנדנדות שובבה (Wobble)' },
];

export function AdminPetManager({ onToast }: AdminPetManagerProps) {
  const { draft, applyUpdate, resolveImageUrl, isPetDirty } = useAdminDraft();

  const [petId, setPetId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [price, setPrice] = useState(300);
  const [rarity, setRarity] = useState<PetRarity>('rare');
  const [moveStyle, setMoveStyle] = useState<PetMoveStyle>('hop');
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [active, setActive] = useState(true);

  // Friendship & stats per-pet fields
  const [baseStatPower, setBaseStatPower] = useState(50);
  const [baseStatCharm, setBaseStatCharm] = useState(50);
  const [baseStatEnergy, setBaseStatEnergy] = useState(50);
  const [friendshipXpPerLevel, setFriendshipXpPerLevel] = useState(100);
  const [friendshipMaxLevel, setFriendshipMaxLevel] = useState(10);

  const [configOpen, setConfigOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [projectAssets, setProjectAssets] = useState<
    Array<{
      url: string;
      filename: string;
      source: 'pets' | 'aistudio';
      usedByPetNames: string[];
    }>
  >([]);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(0);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);

  const pets = draft?.pets || [];
  const friendshipCfg = draft?.petFriendshipConfig;

  const selectedPets = useMemo(
    () => pets.filter((p) => selectedIds.has(p.id)),
    [pets, selectedIds],
  );
  const selectedActiveCount = useMemo(
    () => selectedPets.filter((p) => p.active !== false).length,
    [selectedPets],
  );
  const selectedArchivedCount = selectedPets.length - selectedActiveCount;
  const selectedOwnedCount = useMemo(
    () => selectedPets.filter((p) => (p.ownerCount || 0) > 0).length,
    [selectedPets],
  );

  const totalPages = Math.max(1, Math.ceil(pets.length / PETS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pagedPets = useMemo(
    () => pets.slice(safePage * PETS_PAGE_SIZE, (safePage + 1) * PETS_PAGE_SIZE),
    [pets, safePage],
  );
  const allPageSelected =
    pagedPets.length > 0 && pagedPets.every((p) => selectedIds.has(p.id));
  const allMatchingSelected =
    pets.length > 0 && pets.every((p) => selectedIds.has(p.id));

  const toggleAssetPicker = async () => {
    const next = !pickerOpen;
    setPickerOpen(next);
    if (next && projectAssets.length === 0) {
      setAssetsLoading(true);
      try {
        const res = await api.adminPetAssets();
        setProjectAssets(res.assets || []);
      } catch (err) {
        onToast('error', err instanceof Error ? err.message : 'שגיאה בטעינת תמונות קיימות מהפרויקט.');
      } finally {
        setAssetsLoading(false);
      }
    }
  };

  const resetForm = () => {
    setPetId('');
    setName('');
    setDescription('');
    setImageUrl('');
    setPrice(300);
    setRarity('rare');
    setMoveStyle('hop');
    setAllowDuplicates(false);
    setActive(true);
    setBaseStatPower(50);
    setBaseStatCharm(50);
    setBaseStatEnergy(50);
    setFriendshipXpPerLevel(100);
    setFriendshipMaxLevel(10);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onToast('error', 'יש להזין שם לחיית המחמד.');
      return;
    }
    if (!imageUrl.trim()) {
      onToast('error', 'יש להעלות או להזין כתובת תמונה לחיית המחמד.');
      return;
    }
    const cleanId =
      petId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) ||
      `pet_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const existing = pets.find((p) => p.id === cleanId);
    const nextPet: DraftAdminPet = {
      id: cleanId,
      name: name.trim().slice(0, 60),
      description: description.trim().slice(0, 320),
      imageUrl: imageUrl.trim(),
      price: Math.max(0, Math.round(Number(price) || 0)),
      rarity,
      moveStyle,
      allowDuplicates,
      active,
      baseStatPower: Math.max(1, Math.min(100, Math.round(Number(baseStatPower) || 50))),
      baseStatCharm: Math.max(1, Math.min(100, Math.round(Number(baseStatCharm) || 50))),
      baseStatEnergy: Math.max(1, Math.min(100, Math.round(Number(baseStatEnergy) || 50))),
      friendshipXpPerLevel: Math.max(20, Math.min(2000, Math.round(Number(friendshipXpPerLevel) || 100))),
      friendshipMaxLevel: Math.max(2, Math.min(50, Math.round(Number(friendshipMaxLevel) || 10))),
      ownerCount: existing?.ownerCount || 0,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    applyUpdate(existing ? `עריכת חיית מחמד: ${nextPet.name}` : `הוספת חיית מחמד: ${nextPet.name}`, (prev) => {
      const idx = prev.pets.findIndex((p) => p.id === cleanId);
      const nextList = [...prev.pets];
      if (idx >= 0) nextList[idx] = nextPet;
      else nextList.push(nextPet);
      return { ...prev, pets: nextList };
    });

    onToast(
      'info',
      existing
        ? `"${nextPet.name}" עודכנה בטיוטה — יישמר באישור היציאה.`
        : `"${nextPet.name}" נוספה לטיוטה — תישמר באישור היציאה.`,
    );
    resetForm();
  };

  const handleUpdateFriendshipField = (field: keyof PetFriendshipConfig, value: number) => {
    applyUpdate(
      'עדכון הגדרות חברות חיות מחמד',
      (prev) => ({
        ...prev,
        petFriendshipConfig: {
          ...prev.petFriendshipConfig,
          [field]: value,
        },
      }),
      { coalesceKey: `pet_friendship_${field}` },
    );
  };

  const handleToggleActive = (pet: DraftAdminPet) => {
    applyUpdate(`${!pet.active ? 'החזרת' : 'הסתרת'} חיית מחמד: ${pet.name}`, (prev) => ({
      ...prev,
      pets: prev.pets.map((p) =>
        p.id === pet.id ? { ...p, active: !p.active, updatedAt: Date.now() } : p,
      ),
    }));
    onToast(
      'info',
      !pet.active ? `"${pet.name}" סומנה כפעילה בטיוטה.` : `"${pet.name}" סומנה כמוסתרת בטיוטה.`,
    );
  };

  const handleDelete = (pet: DraftAdminPet) => {
    if (pet.ownerCount > 0) {
      applyUpdate(`העברה לארכיון (טיוטה): ${pet.name}`, (prev) => ({
        ...prev,
        pets: prev.pets.map((p) =>
          p.id === pet.id ? { ...p, active: false, updatedAt: Date.now() } : p,
        ),
      }));
      onToast(
        'info',
        `"${pet.name}" סומנה לארכיון בטיוטה כי ${pet.ownerCount} שחקנים מחזיקים בה (ניתן לבטל עם Ctrl+Z).`,
      );
    } else {
      applyUpdate(`מחיקת חיית מחמד (טיוטה): ${pet.name}`, (prev) => ({
        ...prev,
        pets: prev.pets.filter((p) => p.id !== pet.id),
      }));
      onToast('info', `"${pet.name}" הוסרה מהטיוטה — המחיקה תתבצע רק ביציאה (ניתן לשחזר עם Ctrl+Z).`);
    }
    if (petId === pet.id) resetForm();
  };

  const toggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  };

  const togglePetSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const p of pagedPets) next.delete(p.id);
      } else {
        for (const p of pagedPets) next.add(p.id);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    setSelectedIds((prev) => {
      if (allMatchingSelected) return new Set();
      const next = new Set(prev);
      for (const p of pets) next.add(p.id);
      return next;
    });
  };

  const handleBulkArchive = () => {
    const targets = selectedPets.filter((p) => p.active !== false);
    const skipped = selectedPets.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל חיות המחמד שנבחרו כבר בארכיון.');
      return;
    }
    const idSet = new Set(targets.map((p) => p.id));
    const now = Date.now();
    applyUpdate(`העברה מרובה לארכיון (${targets.length} חיות מחמד)`, (prev) => ({
      ...prev,
      pets: prev.pets.map((p) =>
        idSet.has(p.id) ? { ...p, active: false, updatedAt: now } : p,
      ),
    }));
    onToast(
      'info',
      `${targets.length} חיות מחמד הועברו לארכיון בטיוטה${skipped > 0 ? ` (${skipped} כבר היו בארכיון)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedIds(new Set());
  };

  const handleBulkRestore = () => {
    const targets = selectedPets.filter((p) => p.active === false);
    const skipped = selectedPets.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל חיות המחמד שנבחרו כבר פעילות בחנות.');
      return;
    }
    applyUpdate(`שחזור מרובה מהארכיון (${targets.length} חיות מחמד)`, (prev) =>
      applyRestoreToSnapshot(
        prev,
        targets.map((p) => ({ type: 'pet', id: p.id })),
      ),
    );
    onToast(
      'info',
      `${targets.length} חיות מחמד שוחזרו בטיוטה${skipped > 0 ? ` (${skipped} כבר היו פעילות)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedIds(new Set());
  };

  const handleBulkPriceApply = (mode: BulkPriceMode, value: number) => {
    if (selectedPets.length === 0) return;
    const idSet = new Set(selectedPets.map((p) => p.id));
    const now = Date.now();
    applyUpdate(`שינוי מחירים מרובה (${selectedPets.length} חיות מחמד)`, (prev) => ({
      ...prev,
      pets: prev.pets.map((p) =>
        idSet.has(p.id)
          ? { ...p, price: computeBulkPrice(p.price, mode, value, 0), updatedAt: now }
          : p,
      ),
    }));
    onToast(
      'info',
      `מחירי ${selectedPets.length} חיות מחמד עודכנו בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
    setBulkPriceOpen(false);
    setSelectedIds(new Set());
  };

  const handleBulkPermanentDelete = () => {
    if (selectedPets.length === 0) return;
    const count = selectedPets.length;
    const idSet = new Set(selectedPets.map((p) => p.id));
    applyUpdate(`מחיקה מרובה לצמיתות (${count} חיות מחמד)`, (prev) =>
      applyPermanentDeleteToSnapshot(
        prev,
        selectedPets.map((p) => ({ type: 'pet', id: p.id })),
      ),
    );
    if (petId && idSet.has(petId)) resetForm();
    setBulkDeleteOpen(false);
    setSelectedIds(new Set());
    onToast(
      'info',
      `${count} חיות מחמד סומנו למחיקה לצמיתות בטיוטה — תבוצע רק באישור היציאה (ניתן לבטל עם Ctrl+Z).`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="lg:col-span-5 rounded-2xl gz-surface p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
              {petId ? `עריכת חיית מחמד: ${name || petId}` : 'הוספת חיית מחמד חדשה'}
            </h2>
            {petId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                בטל עריכה
              </button>
            )}
          </div>

          <input
            type="text"
            dir="ltr"
            placeholder="מזהה (אופציונלי, למשל pet_dragon)"
            value={petId}
            onChange={(e) => setPetId(e.target.value)}
            className="gz-input w-full px-3.5 py-2 text-xs font-num text-left"
          />

          <input
            required
            type="text"
            placeholder="שם חיית המחמד"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="gz-input w-full px-3.5 py-2 text-sm"
          />

          <textarea
            rows={2}
            placeholder="תיאור לחיית המחמד בחנות"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="gz-input w-full px-3.5 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-xs text-slate-400 space-y-1">
              <span>מחיר (מטבעות)</span>
              <input
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="gz-input w-full px-3 py-2 text-xs font-num"
              />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              <span>נדירות (6 רמות)</span>
              <select
                value={rarity}
                onChange={(e) => setRarity(e.target.value as PetRarity)}
                className="gz-input w-full px-2.5 py-2 text-xs"
              >
                {PET_RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {PET_RARITY_LABELS[r]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs text-slate-400 space-y-1">
            <span>סגנון תנועה</span>
            <select
              value={moveStyle}
              onChange={(e) => setMoveStyle(e.target.value as PetMoveStyle)}
              className="gz-input w-full px-2.5 py-2 text-xs"
            >
              {MOVE_STYLES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          {/* Base Stats */}
          <div className="rounded-xl bg-[#07090F]/70 border border-white/[0.08] p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E5C17B]">
              <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
              <span>נתוני בסיס של החיה</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-400">
              <label className="space-y-1">
                <span>כוח</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={baseStatPower}
                  onChange={(e) => setBaseStatPower(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>קסם</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={baseStatCharm}
                  onChange={(e) => setBaseStatCharm(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>אנרגיה</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={baseStatEnergy}
                  onChange={(e) => setBaseStatEnergy(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1 text-xs font-num"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
              <label className="space-y-1">
                <span>XP לרמת חברות</span>
                <input
                  type="number"
                  min={20}
                  max={2000}
                  value={friendshipXpPerLevel}
                  onChange={(e) => setFriendshipXpPerLevel(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>רמת חברות מקס׳</span>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={friendshipMaxLevel}
                  onChange={(e) => setFriendshipMaxLevel(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1 text-xs font-num"
                />
              </label>
            </div>
          </div>

          <AdminImageUpload
            label="תמונת חיית מחמד (תישמר ב־public/images/pets/ רק ביציאה)"
            value={imageUrl}
            onChange={setImageUrl}
            onToast={onToast}
            compact
            category="pets"
            nameHint={name || petId || 'pet'}
          />

          {/* Existing Project Artwork Picker */}
          <div className="rounded-xl bg-[#07090F]/65 border border-white/[0.1] overflow-hidden">
            <button
              type="button"
              onClick={() => void toggleAssetPicker()}
              aria-expanded={pickerOpen}
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.04] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
                בחר מתמונות קיימות בפרויקט
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {pickerOpen && (
              <div className="p-2.5 border-t border-white/[0.08] space-y-2">
                {assetsLoading ? (
                  <div className="py-4 text-center text-xs text-slate-400">טוען קבצי תמונה קיימים...</div>
                ) : projectAssets.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400">לא נמצאו קבצי תמונה בתיקיות הפרויקט.</div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto pr-0.5">
                    {projectAssets.map((asset) => {
                      const selected = imageUrl === asset.url;
                      const inUse = asset.usedByPetNames.length > 0;
                      return (
                        <button
                          key={asset.url}
                          type="button"
                          onClick={() => setImageUrl(asset.url)}
                          title={
                            inUse
                              ? `${asset.filename} — בשימוש אצל: ${asset.usedByPetNames.join(', ')}`
                              : asset.filename
                          }
                          className={`relative aspect-square rounded-lg border p-1 bg-[#0C1220] flex items-center justify-center cursor-pointer transition-colors ${
                            selected
                              ? 'border-[#D4A853] ring-1 ring-[#D4A853]'
                              : inUse
                                ? 'border-emerald-500/50 hover:border-emerald-400'
                                : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <img
                            src={asset.url}
                            alt={asset.filename}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                          {selected && (
                            <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-[#D4A853] text-[#1A1205] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#07090F]/70 border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-emerald-400"
              />
              פעילה בחנות
            </label>
            <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDuplicates}
                onChange={(e) => setAllowDuplicates(e.target.checked)}
                className="accent-[#D4A853]"
              />
              אפשר רכישה כפולה
            </label>
          </div>

          <button type="submit" className="gz-btn-gold w-full min-h-[44px] py-2.5 text-sm">
            {petId ? 'עדכן בטיוטה' : 'הוסף לטיוטה'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          {/* Global Friendship Progression Config */}
          {friendshipCfg && (
            <div className="rounded-2xl gz-surface overflow-hidden">
              <button
                type="button"
                onClick={() => setConfigOpen((v) => !v)}
                aria-expanded={configOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-sm font-semibold text-white hover:bg-white/[0.03] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-400" aria-hidden="true" />
                  הגדרות התקדמות חברות ומגבלות יומיות (נשמר בטיוטה)
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${configOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {configOpen && (
                <div className="p-4 pt-2 border-t border-white/[0.08] space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px] text-slate-300">
                    <label className="space-y-1">
                      <span>נק׳ להאכלה</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={friendshipCfg.feedPoints}
                        onChange={(e) => handleUpdateFriendshipField('feedPoints', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>נק׳ למשחק</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={friendshipCfg.playPoints}
                        onChange={(e) => handleUpdateFriendshipField('playPoints', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>נק׳ לליטוף</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={friendshipCfg.interactPoints}
                        onChange={(e) => handleUpdateFriendshipField('interactPoints', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>נק׳ לטיול בעולם</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={friendshipCfg.walkPoints}
                        onChange={(e) => handleUpdateFriendshipField('walkPoints', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>נק׳ לזמן יחד</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={friendshipCfg.timePoints}
                        onChange={(e) => handleUpdateFriendshipField('timePoints', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>תקרה יומית לחיה</span>
                      <input
                        type="number"
                        min={20}
                        max={2000}
                        value={friendshipCfg.dailyCapPerPet}
                        onChange={(e) => handleUpdateFriendshipField('dailyCapPerPet', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>השהיית משחק (שנ׳)</span>
                      <input
                        type="number"
                        min={15}
                        max={3600}
                        value={friendshipCfg.playCooldownSec}
                        onChange={(e) => handleUpdateFriendshipField('playCooldownSec', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>השהיית ליטוף (שנ׳)</span>
                      <input
                        type="number"
                        min={15}
                        max={3600}
                        value={friendshipCfg.interactCooldownSec}
                        onChange={(e) => handleUpdateFriendshipField('interactCooldownSec', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>השהיית טיול (שנ׳)</span>
                      <input
                        type="number"
                        min={15}
                        max={1800}
                        value={friendshipCfg.walkCooldownSec}
                        onChange={(e) => handleUpdateFriendshipField('walkCooldownSec', Number(e.target.value))}
                        className="gz-input w-full px-2.5 py-1.5 text-xs font-num"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-amber-300/80">
                    כל שינוי בערכים נרשם מיד לטיוטה ויישמר במסד הנתונים באישור היציאה.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-400 font-num">
                סה״כ {pets.length} חיות מחמד
              </span>
              <BulkSelectToggleButton
                active={selectMode}
                selectedCount={selectedPets.length}
                onToggle={toggleSelectMode}
              />
            </div>

            {selectMode && (
              <BulkActionBar
                selectedCount={selectedPets.length}
                totalMatchingCount={pets.length}
                pageCount={pagedPets.length}
                allPageSelected={allPageSelected}
                allMatchingSelected={allMatchingSelected}
                onSelectPage={handleToggleSelectPage}
                onSelectAllMatching={handleToggleSelectAll}
                onClearSelection={() => setSelectedIds(new Set())}
                onExitMode={toggleSelectMode}
              >
                {selectedActiveCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkArchive}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-amber-200 border-amber-400/35 hover:bg-amber-500/10 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>העבר לארכיון ({selectedActiveCount})</span>
                  </button>
                )}
                {selectedArchivedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkRestore}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>שחזר מארכיון ({selectedArchivedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBulkPriceOpen(true)}
                  className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-[#F4D284] border-[#D4A853]/35 hover:bg-[#D4A853]/10 cursor-pointer"
                >
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span>שנה מחירים</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkDeleteOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>מחק לצמיתות ({selectedPets.length})</span>
                </button>
              </BulkActionBar>
            )}

            {pets.length === 0 ? (
              <div className="rounded-xl gz-surface border border-dashed border-white/15 p-8 text-center space-y-2">
                <PawPrint className="w-8 h-8 mx-auto text-slate-500" />
                <p className="text-sm font-semibold text-white">אין עדיין חיות מחמד בקטלוג</p>
              </div>
            ) : (
              pagedPets.map((p) => {
                const dirty = isPetDirty(p.id);
                const isSelected = selectMode && selectedIds.has(p.id);
                return (
                  <div
                    key={p.id}
                    onClick={selectMode ? () => togglePetSelection(p.id) : undefined}
                    className={`rounded-xl gz-surface p-3.5 flex flex-wrap items-center gap-3 transition-colors ${
                      selectMode ? 'cursor-pointer select-none' : ''
                    } ${
                      isSelected
                        ? 'border-[#D4A853] ring-2 ring-[#D4A853]/45 bg-[#D4A853]/[0.06]'
                        : !p.active
                          ? 'opacity-65 border-rose-500/20'
                          : dirty
                            ? 'border-amber-400/40'
                            : selectMode
                              ? 'hover:border-white/25'
                              : ''
                    }`}
                  >
                    {selectMode && (
                      <BulkSelectionCheckbox
                        checked={isSelected}
                        label={`בחר את ${p.name}`}
                        onToggle={() => togglePetSelection(p.id)}
                      />
                    )}
                    <div className="w-14 h-14 shrink-0 rounded-xl bg-[#07090F] border border-white/10 flex items-center justify-center overflow-hidden p-1">
                      <img
                        src={resolveImageUrl(p.imageUrl)}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white text-sm truncate">{p.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                          {PET_RARITY_LABELS[p.rarity]}
                        </span>
                        {dirty && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            טיוטה
                          </span>
                        )}
                        {!p.active && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                            בארכיון / מוסתרת
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 font-num">
                        {p.id} · מחיר:{' '}
                        <span className="inline-flex items-center gap-1 text-[#E5C17B]">
                          <GameCoinIcon className="w-3.5 h-3.5" />
                          {p.price}
                        </span>{' '}
                        · תנועה: {p.moveStyle} · בבעלות{' '}
                        <span className="text-emerald-300">{p.ownerCount}</span> שחקנים
                      </div>
                    </div>
                    {!selectMode && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPetId(p.id);
                            setName(p.name);
                            setDescription(p.description);
                            setImageUrl(p.imageUrl);
                            setPrice(p.price);
                            setRarity(p.rarity);
                            setMoveStyle(p.moveStyle);
                            setAllowDuplicates(p.allowDuplicates);
                            setActive(p.active);
                            setBaseStatPower(p.baseStatPower ?? 50);
                            setBaseStatCharm(p.baseStatCharm ?? 50);
                            setBaseStatEnergy(p.baseStatEnergy ?? 50);
                            setFriendshipXpPerLevel(p.friendshipXpPerLevel ?? 100);
                            setFriendshipMaxLevel(p.friendshipMaxLevel ?? 10);
                          }}
                          className="gz-btn-secondary px-3 py-1.5 text-xs"
                        >
                          ערוך
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(p)}
                          className="gz-btn-secondary px-2.5 py-1.5 text-xs"
                          title={p.active ? 'הסתר מהחנות (טיוטה)' : 'החזר לחנות (טיוטה)'}
                        >
                          <Archive className="w-3.5 h-3.5 text-amber-300" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="gz-btn-secondary px-2 py-1.5 text-xs hover:border-rose-400/50"
                          title="מחק / העבר לארכיון (טיוטה)"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <BulkPaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={pets.length}
              pageSize={PETS_PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      </div>

      <BulkDeleteConfirmModal
        open={bulkDeleteOpen}
        count={selectedPets.length}
        previewNames={selectedPets.map((p) => p.name)}
        warningNote={
          selectedOwnedCount > 0
            ? `שים לב: ${selectedOwnedCount} מחיות המחמד שנבחרו נמצאות בבעלות שחקנים. מומלץ להעביר לארכיון במקום למחוק לצמיתות.`
            : undefined
        }
        onConfirm={handleBulkPermanentDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      {bulkPriceOpen && (
        <BulkPriceModal
          open
          count={selectedPets.length}
          title="שינוי מחירים מרובה לחיות מחמד"
          minPrice={0}
          onApply={handleBulkPriceApply}
          onCancel={() => setBulkPriceOpen(false)}
        />
      )}
    </div>
  );
}
