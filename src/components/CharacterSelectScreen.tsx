import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  FlipHorizontal2,
  Lock,
  Palette,
  Shirt,
  Shuffle,
  Smile,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  COSMETIC_ITEMS,
  COSMETIC_RARITY_META,
  type AvatarSlot,
  type CosmeticItem,
} from '../data/worldCatalog';
import { type UserPrivate } from '../types';
import { GameCoinIcon } from './GameCoinIcon';
import { WorldAvatar } from './WorldAvatar';

export interface AvatarSelectionPatch {
  avatarSpecies: string;
  avatarColor: string;
  avatarEyeColor: string;
  avatarEyes: string;
  avatarExpression: string;
  avatarHat: string;
  avatarOutfit: string;
  avatarAccessory: string;
}

export interface CharacterSelectScreenProps {
  user: UserPrivate;
  ownedCosmetics: string[];
  mode: 'onboarding' | 'edit';
  onSaveCharacter: (patch: AvatarSelectionPatch) => Promise<void>;
  onBuyCosmetic: (itemId: string) => Promise<void>;
  onClose?: () => void;
}

const WORLD_BG_URL = '/src/assets/images/gamezone_cp_login_world_1798580280172.jpg';

const PRELOAD_SPECIES_IMAGES = [
  '/assets/aistudio/image_b3cd618d.png',
  '/assets/aistudio/image_04e7c1f2.png',
  '/assets/aistudio/image_cd5cb6fa.png',
  '/assets/aistudio/image_c9970f0d.png',
];

const CUSTOMIZATION_TABS: { id: Exclude<AvatarSlot, 'species'>; label: string; icon: typeof Shirt }[] = [
  { id: 'color', label: 'צבע', icon: Palette },
  { id: 'eyeColor', label: 'עיניים', icon: Eye },
  { id: 'eyes', label: 'סגנון', icon: Sparkles },
  { id: 'expression', label: 'הבעה', icon: Smile },
  { id: 'hat', label: 'כובעים', icon: Wand2 },
  { id: 'outfit', label: 'בגדים', icon: Shirt },
  { id: 'accessory', label: 'אביזרים', icon: Crown },
];

const SPECIES_IDLE_CLASSES: Record<string, string> = {
  species_classic: 'gz-idle-playful',
  species_fluff: 'gz-idle-cozy',
  species_bunny: 'gz-idle-hop',
  species_horned: 'gz-idle-fierce',
  species_elad: 'gz-idle-dance',
  species_popgonzaur: 'gz-idle-wired',
  species_roygbolus: 'gz-idle-mythic',
  species_aqua: 'gz-idle-float',
  species_frost: 'gz-idle-hover',
};

const SPECIES_TAGLINES: Record<string, string> = {
  species_classic: 'המפלצת המקורית שלך — סגולה, שובבה ועם קרני פסים',
  species_fluff: 'פרוותית ועגולה מהרי השלג הקפואים',
  species_bunny: 'מהירה ומקפצת בין ענני הצפון',
  species_horned: 'מפלצת נדירה ועוצמתית שמטילה אימה על כל מי שפוגש אותה.',
  species_elad: 'מפלצת עתיקת יומין בעלת כוח בלתי נתפס ויכולת ריקוד משגעת.',
  species_popgonzaur: 'יצור קדום ומסתורי שלא ישן ולא נח לעולם.',
  species_roygbolus: 'יצור קדום שהתעורר אחרי אלפי שנים עם חיוך ערמומי.',
  species_aqua: 'שחיינית קסומה ממעמקי אי הקריסטל',
  species_frost: 'מפלצת אגדית עם הילת כפור נוצצת',
};

const SNOWFLAKES = [
  { left: '5%', size: 6, dur: '11.5s', delay: '-2s' },
  { left: '14%', size: 4, dur: '14s', delay: '-8s' },
  { left: '25%', size: 6, dur: '12.2s', delay: '-5s' },
  { left: '38%', size: 5, dur: '13.5s', delay: '-9s' },
  { left: '52%', size: 4, dur: '15s', delay: '-3s' },
  { left: '66%', size: 7, dur: '10.8s', delay: '-6s' },
  { left: '78%', size: 5, dur: '13.2s', delay: '-1s' },
  { left: '90%', size: 6, dur: '11.8s', delay: '-7s' },
];

function defaultColorForSpecies(speciesId: string): string {
  switch (speciesId) {
    case 'species_classic':
      return 'color_classic_purple';
    case 'species_bunny':
      return 'color_coral';
    case 'species_horned':
      return 'color_ember';
    case 'species_aqua':
      return 'color_crystal';
    case 'species_frost':
      return 'color_lavender';
    default:
      return 'color_sky';
  }
}

