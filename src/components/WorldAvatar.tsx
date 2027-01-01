import React from 'react';
import { COSMETIC_MAP, EMOTE_META_MAP, WORLD_EMOTES, type ClothingTransform } from '../data/worldCatalog';
import {
  AvatarPersonalTransformsContext,
  AvatarSpeciesContext,
  useClothingTransforms,
  useCosmeticCatalogVersion,
  useMyPersonalTransforms,
} from '../lib/clothingTransforms';
import {
  AvatarBackLayers,
  AvatarExtraAccessories,
  AvatarExtraHats,
  AvatarGlassesOverlays,
  AvatarShoesOverlays,
  AvatarTorsoAndLegsOverlays,
  OrderedCustomItemsLayer,
  SvgTransformedGroup,
} from './AvatarClothingOverlays';

export interface WorldAvatarProps {
  username: string;
  level: number;
  avatarSpecies?: string;
  avatarColor?: string;
  avatarEyeColor?: string;
  avatarEyes?: string;
  avatarExpression?: string;
  avatarHat?: string;
  avatarOutfit?: string;
  avatarShirt?: string;
  avatarPants?: string;
  avatarShoes?: string;
  avatarGlasses?: string;
  avatarCostume?: string;
  avatarAccessory?: string;
  facing?: 'left' | 'right';
  walking?: boolean;
  skating?: boolean;
  isSelf?: boolean;
  isNpc?: boolean;
  npcBadge?: string;
  chatText?: string;
  chatAt?: number;
  emote?: string;
  emoteAt?: number;
  emoteSeq?: number;
  emoteDurationMs?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
  /** Optional single-item transform override used only in the Admin/Player Clothing Editor live preview. */
  transformOverride?: ClothingTransform | null;
  /** Optional per-player personal clothing adjustments (synced over multiplayer). */
  personalTransforms?: Record<string, ClothingTransform>;
  /** Enables exact per-item hit-testing for direct clothing removal (used on self player card only). */
  interactiveClothing?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const SIZE_MAP = {
  xs: 46,
  sm: 70,
  md: 96,
  lg: 136,
  xl: 184,
};

function classicColorFilter(colorId?: string): string {
  switch (colorId) {
    case undefined:
    case '':
    case 'color_classic_purple':
      return 'none';
    case 'color_sky':
      return 'hue-rotate(-70deg) saturate(1.05) brightness(1.08)';
    case 'color_coral':
      return 'hue-rotate(78deg) saturate(1.08) brightness(1.06)';
    case 'color_mint':
      return 'hue-rotate(-118deg) saturate(0.95) brightness(1.08)';
    case 'color_sunny':
      return 'hue-rotate(135deg) saturate(1.2) brightness(1.12)';
    case 'color_lavender':
      return 'hue-rotate(-12deg) saturate(0.85) brightness(1.14)';
    case 'color_frost':
      return 'saturate(0.18) brightness(1.22)';
    case 'color_emerald':
      return 'hue-rotate(-142deg) saturate(1.05) brightness(0.96)';
    case 'color_ember':
      return 'hue-rotate(110deg) saturate(1.3) brightness(1.02)';
    case 'color_crystal':
      return 'hue-rotate(-92deg) saturate(1.12) brightness(1.08)';
    case 'color_midnight':
      return 'hue-rotate(-32deg) saturate(1.1) brightness(0.72)';
    default:
      return 'none';
  }
}

/**
 * Original cute fantasy monster avatar for GAMEZONE ISLANDS.
 * Supports customizable species silhouettes, body colors, eyes, expressions,
 * hats, outfits, accessories, idle/walk/skate animations, speech bubbles, emotes,
 * and overhead username/NPC badges.
 */
export function WorldAvatar({
  username,
  level,
  avatarSpecies = 'species_fluff',
  avatarColor = 'color_sky',
  avatarEyeColor = 'eyecolor_ink',
  avatarEyes = 'eyes_happy',
  avatarExpression = 'expr_smile',
  avatarHat = 'hat_none',
  avatarOutfit = 'outfit_scarf',
  avatarShirt = 'shirt_none',
  avatarPants = 'pants_none',
  avatarShoes = 'shoes_none',
  avatarGlasses = 'glasses_none',
  avatarCostume = 'costume_none',
  avatarAccessory = 'acc_none',
  facing = 'right',
  walking = false,
  skating = false,
  isSelf = false,
  isNpc = false,
  npcBadge,
  chatText,
  chatAt,
  emote,
  emoteAt,
  emoteSeq,
  emoteDurationMs,
  size = 'md',
  showLabel = true,
  transformOverride = null,
  personalTransforms,
  interactiveClothing = false,
  onClick,
}: WorldAvatarProps) {
  const transforms = useClothingTransforms();
  const myPersonalTransforms = useMyPersonalTransforms();
  useCosmeticCatalogVersion();
  const effectivePersonalTransforms =
    personalTransforms !== undefined ? personalTransforms : isSelf ? myPersonalTransforms : undefined;
  const overlayLayerProps = {
    shirt: avatarShirt,
    pants: avatarPants,
    shoes: avatarShoes,
    glasses: avatarGlasses,
    costume: avatarCostume,
    hat: avatarHat,
    outfit: avatarOutfit,
    accessory: avatarAccessory,
    transforms,
    previewOverride: transformOverride,
  };
  const colorMeta = COSMETIC_MAP.get(avatarColor) || COSMETIC_MAP.get('color_sky');
  const eyeColorMeta = COSMETIC_MAP.get(avatarEyeColor) || COSMETIC_MAP.get('eyecolor_ink');
  const hatMeta = COSMETIC_MAP.get(avatarHat);
  const outfitMeta = COSMETIC_MAP.get(avatarOutfit);
  const accMeta = COSMETIC_MAP.get(avatarAccessory);

  const equippedIds = [
    avatarHat,
    avatarOutfit,
    avatarShirt,
    avatarPants,
    avatarShoes,
    avatarGlasses,
    avatarCostume,
    avatarAccessory,
  ];
  const hasSpecialAura = equippedIds.some((id) => {
    if (!id || id.endsWith('_none')) return false;
    const m = COSMETIC_MAP.get(id);
    return m?.rarity === 'special' || m?.rarity === 'legendary';
  });

  const fur = colorMeta?.swatch || '#38BDF8';
  const belly = colorMeta?.secondary || '#E0F2FE';
  const eyeIris = eyeColorMeta?.swatch || '#0F172A';
  const speciesMeta = COSMETIC_MAP.get(avatarSpecies);
  const CUSTOM_IMAGE_SPECIES: Record<string, { src: string; alt: string }> = {
    species_horned: { src: '/assets/aistudio/image_b3cd618d.png', alt: 'אורנלהבזאורוס' },
    species_elad: { src: '/assets/aistudio/image_04e7c1f2.png', alt: 'הלורד האדיר חציל אלעד' },
    species_popgonzaur: { src: '/assets/aistudio/image_cd5cb6fa.png', alt: 'פופגונזאור-השני' },
    species_roygbolus: { src: '/assets/aistudio/image_c9970f0d.png', alt: 'רויגבולוס' },
    species_oren_builder: { src: '/assets/aistudio/image_5c498157.png', alt: 'אורן הבנאי' },
  };
  const fallbackSpeciesImage = CUSTOM_IMAGE_SPECIES[avatarSpecies];
  const customSpeciesImage = speciesMeta?.imageSrc
    ? { src: speciesMeta.imageSrc, alt: speciesMeta.name || fallbackSpeciesImage?.alt || avatarSpecies }
    : fallbackSpeciesImage || null;
  const isClassic = avatarSpecies === 'species_classic';
  const isImageMonster = Boolean(customSpeciesImage);
  const isOrenBuilder = avatarSpecies === 'species_oren_builder';
  const px = SIZE_MAP[size];

  const now = Date.now();
  const showChat = Boolean(chatText && chatAt && now - chatAt < 5800);
  const emoteDef = emote ? EMOTE_META_MAP.get(emote) : undefined;
  const effectiveEmoteDuration = emoteDurationMs || emoteDef?.durationMs || 3400;
  const isEmoteActive = Boolean(
    emote && emoteAt && emoteDef && now - emoteAt >= -1000 && now - emoteAt < effectiveEmoteDuration,
  );
  const activeEmoteId = isEmoteActive ? emote! : null;
  const emoteKey = isEmoteActive ? `${emote}-${emoteSeq ?? emoteAt}` : 'idle';
  const emoteGlyph = isEmoteActive
    ? emoteDef?.glyph || WORLD_EMOTES.find((e) => e.id === emote)?.glyph
    : null;

  const content = (
    <div className="relative flex flex-col items-center select-none pointer-events-auto">
      {/* Speech bubble */}
      {showChat && chatText && (
        <div
          className="absolute bottom-[calc(100%+18px)] z-30 max-w-[195px] w-max rounded-2xl bg-white text-slate-900 border-2 border-sky-400/80 shadow-lg px-3 py-1.5 text-xs font-bold leading-snug text-center gz-pop-in pointer-events-none"
          dir="rtl"
        >
          <span>{chatText}</span>
          <span
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 -bottom-[7px] w-3 h-3 bg-white border-r-2 border-b-2 border-sky-400/80 rotate-45"
          />
        </div>
      )}

      {/* Expressive Character Emote FX Overlay */}
      {isEmoteActive && activeEmoteId && size !== 'xs' && (
        <div
          key={`fx-${emoteKey}`}
          className="pointer-events-none absolute inset-0 z-30"
          aria-hidden="true"
        >
          {activeEmoteId === 'sleep' && (
            <>
              <span
                className="gz-fx-rise absolute top-2 right-1 text-base font-black text-indigo-100 drop-shadow-[0_2px_4px_rgba(30,27,75,0.9)]"
                style={{ '--fx-dx': '10px', animationDelay: '0s' } as React.CSSProperties}
              >
                Z
              </span>
              <span
                className="gz-fx-rise absolute -top-2 right-4 text-sm font-black text-sky-200 drop-shadow-[0_2px_4px_rgba(30,27,75,0.9)]"
                style={{ '--fx-dx': '14px', animationDelay: '0.45s' } as React.CSSProperties}
              >
                z
              </span>
              <span
                className="gz-fx-rise absolute -top-4 right-7 text-xs font-black text-indigo-200 drop-shadow-[0_2px_4px_rgba(30,27,75,0.9)]"
                style={{ '--fx-dx': '12px', animationDelay: '0.9s' } as React.CSSProperties}
              >
                z
              </span>
            </>
          )}
          {activeEmoteId === 'cry' && (
            <>
              <span
                className="gz-fx-tear absolute top-[34%] left-[26%] w-2.5 h-3.5 rounded-full bg-sky-400 border border-white/80 shadow"
                style={{ '--fx-dx': '-8px', animationDelay: '0s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-tear absolute top-[34%] right-[26%] w-2.5 h-3.5 rounded-full bg-sky-400 border border-white/80 shadow"
                style={{ '--fx-dx': '8px', animationDelay: '0.3s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-tear absolute top-[40%] left-[22%] w-2 h-3 rounded-full bg-cyan-300 border border-white/70"
                style={{ '--fx-dx': '-12px', animationDelay: '0.55s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-tear absolute top-[40%] right-[22%] w-2 h-3 rounded-full bg-cyan-300 border border-white/70"
                style={{ '--fx-dx': '12px', animationDelay: '0.7s' } as React.CSSProperties}
              />
            </>
          )}
          {activeEmoteId === 'dance' && (
            <>
              <span
                className="gz-fx-rise absolute -top-2 left-1 text-lg font-black text-fuchsia-300 drop-shadow-[0_2px_4px_rgba(15,23,42,0.7)]"
                style={{ '--fx-dx': '-12px', animationDelay: '0s' } as React.CSSProperties}
              >
                ♪
              </span>
              <span
                className="gz-fx-rise absolute -top-1 right-1 text-xl font-black text-amber-300 drop-shadow-[0_2px_4px_rgba(15,23,42,0.7)]"
                style={{ '--fx-dx': '12px', animationDelay: '0.35s' } as React.CSSProperties}
              >
                ♫
              </span>
              <span
                className="gz-fx-rise absolute top-4 left-0 text-sm font-black text-cyan-300 drop-shadow"
                style={{ '--fx-dx': '-16px', animationDelay: '0.7s' } as React.CSSProperties}
              >
                ♪
              </span>
            </>
          )}
          {activeEmoteId === 'laugh' && (
            <>
              <span
                className="gz-fx-burst absolute top-2 left-2 rounded-lg bg-amber-300 border border-amber-900/50 px-1.5 py-0.5 text-[10px] font-black text-amber-950 shadow"
                style={{ '--fx-dx': '-18px', '--fx-dy': '-20px', animationDelay: '0s' } as React.CSSProperties}
              >
                חה!
              </span>
              <span
                className="gz-fx-burst absolute top-0 right-1 rounded-lg bg-yellow-200 border border-amber-900/40 px-1.5 py-0.5 text-[10px] font-black text-amber-950 shadow"
                style={{ '--fx-dx': '18px', '--fx-dy': '-22px', animationDelay: '0.35s' } as React.CSSProperties}
              >
                חה!
              </span>
            </>
          )}
          {activeEmoteId === 'wave' && (
            <>
              <span
                className="gz-fx-burst absolute top-[32%] -left-1 text-base font-black text-amber-300 drop-shadow"
                style={{ '--fx-dx': '-12px', '--fx-dy': '-10px', animationDelay: '0s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                className="gz-fx-burst absolute top-[28%] -right-1 text-base font-black text-sky-300 drop-shadow"
                style={{ '--fx-dx': '12px', '--fx-dy': '-10px', animationDelay: '0.35s' } as React.CSSProperties}
              >
                ✦
              </span>
            </>
          )}
          {activeEmoteId === 'clap' && (
            <>
              <span
                className="gz-fx-burst absolute top-[45%] left-0 text-sm font-black text-amber-300 drop-shadow"
                style={{ '--fx-dx': '-18px', '--fx-dy': '-8px', animationDelay: '0s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                className="gz-fx-burst absolute top-[45%] right-0 text-sm font-black text-amber-300 drop-shadow"
                style={{ '--fx-dx': '18px', '--fx-dy': '-8px', animationDelay: '0.18s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                className="gz-fx-burst absolute top-[34%] left-1/2 -translate-x-1/2 text-xs font-black text-yellow-200 drop-shadow"
                style={{ '--fx-dx': '0px', '--fx-dy': '-22px', animationDelay: '0.3s' } as React.CSSProperties}
              >
                ★
              </span>
            </>
          )}
          {activeEmoteId === 'dizzy' && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-2 h-2 flex items-center justify-center">
              <span className="gz-fx-orbit absolute text-base text-yellow-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                ★
              </span>
              <span
                className="gz-fx-orbit absolute text-sm text-sky-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"
                style={{ animationDelay: '-0.43s' }}
              >
                ✦
              </span>
              <span
                className="gz-fx-orbit absolute text-sm text-pink-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"
                style={{ animationDelay: '-0.86s' }}
              >
                ★
              </span>
            </div>
          )}
          {activeEmoteId === 'shock' && (
            <span className="gz-fx-pop absolute -top-9 left-1/2 -translate-x-1/2 rounded-full bg-rose-600 text-white border-2 border-white px-2 py-0.5 text-sm font-black shadow-lg">
              !
            </span>
          )}
          {activeEmoteId === 'flex' && (
            <>
              <span
                className="gz-fx-burst absolute top-[38%] -left-2 text-lg text-amber-300 drop-shadow"
                style={{ '--fx-dx': '-10px', '--fx-dy': '-14px', animationDelay: '0s' } as React.CSSProperties}
              >
                ✦
              </span>
              <span
                className="gz-fx-burst absolute top-[38%] -right-2 text-lg text-amber-300 drop-shadow"
                style={{ '--fx-dx': '10px', '--fx-dy': '-14px', animationDelay: '0.25s' } as React.CSSProperties}
              >
                ✦
              </span>
            </>
          )}
          {(activeEmoteId === 'party' || activeEmoteId === 'cheer') && (
            <>
              <span
                className="gz-fx-burst absolute top-2 left-[22%] w-2 h-2 rounded-sm bg-pink-400"
                style={{ '--fx-dx': '-18px', '--fx-dy': '-24px', animationDelay: '0s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-burst absolute top-2 right-[22%] w-2 h-2 rounded-sm bg-amber-300"
                style={{ '--fx-dx': '18px', '--fx-dy': '-26px', animationDelay: '0.2s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-burst absolute top-4 left-[35%] w-2 h-2 rounded-full bg-cyan-300"
                style={{ '--fx-dx': '-8px', '--fx-dy': '-28px', animationDelay: '0.35s' } as React.CSSProperties}
              />
              <span
                className="gz-fx-burst absolute top-4 right-[35%] w-2 h-2 rounded-full bg-lime-300"
                style={{ '--fx-dx': '12px', '--fx-dy': '-24px', animationDelay: '0.5s' } as React.CSSProperties}
              />
            </>
          )}
          {activeEmoteId === 'heart' && (
            <>
              <span
                className="gz-fx-rise absolute top-0 left-[22%] text-base text-rose-500 drop-shadow"
                style={{ '--fx-dx': '-10px', animationDelay: '0s' } as React.CSSProperties}
              >
                ❤
              </span>
              <span
                className="gz-fx-rise absolute -top-2 right-[22%] text-lg text-pink-400 drop-shadow"
                style={{ '--fx-dx': '10px', animationDelay: '0.35s' } as React.CSSProperties}
              >
                ❤
              </span>
            </>
          )}
          {activeEmoteId === 'silly' && (
            <span
              className="gz-fx-rise absolute -top-3 left-1/2 -translate-x-1/2 text-base font-black text-lime-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              style={{ '--fx-dx': '8px' } as React.CSSProperties}
            >
              ?!
            </span>
          )}
          {activeEmoteId === 'dramatic' && (
            <>
              <span
                className="gz-fx-rise absolute top-0 right-2 text-base text-violet-200 drop-shadow"
                style={{ '--fx-dx': '14px', animationDelay: '0s' } as React.CSSProperties}
              >
                ✧
              </span>
              <span
                className="gz-fx-rise absolute top-2 left-2 text-sm text-amber-200 drop-shadow"
                style={{ '--fx-dx': '-14px', animationDelay: '0.4s' } as React.CSSProperties}
              >
                ✧
              </span>
            </>
          )}
          {(activeEmoteId === 'fire' || activeEmoteId === 'water' || activeEmoteId === 'snow') && emoteGlyph && (
            <div className="gz-emote-float absolute -top-8 left-1/2 -translate-x-1/2 text-2xl drop-shadow">
              {emoteGlyph}
            </div>
          )}
        </div>
      )}

      {/* Ground shadow / Ice shimmer ring / NPC aura */}
      {size !== 'xs' && (
        <div
          className={`absolute bottom-0.5 rounded-full pointer-events-none transition-all duration-150 ${
            isNpc
              ? 'bg-amber-300/60 ring-2 ring-amber-200/90 blur-[1px]'
              : skating
                ? 'bg-cyan-300/60 ring-2 ring-white/80 blur-[1px]'
                : 'bg-slate-900/28 blur-[2px]'
          }`}
          style={{
            width: skating || isNpc ? px * 0.78 : px * 0.68,
            height: px * 0.16,
            transform: walking ? 'scaleX(0.9)' : 'scaleX(1)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Special / Legendary subtle sparkle aura */}
      {hasSpecialAura && size !== 'xs' && (
        <div
          className="absolute inset-0 rounded-full pointer-events-none bg-gradient-to-tr from-fuchsia-400/20 via-amber-300/15 to-cyan-300/25 blur-md animate-pulse"
          aria-hidden="true"
        />
      )}

      {/* Original Fantasy Monster SVG or Preserved Custom Monster PNG */}
      <div
        key={emoteKey}
        className={`relative z-10 transition-transform duration-100 ${
          interactiveClothing ? 'gz-interactive-clothing' : ''
        } ${
          isEmoteActive && activeEmoteId
            ? `gz-emote-anim-${activeEmoteId}`
            : skating
              ? 'gz-avatar-skate'
              : walking
                ? 'gz-avatar-walk'
                : 'gz-avatar-idle'
        }`}
        style={{ width: px, height: px * 1.12 }}
      >
        {isClassic ? (
          <div
            className="relative w-full h-full"
            style={{ transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)' }}
          >
            {/* Back layer (wings, backpack, capes behind the exact custom monster image) */}
            <svg
              viewBox="0 0 120 134"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              {avatarAccessory === 'acc_wings' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <path
                    d="M36 62 C5 38, 0 58, 8 76 C16 88, 34 83, 44 76 Z"
                    fill={accMeta?.swatch || '#E0E7FF'}
                    stroke="#6366F1"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M84 62 C115 38, 120 58, 112 76 C104 88, 86 83, 76 76 Z"
                    fill={accMeta?.swatch || '#E0E7FF'}
                    stroke="#6366F1"
                    strokeWidth="2.5"
                  />
                  <circle cx="15" cy="62" r="3" fill="#FDE047" />
                  <circle cx="105" cy="62" r="3" fill="#FDE047" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_backpack' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <rect x="14" y="56" width="24" height="34" rx="8" fill={accMeta?.swatch || '#B45309'} stroke="#78350F" strokeWidth="2.5" />
                  <rect x="17" y="66" width="18" height="10" rx="4" fill="#FCD34D" opacity="0.95" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_cape' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <path
                  d="M31 54 L11 114 C36 124, 84 124, 109 114 L89 54 Z"
                  fill={outfitMeta?.swatch || '#7C3AED'}
                  stroke="#FBBF24"
                  strokeWidth="3"
                  data-clothing-slot="outfit"
                  data-clothing-id={avatarOutfit}
                />
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_ranger' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <path
                  d="M30 56 L14 112 C38 120, 82 120, 106 112 L90 56 Z"
                  fill="#14532D"
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  data-clothing-slot="outfit"
                  data-clothing-id={avatarOutfit}
                />
                </SvgTransformedGroup>
              )}
              <AvatarBackLayers {...overlayLayerProps} isClassic />
            </svg>

            {/* Exact Original Custom Monster Image (preserved without redrawing) */}
            <img
              src="/assets/aistudio/image_3616d407.png"
              alt={username || 'המפלצת המקורית'}
              draggable={false}
              referrerPolicy="no-referrer"
              data-avatar-body="true"
              data-flipped={facing === 'left' ? 'true' : 'false'}
              className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none drop-shadow-[0_4px_7px_rgba(15,23,42,0.28)]"
              style={{ filter: classicColorFilter(avatarColor) }}
            />

            {/* Foreground customization overlays aligned precisely to the original monster */}
            <svg
              viewBox="0 0 120 134"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              {/* Classic Monster Outfits (around torso/neck y=52..106) */}
              {avatarOutfit === 'outfit_parka' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M27 72 C24 98, 37 110, 60 110 C83 110, 96 98, 93 72 C85 58, 74 54, 60 54 C46 54, 35 58, 27 72 Z"
                    fill={outfitMeta?.swatch || '#10B981'}
                    stroke="#0F172A"
                    strokeWidth="2.8"
                  />
                  <rect x="57" y="56" width="6" height="53" rx="3" fill="#FEF9C3" />
                  <path d="M29 100 Q60 110 91 100" stroke="#FEF9C3" strokeWidth="5.5" strokeLinecap="round" fill="none" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_ranger' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M26 68 C25 98, 38 110, 60 110 C82 110, 95 98, 94 68 L79 54 L60 66 L41 54 Z"
                    fill="#15803D"
                    stroke="#0F172A"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path d="M28 84 Q60 95 92 84" stroke="#92400E" strokeWidth="6" fill="none" />
                  <rect x="54" y="84" width="12" height="8.5" rx="2" fill="#FDE047" stroke="#0F172A" strokeWidth="1.8" />
                  <path d="M40 56 L60 69 L80 56" stroke="#FDE047" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_lava_armor' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M26 69 C25 98, 38 110, 60 110 C82 110, 95 98, 94 69 L80 54 L60 63 L40 54 Z"
                    fill="#7F1D1D"
                    stroke="#0F172A"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <polygon points="60,72 71,84 60,96 49,84" fill="#FB923C" stroke="#FEF08A" strokeWidth="2" />
                  <polygon points="60,77 65.5,84 60,91 54.5,84" fill="#FEF08A" />
                  <path d="M21 66 L36 55 L39 68 L23 73 Z" fill="#B91C1C" stroke="#0F172A" strokeWidth="2.4" strokeLinejoin="round" />
                  <path d="M99 66 L84 55 L81 68 L97 73 Z" fill="#B91C1C" stroke="#0F172A" strokeWidth="2.4" strokeLinejoin="round" />
                </g>
                </SvgTransformedGroup>
              )}
              {(avatarOutfit === 'outfit_gi_fire' ||
                avatarOutfit === 'outfit_gi_water' ||
                avatarOutfit === 'outfit_gi_snow') && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M27 70 C26 98, 39 110, 60 110 C81 110, 94 98, 93 70 L79 54 L60 72 L41 54 Z"
                    fill={outfitMeta?.swatch || '#EA580C'}
                    stroke="#0F172A"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <path d="M41 54 L62 88" stroke={outfitMeta?.secondary || '#FDE047'} strokeWidth="4" strokeLinecap="round" />
                  <path d="M79 54 L58 88" stroke={outfitMeta?.secondary || '#FDE047'} strokeWidth="4" strokeLinecap="round" />
                  <rect x="27" y="86" width="66" height="7.5" rx="3.5" fill="#0F172A" />
                  <circle cx="60" cy="89.5" r="5" fill={outfitMeta?.secondary || '#FDE047'} />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_scarf' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M30 53 Q60 66 90 53 Q92 61 84 64 Q60 73 36 64 Q28 61 30 53 Z"
                    fill={outfitMeta?.swatch || '#3B82F6'}
                    stroke="#0F172A"
                    strokeWidth="2.6"
                  />
                  <rect x="69" y="59" width="12" height="23" rx="5" fill={outfitMeta?.swatch || '#3B82F6'} stroke="#0F172A" strokeWidth="2.3" />
                  <rect x="69" y="72" width="12" height="4.5" fill={outfitMeta?.secondary || '#DBEAFE'} />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_cape' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path d="M32 54 Q60 65 88 54 L84 62 Q60 72 36 62 Z" fill="#FBBF24" stroke="#0F172A" strokeWidth="2.2" />
                  <circle cx="60" cy="61" r="5" fill="#7C3AED" stroke="#FEF08A" strokeWidth="2" />
                </g>
                </SvgTransformedGroup>
              )}

              {/* Classic Monster Neck/Hand Accessories */}
              {avatarAccessory === 'acc_medal' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <path d="M46 54 L60 76 L74 54" stroke="#EF4444" strokeWidth="3.2" fill="none" />
                  <circle cx="60" cy="79" r="8" fill="#F59E0B" stroke="#78350F" strokeWidth="2.2" />
                  <text x="60" y="82.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#78350F">★</text>
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_lantern' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <line x1="103" y1="86" x2="112" y2="70" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
                  <line x1="112" y1="70" x2="112" y2="77" stroke="#0F172A" strokeWidth="1.8" />
                  <circle cx="112" cy="84" r="10" fill="#FDE047" opacity="0.35" />
                  <rect x="106" y="77" width="12" height="14" rx="4" fill="#FEF08A" stroke="#0F172A" strokeWidth="2.1" />
                  <circle cx="112" cy="84" r="3" fill="#FFFFFF" />
                </g>
                </SvgTransformedGroup>
              )}

              {/* Eye Color / Eye Style Overlay (only when non-default so original stays 100% unaltered) */}
              {(avatarEyeColor !== 'eyecolor_ink' || avatarEyes !== 'eyes_happy') && (
                <g className="gz-eye-blink" data-avatar-body="true">
                  {avatarEyes === 'eyes_wink' ? (
                    <>
                      <path
                        d="M44 26 C44 19, 58 19, 59 27 C60 19, 75 19, 76 26 C77 35, 70 40, 62 39 L58 39 C49 40, 43 35, 44 26 Z"
                        fill="#FFFFFF"
                        stroke="#0F172A"
                        strokeWidth="2.2"
                      />
                      <ellipse cx="52.5" cy="31.5" rx="4.2" ry="4.8" fill={eyeIris} />
                      <circle cx="51" cy="29.5" r="1.7" fill="#FFFFFF" />
                      <path d="M62 32 Q68 25 73.5 32" stroke="#0F172A" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                    </>
                  ) : avatarEyes === 'eyes_sleepy' ? (
                    <>
                      <path
                        d="M44 26 C44 19, 58 19, 59 27 C60 19, 75 19, 76 26 C77 35, 70 40, 62 39 L58 39 C49 40, 43 35, 44 26 Z"
                        fill="#FFFFFF"
                        stroke="#0F172A"
                        strokeWidth="2.2"
                      />
                      <path d="M47 32 Q52.5 36.5 57.5 32" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
                      <path d="M62 32 Q67.5 36.5 73 32" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
                    </>
                  ) : avatarEyes === 'eyes_cool' ? (
                    <>
                      <path
                        d="M44 26 C44 19, 58 19, 59 27 C60 19, 75 19, 76 26 C77 35, 70 40, 62 39 L58 39 C49 40, 43 35, 44 26 Z"
                        fill="#FFFFFF"
                        stroke="#0F172A"
                        strokeWidth="2.2"
                      />
                      <ellipse cx="52.5" cy="32" rx="4.2" ry="4.5" fill={avatarEyeColor === 'eyecolor_ink' ? '#1D4ED8' : eyeIris} />
                      <circle cx="51" cy="30" r="1.5" fill="#FFFFFF" />
                      <ellipse cx="67.5" cy="32" rx="4.2" ry="4.5" fill={avatarEyeColor === 'eyecolor_ink' ? '#1D4ED8' : eyeIris} />
                      <circle cx="66" cy="30" r="1.5" fill="#FFFFFF" />
                      <path d="M43 24 L58 27" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
                      <path d="M77 24 L62 27" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
                    </>
                  ) : avatarEyes === 'eyes_star' ? (
                    <>
                      <path
                        d="M44 26 C44 19, 58 19, 59 27 C60 19, 75 19, 76 26 C77 35, 70 40, 62 39 L58 39 C49 40, 43 35, 44 26 Z"
                        fill="#1E1B4B"
                        stroke="#0F172A"
                        strokeWidth="2.2"
                      />
                      <text x="52.5" y="35.5" textAnchor="middle" fontSize="11.5" fill="#FDE047">★</text>
                      <text x="67.5" y="35.5" textAnchor="middle" fontSize="11.5" fill="#FDE047">★</text>
                    </>
                  ) : avatarEyes === 'eyes_fierce' ? (
                    <>
                      <path
                        d="M44 26 C44 19, 58 19, 59 27 C60 19, 75 19, 76 26 C77 35, 70 40, 62 39 L58 39 C49 40, 43 35, 44 26 Z"
                        fill="#FEF2F2"
                        stroke="#0F172A"
                        strokeWidth="2.2"
                      />
                      <ellipse cx="52.5" cy="32" rx="4.2" ry="4.6" fill={avatarEyeColor === 'eyecolor_ink' ? '#DC2626' : eyeIris} />
                      <circle cx="51" cy="30" r="1.6" fill="#FEF08A" />
                      <ellipse cx="67.5" cy="32" rx="4.2" ry="4.6" fill={avatarEyeColor === 'eyecolor_ink' ? '#DC2626' : eyeIris} />
                      <circle cx="66" cy="30" r="1.6" fill="#FEF08A" />
                      <path d="M43 22 L59 28" stroke="#0F172A" strokeWidth="3.3" strokeLinecap="round" />
                      <path d="M77 22 L61 28" stroke="#0F172A" strokeWidth="3.3" strokeLinecap="round" />
                    </>
                  ) : (
                    /* Colorized classic pupils keeping the exact original joined white eyes silhouette */
                    <>
                      <ellipse cx="53.5" cy="32" rx="4.4" ry="5" fill={eyeIris} />
                      <circle cx="52.2" cy="30.2" r="1.6" fill="#FFFFFF" />
                      <ellipse cx="66.2" cy="32" rx="4.4" ry="5" fill={eyeIris} />
                      <circle cx="64.9" cy="30.2" r="1.6" fill="#FFFFFF" />
                    </>
                  )}
                </g>
              )}

              {/* Expression Overlay (only when non-default so original smile+fangs stay untouched) */}
              {avatarExpression !== 'expr_smile' && (
                <g data-avatar-body="true">
                  <ellipse cx="60" cy="44.5" rx="18" ry="6.8" fill={avatarColor === 'color_classic_purple' || !avatarColor ? '#7218DA' : '#6D28D9'} opacity="0.96" />
                  {avatarExpression === 'expr_cat' ? (
                    <path d="M51 43 Q55.5 48 60 43 Q64.5 48 69 43" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                  ) : avatarExpression === 'expr_grin' ? (
                    <g>
                      <path d="M48 41 Q60 54 72 41 Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.3" strokeLinejoin="round" />
                      <path d="M53 46 Q60 49 67 46" stroke="#FB7185" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    </g>
                  ) : avatarExpression === 'expr_ooh' ? (
                    <ellipse cx="60" cy="44.5" rx="4.8" ry="5.5" fill="#F43F5E" stroke="#0F172A" strokeWidth="2.2" />
                  ) : avatarExpression === 'expr_shy' ? (
                    <>
                      <ellipse cx="42" cy="42" rx="6" ry="3.4" fill="#FB7185" opacity="0.82" />
                      <ellipse cx="78" cy="42" rx="6" ry="3.4" fill="#FB7185" opacity="0.82" />
                      <path d="M55 44 Q60 46.5 65 44" stroke="#0F172A" strokeWidth="2.3" fill="none" strokeLinecap="round" />
                    </>
                  ) : (
                    <g>
                      <path d="M51 45 Q61 47 71 40" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
                      <polygon points="65,42 68.5,41 67,45.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" strokeLinejoin="round" />
                    </g>
                  )}
                </g>
              )}

              {/* Sunglasses */}
              {avatarAccessory === 'acc_shades' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <rect x="40" y="23" width="19" height="14" rx="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
                  <rect x="62" y="23" width="19" height="14" rx="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
                  <path d="M59 29 L62 29" stroke="#0F172A" strokeWidth="3" />
                  <path d="M44 27 L50 33" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
                  <path d="M66 27 L72 33" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
                </g>
                </SvgTransformedGroup>
              )}

              {/* Floating Elemental Orb */}
              {avatarAccessory === 'acc_orb' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <circle cx="106" cy="24" r="9.5" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.2" />
                  <circle cx="103" cy="21" r="3" fill="#FFFFFF" opacity="0.95" />
                  <circle cx="109" cy="27" r="3.6" fill="#F97316" opacity="0.9" />
                </g>
                </SvgTransformedGroup>
              )}

              {/* Classic Monster Hats (sitting cleanly atop head between the striped horns) */}
              {avatarHat === 'hat_beanie' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <path d="M35 20 C35 -2, 85 -2, 85 20 Z" fill={hatMeta?.swatch || '#EF4444'} stroke="#0F172A" strokeWidth="2.8" />
                  <rect x="33" y="15" width="54" height="9" rx="4.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                  <circle cx="60" cy="-2" r="7" fill={hatMeta?.secondary || '#FEF08A'} stroke="#0F172A" strokeWidth="2.4" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_explorer' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <ellipse cx="60" cy="15" rx="34" ry="7" fill={hatMeta?.swatch || '#D97706'} stroke="#0F172A" strokeWidth="2.6" />
                  <path d="M40 14 C42 -2, 78 -2, 80 14 Z" fill={hatMeta?.swatch || '#D97706'} stroke="#0F172A" strokeWidth="2.6" />
                  <rect x="41" y="9" width="38" height="5" fill={hatMeta?.secondary || '#92400E'} />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_dojo' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <rect x="34" y="14" width="52" height="9" rx="4" fill={hatMeta?.swatch || '#DC2626'} stroke="#0F172A" strokeWidth="2.4" />
                  <circle cx="60" cy="18.5" r="3.8" fill={hatMeta?.secondary || '#FDE047'} />
                  <path d="M35 18 L20 10 L26 23 Z" fill="#DC2626" stroke="#0F172A" strokeWidth="2" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_ninja_mask' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  {/* Flowing obsidian tail ribbons */}
                  <path d="M34 19 L14 14 L22 25 L10 28 L33 27 Z" fill="#0F172A" stroke="#020617" strokeWidth="1.8" />
                  {/* Sleek ninja cowl & golden brow emblem */}
                  <path d="M31 28 C30 2, 90 2, 89 28 Q60 22 31 28 Z" fill="#0F172A" stroke="#020617" strokeWidth="2.4" />
                  <path d="M33 17 Q60 11 87 17 L86 24 Q60 19 34 24 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.4" />
                  <polygon points="60,11 65,17 60,23 55,17" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1" />
                  {/* Lower face veil leaving expressive eyes visible */}
                  <path d="M33 44 Q60 39 87 44 L83 62 Q60 67 37 62 Z" fill="#0F172A" stroke="#020617" strokeWidth="2" />
                  <path d="M40 47 Q60 44 80 47" stroke="#F59E0B" strokeWidth="1.2" fill="none" opacity="0.85" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_mushroom' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <path d="M26 19 C28 -6, 92 -6, 94 19 Q60 25 26 19 Z" fill="#E11D48" stroke="#0F172A" strokeWidth="2.6" />
                  <circle cx="43" cy="9" r="4.5" fill="#FEF3C7" />
                  <circle cx="62" cy="4" r="5.5" fill="#FEF3C7" />
                  <circle cx="77" cy="11" r="4" fill="#FEF3C7" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_captain' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <path d="M28 16 Q60 -3 92 16 Q60 22 28 16 Z" fill={hatMeta?.swatch || '#1E3A8A'} stroke="#0F172A" strokeWidth="2.6" />
                  <path d="M32 15 Q60 2 88 15" stroke="#FBBF24" strokeWidth="2.8" fill="none" />
                  <circle cx="60" cy="10" r="4.5" fill="#FBBF24" stroke="#78350F" strokeWidth="1.5" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_wizard' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <ellipse cx="60" cy="15" rx="33" ry="6.5" fill={hatMeta?.swatch || '#6D28D9'} stroke="#0F172A" strokeWidth="2.5" />
                  <path d="M40 14 L62 -14 L80 14 Z" fill={hatMeta?.swatch || '#6D28D9'} stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
                  <text x="60" y="7" textAnchor="middle" fontSize="10.5" fill="#FDE047">★</text>
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_crystal_tiara' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <path d="M38 17 L44 3 L52 11 L60 -7 L68 11 L76 3 L82 17 Z" fill="#22D3EE" stroke="#0F172A" strokeWidth="2.3" strokeLinejoin="round" />
                  <polygon points="60,-3 64,6 60,13 56,6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.3" />
                  <circle cx="45" cy="11" r="2.4" fill="#FFFFFF" />
                  <circle cx="75" cy="11" r="2.4" fill="#FFFFFF" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarHat === 'hat_crown' && (
                <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
                  <path d="M38 17 L36 -3 L49 6 L60 -8 L71 6 L84 -3 L82 17 Z" fill={hatMeta?.swatch || '#F59E0B'} stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
                  <circle cx="60" cy="9.5" r="3.8" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.4" />
                  <circle cx="47" cy="11" r="2.7" fill="#38BDF8" />
                  <circle cx="73" cy="11" r="2.7" fill="#34D399" />
                </g>
                </SvgTransformedGroup>
              )}
              <AvatarTorsoAndLegsOverlays {...overlayLayerProps} isClassic />
              <AvatarShoesOverlays {...overlayLayerProps} isClassic />
              <AvatarGlassesOverlays {...overlayLayerProps} isClassic />
              <AvatarExtraAccessories {...overlayLayerProps} isClassic />
              <AvatarExtraHats {...overlayLayerProps} isClassic />
              <OrderedCustomItemsLayer {...overlayLayerProps} targetLayer="front" isClassic />
            </svg>
          </div>
        ) : isImageMonster && customSpeciesImage ? (
          <div
            className="relative w-full h-full"
            style={{ transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)' }}
          >
            {/* Back layer (wings, backpack, capes behind custom image monster) */}
            {!isOrenBuilder && (
            <svg
              viewBox="0 0 120 134"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              {avatarAccessory === 'acc_wings' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <path
                    d="M36 70 C5 46, 0 66, 8 84 C16 96, 34 91, 44 84 Z"
                    fill={accMeta?.swatch || '#E0E7FF'}
                    stroke="#6366F1"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M84 70 C115 46, 120 66, 112 84 C104 96, 86 91, 76 84 Z"
                    fill={accMeta?.swatch || '#E0E7FF'}
                    stroke="#6366F1"
                    strokeWidth="2.5"
                  />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_backpack' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <rect x="14" y="64" width="24" height="34" rx="8" fill={accMeta?.swatch || '#B45309'} stroke="#78350F" strokeWidth="2.5" />
                  <rect x="17" y="74" width="18" height="10" rx="4" fill="#FCD34D" opacity="0.95" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_cape' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <path
                  d="M31 60 L11 118 C36 128, 84 128, 109 118 L89 60 Z"
                  fill={outfitMeta?.swatch || '#7C3AED'}
                  stroke="#FBBF24"
                  strokeWidth="3"
                  data-clothing-slot="outfit"
                  data-clothing-id={avatarOutfit}
                />
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_ranger' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <path
                  d="M30 62 L14 116 C38 124, 82 124, 106 116 L90 62 Z"
                  fill="#14532D"
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  data-clothing-slot="outfit"
                  data-clothing-id={avatarOutfit}
                />
                </SvgTransformedGroup>
              )}
              <AvatarBackLayers {...overlayLayerProps} />
            </svg>
            )}

            {/* Exact Original Monster Image (preserved without redrawing or recoloring) */}
            <img
              src={customSpeciesImage.src}
              alt={username || customSpeciesImage.alt}
              draggable={false}
              referrerPolicy="no-referrer"
              data-avatar-body="true"
              data-flipped={facing === 'left' ? 'true' : 'false'}
              className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none drop-shadow-[0_4px_7px_rgba(15,23,42,0.28)]"
            />

            {/* Foreground customization overlays aligned to custom image monster */}
            {!isOrenBuilder && (
            <svg
              viewBox="0 0 120 134"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              {avatarOutfit === 'outfit_scarf' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path
                    d="M30 58 Q60 70 90 58 Q92 66 84 69 Q60 78 36 69 Q28 66 30 58 Z"
                    fill={outfitMeta?.swatch || '#3B82F6'}
                    stroke="#0F172A"
                    strokeWidth="2.6"
                  />
                  <rect x="69" y="64" width="12" height="23" rx="5" fill={outfitMeta?.swatch || '#3B82F6'} stroke="#0F172A" strokeWidth="2.3" />
                  <rect x="69" y="77" width="12" height="4.5" fill={outfitMeta?.secondary || '#DBEAFE'} />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarOutfit === 'outfit_cape' && (
                <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
                  <path d="M32 59 Q60 70 88 59 L84 67 Q60 77 36 67 Z" fill="#FBBF24" stroke="#0F172A" strokeWidth="2.2" />
                  <circle cx="60" cy="66" r="5" fill="#7C3AED" stroke="#FEF08A" strokeWidth="2" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_medal' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <path d="M46 59 L60 80 L74 59" stroke="#EF4444" strokeWidth="3.2" fill="none" />
                  <circle cx="60" cy="83" r="8" fill="#F59E0B" stroke="#78350F" strokeWidth="2.2" />
                  <text x="60" y="86.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#78350F">★</text>
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_shades' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <rect x="41" y="25" width="18" height="12" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                  <rect x="61" y="25" width="18" height="12" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                  <path d="M59 30 L61 30" stroke="#0F172A" strokeWidth="2.8" />
                </g>
                </SvgTransformedGroup>
              )}
              {avatarAccessory === 'acc_orb' && (
                <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
                <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
                  <circle cx="106" cy="28" r="9.5" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.2" />
                  <circle cx="103" cy="25" r="3" fill="#FFFFFF" opacity="0.95" />
                  <circle cx="109" cy="31" r="3.6" fill="#F97316" opacity="0.9" />
                </g>
                </SvgTransformedGroup>
              )}
              <AvatarTorsoAndLegsOverlays {...overlayLayerProps} />
              <AvatarShoesOverlays {...overlayLayerProps} />
              <AvatarGlassesOverlays {...overlayLayerProps} isClassic />
              <AvatarExtraAccessories {...overlayLayerProps} />
              <AvatarExtraHats {...overlayLayerProps} isClassic />
              <OrderedCustomItemsLayer {...overlayLayerProps} targetLayer="front" />
            </svg>
            )}
          </div>
        ) : (
        <svg
          viewBox="0 0 120 134"
          className="w-full h-full overflow-visible drop-shadow-[0_4px_6px_rgba(15,23,42,0.24)]"
          style={{ transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)' }}
          aria-hidden="true"
        >
          {/* Back accessory: Frost Wings */}
          {avatarAccessory === 'acc_wings' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <path
                d="M40 72 C10 48, 4 68, 12 85 C19 96, 36 92, 46 86 Z"
                fill={accMeta?.swatch || '#E0E7FF'}
                stroke="#6366F1"
                strokeWidth="2.5"
              />
              <path
                d="M80 72 C110 48, 116 68, 108 85 C101 96, 84 92, 74 86 Z"
                fill={accMeta?.swatch || '#E0E7FF'}
                stroke="#6366F1"
                strokeWidth="2.5"
              />
              <circle cx="19" cy="72" r="3" fill="#FDE047" />
              <circle cx="101" cy="72" r="3" fill="#FDE047" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Back accessory: Explorer Backpack */}
          {avatarAccessory === 'acc_backpack' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <rect x="20" y="66" width="24" height="32" rx="8" fill={accMeta?.swatch || '#B45309'} stroke="#78350F" strokeWidth="2.5" />
              <rect x="23" y="76" width="18" height="10" rx="4" fill="#FCD34D" opacity="0.95" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Back outfit: Champion Cape */}
          {avatarOutfit === 'outfit_cape' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <path
              d="M34 68 L17 114 C38 122, 82 122, 103 114 L86 68 Z"
              fill={outfitMeta?.swatch || '#7C3AED'}
              stroke="#FBBF24"
              strokeWidth="3"
              data-clothing-slot="outfit"
              data-clothing-id={avatarOutfit}
            />
            </SvgTransformedGroup>
          )}

          {/* Back outfit: Forest Ranger Cloak */}
          {avatarOutfit === 'outfit_ranger' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <path
              d="M33 69 L19 110 C40 116, 80 116, 101 110 L87 69 Z"
              fill="#14532D"
              stroke="#0F172A"
              strokeWidth="2.6"
              data-clothing-slot="outfit"
              data-clothing-id={avatarOutfit}
            />
            </SvgTransformedGroup>
          )}
          <AvatarBackLayers {...overlayLayerProps} />

          {/* Species-specific tail */}
          <g className="gz-tail-wag" data-avatar-body="true">
            {avatarSpecies === 'species_bunny' ? (
              <g>
                <circle cx="24" cy="96" r="10.5" fill={belly} stroke="#0F172A" strokeWidth="2.8" />
                <circle cx="21" cy="93" r="3.5" fill="#FFFFFF" opacity="0.8" />
              </g>
            ) : avatarSpecies === 'species_horned' ? (
              <g>
                <path
                  d="M36 96 Q15 98 11 80 Q21 82 35 88 Z"
                  fill={fur}
                  stroke="#0F172A"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 81 C4 74, 8 64, 15 69 C18 65, 22 72, 17 80 Z"
                  fill="#F97316"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                />
              </g>
            ) : avatarSpecies === 'species_aqua' ? (
              <g>
                <path
                  d="M35 95 Q16 97 14 82 Q24 85 35 88 Z"
                  fill={fur}
                  stroke="#0F172A"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M15 82 C6 74, 10 68, 17 75 C17 67, 25 69, 20 82 Z"
                  fill="#5EEAD4"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </g>
            ) : avatarSpecies === 'species_frost' ? (
              <g>
                <path
                  d="M36 94 L16 86 L24 98 Z"
                  fill={fur}
                  stroke="#0F172A"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
                <polygon
                  points="16,74 21,85 16,95 11,85"
                  fill="#BAE6FD"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                />
              </g>
            ) : (
              <g>
                <path
                  d="M36 96 Q16 96 15 80 Q25 78 36 86 Z"
                  fill={fur}
                  stroke="#0F172A"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle cx="15" cy="78" r="7" fill={belly} stroke="#0F172A" strokeWidth="2.5" />
              </g>
            )}
          </g>

          {/* Stubby Bouncy Monster Feet */}
          <g className={walking ? 'gz-feet-step' : ''} data-avatar-body="true">
            <ellipse cx="46" cy="116" rx="13" ry="7.5" fill={fur} stroke="#0F172A" strokeWidth="2.8" />
            <ellipse cx="74" cy="116" rx="13" ry="7.5" fill={fur} stroke="#0F172A" strokeWidth="2.8" />
            <circle cx="40" cy="118" r="2.2" fill={belly} />
            <circle cx="46" cy="119.5" r="2.4" fill={belly} />
            <circle cx="52" cy="118" r="2.2" fill={belly} />
            <circle cx="68" cy="118" r="2.2" fill={belly} />
            <circle cx="74" cy="119.5" r="2.4" fill={belly} />
            <circle cx="80" cy="118" r="2.2" fill={belly} />
          </g>

          {/* Species-specific ears / horns / crests behind head */}
          {avatarSpecies === 'species_bunny' && (
            <g data-avatar-body="true">
              <path
                d="M42 36 C32 2, 19 -1, 20 18 C21 30, 32 39, 43 44 Z"
                fill={fur}
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M38 35 C31 11, 24 8, 25 20 C26 28, 32 34, 38 39 Z"
                fill="#FBCFE8"
              />
              <path
                d="M78 36 C88 2, 101 -1, 100 18 C99 30, 88 39, 77 44 Z"
                fill={fur}
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M82 35 C89 11, 96 8, 95 20 C94 28, 88 34, 82 39 Z"
                fill="#FBCFE8"
              />
            </g>
          )}

          {avatarSpecies === 'species_horned' && (
            <g data-avatar-body="true">
              {/* Bold curved ember horns */}
              <path
                d="M35 45 C14 27, 13 6, 30 9 C36 10, 42 22, 46 36 Z"
                fill="#FEF3C7"
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M29 31 L39 27 M26 21 L35 19" stroke="#EA580C" strokeWidth="2.1" strokeLinecap="round" />
              <path
                d="M85 45 C106 27, 107 6, 90 9 C84 10, 78 22, 74 36 Z"
                fill="#FEF3C7"
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M91 31 L81 27 M94 21 L85 19" stroke="#EA580C" strokeWidth="2.1" strokeLinecap="round" />
              {/* Small cheek flame tufts */}
              <polygon points="24,62 12,57 25,70" fill={fur} stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
              <polygon points="96,62 108,57 95,70" fill={fur} stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
            </g>
          )}

          {avatarSpecies === 'species_aqua' && (
            <g data-avatar-body="true">
              {/* Wavy side water fins */}
              <path
                d="M28 50 C8 44, 6 60, 14 68 C19 73, 25 69, 28 66 Z"
                fill="#5EEAD4"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M92 50 C112 44, 114 60, 106 68 C101 73, 95 69, 92 66 Z"
                fill="#5EEAD4"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Dorsal crest fin */}
              <path
                d="M52 29 C55 9, 68 8, 69 29 Z"
                fill="#2DD4BF"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
            </g>
          )}

          {avatarSpecies === 'species_frost' && (
            <g data-avatar-body="true">
              {/* Floating crystalline frost halo */}
              <ellipse
                cx="60"
                cy="11"
                rx="18"
                ry="4.2"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="3"
                opacity="0.95"
              />
              {/* Crystalline ear wings */}
              <polygon
                points="28,44 7,34 15,52 9,64 28,62"
                fill="#C7D2FE"
                stroke="#0F172A"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <polygon
                points="92,44 113,34 105,52 111,64 92,62"
                fill="#C7D2FE"
                stroke="#0F172A"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
            </g>
          )}

          {(avatarSpecies === 'species_fluff' || !['species_bunny', 'species_horned', 'species_aqua', 'species_frost'].includes(avatarSpecies)) && (
            <g data-avatar-body="true">
              {/* Cute stubby horns */}
              <path
                d="M36 42 C26 26, 28 16, 39 20 C43 22, 46 30, 47 36 Z"
                fill="#FEF3C7"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path d="M35 32 L41 30 M34 26 L40 24" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
              <path
                d="M84 42 C94 26, 92 16, 81 20 C77 22, 74 30, 73 36 Z"
                fill="#FEF3C7"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path d="M85 32 L79 30 M86 26 L80 24" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
              {/* Fluffy droopy ears */}
              <ellipse cx="24" cy="56" rx="11" ry="15" transform="rotate(24 24 56)" fill={fur} stroke="#0F172A" strokeWidth="3" />
              <ellipse cx="25" cy="56" rx="5.5" ry="9" transform="rotate(24 25 56)" fill="#FBCFE8" opacity="0.85" />
              <ellipse cx="96" cy="56" rx="11" ry="15" transform="rotate(-24 96 56)" fill={fur} stroke="#0F172A" strokeWidth="3" />
              <ellipse cx="95" cy="56" rx="5.5" ry="9" transform="rotate(-24 95 56)" fill="#FBCFE8" opacity="0.85" />
            </g>
          )}

          {/* Plush Round Fantasy Monster Body + Head Silhouette */}
          <path
            d="M27 72 C24 40, 38 26, 60 26 C82 26, 96 40, 93 72 C98 95, 86 113, 60 113 C34 113, 22 95, 27 72 Z"
            fill={fur}
            stroke="#0F172A"
            strokeWidth="3.2"
            strokeLinejoin="round"
            data-avatar-body="true"
          />

          {/* Soft Head Fluff Tuft (hidden for aqua which has dorsal fin) */}
          {avatarSpecies !== 'species_aqua' && (
            <path
              d="M49 27 Q54 15 61 24 Q67 16 71 27"
              fill={fur}
              stroke="#0F172A"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              data-avatar-body="true"
            />
          )}

          {/* Soft Cozy Belly Patch */}
          <ellipse cx="62" cy="91" rx="21" ry="17" fill={belly} data-avatar-body="true" />
          {/* Species subtle markings */}
          {avatarSpecies === 'species_frost' ? (
            <polygon points="60,33 64,39 60,45 56,39" fill="#E0F2FE" opacity="0.9" data-avatar-body="true" />
          ) : (
            <g data-avatar-body="true">
              <circle cx="38" cy="40" r="3.5" fill={belly} opacity="0.65" />
              <circle cx="82" cy="40" r="3.5" fill={belly} opacity="0.65" />
            </g>
          )}

          {/* Outfits */}
          {avatarOutfit === 'outfit_parka' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path
                d="M28 80 C28 104, 41 112, 60 112 C79 112, 92 104, 92 80 C85 70, 74 68, 60 68 C46 68, 35 70, 28 80 Z"
                fill={outfitMeta?.swatch || '#10B981'}
                stroke="#0F172A"
                strokeWidth="2.8"
              />
              <rect x="57" y="70" width="6" height="41" rx="3" fill="#FEF9C3" />
              <path d="M31 102 Q60 111 89 102" stroke="#FEF9C3" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarOutfit === 'outfit_ranger' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path
                d="M27 77 C29 103, 42 112, 60 112 C78 112, 91 103, 93 77 L79 68 L60 80 L41 68 Z"
                fill="#15803D"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path d="M30 88 Q60 98 90 88" stroke="#92400E" strokeWidth="6" fill="none" />
              <rect x="54" y="88" width="12" height="8" rx="2" fill="#FDE047" stroke="#0F172A" strokeWidth="1.8" />
              <path d="M40 70 L60 83 L80 70" stroke="#FDE047" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarOutfit === 'outfit_lava_armor' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path
                d="M26 78 C28 104, 41 112, 60 112 C79 112, 92 104, 94 78 L80 68 L60 76 L40 68 Z"
                fill="#7F1D1D"
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Glowing lava chest core */}
              <polygon points="60,79 70,90 60,101 50,90" fill="#FB923C" stroke="#FEF08A" strokeWidth="2" />
              <polygon points="60,84 65,90 60,96 55,90" fill="#FEF08A" />
              {/* Shoulder pauldrons */}
              <path d="M24 76 L37 67 L40 79 L25 83 Z" fill="#B91C1C" stroke="#0F172A" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M96 76 L83 67 L80 79 L95 83 Z" fill="#B91C1C" stroke="#0F172A" strokeWidth="2.4" strokeLinejoin="round" />
            </g>
            </SvgTransformedGroup>
          )}

          {(avatarOutfit === 'outfit_gi_fire' ||
            avatarOutfit === 'outfit_gi_water' ||
            avatarOutfit === 'outfit_gi_snow') && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path
                d="M28 78 C29 104, 42 112, 60 112 C78 112, 91 104, 92 78 L78 68 L60 83 L42 68 Z"
                fill={outfitMeta?.swatch || '#EA580C'}
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path d="M42 68 L62 96" stroke={outfitMeta?.secondary || '#FDE047'} strokeWidth="4" strokeLinecap="round" />
              <path d="M78 68 L58 96" stroke={outfitMeta?.secondary || '#FDE047'} strokeWidth="4" strokeLinecap="round" />
              <rect x="29" y="92" width="62" height="7" rx="3.5" fill="#0F172A" />
              <circle cx="60" cy="95.5" r="4.8" fill={outfitMeta?.secondary || '#FDE047'} />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarOutfit === 'outfit_scarf' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path
                d="M28 71 Q60 84 92 71 Q94 80 86 83 Q60 93 34 83 Q26 80 28 71 Z"
                fill={outfitMeta?.swatch || '#3B82F6'}
                stroke="#0F172A"
                strokeWidth="2.6"
              />
              <rect x="68" y="77" width="12" height="22" rx="5" fill={outfitMeta?.swatch || '#3B82F6'} stroke="#0F172A" strokeWidth="2.3" />
              <rect x="68" y="90" width="12" height="4.5" fill={outfitMeta?.secondary || '#DBEAFE'} />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarOutfit === 'outfit_cape' && (
            <SvgTransformedGroup itemId={avatarOutfit} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="outfit" data-clothing-id={avatarOutfit}>
              <path d="M32 70 Q60 82 88 70 L84 78 Q60 89 36 78 Z" fill="#FBBF24" stroke="#0F172A" strokeWidth="2.2" />
              <circle cx="60" cy="78" r="5" fill="#7C3AED" stroke="#FEF08A" strokeWidth="2" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Cute Stubby Monster Arms */}
          <ellipse cx="26" cy="86" rx="8.5" ry="12.5" fill={fur} stroke="#0F172A" strokeWidth="2.8" transform="rotate(24 26 86)" data-avatar-body="true" />
          <ellipse cx="94" cy="86" rx="8.5" ry="12.5" fill={fur} stroke="#0F172A" strokeWidth="2.8" transform="rotate(-24 94 86)" data-avatar-body="true" />

          {/* Gold Medal Accessory */}
          {avatarAccessory === 'acc_medal' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <path d="M47 72 L60 92 L73 72" stroke="#EF4444" strokeWidth="3.2" fill="none" />
              <circle cx="60" cy="94" r="8" fill="#F59E0B" stroke="#78350F" strokeWidth="2.2" />
              <text x="60" y="97.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#78350F">★</text>
            </g>
            </SvgTransformedGroup>
          )}

          {/* Firefly Lantern Accessory (held beside hand) */}
          {avatarAccessory === 'acc_lantern' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <line x1="99" y1="84" x2="107" y2="70" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
              <line x1="107" y1="70" x2="107" y2="77" stroke="#0F172A" strokeWidth="1.8" />
              <circle cx="107" cy="84" r="10.5" fill="#FDE047" opacity="0.32" />
              <rect x="101" y="77" width="12" height="14" rx="4" fill="#FEF08A" stroke="#0F172A" strokeWidth="2.1" />
              <circle cx="107" cy="84" r="3" fill="#FFFFFF" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Customizable Monster Eyes */}
          <g className="gz-eye-blink" data-avatar-body="true">
            {avatarEyes === 'eyes_wink' ? (
              <>
                <ellipse cx="48" cy="51" rx="7.2" ry="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="50" cy="51.5" rx="4.6" ry="5.4" fill={eyeIris} />
                <circle cx="51.8" cy="49" r="2.1" fill="#FFFFFF" />
                <path d="M68 53 Q75 45 82 53" stroke="#0F172A" strokeWidth="3.2" fill="none" strokeLinecap="round" />
              </>
            ) : avatarEyes === 'eyes_sleepy' ? (
              <>
                <path d="M41 51 Q48 56 55 51" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
                <path d="M68 51 Q75 56 82 51" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
              </>
            ) : avatarEyes === 'eyes_cool' ? (
              <>
                <ellipse cx="48" cy="51.5" rx="7.4" ry="7.2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="50" cy="52" rx="4.4" ry="4.8" fill={avatarEyeColor === 'eyecolor_ink' ? '#1D4ED8' : eyeIris} />
                <circle cx="51.5" cy="50" r="1.7" fill="#FFFFFF" />
                <path d="M40 44 L56 47" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />

                <ellipse cx="75" cy="51.5" rx="7.4" ry="7.2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="77" cy="52" rx="4.4" ry="4.8" fill={avatarEyeColor === 'eyecolor_ink' ? '#1D4ED8' : eyeIris} />
                <circle cx="78.5" cy="50" r="1.7" fill="#FFFFFF" />
                <path d="M83 44 L67 47" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : avatarEyes === 'eyes_star' ? (
              <>
                <ellipse cx="48" cy="51" rx="7.8" ry="8.4" fill="#1E1B4B" stroke="#0F172A" strokeWidth="2.4" />
                <text x="48" y="55.5" textAnchor="middle" fontSize="11.5" fill="#FDE047">★</text>
                <ellipse cx="75" cy="51" rx="7.8" ry="8.4" fill="#1E1B4B" stroke="#0F172A" strokeWidth="2.4" />
                <text x="75" y="55.5" textAnchor="middle" fontSize="11.5" fill="#FDE047">★</text>
              </>
            ) : avatarEyes === 'eyes_fierce' ? (
              <>
                <ellipse cx="48" cy="51.5" rx="7.4" ry="7.4" fill="#FEF2F2" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="50" cy="52" rx="4.6" ry="5" fill={avatarEyeColor === 'eyecolor_ink' ? '#DC2626' : eyeIris} />
                <circle cx="51.5" cy="50" r="1.8" fill="#FEF08A" />
                <path d="M39 42 L56 48" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />

                <ellipse cx="75" cy="51.5" rx="7.4" ry="7.4" fill="#FEF2F2" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="77" cy="52" rx="4.6" ry="5" fill={avatarEyeColor === 'eyecolor_ink' ? '#DC2626' : eyeIris} />
                <circle cx="78.5" cy="50" r="1.8" fill="#FEF08A" />
                <path d="M84 42 L67 48" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="48" cy="51" rx="7.2" ry="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="50" cy="51.5" rx="4.6" ry="5.4" fill={eyeIris} />
                <circle cx="51.8" cy="49" r="2.1" fill="#FFFFFF" />
                <circle cx="47.8" cy="54" r="1.1" fill="#FFFFFF" />

                <ellipse cx="75" cy="51" rx="7.2" ry="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" />
                <ellipse cx="77" cy="51.5" rx="4.6" ry="5.4" fill={eyeIris} />
                <circle cx="78.8" cy="49" r="2.1" fill="#FFFFFF" />
                <circle cx="74.8" cy="54" r="1.1" fill="#FFFFFF" />
              </>
            )}
          </g>

          {/* Rosy Monster Cheeks (extra rosy for shy expression) */}
          <ellipse cx="38" cy="61" rx={avatarExpression === 'expr_shy' ? 7 : 5.5} ry={avatarExpression === 'expr_shy' ? 4 : 3.2} fill="#FB7185" opacity={avatarExpression === 'expr_shy' ? 0.78 : 0.52} data-avatar-body="true" />
          <ellipse cx="85" cy="61" rx={avatarExpression === 'expr_shy' ? 7 : 5.5} ry={avatarExpression === 'expr_shy' ? 4 : 3.2} fill="#FB7185" opacity={avatarExpression === 'expr_shy' ? 0.78 : 0.52} data-avatar-body="true" />

          {/* Customizable Expressions / Mouths */}
          <g data-avatar-body="true">
          {avatarExpression === 'expr_cat' ? (
            <path
              d="M52 63 Q57 68 61.5 63 Q66 68 71 63"
              stroke="#0F172A"
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
          ) : avatarExpression === 'expr_grin' ? (
            <g>
              <path
                d="M51 61 Q61.5 74 72 61 Z"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path d="M55 66 Q61.5 69 68 66" stroke="#FB7185" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </g>
          ) : avatarExpression === 'expr_ooh' ? (
            <ellipse cx="61.5" cy="65" rx="4.6" ry="5.5" fill="#F43F5E" stroke="#0F172A" strokeWidth="2.2" />
          ) : avatarExpression === 'expr_shy' ? (
            <path d="M57 64 Q61.5 66.5 66 64" stroke="#0F172A" strokeWidth="2.3" fill="none" strokeLinecap="round" />
          ) : avatarExpression === 'expr_smirk' ? (
            <g>
              <path d="M53 65 Q63 67 72 60" stroke="#0F172A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
              <polygon points="67,62 70.5,61 69,65.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" strokeLinejoin="round" />
            </g>
          ) : (
            <g>
              <path
                d="M52 62 Q61.5 70 71 62"
                stroke="#0F172A"
                strokeWidth="2.6"
                fill="none"
                strokeLinecap="round"
              />
              <polygon points="65,64 68.5,63.2 67,68" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.2" strokeLinejoin="round" />
            </g>
          )}
          </g>

          {/* Sunglasses Accessory */}
          {avatarAccessory === 'acc_shades' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <rect x="38" y="43" width="20" height="14" rx="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
              <rect x="65" y="43" width="20" height="14" rx="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" />
              <path d="M58 49 L65 49" stroke="#0F172A" strokeWidth="3" />
              <path d="M42 47 L48 53" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
              <path d="M69 47 L75 53" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Floating Elemental Orb Accessory */}
          {avatarAccessory === 'acc_orb' && (
            <SvgTransformedGroup itemId={avatarAccessory} transforms={transforms} previewOverride={transformOverride}>
            <g className="gz-orb-float" data-clothing-slot="accessory" data-clothing-id={avatarAccessory}>
              <circle cx="104" cy="40" r="9.5" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.2" />
              <circle cx="101" cy="37" r="3" fill="#FFFFFF" opacity="0.95" />
              <circle cx="107" cy="43" r="3.6" fill="#F97316" opacity="0.9" />
            </g>
            </SvgTransformedGroup>
          )}

          {/* Hats */}
          {avatarHat === 'hat_beanie' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path d="M31 37 C31 15, 89 15, 89 37 Z" fill={hatMeta?.swatch || '#EF4444'} stroke="#0F172A" strokeWidth="2.8" />
              <rect x="29" y="31" width="62" height="10" rx="5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="60" cy="14" r="8" fill={hatMeta?.secondary || '#FEF08A'} stroke="#0F172A" strokeWidth="2.5" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_explorer' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <ellipse cx="60" cy="31" rx="40" ry="8" fill={hatMeta?.swatch || '#D97706'} stroke="#0F172A" strokeWidth="2.8" />
              <path d="M38 30 C40 13, 80 13, 82 30 Z" fill={hatMeta?.swatch || '#D97706'} stroke="#0F172A" strokeWidth="2.8" />
              <rect x="39" y="24" width="42" height="6" fill={hatMeta?.secondary || '#92400E'} />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_dojo' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <rect x="30" y="28" width="60" height="10" rx="4" fill={hatMeta?.swatch || '#DC2626'} stroke="#0F172A" strokeWidth="2.5" />
              <circle cx="60" cy="33" r="4" fill={hatMeta?.secondary || '#FDE047'} />
              <path d="M31 33 L16 24 L22 38 Z" fill="#DC2626" stroke="#0F172A" strokeWidth="2" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_ninja_mask' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path d="M30 33 L10 26 L18 39 L6 43 L29 42 Z" fill="#0F172A" stroke="#020617" strokeWidth="2" />
              <path d="M27 42 C27 12, 93 12, 93 42 Q60 35 27 42 Z" fill="#0F172A" stroke="#020617" strokeWidth="2.6" />
              <path d="M29 31 Q60 25 91 31 L90 38 Q60 33 30 38 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
              <polygon points="60,25 65.5,31.5 60,38 54.5,31.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.1" />
              <path d="M29 59 Q60 54 91 59 L86 78 Q60 84 34 78 Z" fill="#0F172A" stroke="#020617" strokeWidth="2.2" />
              <path d="M37 62 Q60 59 83 62" stroke="#F59E0B" strokeWidth="1.3" fill="none" opacity="0.85" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_mushroom' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path d="M22 35 C24 8, 96 8, 98 35 Q60 41 22 35 Z" fill="#E11D48" stroke="#0F172A" strokeWidth="2.8" />
              <circle cx="42" cy="24" r="5" fill="#FEF3C7" />
              <circle cx="63" cy="18" r="6" fill="#FEF3C7" />
              <circle cx="80" cy="26" r="4.5" fill="#FEF3C7" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_captain' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path d="M24 31 Q60 10 96 31 Q60 37 24 31 Z" fill={hatMeta?.swatch || '#1E3A8A'} stroke="#0F172A" strokeWidth="2.8" />
              <path d="M28 30 Q60 16 92 30" stroke="#FBBF24" strokeWidth="3" fill="none" />
              <circle cx="60" cy="25" r="5" fill="#FBBF24" stroke="#78350F" strokeWidth="1.5" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_wizard' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <ellipse cx="60" cy="31" rx="37" ry="7" fill={hatMeta?.swatch || '#6D28D9'} stroke="#0F172A" strokeWidth="2.6" />
              <path d="M38 30 L62 0 L82 30 Z" fill={hatMeta?.swatch || '#6D28D9'} stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
              <text x="60" y="22" textAnchor="middle" fontSize="11" fill="#FDE047">★</text>
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_crystal_tiara' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path
                d="M36 33 L42 18 L51 27 L60 7 L69 27 L78 18 L84 33 Z"
                fill="#22D3EE"
                stroke="#0F172A"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <polygon points="60,11 64,21 60,29 56,21" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.4" />
              <circle cx="44" cy="26" r="2.6" fill="#FFFFFF" />
              <circle cx="76" cy="26" r="2.6" fill="#FFFFFF" />
            </g>
            </SvgTransformedGroup>
          )}

          {avatarHat === 'hat_crown' && (
            <SvgTransformedGroup itemId={avatarHat} transforms={transforms} previewOverride={transformOverride}>
            <g data-clothing-slot="hat" data-clothing-id={avatarHat}>
              <path
                d="M36 33 L34 12 L48 22 L60 7 L72 22 L86 12 L84 33 Z"
                fill={hatMeta?.swatch || '#F59E0B'}
                stroke="#0F172A"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <circle cx="60" cy="25" r="4" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.5" />
              <circle cx="46" cy="26" r="3" fill="#38BDF8" />
              <circle cx="74" cy="26" r="3" fill="#34D399" />
            </g>
            </SvgTransformedGroup>
          )}
          <AvatarTorsoAndLegsOverlays {...overlayLayerProps} />
          <AvatarShoesOverlays {...overlayLayerProps} />
          <AvatarGlassesOverlays {...overlayLayerProps} />
          <AvatarExtraAccessories {...overlayLayerProps} />
          <AvatarExtraHats {...overlayLayerProps} />
          <OrderedCustomItemsLayer {...overlayLayerProps} targetLayer="front" />
        </svg>
        )}
      </div>

      {/* Username + Level or NPC role badge */}
      {showLabel && (
        <div
          className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-md whitespace-nowrap border ${
            isNpc
              ? 'bg-amber-400 text-slate-950 border-white'
              : isSelf
                ? 'bg-sky-600 text-white border-sky-200'
                : 'bg-white/95 text-slate-900 border-slate-300'
          }`}
          dir={isNpc ? 'rtl' : 'ltr'}
        >
          <span>{username}</span>
          {isNpc ? (
            <span className="inline-flex items-center justify-center rounded-full px-1.5 py-[1px] text-[9px] font-black bg-slate-900 text-amber-300">
              {npcBadge || 'NPC'}
            </span>
          ) : (
            <span
              className={`inline-flex items-center justify-center rounded-full px-1.5 py-[1px] text-[9px] font-black ${
                isSelf ? 'bg-amber-300 text-slate-900' : 'bg-sky-100 text-sky-800'
              }`}
            >
              {level}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <AvatarSpeciesContext.Provider value={avatarSpecies}>
        <AvatarPersonalTransformsContext.Provider value={effectivePersonalTransforms}>
          <button
            type="button"
            onClick={onClick}
            className="group cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 rounded-2xl transition-transform hover:scale-105"
            aria-label={isNpc ? `דבר עם ${username}` : `צפה ב-${username}, רמה ${level}`}
          >
            {content}
          </button>
        </AvatarPersonalTransformsContext.Provider>
      </AvatarSpeciesContext.Provider>
    );
  }
  return (
    <AvatarSpeciesContext.Provider value={avatarSpecies}>
      <AvatarPersonalTransformsContext.Provider value={effectivePersonalTransforms}>
        {content}
      </AvatarPersonalTransformsContext.Provider>
    </AvatarSpeciesContext.Provider>
  );
}
