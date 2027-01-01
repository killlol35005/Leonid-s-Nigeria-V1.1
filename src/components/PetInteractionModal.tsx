import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  BatteryCharging,
  Check,
  Footprints,
  Gamepad2,
  Hand,
  Heart,
  Home,
  Info,
  Moon,
  Pencil,
  ShieldPlus,
  ShoppingBag,
  Smile,
  Sparkles,
  Store,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import {
  DEFAULT_PET_FRIENDSHIP_CONFIG,
  PET_FEED_COOLDOWN_MS,
  PET_FEED_COST_COINS,
  PET_FOOD_CATALOG,
  PET_FOOD_CATEGORY_LABELS,
  PET_RARITY_LABELS,
  PET_RARITY_META,
  type ActivePetPresence,
  type PetFoodDefinition,
  type PetFoodItem,
  type PetMoodState,
  type PetMoveStyle,
  type PetToyId,
  type UserPet,
  type UserPrivate,
} from '../types';
import { GameCoinIcon } from './GameCoinIcon';
import { PetFoodIcon, PetToyIcon } from './PetFoodIcon';
import { PetSprite } from './PetSprite';
import { WorldAvatar } from './WorldAvatar';

const STAGE_MEADOW = '/src/assets/images/pet_stage_meadow_bg_1798496780465.jpg';
const STAGE_CAVE = '/src/assets/images/pet_stage_cozy_cave_1798496781805.jpg';
const STAGE_POND = '/src/assets/images/pet_stage_crystal_pond_1798496781321.jpg';
const STAGE_ARENA = '/src/assets/images/pet_stage_arena_ring_1798496781942.jpg';

const MOVE_STYLE_LABELS: Record<PetMoveStyle, string> = {
  hop: 'קפיצות אנרגטיות',
  flutter: 'ריחוף וטפיחת כנפיים',
  wobble: 'התנדנדות שובבה',
};

const MOOD_LABELS: Record<PetMoodState, { label: string; color: string; bg: string }> = {
  ecstatic: { label: 'מאושר במיוחד', color: 'text-amber-900', bg: 'bg-amber-100/95 border-amber-500' },
  happy: { label: 'שמח ונינוח', color: 'text-emerald-900', bg: 'bg-emerald-100/95 border-emerald-500' },
  normal: { label: 'רגוע', color: 'text-sky-900', bg: 'bg-sky-100/95 border-sky-400' },
  hungry: { label: 'רעב למאכל!', color: 'text-rose-900', bg: 'bg-rose-100/95 border-rose-500' },
  sleepy: { label: 'עייף ורוצה לנוח', color: 'text-indigo-900', bg: 'bg-indigo-100/95 border-indigo-400' },
};

const TOY_OPTIONS: Array<{
  id: PetToyId;
  name: string;
  hint: string;
  accent: string;
}> = [
  { id: 'ball', name: 'כדור קופצני', hint: 'זרוק והחיה תרדוף ותביא!', accent: 'from-rose-400 to-amber-400' },
  { id: 'feather', name: 'נוצת פלא', hint: 'תפוס באוויר כשהנוצה מרחפת', accent: 'from-pink-400 to-purple-500' },
  { id: 'rope', name: 'חבל משיכה', hint: 'לחץ מהר למשחק כוח שובב', accent: 'from-amber-400 to-sky-500' },
  { id: 'frisbee', name: 'צלחת מעופפת', hint: 'קפוץ לתפוס את הפריזבי', accent: 'from-emerald-400 to-teal-500' },
];

const CRUMB_OFFSETS = [
  { id: 1, cx: -22, cy: 14, color: '#F59E0B' },
  { id: 2, cx: 20, cy: 16, color: '#FDE047' },
  { id: 3, cx: -12, cy: 24, color: '#D97706' },
  { id: 4, cx: 26, cy: 8, color: '#FB7185' },
  { id: 5, cx: 4, cy: 22, color: '#FDE68A' },
  { id: 6, cx: -28, cy: 6, color: '#F97316' },
];

function getEffectParticles(effectType: PetFoodDefinition['effectType']) {
  switch (effectType) {
    case 'hearts':
      return ['💖', '💕', '💗', '✨', '💖', '💕'];
    case 'stars':
      return ['⭐', '🌟', '✨', '💫', '⭐', '🌟'];
    case 'energy_aura':
      return ['⚡', '✨', '🌟', '💫', '⚡', '✨'];
    case 'heal_glow':
      return ['💚', '✨', '🫧', '💎', '💚', '✨'];
    case 'rainbow_burst':
      return ['🌈', '👑', '✨', '💖', '🎉', '⭐'];
    default:
      return ['✨', '💛', '😋', '⭐', '✨', '💖'];
  }
}

export type PetInteractionTarget =
  | { mode: 'owner'; pet: UserPet }
  | { mode: 'visitor'; ownerUsername: string; pet: ActivePetPresence | UserPet };

export type FeedActionResult = boolean | { ok: boolean; outOfFood?: boolean } | void;

type ModalView = 'menu' | 'feed' | 'out_of_food' | 'play' | 'rename' | 'info';
type ScenePhase =
  | 'idle'
  | 'greeting'
  | 'serving'
  | 'eating'
  | 'feed_happy'
  | 'petting'
  | 'pet_happy'
  | 'resting'
  | 'play_throw'
  | 'play_win'
  | 'poke';

interface PetInteractionModalProps {
  target: PetInteractionTarget | null;
  userCoins: number;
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
  petFoodInventory?: PetFoodItem[];
  fedAt?: number;
  openToFeed?: boolean;
  onClose: () => void;
  onActivate: (instanceId: string) => Promise<void>;
  onSendHome: (instanceId: string) => Promise<void>;
  onRename: (instanceId: string, newName: string) => Promise<void>;
  onFeed: (instanceId: string, foodId?: string) => Promise<FeedActionResult>;
  onBuyFood?: (foodId: string, qty?: number) => Promise<boolean | void>;
  onPlay?: (
    instanceId: string,
    opts?: { toyId?: PetToyId; score?: number },
  ) => Promise<boolean | void>;
  onInteract?: (instanceId: string) => Promise<boolean | void>;
  onRest?: (instanceId: string) => Promise<boolean | void>;
  onOpenFoodShop?: (petInstanceId: string) => void;
}

function getStageBackground(
  moveStyle: PetMoveStyle,
  rarity: string,
  mood: PetMoodState,
  view: ModalView,
  scenePhase: ScenePhase,
): string {
  if (scenePhase === 'resting' || mood === 'sleepy') return STAGE_CAVE;
  if (view === 'play') return STAGE_ARENA;
  if (moveStyle === 'flutter' || rarity === 'legendary' || rarity === 'mythical') return STAGE_POND;
  if (moveStyle === 'hop') return STAGE_ARENA;
  return STAGE_MEADOW;
}

