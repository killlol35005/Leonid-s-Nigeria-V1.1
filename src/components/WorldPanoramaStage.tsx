import { useState } from 'react';
import { Info } from 'lucide-react';

const WORLD_PANORAMA_SRC = '/src/assets/images/gamezone_world_panorama_a_1798582731427.jpg';

const DRIFTING_CLOUDS = [
  { top: '8%', left: '-12%', width: 120, dur: '46s', delay: '-6s', opacity: 0.42 },
  { top: '16%', left: '-14%', width: 92, dur: '58s', delay: '-26s', opacity: 0.34 },
  { top: '11%', left: '-10%', width: 76, dur: '52s', delay: '-41s', opacity: 0.3 },
  { top: '22%', left: '-12%', width: 64, dur: '64s', delay: '-14s', opacity: 0.25 },
] as const;

const SOARING_BIRDS = [
  { top: '21%', dur: '24s', delay: '-4s', scale: 0.9 },
  { top: '24.5%', dur: '29s', delay: '-16s', scale: 0.72 },
  { top: '18.5%', dur: '34s', delay: '-22s', scale: 0.6 },
] as const;

const WATER_RIPPLES = [
  { left: '8%', top: '87%', w: 54, dur: '4.4s', delay: '-0.6s' },
  { left: '19%', top: '91%', w: 68, dur: '5.1s', delay: '-2.3s' },
  { left: '30%', top: '83%', w: 58, dur: '4.8s', delay: '-1.4s' },
  { left: '36%', top: '76%', w: 48, dur: '3.9s', delay: '-3.1s' },
  { left: '26%', top: '94.5%', w: 62, dur: '5.4s', delay: '-0.2s' },
  { left: '12%', top: '80%', w: 44, dur: '4.2s', delay: '-2.8s' },
  { left: '38%', top: '88%', w: 52, dur: '4.9s', delay: '-1.9s' },
  { left: '43%', top: '81%', w: 40, dur: '4.1s', delay: '-3.5s' },
] as const;

const WATER_GLINTS = [
  { left: '11%', top: '84%', size: 11, dur: '3.1s', delay: '-0.5s' },
  { left: '16%', top: '93%', size: 9, dur: '2.7s', delay: '-1.8s' },
  { left: '24%', top: '87%', size: 12, dur: '3.6s', delay: '-0.9s' },
  { left: '31%', top: '78%', size: 10, dur: '2.9s', delay: '-2.4s' },
  { left: '35%', top: '90%', size: 11, dur: '3.3s', delay: '-1.2s' },
  { left: '41%', top: '77%', size: 9, dur: '2.8s', delay: '-2.1s' },
  { left: '7%', top: '77%', size: 8, dur: '3.5s', delay: '-0.3s' },
] as const;

const FLUTTERING_FLAGS = [
  // Adventure ship mast pennant
  { left: '19.3%', top: '61.2%', w: 22, h: 9, color: '#F97316', stroke: '#7C2D12', dur: '1.8s', delay: '-0.3s', flip: false },
  // Tournament Arena rooftop flags
  { left: '76.9%', top: '34.8%', w: 22, h: 10, color: '#2563EB', stroke: '#1E3A8A', dur: '2.1s', delay: '-0.9s', flip: true },
  { left: '79.7%', top: '30.8%', w: 24, h: 10, color: '#3B82F6', stroke: '#1E3A8A', dur: '1.9s', delay: '-0.1s', flip: true },
  { left: '83.5%', top: '28.0%', w: 26, h: 11, color: '#DC2626', stroke: '#7F1D1D', dur: '2.2s', delay: '-1.4s', flip: true },
  { left: '90.9%', top: '26.6%', w: 28, h: 11, color: '#FACC15', stroke: '#854D0E', dur: '1.95s', delay: '-0.7s', flip: false },
  { left: '96.7%', top: '25.8%', w: 24, h: 10, color: '#F59E0B', stroke: '#78350F', dur: '2.3s', delay: '-1.1s', flip: false },
] as const;

