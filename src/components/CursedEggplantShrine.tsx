import type { CSSProperties, PointerEvent } from 'react';

interface CursedEggplantShrineProps {
  isNear: boolean;
  reduceMotion?: boolean;
  onPointerDown?: (e: PointerEvent<HTMLButtonElement>) => void;
  onOpenGame: () => void;
}

const SMOKE_PUFFS: Array<{
  left: string;
  bottom: string;
  size: number;
  sx: string;
  dur: string;
  delay: string;
  color: string;
}> = [
  { left: '24%', bottom: '14%', size: 46, sx: '-12px', dur: '5.4s', delay: '0s', color: 'rgba(168,85,247,0.42)' },
  { left: '44%', bottom: '12%', size: 54, sx: '8px', dur: '6.2s', delay: '1.1s', color: 'rgba(192,132,252,0.38)' },
  { left: '66%', bottom: '14%', size: 48, sx: '14px', dur: '5.8s', delay: '2.2s', color: 'rgba(147,51,234,0.4)' },
  { left: '34%', bottom: '34%', size: 42, sx: '-10px', dur: '6.5s', delay: '3.1s', color: 'rgba(216,180,254,0.28)' },
  { left: '62%', bottom: '36%', size: 44, sx: '11px', dur: '5.9s', delay: '1.8s', color: 'rgba(168,85,247,0.32)' },
  { left: '50%', bottom: '28%', size: 50, sx: '-4px', dur: '6.8s', delay: '0.6s', color: 'rgba(139,92,246,0.28)' },
];

const ARCANE_SPARKS: Array<{
  left: string;
  bottom: string;
  size: number;
  px: string;
  dur: string;
  delay: string;
  gold: boolean;
}> = [
  { left: '24%', bottom: '28%', size: 4, px: '-8px', dur: '3.6s', delay: '0.1s', gold: true },
  { left: '38%', bottom: '46%', size: 3.5, px: '10px', dur: '4.1s', delay: '0.9s', gold: false },
  { left: '52%', bottom: '62%', size: 4.5, px: '-6px', dur: '3.4s', delay: '1.6s', gold: false },
  { left: '64%', bottom: '50%', size: 3.5, px: '9px', dur: '4.3s', delay: '0.5s', gold: true },
  { left: '75%', bottom: '30%', size: 4, px: '12px', dur: '3.9s', delay: '2.2s', gold: true },
  { left: '46%', bottom: '22%', size: 3, px: '-12px', dur: '4.5s', delay: '2.8s', gold: false },
  { left: '58%', bottom: '72%', size: 3.5, px: '6px', dur: '3.5s', delay: '1.3s', gold: true },
  { left: '30%', bottom: '56%', size: 3, px: '-9px', dur: '4.0s', delay: '2.4s', gold: false },
];

