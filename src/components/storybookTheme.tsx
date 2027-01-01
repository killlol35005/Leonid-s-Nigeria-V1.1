import { useState, type ReactNode } from 'react';
import { Droplets, Flame, Snowflake, Sparkles } from 'lucide-react';
import { ELEMENT_LABELS, type CardElement, type CatalogPack, type Rarity } from '../types';

export const EXACT_CARD_BACK_IMG = '/assets/aistudio/image_27cfff65.png';

export const STORYBOOK_ASSETS = {
  // Backdrops (reusing existing Snow Town art + Card Album desk)
  plazaBackdrop: '/src/assets/images/snow_town_jp_compact_1798650336059.jpg',
  cardShopBackdrop: '/src/assets/images/ninja_card_shop_room_1798649062947.jpg',
  clothingShopBackdrop: '/src/assets/images/oren_boutique_interior_1798395154984.jpg',
  orenBoutiqueCatalogBg: '/src/assets/images/oren_boutique_catalog_bg_1798395154638.jpg',
  orenBoutiqueEmblem: '/src/assets/images/oren_boutique_emblem_1798395154607.jpg',
  albumBackdrop: '/src/assets/images/collection_album_backdrop_1798377073113.jpg',
  parchmentTexture: '/src/assets/images/collection_parchment_texture_1798377075382.jpg',
  unownedCardBack: EXACT_CARD_BACK_IMG,
  // Screen emblems
  albumEmblem: '/src/assets/images/collection_album_emblem_1798720199948.jpg',
  trophyEmblem: '/src/assets/images/leaderboard_trophy_emblem_1798377489851.jpg',
  questEmblem: '/src/assets/images/missions_quest_emblem_1798377489995.jpg',
  // Illustrated booster packs
  packBasic: '/src/assets/images/pack_art_basic_1798377491057.jpg',
  packRare: '/src/assets/images/pack_art_rare_1798377491205.jpg',
  packEpic: '/src/assets/images/pack_art_epic_1798377491769.jpg',
  packLegendary: '/src/assets/images/pack_art_legendary_1798377492145.jpg',
} as const;

export function ExactCardBack({
  alt = 'גב קלף',
  className = '',
}: {
  alt?: string;
  className?: string;
}) {
  return (
    <img
      src={EXACT_CARD_BACK_IMG}
      alt={alt}
      draggable={false}
      className={`w-full h-full object-contain object-center select-none ${className}`}
    />
  );
}

export function getPackArtwork(pack: CatalogPack): string {
  if (pack.imageUrl) return pack.imageUrl;
  switch (pack.tier) {
    case 'legendary':
      return STORYBOOK_ASSETS.packLegendary;
    case 'epic':
      return STORYBOOK_ASSETS.packEpic;
    case 'rare':
    case 'custom':
      return STORYBOOK_ASSETS.packRare;
    default:
      return STORYBOOK_ASSETS.packBasic;
  }
}

export function getPackTornArtwork(pack: CatalogPack): string | null {
  return pack.tornImageUrl && pack.tornImageUrl.trim() ? pack.tornImageUrl : null;
}

export const STORYBOOK_RARITY_THEME: Record<
  Rarity,
  {
    frameBg: string;
    frameBorder: string;
    matBg: string;
    labelInk: string;
    accentBg: string;
    activeTab: string;
    mark: string;
    shadow: string;
    badgeBg: string;
  }