const LANTERN_GLOWS = [
  // Mystery Temple braziers
  { left: '36.3%', top: '41.3%', size: 36, color: 'rgba(255,196,61,0.82)', outer: 'rgba(249,115,22,0.28)', delay: '0s', kind: 'flame' as const },
  { left: '43.8%', top: '41.3%', size: 36, color: 'rgba(255,196,61,0.82)', outer: 'rgba(249,115,22,0.28)', delay: '0.45s', kind: 'flame' as const },
  // Cozy Cafe warm windows & fairy string lights
  { left: '55.2%', top: '69.2%', size: 40, color: 'rgba(254,240,138,0.58)', outer: 'rgba(245,158,11,0.18)', delay: '0.6s', kind: 'lantern' as const },
  { left: '60.8%', top: '68.6%', size: 34, color: 'rgba(254,240,138,0.52)', outer: 'rgba(245,158,11,0.16)', delay: '1.4s', kind: 'lantern' as const },
  { left: '52.6%', top: '64.0%', size: 14, color: 'rgba(255,248,180,0.92)', outer: 'rgba(251,191,36,0.28)', delay: '0.2s', kind: 'lantern' as const },
  { left: '57.6%', top: '64.0%', size: 14, color: 'rgba(255,248,180,0.92)', outer: 'rgba(251,191,36,0.28)', delay: '1.1s', kind: 'lantern' as const },
  { left: '61.6%', top: '63.1%', size: 14, color: 'rgba(255,248,180,0.92)', outer: 'rgba(251,191,36,0.28)', delay: '1.9s', kind: 'lantern' as const },
  // Tournament Arena hanging lanterns
  { left: '80.5%', top: '54.4%', size: 28, color: 'rgba(254,240,138,0.78)', outer: 'rgba(251,146,60,0.24)', delay: '0.4s', kind: 'lantern' as const },
  { left: '84.5%', top: '52.0%', size: 28, color: 'rgba(254,240,138,0.78)', outer: 'rgba(251,146,60,0.24)', delay: '1.2s', kind: 'lantern' as const },
  { left: '88.7%', top: '50.8%', size: 26, color: 'rgba(254,240,138,0.76)', outer: 'rgba(251,146,60,0.22)', delay: '0.9s', kind: 'lantern' as const },
  { left: '95.9%', top: '48.8%', size: 28, color: 'rgba(254,240,138,0.78)', outer: 'rgba(251,146,60,0.24)', delay: '1.7s', kind: 'lantern' as const },
  { left: '82.1%', top: '68.6%', size: 26, color: 'rgba(254,240,138,0.74)', outer: 'rgba(251,146,60,0.2)', delay: '0.3s', kind: 'lantern' as const },
  { left: '87.5%', top: '67.4%', size: 26, color: 'rgba(254,240,138,0.74)', outer: 'rgba(251,146,60,0.2)', delay: '1.5s', kind: 'lantern' as const },
  { left: '95.4%', top: '66.6%', size: 28, color: 'rgba(254,240,138,0.76)', outer: 'rgba(251,146,60,0.22)', delay: '0.8s', kind: 'lantern' as const },
] as const;

const MAGIC_MOTES = [
  // Mystery Temple rune arch & waterfall magic motes
  { left: '38.8%', top: '40%', size: 5, color: '#67E8F9', dur: '4.6s', delay: '-0.8s' },
  { left: '41.4%', top: '38%', size: 6, color: '#A5F3FC', dur: '5.2s', delay: '-2.6s' },
  { left: '40.0%', top: '35%', size: 4, color: '#FEF08A', dur: '4.1s', delay: '-1.5s' },
  // Crystal cave motes
  { left: '45.8%', top: '72%', size: 5, color: '#5EEAD4', dur: '4.9s', delay: '-0.4s' },
  { left: '47.5%', top: '70%', size: 5, color: '#D8B4FE', dur: '5.5s', delay: '-3.0s' },
  { left: '48.9%', top: '74%', size: 4, color: '#67E8F9', dur: '4.3s', delay: '-1.9s' },
  // Sunlit magic specks near boutique & arena
  { left: '70.5%', top: '66%', size: 4, color: '#FDE68A', dur: '5.8s', delay: '-2.1s' },
  { left: '91.6%', top: '53%', size: 5, color: '#FEF08A', dur: '4.7s', delay: '-1.1s' },
] as const;

interface WorldPanoramaStageProps {
  motionEnabled: boolean;
  onOpenRules: () => void;
}

/**
 * Full-bleed panoramic 2D storybook GAMEZONE world stage with separate,
 * compositor-only ambient animation layers (clouds, birds, water ripples,
 * fluttering flags, lighthouse beacon, temple runes, chimney puffs, and magic
 * motes). Contains zero characters so the world landmarks shine unobstructed.
 */
