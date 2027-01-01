export const COIN_ICON_SRC = '/assets/aistudio/image_9e0a9f8d.png';

interface GameCoinIconProps {
  className?: string;
  alt?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

/**
 * Shared global GAMEZONE currency icon rendering the exact uploaded gold coin asset.
 * Always preserves natural proportions without stretching, recoloring, or distortion.
 */
export function GameCoinIcon({
  className = 'w-4 h-4',
  alt = '',
  'aria-hidden': ariaHidden,
}: GameCoinIconProps) {
  return (
    <img
      src={COIN_ICON_SRC}
      alt={alt}
      aria-hidden={ariaHidden ?? (alt ? undefined : true)}
      draggable={false}
      referrerPolicy="no-referrer"
      className={`inline-block shrink-0 object-contain select-none align-middle pointer-events-none ${className}`}
    />
  );
}
