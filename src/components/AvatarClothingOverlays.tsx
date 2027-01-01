import React from 'react';
import {
  COSMETIC_MAP,
  getDefaultClothingLayer,
  getDefaultClothingOrder,
  type ClothingRenderLayer,
  type ClothingTransform,
  type CosmeticItem,
} from '../data/worldCatalog';
import {
  computeCustomImageGeometry,
  getSvgItemTransformAttr,
  resolveItemLayer,
  resolveItemOrder,
  useAvatarPersonalTransforms,
  useAvatarSpecies,
  useClothingMonsterTransforms,
  useClothingPermissions,
} from '../lib/clothingTransforms';

interface LayerProps {
  shirt?: string;
  pants?: string;
  shoes?: string;
  glasses?: string;
  costume?: string;
  hat?: string;
  outfit?: string;
  accessory?: string;
  /** Y-offset shift to align cleanly with classic image vs procedural SVG body */
  isClassic?: boolean;
  /** Map of persisted per-item transforms from DB */
  transforms?: Record<string, ClothingTransform>;
  /** Optional unsaved single-item transform override for live editor preview */
  previewOverride?: ClothingTransform | null;
}

const TinySnowflake: React.FC<{ cx: number; cy: number; r?: number; color?: string }> = ({
  cx,
  cy,
  r = 4,
  color = '#FFFFFF',
}) => (
  <g stroke={color} strokeWidth="1.4" strokeLinecap="round" fill="none">
    <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} />
    <line x1={cx - r * 0.86} y1={cy - r * 0.5} x2={cx + r * 0.86} y2={cy + r * 0.5} />
    <line x1={cx - r * 0.86} y1={cy + r * 0.5} x2={cx + r * 0.86} y2={cy - r * 0.5} />
  </g>
);

function getClassicDyForCustomItem(meta: CosmeticItem): number {
  const defaultLayer = getDefaultClothingLayer(meta);
  const rectY = meta.overlayRect?.y ?? 0;
  if (defaultLayer === 'back') {
    if (meta.slot === 'accessory' && rectY >= 96) return 0;
    return -10;
  }
  if (defaultLayer === 'body') {
    return -8;
  }
  if (meta.slot === 'outfit') return -10;
  if (meta.slot === 'shoes') return -2;
  if (meta.slot === 'glasses') return -20;
  if (meta.slot === 'hat') return -18;
  if (meta.slot === 'accessory') {
    return rectY <= 25 ? -16 : rectY >= 80 ? -4 : -10;
  }
  return -10;
}

const CustomImageNode: React.FC<{
  id: string;
  isClassic?: boolean;
  transforms: Record<string, ClothingTransform>;
  previewOverride?: ClothingTransform | null;
}> = ({ id, isClassic, transforms, previewOverride }) => {
  const monsterTransforms = useClothingMonsterTransforms();
  const speciesId = useAvatarSpecies();
  const personalTransforms = useAvatarPersonalTransforms();
  const permissions = useClothingPermissions();
  const meta = COSMETIC_MAP.get(id);
  if (!meta?.imageSrc || !meta.overlayRect) return null;
  const dy = isClassic ? getClassicDyForCustomItem(meta) : 0;
  const geom = computeCustomImageGeometry(
    id,
    dy,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );
  if (!geom) return null;
  return (
    <image
      href={meta.imageSrc}
      x={geom.x}
      y={geom.y}
      width={geom.width}
      height={geom.height}
      transform={geom.transform}
      preserveAspectRatio="xMidYMid meet"
      data-clothing-slot={meta.slot}
      data-clothing-id={id}
    />
  );
};

export const OrderedCustomItemsLayer: React.FC<
  LayerProps & { targetLayer: ClothingRenderLayer }
> = ({
  shirt,
  pants,
  shoes,
  glasses,
  costume,
  hat,
  outfit,
  accessory,
  isClassic,
  transforms = {},
  previewOverride,
  targetLayer,
}) => {
  const monsterTransforms = useClothingMonsterTransforms();
  const speciesId = useAvatarSpecies();
  const personalTransforms = useAvatarPersonalTransforms();
  const permissions = useClothingPermissions();
  const hasCostume = Boolean(costume && costume !== 'costume_none');
  const candidates: Array<{ id?: string; slotTie: number }> = [
    { id: hasCostume ? undefined : pants, slotTie: 10 },
    { id: hasCostume ? undefined : shirt, slotTie: 20 },
    { id: hasCostume ? undefined : outfit, slotTie: 30 },
    { id: shoes, slotTie: 50 },
    { id: glasses, slotTie: 60 },
    { id: accessory, slotTie: 70 },
    { id: hat, slotTie: 80 },
  ];

  const items = candidates
    .filter((c): c is { id: string; slotTie: number } => {
      if (!c.id || c.id.endsWith('_none')) return false;
      const meta = COSMETIC_MAP.get(c.id);
      if (!meta?.imageSrc || !meta.overlayRect) return false;
      const effectiveLayer = resolveItemLayer(
        c.id,
        transforms,
        previewOverride,
        monsterTransforms,
        speciesId,
        personalTransforms,
        permissions,
      );
      return effectiveLayer === targetLayer;
    })
    .map((c) => {
      const meta = COSMETIC_MAP.get(c.id)!;
      const order = resolveItemOrder(
        c.id,
        transforms,
        previewOverride,
        monsterTransforms,
        speciesId,
        personalTransforms,
        permissions,
      );
      const tie = getDefaultClothingOrder(meta) * 0.001 + c.slotTie * 0.00001;
      return { id: c.id, sortKey: order + tie };
    })
    .sort((a, b) => a.sortKey - b.sortKey);

  if (items.length === 0) return null;

  return (
    <g>
      {items.map((entry) => (
        <CustomImageNode
          key={entry.id}
          id={entry.id}
          isClassic={isClassic}
          transforms={transforms}
          previewOverride={previewOverride}
        />
      ))}
    </g>
  );
};