> = {
  common: {
    frameBg: 'from-[#E8DEC8] to-[#D4C3A3]',
    frameBorder: 'border-[#5F4733]',
    matBg: 'bg-[#FAF3E1]',
    labelInk: 'text-[#4F3B2B]',
    accentBg: '#7A6A58',
    activeTab: 'bg-[#6F5A45] text-[#FFF9EC] border-[#3F2E20]',
    mark: '●',
    shadow: 'shadow-[0_6px_0_rgba(74,46,27,0.3),0_10px_18px_rgba(48,28,12,0.22)]',
    badgeBg: 'bg-[#EFE3CA] text-[#4F3B2B] border-[#6B5038]',
  },
  rare: {
    frameBg: 'from-[#BAE6FD] via-[#60A5FA] to-[#0284C7]',
    frameBorder: 'border-[#1E3A5F]',
    matBg: 'bg-[#F0F9FF]',
    labelInk: 'text-[#0369A1]',
    accentBg: '#0284C7',
    activeTab: 'bg-[#0284C7] text-white border-[#1E3A5F]',
    mark: '◆',
    shadow: 'shadow-[0_6px_0_rgba(30,58,95,0.35),0_12px_20px_rgba(2,132,199,0.22)]',
    badgeBg: 'bg-[#E0F2FE] text-[#0369A1] border-[#0284C7]',
  },
  epic: {
    frameBg: 'from-[#DDD6FE] via-[#A78BFA] to-[#6D28D9]',
    frameBorder: 'border-[#3B1E66]',
    matBg: 'bg-[#F7F3FF]',
    labelInk: 'text-[#6D28D9]',
    accentBg: '#7C3AED',
    activeTab: 'bg-[#7C3AED] text-white border-[#3B1E66]',
    mark: '✦',
    shadow: 'shadow-[0_6px_0_rgba(59,30,102,0.35),0_12px_22px_rgba(124,58,237,0.22)]',
    badgeBg: 'bg-[#F3E8FF] text-[#6D28D9] border-[#7C3AED]',
  },
  legendary: {
    frameBg: 'from-[#FEF08A] via-[#FBBF24] to-[#B45309]',
    frameBorder: 'border-[#5C3107]',
    matBg: 'bg-[#FFFBEB]',
    labelInk: 'text-[#92400E]',
    accentBg: '#D97706',
    activeTab: 'bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-[#2A1503] border-[#5C3107]',
    mark: '★',
    shadow: 'shadow-[0_6px_0_rgba(92,49,7,0.42),0_14px_24px_rgba(217,119,6,0.28)]',
    badgeBg: 'bg-[#FEF3C7] text-[#92400E] border-[#B45309]',
  },
};

export const STORYBOOK_ELEMENT_THEME: Record<
  CardElement,
  {
    label: string;
    bg: string;
    border: string;
    text: string;
    icon: typeof Flame;
  }
> = {
  fire: {
    label: ELEMENT_LABELS.fire,
    bg: 'bg-gradient-to-b from-[#F97316] to-[#DC2626]',
    border: 'border-[#5A180D]',
    text: 'text-[#FFF7ED]',
    icon: Flame,
  },
  water: {
    label: ELEMENT_LABELS.water,
    bg: 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7]',
    border: 'border-[#0C3554]',
    text: 'text-[#F0F9FF]',
    icon: Droplets,
  },
  snow: {
    label: ELEMENT_LABELS.snow,
    bg: 'bg-gradient-to-b from-[#5EEAD4] to-[#0D9488]',
    border: 'border-[#11423E]',
    text: 'text-[#F0FDFA]',
    icon: Snowflake,
  },
};

export function StorybookCornerRivet({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute w-4 h-4 rounded-full bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#92400E] border-2 border-[#4A2E1B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)] z-20 ${className}`}
    />
  );
}

export function StorybookEmblem({
  src,
  alt,
  size = 'lg',
}: {
  src: string;
  alt: string;
  size?: 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'md' ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-16 h-16 sm:w-20 sm:h-20';
  return (
    <div
      className={`shrink-0 ${dim} rounded-full border-[3px] border-[#4A2E1B] bg-[#FFF8E6] shadow-[0_4px_0_rgba(74,46,27,0.3)] overflow-hidden flex items-center justify-center`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-105"
        />
      ) : (
        <Sparkles className="w-7 h-7 text-amber-600" aria-hidden="true" />
      )}
    </div>
  );
}

export function StorybookBoard({
  children,
  className = '',
  innerClassName = 'p-4 sm:p-7 space-y-6',
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
}) {
  return (
    <div className={`relative mx-auto max-w-[1160px] ${className}`}>
      <div className="relative rounded-[26px] border-[3px] border-[#4A2E1B] bg-gradient-to-b from-[#9E6334] via-[#7E4B26] to-[#63381A] p-2 sm:p-3 shadow-[0_18px_40px_rgba(32,16,6,0.48),inset_0_2px_0_rgba(255,224,178,0.35)]">
        <StorybookCornerRivet className="top-2.5 right-2.5" />
        <StorybookCornerRivet className="top-2.5 left-2.5" />
        <StorybookCornerRivet className="bottom-2.5 right-2.5" />
        <StorybookCornerRivet className="bottom-2.5 left-2.5" />

        <div className="rounded-[20px] border-2 border-[#4A2E1B] bg-[#DFCBA3] pb-1.5 px-1 shadow-inner">
          <div
            className="relative rounded-[18px] border-2 border-[#6B4A31]/70 bg-[#FAF1DA] overflow-hidden"
            style={{
              backgroundImage: `url(${STORYBOOK_ASSETS.parchmentTexture})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center top',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[#FFF9EB]/35"
            />
            <div className={`relative z-10 ${innerClassName}`}>{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
