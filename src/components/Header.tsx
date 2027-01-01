import { GameCoinIcon } from './GameCoinIcon';
import {
  Bell,
  Home,
  Layers,
  LogOut,
  PackageOpen,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PageId, PublicProfile, UserPrivate } from '../types';
import { AccessibilityMenu, type AccessibilityPrefs } from './AccessibilityMenu';

interface HeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  userData: UserPrivate;
  profile: PublicProfile;
  isAdmin: boolean;
  unreadCount: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onSignOut: () => void;
  a11yPrefs: AccessibilityPrefs;
  onChangeA11y: (next: AccessibilityPrefs) => void;
}

const NAV_ITEMS: { id: PageId; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'בית', icon: Home },
  { id: 'arena', label: 'זירה', icon: Swords },
  { id: 'packs', label: 'חבילות', icon: PackageOpen },
  { id: 'collection', label: 'אוסף', icon: Layers },
  { id: 'leaderboard', label: 'דירוג', icon: Trophy },
  { id: 'friends', label: 'חברים', icon: Users },
];

export function Header({
  activePage,
  onNavigate,
  userData,
  profile,
  isAdmin,
  unreadCount,
  soundOn,
  onToggleSound,
  onSignOut,
  a11yPrefs,
  onChangeA11y,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-40 h-16 bg-[#07090F]/94 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Clean single-line brand wordmark with restrained geometric mark */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label="GAMEZONE — מעבר לעמוד הראשי"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer rounded-lg py-1"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-md bg-[#111827] border border-white/15 flex items-center justify-center"
            >
              <span className="w-2.5 h-2.5 rotate-45 bg-blue-500 rounded-[1px]" />
            </span>
            <span className="font-display text-xl tracking-[0.04em] text-white">
              GAMEZONE
            </span>
          </button>

          {/* Zone 2: Refined single-line text navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="ניווט ראשי">
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={`relative min-h-[40px] py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'friends' && unreadCount > 0 && (
                    <span className="mr-1.5 font-num text-xs text-violet-300 font-semibold">
                      ({unreadCount})
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-[-13px] right-0 left-0 h-[2px] bg-blue-500"
                    />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              aria-current={activePage === 'admin' ? 'page' : undefined}
              onClick={() => onNavigate('admin')}
              className={`relative min-h-[40px] py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                activePage === 'admin'
                  ? 'text-[#E5C17B]'
                  : isAdmin
                    ? 'text-[#D4A853] hover:text-[#E5C17B]'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              ניהול
              {activePage === 'admin' && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-[-13px] right-0 left-0 h-[2px] bg-[#D4A853]"
                />
              )}
            </button>
          </nav>

          {/* Zone 3: Crisp coin balance + quiet utility icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="flex items-center gap-2 px-3.5 min-h-[38px] rounded-lg bg-[#0C101A] border border-white/[0.1]"
              aria-label={`יתרת מטבעות: ${(userData.coins || 0).toLocaleString('he-IL')}`}
            >
              <GameCoinIcon className="w-5 h-5" />
              <span className="font-num text-sm font-semibold text-white whitespace-nowrap">
                {(userData.coins || 0).toLocaleString('he-IL')}
              </span>
            </div>

            <div className="hidden sm:block h-5 w-px bg-white/[0.08] mx-1" aria-hidden="true" />

            <AccessibilityMenu prefs={a11yPrefs} onChange={onChangeA11y} compact />

            <button
              type="button"
              onClick={() => onNavigate('friends')}
              aria-label={unreadCount > 0 ? `התראות, ${unreadCount} חדשות` : 'התראות וחברים'}
              title="התראות וחברים"
              className="relative min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 left-1 min-w-[16px] h-4 px-1 rounded-full bg-violet-600 text-white text-[10px] font-num font-bold flex items-center justify-center"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={!soundOn}
              aria-label={soundOn ? 'השתק צלילים' : 'הפעל צלילים'}
              title={soundOn ? 'השתק צלילים' : 'הפעל צלילים'}
              className="hidden sm:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" aria-hidden="true" /> : <VolumeX className="w-4 h-4" aria-hidden="true" />}
            </button>

            <span className="hidden xl:inline text-sm text-slate-300 max-w-[120px] truncate px-1.5 font-medium">
              {profile.username}
            </span>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="התנתק מהחשבון"
              title="התנתק"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav
        className="lg:hidden fixed bottom-0 right-0 left-0 z-40 h-16 bg-[#07090F]/96 backdrop-blur-md border-t border-white/[0.1] grid grid-cols-7"
        aria-label="ניווט מובייל"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-white font-semibold' : 'text-slate-400'
              }`}
            >
              {active && (
                <span aria-hidden="true" className="absolute top-0 right-3 left-3 h-[2px] bg-blue-500" />
              )}
              <Icon className={`w-4 h-4 ${active ? 'text-blue-400' : ''}`} aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.label}</span>
              {item.id === 'friends' && unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} התראות חדשות`}
                  className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-violet-600 text-white font-num text-[10px] font-bold flex items-center justify-center"
                >
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
