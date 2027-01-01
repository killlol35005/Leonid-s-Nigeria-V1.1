import React, { useMemo } from 'react';

interface CardShopSceneProps {
  reduceMotion?: boolean;
  onOpenPacks: () => void;
  onOpenCollection: () => void;
  onExitToPlaza: () => void;
}

const LANTERN_GLOWS = [
  { id: 'cs_l1', left: 6.4, top: 28.5, size: 120, delay: '0s', dur: '4.6s' },
  { id: 'cs_l2', left: 25.0, top: 36.8, size: 78, delay: '1.2s', dur: '5.4s' },
  { id: 'cs_l3', left: 69.2, top: 36.2, size: 78, delay: '2.1s', dur: '4.9s' },
  { id: 'cs_l4', left: 96.0, top: 15.0, size: 130, delay: '0.6s', dur: '5.8s' },
];

const BANNER_SWAYS = [
  { id: 'b_fire', left: 41.3, top: 23.0, color: 'rgba(249,115,22,0.22)', delay: '0s' },
  { id: 'b_water', left: 50.0, top: 23.0, color: 'rgba(56,189,248,0.22)', delay: '0.9s' },
  { id: 'b_snow', left: 58.6, top: 23.0, color: 'rgba(224,242,254,0.24)', delay: '1.8s' },
];

