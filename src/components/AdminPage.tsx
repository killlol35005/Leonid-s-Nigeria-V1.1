import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { GameCoinIcon } from './GameCoinIcon';
import {
  AlertTriangle,
  Archive,
  Download,
  FolderCog,
  FolderInput,
  GitBranch,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  LogOut,
  PackageOpen,
  PawPrint,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Shield,
  Shirt,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  applyPermanentDeleteToSnapshot,
  applyRestoreToSnapshot,
  computeBulkPrice,
  type BulkPriceMode,
} from '../lib/adminBulkActions';
import { AdminArchivePanel } from './AdminArchivePanel';
import { AdminCatalogEditor } from './AdminCatalogEditor';
import { AdminChangeTrackerPanel } from './AdminChangeTrackerPanel';
import { AdminImageUpload } from './AdminImageUpload';
import { AdminItemManager } from './AdminItemManager';
import { AdminPetManager } from './AdminPetManager';
import { AdminPlayersPanel } from './AdminPlayersPanel';
import { AdminCategoryManagerPanel } from './admin/AdminCategoryManagerPanel';
import { useItemCategories } from '../lib/itemCategoriesStore';
import {
  getDefaultSlotForTab,
  inferParentTabForSlot,
  itemEffectiveCategoryId,
} from '../lib/wardrobeTabs';
import { CardVisual } from './CardVisual';
import { ClothingEditorPanel } from './ClothingEditorPanel';
import { ExactCardBack } from './storybookTheme';
import {
  BulkActionBar,
  BulkCategoryModal,
  BulkDeleteConfirmModal,
  BulkPaginationBar,
  BulkPriceModal,
  BulkSelectToggleButton,
  BulkSelectionCheckbox,
} from './admin/AdminBulkUI';
import {
  AdminDraftProvider,
  useAdminDraft,
  type DraftAdminCard,
} from './admin/AdminDraftContext';
import {
  ELEMENT_LABELS,
  RARITY_LABELS,
  type CardElement,
  type CatalogCard,
  type CatalogPack,
  type CatalogPet,
  type FullGameState,
  type Rarity,
  type UserPrivate,
} from '../types';

export type AdminExitHandler = (onConfirmedExit: () => void) => void;

interface AdminPageProps {
  cards: CatalogCard[];
  packs: CatalogPack[];
  isAdmin: boolean;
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
  onStateUpdated: (state: FullGameState) => void;
  onCatalogUpdated: (catalog: { cards: CatalogCard[]; packs: CatalogPack[]; pets?: CatalogPet[] }) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterExitHandler?: (handler: AdminExitHandler | null) => void;
  onRequestClose?: () => void;
}

type AdminTab = 'packs' | 'cards' | 'pets' | 'items' | 'categories' | 'clothing' | 'catalogEditor' | 'archive' | 'users' | 'sync';

type DeleteTarget =
  | { kind: 'pack'; item: CatalogPack }
  | { kind: 'card'; item: DraftAdminCard };

const PACK_TIER_OPTIONS: Array<{ id: CatalogPack['tier']; label: string }> = [
  { id: 'basic', label: 'בסיסי' },
  { id: 'rare', label: 'נדיר' },
  { id: 'epic', label: 'אפי' },
  { id: 'legendary', label: 'אגדי' },
  { id: 'custom', label: 'מותאם' },
];

const CARD_RARITY_OPTIONS: Array<{ id: Rarity; label: string }> = (
  Object.keys(RARITY_LABELS) as Rarity[]
).map((r) => ({ id: r, label: RARITY_LABELS[r] }));

const CARD_JITSU_POWER_MIN = 2;
const CARD_JITSU_POWER_MAX = 12;
const CARD_JITSU_POWER_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const CARD_JITSU_ELEMENT_META: Record<CardElement, { label: string; optionLabel: string; emoji: string; badgeClass: string }> = {
  fire: {
    label: 'אש (Fire)',
    optionLabel: '🔥 אש (Fire)',
    emoji: '🔥',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  },
  water: {
    label: 'מים (Water)',
    optionLabel: '💧 מים (Water)',
    emoji: '💧',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  },
  snow: {
    label: 'שלג (Snow)',
    optionLabel: '❄️ שלג (Snow)',
    emoji: '❄️',
    badgeClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-300/35',
  },
};

function isValidCardJitsuPower(val: number): boolean {
  return Number.isInteger(val) && val >= CARD_JITSU_POWER_MIN && val <= CARD_JITSU_POWER_MAX;
}

const PACKS_PAGE_SIZE = 12;
const CARDS_PAGE_SIZE = 15;

