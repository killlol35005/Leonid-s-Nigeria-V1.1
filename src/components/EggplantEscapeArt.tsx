import type { ReactNode } from 'react';
import { OFIR_PORTRAIT_SRC, type ChestTier, type EggplantScreenState } from '../game/eggplantEscape/types';

/** Real transparent PNG asset map for the 5 shop upgrades (zero duplicates). */
export const UPGRADE_ART_SRC: Record<string, string> = {
  magnet: '/assets/eggplant_escape/ui_upg_magnet.png',
  shield: '/assets/eggplant_escape/ui_upg_shield.png',
  wings: '/assets/eggplant_escape/ui_upg_wings.png',
  coinBonus: '/assets/eggplant_escape/ui_upg_coin_blessing.png',
  crystalBonus: '/assets/eggplant_escape/ui_upg_crystal_eyes.png',
};

export const UPGRADE_ELEMENT_META: Record<
  string,
  { glow: string; ring: string; statHint: (lvl: number) => string; powerLabel: string }
> = {
  magnet: {
    glow: 'rgba(34,211,238,0.48)',
    ring: '#22D3EE',
    powerLabel: 'טווח ומשך משיכה',
    statHint: (l) => `${6 + l * 2} ש׳ · טווח +${l * 18}%`,
  },
  shield: {
    glow: 'rgba(52,211,153,0.48)',
    ring: '#34D399',
    powerLabel: 'חוזק ומשך הגנה',
    statHint: (l) => `${5 + l * 1.5} ש׳ · חסימת מכשול`,
  },
  wings: {
    glow: 'rgba(251,191,36,0.5)',
    ring: '#FBBF24',
    powerLabel: 'זמן תעופה ומהירות',
    statHint: (l) => `${4 + l * 1.2} ש׳ · הרחקת אלעד`,
  },
  coinBonus: {
    glow: 'rgba(250,204,21,0.55)',
    ring: '#FACC15',
    powerLabel: 'מכפיל ערך מטבעות',
    statHint: (l) => `+${(l - 1) * 15}% ערך לכל מטבע`,
  },
  crystalBonus: {
    glow: 'rgba(232,121,249,0.52)',
    ring: '#E879F9',
    powerLabel: 'סיכוי קריסטלים ותיבות',
    statHint: (l) => `+${(l - 1) * 12}% שלל נדיר`,
  },
};

/** Distinct transparent PNG asset map for all 4 treasure chest tiers. */
export const CHEST_ART_SRC: Record<ChestTier, string> = {
  common: '/assets/eggplant_escape/chest_closed.png',
  magic: '/assets/eggplant_escape/ui_chest_magic.png',
  legendary: '/assets/eggplant_escape/ui_chest_legendary.png',
  secret: '/assets/eggplant_escape/ui_chest_secret.png',
};

export const CHEST_OPEN_ART_SRC: Record<ChestTier, string> = {
  common: '/assets/eggplant_escape/chest_open.png',
  magic: '/assets/eggplant_escape/ui_chest_magic.png',
  legendary: '/assets/eggplant_escape/ui_chest_legendary.png',
  secret: '/assets/eggplant_escape/ui_chest_secret.png',
};

/** Crisp transparent cutout temple gold coin. */
export function TempleCoinArt({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <img
      src="/assets/eggplant_escape/ui_coin.png"
      alt="מטבע זהב"
      draggable={false}
      referrerPolicy="no-referrer"
      className={`inline-block shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)] ${className}`}
    />
  );
}

/** Crisp temple crystal pickup illustration. */
export function TempleCrystalArt({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <img
      src="/assets/eggplant_escape/pickup_crystal.png"
      alt="קריסטל"
      draggable={false}
      referrerPolicy="no-referrer"
      className={`inline-block shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(192,132,252,0.55)] ${className}`}
    />
  );
}

