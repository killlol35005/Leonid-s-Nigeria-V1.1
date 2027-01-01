import React, { useMemo } from 'react';
import type { CatalogPet } from '../types';
import { PetSprite } from './PetSprite';
import { GameCoinIcon } from './GameCoinIcon';

interface PetShopSceneProps {
  reduceMotion?: boolean;
  catalogPets: CatalogPet[];
  onOpenPetShop: (initialPetId?: string) => void;
}

interface CageSlot {
  id: string;
  /** Center X% inside the cage */
  x: number;
  /** Bottom floor Y% where the pet stands inside the cage */
  y: number;
  size: 'sm' | 'md';
  /** Overlay bar frame bounds matching the painted cage geometry */
  bars: { left: number; top: number; width: number; height: number; style: 'iron' | 'wood' | 'brass'; count: number };
  /** Plaque position relative to cage */
  tagPos: { left: number; top: number };
}

const CAGE_SLOTS: CageSlot[] = [
  {
    id: 'cage_left_iron',
    x: 16.5,
    y: 62.2,
    size: 'md',
    bars: { left: 9.8, top: 43.2, width: 13.6, height: 21.8, style: 'iron', count: 5 },
    tagPos: { left: 16.5, top: 34.0 },
  },
  {
    id: 'cage_right_iron',
    x: 80.2,
    y: 61.5,
    size: 'md',
    bars: { left: 73.2, top: 40.5, width: 14.5, height: 23.8, style: 'iron', count: 5 },
    tagPos: { left: 80.2, top: 35.2 },
  },
  {
    id: 'cage_mid_wood_top',
    x: 29.8,
    y: 59.5,
    size: 'sm',
    bars: { left: 25.0, top: 47.0, width: 9.6, height: 14.2, style: 'wood', count: 4 },
    tagPos: { left: 29.8, top: 43.5 },
  },
  {
    id: 'cage_mid_wood_bottom',
    x: 30.2,
    y: 72.0,
    size: 'sm',
    bars: { left: 25.2, top: 61.0, width: 10.0, height: 13.5, style: 'wood', count: 4 },
    tagPos: { left: 30.2, top: 75.5 },
  },
  {
    id: 'cage_hanging_right_brass',
    x: 93.8,
    y: 45.2,
    size: 'sm',
    bars: { left: 89.8, top: 28.5, width: 8.0, height: 19.5, style: 'brass', count: 4 },
    tagPos: { left: 93.8, top: 50.8 },
  },
  {
    id: 'cage_hanging_left_iron',
    x: 6.2,
    y: 45.0,
    size: 'sm',
    bars: { left: 2.3, top: 29.5, width: 7.8, height: 18.2, style: 'iron', count: 4 },
    tagPos: { left: 6.2, top: 50.5 },
  },
  {
    id: 'cage_hanging_back_left',
    x: 27.6,
    y: 43.5,
    size: 'sm',
    bars: { left: 24.5, top: 30.5, width: 6.2, height: 15.0, style: 'iron', count: 3 },
    tagPos: { left: 27.6, top: 27.5 },
  },
];

const LANTERN_GLOWS = [
  { id: 'mk_lamp_center', left: 50.0, top: 25.5, size: 155, delay: '0s', dur: '4.1s', opacity: 0.72 },
  { id: 'mk_sconce_l', left: 41.2, top: 39.2, size: 112, delay: '0.8s', dur: '3.6s', opacity: 0.64 },
  { id: 'mk_sconce_r', left: 60.8, top: 39.2, size: 112, delay: '1.5s', dur: '3.9s', opacity: 0.64 },
  { id: 'mk_bulb_l1', left: 19.0, top: 17.5, size: 68, delay: '0.4s', dur: '2.9s', opacity: 0.56 },
  { id: 'mk_bulb_l2', left: 29.4, top: 15.8, size: 64, delay: '1.1s', dur: '3.4s', opacity: 0.54 },
  { id: 'mk_bulb_r1', left: 75.8, top: 16.5, size: 68, delay: '1.8s', dur: '3.1s', opacity: 0.56 },
  { id: 'mk_bulb_r2', left: 81.8, top: 17.5, size: 62, delay: '0.7s', dur: '2.8s', opacity: 0.52 },
  { id: 'mk_bulb_r3', left: 88.2, top: 14.2, size: 60, delay: '2.0s', dur: '3.3s', opacity: 0.52 },
];

const BAR_PALETTE: Record<'iron' | 'wood' | 'brass', { main: string; hi: string; outline: string }> = {
  iron: { main: '#334155', hi: '#64748B', outline: '#0F172A' },
  wood: { main: '#7C4A22', hi: '#A86A38', outline: '#2B1607' },
  brass: { main: '#9A6B25', hi: '#D4A14A', outline: '#2C1B07' },
};

function isCenterEggplantPet(pet: CatalogPet): boolean {
  return pet.id === 'pet_mighty_eggplant' || pet.name.trim() === 'חציל אדיר';
}