export function AdminPage({
  isAdmin,
  playerAvatar,
  onStateUpdated,
  onCatalogUpdated,
  onToast,
  onDirtyChange,
  onRegisterExitHandler,
  onRequestClose,
}: AdminPageProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (isAdmin) return;
    void api
      .adminStatus()
      .then((res) => setConfigured(res.configured))
      .catch(() => setConfigured(true));
  }, [isAdmin]);

  const handleAdminAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = configured
        ? await api.adminUnlock(passcode)
        : await api.adminSetup(passcode);
      onStateUpdated(res.state);
      setPasscode('');
      onToast('success', configured ? 'גישת המנהל הופעלה בהצלחה!' : 'סיסמת המנהל הוגדרה וגישת הניהול הופעלה.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה באימות מנהל.');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="gz-admin-shell max-w-md mx-auto py-10 px-2">
        <form
          onSubmit={handleAdminAuth}
          className="rounded-3xl gz-surface border-[3px] border-amber-300/55 p-7 sm:p-8 space-y-5 gz-admin-panel-enter"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 border-[3px] border-amber-900 shadow-[0_5px_0_#78350f,0_10px_22px_rgba(245,158,11,0.35)] flex items-center justify-center">
              <KeyRound className="w-8 h-8 text-amber-950" aria-hidden="true" />
            </div>
            <h1 className="text-white font-display text-2xl sm:text-3xl tracking-tight">
              {configured === false ? 'הגדרת חדר הבקרה' : 'כניסה לחדר הבקרה'}
            </h1>
            <p className="text-sm text-sky-100/85 leading-relaxed">
              {configured === false
                ? 'בחר קוד מנהל מאובטח (לפחות 6 תווים). הקוד יוצפן בשרת וישמש לפתיחת חדר הבקרה של GAMEZONE.'
                : 'הזן את קוד המנהל שהוגדר כדי לנהל קלפים, חבילות, פריטים, קטגוריות ושחקנים.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="gz-admin-passcode" className="block text-xs font-extrabold text-sky-100">
              קוד מנהל
            </label>
            <input
              id="gz-admin-passcode"
              type="password"
              dir="ltr"
              required
              minLength={6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••••"
              className="gz-input w-full min-h-[48px] px-4 py-3 font-num text-left text-base"
            />
          </div>
          <button
            type="submit"
            disabled={authBusy || configured === null}
            className="gz-btn-gold w-full min-h-[48px] py-3 text-sm sm:text-base cursor-pointer disabled:opacity-55"
          >
            {authBusy ? 'מאמת...' : configured === false ? 'שמור והפעל ניהול' : 'פתח את חדר הבקרה'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <AdminDraftProvider
      onCatalogUpdated={onCatalogUpdated}
      onStateUpdated={onStateUpdated}
      onDirtyChange={onDirtyChange}
    >
      <AdminWorkspace
        playerAvatar={playerAvatar}
        onStateUpdated={onStateUpdated}
        onCatalogUpdated={onCatalogUpdated}
        onToast={onToast}
        onRegisterExitHandler={onRegisterExitHandler}
        onRequestClose={onRequestClose}
      />
    </AdminDraftProvider>
  );
}

interface AdminWorkspaceProps {
  playerAvatar?: AdminPageProps['playerAvatar'];
  onStateUpdated: AdminPageProps['onStateUpdated'];
  onCatalogUpdated: AdminPageProps['onCatalogUpdated'];
  onToast: AdminPageProps['onToast'];
  onRegisterExitHandler?: AdminPageProps['onRegisterExitHandler'];
  onRequestClose?: () => void;
}

function AdminWorkspace({
  playerAvatar,
  onStateUpdated,
  onCatalogUpdated,
  onToast,
  onRegisterExitHandler,
  onRequestClose,
}: AdminWorkspaceProps) {
  const {
    loading,
    loadError,
    committing,
    commitProgress,
    commitError,
    clearCommitError,
    restoredDraftNotice,
    clearRestoredDraftNotice,
    exporting,
    exportError,
    draft,
    canUndo,
    canRedo,
    lastUndoLabel,
    lastRedoLabel,
    historySize,
    futureSize,
    changes,
    isPackDirty,
    isCardDirty,
    reloadBootstrap,
    applyUpdate,
    undo,
    redo,
    discardAll,
    resolveImageUrl,
    commit,
    exportProjectPackage,
    exportDraftBackup,
    importDraftBackup,
  } = useAdminDraft();

  const draftImportInputRef = useRef<HTMLInputElement | null>(null);
  const handleImportDraftFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const info = await importDraftBackup(file);
      onToast(
        'success',
        `הטיוטה שוחזרה בהצלחה (${info.totalChanges} שינויים ממתינים, ${info.imagesCount} תמונות). ניתן לבדוק ולשמור.`,
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'שגיאה בייבוא קובץ הטיוטה.');
    }
  };

  const [tab, setTab] = useState<AdminTab>('packs');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // Unified Exit Confirmation Modal state
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const pendingExitActionRef = useRef<(() => void) | null>(null);

  const openExitDialog = useCallback(
    (onConfirmedExit: () => void) => {
      clearCommitError();
      pendingExitActionRef.current = onConfirmedExit;
      setExitModalOpen(true);
    },
    [clearCommitError],
  );

  useEffect(() => {
    if (!onRegisterExitHandler) return;
    onRegisterExitHandler(openExitDialog);
    return () => onRegisterExitHandler(null);
  }, [onRegisterExitHandler, openExitDialog]);

  // Global keyboard shortcuts: Ctrl+Z / Cmd+Z (Undo) and Ctrl+Y / Ctrl+Shift+Z (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        if (canRedo) redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUndo, canRedo, undo, redo]);

  const handleConfirmSaveAndExit = async () => {
    try {
      const result = await commit();
      const summaryCount = changes.total;
      if (summaryCount > 0) {
        const pendingCount = result.pendingSyncChanges ?? summaryCount;
        onToast(
          'success',
          `נשמרו ${summaryCount} עדכונים (${result.uploadedCount} תמונות בהמתנה) ותועדו ביומן השינויים (${pendingCount} ממתינים לסנכרון לפרויקט). שלח ל־Google AI Studio את הפקודה לסנכרון.`,
        );
      }
      setExitModalOpen(false);
      const exitFn = pendingExitActionRef.current;
      pendingExitActionRef.current = null;
      exitFn?.();
    } catch (err) {
      onToast(
        'error',
        err instanceof Error
          ? err.message
          : 'השמירה נכשלה. הטיוטות שלך שמורות — נסה שוב.',
      );
    }
  };

  const handleCancelExit = () => {
    if (committing) return;
    setExitModalOpen(false);
    pendingExitActionRef.current = null;
    clearCommitError();
  };

  // Card form
  const [cardId, setCardId] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardRarity, setCardRarity] = useState<Rarity>('rare');
  const [cardValue, setCardValue] = useState(200);
  const [cardElement, setCardElement] = useState<CardElement>('fire');
  const [cardPower, setCardPower] = useState<number>(7);
  const [cardLegacyPower, setCardLegacyPower] = useState<number | null>(null);
  const [cardImageUrl, setCardImageUrl] = useState('');
  const [cardActive, setCardActive] = useState(true);
  const [cardDesc, setCardDesc] = useState('');
  const [cardSearch, setCardSearch] = useState('');

  // Pack form
  const [packId, setPackId] = useState('');
  const [packName, setPackName] = useState('');
  const [packDesc, setPackDesc] = useState('');
  const [packTier, setPackTier] = useState<CatalogPack['tier']>('basic');
  const [packPrice, setPackPrice] = useState(450);
  const [packCardCount, setPackCardCount] = useState(3);
  const [packColor, setPackColor] = useState('#3B82F6');
  const [oddsC, setOddsC] = useState(30);
  const [oddsR, setOddsR] = useState(40);
  const [oddsE, setOddsE] = useState(22);
  const [oddsL, setOddsL] = useState(8);
  const [packImageUrl, setPackImageUrl] = useState('');
  const [packTornImageUrl, setPackTornImageUrl] = useState('');
  const [packCardPool, setPackCardPool] = useState<string[]>([]);
  const [packPoolSearch, setPackPoolSearch] = useState('');
  const [packIsSpecial, setPackIsSpecial] = useState(false);
  const [packOriginalPrice, setPackOriginalPrice] = useState<string>('');
  const [packBadgeText, setPackBadgeText] = useState('');
  const [packActive, setPackActive] = useState(true);

  // Bulk selection state — Packs & Cards
  const [packSelectMode, setPackSelectMode] = useState(false);
  const [selectedPackIds, setSelectedPackIds] = useState<Set<string>>(() => new Set());
  const [packPage, setPackPage] = useState(0);
  const [packBulkModal, setPackBulkModal] = useState<null | 'delete' | 'price' | 'category'>(null);

  const [cardSelectMode, setCardSelectMode] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(() => new Set());
  const [cardPage, setCardPage] = useState(0);
  const [cardBulkModal, setCardBulkModal] = useState<null | 'delete' | 'price' | 'category'>(null);

  const cards = draft?.cards || [];
  const packs = draft?.packs || [];

  const filteredPoolCards = useMemo(() => {
    const q = packPoolSearch.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        ELEMENT_LABELS[c.element].toLowerCase().includes(q),
    );
  }, [cards, packPoolSearch]);

  const filteredCardsList = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        RARITY_LABELS[c.rarity].toLowerCase().includes(q),
    );
  }, [cards, cardSearch]);

  // Derived Pack bulk stats & pagination
  const selectedPacks = useMemo(
    () => packs.filter((p) => selectedPackIds.has(p.id)),
    [packs, selectedPackIds],
  );
  const selectedPacksActiveCount = useMemo(
    () => selectedPacks.filter((p) => p.active !== false).length,
    [selectedPacks],
  );
  const selectedPacksArchivedCount = selectedPacks.length - selectedPacksActiveCount;
  const packTotalPages = Math.max(1, Math.ceil(packs.length / PACKS_PAGE_SIZE));
  const safePackPage = Math.min(packPage, packTotalPages - 1);
  const pagedPacks = useMemo(
    () => packs.slice(safePackPage * PACKS_PAGE_SIZE, (safePackPage + 1) * PACKS_PAGE_SIZE),
    [packs, safePackPage],
  );
  const allPackPageSelected =
    pagedPacks.length > 0 && pagedPacks.every((p) => selectedPackIds.has(p.id));
  const allPacksSelected =
    packs.length > 0 && packs.every((p) => selectedPackIds.has(p.id));

  // Derived Card bulk stats & pagination
  const selectedCards = useMemo(
    () => cards.filter((c) => selectedCardIds.has(c.id)),
    [cards, selectedCardIds],
  );
  const selectedCardsActiveCount = useMemo(
    () => selectedCards.filter((c) => c.active !== false).length,
    [selectedCards],
  );
  const selectedCardsArchivedCount = selectedCards.length - selectedCardsActiveCount;
  const selectedCardsOwnedCount = useMemo(
    () => selectedCards.filter((c) => (c.ownerCount || 0) > 0).length,
    [selectedCards],
  );
  const cardTotalPages = Math.max(1, Math.ceil(filteredCardsList.length / CARDS_PAGE_SIZE));
  const safeCardPage = Math.min(cardPage, cardTotalPages - 1);
  const pagedCards = useMemo(
    () =>
      filteredCardsList.slice(
        safeCardPage * CARDS_PAGE_SIZE,
        (safeCardPage + 1) * CARDS_PAGE_SIZE,
      ),
    [filteredCardsList, safeCardPage],
  );
  const filteredCardIdSet = useMemo(
    () => new Set(filteredCardsList.map((c) => c.id)),
    [filteredCardsList],
  );
  const selectedCardsOutsideFilterCount = useMemo(
    () => selectedCards.filter((c) => !filteredCardIdSet.has(c.id)).length,
    [selectedCards, filteredCardIdSet],
  );
  const allCardPageSelected =
    pagedCards.length > 0 && pagedCards.every((c) => selectedCardIds.has(c.id));
  const allFilteredCardsSelected =
    filteredCardsList.length > 0 && filteredCardsList.every((c) => selectedCardIds.has(c.id));

  const resetCardForm = () => {
    setCardId('');
    setCardName('');
    setCardRarity('rare');
    setCardValue(200);
    setCardElement('fire');
    setCardPower(7);
    setCardLegacyPower(null);
    setCardImageUrl('');
    setCardActive(true);
    setCardDesc('');
  };

  const resetPackForm = () => {
    setPackId('');
    setPackName('');
    setPackDesc('');
    setPackTier('basic');
    setPackPrice(450);
    setPackCardCount(3);
    setPackColor('#3B82F6');
    setOddsC(30);
    setOddsR(40);
    setOddsE(22);
    setOddsL(8);
    setPackImageUrl('');
    setPackTornImageUrl('');
    setPackCardPool([]);
    setPackPoolSearch('');
    setPackIsSpecial(false);
    setPackOriginalPrice('');
    setPackBadgeText('');
    setPackActive(true);
  };

  const handleSaveCard = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = cardName.trim().slice(0, 64);
    if (!cleanName) {
      onToast('error', 'יש למלא שם לקלף.');
      return;
    }
    if (!(['fire', 'water', 'snow'] as const).includes(cardElement)) {
      onToast('error', 'יש לבחור יסוד תקין: אש, מים או שלג.');
      return;
    }
    const powerNum = Number(cardPower);
    if (!isValidCardJitsuPower(powerNum)) {
      onToast('error', `חוזק הקלף חייב להיות מספר שלם בין ${CARD_JITSU_POWER_MIN} ל-${CARD_JITSU_POWER_MAX}.`);
      return;
    }
    const cleanId =
      cardId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) ||
      `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const existing = cards.find((c) => c.id === cleanId);
    const nextCard: DraftAdminCard = {
      id: cleanId,
      name: cleanName,
      rarity: cardRarity,
      coinValue: Math.max(1, Math.min(100000, Math.round(Number(cardValue) || 100))),
      element: cardElement,
      power: powerNum,
      imageUrl: cardImageUrl.trim() || undefined,
      active: cardActive,
      description: cardDesc.trim().slice(0, 300),
      ownerCount: existing?.ownerCount || 0,
    };

    applyUpdate(existing ? `עריכת קלף: ${cleanName}` : `הוספת קלף: ${cleanName}`, (prev) => {
      const idx = prev.cards.findIndex((c) => c.id === cleanId);
      const nextList = [...prev.cards];
      if (idx >= 0) nextList[idx] = nextCard;
      else nextList.push(nextCard);
      return { ...prev, cards: nextList };
    });
    onToast('info', existing ? `הקלף "${cleanName}" עודכן בטיוטה.` : `הקלף "${cleanName}" נוסף לטיוטה.`);
    resetCardForm();
  };

  const handleSavePack = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = packName.trim().slice(0, 64);
    const cleanDesc = packDesc.trim().slice(0, 240);
    const oc = Math.round(Number(oddsC) || 0);
    const or = Math.round(Number(oddsR) || 0);
    const oe = Math.round(Number(oddsE) || 0);
    const ol = Math.round(Number(oddsL) || 0);
    if (!cleanName || !cleanDesc) {
      onToast('error', 'יש למלא שם ותיאור לחבילה.');
      return;
    }
    if (oc + or + oe + ol !== 100) {
      onToast('error', `סכום הסיכויים חייב להיות בדיוק 100% (כרגע ${oc + or + oe + ol}%).`);
      return;
    }
    const cleanId =
      packId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) ||
      `pack_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const origNum = packOriginalPrice.trim() ? Number(packOriginalPrice) : null;
    const existing = packs.find((p) => p.id === cleanId);
    const nextPack: CatalogPack = {
      id: cleanId,
      name: cleanName,
      description: cleanDesc,
      tier: packTier,
      price: Math.max(1, Math.min(1_000_000, Math.round(Number(packPrice) || 100))),
      cardCount: Math.max(1, Math.min(10, Math.round(Number(packCardCount) || 3))),
      accentColor: packColor,
      oddsCommon: oc,
      oddsRare: or,
      oddsEpic: oe,
      oddsLegendary: ol,
      imageUrl: packImageUrl.trim() || undefined,
      tornImageUrl: packTornImageUrl.trim() || undefined,
      cardPool: packCardPool,
      isSpecialOffer: packIsSpecial,
      originalPrice: origNum && Number.isFinite(origNum) && origNum > 0 ? Math.round(origNum) : null,
      badgeText: packBadgeText.trim().slice(0, 32),
      active: packActive,
    };

    applyUpdate(existing ? `עריכת חבילה: ${cleanName}` : `הוספת חבילה: ${cleanName}`, (prev) => {
      const idx = prev.packs.findIndex((p) => p.id === cleanId);
      const nextList = [...prev.packs];
      if (idx >= 0) nextList[idx] = nextPack;
      else nextList.push(nextPack);
      return { ...prev, packs: nextList };
    });
    onToast('info', existing ? `החבילה "${cleanName}" עודכנה בטיוטה.` : `החבילה "${cleanName}" נוספה לטיוטה.`);
    resetPackForm();
  };

  const handleConfirmDelete = (mode: 'archive' | 'delete' = 'archive') => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'pack') {
      const target = deleteTarget.item;
      if (mode === 'delete') {
        applyUpdate(`מחיקת חבילה (טיוטה): ${target.name}`, (prev) => ({
          ...prev,
          packs: prev.packs.filter((p) => p.id !== target.id),
        }));
        onToast('info', `החבילה "${target.name}" הוסרה מהטיוטה — ניתן לשחזר עם Ctrl+Z.`);
      } else {
        applyUpdate(`השבתת חבילה (טיוטה): ${target.name}`, (prev) => ({
          ...prev,
          packs: prev.packs.map((p) => (p.id === target.id ? { ...p, active: false, archivedAt: Date.now() } : p)),
        }));
        onToast('info', `החבילה "${target.name}" הושבתה בטיוטה.`);
      }
      if (packId === target.id) resetPackForm();
    } else {
      const target = deleteTarget.item;
      if ((target.ownerCount || 0) > 0) {
        applyUpdate(`השבתת קלף (טיוטה): ${target.name}`, (prev) => ({
          ...prev,
          cards: prev.cards.map((c) => (c.id === target.id ? { ...c, active: false, archivedAt: Date.now() } : c)),
        }));
        onToast('info', `הקלף "${target.name}" הושבת בטיוטה כי ${target.ownerCount} שחקנים מחזיקים בו.`);
      } else {
        applyUpdate(`מחיקת קלף (טיוטה): ${target.name}`, (prev) => ({
          ...prev,
          cards: prev.cards.filter((c) => c.id !== target.id),
          packs: prev.packs.map((p) => ({
            ...p,
            cardPool: (p.cardPool || []).filter((cid) => cid !== target.id),
          })),
        }));
        onToast('info', `הקלף "${target.name}" הוסר מהטיוטה — ניתן לשחזר עם Ctrl+Z.`);
      }
      if (cardId === target.id) resetCardForm();
    }
    setDeleteTarget(null);
  };

  // --- Bulk handlers: Packs ---
  const togglePackSelectMode = () => {
    setPackSelectMode((prev) => {
      if (prev) setSelectedPackIds(new Set());
      return !prev;
    });
  };
  const togglePackSelection = (id: string) => {
    setSelectedPackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const handleToggleSelectPackPage = () => {
    setSelectedPackIds((prev) => {
      const next = new Set(prev);
      if (allPackPageSelected) {
        for (const p of pagedPacks) next.delete(p.id);
      } else {
        for (const p of pagedPacks) next.add(p.id);
      }
      return next;
    });
  };
  const handleToggleSelectAllPacks = () => {
    setSelectedPackIds((prev) => {
      if (allPacksSelected) return new Set();
      const next = new Set(prev);
      for (const p of packs) next.add(p.id);
      return next;
    });
  };
  const handleBulkArchivePacks = () => {
    const targets = selectedPacks.filter((p) => p.active !== false);
    const skipped = selectedPacks.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל החבילות שנבחרו כבר בארכיון.');
      return;
    }
    const idSet = new Set(targets.map((p) => p.id));
    const now = Date.now();
    applyUpdate(`העברה מרובה לארכיון (${targets.length} חבילות)`, (prev) => ({
      ...prev,
      packs: prev.packs.map((p) =>
        idSet.has(p.id) ? { ...p, active: false, archivedAt: now } : p,
      ),
    }));
    onToast(
      'info',
      `${targets.length} חבילות הועברו לארכיון בטיוטה${skipped > 0 ? ` (${skipped} כבר היו בארכיון)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedPackIds(new Set());
  };
  const handleBulkRestorePacks = () => {
    const targets = selectedPacks.filter((p) => p.active === false);
    const skipped = selectedPacks.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל החבילות שנבחרו כבר פעילות בחנות.');
      return;
    }
    applyUpdate(`שחזור מרובה מהארכיון (${targets.length} חבילות)`, (prev) =>
      applyRestoreToSnapshot(
        prev,
        targets.map((p) => ({ type: 'pack', id: p.id })),
      ),
    );
    onToast(
      'info',
      `${targets.length} חבילות שוחזרו בטיוטה${skipped > 0 ? ` (${skipped} כבר היו פעילות)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedPackIds(new Set());
  };
  const handleBulkMovePacksTier = (tier: CatalogPack['tier']) => {
    if (selectedPacks.length === 0) return;
    const idSet = new Set(selectedPacks.map((p) => p.id));
    const label = PACK_TIER_OPTIONS.find((o) => o.id === tier)?.label || tier;
    applyUpdate(`שינוי קטגוריה מרובה (${selectedPacks.length} חבילות → ${label})`, (prev) => ({
      ...prev,
      packs: prev.packs.map((p) => (idSet.has(p.id) ? { ...p, tier } : p)),
    }));
    onToast(
      'info',
      `${selectedPacks.length} חבילות הועברו לדרגת "${label}" בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
    setPackBulkModal(null);
    setSelectedPackIds(new Set());
  };
  const handleBulkPricePacks = (mode: BulkPriceMode, value: number) => {
    if (selectedPacks.length === 0) return;
    const idSet = new Set(selectedPacks.map((p) => p.id));
    applyUpdate(`שינוי מחירים מרובה (${selectedPacks.length} חבילות)`, (prev) => ({
      ...prev,
      packs: prev.packs.map((p) =>
        idSet.has(p.id) ? { ...p, price: computeBulkPrice(p.price, mode, value, 1) } : p,
      ),
    }));
    onToast(
      'info',
      `מחירי ${selectedPacks.length} חבילות עודכנו בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
    setPackBulkModal(null);
    setSelectedPackIds(new Set());
  };
  const handleBulkPermanentDeletePacks = () => {
    if (selectedPacks.length === 0) return;
    const count = selectedPacks.length;
    const idSet = new Set(selectedPacks.map((p) => p.id));
    applyUpdate(`מחיקה מרובה לצמיתות (${count} חבילות)`, (prev) =>
      applyPermanentDeleteToSnapshot(
        prev,
        selectedPacks.map((p) => ({ type: 'pack', id: p.id })),
      ),
    );
    if (packId && idSet.has(packId)) resetPackForm();
    setPackBulkModal(null);
    setSelectedPackIds(new Set());
    onToast(
      'info',
      `${count} חבילות סומנו למחיקה לצמיתות בטיוטה — תבוצע רק באישור היציאה (ניתן לבטל עם Ctrl+Z).`,
    );
  };

  // --- Bulk handlers: Cards ---
  const toggleCardSelectMode = () => {
    setCardSelectMode((prev) => {
      if (prev) setSelectedCardIds(new Set());
      return !prev;
    });
  };
  const toggleCardSelection = (id: string) => {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const handleToggleSelectCardPage = () => {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (allCardPageSelected) {
        for (const c of pagedCards) next.delete(c.id);
      } else {
        for (const c of pagedCards) next.add(c.id);
      }
      return next;
    });
  };
  const handleToggleSelectAllFilteredCards = () => {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (allFilteredCardsSelected) {
        for (const c of filteredCardsList) next.delete(c.id);
      } else {
        for (const c of filteredCardsList) next.add(c.id);
      }
      return next;
    });
  };
  const handleBulkArchiveCards = () => {
    const targets = selectedCards.filter((c) => c.active !== false);
    const skipped = selectedCards.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל הקלפים שנבחרו כבר בארכיון.');
      return;
    }
    const idSet = new Set(targets.map((c) => c.id));
    const now = Date.now();
    applyUpdate(`העברה מרובה לארכיון (${targets.length} קלפים)`, (prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        idSet.has(c.id) ? { ...c, active: false, archivedAt: now } : c,
      ),
    }));
    onToast(
      'info',
      `${targets.length} קלפים הועברו לארכיון בטיוטה${skipped > 0 ? ` (${skipped} כבר היו בארכיון)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedCardIds(new Set());
  };
  const handleBulkRestoreCards = () => {
    const targets = selectedCards.filter((c) => c.active === false);
    const skipped = selectedCards.length - targets.length;
    if (targets.length === 0) {
      onToast('info', 'כל הקלפים שנבחרו כבר פעילים.');
      return;
    }
    applyUpdate(`שחזור מרובה מהארכיון (${targets.length} קלפים)`, (prev) =>
      applyRestoreToSnapshot(
        prev,
        targets.map((c) => ({ type: 'card', id: c.id })),
      ),
    );
    onToast(
      'info',
      `${targets.length} קלפים שוחזרו בטיוטה${skipped > 0 ? ` (${skipped} כבר היו פעילים)` : ''} — ניתן לבטל עם Ctrl+Z.`,
    );
    setSelectedCardIds(new Set());
  };
  const handleBulkMoveCardsRarity = (rarity: Rarity) => {
    if (selectedCards.length === 0) return;
    const idSet = new Set(selectedCards.map((c) => c.id));
    const label = RARITY_LABELS[rarity];
    applyUpdate(`שינוי נדירות מרובה (${selectedCards.length} קלפים → ${label})`, (prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (idSet.has(c.id) ? { ...c, rarity } : c)),
    }));
    onToast(
      'info',
      `${selectedCards.length} קלפים עודכנו לנדירות "${label}" בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
    setCardBulkModal(null);
    setSelectedCardIds(new Set());
  };
  const handleBulkPriceCards = (mode: BulkPriceMode, value: number) => {
    if (selectedCards.length === 0) return;
    const idSet = new Set(selectedCards.map((c) => c.id));
    applyUpdate(`שינוי שווי מרובה (${selectedCards.length} קלפים)`, (prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        idSet.has(c.id)
          ? { ...c, coinValue: computeBulkPrice(c.coinValue, mode, value, 1, 100000) }
          : c,
      ),
    }));
    onToast(
      'info',
      `שווי ${selectedCards.length} קלפים עודכן בטיוטה — ניתן לבטל עם Ctrl+Z.`,
    );
    setCardBulkModal(null);
    setSelectedCardIds(new Set());
  };
  const handleBulkPermanentDeleteCards = () => {
    if (selectedCards.length === 0) return;
    const count = selectedCards.length;
    const idSet = new Set(selectedCards.map((c) => c.id));
    applyUpdate(`מחיקה מרובה לצמיתות (${count} קלפים)`, (prev) =>
      applyPermanentDeleteToSnapshot(
        prev,
        selectedCards.map((c) => ({ type: 'card', id: c.id })),
      ),
    );
    if (cardId && idSet.has(cardId)) resetCardForm();
    setCardBulkModal(null);
    setSelectedCardIds(new Set());
    onToast(
      'info',
      `${count} קלפים סומנו למחיקה לצמיתות בטיוטה — תבוצע רק באישור היציאה (ניתן לבטל עם Ctrl+Z).`,
    );
  };

  const togglePoolCard = (cid: string) => {
    setPackCardPool((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid],
    );
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-7 h-7 text-[#D4A853] animate-spin" aria-hidden="true" />
        <p className="text-sm">טוען את לוח הניהול ומצב הטיוטה...</p>
      </div>
    );
  }

  if (loadError || !draft) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" aria-hidden="true" />
        <p className="text-sm text-rose-200">{loadError || 'לא ניתן לטעון את נתוני לוח הניהול.'}</p>
        <button type="button" onClick={() => void reloadBootstrap()} className="gz-btn-gold px-5 py-2 text-sm">
          נסה שוב
        </button>
      </div>
    );
  }

  const cardPreviewUrl = resolveImageUrl(cardImageUrl);

  return (
    <div className="space-y-5 pb-14">
      <div className="gz-admin-header-banner px-4 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-[3px] border-amber-950 shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_4px_0_#78350f] flex items-center justify-center">
            <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-amber-950 stroke-[2.4]" aria-hidden="true" />
          </div>
          <div className="space-y-0.5 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl text-white tracking-tight leading-tight">
              חדר הבקרה של GAMEZONE
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/85 font-medium">
              מצב טיוטה פעיל — כל השינויים בכל הלשוניות נשמרים יחד רק באישור היציאה.
            </p>
          </div>
        </div>

        {/* Global Persistent Draft Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl bg-[#091632]/85 border-2 border-sky-300/25 p-1 shadow-[inset_0_2px_4px_rgba(2,6,23,0.4)]">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo || committing}
              title={lastUndoLabel ? `בטל: ${lastUndoLabel} (Ctrl+Z)` : 'בטל (Ctrl+Z)'}
              className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>בטל</span>
              {historySize > 0 && <span className="font-num text-[10px] text-sky-200/80">({historySize})</span>}
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo || committing}
              title={lastRedoLabel ? `חזור: ${lastRedoLabel} (Ctrl+Y)` : 'חזור (Ctrl+Y)'}
              className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>חזור</span>
              {futureSize > 0 && <span className="font-num text-[10px] text-sky-200/80">({futureSize})</span>}
            </button>
          </div>

          <input
            ref={draftImportInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportDraftFile(e)}
          />

          {changes.total > 0 && (
            <button
              type="button"
              disabled={committing}
              onClick={() => {
                exportDraftBackup();
                onToast('success', 'הורד קובץ גיבוי מקומי של הטיוטה והתמונות.');
              }}
              title="הורדת קובץ JSON לגיבוי הטיוטה הנוכחית (כולל תמונות שעדיין לא נשמרו)"
              className="gz-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              <span>גיבוי טיוטה</span>
            </button>
          )}

          <button
            type="button"
            disabled={committing}
            onClick={() => draftImportInputRef.current?.click()}
            title="שחזור טיוטה מקובץ גיבוי JSON"
            className="gz-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>ייבוא טיוטה</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void exportProjectPackage()}
            title="הורדת גיבוי ZIP של קבצי הפרויקט (src/data/adminCatalogSnapshot.json + public/images/)"
            className="gz-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            )}
            <span>גיבוי ZIP ל־GitHub</span>
          </button>

          <button
            type="button"
            disabled={committing}
            onClick={() => openExitDialog(() => onRequestClose?.())}
            className="gz-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{changes.total > 0 ? `צא ושמור (${changes.total})` : 'יציאה'}</span>
          </button>
        </div>
      </div>

      {/* Auto-restored Draft Notice */}
      {restoredDraftNotice && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
          <span>{restoredDraftNotice}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearRestoredDraftNotice}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 transition-colors"
            >
              הבנתי
            </button>
            <button
              type="button"
              onClick={discardAll}
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 transition-colors"
            >
              מחק טיוטה
            </button>
          </div>
        </div>
      )}

      {/* Pending Draft Summary Bar */}
      {(changes.total > 0 || exportError) && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-amber-200">
            <span className="font-semibold">
              {changes.total > 0
                ? `${changes.total} שינויי טיוטה ממתינים לשמירה:`
                : ''}
            </span>
            {changes.packs > 0 && <span>חבילות ({changes.packs})</span>}
            {changes.cards > 0 && <span>קלפים ({changes.cards})</span>}
            {changes.pets > 0 && <span>חיות ({changes.pets})</span>}
            {changes.petFriendship > 0 && <span>הגדרות חברות ({changes.petFriendship})</span>}
            {changes.items > 0 && <span>פריטים ({changes.items})</span>}
            {changes.clothing > 0 && <span>לבוש/הרשאות ({changes.clothing})</span>}
            {changes.catalogLayouts > 0 && <span>סידור קטלוגים ({changes.catalogLayouts})</span>}
            {changes.archive > 0 && <span>מחיקה לצמיתות ({changes.archive})</span>}
            {changes.users > 0 && <span>מטבעות ({changes.users})</span>}
            {changes.images > 0 && <span>תמונות חדשות ({changes.images})</span>}
          </div>
          {exportError ? <span className="text-rose-300">{exportError}</span> : null}
        </div>
      )}

      <div
        role="tablist"
        aria-label="אזורי ניהול"
        className="gz-admin-nav-deck p-3 sm:p-3.5 grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_auto_minmax(0,0.95fr)] items-stretch"
      >
        {[
          {
            groupTitle: 'חנות ותוכן',
            accent: 'text-amber-300',
            tabs: [
              { id: 'packs' as AdminTab, label: 'חבילות ומחירים', icon: PackageOpen, count: changes.packs, badgeBg: 'from-amber-300 to-orange-500 border-amber-900 text-amber-950' },
              { id: 'cards' as AdminTab, label: 'קלפים', icon: Layers, count: changes.cards, badgeBg: 'from-sky-300 to-blue-600 border-sky-950 text-white' },
              { id: 'items' as AdminTab, label: 'ניהול פריטים', icon: Sparkles, count: changes.items, badgeBg: 'from-fuchsia-300 to-purple-600 border-purple-950 text-white' },
              { id: 'categories' as AdminTab, label: 'ניהול קטגוריות', icon: FolderCog, count: 0, badgeBg: 'from-yellow-200 to-amber-500 border-amber-950 text-amber-950' },
              { id: 'clothing' as AdminTab, label: 'אורן לה-שיק', icon: Shirt, count: changes.clothing, badgeBg: 'from-pink-300 to-rose-600 border-rose-950 text-white' },
              { id: 'catalogEditor' as AdminTab, label: 'עורך קטלוגים', icon: LayoutGrid, count: changes.catalogLayouts, badgeBg: 'from-cyan-300 to-teal-600 border-teal-950 text-white' },
            ],
          },
          {
            groupTitle: 'יצורים ועולם',
            accent: 'text-emerald-300',
            tabs: [
              { id: 'pets' as AdminTab, label: 'דוגי-סטייל (חיות)', icon: PawPrint, count: changes.pets + changes.petFriendship, badgeBg: 'from-emerald-300 to-green-600 border-emerald-950 text-emerald-950' },
            ],
          },
          {
            groupTitle: 'בקרה ותחזוקה',
            accent: 'text-sky-300',
            tabs: [
              { id: 'users' as AdminTab, label: 'ניהול שחקנים', icon: Users, count: changes.users, badgeBg: 'from-indigo-300 to-indigo-600 border-indigo-950 text-white' },
              { id: 'archive' as AdminTab, label: 'ארכיון', icon: Archive, count: changes.archive, badgeBg: 'from-orange-300 to-amber-600 border-amber-950 text-amber-950' },
              { id: 'sync' as AdminTab, label: 'מעקב וסנכרון', icon: GitBranch, count: 0, badgeBg: 'from-slate-200 to-slate-400 border-slate-800 text-slate-900' },
            ],
          },
        ].map((group) => (
          <div
            key={group.groupTitle}
            className="rounded-2xl bg-[#091632]/70 border-2 border-sky-300/15 p-2 flex flex-col gap-1.5"
          >
            <div className={`px-2 text-[11px] font-extrabold tracking-wide ${group.accent}`}>
              {group.groupTitle}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {group.tabs.map((t) => {
                const Icon = t.icon;
                const isActive = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setTab(t.id)}
                    className={`min-h-[40px] inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer border-2 active:translate-y-0.5 ${
                      isActive
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-amber-900 shadow-[inset_0_2px_0_rgba(255,255,255,0.6),0_3px_0_#78350f]'
                        : 'bg-sky-950/55 text-sky-100/85 border-sky-300/15 hover:border-sky-300/45 hover:bg-sky-900/60 hover:text-white shadow-[0_2px_0_rgba(4,12,30,0.6)]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg bg-gradient-to-b ${t.badgeBg} border flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="whitespace-nowrap">{t.label}</span>
                    {t.count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-num font-black ${
                          isActive
                            ? 'bg-amber-950 text-amber-200'
                            : 'bg-amber-500/25 border border-amber-400/40 text-amber-200'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div key={tab} className="gz-admin-panel-enter">
      {tab === 'packs' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSavePack} className="lg:col-span-5 rounded-2xl gz-surface p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
                {packId ? `עריכת חבילה: ${packName || packId}` : 'הוספה או עדכון חבילה'}
              </h2>
              {packId ? (
                <button
                  type="button"
                  onClick={resetPackForm}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  בטל עריכה
                </button>
              ) : null}
            </div>

            <input
              type="text"
              dir="ltr"
              placeholder="מזהה (אופציונלי לעריכה, למשל pack_basic)"
              value={packId}
              onChange={(e) => setPackId(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-xs font-num text-left"
            />
            <input
              required
              type="text"
              placeholder="שם החבילה"
              value={packName}
              onChange={(e) => setPackName(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              placeholder="תיאור החבילה"
              value={packDesc}
              onChange={(e) => setPackDesc(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-sm"
            />

            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-slate-400 space-y-1">
                <span>מחיר</span>
                <input
                  type="number"
                  min={1}
                  value={packPrice}
                  onChange={(e) => setPackPrice(Number(e.target.value))}
                  className="gz-input w-full px-2.5 py-2 text-xs font-num"
                />
              </label>
              <label className="text-xs text-slate-400 space-y-1">
                <span>קלפים בחבילה</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={packCardCount}
                  onChange={(e) => setPackCardCount(Number(e.target.value))}
                  className="gz-input w-full px-2.5 py-2 text-xs font-num"
                />
              </label>
              <label className="text-xs text-slate-400 space-y-1">
                <span>רמה</span>
                <select
                  value={packTier}
                  onChange={(e) => setPackTier(e.target.value as CatalogPack['tier'])}
                  className="gz-input w-full px-2 py-2 text-xs"
                >
                  {PACK_TIER_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-slate-400 space-y-1">
                <span>צבע הדגשה</span>
                <input
                  type="color"
                  value={packColor}
                  onChange={(e) => setPackColor(e.target.value)}
                  className="w-full h-[36px] rounded-xl bg-[#07090F] border border-white/[0.12] p-0.5 cursor-pointer"
                />
              </label>
              <label className="text-xs text-slate-400 space-y-1">
                <span>מחיר מקורי (למבצע)</span>
                <input
                  type="number"
                  min={0}
                  placeholder="ללא"
                  value={packOriginalPrice}
                  onChange={(e) => setPackOriginalPrice(e.target.value)}
                  className="gz-input w-full px-2.5 py-2 text-xs font-num"
                />
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2 text-xs text-slate-400">
              <label className="space-y-1">
                <span>נפוץ%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={oddsC}
                  onChange={(e) => setOddsC(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1.5 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>נדיר%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={oddsR}
                  onChange={(e) => setOddsR(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1.5 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>אפי%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={oddsE}
                  onChange={(e) => setOddsE(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1.5 text-xs font-num"
                />
              </label>
              <label className="space-y-1">
                <span>אגדי%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={oddsL}
                  onChange={(e) => setOddsL(Number(e.target.value))}
                  className="gz-input w-full px-2 py-1.5 text-xs font-num"
                />
              </label>
            </div>

            <div className="rounded-xl bg-[#07090F]/70 border border-white/[0.08] p-3 space-y-3">
              <div className="text-xs font-semibold text-white">
                תמונות החבילה (טיוטה — יישמרו ביציאה)
              </div>
              <AdminImageUpload
                label="א. תמונת חבילה סגורה (לפני פתיחה — Ctrl+V או העלאה)"
                value={packImageUrl}
                onChange={setPackImageUrl}
                onToast={onToast}
                compact
                category="packs"
                nameHint={packName || packId || 'pack'}
              />
              <AdminImageUpload
                label="ב. תמונת חבילה קרועה / פתוחה (אחרי פתיחה — Ctrl+V או העלאה)"
                value={packTornImageUrl}
                onChange={setPackTornImageUrl}
                onToast={onToast}
                compact
                category="packs"
                nameHint={`${packName || packId || 'pack'}_torn`}
              />
            </div>

            <div className="rounded-xl bg-[#07090F]/70 border border-white/[0.08] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={packIsSpecial}
                    onChange={(e) => setPackIsSpecial(e.target.checked)}
                    className="accent-[#D4A853]"
                  />
                  מבצע מיוחד
                </label>
                <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={packActive}
                    onChange={(e) => setPackActive(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  פעילה בחנות
                </label>
              </div>
              <input
                type="text"
                maxLength={24}
                placeholder="תווית מבצע (למשל: חדש / מומלץ / -30%)"
                value={packBadgeText}
                onChange={(e) => setPackBadgeText(e.target.value)}
                className="gz-input w-full px-3 py-1.5 text-xs"
              />
            </div>

            <div className="rounded-xl bg-[#07090F]/70 border border-white/[0.08] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">תכולת החבילה (מאגר קלפים)</span>
                <span className="text-[11px] text-[#E5C17B] font-num">
                  {packCardPool.length === 0 ? 'כל הקלפים הפעילים' : `${packCardPool.length} נבחרו`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={packPoolSearch}
                  onChange={(e) => setPackPoolSearch(e.target.value)}
                  placeholder="חפש קלף להוספה למאגר..."
                  className="gz-input flex-1 px-2.5 py-1 text-[11px]"
                />
                {packCardPool.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPackCardPool([])}
                    className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    נקה
                  </button>
                ) : null}
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pl-1">
                {filteredPoolCards.map((c) => {
                  const checked = packCardPool.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] cursor-pointer ${
                        checked ? 'bg-[#D4A853]/15 text-white' : 'hover:bg-white/[0.04] text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePoolCard(c.id)}
                          className="accent-[#D4A853]"
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {RARITY_LABELS[c.rarity]}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="gz-btn-gold w-full min-h-[44px] py-2.5 text-sm">
              {packId ? 'עדכן חבילה בטיוטה' : 'הוסף חבילה לטיוטה'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-400 font-num">
                סה״כ {packs.length} חבילות
              </span>
              <BulkSelectToggleButton
                active={packSelectMode}
                selectedCount={selectedPacks.length}
                onToggle={togglePackSelectMode}
              />
            </div>

            {packSelectMode && (
              <BulkActionBar
                selectedCount={selectedPacks.length}
                totalMatchingCount={packs.length}
                pageCount={pagedPacks.length}
                allPageSelected={allPackPageSelected}
                allMatchingSelected={allPacksSelected}
                onSelectPage={handleToggleSelectPackPage}
                onSelectAllMatching={handleToggleSelectAllPacks}
                onClearSelection={() => setSelectedPackIds(new Set())}
                onExitMode={togglePackSelectMode}
              >
                {selectedPacksActiveCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkArchivePacks}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-amber-200 border-amber-400/35 hover:bg-amber-500/10 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>העבר לארכיון ({selectedPacksActiveCount})</span>
                  </button>
                )}
                {selectedPacksArchivedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkRestorePacks}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>שחזר מארכיון ({selectedPacksArchivedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPackBulkModal('category')}
                  className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-sky-200 border-sky-400/35 hover:bg-sky-500/10 cursor-pointer"
                >
                  <FolderInput className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>העבר לקטגוריה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPackBulkModal('price')}
                  className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-[#F4D284] border-[#D4A853]/35 hover:bg-[#D4A853]/10 cursor-pointer"
                >
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span>שנה מחירים</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPackBulkModal('delete')}
                  className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>מחק לצמיתות ({selectedPacks.length})</span>
                </button>
              </BulkActionBar>
            )}

            {pagedPacks.map((p) => {
              const dirty = isPackDirty(p.id);
              const img = resolveImageUrl(p.imageUrl);
              const tornImg = resolveImageUrl(p.tornImageUrl);
              const isSelected = packSelectMode && selectedPackIds.has(p.id);
              return (
                <div
                  key={p.id}
                  onClick={packSelectMode ? () => togglePackSelection(p.id) : undefined}
                  className={`rounded-xl gz-surface p-3.5 flex flex-wrap items-center gap-3 transition-colors ${
                    packSelectMode ? 'cursor-pointer select-none' : ''
                  } ${
                    isSelected
                      ? 'border-[#D4A853] ring-2 ring-[#D4A853]/45 bg-[#D4A853]/[0.06]'
                      : !p.active
                        ? 'opacity-65 border-rose-500/20'
                        : dirty
                          ? 'border-amber-400/40'
                          : packSelectMode
                            ? 'hover:border-white/25'
                            : ''
                  }`}
                >
                  {packSelectMode && (
                    <BulkSelectionCheckbox
                      checked={isSelected}
                      label={`בחר את ${p.name}`}
                      onToggle={() => togglePackSelection(p.id)}
                    />
                  )}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      className="w-11 h-14 shrink-0 rounded-lg border border-white/15 flex items-center justify-center overflow-hidden"
                      style={{ backgroundColor: `${p.accentColor}28` }}
                      title="חבילה סגורה"
                    >
                      {img ? (
                        <img src={img} alt={`${p.name} סגורה`} className="w-full h-full object-contain p-0.5" />
                      ) : (
                        <PackageOpen className="w-4 h-4" style={{ color: p.accentColor }} aria-hidden="true" />
                      )}
                    </div>
                    <div
                      className={`w-11 h-14 shrink-0 rounded-lg border flex flex-col items-center justify-center overflow-hidden ${
                        tornImg ? 'border-emerald-400/35 bg-emerald-500/10' : 'border-dashed border-white/15 bg-white/[0.02]'
                      }`}
                      title={tornImg ? 'חבילה קרועה / פתוחה' : 'טרם הועלתה תמונה קרועה'}
                    >
                      {tornImg ? (
                        <img src={tornImg} alt={`${p.name} קרועה`} className="w-full h-full object-contain p-0.5" />
                      ) : (
                        <span className="text-[9px] text-slate-500 text-center leading-tight px-0.5">ללא קרועה</span>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white text-sm truncate">{p.name}</span>
                      {dirty && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          טיוטה
                        </span>
                      )}
                      {p.isSpecialOffer || p.badgeText ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4A853]/20 text-[#E5C17B]">
                          {p.badgeText || 'מבצע'}
                        </span>
                      ) : null}
                      {!p.active ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                          מושבתת
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-400 font-num">
                      {p.id} · מחיר:{' '}
                      <span className="inline-flex items-center gap-1 text-[#E5C17B]">
                        <GameCoinIcon className="w-3.5 h-3.5" />
                        {p.price}
                      </span>
                      {p.originalPrice && p.originalPrice > p.price ? (
                        <span className="line-through text-slate-500 mr-1">{p.originalPrice}</span>
                      ) : null}{' '}
                      · {p.cardCount || 3} קלפים ·{' '}
                      {p.cardPool && p.cardPool.length > 0 ? `מאגר ${p.cardPool.length}` : 'כל המאגר'} ·{' '}
                      {p.oddsCommon}/{p.oddsRare}/{p.oddsEpic}/{p.oddsLegendary}
                    </div>
                  </div>
                  {!packSelectMode && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPackId(p.id);
                          setPackName(p.name);
                          setPackDesc(p.description);
                          setPackTier(p.tier || 'basic');
                          setPackPrice(p.price);
                          setPackCardCount(p.cardCount || 3);
                          setPackColor(p.accentColor);
                          setOddsC(p.oddsCommon);
                          setOddsR(p.oddsRare);
                          setOddsE(p.oddsEpic);
                          setOddsL(p.oddsLegendary);
                          setPackImageUrl(p.imageUrl || '');
                          setPackTornImageUrl(p.tornImageUrl || '');
                          setPackCardPool(p.cardPool || []);
                          setPackIsSpecial(Boolean(p.isSpecialOffer));
                          setPackOriginalPrice(p.originalPrice ? String(p.originalPrice) : '');
                          setPackBadgeText(p.badgeText || '');
                          setPackActive(p.active !== false);
                        }}
                        className="gz-btn-secondary px-3 py-1.5 text-xs"
                      >
                        ערוך
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'pack', item: p })}
                        className="gz-btn-secondary px-2 py-1.5 text-xs hover:border-rose-400/50"
                        title="מחק / השבת חבילה (טיוטה)"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            <BulkPaginationBar
              currentPage={safePackPage}
              totalPages={packTotalPages}
              totalItems={packs.length}
              pageSize={PACKS_PAGE_SIZE}
              onPageChange={setPackPage}
            />
          </div>
        </div>
      )}

      {tab === 'cards' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveCard} className="lg:col-span-5 rounded-2xl gz-surface p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg text-white">
                {cardId ? `עריכת קלף: ${cardName || cardId}` : 'הוספת קלף חדש'}
              </h2>
              {cardId ? (
                <button
                  type="button"
                  onClick={resetCardForm}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  בטל עריכה
                </button>
              ) : null}
            </div>
            <input
              type="text"
              dir="ltr"
              placeholder="מזהה (אופציונלי לעריכה)"
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-xs font-num text-left"
            />
            <input
              required
              type="text"
              placeholder="שם הקלף בעברית"
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={cardRarity}
                onChange={(e) => setCardRarity(e.target.value as Rarity)}
                className="gz-input px-3 py-2 text-sm"
              >
                {Object.entries(RARITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                placeholder="שווי מטבעות"
                value={cardValue}
                onChange={(e) => setCardValue(Number(e.target.value))}
                className="gz-input px-3 py-2 text-sm font-num"
              />
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3.5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-16 shrink-0 rounded-lg bg-[#07090F] border border-white/15 flex items-center justify-center overflow-hidden">
                  {cardPreviewUrl ? (
                    <img src={cardPreviewUrl} alt={cardName || 'תמונת קלף'} className="w-full h-full object-contain" />
                  ) : (
                    <Layers className="w-5 h-5 text-slate-500" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[11px] font-bold text-amber-300">מאפייני Card-Jitsu (דוג׳ו)</div>
                  <div className="text-sm font-semibold text-white truncate">
                    {cardName || 'קלף חדש'}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${CARD_JITSU_ELEMENT_META[cardElement].badgeClass}`}
                    >
                      {CARD_JITSU_ELEMENT_META[cardElement].optionLabel}
                    </span>
                    <span className="inline-flex items-center rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[11px] font-num font-bold text-white">
                      חוזק {cardPower}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-200">יסוד הקלף (Element)</span>
                  <select
                    value={cardElement}
                    onChange={(e) => setCardElement(e.target.value as CardElement)}
                    className="gz-input w-full px-3 py-2 text-sm"
                    aria-label="יסוד הקלף"
                  >
                    <option value="fire">{CARD_JITSU_ELEMENT_META.fire.optionLabel}</option>
                    <option value="water">{CARD_JITSU_ELEMENT_META.water.optionLabel}</option>
                    <option value="snow">{CARD_JITSU_ELEMENT_META.snow.optionLabel}</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-200">חוזק הקלף (Power · 2–12)</span>
                  <select
                    value={cardPower}
                    onChange={(e) => {
                      setCardPower(Number(e.target.value));
                      setCardLegacyPower(null);
                    }}
                    className="gz-input w-full px-3 py-2 text-sm font-num"
                    aria-label="חוזק הקלף"
                  >
                    {CARD_JITSU_POWER_VALUES.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                החוזק (2–12) מכריע כששני קלפים מאותו יסוד מתמודדים בדוג׳ו. אש מנצחת שלג · שלג מנצח מים · מים מנצחים אש.
              </p>

              {cardLegacyPower !== null && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                  לקלף זה היה חוזק ישן ({cardLegacyPower}). בשמירה יישמר ערך ה-Card-Jitsu שבחרת ({cardPower}).
                </div>
              )}

            </div>
            <AdminImageUpload
              label="תמונת קלף (Ctrl+V או העלאה — טיוטה)"
              value={cardImageUrl}
              onChange={setCardImageUrl}
              onToast={onToast}
              compact
              category="cards"
              nameHint={cardName || cardId || 'card'}
            />
            <textarea
              rows={2}
              placeholder="תיאור הקלף (אופציונלי)"
              value={cardDesc}
              onChange={(e) => setCardDesc(e.target.value)}
              className="gz-input w-full px-3.5 py-2 text-sm"
            />
            <div className="rounded-xl border border-white/10 bg-[#07090F]/70 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-300">תצוגה מקדימה: חזית וגב הקלף הרשמי</div>
              <div className="grid grid-cols-2 gap-3 items-start">
                <div className="space-y-1 text-center">
                  <div
                    className={`mx-auto w-full max-w-[130px] aspect-[1056/1489] flex items-center justify-center ${
                      cardPreviewUrl ? '' : 'rounded-xl overflow-hidden border border-white/15 bg-[#0C101A]'
                    }`}
                  >
                    <CardVisual
                      cleanFrame
                      card={{
                        id: cardId || 'preview',
                        name: cardName || 'שם הקלף',
                        rarity: cardRarity,
                        coinValue: Number(cardValue) || 100,
                        element: cardElement,
                        power: Number(cardPower) || 7,
                        imageUrl: cardPreviewUrl || undefined,
                        active: cardActive,
                        description: cardDesc,
                      }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400">חזית ({cardName || 'תצוגה'})</div>
                </div>
                <div className="space-y-1 text-center">
                  <div className="mx-auto w-full max-w-[130px] aspect-[1056/1489] flex items-center justify-center">
                    <ExactCardBack alt="גב הקלף הרשמי" />
                  </div>
                  <div className="text-[10px] text-slate-400">גב הקלף הקבוע</div>
                </div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cardActive}
                onChange={(e) => setCardActive(e.target.checked)}
                className="accent-emerald-400"
              />
              קלף פעיל (יכול לצאת מחבילות)
            </label>
            <button type="submit" className="gz-btn-primary w-full min-h-[44px] py-2.5 text-sm">
              {cardId ? 'עדכן קלף בטיוטה' : 'הוסף קלף לטיוטה'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search
                  className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => {
                    setCardSearch(e.target.value);
                    setCardPage(0);
                  }}
                  placeholder="חפש קלף..."
                  className="gz-input w-full pr-9 pl-8 py-2 text-xs"
                />
                {cardSearch ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCardSearch('');
                      setCardPage(0);
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                    aria-label="נקה חיפוש"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <BulkSelectToggleButton
                active={cardSelectMode}
                selectedCount={selectedCards.length}
                onToggle={toggleCardSelectMode}
              />
            </div>

            {cardSelectMode && (
              <BulkActionBar
                selectedCount={selectedCards.length}
                totalMatchingCount={filteredCardsList.length}
                pageCount={pagedCards.length}
                allPageSelected={allCardPageSelected}
                allMatchingSelected={allFilteredCardsSelected}
                selectedOutsideFilterCount={selectedCardsOutsideFilterCount}
                onSelectPage={handleToggleSelectCardPage}
                onSelectAllMatching={handleToggleSelectAllFilteredCards}
                onClearSelection={() => setSelectedCardIds(new Set())}
                onExitMode={toggleCardSelectMode}
              >
                {selectedCardsActiveCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkArchiveCards}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-amber-200 border-amber-400/35 hover:bg-amber-500/10 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>העבר לארכיון ({selectedCardsActiveCount})</span>
                  </button>
                )}
                {selectedCardsArchivedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkRestoreCards}
                    className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-emerald-200 border-emerald-400/35 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>שחזר מארכיון ({selectedCardsArchivedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCardBulkModal('category')}
                  className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-sky-200 border-sky-400/35 hover:bg-sky-500/10 cursor-pointer"
                >
                  <FolderInput className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>העבר לקטגוריה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardBulkModal('price')}
                  className="gz-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 text-[#F4D284] border-[#D4A853]/35 hover:bg-[#D4A853]/10 cursor-pointer"
                >
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  <span>שנה מחירים</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardBulkModal('delete')}
                  className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>מחק לצמיתות ({selectedCards.length})</span>
                </button>
              </BulkActionBar>
            )}

            <div className="space-y-2 max-h-[620px] overflow-y-auto pl-1">
              {pagedCards.map((c) => {
                const dirty = isCardDirty(c.id);
                const img = resolveImageUrl(c.imageUrl);
                const isSelected = cardSelectMode && selectedCardIds.has(c.id);
                return (
                  <div
                    key={c.id}
                    onClick={cardSelectMode ? () => toggleCardSelection(c.id) : undefined}
                    className={`rounded-xl gz-surface p-3 flex items-center gap-3 transition-colors ${
                      cardSelectMode ? 'cursor-pointer select-none' : ''
                    } ${
                      isSelected
                        ? 'border-[#D4A853] ring-2 ring-[#D4A853]/45 bg-[#D4A853]/[0.06]'
                        : c.active === false
                          ? 'opacity-65 border-rose-500/20'
                          : dirty
                            ? 'border-amber-400/40'
                            : cardSelectMode
                              ? 'hover:border-white/25'
                              : ''
                    }`}
                  >
                    {cardSelectMode && (
                      <BulkSelectionCheckbox
                        checked={isSelected}
                        label={`בחר את ${c.name}`}
                        onToggle={() => toggleCardSelection(c.id)}
                      />
                    )}
                    <div className="w-10 h-14 shrink-0 rounded-lg bg-[#07090F] border border-white/10 flex items-center justify-center overflow-hidden">
                      {img ? (
                        <img src={img} alt={c.name} className="w-full h-full object-contain" />
                      ) : (
                        <Layers className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{c.name}</span>
                        {dirty && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            טיוטה
                          </span>
                        )}
                        {c.active === false ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                            מושבת
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 font-num">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                            CARD_JITSU_ELEMENT_META[c.element]?.badgeClass || CARD_JITSU_ELEMENT_META.water.badgeClass
                          }`}
                        >
                          {CARD_JITSU_ELEMENT_META[c.element]?.emoji || '💧'} {ELEMENT_LABELS[c.element]} · חוזק {c.power}
                        </span>
                        {!isValidCardJitsuPower(c.power) && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                            דורש 2–12
                          </span>
                        )}
                        <span>· {RARITY_LABELS[c.rarity]}</span>
                        <span className="inline-flex items-center gap-1 text-[#E5C17B]">
                          · <GameCoinIcon className="w-3.5 h-3.5" />
                          {c.coinValue}
                        </span>
                      </div>
                    </div>
                    {!cardSelectMode && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const rawPower = Number(c.power);
                            const validPower = isValidCardJitsuPower(rawPower);
                            setCardId(c.id);
                            setCardName(c.name);
                            setCardRarity(c.rarity);
                            setCardValue(c.coinValue);
                            setCardElement(c.element);
                            setCardPower(
                              validPower
                                ? rawPower
                                : Math.max(
                                    CARD_JITSU_POWER_MIN,
                                    Math.min(CARD_JITSU_POWER_MAX, Math.round(rawPower) || 7),
                                  ),
                            );
                            setCardLegacyPower(validPower ? null : rawPower);
                            setCardImageUrl(c.imageUrl || '');
                            setCardActive(c.active !== false);
                            setCardDesc(c.description);
                          }}
                          className="gz-btn-secondary px-3 py-1.5 text-xs"
                        >
                          ערוך
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'card', item: c })}
                          className="gz-btn-secondary px-2 py-1.5 text-xs hover:border-rose-400/50"
                          title="מחק / השבת קלף (טיוטה)"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredCardsList.length === 0 ? (
                <div className="rounded-xl gz-surface border border-dashed border-white/15 p-8 text-center space-y-2">
                  <div className="w-16 aspect-[1056/1489] mx-auto">
                    <ExactCardBack alt="גב הקלף הרשמי" />
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {cards.length === 0 ? 'אין כרגע קלפים בקטלוג' : 'לא נמצאו קלפים התואמים לחיפוש'}
                  </p>
                </div>
              ) : null}
            </div>

            <BulkPaginationBar
              currentPage={safeCardPage}
              totalPages={cardTotalPages}
              totalItems={filteredCardsList.length}
              pageSize={CARDS_PAGE_SIZE}
              onPageChange={setCardPage}
            />
          </div>
        </div>
      )}

      {tab === 'pets' && (
        <AdminPetManager
          onCatalogUpdated={(cat) =>
            onCatalogUpdated({
              cards,
              packs,
              pets: cat.pets,
            })
          }
          onToast={onToast}
        />
      )}

      {tab === 'items' && <AdminItemManager onToast={onToast} />}

      {tab === 'categories' && (
        <AdminCategoriesTabView onToast={onToast} />
      )}

      {tab === 'clothing' && (
        <ClothingEditorPanel playerAvatar={playerAvatar} onToast={onToast} />
      )}

      {tab === 'catalogEditor' && (
        <AdminCatalogEditor playerAvatar={playerAvatar} onToast={onToast} />
      )}

      {tab === 'archive' && (
        <AdminArchivePanel onToast={onToast} />
      )}

      {tab === 'sync' && (
        <AdminChangeTrackerPanel onToast={onToast} />
      )}

      {tab === 'users' && (
        <AdminPlayersPanel onStateUpdated={onStateUpdated} onToast={onToast} />
      )}
      </div>

      {/* Safe Delete / Archive Confirmation Dialog (Draft only) */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl gz-surface border-[3px] border-rose-400/60 p-6 space-y-4 shadow-[0_10px_0_rgba(8,18,42,0.75),0_26px_54px_rgba(2,6,23,0.68)] gz-admin-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl text-white flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-amber-950 shadow-[0_3px_0_#78350f] flex items-center justify-center shrink-0">
                <Archive className="w-4 h-4 text-amber-950" aria-hidden="true" />
              </span>
              <span>מחיקה או השבתה (טיוטה): {deleteTarget.item.name}</span>
            </h3>
            <p className="text-sm text-sky-100/85 leading-relaxed">
              {deleteTarget.kind === 'pack'
                ? 'הפעולה תישמר בטיוטה בלבד וניתן לשחזר אותה עם Ctrl+Z עד לאישור היציאה.'
                : 'הקלף יוסר או יושבת בטיוטה בלבד. אם שחקנים מחזיקים בו, הוא יושבת אוטומטית כדי לשמור על המלאי שלהם.'}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="gz-btn-secondary px-4 py-2 text-xs"
              >
                ביטול
              </button>
              {deleteTarget.kind === 'pack' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleConfirmDelete('archive')}
                    className="gz-btn-gold px-4 py-2 text-xs"
                  >
                    השבת מהחנות (טיוטה)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDelete('delete')}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    מחק (טיוטה)
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleConfirmDelete('delete')}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  אשר בטיוטה
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* EXACT Required Exit Confirmation Dialog */}
      {exitModalOpen ? (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={handleCancelExit}
        >
          <div
            className="w-full max-w-md rounded-3xl gz-surface border-[3px] border-amber-300/65 p-6 space-y-5 shadow-[0_10px_0_rgba(8,18,42,0.78),0_28px_58px_rgba(2,6,23,0.72)] gz-admin-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-amber-950 shadow-[0_3px_0_#78350f] flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-amber-950 stroke-[2.5]" aria-hidden="true" />
              </span>
              <div className="space-y-2">
                <p className="text-base sm:text-lg font-extrabold text-white leading-relaxed">
                  אתה בטוח שאתה רוצה לצאת? השינויים ישמרו ולא יהיה אפשר לבטל אותם
                </p>
                {changes.total > 0 ? (
                  <p className="text-xs text-amber-200/90">
                    סה״כ שינויים ממתינים לשמירה: <strong className="font-num">{changes.total}</strong>
                    {changes.images > 0 ? ` (כולל ${changes.images} תמונות חדשות)` : ''}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">אין שינויי טיוטה ממתינים לשמירה.</p>
                )}
              </div>
            </div>

            {commitError ? (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200 leading-relaxed">
                {commitError}
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={committing}
                onClick={() => void handleConfirmSaveAndExit()}
                className="gz-btn-gold px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {committing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{commitProgress || 'שומר שינויים...'}</span>
                  </>
                ) : (
                  'צא ושמור את השינויים'
                )}
              </button>
              <button
                type="button"
                disabled={committing}
                onClick={handleCancelExit}
                className="gz-btn-secondary px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                אל תיצא
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Bulk Action Modals — Packs */}
      <BulkDeleteConfirmModal
        open={packBulkModal === 'delete'}
        count={selectedPacks.length}
        previewNames={selectedPacks.map((p) => p.name)}
        onConfirm={handleBulkPermanentDeletePacks}
        onCancel={() => setPackBulkModal(null)}
      />
      {packBulkModal === 'price' && (
        <BulkPriceModal
          open
          count={selectedPacks.length}
          title="שינוי מחירים מרובה לחבילות"
          minPrice={1}
          onApply={handleBulkPricePacks}
          onCancel={() => setPackBulkModal(null)}
        />
      )}
      {packBulkModal === 'category' && (
        <BulkCategoryModal<CatalogPack['tier']>
          open
          count={selectedPacks.length}
          title="העברת חבילות לקטגוריה"
          label="בחר דרגת חבילה"
          options={PACK_TIER_OPTIONS}
          onApply={handleBulkMovePacksTier}
          onCancel={() => setPackBulkModal(null)}
        />
      )}

      {/* Bulk Action Modals — Cards */}
      <BulkDeleteConfirmModal
        open={cardBulkModal === 'delete'}
        count={selectedCards.length}
        previewNames={selectedCards.map((c) => c.name)}
        warningNote={
          selectedCardsOwnedCount > 0
            ? `שים לב: ${selectedCardsOwnedCount} מהקלפים שנבחרו נמצאים בבעלות שחקנים. הם יוסרו גם ממאגרי החבילות ומסידור הקטלוג.`
            : 'הקלפים יוסרו גם ממאגרי החבילות ומסידור הקטלוג.'
        }
        onConfirm={handleBulkPermanentDeleteCards}
        onCancel={() => setCardBulkModal(null)}
      />
      {cardBulkModal === 'price' && (
        <BulkPriceModal
          open
          count={selectedCards.length}
          title="שינוי שווי מרובה לקלפים"
          minPrice={1}
          onApply={handleBulkPriceCards}
          onCancel={() => setCardBulkModal(null)}
        />
      )}
      {cardBulkModal === 'category' && (
        <BulkCategoryModal<Rarity>
          open
          count={selectedCards.length}
          title="שינוי נדירות (קטגוריה) לקלפים"
          label="בחר רמת נדירות"
          options={CARD_RARITY_OPTIONS}
          onApply={handleBulkMoveCardsRarity}
          onCancel={() => setCardBulkModal(null)}
        />
      )}
    </div>
  );
}

function AdminCategoriesTabView({
  onToast,
}: {
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}) {
  const { draft, applyUpdate } = useAdminDraft();
  const itemCategories = useItemCategories();
  const items = draft?.items || [];

  const handleItemsReassigned = (fromCategoryId: string, toCategoryIdOrEmpty: string) => {
    const targetCat = toCategoryIdOrEmpty
      ? itemCategories.find((c) => c.id === toCategoryIdOrEmpty)
      : undefined;
    const fromLabel = itemCategories.find((c) => c.id === fromCategoryId)?.label || fromCategoryId;
    const toLabel = toCategoryIdOrEmpty
      ? targetCat?.label || toCategoryIdOrEmpty
      : 'ללא קטגוריה';

    applyUpdate(`העברת פריטים מקטגוריה שנמחקה (${fromLabel} -> ${toLabel})`, (prev) => ({
      ...prev,
      items: prev.items.map((i) => {
        if (i.categoryId === '' || itemEffectiveCategoryId(i) !== fromCategoryId) return i;
        if (!toCategoryIdOrEmpty) {
          return { ...i, categoryId: '' };
        }
        let nextSlot = i.slot;
        if (targetCat?.isBuiltIn) {
          nextSlot = targetCat.id as typeof i.slot;
        } else if (targetCat && inferParentTabForSlot(i.slot) !== targetCat.parentTab) {
          nextSlot = (targetCat.defaultSlot || getDefaultSlotForTab(targetCat.parentTab)) as typeof i.slot;
        }
        return { ...i, slot: nextSlot, categoryId: toCategoryIdOrEmpty };
      }),
    }));
  };

  return (
    <div className="rounded-3xl gz-surface p-4 sm:p-5 gz-admin-panel-enter">
      <AdminCategoryManagerPanel
        draftItems={items}
        onToast={onToast}
        onItemsReassigned={handleItemsReassigned}
      />
    </div>
  );
}

