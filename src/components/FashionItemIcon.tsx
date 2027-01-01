import React from 'react';
import type { CosmeticItem } from '../data/worldCatalog';

interface FashionItemIconProps {
  item: CosmeticItem;
  size?: number;
  className?: string;
}

const Snowflake: React.FC<{ cx: number; cy: number; r?: number; color?: string }> = ({
  cx,
  cy,
  r = 5,
  color = '#FFFFFF',
}) => (
  <g stroke={color} strokeWidth="1.6" strokeLinecap="round" fill="none">
    <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} />
    <line x1={cx - r * 0.86} y1={cy - r * 0.5} x2={cx + r * 0.86} y2={cy + r * 0.5} />
    <line x1={cx - r * 0.86} y1={cy + r * 0.5} x2={cx + r * 0.86} y2={cy - r * 0.5} />
  </g>
);

export const FashionItemIcon: React.FC<FashionItemIconProps> = ({ item, size = 56, className = '' }) => {
  const key = item.iconKey || item.id;
  const c1 = item.swatch || '#7C3AED';
  const c2 = item.secondary || '#FFFFFF';
  const ink = '#1E1B4B';

  if (key === 'none' || item.id.endsWith('_none')) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="19" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="3" strokeDasharray="5 4" />
        <line x1="21" y1="21" x2="43" y2="43" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (item.imageSrc) {
    return (
      <img
        src={item.imageSrc}
        alt={item.name}
        width={size}
        height={size}
        draggable={false}
        className={`object-contain select-none pointer-events-none ${className}`}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* SHIRTS */}
      {key === 'hoodie_purple' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M22 14 Q32 6 42 14 L52 24 L47 40 L42 36 L42 52 Q32 55 22 52 L22 36 L17 40 L12 24 Z" fill={c1} />
          <path d="M24 15 Q32 23 40 15" fill="#5B21B6" />
          <line x1="29" y1="20" x2="28" y2="28" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <line x1="35" y1="20" x2="36" y2="28" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <rect x="24" y="42" width="16" height="6" rx="2" fill="#6D28D9" />
          <Snowflake cx={32} cy={32} r={5.5} color={c2} />
        </g>
      )}
      {key === 'tee_monster' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M21 15 Q32 22 43 15 L55 24 L47 34 L43 30 L43 52 L21 52 L21 30 L17 34 L9 24 Z" fill="#FFFFFF" />
          <path d="M21 15 L14 20 L21 30 L21 20 Z" fill={c2} />
          <path d="M43 15 L50 20 L43 30 L43 20 Z" fill={c2} />
          <path d="M23 15 Q32 22 41 15" fill="none" stroke={c2} strokeWidth="3.5" />
          <circle cx="32" cy="36" r="7.5" fill={c2} strokeWidth="2" />
          <circle cx="29.5" cy="34.5" r="2" fill="#FFFFFF" stroke="none" />
          <circle cx="34.5" cy="34.5" r="2" fill="#FFFFFF" stroke="none" />
          <circle cx="29.5" cy="34.5" r="0.9" fill={ink} stroke="none" />
          <circle cx="34.5" cy="34.5" r="0.9" fill={ink} stroke="none" />
          <path d="M28.5 39 Q32 41.5 35.5 39" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}
      {(key === 'sweater_snow' || key === 'tunic_ice' || key === 'hoodie_pumpkin' || key === 'shirt_hawaiian' || key === 'jacket_party') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M22 14 Q32 20 42 14 L54 25 L48 42 L43 38 L43 52 L21 52 L21 38 L16 42 L10 25 Z" fill={c1} />
          {key === 'sweater_snow' && (
            <>
              <rect x="21" y="29" width="22" height="7" fill={c2} stroke="none" />
              <Snowflake cx={32} cy={32.5} r={4.5} color={ink} />
              <rect x="21" y="45" width="22" height="7" fill="#0369A1" />
            </>
          )}
          {key === 'tunic_ice' && (
            <>
              <path d="M32 18 L39 33 L32 49 L25 33 Z" fill={c2} strokeWidth="2" />
              <Snowflake cx={32} cy={33} r={4.5} color="#0284C7" />
            </>
          )}
          {key === 'jacket_party' && (
            <>
              <line x1="32" y1="18" x2="32" y2="52" stroke={c2} strokeWidth="3" />
              <path d="M26 27 L27.5 30.5 L31 30.8 L28.2 33 L29.2 36.5 L26 34.4 L22.8 36.5 L23.8 33 L21 30.8 L24.5 30.5 Z" fill={c2} strokeWidth="1.2" />
              <path d="M38 35 L39 37.5 L42 37.8 L39.6 39.4 L40.4 42 L38 40.4 L35.6 42 L36.4 39.4 L34 37.8 L37 37.5 Z" fill="#EC4899" strokeWidth="1.2" />
            </>
          )}
          {key === 'hoodie_pumpkin' && (
            <>
              <polygon points="26,33 29,28 31,33" fill="#FDE047" strokeWidth="1.2" />
              <polygon points="33,33 35,28 38,33" fill="#FDE047" strokeWidth="1.2" />
              <path d="M24 38 L27 42 L30 39 L32 42 L34 39 L37 42 L40 38" fill="none" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
          {key === 'shirt_hawaiian' && (
            <>
              <circle cx="27" cy="30" r="4" fill={c2} strokeWidth="1.2" />
              <circle cx="38" cy="39" r="4.5" fill="#FB7185" strokeWidth="1.2" />
              <circle cx="27" cy="43" r="3" fill="#FFFFFF" strokeWidth="1.2" />
            </>
          )}
        </g>
      )}

      {/* PANTS & OVERALLS */}
      {key === 'overalls_blue' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <rect x="20" y="13" width="6" height="16" rx="2" fill={c1} />
          <rect x="38" y="13" width="6" height="16" rx="2" fill={c1} />
          <path d="M18 24 L46 24 L49 52 L35 52 L33 41 L31 41 L29 52 L15 52 Z" fill={c1} />
          <circle cx="23" cy="27" r="3" fill={c2} strokeWidth="1.8" />
          <circle cx="41" cy="27" r="3" fill={c2} strokeWidth="1.8" />
          <Snowflake cx={32} cy={35} r={5} color="#FFFFFF" />
        </g>
      )}
      {(key === 'pants_cargo' || key === 'pants_dojo' || key === 'pants_stars' || key === 'pants_royal' || key === 'shorts_summer') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          {key === 'shorts_summer' ? (
            <path d="M16 20 L48 20 L51 44 L35 44 L32 33 L29 44 L13 44 Z" fill={c1} />
          ) : (
            <path d="M17 16 L47 16 L50 53 L35 53 L32 32 L29 53 L14 53 Z" fill={c1} />
          )}
          <rect x="17" y="16" width="30" height="7" rx="2" fill={key === 'pants_dojo' || key === 'pants_royal' ? c2 : ink} opacity={key === 'pants_dojo' || key === 'pants_royal' ? 1 : 0.25} />
          {key === 'pants_cargo' && (
            <>
              <rect x="16" y="31" width="7" height="9" rx="1.5" fill={c2} />
              <rect x="41" y="31" width="7" height="9" rx="1.5" fill={c2} />
            </>
          )}
          {key === 'pants_stars' && (
            <>
              <circle cx="23" cy="36" r="2.6" fill={c2} stroke="none" />
              <circle cx="42" cy="43" r="3" fill={c2} stroke="none" />
            </>
          )}
          {key === 'pants_royal' && (
            <rect x="28" y="15" width="8" height="9" rx="1.5" fill="#FDE047" />
          )}
        </g>
      )}

      {/* SHOES & SOCKS */}
      {key === 'sneakers_purple' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <g transform="translate(-4,-4)">
            <path d="M10 38 Q12 24 22 24 L28 32 Q36 33 38 40 L38 44 L10 44 Z" fill={c1} />
            <rect x="9" y="40" width="30" height="5" rx="2" fill="#FFFFFF" />
            <line x1="22" y1="28" x2="27" y2="29" stroke="#FFFFFF" strokeWidth="2.2" />
            <line x1="25" y1="32" x2="30" y2="33" stroke="#FFFFFF" strokeWidth="2.2" />
          </g>
          <g transform="translate(14,8)">
            <path d="M10 38 Q12 24 22 24 L28 32 Q36 33 38 40 L38 44 L10 44 Z" fill={c1} />
            <rect x="9" y="40" width="30" height="5" rx="2" fill="#FFFFFF" />
            <line x1="22" y1="28" x2="27" y2="29" stroke="#FFFFFF" strokeWidth="2.2" />
            <line x1="25" y1="32" x2="30" y2="33" stroke="#FFFFFF" strokeWidth="2.2" />
          </g>
        </g>
      )}
      {key === 'socks_snow' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <g transform="rotate(-10 22 34)">
            <path d="M16 14 L29 14 L29 38 Q35 41 34 48 Q27 52 18 46 Q14 42 16 34 Z" fill={c1} />
            <rect x="16" y="14" width="13" height="6" rx="1.5" fill={c2} />
            <Snowflake cx={22} cy={31} r={4} color="#FFFFFF" />
          </g>
          <g transform="rotate(8 42 36)">
            <path d="M35 16 L48 16 L48 40 Q54 43 53 50 Q46 54 37 48 Q33 44 35 36 Z" fill="#7C3AED" />
            <rect x="35" y="16" width="13" height="6" rx="1.5" fill={c2} />
            <Snowflake cx={41} cy={33} r={4} color="#FFFFFF" />
          </g>
        </g>
      )}
      {key === 'skates_ice' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M18 14 L34 14 L34 32 L50 38 L50 45 L16 45 Z" fill={c2} />
          <path d="M16 38 L50 38 L50 45 L16 45 Z" fill={c1} />
          <path d="M14 50 L52 50 Q56 50 55 45" fill="none" stroke="#94A3B8" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="28" y1="20" x2="34" y2="20" stroke={c1} strokeWidth="2.2" />
          <line x1="28" y1="26" x2="34" y2="26" stroke={c1} strokeWidth="2.2" />
        </g>
      )}
      {(key === 'boots_ember' || key === 'boots_gold') && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M18 14 L35 14 L36 33 L50 38 Q54 42 51 49 L17 49 Z" fill={c1} />
          <rect x="16" y="14" width="21" height="8" rx="3" fill={c2} />
          <path d="M24 30 L32 30 L28 40 Z" fill={c2} strokeWidth="1.5" />
          <rect x="15" y="45" width="38" height="6" rx="2" fill={ink} />
        </g>
      )}
      {key === 'flip_flops' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <ellipse cx="22" cy="34" rx="10" ry="18" fill={c1} />
          <path d="M16 28 Q22 18 28 28" fill="none" stroke={c2} strokeWidth="4" />
          <ellipse cx="42" cy="36" rx="10" ry="18" fill={c1} />
          <path d="M36 30 Q42 20 48 30" fill="none" stroke={c2} strokeWidth="4" />
        </g>
      )}

      {/* GLASSES */}
      {(key === 'glasses_purple' || key === 'glasses_blue') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M7 24 Q19 19 30 25 L34 25 Q45 19 57 24 Q55 43 42 43 Q34 43 32 31 Q30 43 22 43 Q9 43 7 24 Z" fill="#1E1B4B" />
          <path d="M12 27 Q19 24 27 28 Q26 39 20 39 Q13 39 12 27 Z" fill={c2} opacity="0.88" />
          <path d="M37 28 Q45 24 52 27 Q51 39 44 39 Q38 39 37 28 Z" fill={c2} opacity="0.88" />
          <line x1="15" y1="30" x2="20" y2="35" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="40" y1="30" x2="45" y2="35" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {key === 'glasses_round' && (
        <g stroke={ink} strokeWidth="3" fill="none">
          <circle cx="20" cy="33" r="12" fill={c2} fillOpacity="0.45" />
          <circle cx="44" cy="33" r="12" fill={c2} fillOpacity="0.45" />
          <path d="M32 33 Q32 29 32 33" />
          <line x1="6" y1="30" x2="9" y2="31" strokeLinecap="round" />
          <line x1="55" y1="31" x2="58" y2="30" strokeLinecap="round" />
        </g>
      )}
      {key === 'glasses_stars' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinejoin="round">
          <polygon points="19,16 23,26 33,27 25,33 27,44 19,38 11,44 13,33 5,27 15,26" fill={c1} />
          <polygon points="45,16 49,26 59,27 51,33 53,44 45,38 37,44 39,33 31,27 41,26" fill={c1} />
          <line x1="29" y1="30" x2="35" y2="30" strokeWidth="3.5" />
        </g>
      )}
      {key === 'glasses_heart' && (
        <g stroke={ink} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M20 44 C6 35 6 20 15 20 C18 20 20 23 20 25 C20 23 22 20 25 20 C34 20 34 35 20 44 Z" fill={c1} />
          <path d="M44 44 C30 35 30 20 39 20 C42 20 44 23 44 25 C44 23 46 20 49 20 C58 20 58 35 44 44 Z" fill={c1} />
          <line x1="28" y1="29" x2="36" y2="29" strokeWidth="3" />
        </g>
      )}
      {key === 'goggles_snow' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <rect x="6" y="21" width="52" height="22" rx="11" fill={c1} />
          <rect x="11" y="25" width="42" height="14" rx="7" fill={c2} />
          <line x1="16" y1="28" x2="26" y2="36" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        </g>
      )}
      {key === 'glasses_visor' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M6 25 L58 25 L52 40 L38 38 L32 34 L26 38 L12 40 Z" fill="url(#visorGrad)" />
          <defs>
            <linearGradient id="visorGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          <line x1="14" y1="29" x2="50" y2="29" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        </g>
      )}

      {/* HATS */}
      {(key === 'beanie_blue' || key === 'hat_beanie') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <circle cx="32" cy="13" r="6" fill="#FFFFFF" />
          <path d="M12 40 C12 20 52 20 52 40 Z" fill={c1} />
          <rect x="10" y="37" width="44" height="12" rx="6" fill={c1 === '#EF4444' ? '#DC2626' : '#0284C7'} />
          <Snowflake cx={32} cy={30} r={5} color="#FFFFFF" />
        </g>
      )}
      {key === 'hat_witch' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <ellipse cx="32" cy="44" rx="26" ry="8" fill={c1} />
          <path d="M18 42 L26 12 Q34 6 42 15 L46 42 Z" fill={c1} />
          <rect x="19" y="34" width="26" height="6" rx="2" fill={c2} />
          <Snowflake cx={32} cy={25} r={4.5} color="#FFFFFF" />
        </g>
      )}
      {key === 'hat_party' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <polygon points="32,12 14,50 50,50" fill={c1} />
          <circle cx="32" cy="10" r="5" fill={c2} />
          <line x1="22" y1="32" x2="42" y2="32" stroke={c2} strokeWidth="3.5" />
          <circle cx="27" cy="42" r="2.6" fill="#FFFFFF" stroke="none" />
          <circle cx="38" cy="44" r="2.6" fill={c2} stroke="none" />
        </g>
      )}
      {key === 'hat_sun' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <ellipse cx="32" cy="41" rx="27" ry="9" fill={c1} />
          <path d="M16 40 C16 20 48 20 48 40 Z" fill={c1} />
          <rect x="16" y="33" width="32" height="5" fill={c2} />
        </g>
      )}
      {(key === 'crown_lost_king' || key === 'hat_crown') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M10 44 L13 20 L24 31 L32 13 L40 31 L51 20 L54 44 Q32 50 10 44 Z" fill="#FBBF24" />
          <circle cx="32" cy="11" r="3.5" fill="#FDE047" />
          <polygon points="32,27 37,35 32,42 27,35" fill={key === 'crown_lost_king' ? '#A855F7' : '#EF4444'} strokeWidth="2" />
          <circle cx="19" cy="36" r="2.6" fill="#38BDF8" strokeWidth="1.5" />
          <circle cx="45" cy="36" r="2.6" fill="#38BDF8" strokeWidth="1.5" />
        </g>
      )}
      {key === 'horns_volcano' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M24 44 C10 42 8 24 18 11 C18 24 22 30 30 36 Z" fill={c1} />
          <path d="M40 44 C54 42 56 24 46 11 C46 24 42 30 34 36 Z" fill={c1} />
          <path d="M15 24 Q17 20 19 25" fill="none" stroke={c2} strokeWidth="2.5" />
          <path d="M49 24 Q47 20 45 25" fill="none" stroke={c2} strokeWidth="2.5" />
          <circle cx="32" cy="40" r="6" fill={c2} />
        </g>
      )}
      {key === 'hat_detective' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <ellipse cx="32" cy="42" rx="25" ry="7" fill={c1} />
          <path d="M16 40 C16 20 48 20 48 40 Z" fill={c1} />
          <rect x="16" y="33" width="32" height="6" fill={c2} />
          <circle cx="44" cy="24" r="6" fill="#E0F2FE" stroke={ink} strokeWidth="2.5" />
          <line x1="48" y1="28" x2="54" y2="34" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {(key === 'hat_explorer' || key === 'hat_dojo' || key === 'hat_mushroom' || key === 'hat_captain' || key === 'hat_wizard' || key === 'hat_crystal_tiara') && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {key === 'hat_dojo' && (
            <>
              <rect x="10" y="25" width="44" height="12" rx="5" fill={c1} />
              <circle cx="32" cy="31" r="4.5" fill={c2} />
              <path d="M48 33 L58 43 L52 46 Z" fill={c1} />
            </>
          )}
          {key === 'hat_mushroom' && (
            <>
              <rect x="24" y="37" width="16" height="14" rx="4" fill={c2} />
              <path d="M8 38 C10 14 54 14 56 38 Z" fill={c1} />
              <circle cx="22" cy="27" r="4" fill="#FFFFFF" stroke="none" />
              <circle cx="36" cy="22" r="5" fill="#FFFFFF" stroke="none" />
              <circle cx="45" cy="30" r="3.5" fill="#FFFFFF" stroke="none" />
            </>
          )}
          {key === 'hat_crystal_tiara' && (
            <>
              <path d="M12 42 L18 26 L26 36 L32 16 L38 36 L46 26 L52 42 Z" fill={c1} />
              <polygon points="32,16 37,29 32,38 27,29" fill="#FFFFFF" />
            </>
          )}
          {key !== 'hat_dojo' && key !== 'hat_mushroom' && key !== 'hat_crystal_tiara' && (
            <>
              <ellipse cx="32" cy="41" rx="25" ry="8" fill={c1} />
              <path d="M16 40 C16 18 48 18 48 40 Z" fill={c1} />
              <rect x="16" y="32" width="32" height="6" fill={c2} />
            </>
          )}
        </g>
      )}

      {/* COSTUMES */}
      {key === 'costume_cardboard' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <rect x="14" y="18" width="36" height="34" rx="3" fill={c1} />
          <path d="M14 18 L24 10 L50 10 L50 18 Z" fill={c2} />
          <path d="M14 26 L7 31 L14 36 Z" fill="#B45309" />
          <path d="M50 26 L57 31 L50 36 Z" fill="#B45309" />
          <line x1="32" y1="18" x2="32" y2="52" stroke="#92400E" strokeWidth="2.5" strokeDasharray="4 3" />
          <circle cx="24" cy="31" r="4" fill="#1E1B4B" stroke="none" />
          <circle cx="40" cy="31" r="4" fill="#1E1B4B" stroke="none" />
          <text x="32" y="46" fontSize="9" fontWeight="900" fill="#78350F" textAnchor="middle" stroke="none">BOX</text>
        </g>
      )}
      {key === 'costume_snowman' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <circle cx="32" cy="42" r="14" fill="#FFFFFF" />
          <circle cx="32" cy="23" r="10" fill="#FFFFFF" />
          <polygon points="32,23 45,25 32,27" fill={c2} />
          <circle cx="29" cy="20" r="1.8" fill={ink} stroke="none" />
          <circle cx="35" cy="20" r="1.8" fill={ink} stroke="none" />
          <rect x="22" y="30" width="20" height="5" rx="2" fill="#EF4444" />
        </g>
      )}
      {key === 'costume_ghost' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M16 50 L16 28 C16 14 48 14 48 28 L48 50 L41 44 L32 51 L23 44 Z" fill={c1} />
          <circle cx="26" cy="28" r="3.5" fill={c2} stroke="none" />
          <circle cx="38" cy="28" r="3.5" fill={c2} stroke="none" />
          <ellipse cx="32" cy="37" rx="4" ry="5" fill={c2} stroke="none" />
        </g>
      )}
      {key === 'costume_dragon' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M15 48 C15 24 49 24 49 48 Z" fill={c1} />
          <circle cx="32" cy="26" r="12" fill={c1} />
          <polygon points="22,17 20,8 28,15" fill={c2} />
          <polygon points="42,17 44,8 36,15" fill={c2} />
          <ellipse cx="32" cy="40" rx="9" ry="7" fill={c2} />
          <circle cx="27" cy="24" r="2.2" fill="#FFFFFF" stroke="none" />
          <circle cx="37" cy="24" r="2.2" fill="#FFFFFF" stroke="none" />
        </g>
      )}
      {key === 'costume_knight' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M17 24 L47 24 L44 50 L32 55 L20 50 Z" fill={c1} />
          <path d="M21 12 L43 12 L43 26 L21 26 Z" fill="#94A3B8" />
          <rect x="24" y="18" width="16" height="4" fill={ink} />
          <path d="M32 30 L39 34 L37 44 L32 48 L27 44 L25 34 Z" fill={c2} />
        </g>
      )}

      {/* CAPES / OUTFITS */}
      {(key === 'cape_purple' || key === 'cloak_crystal' || key === 'outfit_cape' || key === 'outfit_scarf' || key === 'outfit_parka' || key === 'outfit_ranger' || key === 'outfit_gi_fire' || key === 'outfit_gi_water' || key === 'outfit_gi_snow' || key === 'outfit_lava_armor') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          {key === 'outfit_scarf' ? (
            <>
              <rect x="13" y="20" width="38" height="14" rx="7" fill={c1} />
              <rect x="33" y="28" width="11" height="24" rx="3" fill={c1} />
              <Snowflake cx={24} cy={27} r={4} color="#FFFFFF" />
              <Snowflake cx={38.5} cy={41} r={3.5} color="#FFFFFF" />
            </>
          ) : (
            <>
              <path d="M22 14 Q32 20 42 14 L54 50 Q42 54 32 48 Q22 54 10 50 Z" fill={c1} />
              <path d="M22 14 L32 46 L42 14" fill="none" stroke={c2} strokeWidth="3" />
              <circle cx="32" cy="18" r="5" fill={c2} />
              {key === 'cloak_crystal' && <Snowflake cx={32} cy={35} r={6} color="#FFFFFF" />}
            </>
          )}
        </g>
      )}

      {/* ACCESSORIES */}
      {(key === 'backpack_purple' || key === 'backpack_brown') && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M24 14 Q32 6 40 14" fill="none" strokeWidth="4" />
          <rect x="15" y="16" width="34" height="36" rx="11" fill={c1} />
          <rect x="19" y="34" width="26" height="14" rx="6" fill={key === 'backpack_purple' ? '#5B21B6' : '#92400E'} />
          <Snowflake cx={32} cy={26} r={5} color="#FFFFFF" />
        </g>
      )}
      {key === 'headphones_blue' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M14 36 C14 10 50 10 50 36" fill="none" stroke={c1} strokeWidth="7" />
          <path d="M14 36 C14 10 50 10 50 36" fill="none" stroke={ink} strokeWidth="2.4" />
          <rect x="9" y="29" width="12" height="21" rx="6" fill={c1} />
          <rect x="43" y="29" width="12" height="21" rx="6" fill={c1} />
          <Snowflake cx={15} cy={39.5} r={3.5} color="#FFFFFF" />
          <Snowflake cx={49} cy={39.5} r={3.5} color="#FFFFFF" />
        </g>
      )}
      {key === 'bowtie_purple' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M32 32 L12 20 Q8 32 12 44 Z" fill={c1} />
          <path d="M32 32 L52 20 Q56 32 52 44 Z" fill={c1} />
          <rect x="27" y="24" width="10" height="16" rx="4" fill={c2 === '#F3E8FF' ? '#7C3AED' : c2} />
        </g>
      )}
      {key === 'belt_gold' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <rect x="8" y="24" width="48" height="16" rx="4" fill={c1} />
          <rect x="23" y="20" width="18" height="24" rx="4" fill={c2} />
          <rect x="27" y="25" width="10" height="14" rx="2" fill={c1} />
        </g>
      )}
      {key === 'tail_fluffy' && (
        <g stroke={ink} strokeWidth="2.8" strokeLinejoin="round">
          <path d="M12 48 C18 48 20 30 34 22 C44 16 54 20 50 32 C46 44 26 52 12 48 Z" fill={c1} />
          <path d="M38 20 C47 17 53 21 50 31 C47 26 42 25 38 20 Z" fill="#FFFFFF" stroke="none" />
        </g>
      )}
      {key === 'bat_wings' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M30 34 L12 18 L6 30 Q12 31 14 39 Q20 35 23 41 Q26 36 30 39 Z" fill={c1} />
          <path d="M34 34 L52 18 L58 30 Q52 31 50 39 Q44 35 41 41 Q38 36 34 39 Z" fill={c1} />
        </g>
      )}
      {(key === 'angel_wings' || key === 'wings_ice_secret') && (
        <g stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M30 34 C18 14 4 18 8 31 C11 33 10 38 15 39 C18 43 26 44 30 38 Z" fill={key === 'wings_ice_secret' ? '#E0F2FE' : '#FFFFFF'} />
          <path d="M34 34 C46 14 60 18 56 31 C53 33 54 38 49 39 C46 43 38 44 34 38 Z" fill={key === 'wings_ice_secret' ? '#E0F2FE' : '#FFFFFF'} />
          {key === 'wings_ice_secret' && (
            <>
              <path d="M12 24 L25 34" stroke="#38BDF8" strokeWidth="2" />
              <path d="M52 24 L39 34" stroke="#38BDF8" strokeWidth="2" />
            </>
          )}
        </g>
      )}
      {(key === 'wand_star' || key === 'wand_explorer') && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <line x1="16" y1="52" x2="40" y2="24" stroke={key === 'wand_explorer' ? '#F59E0B' : '#A855F7'} strokeWidth="6" strokeLinecap="round" />
          <polygon points="41,8 45,18 56,19 48,26 50,37 41,31 32,37 34,26 26,19 37,18" fill={key === 'wand_explorer' ? '#FDE047' : '#38BDF8'} />
        </g>
      )}
      {key === 'balloon_purple' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M32 42 Q28 49 33 56" fill="none" strokeWidth="2.2" />
          <ellipse cx="32" cy="25" rx="14" ry="17" fill={c1} />
          <polygon points="29,42 35,42 32,46" fill={c1} />
          <ellipse cx="26" cy="18" rx="3.5" ry="6" fill="#FFFFFF" opacity="0.55" stroke="none" transform="rotate(-22 26 18)" />
        </g>
      )}
      {key === 'candy_bucket' && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M18 28 Q32 8 46 28" fill="none" strokeWidth="3" />
          <path d="M14 26 L50 26 L46 50 Q32 54 18 50 Z" fill={c1} />
          <circle cx="25" cy="24" r="4" fill="#EC4899" strokeWidth="1.6" />
          <circle cx="33" cy="22" r="4.5" fill="#FDE047" strokeWidth="1.6" />
          <circle cx="40" cy="25" r="3.5" fill="#38BDF8" strokeWidth="1.6" />
          <polygon points="24,39 27,34 30,39" fill={ink} stroke="none" />
          <polygon points="34,39 37,34 40,39" fill={ink} stroke="none" />
        </g>
      )}
      {(key === 'lantern' || key === 'medal' || key === 'orb') && (
        <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
          {key === 'lantern' && (
            <>
              <rect x="20" y="20" width="24" height="28" rx="6" fill={c1} />
              <rect x="24" y="25" width="16" height="18" rx="3" fill={c2} />
              <path d="M24 20 Q32 10 40 20" fill="none" />
            </>
          )}
          {key === 'medal' && (
            <>
              <path d="M22 10 L29 28 L35 28 L42 10" fill="#EF4444" />
              <circle cx="32" cy="39" r="14" fill={c1} />
              <polygon points="32,29 35,36 42,37 37,42 38,49 32,45 26,49 27,42 22,37 29,36" fill="#FEF08A" strokeWidth="1.5" />
            </>
          )}
          {key === 'orb' && (
            <>
              <circle cx="32" cy="32" r="16" fill={c1} />
              <path d="M18 32 Q32 20 46 32 Q32 44 18 32 Z" fill={c2} opacity="0.7" strokeWidth="1.5" />
              <circle cx="26" cy="25" r="4" fill="#FFFFFF" opacity="0.7" stroke="none" />
            </>
          )}
        </g>
      )}

      {/* FALLBACK SWATCH BADGE for existing species/color/eyes/expr */}
      {item.slot === 'species' || item.slot === 'color' || item.slot === 'eyeColor' || item.slot === 'eyes' || item.slot === 'expression' ? (
        <g stroke={ink} strokeWidth="2.8">
          <circle cx="32" cy="32" r="18" fill={c1} />
          <ellipse cx="26" cy="24" rx="5" ry="3.5" fill={c2} opacity="0.6" stroke="none" />
        </g>
      ) : null}
    </svg>
  );
};