/** Distinct visual treatment for every single statue level 1..5. */
export function StatueLevelArt({
  level,
  alt,
  className = 'w-20 h-20',
  withHalo = false,
}: {
  level: number;
  alt: string;
  className?: string;
  withHalo?: boolean;
}) {
  const src =
    level >= 5
      ? '/assets/eggplant_escape/statue_lv5.png'
      : level >= 3
        ? '/assets/eggplant_escape/statue_lv3.png'
        : '/assets/eggplant_escape/statue_lv1.png';

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {withHalo && (
        <span
          aria-hidden="true"
          className="ee-halo-spin pointer-events-none absolute -inset-4 rounded-full opacity-55"
          style={{
            background:
              level >= 5
                ? 'conic-gradient(from 0deg, transparent 0deg, rgba(254,240,138,0.65) 18deg, transparent 36deg, transparent 72deg, rgba(232,121,249,0.5) 90deg, transparent 108deg, transparent 180deg, rgba(254,240,138,0.65) 198deg, transparent 216deg, transparent 252deg, rgba(103,232,249,0.5) 270deg, transparent 288deg)'
                : 'conic-gradient(from 0deg, transparent 0deg, rgba(254,240,138,0.45) 20deg, transparent 42deg, transparent 120deg, rgba(250,204,21,0.42) 140deg, transparent 162deg, transparent 240deg, rgba(254,240,138,0.45) 260deg, transparent 282deg)',
            WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
            maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
          }}
        />
      )}
      {level === 4 && (
        <img
          src="/assets/eggplant_escape/ui_upg_wings.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-x-[-28%] top-[10%] w-[156%] max-w-none object-contain opacity-90 drop-shadow-[0_0_12px_rgba(250,204,21,0.65)]"
        />
      )}
      <img
        src={src}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`relative z-10 h-full w-full object-contain ${
          level === 2
            ? 'drop-shadow-[0_0_14px_rgba(192,132,252,0.85)]'
            : level >= 5
              ? 'drop-shadow-[0_0_18px_rgba(254,240,138,0.9)]'
              : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]'
        }`}
      />
      {level === 2 && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[18%] top-[36%] z-20 h-3 w-3 rotate-45 rounded-[2px] border border-white bg-[#C084FC] shadow-[0_0_8px_#C084FC]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[16%] bottom-[30%] z-20 h-2.5 w-2.5 rotate-45 rounded-[2px] border border-white bg-[#E879F9] shadow-[0_0_8px_#E879F9]"
          />
        </>
      )}
    </div>
  );
}