/**
 * Classic Club Penguin–style Character Selection Window for GAMEZONE.
 * - Matches the Start / Login / Register screens seamlessly with the iconic royal-blue Flash frame.
 * - Shows ALL existing monsters clearly in an organized grid alongside a large live snowy preview stage.
 * - Includes classic circular color swatches and full customization tabs while keeping 100% of existing
 *   character data, purchase flows, ownership rules, and save behavior unchanged.
 */
export function CharacterSelectScreen({
  user,
  ownedCosmetics,
  mode,
  onSaveCharacter,
  onBuyCosmetic,
  onClose,
}: CharacterSelectScreenProps) {
  const prefersReducedMotion = useReducedMotion();

  const initialSpecies =
    mode === 'onboarding' && !user.hasSelectedCharacter
      ? 'species_classic'
      : user.avatarSpecies || 'species_classic';
  const initialColor =
    initialSpecies === 'species_classic' && mode === 'onboarding'
      ? 'color_classic_purple'
      : user.avatarColor || (initialSpecies === 'species_classic' ? 'color_classic_purple' : 'color_sky');

  const [selection, setSelection] = useState<AvatarSelectionPatch>({
    avatarSpecies: initialSpecies,
    avatarColor: initialColor,
    avatarEyeColor: user.avatarEyeColor || 'eyecolor_ink',
    avatarEyes: user.avatarEyes || 'eyes_happy',
    avatarExpression: user.avatarExpression || 'expr_smile',
    avatarHat:
      user.avatarHat && COSMETIC_ITEMS.some((i) => i.id === user.avatarHat && i.slot === 'hat')
        ? user.avatarHat
        : 'hat_none',
    avatarOutfit:
      mode === 'onboarding' && initialSpecies === 'species_classic'
        ? 'outfit_none'
        : user.avatarOutfit && COSMETIC_ITEMS.some((i) => i.id === user.avatarOutfit && i.slot === 'outfit')
          ? user.avatarOutfit
          : 'outfit_none',
    avatarAccessory:
      user.avatarAccessory && COSMETIC_ITEMS.some((i) => i.id === user.avatarAccessory && i.slot === 'accessory')
        ? user.avatarAccessory
        : 'acc_none',
  });
  const [userPickedColor, setUserPickedColor] = useState(false);
  const [panelView, setPanelView] = useState<'monsters' | 'customize'>('monsters');
  const [activeTab, setActiveTab] = useState<Exclude<AvatarSlot, 'species'>>('color');
  const [animMode, setAnimMode] = useState<'idle' | 'walk' | 'skate'>('idle');
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [selectPopKey, setSelectPopKey] = useState(0);
  const [busyBuyId, setBusyBuyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);

  // Preload uploaded monster PNGs so clicking through the grid never flickers
  useEffect(() => {
    for (const src of PRELOAD_SPECIES_IMAGES) {
      const img = new Image();
      img.src = src;
    }
  }, []);

  const ownedSet = useMemo(() => new Set(ownedCosmetics), [ownedCosmetics]);
  const isItemOwned = useCallback(
    (item: CosmeticItem) => Boolean(item.freeStarter || ownedSet.has(item.id)),
    [ownedSet],
  );

  const speciesList = useMemo(
    () => COSMETIC_ITEMS.filter((item) => item.slot === 'species'),
    [],
  );
  const tabItems = useMemo(
    () => COSMETIC_ITEMS.filter((item) => item.slot === activeTab),
    [activeTab],
  );
  const itemById = useMemo(() => new Map(COSMETIC_ITEMS.map((i) => [i.id, i])), []);

  const selectedIndex = Math.max(
    0,
    speciesList.findIndex((item) => item.id === selection.avatarSpecies),
  );
  const selectedSpeciesMeta = speciesList[selectedIndex] || speciesList[0];
  const selectedSpeciesDescription =
    selectedSpeciesMeta?.description ||
    (selectedSpeciesMeta ? SPECIES_TAGLINES[selectedSpeciesMeta.id] : '') ||
    '';

  const lockedSelectedItems = useMemo(() => {
    const ids = [
      selection.avatarSpecies,
      selection.avatarColor,
      selection.avatarEyeColor,
      selection.avatarEyes,
      selection.avatarExpression,
      selection.avatarHat,
      selection.avatarOutfit,
      selection.avatarAccessory,
    ];
    return ids
      .map((id) => itemById.get(id))
      .filter((item): item is CosmeticItem => Boolean(item && !isItemOwned(item)));
  }, [selection, itemById, isItemOwned]);

  const selectSpecies = useCallback(
    (item: CosmeticItem) => {
      setHintText(null);
      setSelectPopKey((k) => k + 1);
      setSelection((prev) => {
        const nextColor =
          item.id === 'species_classic' && !userPickedColor
            ? 'color_classic_purple'
            : prev.avatarColor === 'color_classic_purple' &&
                item.id !== 'species_classic' &&
                !userPickedColor
              ? 'color_sky'
              : prev.avatarColor;
        return {
          ...prev,
          avatarSpecies: item.id,
          avatarColor: nextColor,
        };
      });
    },
    [userPickedColor],
  );

  const stepSpecies = useCallback(
    (delta: 1 | -1) => {
      if (speciesList.length === 0) return;
      const nextIdx = (selectedIndex + delta + speciesList.length) % speciesList.length;
      const target = speciesList[nextIdx];
      if (target) selectSpecies(target);
    },
    [selectedIndex, speciesList, selectSpecies],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSpecies(-1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSpecies(1);
      } else if (e.key === 'Escape' && mode === 'edit' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepSpecies, mode, onClose]);

  const selectSlotItem = (item: CosmeticItem) => {
    setHintText(null);
    if (item.slot === 'color') setUserPickedColor(true);
    setSelectPopKey((k) => k + 1);
    setSelection((prev) => {
      switch (item.slot) {
        case 'color':
          return { ...prev, avatarColor: item.id };
        case 'eyeColor':
          return { ...prev, avatarEyeColor: item.id };
        case 'eyes':
          return { ...prev, avatarEyes: item.id };
        case 'expression':
          return { ...prev, avatarExpression: item.id };
        case 'hat':
          return { ...prev, avatarHat: item.id };
        case 'outfit':
          return { ...prev, avatarOutfit: item.id };
        case 'accessory':
          return { ...prev, avatarAccessory: item.id };
        default:
          return prev;
      }
    });
  };

  const currentIdForSlot = (slot: Exclude<AvatarSlot, 'species'>): string => {
    switch (slot) {
      case 'color':
        return selection.avatarColor;
      case 'eyeColor':
        return selection.avatarEyeColor;
      case 'eyes':
        return selection.avatarEyes;
      case 'expression':
        return selection.avatarExpression;
      case 'hat':
        return selection.avatarHat;
      case 'outfit':
        return selection.avatarOutfit;
      case 'accessory':
        return selection.avatarAccessory;
      default:
        return '';
    }
  };

  const handleRandomize = () => {
    const pickOwned = (slot: AvatarSlot) => {
      const pool = COSMETIC_ITEMS.filter((i) => i.slot === slot && isItemOwned(i));
      return pool[Math.floor(Math.random() * pool.length)]?.id;
    };
    setHintText(null);
    setUserPickedColor(true);
    setSelectPopKey((k) => k + 1);
    setSelection((prev) => ({
      avatarSpecies: pickOwned('species') || prev.avatarSpecies,
      avatarColor: pickOwned('color') || prev.avatarColor,
      avatarEyeColor: pickOwned('eyeColor') || prev.avatarEyeColor,
      avatarEyes: pickOwned('eyes') || prev.avatarEyes,
      avatarExpression: pickOwned('expression') || prev.avatarExpression,
      avatarHat: pickOwned('hat') || prev.avatarHat,
      avatarOutfit: pickOwned('outfit') || prev.avatarOutfit,
      avatarAccessory: pickOwned('accessory') || prev.avatarAccessory,
    }));
  };

  const handleBuy = async (item: CosmeticItem) => {
    setBusyBuyId(item.id);
    setHintText(null);
    try {
      await onBuyCosmetic(item.id);
      if (item.slot === 'species') {
        selectSpecies(item);
      } else {
        selectSlotItem(item);
      }
    } finally {
      setBusyBuyId(null);
    }
  };

  const handleConfirm = async () => {
    if (lockedSelectedItems.length > 0) {
      setHintText(
        `יש פריט שטרם נרכש (${lockedSelectedItems.map((i) => i.name).join(' · ')}). רכוש אותו או בחר מפלצת פתוחה.`,
      );
      return;
    }
    const cleanPatch: AvatarSelectionPatch = {
      ...selection,
      avatarHat: itemById.has(selection.avatarHat) ? selection.avatarHat : 'hat_none',
      avatarOutfit: itemById.has(selection.avatarOutfit) ? selection.avatarOutfit : 'outfit_none',
      avatarAccessory: itemById.has(selection.avatarAccessory) ? selection.avatarAccessory : 'acc_none',
    };
    setSaving(true);
    setHintText(null);
    setSelectPopKey((k) => k + 1);
    try {
      await onSaveCharacter(cleanPatch);
    } finally {
      setSaving(false);
    }
  };

  const selectedIsLocked = Boolean(selectedSpeciesMeta && !isItemOwned(selectedSpeciesMeta));
  const idleClass =
    !prefersReducedMotion && animMode === 'idle'
      ? (selectedSpeciesMeta && SPECIES_IDLE_CLASSES[selectedSpeciesMeta.id]) || 'gz-idle-cozy'
      : '';
  const isColorSwatchTab = activeTab === 'color' || activeTab === 'eyeColor';

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="בחירת המפלצת שלך ב-GAMEZONE"
      className="gz-cp-backdrop fixed inset-0 z-[60] h-full w-full overflow-y-auto flex items-center justify-center p-2.5 sm:p-4 lg:p-6 select-none"
    >
      {/* 1. Softly Framed Illustrated GAMEZONE Winter Town Backdrop */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {!bgFailed && (
          <img
            src={WORLD_BG_URL}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="w-full h-full object-cover object-center scale-[1.03] opacity-40"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 38%, rgba(4,132,216,0.68) 0%, rgba(2,88,166,0.84) 56%, rgba(1,44,98,0.95) 100%)',
          }}
        />
        {!prefersReducedMotion &&
          SNOWFLAKES.map((sf, idx) => (
            <span
              key={`cs_snow_${idx}`}
              className="gz-entry-snow absolute -top-4 rounded-full bg-white/85"
              style={{
                left: sf.left,
                width: sf.size,
                height: sf.size,
                animationDuration: sf.dur,
                animationDelay: sf.delay,
              }}
            />
          ))}
      </div>

      {/* 2. CLASSIC CLUB PENGUIN–STYLE CENTERED SELECTION WINDOW */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[960px] max-h-[calc(100dvh-20px)] sm:max-h-[calc(100dvh-32px)] rounded-[22px] border-[4px] border-[#61CBFF] outline outline-[3px] outline-[#043266] bg-[#EDF7FF] shadow-[0_24px_60px_rgba(0,18,52,0.62)] flex flex-col overflow-hidden my-auto"
      >
        {/* CLASSIC GLOSSY BLUE TITLE BAR */}
        <header className="shrink-0 bg-gradient-to-b from-[#25ADFA] via-[#0B82DB] to-[#0464B5] border-b-[3px] border-[#043266] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.42)]">
          <div className="min-w-0">
            <h1
              className="font-display text-[22px] sm:text-[27px] font-black leading-tight tracking-tight"
              style={{ textShadow: '0 2px 0 rgba(4,42,92,0.65)' }}
            >
              בחר את המפלצת שלך!
            </h1>
            <p className="text-[11px] sm:text-xs font-bold text-[#D9F2FF] leading-snug truncate">
              לחץ על אחת המפלצות כדי לראות אותה בגדול ולהתאים את המראה שלה
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="flex items-center gap-1.5 rounded-xl bg-[#044787]/80 border-2 border-[#7ED5FF]/60 px-3 py-1.5 text-white text-xs sm:text-sm font-black shadow-inner"
              title="יתרת מטבעות"
            >
              <GameCoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="font-num tabular-nums">{user.coins.toLocaleString('he-IL')}</span>
            </div>

            {mode === 'edit' && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="סגור"
                className="gz-cp-rules-x w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-transform"
              >
                <X className="w-5 h-5" strokeWidth={3} />
              </button>
            )}
          </div>
        </header>

        {/* MAIN 2-COLUMN BODY: BIG LIVE PREVIEW + CLEAN SELECTION GRID */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(285px,360px)_1fr] bg-[linear-gradient(180deg,#F5FBFF_0%,#DFEFFC_100%)]">
          {/* COLUMN 1 (Right in RTL): LARGE CLASSIC SNOWY PREVIEW STAGE */}
          <section
            aria-label="תצוגה מקדימה של המפלצת שנבחרה"
            className="flex flex-col items-center justify-between gap-2 p-4 sm:p-5 border-b-2 md:border-b-0 md:border-l-2 border-[#B3D8F5] bg-[linear-gradient(180deg,#E8F6FF_0%,#CFEAFF_100%)]"
          >
            {/* Monster Name Banner */}
            <div className="w-full text-center">
              <h2 className="font-display text-[22px] sm:text-[26px] font-black text-[#073E7A] leading-tight">
                {selectedSpeciesMeta?.name}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#2D5F91]">
                <span>
                  {selectedSpeciesMeta ? COSMETIC_RARITY_META[selectedSpeciesMeta.rarity].label : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span className={selectedIsLocked ? 'text-[#B45309]' : 'text-[#047857]'}>
                  {selectedIsLocked
                    ? `${selectedSpeciesMeta?.priceCoins} מטבעות`
                    : 'זמינה לבחירה'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-num tabular-nums">
                  {selectedIndex + 1}/{speciesList.length}
                </span>
              </div>
            </div>

            {/* Bright Classic Circular Snow Stage + Arrows + Live Monster */}
            <div className="relative w-full flex-1 min-h-[215px] sm:min-h-[250px] flex items-center justify-center">
              <button
                type="button"
                onClick={() => stepSpecies(-1)}
                aria-label="המפלצת הקודמת"
                className="relative z-20 w-10 h-10 rounded-full bg-white hover:bg-[#E0F2FE] border-2 border-[#0D6AB8] text-[#07478A] flex items-center justify-center shadow-[0_3px_0_rgba(7,71,138,0.28)] active:translate-y-0.5 cursor-pointer transition shrink-0"
              >
                <ChevronRight className="w-6 h-6" strokeWidth={2.8} />
              </button>

              <div className="relative flex-1 h-full flex items-end justify-center pb-4">
                {/* Soft snowy circular highlight pad */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 bottom-2 -translate-x-1/2 w-[190px] sm:w-[220px] h-[54px] rounded-[50%] border-2 border-[#7EC5F7] bg-[radial-gradient(ellipse_at_center,#FFFFFF_0%,#D2ECFF_66%,#99D1F9_100%)] shadow-[inset_0_2px_8px_rgba(255,255,255,0.9),0_6px_14px_rgba(8,66,128,0.18)]"
                />

                {/* One-shot cheerful selection burst ring */}
                {!prefersReducedMotion && selectPopKey > 0 && (
                  <span
                    key={`cp_burst_${selectPopKey}`}
                    aria-hidden="true"
                    className="gz-lab-burst pointer-events-none absolute left-1/2 bottom-3 w-[184px] sm:w-[214px] h-[52px] rounded-[50%] border-[3px] border-[#FACC15]"
                  />
                )}

                {/* Ground contact shadow */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 bottom-3.5 -translate-x-1/2 w-[126px] h-[20px] rounded-[50%] bg-[#134272]/28 blur-[5px]"
                />

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${selection.avatarSpecies}-${selection.avatarColor}`}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.84, y: 12 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.9, y: 6 }
                    }
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="relative z-10 flex items-end justify-center"
                  >
                    <div
                      className={`${idleClass} origin-bottom scale-[1.12] sm:scale-[1.28] drop-shadow-[0_10px_14px_rgba(8,52,102,0.28)]`}
                    >
                      <WorldAvatar
                        username={user.username}
                        level={user.level}
                        avatarSpecies={selection.avatarSpecies}
                        avatarColor={selection.avatarColor}
                        avatarEyeColor={selection.avatarEyeColor}
                        avatarEyes={selection.avatarEyes}
                        avatarExpression={selection.avatarExpression}
                        avatarHat={selection.avatarHat}
                        avatarOutfit={selection.avatarOutfit}
                        avatarAccessory={selection.avatarAccessory}
                        facing={facing}
                        walking={animMode === 'walk'}
                        skating={animMode === 'skate'}
                        isSelf
                        size="xl"
                        showLabel={false}
                      />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={() => stepSpecies(1)}
                aria-label="המפלצת הבאה"
                className="relative z-20 w-10 h-10 rounded-full bg-white hover:bg-[#E0F2FE] border-2 border-[#0D6AB8] text-[#07478A] flex items-center justify-center shadow-[0_3px_0_rgba(7,71,138,0.28)] active:translate-y-0.5 cursor-pointer transition shrink-0"
              >
                <ChevronLeft className="w-6 h-6" strokeWidth={2.8} />
              </button>
            </div>

            {/* Short playful tagline */}
            {selectedSpeciesDescription && (
              <p className="text-[11px] sm:text-xs font-semibold text-[#1E4F80] text-center leading-snug line-clamp-2 max-w-[300px]">
                {selectedSpeciesDescription}
              </p>
            )}

            {/* Simple Playful Pose Controls */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
              <div className="inline-flex items-center p-0.5 rounded-xl bg-white/85 border-2 border-[#94C9F2]">
                {[
                  { id: 'idle' as const, label: 'עמידה' },
                  { id: 'walk' as const, label: 'הליכה' },
                  { id: 'skate' as const, label: 'החלקה' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAnimMode(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-colors whitespace-nowrap ${
                      animMode === m.id
                        ? 'bg-[#0C82DB] text-white'
                        : 'text-[#1E4F80] hover:bg-[#E0F2FE]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFacing((prev) => (prev === 'right' ? 'left' : 'right'))}
                title="הפוך כיוון"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-white border-2 border-[#94C9F2] text-[11px] font-black text-[#124B84] cursor-pointer whitespace-nowrap"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 text-[#0C82DB]" aria-hidden="true" />
                הפוך
              </button>

              <button
                type="button"
                onClick={handleRandomize}
                title="בחר מראה אקראי"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-white border-2 border-[#94C9F2] text-[11px] font-black text-[#124B84] cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#0C82DB]" aria-hidden="true" />
                אקראי
              </button>
            </div>
          </section>

          {/* COLUMN 2 (Left in RTL): ORGANIZED CLASSIC MONSTER GRID & COLOR SWATCHES */}
          <section className="flex flex-col min-h-0 p-3.5 sm:p-5 gap-3">
            {/* Simple 2-Tab Classic Selector ("מפלצות" | "צבע ועיצוב") */}
            <div
              role="tablist"
              aria-label="אזור בחירה"
              className="shrink-0 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#CBE5FA] border-2 border-[#86C2F0]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={panelView === 'monsters'}
                onClick={() => setPanelView('monsters')}
                className={`min-h-[40px] rounded-xl text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  panelView === 'monsters'
                    ? 'bg-gradient-to-b from-[#2AB2FF] to-[#0874CB] text-white border-2 border-[#053E78] shadow-[0_2px_0_rgba(5,62,120,0.5)]'
                    : 'text-[#124A82] hover:bg-white/50'
                }`}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>מפלצות ({speciesList.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={panelView === 'customize'}
                onClick={() => setPanelView('customize')}
                className={`min-h-[40px] rounded-xl text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  panelView === 'customize'
                    ? 'bg-gradient-to-b from-[#2AB2FF] to-[#0874CB] text-white border-2 border-[#053E78] shadow-[0_2px_0_rgba(5,62,120,0.5)]'
                    : 'text-[#124A82] hover:bg-white/50'
                }`}
              >
                <Palette className="w-4 h-4" aria-hidden="true" />
                <span>צבע ועיצוב</span>
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {panelView === 'monsters' ? (
                /* ALL EXISTING MONSTERS IN A CLEAR, CLASSIC SELECTION GRID */
                <motion.div
                  key="grid_monsters"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 pr-0.5 pb-1 content-start"
                  aria-label="כל המפלצות הזמינות במשחק"
                >
                  {speciesList.map((item) => {
                    const selected = selection.avatarSpecies === item.id;
                    const owned = isItemOwned(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectSpecies(item)}
                        aria-pressed={selected}
                        className={`group relative rounded-2xl p-2 sm:p-2.5 flex flex-col items-center gap-1.5 cursor-pointer transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0EA5E9]/50 ${
                          selected
                            ? 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF08A] border-[3px] border-[#D97706] shadow-[0_5px_0_#B45309,0_10px_20px_rgba(217,119,6,0.28)] -translate-y-0.5'
                            : 'bg-white hover:bg-[#F0F9FF] border-[2.5px] border-[#8EC6F2] hover:border-[#0B74CC] shadow-[0_3px_0_rgba(11,116,204,0.16)] hover:-translate-y-0.5'
                        }`}
                      >
                        <div
                          className={`w-full h-[84px] sm:h-[94px] rounded-xl flex items-end justify-center overflow-hidden pb-1 transition-colors ${
                            selected
                              ? 'bg-[radial-gradient(ellipse_at_50%_72%,#FFFFFF_0%,#FDE68A_92%)]'
                              : 'bg-[radial-gradient(ellipse_at_50%_72%,#FFFFFF_0%,#D6EEFF_94%)]'
                          }`}
                        >
                          <div className="origin-bottom scale-[0.95] sm:scale-[1.02] group-hover:scale-[1.08] transition-transform duration-150 pointer-events-none">
                            <WorldAvatar
                              username=""
                              level={1}
                              avatarSpecies={item.id}
                              avatarColor={defaultColorForSpecies(item.id)}
                              avatarEyeColor="eyecolor_ink"
                              avatarEyes="eyes_happy"
                              avatarExpression="expr_smile"
                              avatarHat="hat_none"
                              avatarOutfit="outfit_none"
                              avatarAccessory="acc_none"
                              size="sm"
                              showLabel={false}
                            />
                          </div>
                        </div>

                        <span className="w-full text-xs sm:text-[13px] font-black text-[#073A72] text-center truncate leading-tight">
                          {item.name}
                        </span>

                        {selected && owned && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-[#22C55E] border-2 border-[#0B4F24] text-white flex items-center justify-center shadow"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3.5]" />
                          </span>
                        )}

                        {!owned && (
                          <span
                            className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-lg bg-[#FFFBEB] border border-[#D97706] px-1.5 py-0.5 text-[10px] font-black text-[#92400E] font-num shadow-sm"
                            title={`נעולה · ${item.priceCoins} מטבעות`}
                          >
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            {item.priceCoins}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              ) : (
                /* CLASSIC CLUB PENGUIN–STYLE COLOR SWATCHES & CUSTOMIZATION PANEL */
                <motion.div
                  key="grid_customize"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="flex-1 min-h-0 flex flex-col gap-2.5"
                >
                  {/* Sub-category buttons */}
                  <div className="shrink-0 flex flex-wrap gap-1.5">
                    {CUSTOMIZATION_TABS.filter((t) =>
                      COSMETIC_ITEMS.some((i) => i.slot === t.id),
                    ).map((t) => {
                      const Icon = t.icon;
                      const active = activeTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTab(t.id)}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-black cursor-pointer transition-colors whitespace-nowrap border-2 ${
                            active
                              ? 'bg-[#0C82DB] text-white border-[#053E78]'
                              : 'bg-white text-[#154A80] border-[#96CCF5] hover:bg-[#E0F2FE]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Classic circular swatches for Color / Eye Color, neat cards for clothes/eyes/expressions */}
                  <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 pb-1 content-start">
                    {isColorSwatchTab ? (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 pt-1">
                        {tabItems.map((item) => {
                          const owned = isItemOwned(item);
                          const active = currentIdForSlot(activeTab) === item.id;
                          const canAfford = user.coins >= item.priceCoins;
                          const busy = busyBuyId === item.id;
                          return (
                            <div key={item.id} className="flex flex-col items-center gap-1">
                              <button
                                type="button"
                                onClick={() => selectSlotItem(item)}
                                title={item.name}
                                className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full cursor-pointer transition-transform duration-150 flex items-center justify-center ${
                                  active
                                    ? 'scale-110 border-[4px] border-[#043266] ring-4 ring-[#FACC15] shadow-lg'
                                    : 'border-[3px] border-[#0E4B8A]/70 hover:scale-106 shadow-md'
                                }`}
                                style={{
                                  background: item.swatch
                                    ? `radial-gradient(circle at 35% 28%, rgba(255,255,255,0.65) 0%, ${item.swatch} 40%, ${item.secondary || item.swatch} 100%)`
                                    : '#64748B',
                                }}
                              >
                                {active && (
                                  <Check className="w-6 h-6 text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] stroke-[3.5]" />
                                )}
                                {!owned && (
                                  <span className="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-[#FFFBEB] border border-[#D97706] flex items-center justify-center text-[#92400E]">
                                    <Lock className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </button>
                              <span className="text-[11px] font-bold text-[#0B396B] text-center leading-tight line-clamp-1">
                                {item.name}
                              </span>
                              {!owned && (
                                <button
                                  type="button"
                                  disabled={busy || !canAfford}
                                  onClick={() => void handleBuy(item)}
                                  className="inline-flex items-center gap-0.5 rounded-md bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-50 border border-[#92400E] px-2 py-0.5 text-[10px] font-black text-[#451A03] cursor-pointer"
                                >
                                  <GameCoinIcon className="w-3 h-3" />
                                  <span className="font-num">{busy ? '...' : item.priceCoins}</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {tabItems.map((item) => {
                          const owned = isItemOwned(item);
                          const active = currentIdForSlot(activeTab) === item.id;
                          const canAfford = user.coins >= item.priceCoins;
                          const busy = busyBuyId === item.id;
                          return (
                            <div
                              key={item.id}
                              className={`rounded-2xl border-2 p-2 flex flex-col items-center gap-1.5 transition-colors ${
                                active
                                  ? 'bg-[#FEF9C3] border-[#D97706]'
                                  : 'bg-white border-[#96CCF5] hover:border-[#0B74CC]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => selectSlotItem(item)}
                                className="w-full flex flex-col items-center gap-1 cursor-pointer"
                              >
                                <div className="w-16 h-16 rounded-xl bg-[radial-gradient(ellipse_at_50%_70%,#FFFFFF_0%,#D9F0FF_95%)] border border-[#B2DAF8] flex items-center justify-center overflow-hidden">
                                  <WorldAvatar
                                    username=""
                                    level={1}
                                    size="xs"
                                    showLabel={false}
                                    avatarSpecies={selection.avatarSpecies}
                                    avatarColor={selection.avatarColor}
                                    avatarEyeColor={selection.avatarEyeColor}
                                    avatarEyes={activeTab === 'eyes' ? item.id : selection.avatarEyes}
                                    avatarExpression={
                                      activeTab === 'expression' ? item.id : selection.avatarExpression
                                    }
                                    avatarHat={activeTab === 'hat' ? item.id : 'hat_none'}
                                    avatarOutfit={activeTab === 'outfit' ? item.id : 'outfit_none'}
                                    avatarAccessory={
                                      activeTab === 'accessory' ? item.id : 'acc_none'
                                    }
                                  />
                                </div>
                                <span className="text-[11px] font-black text-[#0B396B] text-center leading-tight line-clamp-1">
                                  {item.name}
                                </span>
                              </button>

                              {owned ? (
                                <span className={`text-[10px] font-black ${active ? 'text-[#B45309]' : 'text-[#059669]'}`}>
                                  {active ? 'נבחר' : 'זמין'}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy || !canAfford}
                                  onClick={() => void handleBuy(item)}
                                  className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-50 border border-[#92400E] py-1 text-[10px] font-black text-[#451A03] cursor-pointer"
                                >
                                  <GameCoinIcon className="w-3.5 h-3.5" />
                                  <span className="font-num">{busy ? 'קונה...' : item.priceCoins}</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        {/* CLASSIC BOTTOM BLUE CONFIRMATION BAR */}
        <footer className="shrink-0 bg-gradient-to-b from-[#0C86E0] to-[#045BA8] border-t-[3px] border-[#043266] px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.28)]">
          {/* Status / Buy Locked Prompt / Error */}
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-center sm:justify-start gap-2">
            {lockedSelectedItems.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs sm:text-[13px] font-bold text-[#FEF08A]">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  פריט נעול: <strong>{lockedSelectedItems[0].name}</strong>
                </span>
                <button
                  type="button"
                  disabled={
                    busyBuyId === lockedSelectedItems[0].id ||
                    user.coins < lockedSelectedItems[0].priceCoins
                  }
                  onClick={() => void handleBuy(lockedSelectedItems[0])}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFE047] hover:bg-[#FFD000] disabled:opacity-50 border-2 border-[#78350F] px-2.5 py-1 text-xs font-black text-[#3B1900] cursor-pointer whitespace-nowrap shadow"
                >
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span className="font-num tabular-nums">
                    {busyBuyId === lockedSelectedItems[0].id
                      ? 'רוכש...'
                      : `רכוש ב-${lockedSelectedItems[0].priceCoins}`}
                  </span>
                </button>
              </div>
            ) : hintText ? (
              <div
                role="alert"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEE2E2] border border-[#B91C1C] px-3 py-1 text-xs font-bold text-[#7F1D1D]"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{hintText}</span>
              </div>
            ) : (
              <p className="text-xs sm:text-[13px] font-bold text-[#DDF3FF] text-center sm:text-right">
                תוכל להחליף את הדמות והלבוש שלך גם בהמשך בתוך המשחק.
              </p>
            )}
          </div>

          {/* Primary Action Buttons */}
          <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-center">
            {mode === 'edit' && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="gz-cp-gloss-btn h-[48px] sm:h-[52px] px-5 rounded-2xl font-display text-[17px] font-bold cursor-pointer whitespace-nowrap"
              >
                <span className="relative z-10">ביטול</span>
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              className="gz-cp-gloss-btn gz-cp-gloss-btn-green flex-1 sm:flex-initial min-w-[200px] sm:min-w-[228px] h-[48px] sm:h-[52px] px-7 rounded-2xl font-display text-[19px] sm:text-[21px] font-black disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <span className="relative z-10 inline-flex items-center gap-2">
                <Check className="w-5 h-5 stroke-[3]" aria-hidden="true" />
                <span>
                  {saving
                    ? 'שומר...'
                    : mode === 'edit'
                      ? 'שמור שינויים'
                      : 'המשך למשחק!'}
                </span>
              </span>
            </button>
          </div>
        </footer>
      </motion.div>
    </div>
  );
}
