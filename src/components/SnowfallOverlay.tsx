export const SNOW_FLAKES = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  left: (i * 31) % 100,
  size: 3 + (i % 4) * 1.4,
  delay: (i * 0.65) % 9,
  duration: 7.5 + (i % 5) * 1.9,
  opacity: 0.45 + (i % 4) * 0.13,
  driftAlt: i % 2 === 1,
}));

export interface SnowfallOverlayProps {
  /** Stacking layer class inside its positioning context */
  zClassName?: string;
  /** 'cave' adds instant pre-warmed continuous fall, subtle alternating drift, and dual contrast shadow for dark & bright cave areas */
  variant?: 'town' | 'cave';
}

export function SnowfallOverlay({ zClassName = 'z-[14]', variant = 'town' }: SnowfallOverlayProps) {
  const isCave = variant === 'cave';

  return (
    <div
      className={`absolute inset-0 pointer-events-none overflow-hidden ${zClassName}`}
      aria-hidden="true"
    >
      {SNOW_FLAKES.map((f) => (
        <span
          key={f.id}
          className={
            isCave
              ? `${f.driftAlt ? 'gz-snowflake-alt' : 'gz-snowflake'} absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.92),0_1px_2px_rgba(15,23,42,0.28)]`
              : 'gz-snowflake absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]'
          }
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: isCave ? `${-((f.id * 1.37) % f.duration).toFixed(2)}s` : `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