export function WorldPanoramaStage({
  motionEnabled,
  onOpenRules,
}: WorldPanoramaStageProps) {
  const [bgFailed, setBgFailed] = useState(false);

  return (
    <div className="relative w-full min-h-[360px] flex-1 sm:flex-none sm:min-h-0 sm:aspect-[16/9] overflow-hidden bg-[#5EC2F7]">
      {/* Static crisp panoramic illustration — never stretched or zoomed */}
      {!bgFailed ? (
        <img
          src={WORLD_PANORAMA_SRC}
          alt="העולם הפנורמי של GAMEZONE — אי ההרפתקאות, אי המסתורין, בית הקפה החמים, אורן לה שיק וזירת הטורנירים"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center select-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,#4BB5F5_0%,#9BE0FF_48%,#4AD0E5_76%,#F5D799_100%)]"
        />
      )}

      {/* Subtle warm top atmospheric scrim so headline stays crisp on every screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34%] bg-[linear-gradient(180deg,rgba(24,119,198,0.22)_0%,rgba(24,119,198,0)_100%)]"
      />

      {/* === SEPARATE ANIMATION LAYER 1: DRIFTING CLOUDS & SOARING SEABIRDS === */}
      {motionEnabled && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {DRIFTING_CLOUDS.map((cloud, idx) => (
            <svg
              key={`pcloud_${idx}`}
              viewBox="0 0 120 44"
              className="gz-pano-cloud absolute"
              style={{
                top: cloud.top,
                left: cloud.left,
                width: cloud.width,
                opacity: cloud.opacity,
                animationDuration: cloud.dur,
                animationDelay: cloud.delay,
              }}
            >
              <path
                d="M16 36 C6 36 2 29 6 22 C9 16 16 14 23 15 C27 7 37 2 48 4 C57 5 64 11 67 18 C73 14 82 14 89 19 C96 18 105 22 108 28 C111 33 107 36 99 36 Z"
                fill="#FFFFFF"
                stroke="rgba(48,92,138,0.22)"
                strokeWidth="1.5"
              />
            </svg>
          ))}

          {SOARING_BIRDS.map((bird, idx) => (
            <svg
              key={`pbird_${idx}`}
              viewBox="0 0 28 12"
              className="gz-pano-bird absolute -left-8"
              style={{
                top: bird.top,
                width: 24 * bird.scale,
                animationDuration: bird.dur,
                animationDelay: bird.delay,
              }}
            >
              <path
                d="M2 8 Q8 1 14 7 Q20 1 26 8"
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </svg>
          ))}
        </div>
      )}

      {/* === SEPARATE ANIMATION LAYER 2: WATER RIPPLES, GLINTS & WATERFALL MIST === */}
      {motionEnabled && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {WATER_RIPPLES.map((r, idx) => (
            <span
              key={`pwave_${idx}`}
              className="gz-pano-wave absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-t-[2px] border-white/75"
              style={{
                left: r.left,
                top: r.top,
                width: r.w,
                height: 8,
                animationDuration: r.dur,
                animationDelay: r.delay,
              }}
            />
          ))}

          {WATER_GLINTS.map((g, idx) => (
            <svg
              key={`pglint_${idx}`}
              viewBox="0 0 16 16"
              className="gz-entry-glint absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: g.left,
                top: g.top,
                width: g.size,
                height: g.size,
                animationDuration: g.dur,
                animationDelay: g.delay,
              }}
            >
              <path
                d="M8 0 L9.7 6.3 L16 8 L9.7 9.7 L8 16 L6.3 9.7 L0 8 L6.3 6.3 Z"
                fill="#FFFFFF"
              />
            </svg>
          ))}

          {/* Shimmering waterfall mist puffs at Mystery Island base */}
          {[0, 1, 2].map((i) => (
            <span
              key={`pmist_${i}`}
              className="gz-pano-mist absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70 blur-[4px]"
              style={{
                left: `${33.8 + i * 1.1}%`,
                top: '70.5%',
                width: 24 + i * 5,
                height: 12 + i * 2,
                animationDelay: `${i * 0.9}s`,
              }}
            />
          ))}

          {/* Subtle falling vertical shimmer streaks on Mystery Island waterfall */}
          {[0, 1].map((i) => (
            <span
              key={`pdrop_${i}`}
              className="gz-pano-fall-streak absolute w-[2.5px] rounded-full bg-white/65"
              style={{
                left: `${34.3 + i * 1.25}%`,
                top: '57.5%',
                height: '10%',
                animationDelay: `${i * 0.65}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* === SEPARATE ANIMATION LAYER 3: FLUTTERING FLAGS & PENNANTS === */}
      {motionEnabled && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {FLUTTERING_FLAGS.map((flag, idx) => (
            <span
              key={`pflag_${idx}`}
              className={`absolute ${flag.flip ? '-translate-x-full' : ''}`}
              style={{
                left: flag.left,
                top: flag.top,
                width: flag.w,
                height: flag.h,
              }}
            >
              <svg
                viewBox="0 0 28 12"
                className={`gz-pano-flag block w-full h-full ${flag.flip ? 'origin-right' : 'origin-left'}`}
                style={{
                  animationDuration: flag.dur,
                  animationDelay: flag.delay,
                }}
              >
                {flag.flip ? (
                  <path
                    d="M27 2 Q16 0 2 6 Q15 11 27 9 Z"
                    fill={flag.color}
                    opacity="0.55"
                  />
                ) : (
                  <path
                    d="M1 2 Q12 0 26 6 Q13 11 1 9 Z"
                    fill={flag.color}
                    opacity="0.55"
                  />
                )}
              </svg>
            </span>
          ))}
        </div>
      )}

      {/* === SEPARATE ANIMATION LAYER 4: LIGHTHOUSE BEACON, PORTAL, LANTERNS, SMOKE & MAGIC MOTES === */}
      {motionEnabled && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {/* Adventure Island Lighthouse warm golden beacon halo */}
          <span
            className="gz-pano-beacon absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[7px]"
            style={{
              left: '12.6%',
              top: '29.8%',
              width: 58,
              height: 58,
              background:
                'radial-gradient(circle, rgba(255,250,205,0.92) 0%, rgba(253,224,71,0.36) 46%, transparent 78%)',
            }}
          />

          {/* Mystery Island glowing turquoise portal aura */}
          <span
            className="gz-pano-portal absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[10px]"
            style={{
              left: '40.3%',
              top: '38.2%',
              width: 58,
              height: 76,
              background:
                'radial-gradient(ellipse, rgba(94,234,212,0.72) 0%, rgba(34,211,238,0.28) 54%, transparent 80%)',
            }}
          />

          {/* Tournament Arena gleaming golden trophy halo */}
          <span
            className="gz-pano-trophy absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[6px]"
            style={{
              left: '91.6%',
              top: '51.2%',
              width: 54,
              height: 54,
              background:
                'radial-gradient(circle, rgba(255,251,191,0.88) 0%, rgba(250,204,21,0.34) 50%, transparent 78%)',
            }}
          />

          {/* Cafe stone chimney gentle smoke puffs */}
          {[0, 1, 2].map((i) => (
            <span
              key={`psmoke_${i}`}
              className="gz-pano-smoke absolute -translate-x-1/2 rounded-full bg-white/75 blur-[3px]"
              style={{
                left: '58.6%',
                top: '53.2%',
                width: 14 + i * 3,
                height: 11 + i * 2,
                animationDelay: `${i * 1.55}s`,
              }}
            />
          ))}

          {/* Warm flickering lantern, fairy-light & brazier halos */}
          {LANTERN_GLOWS.map((l, idx) => (
            <span
              key={`plantern_${idx}`}
              className={`${
                l.kind === 'flame' ? 'gz-pano-flame' : 'gz-lab-lantern'
              } absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[6px]`}
              style={{
                left: l.left,
                top: l.top,
                width: l.size,
                height: l.size,
                background: `radial-gradient(circle, ${l.color} 0%, ${l.outer} 54%, transparent 82%)`,
                animationDelay: l.delay,
              }}
            />
          ))}

          {/* Tiny floating magical particles */}
          {MAGIC_MOTES.map((m, idx) => (
            <span
              key={`pmote_${idx}`}
              className="gz-pano-mote absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                backgroundColor: m.color,
                boxShadow: `0 0 8px ${m.color}`,
                animationDuration: m.dur,
                animationDelay: m.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* === PLAYFUL HEADLINE IN THE CLEAR UPPER-CENTER SKY === */}
      <div className="relative z-20 flex flex-col items-center pt-4 sm:pt-5 md:pt-6 px-4 pointer-events-none select-none">
        <div className="-rotate-[3deg] flex flex-col items-center text-center max-w-[680px]">
          <span className="inline-block bg-[#0E83DA]/95 text-white font-black text-[11px] sm:text-xs px-3.5 py-0.5 rounded-full border-2 border-[#063A73] shadow-[0_3px_0_rgba(6,58,115,0.6)] mb-1">
            העולם הווירטואלי של החברים
          </span>
          <h1
            id="auth-stage-heading"
            className="font-display text-[30px] sm:text-[44px] md:text-[52px] font-black leading-[1.02] tracking-tight text-white"
            style={{
              WebkitTextStroke: '5px #0759A8',
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 4px 0 #043266) drop-shadow(0 8px 14px rgba(4,50,102,0.34))',
              textWrap: 'balance',
            }}
          >
            בואו לגלות את GAMEZONE!
          </h1>
        </div>
      </div>

      {/* Frosted rules button tucked cleanly in top-right corner */}
      <button
        type="button"
        onClick={onOpenRules}
        className="absolute top-3 right-3 sm:top-3.5 sm:right-4 z-20 inline-flex items-center gap-1.5 rounded-lg bg-white/92 hover:bg-white border border-[#1E6FB8]/55 px-3 py-1.5 text-[11px] sm:text-xs font-bold text-[#114A82] shadow-[0_3px_10px_rgba(4,42,88,0.22)] cursor-pointer transition hover:scale-[1.03] whitespace-nowrap"
      >
        <Info className="w-3.5 h-3.5 text-[#0E74C9]" aria-hidden="true" />
        <span>חוקי המשחק</span>
      </button>
    </div>
  );
}
