import { Footprints, Heart, Home, PawPrint, ShoppingBag, Sparkles, X } from 'lucide-react';
import { PET_RARITY_LABELS, type UserPet } from '../types';
import { PetSprite } from './PetSprite';

interface PetCollectionModalProps {
  open: boolean;
  userPets: UserPet[];
  petFedMap: Record<string, number>;
  onClose: () => void;
  onSelectPet: (pet: UserPet) => void;
  onActivatePet: (instanceId: string) => Promise<void>;
  onSendPetHome: (instanceId: string) => Promise<void>;
  onOpenPetShop: () => void;
}

export function PetCollectionModal({
  open,
  userPets,
  petFedMap,
  onClose,
  onSelectPet,
  onActivatePet,
  onSendPetHome,
  onOpenPetShop,
}: PetCollectionModalProps) {
  if (!open) return null;

  const activePet = userPets.find((p) => p.status === 'following') || null;
  const homePets = userPets.filter((p) => p.status === 'home');

  return (
    <div
      className="fixed inset-0 z-[65] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      dir="rtl"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="אוסף חיות המחמד שלי"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] rounded-3xl bg-[#FFFDF5] border-[3px] border-[#4A2E1B] shadow-[0_12px_0_rgba(74,46,27,0.4),0_26px_50px_rgba(15,23,42,0.5)] flex flex-col overflow-hidden text-[#3A2418]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-l from-[#FDE68A] via-[#FCD34D] to-[#F59E0B] border-b-[3px] border-[#4A2E1B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FFFDF5] border-2 border-[#4A2E1B] flex items-center justify-center text-[#B45309] shadow-sm">
              <PawPrint className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl text-[#3A2006] leading-tight">
                חיות המחמד שלי ({userPets.length})
              </h2>
              <p className="text-xs font-bold text-[#6B3E0A]">
                נהל את בת הלוויה שעוקבת אחריך ואת החיות שמסתובבות במערה שלך
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenPetShop}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border-2 border-[#4A2E1B] bg-[#FFFDF5] hover:bg-[#FEF3C7] text-[#3A2418] text-xs font-black cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D97706]" />
              לדוגי-סטייל
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור"
              className="w-9 h-9 rounded-full bg-[#FFFDF5] border-2 border-[#4A2E1B] flex items-center justify-center hover:bg-[#FEF3C7] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {userPets.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-2xl border-2 border-dashed border-[#D8C5A3] bg-[#FFF4D2]/50 space-y-3">
              <PawPrint className="w-12 h-12 mx-auto text-[#B45309]/70" />
              <h3 className="font-display text-xl text-[#3A2418]">עדיין אין לך חיות מחמד</h3>
              <p className="text-xs sm:text-sm font-medium text-[#6B4A31] max-w-md mx-auto">
                קפוץ לדוגי-סטייל כדי לאמץ את החבר הראשון שלך שילווה אותך בעיירה וישחק במערה!
              </p>
              <button
                type="button"
                onClick={onOpenPetShop}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-[#4A2E1B] bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-[#3A2006] font-black text-sm shadow-[0_3px_0_rgba(42,24,10,0.4)] cursor-pointer hover:brightness-105"
              >
                <ShoppingBag className="w-4 h-4" />
                פתח את דוגי-סטייל
              </button>
            </div>
          ) : (
            <>
              {/* Active Following Companion */}
              <section className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-black text-[#059669] flex items-center gap-1.5">
                  <Footprints className="w-4 h-4" />
                  עוקבת אחריך עכשיו
                </h3>
                {activePet ? (
                  <div className="rounded-2xl border-2 border-[#059669] bg-emerald-50/80 p-3.5 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onSelectPet(activePet)}
                      className="cursor-pointer hover:scale-105 transition-transform"
                    >
                      <PetSprite
                        name={activePet.customName}
                        imageUrl={activePet.imageUrl}
                        moveStyle={activePet.moveStyle}
                        size="md"
                        showName={false}
                        fedAt={petFedMap[activePet.id] || 0}
                      />
                    </button>
                    <div className="flex-1 min-w-[160px] space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg text-[#064E3B]">{activePet.customName}</span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-[10px] font-extrabold text-emerald-800">
                          {PET_RARITY_LABELS[activePet.rarity]}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-emerald-900/80 flex flex-wrap items-center gap-3">
                        <span>{activePet.speciesName}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                          {activePet.happiness}%
                        </span>
                        {typeof activePet.energy === 'number' && (
                          <span className="tabular-nums text-sky-800">אנרגיה {activePet.energy}%</span>
                        )}
                        <span className="tabular-nums text-amber-800">חברות {activePet.friendshipLevel}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectPet(activePet)}
                        className="px-3.5 py-2 rounded-xl border-2 border-[#4A2E1B] bg-white hover:bg-[#FEF3C7] text-xs font-black cursor-pointer"
                      >
                        נהל / האכל
                      </button>
                      <button
                        type="button"
                        onClick={() => void onSendPetHome(activePet.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border-2 border-[#4A2E1B] bg-sky-500 hover:bg-sky-600 text-white text-xs font-black cursor-pointer"
                      >
                        <Home className="w-3.5 h-3.5" />
                        שלח למערה
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-[#D8C5A3] bg-slate-50 px-4 py-3 text-xs font-bold text-[#7A5638]">
                    אין כרגע חיית מחמד שעוקבת אחריך. לחץ על ״בוא אחריי״ באחת החיות למטה!
                  </div>
                )}
              </section>

              {/* At Home (Cave) */}
              <section className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-black text-[#0369A1] flex items-center gap-1.5">
                  <Home className="w-4 h-4" />
                  במערה שלך ({homePets.length})
                </h3>
                {homePets.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#D8C5A3] bg-slate-50 px-4 py-3 text-xs font-bold text-[#7A5638]">
                    אין כרגע חיות מחמד במערה שלך.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {homePets.map((pet) => (
                      <div
                        key={pet.id}
                        className="rounded-2xl border-2 border-[#4A2E1B]/40 bg-white p-3 flex items-center gap-3 hover:border-[#0284C7] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPet(pet)}
                          className="cursor-pointer hover:scale-105 transition-transform shrink-0"
                        >
                          <PetSprite
                            name={pet.customName}
                            imageUrl={pet.imageUrl}
                            moveStyle={pet.moveStyle}
                            size="sm"
                            showName={false}
                            fedAt={petFedMap[pet.id] || 0}
                          />
                        </button>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="font-display text-base text-[#3A2418] truncate">{pet.customName}</div>
                          <div className="text-[11px] font-bold text-[#7A5638] truncate flex flex-wrap items-center gap-2">
                            <span>{PET_RARITY_LABELS[pet.rarity]}</span>
                            <span className="inline-flex items-center gap-0.5 text-rose-700 tabular-nums">
                              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                              {pet.happiness}%
                            </span>
                            {typeof pet.energy === 'number' && (
                              <span className="text-sky-700 tabular-nums">⚡{pet.energy}%</span>
                            )}
                            <span className="text-amber-800 tabular-nums">חברות {pet.friendshipLevel}</span>
                          </div>
                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => void onActivatePet(pet.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#4A2E1B] bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer"
                            >
                              <Footprints className="w-3 h-3" />
                              בוא אחריי
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectPet(pet)}
                              className="px-2.5 py-1 rounded-lg border border-[#4A2E1B]/50 bg-[#FFF4D2] hover:bg-[#FDE68A] text-[#3A2418] text-[11px] font-black cursor-pointer"
                            >
                              אפשרויות
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer tip */}
        <div className="px-5 py-2.5 bg-[#FFF4D2] border-t-2 border-[#D8C5A3] text-[11px] font-bold text-[#6B4A31] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          <span>לחץ על כל חיית מחמד בעיירה או במערה כדי להאכיל, לשנות שם, לשלוח הביתה או לקחת איתך לטיול!</span>
        </div>
      </div>
    </div>
  );
}
