import { Compass, Home, MapPin, Sparkles, Users, X } from 'lucide-react';
import {
  ISLAND_MAP_PINS,
  MYSTERY_ISLAND_ZONES,
  MYSTERY_ZONE_ID_SET,
  WORLD_MAP_IMAGE,
} from '../data/worldCatalog';

export interface WorldMapModalProps {
  currentRoomId: string;
  myUid: string;
  roomCounts: Record<string, number>;
  friendNames: { uid: string; username: string }[];
  islandClaims?: Record<string, number>;
  discoveredSecrets?: string[];
  claimedSpecialMissions?: string[];
  onClose: () => void;
  onSelectRoom: (roomId: string) => void;
}

export function WorldMapModal({
  currentRoomId,
  myUid,
  roomCounts,
  onClose,
  onSelectRoom,
}: WorldMapModalProps) {
  const myHomeId = `home_${myUid}`;
  const inMysteryIsland = MYSTERY_ZONE_ID_SET.has(currentRoomId);
  const totalMysteryPlayers = MYSTERY_ISLAND_ZONES.reduce(
    (sum, z) => sum + (roomCounts[z.id] || 0),
    0,
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="מפת העולם של GAMEZONE"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] overflow-hidden rounded-3xl bg-white text-slate-900 border-4 border-sky-300 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-3 bg-gradient-to-l from-sky-600 to-cyan-500 text-white">
          <div className="flex items-center gap-2.5">
            <Compass className="w-6 h-6" aria-hidden="true" />
            <div>
              <h2 className="text-base sm:text-xl font-black leading-tight">
                מפת העולם · GAMEZONE
              </h2>
              <p className="text-[11px] sm:text-xs text-sky-50">
                בחר מיקום על המפה כדי לעבור אליו
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectRoom(myHomeId);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white px-3.5 py-1.5 text-xs font-black shadow cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">המערה שלי</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור מפת עולם"
              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean Original Illustrated World Map */}
        <div className="flex-1 overflow-y-auto bg-sky-100 p-3 sm:p-4 flex flex-col items-center justify-center gap-3">
          <div className="relative w-full aspect-video max-h-[62vh] rounded-2xl overflow-hidden border-3 border-sky-300 shadow-inner bg-sky-200">
            <img
              src={WORLD_MAP_IMAGE}
              alt="מפת העולם המצוירת של GAMEZONE"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover select-none"
            />

            {ISLAND_MAP_PINS.map((pin) => {
              const isHere = currentRoomId === pin.roomId;
              const count = roomCounts[pin.roomId] || 0;
              return (
                <button
                  key={pin.roomId}
                  type="button"
                  onClick={() => {
                    onSelectRoom(pin.roomId);
                    onClose();
                  }}
                  style={{
                    left: `${pin.x}%`,
                    top: `${pin.y}%`,
                    width: `${pin.hitW}%`,
                    height: `${pin.hitH}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  aria-label={`${pin.name} - ${pin.subtitle}, ${count} שחקנים`}
                  className={`group absolute rounded-full cursor-pointer transition-all duration-200 flex flex-col items-center justify-end pb-1 sm:pb-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
                    isHere
                      ? 'ring-4 ring-emerald-300/90 bg-emerald-400/15'
                      : 'hover:bg-white/15 hover:ring-3 hover:ring-amber-200/90'
                  }`}
                >
                  {isHere && (
                    <span className="absolute top-1 inline-flex items-center gap-1 rounded-full bg-emerald-500 text-white border-2 border-white shadow-lg px-2 py-0.5 text-[10px] font-black animate-bounce">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      אתה כאן
                    </span>
                  )}

                  <div className="flex flex-col items-center transition-transform group-hover:scale-110">
                    <div
                      className="inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black text-white border-2 border-white shadow-lg whitespace-nowrap"
                      style={{ backgroundColor: pin.color }}
                    >
                      <span>{pin.name}</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-black/25 px-1.5 py-[1px] text-[10px] font-num">
                        <Users className="w-2.5 h-2.5" aria-hidden="true" />
                        {count}
                      </span>
                    </div>
                    <span className="hidden sm:inline-block mt-0.5 rounded-full bg-white/95 text-slate-900 border border-slate-200 shadow px-2 py-[1px] text-[10px] font-bold whitespace-nowrap opacity-95 group-hover:opacity-100">
                      {pin.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Mystery Island Expanded 6-Zone Explorer Strip */}
          <section
            aria-label="אזורי אי המסתורין"
            className="w-full rounded-2xl bg-gradient-to-l from-indigo-950 via-slate-900 to-cyan-950 border-2 border-cyan-400/60 shadow-lg p-2.5 sm:p-3 text-white"
          >
            <div className="flex items-center justify-between gap-2 mb-2 px-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                <h3 className="text-xs sm:text-sm font-black truncate">
                  אי המסתורין · 6 אזורים לגילוי
                </h3>
                {inMysteryIsland && (
                  <span className="shrink-0 rounded-full bg-emerald-500/90 text-white px-2 py-0.5 text-[10px] font-black">
                    אתה באי
                  </span>
                )}
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-black text-cyan-100 font-num">
                <Users className="w-3 h-3" aria-hidden="true" />
                {totalMysteryPlayers} באי
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {MYSTERY_ISLAND_ZONES.map((zone) => {
                const isHere = currentRoomId === zone.id;
                const count = roomCounts[zone.id] || 0;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => {
                      onSelectRoom(zone.id);
                      onClose();
                    }}
                    className={`group relative overflow-hidden rounded-xl border-2 text-right cursor-pointer transition-all hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      isHere
                        ? 'border-emerald-300 ring-2 ring-emerald-400/70'
                        : 'border-white/20 hover:border-cyan-300'
                    }`}
                  >
                    <div className="relative h-14 sm:h-16 w-full overflow-hidden bg-slate-800">
                      <img
                        src={zone.image}
                        alt={zone.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                      {isHere && (
                        <span className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded-full bg-emerald-500 text-white px-1.5 py-[1px] text-[9px] font-black">
                          <MapPin className="w-2.5 h-2.5" aria-hidden="true" />
                          כאן
                        </span>
                      )}
                      {count > 0 && (
                        <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded-full bg-black/60 text-cyan-200 px-1.5 py-[1px] text-[9px] font-black font-num">
                          <Users className="w-2.5 h-2.5" aria-hidden="true" />
                          {count}
                        </span>
                      )}
                      <div className="absolute inset-x-1.5 bottom-1 flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0 border border-white/70"
                          style={{ backgroundColor: zone.color }}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-black text-white truncate drop-shadow">
                          {zone.shortName}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