export function PetInteractionModal({
  target,
  userCoins,
  playerAvatar,
  petFoodInventory = [],
  fedAt = 0,
  openToFeed = false,
  onClose,
  onActivate,
  onSendHome,
  onRename,
  onFeed,
  onBuyFood,
  onPlay,
  onInteract,
  onRest,
  onOpenFoodShop,
}: PetInteractionModalProps) {
  const [view, setView] = useState<ModalView>('menu');
  const [scenePhase, setScenePhase] = useState<ScenePhase>('idle');
  const [nameInput, setNameInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [buyingFoodId, setBuyingFoodId] = useState<string | null>(null);
  const [activeFoodId, setActiveFoodId] = useState<string>(PET_FOOD_CATALOG[0].id);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [floatingStat, setFloatingStat] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  // Mini-game state
  const [selectedToy, setSelectedToy] = useState<PetToyId>('ball');
  const [gameActive, setGameActive] = useState(false);
  const [gameScore, setGameScore] = useState(0);
  const [gameTimeLeft, setGameTimeLeft] = useState(9);
  const [toyPos, setToyPos] = useState<{ x: number; y: number }>({ x: 28, y: 54 });
  const [gameSummary, setGameSummary] = useState<{ score: number; toyId: PetToyId } | null>(null);

  const timersRef = useRef<number[]>([]);
  const gameIntervalRef = useRef<number | null>(null);
  const lastTargetKeyRef = useRef<string | null>(null);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const clearGameInterval = () => {
    if (gameIntervalRef.current !== null) {
      window.clearInterval(gameIntervalRef.current);
      gameIntervalRef.current = null;
    }
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const petKey = target
    ? `${target.mode}:${'id' in target.pet ? target.pet.id : target.pet.instanceId}`
    : null;

  useEffect(() => {
    if (!target || !petKey) {
      lastTargetKeyRef.current = null;
      clearTimers();
      clearGameInterval();
      return;
    }
    if (lastTargetKeyRef.current !== petKey) {
      lastTargetKeyRef.current = petKey;
      clearTimers();
      clearGameInterval();
      setErrorMsg(null);
      setFloatingStat(null);
      setGameActive(false);
      setGameSummary(null);
      setGameScore(0);
      const displayName = 'customName' in target.pet ? target.pet.customName : target.pet.name;
      setNameInput(displayName);
      setView(openToFeed && target.mode === 'owner' ? 'feed' : 'menu');
      setScenePhase('greeting');
      setBannerMsg(
        target.mode === 'owner'
          ? `${displayName} שמח שחזרת! 💕`
          : `שלום מ־${displayName}!`,
      );
      schedule(() => {
        setScenePhase('idle');
        setBannerMsg(null);
      }, 1500);
    } else if (openToFeed && target.mode === 'owner') {
      setView('feed');
    }
    return () => {
      // Keep running only if switching pets
    };
  }, [petKey, openToFeed]);

  useEffect(() => {
    return () => {
      clearTimers();
      clearGameInterval();
    };
  }, []);

  useEffect(() => {
    if (!target || target.mode !== 'owner') return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [target]);

  // Mini-game timer
  useEffect(() => {
    if (!gameActive) return;
    clearGameInterval();
    gameIntervalRef.current = window.setInterval(() => {
      setGameTimeLeft((prev) => {
        if (prev <= 1) {
          clearGameInterval();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearGameInterval();
  }, [gameActive]);

  // Finish mini-game when timer reaches 0
  useEffect(() => {
    if (gameActive && gameTimeLeft === 0) {
      void finishPlayGame(gameScore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameActive, gameTimeLeft]);

  const foodQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of petFoodInventory) {
      map[item.id] = item.quantity;
    }
    return map;
  }, [petFoodInventory]);

  const totalFoodCount = useMemo(
    () => Object.values(foodQtyMap).reduce((sum, qty) => sum + qty, 0),
    [foodQtyMap],
  );

  if (!target) return null;

  const isOwner = target.mode === 'owner';
  const ownerPet = isOwner ? target.pet : null;
  const petName = 'customName' in target.pet ? target.pet.customName : target.pet.name;
  const speciesName = target.pet.speciesName;
  const imageUrl = target.pet.imageUrl;
  const rarity = target.pet.rarity;
  const rarityMeta = PET_RARITY_META[rarity];
  const moveStyle = target.pet.moveStyle;
  const happiness = Math.max(0, Math.min(100, target.pet.happiness));
  const hunger = Math.max(0, Math.min(100, ownerPet ? ownerPet.hunger : 80));
  const energy = Math.max(
    0,
    Math.min(100, 'energy' in target.pet && typeof target.pet.energy === 'number' ? target.pet.energy : 88),
  );
  const health = Math.max(
    0,
    Math.min(100, 'health' in target.pet && typeof target.pet.health === 'number' ? target.pet.health : 96),
  );
  const computedMood: PetMoodState =
    ('moodState' in target.pet && target.pet.moodState) ||
    (hunger < 28
      ? 'hungry'
      : energy < 28
        ? 'sleepy'
        : happiness >= 85 && hunger >= 65
          ? 'ecstatic'
          : happiness >= 60
            ? 'happy'
            : 'normal');

  const moodMeta = MOOD_LABELS[computedMood];
  const activeFood = PET_FOOD_CATALOG.find((f) => f.id === activeFoodId) || PET_FOOD_CATALOG[0];
  const stageBg = getStageBackground(moveStyle, rarity, computedMood, view, scenePhase);
  const recommendedFoods = PET_FOOD_CATALOG.filter((f) => f.recommended);

  const cooldownLeftMs = 0;
  const cooldownSec = 0;
  const canCoinFeed = Boolean(ownerPet && userCoins >= PET_FEED_COST_COINS);

  const playCooldownMs = 0;
  const playCooldownSec = 0;

  const interactCooldownMs = 0;
  const interactCooldownSec = 0;

  const restCooldownMs = ownerPet
    ? Math.max(0, 25000 - (now - (ownerPet.lastRestAt || 0)))
    : 0;
  const restCooldownSec = Math.ceil(restCooldownMs / 1000);

  const showPlayerAvatar =
    Boolean(playerAvatar) &&
    (scenePhase === 'serving' ||
      scenePhase === 'eating' ||
      scenePhase === 'petting' ||
      scenePhase === 'pet_happy' ||
      scenePhase === 'play_throw');

  // Species-specific animation class selection
  const happyBySpecies =
    moveStyle === 'flutter'
      ? 'gz-feed-happy-flutter'
      : moveStyle === 'wobble'
        ? 'gz-feed-happy-wobble'
        : 'gz-feed-happy-hop';

  const petStageClass =
    scenePhase === 'greeting'
      ? 'gz-pet-greet'
      : scenePhase === 'serving'
        ? 'gz-feed-approach'
        : scenePhase === 'eating'
          ? 'gz-feed-chomp'
          : scenePhase === 'feed_happy' || scenePhase === 'play_win'
            ? happyBySpecies
            : scenePhase === 'petting' || scenePhase === 'pet_happy'
              ? 'gz-pet-nuzzle'
              : scenePhase === 'resting'
                ? 'gz-pet-sleepy-sway'
                : scenePhase === 'play_throw'
                  ? 'gz-pet-chase'
                  : scenePhase === 'poke'
                    ? happyBySpecies
                    : computedMood === 'sleepy'
                      ? 'gz-pet-sleepy-sway'
                      : computedMood === 'hungry'
                        ? 'gz-pet-hungry-droop'
                        : `gz-pet-breath gz-pet-idle-${moveStyle}`;

  const isBusyScene =
    scenePhase === 'serving' || scenePhase === 'eating' || scenePhase === 'petting';

  const showFloatingStat = (text: string, ms = 1900) => {
    setFloatingStat(text);
    schedule(() => setFloatingStat(null), ms);
  };

  const handleOpenFeed = () => {
    setErrorMsg(null);
    if (totalFoodCount <= 0) {
      setView('out_of_food');
      return;
    }
    setView('feed');
  };

  const handlePetPoke = () => {
    if (isBusyScene || gameActive) return;
    setScenePhase('poke');
    setBannerMsg(
      computedMood === 'hungry'
        ? `${petName} מסתכל עליך ומבקש חטיף...`
        : computedMood === 'sleepy'
          ? `${petName} מפהק בחמימות...`
          : `${petName} מתרגש מהקרבה שלך! ✨`,
    );
    schedule(() => {
      setScenePhase('idle');
      setBannerMsg(null);
    }, 1050);
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerPet || !nameInput.trim()) return;
    setBusy(true);
    try {
      await onRename(ownerPet.id, nameInput.trim());
      setView('menu');
    } finally {
      setBusy(false);
    }
  };

  const runAnimatedFeed = async (foodId?: string) => {
    if (!ownerPet || busy || isBusyScene) return;
    if (cooldownLeftMs > 0) {
      setErrorMsg(`החיה עדיין שבעה! המתן עוד ${cooldownSec} שנ׳.`);
      return;
    }
    if (foodId && (foodQtyMap[foodId] || 0) <= 0) {
      setView('out_of_food');
      return;
    }

    setErrorMsg(null);
    const chosen = foodId
      ? PET_FOOD_CATALOG.find((f) => f.id === foodId) || PET_FOOD_CATALOG[0]
      : PET_FOOD_CATALOG[0];
    setActiveFoodId(chosen.id);
    setBusy(true);
    setScenePhase('serving');
    setBannerMsg(`מגיש ${chosen.name} ל־${petName}...`);

    schedule(() => {
      setScenePhase('eating');
      setBannerMsg(`${petName} לועס בהנאה!`);
    }, 520);

    const serverPromise = onFeed(ownerPet.id, foodId);
    const minStageDelay = new Promise<void>((resolve) => {
      schedule(resolve, 1180);
    });

    try {
      const [result] = await Promise.all([serverPromise, minStageDelay]);
      const ok = typeof result === 'object' && result !== null ? result.ok : result !== false;
      const outOfFood = typeof result === 'object' && result !== null && Boolean(result.outOfFood);

      if (!ok) {
        clearTimers();
        setScenePhase('idle');
        setBannerMsg(null);
        if (outOfFood) {
          setView('out_of_food');
        } else {
          setErrorMsg('ההאכלה לא בוצעה — בדוק את המלאי או המתן לסיום ההמתנה.');
        }
        return;
      }

      clearTimers();
      setScenePhase('feed_happy');
      setBannerMsg(`${petName} מאושר ושבע! ${chosen.effectLabel ? `(${chosen.effectLabel})` : ''}`);
      showFloatingStat(
        `+${chosen.hungerRestore} שובע · +${chosen.happinessBoost} מצב רוח · +${chosen.energyRestore} אנרגיה`,
        2200,
      );
      schedule(() => {
        setScenePhase('idle');
        setBannerMsg(null);
      }, 1750);
    } catch (err) {
      clearTimers();
      setScenePhase('idle');
      setBannerMsg(null);
      const isOut =
        Boolean((err as { outOfFood?: boolean })?.outOfFood) ||
        (err instanceof Error && err.message.includes('אין מספיק'));
      if (isOut) {
        setView('out_of_food');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'שגיאה בהאכלת חיית המחמד.');
      }
    } finally {
      setBusy(false);
    }
  };

  const runAnimatedPetting = async () => {
    if (!ownerPet || !onInteract || busy || isBusyScene || interactCooldownMs > 0) return;
    setErrorMsg(null);
    setBusy(true);
    setScenePhase('petting');
    setBannerMsg(`מלטף את ${petName} ברכות...`);

    const serverPromise = onInteract(ownerPet.id);
    const minDelay = new Promise<void>((resolve) => {
      schedule(resolve, 980);
    });

    try {
      const [res] = await Promise.all([serverPromise, minDelay]);
      if (res === false) {
        clearTimers();
        setScenePhase('idle');
        setBannerMsg(null);
        return;
      }
      clearTimers();
      setScenePhase('pet_happy');
      setBannerMsg(`${petName} נמס מרוב אהבה! 💖`);
      showFloatingStat('+10 מצב רוח · +4 אנרגיה · +3 בריאות');
      schedule(() => {
        setScenePhase('idle');
        setBannerMsg(null);
      }, 1550);
    } finally {
      setBusy(false);
    }
  };

  const runRestScene = async () => {
    if (!ownerPet || !onRest || busy || isBusyScene || restCooldownMs > 0) return;
    setErrorMsg(null);
    setBusy(true);
    setScenePhase('resting');
    setBannerMsg(`${petName} מנמנם במערה החמימה...`);

    const serverPromise = onRest(ownerPet.id);
    const minDelay = new Promise<void>((resolve) => {
      schedule(resolve, 1450);
    });

    try {
      const [res] = await Promise.all([serverPromise, minDelay]);
      if (res === false) {
        clearTimers();
        setScenePhase('idle');
        setBannerMsg(null);
        return;
      }
      showFloatingStat('+אנרגיה · +בריאות · רענון מלא!', 2100);
      setBannerMsg(`${petName} התעורר רענן ומלא אנרגיה! ✨`);
      schedule(() => {
        setScenePhase('idle');
        setBannerMsg(null);
      }, 1200);
    } finally {
      setBusy(false);
    }
  };

  const startPlayGame = () => {
    if (!ownerPet || playCooldownMs > 0) return;
    setErrorMsg(null);
    setGameSummary(null);
    setGameScore(0);
    setGameTimeLeft(9);
    setToyPos({ x: 24 + Math.random() * 52, y: 26 + Math.random() * 44 });
    setGameActive(true);
    setBannerMsg(`תפוס את ה${TOY_OPTIONS.find((t) => t.id === selectedToy)?.name || 'צעצוע'}!`);
  };

  const handleCatchToy = () => {
    if (!gameActive) return;
    const nextScore = Math.min(5, gameScore + 1);
    setGameScore(nextScore);
    setScenePhase('play_throw');
    schedule(() => {
      setScenePhase('idle');
    }, 620);

    if (nextScore >= 5) {
      clearGameInterval();
      void finishPlayGame(5);
    } else {
      setToyPos({ x: 16 + Math.random() * 68, y: 22 + Math.random() * 50 });
    }
  };

  const finishPlayGame = async (finalScore: number) => {
    clearGameInterval();
    setGameActive(false);
    if (!ownerPet || !onPlay) return;
    setBusy(true);
    setScenePhase('play_win');
    setGameSummary({ score: finalScore, toyId: selectedToy });
    setBannerMsg(
      finalScore >= 4
        ? `וואו! תפיסה מושלמת! (${finalScore}/5) 🏆`
        : finalScore >= 2
          ? `משחק כיפי עם ${petName}! (${finalScore}/5)`
          : `${petName} רץ ושמח לשחק איתך!`,
    );
    try {
      await onPlay(ownerPet.id, { toyId: selectedToy, score: finalScore });
      showFloatingStat(`+מצב רוח · +חברות · תוצאה ${finalScore}/5`, 2300);
      schedule(() => {
        setScenePhase('idle');
        setBannerMsg(null);
      }, 1800);
    } finally {
      setBusy(false);
    }
  };

  const handleBuyFoodItem = async (foodId: string, qty = 1) => {
    if (!onBuyFood || buyingFoodId) return;
    setErrorMsg(null);
    setBuyingFoodId(foodId);
    try {
      const ok = await onBuyFood(foodId, qty);
      if (ok && view === 'out_of_food') {
        setView('feed');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'שגיאה בקניית אוכל.');
    } finally {
      setBuyingFoodId(null);
    }
  };

  const effectParticles = getEffectParticles(activeFood.effectType);
  const effectAccent = activeFood.accent || '#F59E0B';

  const statMeters = ownerPet
    ? [
        {
          id: 'hunger',
          label: 'שובע',
          value: hunger,
          icon: Utensils,
          barClass:
            hunger < 30
              ? 'from-rose-600 to-amber-500'
              : 'from-emerald-500 to-lime-400',
        },
        {
          id: 'happiness',
          label: 'מצב רוח',
          value: happiness,
          icon: Smile,
          barClass: 'from-pink-500 to-rose-400',
        },
        {
          id: 'energy',
          label: 'אנרגיה',
          value: energy,
          icon: BatteryCharging,
          barClass:
            energy < 30
              ? 'from-indigo-500 to-amber-400'
              : 'from-sky-500 to-cyan-400',
        },
        {
          id: 'health',
          label: 'בריאות',
          value: health,
          icon: ShieldPlus,
          barClass: 'from-teal-500 to-emerald-400',
        },
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      dir="rtl"
      onClick={isBusyScene || gameActive ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`מרחב חיית המחמד ${petName}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[94vh] flex flex-col rounded-[28px] bg-[#FFFDF5] border-[3px] border-[#3F2312] shadow-[0_12px_0_rgba(63,35,18,0.45),0_26px_48px_rgba(15,23,42,0.58)] overflow-hidden text-[#3A2418]"
      >
        {/* Top Header */}
        <div className="shrink-0 px-4 py-2.5 bg-gradient-to-l from-[#FDE68A] via-[#FCD34D] to-[#F59E0B] border-b-[3px] border-[#3F2312] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-xl text-[#3A2006] truncate leading-tight">
                {petName}
              </h2>
              {ownerPet && (
                <span className="shrink-0 text-[11px] font-black font-num text-[#6B3E0A] tabular-nums">
                  רמה {ownerPet.friendshipLevel}
                </span>
              )}
            </div>
            <p className="text-[11px] font-bold text-[#6B3E0A] truncate">
              {isOwner
                ? ownerPet?.status === 'following'
                  ? `${speciesName} · עוקבת אחריך עכשיו`
                  : `${speciesName} · נחה במערה שלך`
                : `${speciesName} · של ${target.ownerUsername}`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isOwner && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 border-2 border-[#3F2312]/70 px-2.5 py-0.5 text-[11px] font-black font-num text-[#6B3E0A]">
                <GameCoinIcon className="w-3.5 h-3.5" />
                <span className="tabular-nums">{userCoins.toLocaleString('he-IL')}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={isBusyScene || gameActive}
              aria-label="סגור"
              className="w-8 h-8 rounded-full bg-[#FFFDF5] border-2 border-[#3F2312] text-[#3A2418] flex items-center justify-center hover:bg-[#FEF3C7] cursor-pointer shrink-0 disabled:opacity-45"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Illustrated Interactive Sanctuary Stage */}
        <div className="relative shrink-0 h-52 sm:h-60 border-b-[3px] border-[#3F2312] overflow-hidden select-none bg-[#1E293B]">
          <img
            src={stageBg}
            alt="רקע סביבת החיה"
            draggable={false}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
          />
          <div
            aria-hidden="true"
            className={`absolute inset-0 transition-colors duration-500 ${
              scenePhase === 'resting' || computedMood === 'sleepy'
                ? 'bg-indigo-950/35'
                : 'bg-gradient-to-t from-black/35 via-transparent to-black/20'
            }`}
          />

          {/* Top Stage Badges (rarity & live mood) */}
          <div className="absolute top-2.5 right-2.5 left-2.5 z-30 flex items-center justify-between gap-2 pointer-events-none">
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black border shadow-sm ${moodMeta.bg} ${moodMeta.color}`}
            >
              {moodMeta.label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold border shadow-sm ${rarityMeta.bg} ${rarityMeta.text} ${rarityMeta.border}`}
            >
              {PET_RARITY_LABELS[rarity]}
            </span>
          </div>

          {/* Speech / Event Ribbon */}
          {bannerMsg && (
            <div className="absolute top-10 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#FFFDF5]/95 border-2 border-[#3F2312] px-3.5 py-1 text-[11px] sm:text-xs font-black text-[#3A2006] shadow-lg whitespace-nowrap gz-pop-in">
              {bannerMsg}
            </div>
          )}

          {/* Floating Stat Gain Callout */}
          {floatingStat && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-40 rounded-full bg-emerald-600/95 border-2 border-white px-3 py-0.5 text-[11px] font-black text-white shadow-lg whitespace-nowrap gz-pop-in">
              {floatingStat}
            </div>
          )}

          {/* Sleeping zZ */}
          {(scenePhase === 'resting' || computedMood === 'sleepy') && !gameActive && (
            <div aria-hidden="true" className="absolute top-14 left-[44%] z-30 pointer-events-none">
              <span className="gz-zzz-float block text-lg font-black text-indigo-100 drop-shadow">z</span>
              <span
                className="gz-zzz-float block text-2xl font-black text-amber-200 drop-shadow -mt-3 mr-3"
                style={{ animationDelay: '0.65s' }}
              >
                Z
              </span>
            </div>
          )}

          {/* Hungry Thought Bubble */}
          {computedMood === 'hungry' && scenePhase === 'idle' && !gameActive && (
            <div className="absolute top-12 right-[28%] z-30 rounded-2xl bg-white/95 border-2 border-[#3F2312] px-2 py-1 shadow-md flex items-center gap-1 gz-pop-in pointer-events-none">
              <PetFoodIcon foodId="food_kibble" className="w-6 h-6" />
              <span className="text-[10px] font-black text-rose-700">רעב!</span>
            </div>
          )}

          {/* Food Effect Aura Pulse */}
          {(scenePhase === 'feed_happy' || scenePhase === 'eating') && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-10 w-44 h-44 rounded-full blur-xl gz-aura-pulse z-10"
              style={{ backgroundColor: effectAccent }}
            />
          )}

          {/* Ground Shadow */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 left-1/2 -translate-x-1/2 w-36 h-5 rounded-full bg-black/35 blur-[5px]"
          />

          {/* Player Avatar Entering Scene (Feed / Pet / Throw) */}
          {showPlayerAvatar && playerAvatar && (
            <div className="absolute right-4 sm:right-8 bottom-3 z-20 flex flex-col items-center pointer-events-none gz-player-approach">
              <WorldAvatar
                username={playerAvatar.username}
                level={playerAvatar.level}
                avatarSpecies={playerAvatar.avatarSpecies}
                avatarColor={playerAvatar.avatarColor}
                avatarEyeColor={playerAvatar.avatarEyeColor}
                avatarEyes={playerAvatar.avatarEyes}
                avatarExpression={playerAvatar.avatarExpression}
                avatarHat={playerAvatar.avatarHat}
                avatarOutfit={playerAvatar.avatarOutfit}
                avatarShirt={playerAvatar.avatarShirt}
                avatarPants={playerAvatar.avatarPants}
                avatarShoes={playerAvatar.avatarShoes}
                avatarGlasses={playerAvatar.avatarGlasses}
                avatarCostume={playerAvatar.avatarCostume}
                avatarAccessory={playerAvatar.avatarAccessory}
                size="md"
                showLabel={false}
                isSelf
              />
              {scenePhase === 'petting' && (
                <div
                  aria-hidden="true"
                  className="absolute -left-5 top-4 text-2xl gz-player-pat drop-shadow"
                >
                  ✋
                </div>
              )}
            </div>
          )}

          {/* Served Food Illustration flying from player to pet */}
          {(scenePhase === 'serving' || scenePhase === 'eating') && (
            <div
              className={`absolute bottom-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none ${
                scenePhase === 'serving' ? 'gz-feed-serve' : 'gz-feed-food-bob'
              }`}
            >
              <div className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.4)]">
                <PetFoodIcon foodId={activeFood.id} className="w-16 h-16" />
              </div>
            </div>
          )}

          {/* Eating Crumb Particles */}
          {scenePhase === 'eating' &&
            CRUMB_OFFSETS.map((c) => (
              <span
                key={c.id}
                aria-hidden="true"
                className="absolute bottom-16 left-1/2 w-2.5 h-2.5 rounded-full pointer-events-none z-30 gz-feed-crumb"
                style={
                  {
                    backgroundColor: c.color,
                    '--cx': `${c.cx}px`,
                    '--cy': `${c.cy}px`,
                  } as CSSProperties
                }
              />
            ))}

          {/* Happy Celebration Particles (Feed / Pet / Play Win) */}
          {(scenePhase === 'feed_happy' || scenePhase === 'pet_happy' || scenePhase === 'play_win') &&
            effectParticles.map((glyph, idx) => (
              <span
                key={`${glyph}-${idx}`}
                aria-hidden="true"
                className="absolute top-14 left-1/2 text-2xl pointer-events-none z-40 gz-feed-heart"
                style={
                  {
                    animationDelay: `${idx * 0.08}s`,
                    '--hx': `${(idx - 2.5) * 26}px`,
                    '--hy': `${-44 - (idx % 2) * 18}px`,
                  } as CSSProperties
                }
              >
                {scenePhase === 'pet_happy' ? '💖' : scenePhase === 'play_win' ? '🎉' : glyph}
              </span>
            ))}

          {/* Central Large Interactive Pet Sprite */}
          <button
            type="button"
            onClick={handlePetPoke}
            disabled={gameActive}
            aria-label={`לחץ לליטוף מהיר של ${petName}`}
            className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20 cursor-pointer focus:outline-none disabled:cursor-default"
          >
            <div className={petStageClass}>
              <PetSprite
                name={petName}
                imageUrl={imageUrl}
                moveStyle={moveStyle}
                size="lg"
                showName={false}
                fedAt={fedAt}
              />
            </div>
          </button>

          {/* Animated Play Toy Target inside the stage when mini-game is running */}
          {gameActive && (
            <button
              type="button"
              onClick={handleCatchToy}
              aria-label="תפוס את הצעצוע"
              className="absolute z-40 -translate-x-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/85 border-[3px] border-[#3F2312] shadow-[0_6px_16px_rgba(0,0,0,0.4)] hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer gz-pop-in"
              style={{ left: `${toyPos.x}%`, top: `${toyPos.y}%` }}
            >
              <PetToyIcon toyId={selectedToy} className="w-11 h-11" />
            </button>
          )}

          {/* Thrown toy arc FX during non-click chase */}
          {!gameActive && scenePhase === 'play_throw' && (
            <div className="absolute left-1/2 bottom-16 z-30 pointer-events-none gz-toy-arc">
              <PetToyIcon toyId={selectedToy} className="w-10 h-10" />
            </div>
          )}

          {/* Live Mini-Game Score/Timer Overlay */}
          {gameActive && (
            <div className="absolute bottom-2.5 right-3 left-3 z-40 flex items-center justify-between pointer-events-none">
              <span className="rounded-full bg-[#3F2312]/90 border-2 border-[#FDE68A] px-3 py-0.5 text-xs font-black text-[#FFF8E6] font-num">
                תפיסות: {gameScore}/5
              </span>
              <span className="rounded-full bg-amber-400 border-2 border-[#3F2312] px-3 py-0.5 text-xs font-black text-[#3F2312] font-num">
                {gameTimeLeft} שנ׳
              </span>
            </div>
          )}
        </div>

        {/* Graphical Stat Bars (always visible for owner) */}
        {ownerPet && (
          <div className="shrink-0 px-4 py-2.5 bg-[#FFF8E6] border-b-2 border-dashed border-[#D8C5A3] space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
              {statMeters.map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[#5C3F28]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {m.label}
                      </span>
                      <span className="font-num tabular-nums text-[#3A2006]">{m.value}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#E8D6B5] border border-[#3F2312]/45 overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-l ${m.barClass} transition-all duration-500`}
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Friendship XP Progress */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#6B4A31]">
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 fill-rose-500 text-rose-500" aria-hidden="true" />
                  חברות רמה {ownerPet.friendshipLevel}/{ownerPet.friendshipMaxLevel}
                </span>
                <span className="font-num tabular-nums">
                  {ownerPet.friendshipXpInLevel}/{ownerPet.friendshipXpForNext}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#E8D6B5] border border-[#3F2312]/45 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-rose-500 via-amber-400 to-yellow-300 transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (ownerPet.friendshipXpInLevel / Math.max(1, ownerPet.friendshipXpForNext)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Action Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border-2 border-rose-300 px-3 py-2 text-xs font-bold text-rose-800">
              {errorMsg}
            </div>
          )}

          {!isOwner ? (
            <div className="space-y-3 text-sm">
              <div className="rounded-2xl bg-[#FFF4D2]/70 border-2 border-[#D8C5A3] p-3.5 space-y-1.5 text-xs font-bold text-[#5C3F28]">
                <div className="flex justify-between gap-2">
                  <span>סוג:</span>
                  <span className="text-[#3A2418]">{speciesName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>בעלים:</span>
                  <span className="text-[#3A2418]">{target.ownerUsername}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>מצב רוח:</span>
                  <span className="text-[#3A2418]">{happiness}% ({moodMeta.label})</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>סגנון תנועה:</span>
                  <span className="text-[#3A2418]">{MOVE_STYLE_LABELS[moveStyle]}</span>
                </div>
                {'friendshipLevel' in target.pet && target.pet.friendshipLevel ? (
                  <div className="flex justify-between gap-2">
                    <span>רמת חברות עם הבעלים:</span>
                    <span className="font-num text-[#B45309]">{target.pet.friendshipLevel}</span>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[42px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E4D1AA] font-black text-xs cursor-pointer"
              >
                סגור
              </button>
            </div>
          ) : view === 'out_of_food' ? (
            <div className="space-y-3">
              <div className="rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-amber-50 to-orange-50 p-3.5 text-center space-y-1.5">
                <div className="flex justify-center">
                  <PetFoodIcon foodId="food_kibble" className="w-12 h-12" />
                </div>
                <h3 className="font-display text-lg text-[#78350F]">
                  אופס! נגמר האוכל במלאי שלך
                </h3>
                <p className="text-xs font-bold text-[#92400E]">
                  {petName} מחכה לחטיף טעים! אפשר לקנות כאן או להיכנס למחלקת המזון המלאה בדוגי-סטייל.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {recommendedFoods.map((food) => {
                  const canAfford = userCoins >= food.price;
                  const isBuying = buyingFoodId === food.id;
                  return (
                    <div
                      key={food.id}
                      className="rounded-2xl border-2 border-[#3F2312]/40 bg-white p-2.5 flex flex-col items-center text-center gap-1.5 shadow-sm"
                    >
                      <PetFoodIcon foodId={food.id} className="w-11 h-11" />
                      <div className="text-xs font-black text-[#3A2418] leading-tight">
                        {food.name}
                      </div>
                      <div className="text-[10px] font-bold text-[#6B4A31] tabular-nums">
                        +{food.hungerRestore} שובע · +{food.happinessBoost} שמחה
                      </div>
                      {onBuyFood && (
                        <button
                          type="button"
                          disabled={isBuying || !canAfford}
                          onClick={() => void handleBuyFoodItem(food.id, 1)}
                          className="w-full min-h-[32px] inline-flex items-center justify-center gap-1 rounded-lg border-2 border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#3A2006] text-[11px] font-black font-num cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <GameCoinIcon className="w-3.5 h-3.5" />
                          {isBuying ? '...' : `קנה (${food.price})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenFoodShop && ownerPet && (
                  <button
                    type="button"
                    onClick={() => onOpenFoodShop(ownerPet.id)}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white font-black text-xs sm:text-sm shadow-[0_3px_0_rgba(12,74,110,0.45)] cursor-pointer hover:brightness-105"
                  >
                    <Store className="w-4 h-4" aria-hidden="true" />
                    פתח חנות אוכל בדוגי-סטייל
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="px-4 min-h-[42px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E4D1AA] font-black text-xs cursor-pointer"
                >
                  חזרה לחיה
                </button>
              </div>
            </div>
          ) : view === 'feed' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#3A2418] flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                  בחר אוכל מהמלאי להאכלה
                </h3>
                <div className="flex items-center gap-1.5">
                  {cooldownLeftMs > 0 && (
                    <span className="text-[11px] font-black text-amber-900 font-num">
                      המתן {cooldownSec} שנ׳
                    </span>
                  )}
                  {onOpenFoodShop && ownerPet && (
                    <button
                      type="button"
                      onClick={() => onOpenFoodShop(ownerPet.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#3F2312] bg-sky-50 hover:bg-sky-100 text-sky-900 text-[11px] font-black cursor-pointer"
                    >
                      <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                      חנות אוכל
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pl-0.5">
                {PET_FOOD_CATALOG.map((food) => {
                  const qty = foodQtyMap[food.id] || 0;
                  const canAfford = userCoins >= food.price;
                  const isBuying = buyingFoodId === food.id;
                  return (
                    <div
                      key={food.id}
                      className={`rounded-2xl border-2 p-2.5 flex flex-col justify-between gap-2 shadow-sm transition-colors ${
                        qty > 0
                          ? 'border-[#3F2312]/55 bg-white'
                          : 'border-[#D8C5A3] bg-[#FAF4E8]/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="shrink-0">
                            <PetFoodIcon foodId={food.id} className="w-10 h-10" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-[#3A2418] leading-tight truncate">
                              {food.name}
                            </div>
                            <div className="text-[10px] font-bold text-[#8A6A46]">
                              {PET_FOOD_CATEGORY_LABELS[food.category]}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 text-[10px] font-black font-num ${
                            qty > 0 ? 'text-emerald-800' : 'text-slate-400'
                          }`}
                        >
                          ×{qty}
                        </span>
                      </div>

                      <div className="text-[10px] font-bold text-[#5C3F28] tabular-nums leading-snug">
                        +{food.hungerRestore} שובע · +{food.happinessBoost} שמחה · +{food.energyRestore} אנרגיה
                        {food.effectLabel && (
                          <span className="block text-purple-700 font-black">{food.effectLabel}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy || isBusyScene || qty <= 0 || cooldownLeftMs > 0}
                          onClick={() => void runAnimatedFeed(food.id)}
                          className="flex-1 min-h-[32px] rounded-lg border-2 border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#3A2006] text-[11px] font-black cursor-pointer hover:brightness-105 disabled:from-[#EDE0C4] disabled:to-[#EDE0C4] disabled:text-[#8A6A46] disabled:cursor-not-allowed"
                        >
                          האכל
                        </button>
                        {onBuyFood && (
                          <button
                            type="button"
                            disabled={isBuying || !canAfford}
                            onClick={() => void handleBuyFoodItem(food.id, 1)}
                            title={`קנה ${food.name} ב-${food.price} מטבעות`}
                            className="inline-flex items-center gap-0.5 min-h-[32px] px-2 rounded-lg border-2 border-[#3F2312] bg-sky-50 hover:bg-sky-100 text-sky-900 text-[10px] font-black font-num cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <GameCoinIcon className="w-3.5 h-3.5" />
                            {isBuying ? '...' : food.price}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy || isBusyScene || !canCoinFeed}
                  onClick={() => void runAnimatedFeed(undefined)}
                  className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#3F2312] bg-amber-100 hover:bg-amber-200 text-[#3F2312] text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  <span>האכלה מהירה</span>
                  <span className="inline-flex items-center gap-0.5 font-num">
                    <GameCoinIcon className="w-3.5 h-3.5" />
                    {PET_FEED_COST_COINS}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="px-4 min-h-[36px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E4D1AA] font-black text-xs cursor-pointer"
                >
                  חזרה
                </button>
              </div>
            </div>
          ) : view === 'play' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#3A2418] flex items-center gap-1.5">
                  <Gamepad2 className="w-4 h-4 text-violet-600" aria-hidden="true" />
                  מיני-משחק עם {petName}
                </h3>
                {playCooldownMs > 0 && !gameActive && (
                  <span className="text-[11px] font-black text-violet-800 font-num">
                    המתנה: {playCooldownSec} שנ׳
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TOY_OPTIONS.map((toy) => {
                  const selected = selectedToy === toy.id;
                  return (
                    <button
                      key={toy.id}
                      type="button"
                      disabled={gameActive}
                      onClick={() => setSelectedToy(toy.id)}
                      className={`rounded-2xl border-2 p-2.5 flex items-center gap-2.5 text-right cursor-pointer transition-all disabled:opacity-60 ${
                        selected
                          ? 'border-[#3F2312] bg-gradient-to-l from-amber-100 to-yellow-50 shadow-[0_3px_0_rgba(63,35,18,0.28)]'
                          : 'border-[#D8C5A3] bg-white hover:border-amber-400'
                      }`}
                    >
                      <PetToyIcon toyId={toy.id} className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#3A2418] truncate">{toy.name}</div>
                        <div className="text-[10px] font-bold text-[#6B4A31] leading-tight">
                          {toy.hint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {gameSummary && !gameActive && (
                <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 px-3 py-2 flex items-center justify-between text-xs font-black text-emerald-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" />
                    סיכום משחק: {gameSummary.score}/5 תפיסות!
                  </span>
                  <span className="text-emerald-700">מדדים עודכנו</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                {gameActive ? (
                  <div className="flex-1 min-h-[42px] rounded-xl border-2 border-violet-600 bg-violet-50 text-violet-900 text-xs font-black flex items-center justify-center">
                    לחץ על הצעצוע שעל המסך! ({gameScore}/5 · {gameTimeLeft} שנ׳)
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy || playCooldownMs > 0}
                    onClick={startPlayGame}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#A78BFA] to-[#7C3AED] text-white font-black text-sm shadow-[0_3px_0_rgba(76,29,149,0.45)] cursor-pointer hover:brightness-105 disabled:from-[#EDE0C4] disabled:to-[#EDE0C4] disabled:text-[#7A5638] disabled:cursor-not-allowed"
                  >
                    <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                    {playCooldownMs > 0 ? `נוח קצת (${playCooldownSec} שנ׳)` : 'התחל לשחק!'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={gameActive}
                  onClick={() => setView('menu')}
                  className="px-4 min-h-[42px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E4D1AA] font-black text-xs cursor-pointer disabled:opacity-50"
                >
                  חזרה
                </button>
              </div>
            </div>
          ) : view === 'rename' ? (
            <form onSubmit={(e) => void handleRenameSubmit(e)} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-extrabold text-[#5C3F28]">
                  שם חדש לחיית המחמד (עד 24 תווים)
                </span>
                <input
                  type="text"
                  maxLength={24}
                  autoFocus
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#3F2312] bg-white px-3 py-2 text-sm font-bold text-[#3A2418] focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy || !nameInput.trim()}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#34D399] to-[#059669] text-white font-black text-xs cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  שמור שם
                </button>
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="px-4 min-h-[40px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] font-black text-xs cursor-pointer"
                >
                  ביטול
                </button>
              </div>
            </form>
          ) : view === 'info' ? (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF4D2]/70 border-2 border-[#D8C5A3] p-3 space-y-1.5 text-xs font-bold text-[#5C3F28]">
                <div className="flex justify-between gap-2">
                  <span>מין / סוג:</span>
                  <span className="text-[#3A2418]">{speciesName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>נדירות:</span>
                  <span className="text-[#3A2418]">{PET_RARITY_LABELS[rarity]}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>אופי ותנועה:</span>
                  <span className="text-[#3A2418]">{MOVE_STYLE_LABELS[moveStyle]}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>פעמים שהואכלה:</span>
                  <span className="font-num text-[#3A2418]">{ownerPet?.feedCount || 0}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>משחקים / ליטופים:</span>
                  <span className="font-num text-[#3A2418]">
                    {ownerPet?.playCount || 0} / {ownerPet?.interactCount || 0}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>הצטרפה בתאריך:</span>
                  <span className="font-num text-[#3A2418]">
                    {ownerPet ? new Date(ownerPet.acquiredAt).toLocaleDateString('he-IL') : '—'}
                  </span>
                </div>
              </div>
              {ownerPet?.description && (
                <p className="text-xs font-medium text-[#6B4A31] leading-relaxed bg-white border border-[#E5D5B7] rounded-xl p-2.5">
                  {ownerPet.description}
                </p>
              )}
              <button
                type="button"
                onClick={() => setView('menu')}
                className="w-full min-h-[40px] rounded-xl border-2 border-[#3F2312] bg-[#EDE0C4] hover:bg-[#E4D1AA] font-black text-xs cursor-pointer"
              >
                חזרה לפעולות
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Primary Visual Interaction Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={busy || isBusyScene}
                  onClick={handleOpenFeed}
                  className="min-h-[68px] rounded-2xl border-2 border-[#3F2312] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#3A2006] font-black text-xs shadow-[0_3px_0_rgba(63,35,18,0.35)] hover:brightness-105 active:translate-y-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                  <span>האכלה</span>
                  <span className="text-[10px] font-bold font-num">
                    {totalFoodCount > 0 ? `×${totalFoodCount} במלאי` : 'חסר אוכל'}
                  </span>
                </button>

                {onInteract && (
                  <button
                    type="button"
                    disabled={busy || isBusyScene || interactCooldownMs > 0}
                    onClick={() => void runAnimatedPetting()}
                    className="min-h-[68px] rounded-2xl border-2 border-[#3F2312] bg-gradient-to-b from-[#FBCFE8] to-[#EC4899] text-white font-black text-xs shadow-[0_3px_0_rgba(131,24,67,0.35)] hover:brightness-105 active:translate-y-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:from-[#EDE0C4] disabled:to-[#EDE0C4] disabled:text-[#7A5638] disabled:cursor-not-allowed"
                  >
                    <Hand className="w-5 h-5" aria-hidden="true" />
                    <span>ליטוף</span>
                    <span className="text-[10px] font-bold font-num">
                      {interactCooldownMs > 0 ? `${interactCooldownSec} שנ׳` : '+לבבות'}
                    </span>
                  </button>
                )}

                {onPlay && (
                  <button
                    type="button"
                    disabled={busy || isBusyScene}
                    onClick={() => {
                      setErrorMsg(null);
                      setGameSummary(null);
                      setView('play');
                    }}
                    className="min-h-[68px] rounded-2xl border-2 border-[#3F2312] bg-gradient-to-b from-[#C4B5FD] to-[#7C3AED] text-white font-black text-xs shadow-[0_3px_0_rgba(76,29,149,0.35)] hover:brightness-105 active:translate-y-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Gamepad2 className="w-5 h-5" aria-hidden="true" />
                    <span>משחק</span>
                    <span className="text-[10px] font-bold font-num">
                      {playCooldownMs > 0 ? `${playCooldownSec} שנ׳` : 'מיני-משחק'}
                    </span>
                  </button>
                )}

                {onRest && (
                  <button
                    type="button"
                    disabled={busy || isBusyScene || restCooldownMs > 0}
                    onClick={() => void runRestScene()}
                    className="min-h-[68px] rounded-2xl border-2 border-[#3F2312] bg-gradient-to-b from-[#93C5FD] to-[#3B82F6] text-white font-black text-xs shadow-[0_3px_0_rgba(30,58,138,0.35)] hover:brightness-105 active:translate-y-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:from-[#EDE0C4] disabled:to-[#EDE0C4] disabled:text-[#7A5638] disabled:cursor-not-allowed"
                  >
                    <Moon className="w-5 h-5" aria-hidden="true" />
                    <span>מנוחה</span>
                    <span className="text-[10px] font-bold font-num">
                      {restCooldownMs > 0 ? `${restCooldownSec} שנ׳` : '+אנרגיה'}
                    </span>
                  </button>
                )}
              </div>

              {/* Follow / Home toggle */}
              {ownerPet?.status === 'following' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onSendHome(ownerPet.id);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#60A5FA] to-[#2563EB] text-white font-black text-xs sm:text-sm shadow-[0_3px_0_rgba(30,58,138,0.35)] hover:brightness-105 cursor-pointer disabled:opacity-50"
                >
                  <Home className="w-4 h-4" />
                  שלח הביתה (למערה)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !ownerPet}
                  onClick={async () => {
                    if (!ownerPet) return;
                    setBusy(true);
                    try {
                      await onActivate(ownerPet.id);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#3F2312] bg-gradient-to-b from-[#34D399] to-[#059669] text-white font-black text-xs sm:text-sm shadow-[0_3px_0_rgba(6,78,59,0.35)] hover:brightness-105 cursor-pointer disabled:opacity-50"
                >
                  <Footprints className="w-4 h-4" />
                  בוא אחריי!
                </button>
              )}

              {/* Utility row */}
              <div className="grid grid-cols-3 gap-2">
                {onOpenFoodShop && ownerPet && (
                  <button
                    type="button"
                    onClick={() => onOpenFoodShop(ownerPet.id)}
                    className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl border-2 border-[#3F2312] bg-sky-50 hover:bg-sky-100 text-sky-950 font-black text-xs cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                    חנות אוכל
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView('rename')}
                  className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl border-2 border-[#3F2312] bg-white hover:bg-[#FEF3C7] text-[#3A2418] font-black text-xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#D97706]" />
                  שנה שם
                </button>
                <button
                  type="button"
                  onClick={() => setView('info')}
                  className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-xl border-2 border-[#3F2312] bg-white hover:bg-[#EFF6FF] text-[#3A2418] font-black text-xs cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 text-[#0284C7]" />
                  פרטים
                </button>
              </div>

              <div className="pt-0.5 flex items-center justify-center gap-1 text-[10px] font-bold text-[#8A6A46]">
                <Sparkles className="w-3 h-3 text-[#D97706]" />
                <span>לחץ על החיה כדי להפתיע אותה, או טייל איתה להעלאת רמת החברות!</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