export const PetShopScene: React.FC<PetShopSceneProps> = ({
  reduceMotion = false,
  catalogPets,
  onOpenPetShop,
}) => {
  const activePets = useMemo(() => catalogPets.filter((p) => p.active), [catalogPets]);

  const centerPet = useMemo(() => {
    const eggplant = activePets.find(isCenterEggplantPet);
    return eggplant || activePets[0] || null;
  }, [activePets]);

  const cagedPets = useMemo(
    () => activePets.filter((p) => p.id !== centerPet?.id).slice(0, CAGE_SLOTS.length),
    [activePets, centerPet],
  );

  const dustMotes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: 34 + ((i * 3.9) % 32),
        top: 26 + ((i * 7.1) % 48),
        size: 2 + (i % 3),
        delay: `${(i * 0.4).toFixed(2)}s`,
        dur: `${(4.8 + (i % 4) * 1.2).toFixed(1)}s`,
      })),
    [],
  );

  const windowSnow = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const w = i % 3;
        const baseX = w === 0 ? 31.4 : w === 1 ? 47.4 : 63.8;
        return {
          id: i,
          left: baseX + ((i * 1.8) % 6.2),
          top: 21 + ((i * 2.9) % 10),
          size: 1.8 + (i % 2) * 0.8,
          delay: `${(i * 0.42).toFixed(2)}s`,
          dur: `${(3.2 + (i % 3) * 0.8).toFixed(1)}s`,
        };
      }),
    [],
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <style>{`
        @keyframes mkLampFlicker {
          0%, 100% { opacity: 0.42; transform: translate(-50%, -50%) scale(0.95); }
          32% { opacity: 0.68; transform: translate(-50%, -50%) scale(1.04); }
          58% { opacity: 0.50; transform: translate(-50%, -50%) scale(0.98); }
          84% { opacity: 0.72; transform: translate(-50%, -50%) scale(1.07); }
        }
        @keyframes mkSpotlightPulse {
          0%, 100% { opacity: 0.34; }
          50% { opacity: 0.52; }
        }
        @keyframes mkMoteFloat {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.14; }
          50% { transform: translate3d(7px, -16px, 0); opacity: 0.72; }
        }
        @keyframes mkSnowDrift {
          0% { transform: translate3d(0, -6px, 0); opacity: 0; }
          18% { opacity: 0.85; }
          100% { transform: translate3d(-5px, 28px, 0); opacity: 0; }
        }
      `}</style>

      {/* 1. Dramatic warm brass spotlight beam focused straight down onto "חציל אדיר" on the untouched center pedestal */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-[20%] bottom-[12%] pointer-events-none"
        style={{
          background:
            'conic-gradient(from 180deg at 50% 4%, transparent 0deg, transparent 152deg, rgba(254, 240, 138, 0.24) 172deg, rgba(253, 224, 71, 0.34) 180deg, rgba(254, 240, 138, 0.24) 188deg, transparent 208deg)',
          animation: reduceMotion ? undefined : 'mkSpotlightPulse 4.6s ease-in-out infinite',
        }}
      />

      {/* 2. Falling winter snow glimpsed outside the 3 high barred basement windows */}
      {!reduceMotion &&
        windowSnow.map((f) => (
          <div
            key={f.id}
            aria-hidden="true"
            className="absolute rounded-full bg-sky-100/90"
            style={{
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animation: `mkSnowDrift ${f.dur} linear ${f.delay} infinite`,
            }}
          />
        ))}

      {/* 3. Dim flickering amber pools from the overhead pendant, oil sconces & sagging string bulbs */}
      {LANTERN_GLOWS.map((l) => (
        <div
          key={l.id}
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            left: `${l.left}%`,
            top: `${l.top}%`,
            width: `${l.size}px`,
            height: `${l.size}px`,
            transform: 'translate(-50%, -50%)',
            background:
              'radial-gradient(circle, rgba(254, 226, 138, 0.68) 0%, rgba(245, 158, 11, 0.22) 48%, transparent 76%)',
            opacity: l.opacity,
            animation: reduceMotion
              ? undefined
              : `mkLampFlicker ${l.dur} ease-in-out ${l.delay} infinite`,
          }}
        />
      ))}

      {/* 4. Floating dust motes catching the warm spotlight above the center pedestal */}
      {!reduceMotion &&
        dustMotes.map((m) => (
          <div
            key={m.id}
            aria-hidden="true"
            className="absolute rounded-full bg-amber-100/85"
            style={{
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: `${m.size}px`,
              height: `${m.size}px`,
              boxShadow: '0 0 6px rgba(254, 240, 138, 0.55)',
              animation: `mkMoteFloat ${m.dur} ease-in-out ${m.delay} infinite`,
            }}
          />
        ))}

      {/* 5. REAL EXISTING GAMEZONE PETS displayed inside the varied metal & wooden cages (original art + original animations!) */}
      {cagedPets.map((pet, idx) => {
        const slot = CAGE_SLOTS[idx];
        if (!slot) return null;
        const palette = BAR_PALETTE[slot.bars.style];
        return (
          <React.Fragment key={`market-cage-${pet.id}`}>
            {/* Original PetSprite inside the cage — untouched art, colors, proportions & original animation */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPetShop(pet.id);
              }}
              aria-label={`צפה ואמץ את ${pet.name} (${pet.price} מטבעות)`}
              style={{
                left: `${slot.x}%`,
                top: `${slot.y}%`,
                transform: 'translate(-50%, -88%)',
              }}
              className="pointer-events-auto group absolute z-[13] cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl transition-transform duration-150 hover:scale-[1.06]"
            >
              <PetSprite
                name={pet.name}
                imageUrl={pet.imageUrl}
                moveStyle={pet.moveStyle}
                size={slot.size}
                showName={false}
              />
            </button>

            {/* Foreground vertical metal/wooden cage bars overlaying lightly so the real pet truly sits behind bars while remaining clearly visible */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-[14]"
              style={{
                left: `${slot.bars.left}%`,
                top: `${slot.bars.top}%`,
                width: `${slot.bars.width}%`,
                height: `${slot.bars.height}%`,
              }}
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full opacity-75">
                {Array.from({ length: slot.bars.count }, (_, bi) => {
                  const bx = ((bi + 1) / (slot.bars.count + 1)) * 100;
                  return (
                    <g key={bi}>
                      <line x1={bx} y1="0" x2={bx} y2="100" stroke={palette.outline} strokeWidth="5.2" />
                      <line x1={bx} y1="0" x2={bx} y2="100" stroke={palette.main} strokeWidth="3" />
                      <line x1={bx - 0.7} y1="0" x2={bx - 0.7} y2="100" stroke={palette.hi} strokeWidth="0.9" opacity="0.6" />
                    </g>
                  );
                })}
                {/* Subtle mid horizontal locking rail */}
                <line x1="0" y1="68" x2="100" y2="68" stroke={palette.outline} strokeWidth="4.2" />
                <line x1="0" y1="68" x2="100" y2="68" stroke={palette.main} strokeWidth="2.4" />
              </svg>
            </div>

            {/* Shady nailed wooden price & name plaque displaying the REAL pet name & REAL price */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPetShop(pet.id);
              }}
              dir="rtl"
              style={{
                left: `${slot.tagPos.left}%`,
                top: `${slot.tagPos.top}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-auto absolute z-[15] inline-flex flex-col items-center gap-0.5 rounded-lg border-2 border-[#23140A] bg-gradient-to-b from-[#3E2718] to-[#26170D] px-2.5 py-1 shadow-[0_3px_0_#120A04,0_6px_12px_rgba(0,0,0,0.45)] cursor-pointer transition-transform duration-150 hover:scale-105 hover:border-amber-400/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span className="max-w-[116px] truncate text-[10px] sm:text-[11px] font-black text-[#FEF3C7] leading-tight whitespace-nowrap">
                {pet.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#FBBF24] leading-none tabular-nums">
                <GameCoinIcon className="w-3 h-3" />
                <span>{pet.price}</span>
              </span>
            </button>
          </React.Fragment>
        );
      })}

      {/* 6. CENTERPIECE VIP: "חציל אדיר" standing centered on the exact original center pedestal cushion (NO cage bars!) */}
      {centerPet && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPetShop(centerPet.id);
          }}
          title={`צפה ואמץ את ${centerPet.name}`}
          aria-label={`צפה ואמץ את ${centerPet.name} (${centerPet.price} מטבעות)`}
          style={{
            left: '50%',
            top: '76.8%',
            transform: 'translate(-50%, calc(-100% + 3px))',
          }}
          className="pointer-events-auto group absolute z-[15] cursor-pointer bg-transparent border-0 p-0 origin-bottom transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FEF08A] rounded-2xl"
        >
          {/* Warm VIP pedestal halo behind חציל אדיר */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-[22%] top-[8%] bottom-[2%] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(254,240,138,0.38) 0%, rgba(245,158,11,0.14) 48%, transparent 74%)',
            }}
          />
          {/* Natural elliptical contact shadow grounding חציל אדיר's feet onto the stitched cream cushion */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[0px] left-1/2 -translate-x-1/2 w-[78%] h-[15px] rounded-full bg-[#3A1D06]/48 blur-[4px]"
          />
          <PetSprite
            name={centerPet.name}
            imageUrl={centerPet.imageUrl}
            moveStyle={centerPet.moveStyle}
            size="lg"
            showName={true}
            className="relative z-10 [&>div:last-child]:hidden"
          />
          {/* Price plaque mounted neatly on the front wood face of the pedestal without shifting the pet's feet */}
          <span
            dir="rtl"
            className="pointer-events-none absolute left-1/2 top-full mt-3 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/85 bg-[#23140A]/94 px-2.5 py-0.5 text-[10px] font-black text-[#FDE68A] shadow-[0_3px_10px_rgba(0,0,0,0.55)] whitespace-nowrap tabular-nums"
          >
            <GameCoinIcon className="w-3 h-3" />
            <span>{centerPet.price}</span>
          </span>
        </button>
      )}
    </div>
  );
};