export const CardShopScene: React.FC<CardShopSceneProps> = ({
  reduceMotion = false,
  onOpenPacks,
  onOpenCollection,
  onExitToPlaza,
}) => {
  const dustMotes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: 8 + ((i * 6.7) % 82),
        top: 18 + ((i * 11.3) % 62),
        size: 2 + (i % 3),
        delay: `${(i * 0.42).toFixed(2)}s`,
        dur: `${(5.0 + (i % 4) * 1.3).toFixed(1)}s`,
      })),
    [],
  );

  const windowSnow = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: 80.5 + ((i * 1.9) % 10.5),
        top: 31 + ((i * 4.3) % 34),
        size: 2 + (i % 2),
        delay: `${(i * 0.45).toFixed(2)}s`,
        dur: `${(3.6 + (i % 3) * 0.9).toFixed(1)}s`,
      })),
    [],
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <style>{`
        @keyframes csLanternPulse {
          0%, 100% { opacity: 0.36; transform: translate(-50%, -50%) scale(0.94); }
          50% { opacity: 0.68; transform: translate(-50%, -50%) scale(1.1); }
        }
        @keyframes csMoteDrift {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.16; }
          50% { transform: translate3d(-10px, -18px, 0); opacity: 0.72; }
        }
        @keyframes csSnowFall {
          0% { transform: translate3d(0, -10px, 0); opacity: 0; }
          18% { opacity: 0.85; }
          100% { transform: translate3d(-10px, 68px, 0); opacity: 0; }
        }
        @keyframes csCaseShimmer {
          0%, 100% { opacity: 0.28; }
          50% { opacity: 0.56; }
        }
        @keyframes csBannerGlow {
          0%, 100% { opacity: 0.22; transform: translate(-50%, -50%) scale(0.94); }
          50% { opacity: 0.52; transform: translate(-50%, -50%) scale(1.06); }
        }
        @keyframes csFoilGlint {
          0% { transform: translateX(-110%) skewX(-20deg); opacity: 0; }
          25% { opacity: 0.6; }
          65% { opacity: 0.4; }
          100% { transform: translateX(180%) skewX(-20deg); opacity: 0; }
        }
        .cs-foil-glint {
          animation: csFoilGlint 5.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .cs-foil-glint { animation: none !important; opacity: 0 !important; }
        }
      `}</style>

      {/* 1. Cool-gold daylight shafts pouring through the arched shoji doorway on the right */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-35"
        style={{
          background:
            'radial-gradient(ellipse 36% 62% at 86% 52%, rgba(254, 249, 224, 0.52) 0%, rgba(186, 230, 253, 0.16) 44%, transparent 76%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-24"
        style={{
          background:
            'linear-gradient(242deg, rgba(254, 243, 199, 0.36) 0%, rgba(251, 191, 36, 0.08) 28%, transparent 56%)',
        }}
      />

      {/* 2. Falling snow glimpsed outside the snowy doorway on the right */}
      {!reduceMotion &&
        windowSnow.map((f) => (
          <div
            key={f.id}
            aria-hidden="true"
            className="absolute rounded-full bg-white/95"
            style={{
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animation: `csSnowFall ${f.dur} linear ${f.delay} infinite`,
            }}
          />
        ))}

      {/* 3. Subtle elemental aura breathing behind the Fire / Water / Snow cloth banners */}
      {BANNER_SWAYS.map((b) => (
        <div
          key={b.id}
          aria-hidden="true"
          className="absolute rounded-full blur-md"
          style={{
            left: `${b.left}%`,
            top: `${b.top}%`,
            width: '74px',
            height: '86px',
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(circle, ${b.color} 0%, transparent 72%)`,
            animation: reduceMotion ? undefined : `csBannerGlow 4.2s ease-in-out ${b.delay} infinite`,
          }}
        />
      ))}

      {/* 4. Warm breathing amber halos over all 4 hanging paper lanterns */}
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
              'radial-gradient(circle, rgba(254, 224, 150, 0.72) 0%, rgba(245, 138, 32, 0.24) 44%, transparent 74%)',
            animation: reduceMotion
              ? undefined
              : `csLanternPulse ${l.dur} ease-in-out ${l.delay} infinite`,
          }}
        />
      ))}

      {/* 5. Soft warm showcase illumination & subtle foil pack shimmer across the center shelves */}
      <div
        aria-hidden="true"
        className="absolute overflow-hidden rounded-sm"
        style={{
          left: '34.8%',
          top: '36.5%',
          width: '30.5%',
          height: '15.2%',
        }}
      >
        {!reduceMotion && (
          <div
            className="cs-foil-glint absolute inset-y-0 w-1/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,248,210,0.42) 50%, transparent 100%)',
            }}
          />
        )}
      </div>

      <div
        aria-hidden="true"
        className="absolute rounded-md"
        style={{
          left: '32.8%',
          top: '55.5%',
          width: '34.4%',
          height: '12.5%',
          background:
            'linear-gradient(180deg, rgba(254, 240, 138, 0.34) 0%, rgba(251, 191, 36, 0.08) 70%, transparent 100%)',
          animation: reduceMotion ? undefined : 'csCaseShimmer 4.4s ease-in-out infinite',
        }}
      />

      {/* 6. Soft floating golden dust motes illuminated by lantern & doorway light */}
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
              boxShadow: '0 0 6px rgba(254, 240, 138, 0.65)',
              animation: `csMoteDrift ${m.dur} ease-in-out ${m.delay} infinite`,
            }}
          />
        ))}

      {/* 7. Interactive Room Props (wired to the existing Pack Shop, Collection Album & Plaza exit) */}
      {/* A) Ornate Wooden Sales Counter & Brass Bell -> Open Pack Shop */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenPacks();
        }}
        aria-label="פתח את חנות חבילות הקלפים (דלפק המכירה)"
        style={{ left: '5.5%', top: '49%', width: '24%', height: '30%' }}
        className="pointer-events-auto group absolute z-[12] cursor-pointer rounded-2xl border-2 border-transparent bg-transparent transition-all duration-200 hover:border-amber-300/65 hover:bg-amber-300/10 focus-visible:outline-none focus-visible:border-amber-300 focus-visible:bg-amber-300/15"
      >
        <span
          dir="rtl"
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border-2 border-[#23140A] bg-gradient-to-b from-[#FAF3E0] to-[#E5D2AA] px-3 py-1 text-xs font-black text-[#2A180B] opacity-0 shadow-[0_3px_0_#23140A] transition-all duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          קנה חבילות קלפים
        </span>
      </button>

      {/* B) Grand Booster Pack Wall Shelves -> Open Pack Shop */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenPacks();
        }}
        aria-label="פתח את חנות חבילות הקלפים (מדף החבילות)"
        style={{ left: '34.5%', top: '34%', width: '31%', height: '19.5%' }}
        className="pointer-events-auto group absolute z-[12] cursor-pointer rounded-xl border-2 border-transparent bg-transparent transition-all duration-200 hover:border-amber-300/70 hover:bg-amber-200/10 focus-visible:outline-none focus-visible:border-amber-300 focus-visible:bg-amber-200/15"
      >
        <span
          dir="rtl"
          className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border-2 border-[#23140A] bg-gradient-to-b from-[#FAF3E0] to-[#E5D2AA] px-3 py-1 text-xs font-black text-[#2A180B] opacity-0 shadow-[0_3px_0_#23140A] transition-all duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          חבילות הקלפים
        </span>
      </button>

      {/* C) Illuminated Glass Card Showcase -> Open Collection Album */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenCollection();
        }}
        aria-label="פתח את אלבום הקלפים שלי (ארון התצוגה)"
        style={{ left: '32.5%', top: '54.5%', width: '35%', height: '14.5%' }}
        className="pointer-events-auto group absolute z-[12] cursor-pointer rounded-xl border-2 border-transparent bg-transparent transition-all duration-200 hover:border-sky-300/75 hover:bg-sky-200/10 focus-visible:outline-none focus-visible:border-sky-300 focus-visible:bg-sky-200/15"
      >
        <span
          dir="rtl"
          className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 translate-y-full whitespace-nowrap rounded-lg border-2 border-[#162738] bg-gradient-to-b from-[#FAF6EE] to-[#D8E7F5] px-3 py-1 text-xs font-black text-[#12263B] opacity-0 shadow-[0_3px_0_#162738] transition-all duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          האלבום שלי
        </span>
      </button>

      {/* D) Open Arched Shoji Doorway -> Return to Snow Town (plaza) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onExitToPlaza();
        }}
        aria-label="יציאה בחזרה לעיירת השלג"
        style={{ left: '78.5%', top: '31%', width: '14%', height: '42%' }}
        className="pointer-events-auto group absolute z-[12] cursor-pointer rounded-t-full border-2 border-transparent bg-transparent transition-all duration-200 hover:border-sky-200/75 hover:bg-sky-100/12 focus-visible:outline-none focus-visible:border-sky-200 focus-visible:bg-sky-100/16"
      >
        <span
          dir="rtl"
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#1C2C3B] bg-gradient-to-b from-[#FFFFFF] to-[#D9ECFA] px-2.5 py-1 text-xs font-black text-[#142B42] opacity-0 shadow-[0_3px_0_#1C2C3B] transition-all duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          חזרה לעיירה
        </span>
      </button>
    </div>
  );
};