/** Unique illustrated art for EVERY cosmetic item (19 items — zero repeats). */
export function CosmeticArt({ id, name, className = 'w-20 h-20' }: { id: string; name: string; className?: string }) {
  if (id === 'ofir') {
    return (
      <img
        src={OFIR_PORTRAIT_SRC}
        alt={name}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`${className} object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]`}
      />
    );
  }

  let svg: ReactNode;
  switch (id) {
    /* ---------- CHARACTERS ---------- */
    case 'prof_eggplant':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_5px_10px_rgba(0,0,0,0.55)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeProfCloak" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#3B0764" />
            </linearGradient>
            <linearGradient id="eeProfGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Cloak shoulders */}
          <path d="M16 86 C18 60 32 52 48 52 C64 52 78 60 80 86 Z" fill="url(#eeProfCloak)" stroke="#1E0633" strokeWidth="3.5" />
          <path d="M28 54 L48 76 L68 54" fill="none" stroke="url(#eeProfGold)" strokeWidth="4" strokeLinecap="round" />
          {/* Eggplant brooch */}
          <ellipse cx="48" cy="69" rx="6" ry="8" fill="#581C87" stroke="#FEF08A" strokeWidth="2" />
          <path d="M44 61 Q48 57 52 61" stroke="#4ADE80" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {/* Head */}
          <circle cx="48" cy="40" r="16" fill="#FCD6B5" stroke="#2B0942" strokeWidth="3" />
          {/* Mystery mustache & beard */}
          <path d="M36 46 Q48 54 60 46 Q57 59 48 61 Q39 59 36 46 Z" fill="#4C1D95" stroke="#1E0633" strokeWidth="2" />
          {/* Glowing monocle */}
          <circle cx="54" cy="39" r="6" fill="rgba(103,232,249,0.45)" stroke="#FEF08A" strokeWidth="2.5" />
          <circle cx="41" cy="39" r="2.2" fill="#1E0633" />
          <circle cx="54" cy="39" r="2" fill="#1E0633" />
          {/* Curved plum wizard-professor hat */}
          <path d="M20 30 Q48 22 76 30 Q68 34 48 34 Q28 34 20 30 Z" fill="#581C87" stroke="#1E0633" strokeWidth="3" />
          <path d="M30 28 Q34 8 58 10 Q48 16 56 26 Z" fill="url(#eeProfCloak)" stroke="#1E0633" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 26 Q48 21 65 26" stroke="#FEF08A" strokeWidth="3.5" fill="none" />
          <circle cx="59" cy="11" r="3.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1.5" />
        </svg>
      );
      break;
    case 'liora_explorer':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_5px_10px_rgba(0,0,0,0.55)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeLioraJacket" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#115E59" />
            </linearGradient>
          </defs>
          {/* Jacket & scarf */}
          <path d="M18 86 C20 62 32 54 48 54 C64 54 76 62 78 86 Z" fill="url(#eeLioraJacket)" stroke="#0A2E2B" strokeWidth="3.5" />
          <path d="M33 54 Q48 64 63 54 L68 65 Q48 72 28 65 Z" fill="#F59E0B" stroke="#451A03" strokeWidth="2.5" />
          <path d="M56 64 L64 80 L55 78 Z" fill="#FBBF24" stroke="#451A03" strokeWidth="2" />
          {/* Ponytail */}
          <path d="M62 34 Q82 32 78 58 Q70 50 62 46 Z" fill="#5C2D14" stroke="#240D04" strokeWidth="2.5" />
          {/* Face */}
          <circle cx="48" cy="40" r="16" fill="#FAD2B0" stroke="#240D04" strokeWidth="3" />
          <path d="M32 38 Q36 22 50 24 Q64 25 64 38 Q56 30 48 31 Q38 31 32 38 Z" fill="#6B3418" stroke="#240D04" strokeWidth="2.5" />
          <circle cx="42" cy="40" r="2.4" fill="#1F120A" />
          <circle cx="54" cy="40" r="2.4" fill="#1F120A" />
          <path d="M43 47 Q48 51 53 47" stroke="#7C2D12" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          {/* Explorer headband + compass pendant */}
          <path d="M32 32 Q48 27 64 32" stroke="#2DD4BF" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="48" cy="76" r="6" fill="#FEF08A" stroke="#78350F" strokeWidth="2.2" />
          <path d="M48 72 L50 76 L48 80 L46 76 Z" fill="#DC2626" />
        </svg>
      );
      break;
    case 'golden_gladiator':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_5px_10px_rgba(0,0,0,0.6)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeGladGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Red-purple plume crest */}
          <path d="M48 6 C26 6 20 20 22 30 L34 26 Q48 16 64 26 L74 30 C76 18 68 6 48 6 Z" fill="#DC2626" stroke="#450A0A" strokeWidth="3" />
          {/* Armor shoulders */}
          <path d="M12 86 C14 58 30 52 48 52 C66 52 82 58 84 86 Z" fill="url(#eeGladGold)" stroke="#451A03" strokeWidth="3.5" />
          <path d="M18 64 Q26 50 38 58 L30 74 Z" fill="#FDE047" stroke="#451A03" strokeWidth="2.5" />
          <path d="M78 64 Q70 50 58 58 L66 74 Z" fill="#FDE047" stroke="#451A03" strokeWidth="2.5" />
          {/* Eggplant chest gem */}
          <path d="M48 60 L56 69 L48 80 L40 69 Z" fill="#7E22CE" stroke="#FFFBEB" strokeWidth="2.2" />
          {/* Golden Gladiator Helm */}
          <path d="M28 40 C28 24 38 18 48 18 C58 18 68 24 68 40 L65 56 Q48 63 31 56 Z" fill="url(#eeGladGold)" stroke="#451A03" strokeWidth="3.2" />
          {/* Visor T-slot */}
          <path d="M35 37 H61 V43 H51 V55 H45 V43 H35 Z" fill="#2B0942" />
          <circle cx="41" cy="40" r="2" fill="#FEF08A" />
          <circle cx="55" cy="40" r="2" fill="#FEF08A" />
        </svg>
      );
      break;
    case 'cosmic_runner':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_5px_12px_rgba(56,189,248,0.65)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeCosSuit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <linearGradient id="eeCosVisor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          {/* Orbit ring */}
          <ellipse cx="48" cy="48" rx="40" ry="12" transform="rotate(-18 48 48)" fill="none" stroke="#67E8F9" strokeWidth="2.5" strokeDasharray="6 4" opacity="0.8" />
          {/* Suit */}
          <path d="M18 86 C20 60 32 54 48 54 C64 54 76 60 78 86 Z" fill="url(#eeCosSuit)" stroke="#0F172A" strokeWidth="3.5" />
          <circle cx="48" cy="70" r="7" fill="#0F172A" stroke="#67E8F9" strokeWidth="2.5" />
          <path d="M48 64 L50 70 L48 76 L46 70 Z" fill="#FDE047" />
          {/* Helmet */}
          <circle cx="48" cy="39" r="20" fill="#E0F2FE" stroke="#1E3A8A" strokeWidth="3.5" />
          <rect x="33" y="29" width="30" height="19" rx="9" fill="url(#eeCosVisor)" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M38 33 Q44 31 48 33" stroke="white" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.85" />
          {/* Orbit stars */}
          <path d="M16 26 L18 31 L23 33 L18 35 L16 40 L14 35 L9 33 L14 31 Z" fill="#FEF08A" />
          <path d="M80 18 L81.5 22 L85.5 23.5 L81.5 25 L80 29 L78.5 25 L74.5 23.5 L78.5 22 Z" fill="#67E8F9" />
        </svg>
      );
      break;

    /* ---------- HATS ---------- */
    case 'fedora':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" role="img" aria-label={name}>
          <path d="M10 62 Q48 80 86 62 Q82 50 68 48 L28 48 Q14 50 10 62 Z" fill="#6B3A14" stroke="#240F03" strokeWidth="3.5" />
          <path d="M26 52 L32 24 Q48 16 64 24 L70 52 Q48 62 26 52 Z" fill="#924F1B" stroke="#240F03" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M38 22 Q48 32 58 22" fill="none" stroke="#451A03" strokeWidth="3" strokeLinecap="round" />
          <path d="M27 47 Q48 56 69 47 L68 54 Q48 63 28 54 Z" fill="#3B1805" stroke="#240F03" strokeWidth="2" />
          <rect x="42" y="49" width="12" height="8" rx="2" fill="#FACC15" stroke="#451A03" strokeWidth="2" />
        </svg>
      );
      break;
    case 'mini_crown':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_12px_rgba(250,204,21,0.6)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeMiniCrown" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="60%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <path d="M16 68 L12 30 L34 48 L48 20 L62 48 L84 30 L80 68 Q48 76 16 68 Z" fill="url(#eeMiniCrown)" stroke="#451A03" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="12" cy="28" r="4.5" fill="#FEF08A" stroke="#451A03" strokeWidth="2" />
          <circle cx="48" cy="18" r="5.5" fill="#FEF08A" stroke="#451A03" strokeWidth="2" />
          <circle cx="84" cy="28" r="4.5" fill="#FEF08A" stroke="#451A03" strokeWidth="2" />
          <ellipse cx="48" cy="56" rx="7" ry="9" fill="#9333EA" stroke="#FFFBEB" strokeWidth="2.5" />
          <circle cx="29" cy="59" r="4.5" fill="#22D3EE" stroke="#FFFBEB" strokeWidth="2" />
          <circle cx="67" cy="59" r="4.5" fill="#F43F5E" stroke="#FFFBEB" strokeWidth="2" />
        </svg>
      );
      break;
    case 'crystal_helm':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_14px_rgba(34,211,238,0.65)]" role="img" aria-label={name}>
          <path d="M22 66 L16 38 L34 24 L48 12 L62 24 L80 38 L74 66 Q48 76 22 66 Z" fill="#0891B2" stroke="#083344" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M48 12 L34 24 L36 66 L48 72 Z" fill="#67E8F9" opacity="0.85" />
          <path d="M48 12 L62 24 L60 66 L48 72 Z" fill="#22D3EE" opacity="0.7" />
          <path d="M48 12 L48 72" stroke="#ECFEFF" strokeWidth="2.5" />
          <path d="M22 50 Q48 58 74 50" stroke="#FACC15" strokeWidth="5" fill="none" />
          <path d="M48 32 L54 42 L48 52 L42 42 Z" fill="#E879F9" stroke="#FFFBEB" strokeWidth="2" />
        </svg>
      );
      break;
    case 'viking_helm':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" role="img" aria-label={name}>
          {/* Ivory horns */}
          <path d="M24 44 C8 40 6 20 14 14 C16 26 20 32 30 34 Z" fill="#FEF3C7" stroke="#451A03" strokeWidth="3" strokeLinejoin="round" />
          <path d="M72 44 C88 40 90 20 82 14 C80 26 76 32 66 34 Z" fill="#FEF3C7" stroke="#451A03" strokeWidth="3" strokeLinejoin="round" />
          {/* Steel dome */}
          <path d="M22 64 C22 34 32 22 48 22 C64 22 74 34 74 64 Z" fill="#94A3B8" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M44 22 H52 V64 H44 Z" fill="#FACC15" stroke="#451A03" strokeWidth="2.5" />
          <rect x="20" y="56" width="56" height="11" rx="4" fill="#F59E0B" stroke="#451A03" strokeWidth="3" />
          <circle cx="30" cy="61.5" r="2.2" fill="#FFFBEB" />
          <circle cx="66" cy="61.5" r="2.2" fill="#FFFBEB" />
        </svg>
      );
      break;
    case 'none_hat':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full opacity-90" role="img" aria-label={name}>
          <circle cx="48" cy="48" r="32" fill="#3B155C" stroke="#D8B4FE" strokeWidth="3" strokeDasharray="6 5" />
          <path d="M26 44 Q40 36 52 44 T72 42" fill="none" stroke="#E9D5FF" strokeWidth="4" strokeLinecap="round" />
          <path d="M30 56 Q44 48 56 56 T68 54" fill="none" stroke="#A78BFA" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
      break;

    /* ---------- GLASSES ---------- */
    case 'gold_round':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_12px_rgba(250,204,21,0.55)]" role="img" aria-label={name}>
          <circle cx="31" cy="50" r="17" fill="rgba(168,85,247,0.35)" stroke="#FACC15" strokeWidth="5.5" />
          <circle cx="65" cy="50" r="17" fill="rgba(168,85,247,0.35)" stroke="#FACC15" strokeWidth="5.5" />
          <path d="M48 48 Q48 40 48 48 M46 46 Q48 41 50 46" fill="none" stroke="#FEF08A" strokeWidth="5" strokeLinecap="round" />
          <path d="M14 48 L6 42 M82 48 L90 42" stroke="#FACC15" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M23 43 Q29 37 35 40" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.85" />
          <path d="M57 43 Q63 37 69 40" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.85" />
        </svg>
      );
      break;
    case 'cool_shades':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]" role="img" aria-label={name}>
          <defs>
            <linearGradient id="eeShadeLens" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="65%" stopColor="#7C2D12" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>
          <path d="M10 38 H86 L82 44 H76 L72 60 Q58 66 50 56 L48 46 L46 56 Q38 66 24 60 L20 44 H14 Z" fill="url(#eeShadeLens)" stroke="#F8FAFC" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 43 L34 55" stroke="rgba(255,255,255,0.55)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M56 43 L68 55" stroke="rgba(255,255,255,0.55)" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
      break;
    case 'crystal_goggles':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_14px_rgba(192,132,252,0.65)]" role="img" aria-label={name}>
          <rect x="6" y="42" width="84" height="14" rx="6" fill="#581C87" stroke="#1E0633" strokeWidth="3" />
          <circle cx="31" cy="49" r="19" fill="#B45309" stroke="#FEF08A" strokeWidth="3.5" />
          <circle cx="65" cy="49" r="19" fill="#B45309" stroke="#FEF08A" strokeWidth="3.5" />
          <circle cx="31" cy="49" r="12" fill="#22D3EE" stroke="#083344" strokeWidth="2.5" />
          <circle cx="65" cy="49" r="12" fill="#E879F9" stroke="#4A044E" strokeWidth="2.5" />
          <path d="M26 42 L31 49 M60 42 L65 49" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
          <path d="M44 49 H52" stroke="#FEF08A" strokeWidth="5" />
        </svg>
      );
      break;
    case 'none_glasses':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full opacity-90" role="img" aria-label={name}>
          <ellipse cx="34" cy="48" rx="12" ry="9" fill="#FFFBEB" stroke="#4C1D95" strokeWidth="3" />
          <ellipse cx="62" cy="48" rx="12" ry="9" fill="#FFFBEB" stroke="#4C1D95" strokeWidth="3" />
          <circle cx="34" cy="48" r="5" fill="#4C1D95" />
          <circle cx="62" cy="48" r="5" fill="#4C1D95" />
          <circle cx="36" cy="46" r="1.8" fill="white" />
          <circle cx="64" cy="46" r="1.8" fill="white" />
        </svg>
      );
      break;

    /* ---------- TRAILS ---------- */
    case 'gold_dust':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_4px_12px_rgba(250,204,21,0.65)]" role="img" aria-label={name}>
          <path d="M12 72 Q34 62 48 44 T84 22" fill="none" stroke="#FDE047" strokeWidth="8" strokeLinecap="round" opacity="0.45" />
          <path d="M14 70 Q36 58 50 42 T82 22" fill="none" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
          {[
            [24, 62, 7],
            [44, 48, 8],
            [62, 32, 6],
            [78, 22, 5],
            [36, 70, 5],
            [58, 52, 4],
          ].map(([cx, cy, r], i) => (
            <path
              key={i}
              d={`M${cx} ${cy - r} L${cx + r * 0.35} ${cy - r * 0.35} L${cx + r} ${cy} L${cx + r * 0.35} ${cy + r * 0.35} L${cx} ${cy + r} L${cx - r * 0.35} ${cy + r * 0.35} L${cx - r} ${cy} L${cx - r * 0.35} ${cy - r * 0.35} Z`}
              fill={i % 2 === 0 ? '#FEF08A' : '#F59E0B'}
            />
          ))}
        </svg>
      );
      break;
    case 'violet_sparks':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_4px_14px_rgba(192,132,252,0.75)]" role="img" aria-label={name}>
          <path d="M16 74 L38 52 L32 46 L58 26 L54 20 L80 14 L60 40 L66 46 L38 66 L44 72 Z" fill="#C084FC" stroke="#FFFBEB" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M22 68 L44 48 L66 28" fill="none" stroke="#F5D0FE" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
      break;
    case 'lava_embers':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_4px_14px_rgba(249,115,22,0.75)]" role="img" aria-label={name}>
          <path d="M18 76 C26 48 44 48 48 16 C64 38 72 48 76 76 C66 84 30 84 18 76 Z" fill="#F97316" stroke="#431407" strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 76 C36 58 46 54 48 34 C58 50 62 58 64 76 Z" fill="#FEF08A" />
          <circle cx="24" cy="30" r="4.5" fill="#FDE047" />
          <circle cx="72" cy="26" r="5" fill="#FB923C" />
          <circle cx="64" cy="14" r="3" fill="#FEF08A" />
        </svg>
      );
      break;
    case 'rainbow_prism':
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_4px_14px_rgba(236,72,153,0.65)]" role="img" aria-label={name}>
          {[
            ['#EC4899', 0],
            ['#FACC15', 7],
            ['#34D399', 14],
            ['#22D3EE', 21],
            ['#A855F7', 28],
          ].map(([c, offset]) => (
            <path
              key={c as string}
              d={`M10 ${56 + (offset as number) - 10} Q48 ${18 + (offset as number)} 86 ${48 + (offset as number) - 10}`}
              fill="none"
              stroke={c as string}
              strokeWidth="6"
              strokeLinecap="round"
            />
          ))}
          <path d="M48 32 L56 48 L48 64 L40 48 Z" fill="white" stroke="#4C1D95" strokeWidth="2.5" opacity="0.95" />
        </svg>
      );
      break;
    default:
      svg = (
        <svg viewBox="0 0 96 96" className="h-full w-full opacity-90" role="img" aria-label={name}>
          <ellipse cx="34" cy="58" rx="9" ry="14" transform="rotate(-18 34 58)" fill="#6D28D9" stroke="#DDD6FE" strokeWidth="2.5" />
          <ellipse cx="62" cy="40" rx="9" ry="14" transform="rotate(14 62 40)" fill="#6D28D9" stroke="#DDD6FE" strokeWidth="2.5" />
        </svg>
      );
      break;
  }

  return <div className={`flex items-center justify-center ${className}`}>{svg}</div>;
}

