import type { CSSProperties } from 'react';

export const EGGPLANT_KING_EMBLEM = '/src/assets/images/eggplant_king_emblem_1798498067960.jpg';
export const EGGPLANT_KING_IMAGE = '/assets/aistudio/image_c5c93de0.png';

export const KING_ELAD_DECREES = [
  'צו מלכותי #1: כל חציל בעיירה מתבקש לברק את עצמו לפחות פעמיים ביום. השלמות שלי דורשת סטנדרטים.',
  'צו מלכותי #2: לא, אני לא משכיר את השרביט לצילומים. אלא אם באמת בא לך לזכות בלייקים של החיים.',
  'צו מלכותי #3: ביקרת אצלי? מזל טוב! שדרגת את היום שלך אוטומטית לרמה "אגדי סגול".',
  'צו מלכותי #4: יש מלכים עם צבא, יש מלכים עם טירה — ויש אותי, עם גלימה שגורמת לשמש לקנא.',
];

const TEMPLE_TORCHES: Array<{ id: string; x: number; y: number; r: number; delay: number }> = [
  { id: 't_far_l', x: 7.4, y: 27, r: 9, delay: 0.1 },
  { id: 't_mid_l', x: 21.8, y: 39, r: 7.5, delay: 0.55 },
  { id: 't_in_l', x: 31.3, y: 45, r: 6.2, delay: 0.9 },
  { id: 't_thr_l', x: 40.9, y: 43, r: 6.8, delay: 0.3 },
  { id: 't_thr_r', x: 58.6, y: 43, r: 6.8, delay: 0.75 },
  { id: 't_in_r', x: 70.0, y: 46, r: 6.2, delay: 0.4 },
  { id: 't_mid_r', x: 78.6, y: 38, r: 7.5, delay: 1.1 },
  { id: 't_far_r', x: 94.3, y: 25, r: 9, delay: 0.65 },
  { id: 'braz_l', x: 34.8, y: 61, r: 10.5, delay: 0.2 },
  { id: 'braz_r', x: 67.3, y: 61, r: 10.5, delay: 0.85 },
];

const RUNE_GLOWS = [
  { id: 'rune_l', x: 16.5, y: 48, w: 9, h: 42, delay: 0 },
  { id: 'rune_r', x: 84.0, y: 48, w: 9, h: 42, delay: 1.4 },
];

const DUST_MOTES = [
  { id: 1, x: 36, y: 28, size: 3.5, delay: 0.2, dur: 5.4 },
  { id: 2, x: 44, y: 35, size: 4, delay: 1.4, dur: 6.2 },
  { id: 3, x: 52, y: 22, size: 3, delay: 0.7, dur: 5.0 },
  { id: 4, x: 57, y: 38, size: 4.5, delay: 2.1, dur: 6.5 },
  { id: 5, x: 48, y: 48, size: 3.5, delay: 1.8, dur: 5.8 },
  { id: 6, x: 41, y: 54, size: 3, delay: 0.5, dur: 4.9 },
  { id: 7, x: 62, y: 30, size: 3.5, delay: 2.8, dur: 6.0 },
  { id: 8, x: 26, y: 58, size: 3, delay: 1.1, dur: 5.3 },
  { id: 9, x: 74, y: 56, size: 3.5, delay: 2.3, dur: 5.7 },
  { id: 10, x: 50, y: 68, size: 4, delay: 0.9, dur: 6.4 },
  { id: 11, x: 46, y: 18, size: 2.8, delay: 3.2, dur: 5.1 },
  { id: 12, x: 55, y: 62, size: 3, delay: 1.6, dur: 5.6 },
];

export function EggplantTempleScene({ reduceMotion = false }: { reduceMotion?: boolean }) {
  return (
    <div
      className="absolute inset-0 pointer-events-none z-[6] overflow-hidden"
      aria-hidden="true"
    >
      {/* Majestic violet-gold halo behind the throne */}
      <div
        className={`absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 w-[30%] h-[42%] rounded-full ${
          reduceMotion ? '' : 'gz-aura-pulse'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(192,132,252,0.28) 0%, rgba(250,204,21,0.12) 45%, transparent 74%)',
          animationDuration: '3.8s',
        }}
      />

      {/* Diagonal soft moonlight beams descending onto the throne */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, transparent 22%, rgba(216,180,254,0.09) 38%, rgba(254,240,138,0.08) 46%, transparent 62%)',
        }}
      />

      {/* Subtle royal mosaic floor medallion shimmer */}
      <div
        className={`absolute left-1/2 top-[76%] -translate-x-1/2 -translate-y-1/2 w-[34%] h-[18%] rounded-full ${
          reduceMotion ? '' : 'gz-aura-pulse'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(234,179,8,0.14) 0%, rgba(168,85,247,0.1) 52%, transparent 76%)',
          animationDuration: '4.6s',
        }}
      />

      {/* Glowing purple eggplant rune pillars */}
      {RUNE_GLOWS.map((rg) => (
        <div
          key={rg.id}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
            reduceMotion ? '' : 'gz-aura-pulse'
          }`}
          style={{
            left: `${rg.x}%`,
            top: `${rg.y}%`,
            width: `${rg.w}%`,
            height: `${rg.h}%`,
            background:
              'radial-gradient(ellipse at center, rgba(168,85,247,0.22) 0%, rgba(147,51,234,0.06) 60%, transparent 80%)',
            animationDuration: '4.2s',
            animationDelay: `${rg.delay}s`,
          }}
        />
      ))}

      {/* Flickering golden-amber torchlight & brazier pools */}
      {TEMPLE_TORCHES.map((t) => (
        <div
          key={t.id}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
            reduceMotion ? '' : 'gz-torch-flicker'
          }`}
          style={{
            left: `${t.x}%`,
            top: `${t.y}%`,
            width: `${t.r}%`,
            height: `${t.r * 1.9}%`,
            background:
              'radial-gradient(circle, rgba(254,240,138,0.45) 0%, rgba(251,146,60,0.2) 45%, transparent 75%)',
            animationDelay: `${t.delay}s`,
          }}
        />
      ))}

      {/* Floating dust motes & royal violet sparks in the shafts of light */}
      {!reduceMotion &&
        DUST_MOTES.map((m) => (
          <span
            key={m.id}
            className="gz-dust-drift absolute rounded-full"
            style={
              {
                left: `${m.x}%`,
                top: `${m.y}%`,
                width: m.size,
                height: m.size,
                backgroundColor: m.id % 3 === 0 ? '#E9D5FF' : '#FEF08A',
                boxShadow:
                  m.id % 3 === 0
                    ? '0 0 8px 2px rgba(192,132,252,0.75)'
                    : '0 0 8px 2px rgba(253,224,71,0.7)',
                animationDuration: `${m.dur}s`,
                animationDelay: `${m.delay}s`,
              } as CSSProperties
            }
          />
        ))}
    </div>
  );
}