export function CursedEggplantShrine({
  isNear,
  reduceMotion = false,
  onPointerDown,
  onOpenGame,
}: CursedEggplantShrineProps) {
  return (
    <button
      type="button"
      aria-label="היכנסו להרפתקה – הבריחה ממקדש החצילים"
      onPointerDown={onPointerDown}
      onClick={(e) => {
        e.stopPropagation();
        onOpenGame();
      }}
      style={{
        left: '21.5%',
        bottom: '13.5%',
        transform: 'translateX(-50%)',
        zIndex: 19,
      }}
      className="group absolute w-[19.5%] min-w-[150px] max-w-[252px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A] rounded-3xl"
    >
      {/* Grounded contact shadow anchoring the stepped stone altar onto the temple flagstones */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[1.2%] left-1/2 -translate-x-1/2 w-[98%] h-[11%] rounded-full bg-[#07020E]/88 blur-[7px]"
      />

      {/* Shifting royal purple & gold floor light pool radiating outward */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[3%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[112%] h-[22%] rounded-full transition-opacity duration-300 ${
          isNear
            ? 'opacity-100'
            : 'opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100'
        } ${reduceMotion ? '' : 'gz-shrine-aura'}`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(168,85,247,0.48) 0%, rgba(250,204,21,0.22) 48%, transparent 74%)',
        }}
      />

      {/* Ambient cursed idol back-halo (gold + deep violet shifting aura) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[88%] h-[68%] rounded-full transition-opacity duration-300 ${
          isNear
            ? 'opacity-95'
            : 'opacity-60 group-hover:opacity-95 group-focus-visible:opacity-95'
        } ${reduceMotion ? '' : 'gz-shrine-aura'}`}
        style={{
          background:
            'radial-gradient(circle, rgba(192,132,252,0.42) 0%, rgba(250,204,21,0.18) 46%, transparent 72%)',
          animationDelay: '1.4s',
        }}
      />

      {/* Rising mystical smoke wisps behind & around the pedestal */}
      {!reduceMotion && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
          {SMOKE_PUFFS.map((puff, idx) => (
            <span
              key={idx}
              className="gz-shrine-smoke absolute -translate-x-1/2 rounded-full blur-[10px]"
              style={
                {
                  left: puff.left,
                  bottom: puff.bottom,
                  width: puff.size,
                  height: puff.size,
                  background: `radial-gradient(circle, ${puff.color} 0%, transparent 72%)`,
                  '--gz-sx': puff.sx,
                  animationDuration: puff.dur,
                  animationDelay: puff.delay,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}

      {/* Main hand-painted 2D Cursed Eggplant Shrine transparent cutout */}
      <img
        src="/assets/eggplant_escape/shrine_cursed_eggplant.png"
        alt="פסל החציל המקולל"
        draggable={false}
        referrerPolicy="no-referrer"
        className={`relative z-10 block h-auto w-full select-none transition-transform duration-200 group-hover:scale-[1.03] ${
          isNear ? 'scale-[1.025] brightness-[1.07]' : 'brightness-[0.98] group-hover:brightness-[1.07]'
        } drop-shadow-[0_12px_22px_rgba(12,2,22,0.75)]`}
      />

      {/* Glowing blinking purple eyes precisely over the statue's sculpted eyes */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${
          reduceMotion ? '' : 'gz-shrine-eye'
        }`}
        style={{
          left: '45.3%',
          top: '30.9%',
          width: '7.6%',
          height: '5.0%',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(216,180,254,0.92) 38%, rgba(168,85,247,0.78) 68%, transparent 100%)',
          boxShadow: '0 0 14px 4px rgba(192,132,252,0.88)',
        }}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${
          reduceMotion ? '' : 'gz-shrine-eye'
        }`}
        style={{
          left: '55.2%',
          top: '30.8%',
          width: '7.6%',
          height: '5.0%',
          background:
            'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(216,180,254,0.92) 38%, rgba(168,85,247,0.78) 68%, transparent 100%)',
          boxShadow: '0 0 14px 4px rgba(192,132,252,0.88)',
          animationDelay: '0.06s',
        }}
      />

      {/* Subtle mystical violet gem glint on the idol's forehead */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${
          reduceMotion ? '' : 'gz-shrine-aura'
        }`}
        style={{
          left: '50.1%',
          top: '23.3%',
          width: '5.2%',
          height: '5.2%',
          background:
            'radial-gradient(circle, rgba(243,232,255,0.85) 0%, rgba(168,85,247,0.5) 50%, transparent 78%)',
          animationDelay: '0.9s',
        }}
      />

      {/* Flickering warm golden torchlight over the two built-in antique torches */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${
          reduceMotion ? '' : 'gz-torch-flicker'
        }`}
        style={{
          left: '6.9%',
          top: '32.3%',
          width: '19%',
          height: '22%',
          background:
            'radial-gradient(circle, rgba(254,240,138,0.6) 0%, rgba(251,146,60,0.28) 46%, transparent 74%)',
        }}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full ${
          reduceMotion ? '' : 'gz-torch-flicker'
        }`}
        style={{
          left: '93.1%',
          top: '32.2%',
          width: '19%',
          height: '22%',
          background:
            'radial-gradient(circle, rgba(254,240,138,0.6) 0%, rgba(251,146,60,0.28) 46%, transparent 74%)',
          animationDelay: '0.55s',
        }}
      />

      {/* Floating golden & violet sparks drifting upward */}
      {!reduceMotion && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-visible">
          {ARCANE_SPARKS.map((sp, i) => (
            <span
              key={i}
              className="gz-shrine-spark absolute rounded-full"
              style={
                {
                  left: sp.left,
                  bottom: sp.bottom,
                  width: sp.size,
                  height: sp.size,
                  backgroundColor: sp.gold ? '#FEF08A' : '#E9D5FF',
                  boxShadow: sp.gold
                    ? '0 0 8px 2px rgba(250,204,21,0.85)'
                    : '0 0 8px 2px rgba(192,132,252,0.9)',
                  '--gz-px': sp.px,
                  animationDuration: sp.dur,
                  animationDelay: sp.delay,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}

      {/* Proximity / hover royal temple prompt */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-11 sm:-top-12 left-1/2 z-30 whitespace-nowrap rounded-2xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#4B176F]/96 via-[#2E0B4B]/96 to-[#1A0529]/98 px-3.5 py-1.5 text-[11px] sm:text-xs font-black text-[#FEF08A] shadow-[0_8px_24px_rgba(0,0,0,0.72),0_0_18px_rgba(192,132,252,0.45)] transition-all duration-200 ${
          isNear
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:scale-100'
        } ${reduceMotion ? '-translate-x-1/2' : 'gz-shrine-prompt'}`}
      >
        היכנסו להרפתקה – הבריחה ממקדש החצילים
      </span>
    </button>
  );
}
