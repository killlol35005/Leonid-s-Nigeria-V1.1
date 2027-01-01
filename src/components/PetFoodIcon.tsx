import type { PetFoodId, PetToyId } from '../types';

export function PetFoodIcon({
  foodId,
  className = 'w-12 h-12',
}: {
  foodId: PetFoodId | string;
  className?: string;
}) {
  switch (foodId) {
    case 'food_kibble':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pkBowl" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="pkKibble" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
          </defs>
          {/* Kibble mound */}
          <ellipse cx="40" cy="40" rx="26" ry="12" fill="url(#pkKibble)" stroke="#3F2312" strokeWidth="3" />
          <circle cx="28" cy="36" r="5" fill="#B45309" stroke="#3F2312" strokeWidth="2.2" />
          <circle cx="38" cy="32" r="5.5" fill="#F59E0B" stroke="#3F2312" strokeWidth="2.2" />
          <circle cx="49" cy="35" r="5" fill="#B45309" stroke="#3F2312" strokeWidth="2.2" />
          <circle cx="33" cy="39" r="4.5" fill="#92400E" stroke="#3F2312" strokeWidth="2" />
          <circle cx="44" cy="39" r="4.8" fill="#D97706" stroke="#3F2312" strokeWidth="2" />
          <circle cx="53" cy="41" r="4" fill="#92400E" stroke="#3F2312" strokeWidth="2" />
          {/* Bowl body */}
          <path
            d="M11 40 Q12 64 24 66 L56 66 Q68 64 69 40 Z"
            fill="url(#pkBowl)"
            stroke="#3F2312"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <ellipse cx="40" cy="40" rx="29" ry="7" fill="none" stroke="#93C5FD" strokeWidth="2.8" />
          {/* Bone emblem */}
          <path
            d="M34 53 h12 M34 53 a2.5 2.5 0 1 1 -2 -3.8 M34 53 a2.5 2.5 0 1 0 -2 3.8 M46 53 a2.5 2.5 0 1 0 2 -3.8 M46 53 a2.5 2.5 0 1 1 2 3.8"
            stroke="#FFFDF5"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M18 46 Q20 56 26 59" stroke="#DBEAFE" strokeWidth="2.8" strokeLinecap="round" opacity="0.7" fill="none" />
        </svg>
      );

    case 'food_berry':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="pbMain" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="55%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </radialGradient>
            <radialGradient id="pbBlue" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="60%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </radialGradient>
          </defs>
          {/* Back blueberry */}
          <circle cx="24" cy="47" r="14" fill="url(#pbBlue)" stroke="#3F2312" strokeWidth="3.2" />
          <ellipse cx="19" cy="42" rx="4.5" ry="2.5" fill="#DBEAFE" transform="rotate(-25 19 42)" opacity="0.8" />
          {/* Main strawberry */}
          <path
            d="M44 26 C26 26 21 44 29 58 C34 66 42 70 46 70 C50 70 58 66 63 58 C71 44 64 26 44 26 Z"
            fill="url(#pbMain)"
            stroke="#3F2312"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Leaves */}
          <path
            d="M45 27 C37 16 26 20 30 30 C36 28 40 29 45 27 Z"
            fill="#4ADE80"
            stroke="#3F2312"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M45 27 C52 15 64 20 59 31 C53 29 49 29 45 27 Z"
            fill="#22C55E"
            stroke="#3F2312"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M45 26 C44 17 47 13 50 15" fill="none" stroke="#15803D" strokeWidth="3.5" strokeLinecap="round" />
          {/* Seeds */}
          <g fill="#FEF08A">
            <ellipse cx="38" cy="41" rx="2" ry="3" />
            <ellipse cx="50" cy="42" rx="2" ry="3" />
            <ellipse cx="44" cy="51" rx="2" ry="3" />
            <ellipse cx="36" cy="54" rx="1.8" ry="2.6" />
            <ellipse cx="54" cy="53" rx="1.8" ry="2.6" />
          </g>
          {/* Gloss */}
          <ellipse cx="37" cy="36" rx="4" ry="8" fill="#FFE4E6" opacity="0.55" transform="rotate(15 37 36)" />
          {/* Sparkle */}
          <path d="M64 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
        </svg>
      );

    case 'food_meat_jerky':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pjMeat" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="50%" stopColor="#C2410C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
          </defs>
          {/* Bone sticks */}
          <rect x="10" y="34" width="60" height="14" rx="7" fill="#FFFBEB" stroke="#3F2312" strokeWidth="3.2" />
          <circle cx="14" cy="34" r="6" fill="#FFFBEB" stroke="#3F2312" strokeWidth="3" />
          <circle cx="14" cy="47" r="6" fill="#FFFBEB" stroke="#3F2312" strokeWidth="3" />
          <circle cx="66" cy="34" r="6" fill="#FFFBEB" stroke="#3F2312" strokeWidth="3" />
          <circle cx="66" cy="47" r="6" fill="#FFFBEB" stroke="#3F2312" strokeWidth="3" />
          {/* Meat wrap */}
          <ellipse cx="40" cy="41" rx="22" ry="18" fill="url(#pjMeat)" stroke="#3F2312" strokeWidth="3.5" />
          <ellipse cx="33" cy="33" rx="10" ry="4.5" fill="#FDBA74" opacity="0.55" transform="rotate(-18 33 33)" />
          {/* Energy bolt */}
          <path d="M42 29 L34 42 H41 L38 53 L48 39 H41 Z" fill="#FEF08A" stroke="#3F2312" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );

    case 'food_cookie':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pcStar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Star cookie */}
          <path
            d="M40 10 L49 29 L70 31 L54 45 L59 66 L40 55 L21 66 L26 45 L10 31 L31 29 Z"
            fill="url(#pcStar)"
            stroke="#3F2312"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Frosting inner star */}
          <path
            d="M40 20 L46 33 L60 34.5 L49 44 L52 58 L40 50.5 L28 58 L31 44 L20 34.5 L34 33 Z"
            fill="#FFFDF5"
            opacity="0.9"
          />
          {/* Choco chips & sprinkles */}
          <circle cx="40" cy="37" r="3" fill="#78350F" />
          <circle cx="33" cy="45" r="2.5" fill="#EC4899" />
          <circle cx="47" cy="44" r="2.5" fill="#0EA5E9" />
          <circle cx="40" cy="27" r="2.2" fill="#22C55E" />
          <circle cx="41" cy="48" r="2.2" fill="#78350F" />
          <path d="M18 16 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8 z" fill="#FDE047" />
        </svg>
      );

    case 'food_fish':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pfBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A5F3FC" />
              <stop offset="48%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>
          {/* Tail */}
          <path
            d="M54 40 L72 24 Q74 40 72 56 Z"
            fill="#38BDF8"
            stroke="#3F2312"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Top fin */}
          <path d="M29 26 Q40 13 50 26 Z" fill="#67E8F9" stroke="#3F2312" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Body */}
          <path
            d="M8 40 C16 20 46 18 58 40 C46 62 16 60 8 40 Z"
            fill="url(#pfBody)"
            stroke="#3F2312"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Belly sheen */}
          <path d="M14 43 Q33 54 51 43" fill="none" stroke="#E0F2FE" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
          {/* Crystal scales */}
          <polygon points="36,31 41,37 36,43 31,37" fill="#E0F2FE" opacity="0.7" />
          <polygon points="46,35 50,40 46,45 42,40" fill="#BAE6FD" opacity="0.65" />
          {/* Cute eye */}
          <circle cx="21" cy="36" r="4.5" fill="#FFFFFF" stroke="#3F2312" strokeWidth="2" />
          <circle cx="20" cy="36" r="2.2" fill="#0F172A" />
          <circle cx="19" cy="34.8" r="0.9" fill="#FFFFFF" />
          {/* Bubbles */}
          <circle cx="11" cy="24" r="3" fill="#CFFAFE" stroke="#0284C7" strokeWidth="1.5" />
          <circle cx="16" cy="17" r="2" fill="#CFFAFE" stroke="#0284C7" strokeWidth="1.2" />
        </svg>
      );

    case 'food_aurora_nectar':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="paLiq" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5EEAD4" />
              <stop offset="50%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          {/* Halo */}
          <circle cx="40" cy="48" r="24" fill="#67E8F9" opacity="0.25" />
          {/* Cork */}
          <rect x="33" y="9" width="14" height="10" rx="3" fill="#D97706" stroke="#3F2312" strokeWidth="3" />
          {/* Neck */}
          <rect x="31" y="18" width="18" height="12" rx="3" fill="#E0F2FE" stroke="#3F2312" strokeWidth="3" />
          {/* Flask body */}
          <path
            d="M32 30 L17 56 Q14 68 28 69 H52 Q66 68 63 56 L48 30 Z"
            fill="#F0F9FF"
            stroke="#3F2312"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Glowing liquid */}
          <path
            d="M25 45 Q40 40 55 45 L61 56 Q62 65 51 66 H29 Q18 65 19 56 Z"
            fill="url(#paLiq)"
          />
          {/* Shine & bubbles */}
          <path d="M26 42 L22 57" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.7" />
          <circle cx="36" cy="54" r="3" fill="#FFFFFF" opacity="0.7" />
          <circle cx="46" cy="58" r="2.2" fill="#FEF08A" opacity="0.9" />
          <path d="M60 21 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill="#67E8F9" stroke="#0E7490" strokeWidth="1" />
        </svg>
      );

    case 'food_cake':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pkTop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F9A8D4" />
              <stop offset="100%" stopColor="#DB2777" />
            </linearGradient>
            <linearGradient id="pkBase" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Plate */}
          <ellipse cx="40" cy="64" rx="31" ry="8" fill="#E9D5FF" stroke="#3F2312" strokeWidth="3.2" />
          {/* Lower tier */}
          <rect x="16" y="42" width="48" height="21" rx="7" fill="url(#pkBase)" stroke="#3F2312" strokeWidth="3.2" />
          {/* Upper tier */}
          <rect x="24" y="25" width="32" height="19" rx="6" fill="#FCE7F3" stroke="#3F2312" strokeWidth="3.2" />
          {/* Drip frosting */}
          <path
            d="M16 45 Q24 53 32 45 Q40 54 48 45 Q56 53 64 45 L64 41 H16 Z"
            fill="url(#pkTop)"
            stroke="#3F2312"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Cherry + Crown Candle */}
          <rect x="37" y="13" width="6" height="13" rx="2" fill="#A855F7" stroke="#3F2312" strokeWidth="2.4" />
          <path d="M40 6 C44 10 44 14 40 15 C36 14 36 10 40 6 Z" fill="#FDE047" stroke="#EA580C" strokeWidth="1.5" />
          <circle cx="29" cy="24" r="4" fill="#F43F5E" stroke="#3F2312" strokeWidth="2" />
          <circle cx="51" cy="24" r="4" fill="#F43F5E" stroke="#3F2312" strokeWidth="2" />
        </svg>
      );

    case 'food_golden_truffle':
    default:
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="pgGold" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#A16207" />
            </radialGradient>
          </defs>
          <circle cx="40" cy="42" r="28" fill="#FEF08A" opacity="0.4" />
          {/* Truffle orb */}
          <circle cx="40" cy="45" r="22" fill="url(#pgGold)" stroke="#3F2312" strokeWidth="3.5" />
          {/* Chocolate/gold drizzle */}
          <path d="M22 38 Q32 48 42 36 Q52 28 59 42" fill="none" stroke="#92400E" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M24 52 Q36 42 46 53 Q54 60 60 48" fill="none" stroke="#FFFBEB" strokeWidth="2.8" strokeLinecap="round" opacity="0.9" />
          {/* Royal Crown */}
          <path
            d="M27 25 L25 14 L34 20 L40 10 L46 20 L55 14 L53 25 Z"
            fill="#FDE047"
            stroke="#3F2312"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Sparkles */}
          <path d="M14 26 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2 z" fill="#FFFFFF" stroke="#B45309" strokeWidth="0.9" />
          <path d="M66 24 l1.8 4 4 1.8 -4 1.8 -1.8 4 -1.8 -4 -4 -1.8 4 -1.8 z" fill="#FEF08A" stroke="#B45309" strokeWidth="0.9" />
        </svg>
      );
  }
}

