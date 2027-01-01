import type { ReactNode } from 'react';

export type UnifiedScreenId = 'arena' | 'packs' | 'collection' | 'leaderboard' | 'friends';

/**
 * Shared classic GAMEZONE world backdrops for the unified sapphire card windows.
 */
export const GAME_SCREEN_BACKDROPS: Record<UnifiedScreenId, string> = {
  arena: '/src/assets/images/dojo_cards_backdrop_1798492588324.jpg',
  packs: '/src/assets/images/interior_snow_cafe_1798376490949.jpg',
  collection: '/src/assets/images/collection_parchment_texture_1798377075382.jpg',
  leaderboard: '/src/assets/images/tournament_arena_sky_stadium_1798462222339.jpg',
  friends: '/src/assets/images/interior_snow_cafe_1798376490949.jpg',
};

export interface GameScreenShellStyle {
  id: UnifiedScreenId;
  frameGradient: string;
  frameBorder: string;
  frameShadow: string;
  innerBorder: string;
  backdropScrim: string;
  tabActive: string;
  tabInactive: string;
  overlayBg: string;
  coinBadgeClass: string;
  closeBtnClass: string;
}

const CLASSIC_SAPPHIRE_THEME = {
  frameGradient: 'linear-gradient(180deg, #1E9BFF 0%, #0066E0 48%, #003E9E 100%)',
  frameBorder: '#002670',
  frameShadow:
    'inset 0 3px 0 rgba(255,255,255,0.58), inset 0 -5px 0 rgba(0,22,88,0.62), 0 28px 80px rgba(2,12,42,0.78)',
  innerBorder: '#002E8A',
  backdropScrim:
    'linear-gradient(180deg, rgba(4,24,68,0.52) 0%, rgba(4,20,58,0.62) 55%, rgba(2,14,44,0.76) 100%)',
  tabActive:
    'bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] text-[#3B1F00] border-[#4A2400] shadow-[0_3px_0_#4A2400,inset_0_2px_0_rgba(255,255,255,0.8)]',
  tabInactive:
    'bg-[#00348C]/85 text-[#E0F2FE] border-[#001F5C] hover:bg-[#0046B8]/95',
  overlayBg: 'bg-slate-950/72',
  coinBadgeClass:
    'bg-gradient-to-b from-[#FFF6B8] via-[#FFD84D] to-[#D97706] border-[2.5px] border-[#4A2400] text-[#3B1F00] shadow-[0_3px_0_#4A2400,inset_0_2px_0_rgba(255,255,255,0.8)]',
  closeBtnClass:
    'bg-gradient-to-b from-[#4ADE80] via-[#16A34A] to-[#15803D] border-[2.5px] border-[#0C3B1D] text-white shadow-[0_3px_0_#0C3B1D,inset_0_2px_0_rgba(255,255,255,0.45)]',
};

export const GAME_SCREEN_THEMES: Record<UnifiedScreenId, GameScreenShellStyle> = {
  arena: { id: 'arena', ...CLASSIC_SAPPHIRE_THEME },
  packs: { id: 'packs', ...CLASSIC_SAPPHIRE_THEME },
  collection: { id: 'collection', ...CLASSIC_SAPPHIRE_THEME },
  leaderboard: { id: 'leaderboard', ...CLASSIC_SAPPHIRE_THEME },
  friends: { id: 'friends', ...CLASSIC_SAPPHIRE_THEME },
};

export function GlossyCornerBolt({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute w-3.5 h-3.5 rounded-full border-2 border-[#002570] z-30 ${className}`}
      style={{
        background: 'radial-gradient(circle at 32% 30%, #FFFFFF 0%, #BAE6FD 42%, #0284C7 100%)',
        boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.9), 0 1px 3px rgba(0,18,64,0.6)',
      }}
    />
  );
}

export function GlossyIcePanel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[22px] border-[3px] border-[#00349C] text-[#08245E] ${className}`}
      style={{
        background: 'linear-gradient(180deg, rgba(244,251,255,0.95) 0%, rgba(218,238,255,0.94) 100%)',
        boxShadow:
          'inset 0 3px 0 rgba(255,255,255,0.92), inset 0 -4px 0 rgba(2,132,199,0.22), 0 10px 24px rgba(2,20,70,0.34)',
      }}
    >
      {children}
    </div>
  );
}

export type HeaderThemeVariant = 'sapphire';

export function GlossySapphireHeader({
  icon,
  title,
  subtitle,
  rightSlot,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  rightSlot?: ReactNode;
  variant?: string;
  showAwning?: boolean;
}) {
  return (
    <div
      className="relative rounded-[22px] border-[3px] overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, rgba(30,178,255,0.94) 0%, rgba(0,112,232,0.92) 48%, rgba(0,66,182,0.95) 100%)',
        borderColor: '#002B82',
        boxShadow:
          'inset 0 3px 0 rgba(255,255,255,0.62), inset 0 -5px 0 rgba(0,22,92,0.52), 0 10px 26px rgba(2,14,48,0.44)',
      }}
    >
      <div className="relative p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-white/22 to-transparent"
        />
        <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            className="shrink-0 w-14 h-14 sm:w-[68px] sm:h-[68px] rounded-[18px] border-[3px] overflow-hidden flex items-center justify-center"
            style={{
              background: 'linear-gradient(180deg, #E8F7FF 0%, #9CE0FF 100%)',
              borderColor: '#002B82',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.85), 0 4px 0 rgba(0,0,0,0.32)',
            }}
          >
            {icon}
          </div>
          <div className="min-w-0 space-y-0.5">
            <h1
              className="font-display text-2xl sm:text-3xl lg:text-[34px] font-black leading-tight tracking-tight text-white"
              style={{ textShadow: '0 2.5px 0 #002570, 0 4px 10px rgba(0,18,64,0.45)' }}
            >
              {title}
            </h1>
            <p className="text-xs sm:text-sm font-bold leading-snug max-w-2xl text-[#E0F3FF]">
              {subtitle}
            </p>
          </div>
        </div>
        {rightSlot && <div className="relative z-10 shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
}