/** Unique sculpted medal / trophy SVG for EVERY one of the 10 achievements. */
export function AchievementMedalArt({
  id,
  unlocked,
  name,
  className = 'w-16 h-16',
}: {
  id: string;
  unlocked: boolean;
  name: string;
  className?: string;
}) {
  const palette: Record<string, { ribbon: string; rim: string; core: string; glyph: ReactNode }> = {
    first_escape: {
      ribbon: '#B45309',
      rim: '#FDE68A',
      core: '#78350F',
      glyph: <path d="M36 58 V38 H60 V58 M44 58 V46 H52 V58 M48 28 L34 38 H62 Z" fill="#FEF08A" stroke="#451A03" strokeWidth="2" />,
    },
    runner_500: {
      ribbon: '#0284C7',
      rim: '#FDE047',
      core: '#0C4A6E',
      glyph: (
        <>
          <circle cx="48" cy="46" r="11" fill="none" stroke="#FEF08A" strokeWidth="3" />
          <path d="M48 33 L52 46 L48 59 L44 46 Z" fill="#67E8F9" />
        </>
      ),
    },
    runner_1500: {
      ribbon: '#DC2626',
      rim: '#FEF08A',
      core: '#7F1D1D',
      glyph: <path d="M28 52 Q48 60 68 52 L64 46 H32 Z M34 46 L38 34 Q48 29 58 34 L62 46 Z" fill="#FEF08A" stroke="#451A03" strokeWidth="2.2" />,
    },
    score_5000: {
      ribbon: '#7E22CE',
      rim: '#FEF08A',
      core: '#3B0764',
      glyph: <path d="M48 27 L54 40 L68 42 L57 51 L60 65 L48 57 L36 65 L39 51 L28 42 L42 40 Z" fill="#FEF08A" stroke="#451A03" strokeWidth="2.2" />,
    },
    coins_1000: {
      ribbon: '#CA8A04',
      rim: '#FFFBEB',
      core: '#713F12',
      glyph: (
        <>
          <circle cx="41" cy="50" r="10" fill="#FACC15" stroke="#451A03" strokeWidth="2.2" />
          <circle cx="55" cy="44" r="10" fill="#FEF08A" stroke="#451A03" strokeWidth="2.2" />
          <path d="M55 39 V49" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ),
    },
    chests_10: {
      ribbon: '#059669',
      rim: '#FDE047',
      core: '#064E3B',
      glyph: (
        <>
          <rect x="33" y="40" width="30" height="20" rx="3" fill="#D97706" stroke="#FFFBEB" strokeWidth="2.2" />
          <path d="M33 48 H63" stroke="#FEF08A" strokeWidth="3" />
          <circle cx="48" cy="48" r="3.5" fill="#FEF08A" />
        </>
      ),
    },
    relic_3: {
      ribbon: '#0891B2',
      rim: '#67E8F9',
      core: '#164E63',
      glyph: <ellipse cx="48" cy="46" rx="9" ry="13" fill="#A855F7" stroke="#FEF08A" strokeWidth="2.5" />,
    },
    statue_3: {
      ribbon: '#9333EA',
      rim: '#FEF08A',
      core: '#4C1D95',
      glyph: <path d="M34 54 L32 36 L42 44 L48 30 L54 44 L64 36 L62 54 Z" fill="#FEF08A" stroke="#451A03" strokeWidth="2.2" strokeLinejoin="round" />,
    },
    runs_15: {
      ribbon: '#EA580C',
      rim: '#FDE047',
      core: '#7C2D12',
      glyph: <path d="M34 56 C38 42 46 38 48 26 C56 36 60 44 62 56 Z" fill="#FEF08A" stroke="#7C2D12" strokeWidth="2" />,
    },
    crystals_25: {
      ribbon: '#C026D3',
      rim: '#F5D0FE',
      core: '#581C87',
      glyph: <path d="M48 27 L62 45 L48 64 L34 45 Z" fill="#67E8F9" stroke="#FFFBEB" strokeWidth="2.5" strokeLinejoin="round" />,
    },
  };

  const p = palette[id] || palette.first_escape;

  return (
    <div className={`relative shrink-0 ${className} ${unlocked ? '' : 'grayscale opacity-50'}`}>
      <svg viewBox="0 0 96 96" className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]" role="img" aria-label={name}>
        {/* Hanging silk ribbon tails */}
        <path d="M32 62 L24 90 L38 82 L44 90 L46 66 Z" fill={p.ribbon} stroke="#1E0633" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M64 62 L72 90 L58 82 L52 90 L50 66 Z" fill={p.ribbon} stroke="#1E0633" strokeWidth="2.5" strokeLinejoin="round" />
        {/* Sculpted scalloped outer medallion rim */}
        <circle cx="48" cy="45" r="28" fill={p.rim} stroke="#3A1604" strokeWidth="3.5" />
        <circle cx="48" cy="45" r="22" fill={p.core} stroke="#FFFBEB" strokeWidth="1.8" strokeOpacity="0.6" />
        {p.glyph}
        {/* Subtle specular highlight arc */}
        <path d="M30 29 Q46 18 65 28" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      </svg>
    </div>
  );
}