export function PetToyIcon({
  toyId,
  className = 'w-9 h-9',
}: {
  toyId: PetToyId;
  className?: string;
}) {
  switch (toyId) {
    case 'ball':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#EF4444" stroke="#3F2312" strokeWidth="3.5" />
          <path d="M10 32 H54" stroke="#FEF08A" strokeWidth="7" />
          <path d="M32 8 V56" stroke="#38BDF8" strokeWidth="7" />
          <circle cx="32" cy="32" r="8" fill="#FFFDF5" stroke="#3F2312" strokeWidth="3" />
          <circle cx="32" cy="32" r="24" fill="none" stroke="#3F2312" strokeWidth="3.5" />
        </svg>
      );
    case 'feather':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M12 52 L44 20" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
          <path
            d="M42 22 C44 10 56 8 56 20 C56 28 48 34 40 30 Z"
            fill="#F472B6"
            stroke="#3F2312"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M36 26 C32 14 44 12 46 22 C44 30 38 34 36 26 Z"
            fill="#A855F7"
            stroke="#3F2312"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="18" r="3" fill="#FEF08A" />
        </svg>
      );
    case 'rope':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M14 46 L50 18" stroke="#F59E0B" strokeWidth="10" strokeLinecap="round" />
          <path d="M14 46 L50 18" stroke="#0EA5E9" strokeWidth="10" strokeDasharray="7 8" strokeLinecap="round" />
          <circle cx="14" cy="46" r="8" fill="#FDE047" stroke="#3F2312" strokeWidth="3" />
          <circle cx="50" cy="18" r="8" fill="#38BDF8" stroke="#3F2312" strokeWidth="3" />
        </svg>
      );
    case 'frisbee':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="32" cy="34" rx="26" ry="12" fill="#22C55E" stroke="#3F2312" strokeWidth="3.5" />
          <ellipse cx="32" cy="31" rx="18" ry="7" fill="#86EFAC" stroke="#15803D" strokeWidth="2" />
          <ellipse cx="32" cy="30" rx="8" ry="3" fill="#FEF08A" />
        </svg>
      );
  }
}
