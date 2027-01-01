import { CARD_IMAGES } from '../data/defaultCatalog';

interface ProfileAvatarVisualProps {
  visualKey: string;
  size?: 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'storybook';
}

export function getSkinAccentClass(skinKey?: string): string {
  switch (skinKey) {
    case 'skin_purple':
      return 'ring-violet-400/45';
    case 'skin_blue':
      return 'ring-blue-400/45';
    default:
      return 'ring-white/10';
  }
}

export function getBackgroundStyle(bgKey?: string): string {
  switch (bgKey) {
    case 'bg_nebula':
      return 'from-[#141326] via-[#0E1322] to-[#0A0E17]';
    case 'bg_horizon':
      return 'from-[#0D1A2B] via-[#0C1320] to-[#0A0E17]';
    default:
      return 'from-[#111726] via-[#0D121F] to-[#0A0E17]';
  }
}

export function ProfileAvatarVisual({
  visualKey,
  size = 'md',
  theme = 'dark',
}: ProfileAvatarVisualProps) {
  const isStory = theme === 'storybook';
  const dim =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
        ? 'w-20 h-20 rounded-xl'
        : 'w-full aspect-[16/10] rounded-xl';
  const borderCls = isStory
    ? 'border-2 border-[#4A2E1B] shadow-[inset_0_2px_6px_rgba(74,46,27,0.18)]'
    : 'border border-white/[0.08]';

  if (visualKey === 'avatar_dragon') {
    return (
      <div className={`${dim} overflow-hidden bg-[#0B101C] ${borderCls} relative`}>
        <img
          src={CARD_IMAGES.cyberDragon}
          alt="אווטאר לווייתן הגאות"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
        {!isStory && (
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        )}
      </div>
    );
  }
  if (visualKey === 'avatar_phoenix') {
    return (
      <div className={`${dim} overflow-hidden bg-[#141022] ${borderCls} relative`}>
        <img
          src={CARD_IMAGES.neonPhoenix}
          alt="אווטאר עוף החול"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
        {!isStory && (
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`${dim} ${
        isStory
          ? 'bg-gradient-to-br from-[#FFF8E6] to-[#E5D2AE] border-2 border-[#4A2E1B]'
          : 'bg-gradient-to-br from-[#101A2C] via-[#0C111E] to-[#080B12] border border-white/[0.08]'
      } flex items-center justify-center`}
    >
      <div className={`w-11 h-11 rounded-full border-2 ${isStory ? 'border-[#0284C7]' : 'border-blue-400/50'}`} />
    </div>
  );
}