/** Visual scene vignette for daily mission parchment scrolls based on mission metric. */
export function MissionSceneArt({ metric }: { metric: 'distance' | 'coins' | 'chests' | 'crystals' | 'runs' }) {
  switch (metric) {
    case 'coins':
      return (
        <div className="relative h-14 w-14 shrink-0 flex items-center justify-center rounded-2xl border-2 border-[#78350F] bg-gradient-to-b from-[#FEF3C7] to-[#D97706] shadow-inner">
          <img
            src="/assets/eggplant_escape/ui_upg_coin_blessing.png"
            alt=""
            draggable={false}
            className="h-12 w-12 object-contain drop-shadow"
          />
        </div>
      );
    case 'chests':
      return (
        <div className="relative h-14 w-14 shrink-0 flex items-center justify-center rounded-2xl border-2 border-[#581C87] bg-gradient-to-b from-[#EDE9FE] to-[#7E22CE] shadow-inner">
          <img
            src="/assets/eggplant_escape/ui_chest_magic.png"
            alt=""
            draggable={false}
            className="h-12 w-12 object-contain drop-shadow"
          />
        </div>
      );
    case 'crystals':
      return (
        <div className="relative h-14 w-14 shrink-0 flex items-center justify-center rounded-2xl border-2 border-[#083344] bg-gradient-to-b from-[#CFFAFE] to-[#0891B2] shadow-inner">
          <img
            src="/assets/eggplant_escape/pickup_crystal.png"
            alt=""
            draggable={false}
            className="h-11 w-11 object-contain drop-shadow"
          />
        </div>
      );
    case 'runs':
      return (
        <div className="relative h-14 w-14 shrink-0 flex items-center justify-center rounded-2xl border-2 border-[#7C2D12] bg-gradient-to-b from-[#FFEDD5] to-[#C2410C] shadow-inner">
          <img
            src="/assets/eggplant_escape/prop_torch.png"
            alt=""
            draggable={false}
            className="h-12 w-12 object-contain drop-shadow"
          />
        </div>
      );
    case 'distance':
    default:
      return (
        <div className="relative h-14 w-14 shrink-0 flex items-center justify-center rounded-2xl border-2 border-[#451A03] bg-gradient-to-b from-[#FEF9C3] to-[#B45309] shadow-inner overflow-hidden">
          <img
            src={OFIR_PORTRAIT_SRC}
            alt=""
            draggable={false}
            className="h-13 w-13 object-contain drop-shadow"
          />
        </div>
      );
  }
}

/** Miniature real-art emblems for the carved navigation tabs (no wireframe Lucide clutter). */
export function TabEmblem({ id }: { id: EggplantScreenState }) {
  switch (id) {
    case 'prep':
      return <img src="/assets/eggplant_escape/prop_torch.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'characters':
      return <img src={OFIR_PORTRAIT_SRC} alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'shop':
      return <img src="/assets/eggplant_escape/ui_upg_magnet.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'statue':
      return <img src="/assets/eggplant_escape/statue_lv5.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'missions':
      return <img src="/assets/eggplant_escape/ui_coin.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'achievements':
      return <img src="/assets/eggplant_escape/ui_upg_shield.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'treasures':
      return <img src="/assets/eggplant_escape/ui_chest_secret.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
    case 'leaderboard':
    default:
      return <img src="/assets/eggplant_escape/ui_upg_coin_blessing.png" alt="" draggable={false} className="h-5 w-5 object-contain shrink-0" />;
  }
}