export const SvgTransformedGroup: React.FC<{
  itemId?: string;
  transforms?: Record<string, ClothingTransform>;
  previewOverride?: ClothingTransform | null;
  children: React.ReactNode;
}> = ({ itemId, transforms = {}, previewOverride, children }) => {
  const monsterTransforms = useClothingMonsterTransforms();
  const speciesId = useAvatarSpecies();
  const personalTransforms = useAvatarPersonalTransforms();
  const permissions = useClothingPermissions();
  const tr = getSvgItemTransformAttr(
    itemId,
    transforms,
    previewOverride,
    monsterTransforms,
    speciesId,
    personalTransforms,
    permissions,
  );
  if (!tr) return <>{children}</>;
  return <g transform={tr}>{children}</g>;
};

export const AvatarBackLayers: React.FC<LayerProps> = ({
  shirt,
  pants,
  shoes,
  glasses,
  costume,
  hat,
  outfit,
  accessory,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  const dy = isClassic ? -10 : 0;
  const outfitMeta = outfit ? COSMETIC_MAP.get(outfit) : undefined;
  const accMeta = accessory ? COSMETIC_MAP.get(accessory) : undefined;

  return (
    <g>
      <OrderedCustomItemsLayer
        targetLayer="back"
        shirt={shirt}
        pants={pants}
        shoes={shoes}
        glasses={glasses}
        costume={costume}
        hat={hat}
        outfit={outfit}
        accessory={accessory}
        isClassic={isClassic}
        transforms={transforms}
        previewOverride={previewOverride}
      />
      <g transform={`translate(0, ${dy})`}>
      {/* Floating purple balloon behind shoulder */}
      {accessory === 'acc_purple_balloon' && (
        <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
        <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={accessory}>
          <path d="M98 76 Q105 56 108 32" stroke="#1E1B4B" strokeWidth="1.8" fill="none" />
          <ellipse cx="109" cy="18" rx="11" ry="14" fill="#A855F7" stroke="#1E1B4B" strokeWidth="2.2" />
          <ellipse cx="105" cy="12" rx="2.8" ry="5" fill="#FFFFFF" opacity="0.55" transform="rotate(-18 105 12)" />
        </g>
        </SvgTransformedGroup>
      )}

      {/* Secret Ice Wings */}
      {accessory === 'acc_ice_wings_secret' && (
        <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
        <g className="gz-aura-pulse" data-clothing-slot="accessory" data-clothing-id={accessory}>
          <path
            d="M42 74 C6 40, -6 66, 6 88 C16 100, 34 96, 46 88 Z"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="2.6"
          />
          <path d="M12 58 L32 82 M10 74 L28 86" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M78 74 C114 40, 126 66, 114 88 C104 100, 86 96, 74 88 Z"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="2.6"
          />
          <path d="M108 58 L88 82 M110 74 L92 86" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="14" cy="60" r="3" fill="#FFFFFF" />
          <circle cx="106" cy="60" r="3" fill="#FFFFFF" />
        </g>
        </SvgTransformedGroup>
      )}

      {/* Bat Wings */}
      {accessory === 'acc_bat_wings' && (
        <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="accessory" data-clothing-id={accessory}>
          <path
            d="M40 72 L10 46 L1 66 Q12 68 15 80 Q24 74 28 84 Q34 78 42 84 Z"
            fill={accMeta?.swatch || '#6B21A8'}
            stroke="#1E1B4B"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M80 72 L110 46 L119 66 Q108 68 105 80 Q96 74 92 84 Q86 78 78 84 Z"
            fill={accMeta?.swatch || '#6B21A8'}
            stroke="#1E1B4B"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </g>
        </SvgTransformedGroup>
      )}

      {/* Purple Snowflake Backpack */}
      {accessory === 'acc_snow_backpack' && (
        <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="accessory" data-clothing-id={accessory}>
          <rect x="14" y="64" width="26" height="35" rx="10" fill="#7C3AED" stroke="#1E1B4B" strokeWidth="2.6" />
          <rect x="18" y="81" width="18" height="12" rx="5" fill="#5B21B6" stroke="#1E1B4B" strokeWidth="2" />
          <TinySnowflake cx={27} cy={73} r={4.2} color="#FFFFFF" />
        </g>
        </SvgTransformedGroup>
      )}

      {/* Fluffy Tail */}
      {accessory === 'acc_fluffy_tail' && (
        <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
        <g className="gz-tail-wag" data-clothing-slot="accessory" data-clothing-id={accessory}>
          <path
            d="M36 96 C12 104, 2 84, 10 70 C16 60, 26 66, 28 76 C28 84, 34 88, 38 92 Z"
            fill="#9333EA"
            stroke="#1E1B4B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M10 70 C15 62, 23 65, 25 74 C19 72, 14 73, 10 70 Z" fill="#FFFFFF" />
        </g>
        </SvgTransformedGroup>
      )}

      {/* Royal Purple Cape & Secret Crystal Cloak (back) */}
      {(outfit === 'outfit_royal_purple_cape' || outfit === 'outfit_crystal_cloak') && (
        <SvgTransformedGroup itemId={outfit} transforms={transforms} previewOverride={previewOverride}>
        <path
          d="M32 66 L10 116 C38 126, 82 126, 110 116 L88 66 Z"
          fill={outfitMeta?.swatch || '#9333EA'}
          stroke={outfit === 'outfit_crystal_cloak' ? '#E0F2FE' : '#FBBF24'}
          strokeWidth="3"
          data-clothing-slot="outfit"
          data-clothing-id={outfit}
        />
        </SvgTransformedGroup>
      )}
      </g>
    </g>
  );
};

export const AvatarTorsoAndLegsOverlays: React.FC<LayerProps> = ({
  shirt,
  pants,
  outfit,
  costume,
  shoes,
  glasses,
  hat,
  accessory,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  const dy = isClassic ? -8 : 0;
  const shirtMeta = shirt && shirt !== 'shirt_none' ? COSMETIC_MAP.get(shirt) : undefined;
  const pantsMeta = pants && pants !== 'pants_none' ? COSMETIC_MAP.get(pants) : undefined;
  const outfitMeta = outfit && outfit !== 'outfit_none' ? COSMETIC_MAP.get(outfit) : undefined;

  const hasCostume = Boolean(costume && costume !== 'costume_none');

  return (
    <g>
      <OrderedCustomItemsLayer
        targetLayer="body"
        shirt={shirt}
        pants={pants}
        shoes={shoes}
        glasses={glasses}
        costume={costume}
        hat={hat}
        outfit={outfit}
        accessory={accessory}
        isClassic={isClassic}
        transforms={transforms}
        previewOverride={previewOverride}
      />
      <g transform={`translate(0, ${dy})`}>
      {/* SHIRTS */}
      {shirtMeta && !shirtMeta.imageSrc && !hasCostume && (
        <SvgTransformedGroup itemId={shirt} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="shirt" data-clothing-id={shirt}>
          <path
            d="M27 78 C27 69, 41 67, 60 67 C79 67, 93 69, 93 78 L96 95 C88 99, 76 101, 60 101 C44 101, 32 99, 24 95 Z"
            fill={shirtMeta.swatch || '#7C3AED'}
            stroke="#1E1B4B"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {shirt === 'shirt_snow_hoodie' && (
            <>
              <path d="M44 68 Q60 77 76 68" fill="none" stroke="#5B21B6" strokeWidth="3.5" />
              <line x1="54" y1="73" x2="53" y2="83" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
              <line x1="66" y1="73" x2="67" y2="83" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
              <TinySnowflake cx={60} cy={87} r={5.2} color="#FFFFFF" />
            </>
          )}
          {shirt === 'shirt_monster_tee' && (
            <>
              <path d="M44 68 Q60 76 76 68" fill="none" stroke="#7C3AED" strokeWidth="3.2" />
              <circle cx="60" cy="86" r="7.5" fill="#7C3AED" stroke="#1E1B4B" strokeWidth="1.6" />
              <circle cx="57.5" cy="84.5" r="2" fill="#FFFFFF" />
              <circle cx="62.5" cy="84.5" r="2" fill="#FFFFFF" />
              <circle cx="57.5" cy="84.5" r="0.9" fill="#1E1B4B" />
              <circle cx="62.5" cy="84.5" r="0.9" fill="#1E1B4B" />
              <path d="M56.5 89 Q60 91.5 63.5 89" stroke="#FFFFFF" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            </>
          )}
          {shirt === 'shirt_striped_sweater' && (
            <>
              <rect x="27" y="81" width="66" height="7" fill="#E0F2FE" />
              <TinySnowflake cx={60} cy={84.5} r={4} color="#0369A1" />
            </>
          )}
          {shirt === 'shirt_ice_tunic' && (
            <>
              <polygon points="60,72 68,85 60,98 52,85" fill="#CFFAFE" stroke="#0284C7" strokeWidth="1.6" />
              <TinySnowflake cx={60} cy={85} r={4} color="#0284C7" />
            </>
          )}
          {shirt === 'shirt_party_jacket' && (
            <>
              <line x1="60" y1="68" x2="60" y2="100" stroke="#FDE047" strokeWidth="3" />
              <text x="45" y="88" fontSize="11" fill="#FDE047" textAnchor="middle">★</text>
              <text x="75" y="90" fontSize="10" fill="#EC4899" textAnchor="middle">★</text>
            </>
          )}
          {shirt === 'shirt_pumpkin_hoodie' && (
            <>
              <polygon points="52,85 56,79 59,85" fill="#FDE047" />
              <polygon points="61,85 64,79 68,85" fill="#FDE047" />
              <path d="M50 90 L54 94 L58 91 L62 94 L66 91 L70 94" stroke="#FDE047" strokeWidth="2" fill="none" strokeLinecap="round" />
            </>
          )}
          {shirt === 'shirt_summer_hawaiian' && (
            <>
              <circle cx="44" cy="83" r="4.5" fill="#FEF08A" />
              <circle cx="76" cy="87" r="4.5" fill="#FB7185" />
              <circle cx="60" cy="91" r="3.5" fill="#FFFFFF" />
            </>
          )}
        </g>
        </SvgTransformedGroup>
      )}

      {/* PANTS & OVERALLS */}
      {pantsMeta && !pantsMeta.imageSrc && !hasCostume && (
        <SvgTransformedGroup itemId={pants} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="pants" data-clothing-id={pants}>
          {pants === 'pants_snow_overalls' && (
            <>
              <rect x="40" y="71" width="6.5" height="24" rx="2" fill="#2563EB" stroke="#1E1B4B" strokeWidth="2" />
              <rect x="73.5" y="71" width="6.5" height="24" rx="2" fill="#2563EB" stroke="#1E1B4B" strokeWidth="2" />
              <path
                d="M34 90 L86 90 L89 111 C78 114, 68 114, 63 111 L60 104 L57 111 C52 114, 42 114, 31 111 Z"
                fill="#2563EB"
                stroke="#1E1B4B"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <circle cx="43.5" cy="93" r="3.2" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="1.5" />
              <circle cx="76.5" cy="93" r="3.2" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="1.5" />
              <TinySnowflake cx={60} cy={100} r={4} color="#FFFFFF" />
            </>
          )}
          {pants !== 'pants_snow_overalls' && (
            <>
              <path
                d={
                  pants === 'pants_summer_shorts'
                    ? 'M31 94 L89 94 L90 107 L65 107 L60 100 L55 107 L30 107 Z'
                    : 'M30 93 L90 93 L89 113 L66 113 L60 103 L54 113 L31 113 Z'
                }
                fill={pantsMeta.swatch || '#1D4ED8'}
                stroke="#1E1B4B"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {(pants === 'pants_dojo_trousers' || pants === 'pants_royal_pants') && (
                <rect x="30" y="92" width="60" height="5.5" rx="2" fill={pantsMeta.secondary || '#FBBF24'} stroke="#1E1B4B" strokeWidth="1.6" />
              )}
              {pants === 'pants_star_joggers' && (
                <>
                  <circle cx="42" cy="103" r="2.6" fill="#DDD6FE" />
                  <circle cx="78" cy="105" r="2.6" fill="#DDD6FE" />
                </>
              )}
            </>
          )}
        </g>
        </SvgTransformedGroup>
      )}

      {/* NEW CAPE CLASPS */}
      {(outfit === 'outfit_royal_purple_cape' || outfit === 'outfit_crystal_cloak') && (
        <SvgTransformedGroup itemId={outfit} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="outfit" data-clothing-id={outfit}>
          <path
            d="M32 68 Q60 81 88 68 L84 76 Q60 87 36 76 Z"
            fill={outfit === 'outfit_crystal_cloak' ? '#E0F2FE' : '#FBBF24'}
            stroke="#1E1B4B"
            strokeWidth="2"
          />
          <circle
            cx="60"
            cy="75"
            r="5.2"
            fill={outfit === 'outfit_crystal_cloak' ? '#06B6D4' : '#9333EA'}
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          {outfit === 'outfit_crystal_cloak' && <TinySnowflake cx={60} cy={75} r={3.2} color="#FFFFFF" />}
        </g>
        </SvgTransformedGroup>
      )}

      {/* FULL COSTUMES */}
      {costume === 'costume_cardboard' && (
        <SvgTransformedGroup itemId={costume} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="costume" data-clothing-id={costume}>
          {/* Hilarious cardboard box worn around torso */}
          <rect x="24" y="68" width="72" height="44" rx="4" fill="#D97706" stroke="#1E1B4B" strokeWidth="3" />
          <path d="M24 68 L14 78 L24 85 Z" fill="#B45309" stroke="#1E1B4B" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M96 68 L106 78 L96 85 Z" fill="#B45309" stroke="#1E1B4B" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="24" y="68" width="72" height="9" fill="#FDE68A" opacity="0.5" />
          <line x1="60" y1="68" x2="60" y2="112" stroke="#92400E" strokeWidth="2.6" strokeDasharray="5 3" />
          <rect x="38" y="84" width="44" height="17" rx="3" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.8" />
          <text x="60" y="96" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#78350F">BOX!</text>
        </g>
        </SvgTransformedGroup>
      )}
      {costume === 'costume_snowman' && (
        <SvgTransformedGroup itemId={costume} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="costume" data-clothing-id={costume}>
          <path
            d="M25 84 C23 108, 39 114, 60 114 C81 114, 97 108, 95 84 C88 70, 74 68, 60 68 C46 68, 32 70, 25 84 Z"
            fill="#FFFFFF"
            stroke="#1E1B4B"
            strokeWidth="2.8"
          />
          <circle cx="60" cy="86" r="3.4" fill="#1E1B4B" />
          <circle cx="60" cy="99" r="3.4" fill="#1E1B4B" />
          <path d="M31 71 Q60 80 89 71 Q90 78 82 81 Q60 88 38 81 Q30 78 31 71 Z" fill="#EF4444" stroke="#1E1B4B" strokeWidth="2.2" />
        </g>
        </SvgTransformedGroup>
      )}
      {costume === 'costume_ghost' && (
        <SvgTransformedGroup itemId={costume} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="costume" data-clothing-id={costume}>
          <path
            d="M24 66 C24 38, 96 38, 96 66 L98 112 L84 103 L72 114 L60 103 L48 114 L36 103 L22 112 Z"
            fill="#EDE9FE"
            fillOpacity="0.93"
            stroke="#5B21B6"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="54" r="5" fill="#1E1B4B" />
          <circle cx="72" cy="54" r="5" fill="#1E1B4B" />
          <ellipse cx="60" cy="67" rx="5.5" ry="6.5" fill="#7C3AED" />
        </g>
        </SvgTransformedGroup>
      )}
      {costume === 'costume_dragon' && (
        <SvgTransformedGroup itemId={costume} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="costume" data-clothing-id={costume}>
          <path
            d="M26 78 C24 106, 39 113, 60 113 C81 113, 96 106, 94 78 C86 68, 74 67, 60 67 C46 67, 34 68, 26 78 Z"
            fill="#EF4444"
            stroke="#1E1B4B"
            strokeWidth="2.8"
          />
          <ellipse cx="60" cy="94" rx="18" ry="14" fill="#FDE047" stroke="#1E1B4B" strokeWidth="2" />
          <line x1="44" y1="90" x2="76" y2="90" stroke="#EA580C" strokeWidth="2" />
          <line x1="45" y1="98" x2="75" y2="98" stroke="#EA580C" strokeWidth="2" />
        </g>
        </SvgTransformedGroup>
      )}
      {costume === 'costume_royal_knight' && (
        <SvgTransformedGroup itemId={costume} transforms={transforms} previewOverride={previewOverride}>
        <g data-clothing-slot="costume" data-clothing-id={costume}>
          <path
            d="M25 76 C24 105, 38 113, 60 113 C82 113, 96 105, 95 76 L81 67 L60 74 L39 67 Z"
            fill="#2563EB"
            stroke="#1E1B4B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M60 79 L72 86 L69 101 L60 107 L51 101 L48 86 Z" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="2.2" />
          <path d="M20 71 L38 64 L40 77 L22 81 Z" fill="#94A3B8" stroke="#1E1B4B" strokeWidth="2.4" />
          <path d="M100 71 L82 64 L80 77 L98 81 Z" fill="#94A3B8" stroke="#1E1B4B" strokeWidth="2.4" />
        </g>
        </SvgTransformedGroup>
      )}
      </g>
    </g>
  );
};

export const AvatarShoesOverlays: React.FC<LayerProps> = ({
  shoes,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  if (!shoes || shoes === 'shoes_none') return null;
  const meta = COSMETIC_MAP.get(shoes);
  if (meta?.imageSrc) return null;
  const y = isClassic ? 114 : 115;

  return (
    <SvgTransformedGroup itemId={shoes} transforms={transforms} previewOverride={previewOverride}>
    <g data-clothing-slot="shoes" data-clothing-id={shoes}>
      {shoes === 'shoes_ice_skates' ? (
        <>
          <g transform={`translate(34, ${y - 10})`}>
            <rect x="0" y="0" width="22" height="12" rx="5" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="2.3" />
            <rect x="0" y="7" width="22" height="5" rx="2" fill="#38BDF8" stroke="#1E1B4B" strokeWidth="1.6" />
            <line x1="-2" y1="15" x2="25" y2="15" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <g transform={`translate(64, ${y - 10})`}>
            <rect x="0" y="0" width="22" height="12" rx="5" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="2.3" />
            <rect x="0" y="7" width="22" height="5" rx="2" fill="#38BDF8" stroke="#1E1B4B" strokeWidth="1.6" />
            <line x1="-2" y1="15" x2="25" y2="15" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </>
      ) : (
        <>
          <ellipse cx="46" cy={y} rx="14.5" ry="8" fill={meta?.swatch || '#7C3AED'} stroke="#1E1B4B" strokeWidth="2.6" />
          <ellipse cx="74" cy={y} rx="14.5" ry="8" fill={meta?.swatch || '#7C3AED'} stroke="#1E1B4B" strokeWidth="2.6" />
          <path d={`M33 ${y + 3} Q46 ${y + 8} 59 ${y + 3}`} stroke={meta?.secondary || '#FFFFFF'} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d={`M61 ${y + 3} Q74 ${y + 8} 87 ${y + 3}`} stroke={meta?.secondary || '#FFFFFF'} strokeWidth="3.2" fill="none" strokeLinecap="round" />
          {shoes === 'shoes_snow_socks' && (
            <>
              <TinySnowflake cx={46} cy={y - 1} r={3} color="#FFFFFF" />
              <TinySnowflake cx={74} cy={y - 1} r={3} color="#FFFFFF" />
            </>
          )}
        </>
      )}
    </g>
    </SvgTransformedGroup>
  );
};

export const AvatarGlassesOverlays: React.FC<LayerProps> = ({
  glasses,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  if (!glasses || glasses === 'glasses_none') return null;
  const meta = COSMETIC_MAP.get(glasses);
  if (meta?.imageSrc) return null;
  const ey = isClassic ? 25 : 45;
  const lx = isClassic ? 40 : 38;
  const rx = isClassic ? 62 : 65;

  return (
    <SvgTransformedGroup itemId={glasses} transforms={transforms} previewOverride={previewOverride}>
    <g data-clothing-slot="glasses" data-clothing-id={glasses}>
      {glasses === 'glasses_cool_purple' && (
        <g>
          <path d={`M${lx - 2} ${ey} Q${lx + 9} ${ey - 4} ${lx + 20} ${ey + 2} L${rx} ${ey + 2} Q${rx + 11} ${ey - 4} ${rx + 22} ${ey} Q${rx + 18} ${ey + 16} ${rx + 6} ${ey + 15} Q${rx - 1} ${ey + 13} ${rx - 1} ${ey + 6} L${lx + 21} ${ey + 6} Q${lx + 21} ${ey + 13} ${lx + 14} ${ey + 15} Q${lx + 2} ${ey + 16} ${lx - 2} ${ey} Z`} fill="#1E1B4B" stroke="#0F172A" strokeWidth="2.1" />
          <rect x={lx + 2} y={ey + 2} width="14" height="10" rx="4" fill="#A855F7" opacity="0.88" />
          <rect x={rx + 4} y={ey + 2} width="14" height="10" rx="4" fill="#A855F7" opacity="0.88" />
          <line x1={lx + 5} y1={ey + 4} x2={lx + 9} y2={ey + 9} stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <line x1={rx + 7} y1={ey + 4} x2={rx + 11} y2={ey + 9} stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {glasses === 'glasses_nerd_round' && (
        <g stroke="#0F172A" strokeWidth="2.6" fill="#BAE6FD" fillOpacity="0.35">
          <circle cx={lx + 9} cy={ey + 7} r="9.5" />
          <circle cx={rx + 11} cy={ey + 7} r="9.5" />
          <line x1={lx + 18.5} y1={ey + 7} x2={rx + 1.5} y2={ey + 7} />
        </g>
      )}
      {glasses === 'glasses_star_shades' && (
        <g stroke="#78350F" strokeWidth="1.8" fill="#FBBF24">
          <polygon points={`${lx + 9},${ey - 5} ${lx + 12},${ey + 3} ${lx + 21},${ey + 3} ${lx + 14},${ey + 9} ${lx + 16},${ey + 17} ${lx + 9},${ey + 12} ${lx + 2},${ey + 17} ${lx + 4},${ey + 9} ${lx - 3},${ey + 3} ${lx + 6},${ey + 3}`} />
          <polygon points={`${rx + 11},${ey - 5} ${rx + 14},${ey + 3} ${rx + 23},${ey + 3} ${rx + 16},${ey + 9} ${rx + 18},${ey + 17} ${rx + 11},${ey + 12} ${rx + 4},${ey + 17} ${rx + 6},${ey + 9} ${rx - 1},${ey + 3} ${rx + 8},${ey + 3}`} />
          <line x1={lx + 18} y1={ey + 5} x2={rx + 2} y2={ey + 5} stroke="#78350F" strokeWidth="2.5" />
        </g>
      )}
      {glasses === 'glasses_heart_pink' && (
        <g stroke="#831843" strokeWidth="1.9" fill="#EC4899">
          <path d={`M${lx + 9} ${ey + 16} C${lx - 3} ${ey + 9} ${lx - 2} ${ey - 2} ${lx + 5} ${ey - 2} C${lx + 8} ${ey - 2} ${lx + 9} ${ey + 1} ${lx + 9} ${ey + 3} C${lx + 9} ${ey + 1} ${lx + 10} ${ey - 2} ${lx + 13} ${ey - 2} C${lx + 20} ${ey - 2} ${lx + 21} ${ey + 9} ${lx + 9} ${ey + 16} Z`} />
          <path d={`M${rx + 11} ${ey + 16} C${rx - 1} ${ey + 9} ${rx} ${ey - 2} ${rx + 7} ${ey - 2} C${rx + 10} ${ey - 2} ${rx + 11} ${ey + 1} ${rx + 11} ${ey + 3} C${rx + 11} ${ey + 1} ${rx + 12} ${ey - 2} ${rx + 15} ${ey - 2} C${rx + 22} ${ey - 2} ${rx + 23} ${ey + 9} ${rx + 11} ${ey + 16} Z`} />
          <line x1={lx + 18} y1={ey + 6} x2={rx + 2} y2={ey + 6} stroke="#831843" strokeWidth="2.5" />
        </g>
      )}
      {glasses === 'glasses_snow_goggles' && (
        <g stroke="#0F172A" strokeWidth="2.4">
          <rect x={lx - 4} y={ey - 2} width="50" height="17" rx="8.5" fill="#0284C7" />
          <rect x={lx} y={ey + 1.5} width="42" height="10" rx="5" fill="#7DD3FC" />
          <line x1={lx + 6} y1={ey + 3} x2={lx + 14} y2={ey + 10} stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
        </g>
      )}
      {glasses === 'glasses_cyber_visor' && (
        <g stroke="#1E1B4B" strokeWidth="2">
          <path d={`M${lx - 4} ${ey + 1} L${rx + 24} ${ey + 1} L${rx + 19} ${ey + 13} L${lx + 24} ${ey + 11} L${lx + 19} ${ey + 9} L${lx + 1} ${ey + 13} Z`} fill="#06B6D4" fillOpacity="0.88" />
          <line x1={lx + 2} y1={ey + 5} x2={rx + 17} y2={ey + 5} stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
        </g>
      )}
    </g>
    </SvgTransformedGroup>
  );
};

export const AvatarExtraAccessories: React.FC<LayerProps> = ({
  accessory,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  const dy = isClassic ? -12 : 0;
  const meta = accessory ? COSMETIC_MAP.get(accessory) : undefined;
  if (meta?.imageSrc) return null;

  return (
    <SvgTransformedGroup itemId={accessory} transforms={transforms} previewOverride={previewOverride}>
    <g data-clothing-slot="accessory" data-clothing-id={accessory && accessory !== 'acc_none' ? accessory : undefined}>
      {/* Blue Headphones over ears */}
      {accessory === 'acc_blue_headphones' && (
        <g transform={`translate(0, ${isClassic ? -18 : 0})`}>
          <path d="M27 52 C26 12, 94 12, 93 52" fill="none" stroke="#0284C7" strokeWidth="6.5" />
          <path d="M27 52 C26 12, 94 12, 93 52" fill="none" stroke="#1E1B4B" strokeWidth="2.1" />
          <rect x="20" y="42" width="12" height="22" rx="6" fill="#0EA5E9" stroke="#1E1B4B" strokeWidth="2.4" />
          <rect x="88" y="42" width="12" height="22" rx="6" fill="#0EA5E9" stroke="#1E1B4B" strokeWidth="2.4" />
          <TinySnowflake cx={26} cy={53} r={3} color="#FFFFFF" />
          <TinySnowflake cx={94} cy={53} r={3} color="#FFFFFF" />
        </g>
      )}

      {/* Purple Bowtie */}
      {accessory === 'acc_purple_bowtie' && (
        <g transform={`translate(0, ${dy})`}>
          <path d="M60 72 L45 64 Q42 72 45 80 Z" fill="#A855F7" stroke="#1E1B4B" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M60 72 L75 64 Q78 72 75 80 Z" fill="#A855F7" stroke="#1E1B4B" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="56" y="67" width="8" height="10" rx="3" fill="#7C3AED" stroke="#1E1B4B" strokeWidth="1.9" />
        </g>
      )}

      {/* Gold Belt */}
      {accessory === 'acc_gold_belt' && (
        <g transform={`translate(0, ${dy})`}>
          <path d="M28 95 Q60 103 92 95" stroke="#6D28D9" strokeWidth="8.5" fill="none" strokeLinecap="round" />
          <rect x="52" y="92" width="16" height="13" rx="3.5" fill="#FBBF24" stroke="#1E1B4B" strokeWidth="2.2" />
          <rect x="56" y="95.5" width="8" height="6" rx="1.5" fill="#6D28D9" />
        </g>
      )}

      {/* Star Wand & Explorer Wand */}
      {(accessory === 'acc_star_wand' || accessory === 'acc_explorer_wand') && (
        <g className="gz-orb-float" transform={`translate(0, ${dy})`}>
          <line x1="94" y1="88" x2="108" y2="56" stroke={accessory === 'acc_explorer_wand' ? '#F59E0B' : '#A855F7'} strokeWidth="4.8" strokeLinecap="round" />
          <polygon
            points="109,42 112.5,51 122,51.5 114.5,57.5 116.5,67 109,61.5 101.5,67 103.5,57.5 96,51.5 105.5,51"
            fill={accessory === 'acc_explorer_wand' ? '#FDE047' : '#38BDF8'}
            stroke="#1E1B4B"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Candy Bucket */}
      {accessory === 'acc_candy_bucket' && (
        <g className="gz-orb-float" transform={`translate(0, ${dy})`}>
          <path d="M97 86 Q106 72 115 86" stroke="#1E1B4B" strokeWidth="2.2" fill="none" />
          <path d="M95 85 L117 85 L114 103 Q106 106 98 103 Z" fill="#F97316" stroke="#1E1B4B" strokeWidth="2.2" />
          <circle cx="101" cy="84" r="3" fill="#EC4899" />
          <circle cx="107" cy="83" r="3" fill="#FDE047" />
          <circle cx="112" cy="84.5" r="2.6" fill="#38BDF8" />
        </g>
      )}
    </g>
    </SvgTransformedGroup>
  );
};

export const AvatarExtraHats: React.FC<LayerProps> = ({
  hat,
  isClassic,
  transforms = {},
  previewOverride,
}) => {
  if (!hat || hat === 'hat_none') return null;
  const meta = COSMETIC_MAP.get(hat);
  if (meta?.imageSrc) return null;
  const hy = isClassic ? -16 : 0;

  return (
    <SvgTransformedGroup itemId={hat} transforms={transforms} previewOverride={previewOverride}>
    <g transform={`translate(0, ${hy})`} data-clothing-slot="hat" data-clothing-id={hat}>
      {hat === 'hat_winter_snowflake' && (
        <g>
          <path d="M31 37 C31 15, 89 15, 89 37 Z" fill="#0EA5E9" stroke="#1E1B4B" strokeWidth="2.8" />
          <rect x="29" y="31" width="62" height="10" rx="5" fill="#0284C7" stroke="#1E1B4B" strokeWidth="2.4" />
          <circle cx="60" cy="14" r="8" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="2.4" />
          <TinySnowflake cx={60} cy={26} r={4.5} color="#FFFFFF" />
        </g>
      )}
      {hat === 'hat_witch_halloween' && (
        <g>
          <ellipse cx="60" cy="33" rx="38" ry="8" fill="#581C87" stroke="#1E1B4B" strokeWidth="2.8" />
          <path d="M36 32 L54 -2 Q64 -8 70 4 L84 32 Z" fill="#581C87" stroke="#1E1B4B" strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="40" y="24" width="40" height="6" rx="2" fill="#FB923C" stroke="#1E1B4B" strokeWidth="1.8" />
          <TinySnowflake cx={60} cy={14} r={4} color="#FFFFFF" />
        </g>
      )}
      {hat === 'hat_party_cone' && (
        <g>
          <polygon points="60,-6 40,34 80,34" fill="#EC4899" stroke="#1E1B4B" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="60" cy="-7" r="6" fill="#FDE047" stroke="#1E1B4B" strokeWidth="2.2" />
          <line x1="48" y1="18" x2="72" y2="18" stroke="#FDE047" strokeWidth="3.5" />
          <circle cx="53" cy="27" r="2.6" fill="#FFFFFF" />
          <circle cx="67" cy="28" r="2.6" fill="#FDE047" />
        </g>
      )}
      {hat === 'hat_summer_sunhat' && (
        <g>
          <ellipse cx="60" cy="33" rx="40" ry="8.5" fill="#FCD34D" stroke="#1E1B4B" strokeWidth="2.6" />
          <path d="M36 32 C38 14, 82 14, 84 32 Z" fill="#FCD34D" stroke="#1E1B4B" strokeWidth="2.6" />
          <rect x="38" y="25" width="44" height="5.5" fill="#14B8A6" />
        </g>
      )}
      {hat === 'hat_lost_king_crown' && (
        <g className="gz-aura-pulse">
          <path
            d="M34 33 L32 8 L48 21 L60 -2 L72 21 L88 8 L86 33 Z"
            fill="#FBBF24"
            stroke="#1E1B4B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="-3" r="4" fill="#FEF08A" stroke="#1E1B4B" strokeWidth="1.8" />
          <polygon points="60,15 66,23 60,30 54,23" fill="#A855F7" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="44" cy="25" r="2.8" fill="#38BDF8" />
          <circle cx="76" cy="25" r="2.8" fill="#38BDF8" />
        </g>
      )}
      {hat === 'hat_volcano_horns' && (
        <g>
          <path d="M46 35 C20 34, 16 10, 32 -4 C33 12, 40 20, 51 28 Z" fill="#EA580C" stroke="#1E1B4B" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M74 35 C100 34, 104 10, 88 -4 C87 12, 80 20, 69 28 Z" fill="#EA580C" stroke="#1E1B4B" strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="60" cy="30" r="6" fill="#FEF08A" stroke="#EA580C" strokeWidth="2.2" />
        </g>
      )}
      {hat === 'hat_secret_detective' && (
        <g>
          <ellipse cx="60" cy="33" rx="35" ry="7" fill="#475569" stroke="#1E1B4B" strokeWidth="2.6" />
          <path d="M36 32 C38 14, 82 14, 84 32 Z" fill="#475569" stroke="#1E1B4B" strokeWidth="2.6" />
          <rect x="38" y="25" width="44" height="5.5" fill="#38BDF8" />
          <circle cx="76" cy="18" r="6" fill="#E0F2FE" stroke="#1E1B4B" strokeWidth="2.2" />
          <line x1="80.5" y1="22.5" x2="87" y2="29" stroke="#1E1B4B" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
    </g>
    </SvgTransformedGroup>
  );
};
