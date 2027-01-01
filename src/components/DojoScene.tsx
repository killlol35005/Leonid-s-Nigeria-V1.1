import React, { useMemo } from 'react';
import { Swords, Users } from 'lucide-react';
import {
  BELT_MAP,
  DOJO_BATTLE_MATS,
  type DojoMatPresence,
} from '../game/cardJitsu/rules';

interface DojoSceneProps {
  reduceMotion?: boolean;
  mats: DojoMatPresence[];
  currentUserId?: string;
  onJoinMat: (matId: 'mat_1' | 'mat_2' | 'mat_3') => void;
  onLeaveMat: () => void;
  nearSensei?: boolean;
}

const LANTERN_POSITIONS = [
  { id: 'l1', left: 16, top: 18, scale: 0.9, delay: '0s', dur: '5.6s' },
  { id: 'l2', left: 32, top: 14, scale: 1.0, delay: '1.1s', dur: '6.2s' },
  { id: 'l3', left: 53, top: 13, scale: 0.85, delay: '2.3s', dur: '5.1s' },
  { id: 'l4', left: 82, top: 19, scale: 0.92, delay: '0.7s', dur: '6.5s' },
];

export const DojoScene: React.FC<DojoSceneProps> = ({
  reduceMotion = false,
  mats,
  currentUserId,
  onJoinMat,
  onLeaveMat,
  nearSensei = false,
}) => {
  const dustMotes = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: 12 + ((i * 7.3) % 74),
        top: 20 + ((i * 11.7) % 58),
        size: 2 + (i % 3),
        delay: `${(i * 0.45).toFixed(2)}s`,
        dur: `${(5 + (i % 4) * 1.4).toFixed(1)}s`,
      })),
    [],
  );

  const windowSnow = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        id: i,
        left: 19 + ((i * 4.7) % 30),
        top: 16 + ((i * 3.1) % 24),
        size: 2 + (i % 2),
        delay: `${(i * 0.55).toFixed(2)}s`,
        dur: `${(3.8 + (i % 3) * 1.1).toFixed(1)}s`,
      })),
    [],
  );

  const matMap = useMemo(() => {
    const m = new Map<string, DojoMatPresence>();
    for (const item of mats) m.set(item.matId, item);
    return m;
  }, [mats]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <style>{`
        @keyframes dojoLanternGlow {
          0%, 100% { opacity: 0.34; transform: scale(0.95); }
          50% { opacity: 0.58; transform: scale(1.08); }
        }
        @keyframes dojoMoteFloat {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.2; }
          50% { transform: translate3d(10px, -18px, 0); opacity: 0.72; }
        }
        @keyframes dojoWindowSnow {
          0% { transform: translate3d(0, -10px, 0); opacity: 0; }
          20% { opacity: 0.75; }
          100% { transform: translate3d(-12px, 56px, 0); opacity: 0; }
        }
        @keyframes dojoMatPulse {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.09); opacity: 0.95; }
        }
        @keyframes dojoSenseiAura {
          0%, 100% { opacity: 0.28; transform: scale(0.96); }
          50% { opacity: 0.56; transform: scale(1.06); }
        }
      `}</style>

      {/* Warm diagonal sunbeams streaming through the left shoji windows */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            'linear-gradient(125deg, rgba(254, 243, 199, 0.38) 0%, rgba(251, 191, 36, 0.08) 28%, transparent 56%)',
        }}
      />

      {/* Soft snowfall outside the shoji windows */}
      {!reduceMotion &&
        windowSnow.map((f) => (
          <div
            key={f.id}
            className="absolute rounded-full bg-white/90"
            style={{
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animation: `dojoWindowSnow ${f.dur} linear ${f.delay} infinite`,
            }}
          />
        ))}

      {/* Glowing ambient lantern halos */}
      {LANTERN_POSITIONS.map((l) => (
        <div
          key={l.id}
          className="absolute rounded-full"
          style={{
            left: `${l.left}%`,
            top: `${l.top}%`,
            width: `${82 * l.scale}px`,
            height: `${82 * l.scale}px`,
            marginLeft: `${-41 * l.scale}px`,
            marginTop: `${-41 * l.scale}px`,
            background:
              'radial-gradient(circle, rgba(254, 215, 170, 0.65) 0%, rgba(249, 115, 22, 0.18) 45%, transparent 72%)',
            animation: reduceMotion
              ? undefined
              : `dojoLanternGlow ${l.dur} ease-in-out ${l.delay} infinite`,
          }}
        />
      ))}

      {/* Floating warm dust motes catching sunlight */}
      {!reduceMotion &&
        dustMotes.map((m) => (
          <div
            key={m.id}
            className="absolute rounded-full bg-amber-100/80"
            style={{
              left: `${m.left}%`,
              top: `${m.top}%`,
              width: `${m.size}px`,
              height: `${m.size}px`,
              boxShadow: '0 0 6px rgba(254, 240, 138, 0.65)',
              animation: `dojoMoteFloat ${m.dur} ease-in-out ${m.delay} infinite`,
            }}
          />
        ))}

      {/* Subtle golden aura on Sensei's dais when player approaches */}
      <div
        className="absolute rounded-full transition-opacity duration-300"
        style={{
          left: '69%',
          top: '57%',
          width: '170px',
          height: '92px',
          marginLeft: '-85px',
          marginTop: '-24px',
          opacity: nearSensei ? 0.9 : 0.35,
          background:
            'radial-gradient(ellipse, rgba(251, 191, 36, 0.45) 0%, rgba(234, 88, 12, 0.12) 55%, transparent 78%)',
          animation: reduceMotion
            ? undefined
            : 'dojoSenseiAura 3.8s ease-in-out infinite',
        }}
      />

      {/* 3 Interactive Tatami Battle Mats */}
      {DOJO_BATTLE_MATS.map((def) => {
        const presence = matMap.get(def.id);
        const isWaiting = Boolean(presence?.waitingUid);
        const isMine = Boolean(currentUserId && presence?.waitingUid === currentUserId);
        const beltMeta = presence?.waitingBeltId ? BELT_MAP[presence.waitingBeltId] : null;

        return (
          <button
            key={def.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isMine) {
                onLeaveMat();
              } else {
                onJoinMat(def.id);
              }
            }}
            style={{
              left: `${def.x}%`,
              top: `${def.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-auto group absolute flex flex-col items-center gap-1 focus:outline-none"
            aria-label={
              isMine
                ? `עזוב ${def.label}`
                : isWaiting
                  ? `הצטרף לקרב מול ${presence?.waitingUsername}`
                  : `המתן לקרב ב${def.label}`
            }
          >
            {/* Floor ring indicator over the woven mat */}
            <span
              className="block rounded-[50%] transition-transform duration-200 group-hover:scale-105"
              style={{
                width: 'clamp(92px, 11vw, 138px)',
                height: 'clamp(34px, 4.2vw, 52px)',
                border: `2.5px solid ${isMine ? '#FACC15' : isWaiting ? '#FB7185' : 'rgba(255,255,255,0.65)'}`,
                background: isMine
                  ? 'rgba(250, 204, 21, 0.24)'
                  : isWaiting
                    ? 'rgba(244, 63, 94, 0.25)'
                    : 'rgba(15, 23, 42, 0.16)',
                boxShadow: isWaiting
                  ? '0 0 18px rgba(244, 63, 94, 0.55)'
                  : `0 0 14px ${def.accent}55`,
                animation:
                  !reduceMotion && isWaiting
                    ? 'dojoMatPulse 1.8s ease-in-out infinite'
                    : undefined,
              }}
            />

            {/* Floating wooden plaque label */}
            <span
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-bold shadow-lg backdrop-blur-sm transition-transform duration-200 group-hover:-translate-y-0.5 sm:text-xs"
              style={{
                background: isMine
                  ? 'linear-gradient(135deg, #78350F, #B45309)'
                  : isWaiting
                    ? 'linear-gradient(135deg, #881337, #BE123C)'
                    : 'rgba(28, 25, 23, 0.82)',
                borderColor: isMine
                  ? '#FDE047'
                  : isWaiting
                    ? '#FDA4AF'
                    : 'rgba(253, 224, 71, 0.45)',
                color: '#FEF3C7',
              }}
            >
              {isWaiting ? (
                <Swords className="h-3.5 w-3.5 shrink-0 text-amber-200" />
              ) : (
                <Users className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              )}
              <span>
                {isMine
                  ? 'ממתין ליריב (בטל)'
                  : isWaiting
                    ? `${presence?.waitingUsername} · הצטרף!`
                    : def.label}
              </span>
              {isWaiting && !isMine && beltMeta && beltMeta.id !== 'none' && (
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-white/70"
                  style={{ backgroundColor: beltMeta.colorHex }}
                  title={beltMeta.label}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};
